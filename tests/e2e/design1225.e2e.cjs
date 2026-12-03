// 1.2.25, design step 1 (user, 12/1; docs/review-1.2/REVIEW.md): the rules that apply to every page, measured in a
// real browser: what colour and size the text actually is, what a heading measures, how the menu's three levels
// differ, what a switched-off button looks like. Supabase is mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const session = (user) => ({ access_token: `${b64({ alg: "HS256" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user });
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const PHONE = { width: 390, height: 844 }, WIDE = { width: 1280, height: 900 };

// user: null (signed out) or the signed-in person; member: whether their email is in the firm.
const open = async (b, { viewport = PHONE, user = null, member = true, url = FX.BASE_URL } = {}) => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  const seen = { authorize: [], logout: 0 };
  if (user) await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); sessionStorage.setItem("seeded", "1"); } window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(session(user)));
  const DB = require("./mockFirm.cjs").mockFirm(ws);
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    if (u.includes("/auth/v1/authorize")) { seen.authorize.push(u); return r.fulfill({ status: 200, contentType: "text/html", body: "<html><body><h1 id='provider'>The provider's own sign-in page</h1></body></html>" }); }
    if (u.includes("/auth/v1/logout")) { seen.logout++; return r.fulfill({ status: 204, body: "" }); }
    if (u.includes("/auth/v1/user")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user ?? {}) });
    if (u.includes("/workspace_members") && !member) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (!member && u.includes("/rest/v1/workspaces")) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: user?.email ?? "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(4000);
  return { p, errs, ctx, seen };
};
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  const user = { id: "u1", email: "t@example.com", app_metadata: { provider: "email", providers: ["email"] }, identities: [{ provider: "email" }] };
  const style = (loc, props) => loc.evaluate((el, ps) => { const cs = getComputedStyle(el); return Object.fromEntries(ps.map((k) => [k, cs[k]])); }, props);
  const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

  // ── 1. A desk: text, headings, titles, a switched-off button ──
  {
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.saveLoadUpgrade(p);
    await FX.openTab(p, "Portfolio Debt"); await p.waitForTimeout(1500);
    const main = p.locator("main");
    // Every text colour in use on the page: none is paler than the label grey.
    const colours = await main.evaluate((root) => { const seen = {}; for (const el of root.querySelectorAll("p, span, td, th, dt, dd, label, li, h2, h3, h4, button, a")) { if (!el.offsetParent || !el.textContent.trim() || el.closest("button:disabled")) continue; const c = getComputedStyle(el).color; seen[c] = (seen[c] ?? 0) + 1; } return seen; });
    const lum = (c) => { const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const greys = Object.keys(colours).filter((c) => { const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map(Number); return Math.max(r, g, bl) - Math.min(r, g, bl) < 40 && Math.max(r, g, bl) < 200; });
    const palest = greys.sort((x, y) => lum(y) - lum(x))[0];
    check(greys.length > 0 && 1.05 / (lum(palest) + 0.05) >= 4.5, `Portfolio Debt: the palest grey text on the page still passes on white (${palest}, ${(1.05 / (lum(palest) + 0.05)).toFixed(1)}:1)`);
    check(!Object.keys(colours).includes("rgb(107, 114, 128)") && !Object.keys(colours).includes("rgb(156, 163, 175)") && Object.keys(colours).includes(rgb("#475467")), "the old pale greys are not on the page; the label grey of the template is");
    const sizes = await main.evaluate((root) => [...new Set([...root.querySelectorAll("p, span, td, th, label, li")].filter((el) => el.offsetParent && el.textContent.trim()).map((el) => parseFloat(getComputedStyle(el).fontSize)))].sort((x, y) => x - y));
    check(sizes[0] >= 11 && !sizes.includes(12) && sizes.includes(13), `small text is 13px, not 12px (sizes in use: ${sizes.join(", ")})`);
    const h2 = await style(main.locator("h2").first(), ["fontSize", "fontWeight", "color"]), h3s = await main.locator("h3").evaluateAll((els) => [...new Set(els.filter((e) => e.offsetParent).map((e) => `${getComputedStyle(e).fontSize}/${getComputedStyle(e).fontWeight}/${getComputedStyle(e).color}`))]);
    check(h2.fontSize === "22px" && h2.fontWeight === "600" && h2.color === rgb("#101828"), `the page title is 22px semibold in the darkest text (${h2.fontSize}, ${h2.fontWeight})`);
    check(h3s.length === 1 && h3s[0] === `16px/600/${rgb("#101828")}`, `every card heading on the page is one style, 16px semibold (${h3s.join(" | ")})`);
    // Titles that match their tabs.
    for (const [tab, title] of [["Asset Return", "Asset Return"], ["Return Sensitivity", "Return Sensitivity"], ["Cash Flow", "Cash Flow"], ["Debt", "Debt"]]) {
      await FX.openTab(p, tab); await p.waitForTimeout(1200);
      const t = main.getByRole("heading", { level: 2, name: title, exact: true }).first();
      check((await t.count()) === 1 && (await style(t, ["fontSize"])).fontSize === "22px", `${tab}: the page's title is the tab's name, at the title size`);
    }
    const debtLine = (await main.getByRole("heading", { level: 2, name: "Debt", exact: true }).first().locator("xpath=following-sibling::p[1]").innerText()).replace(/\s+/g, " ");
    check(/^.+: its loan, the tests that size it, and its rate protection\.$/.test(debtLine), `Debt: the asset is named in the line under the title (${debtLine})`);
    check(!/Couldn't reach the NY Fed/.test(await p.locator("body").innerText()), "no red could-not-reach message on the Debt tab");
    // A switched-off button.
    await FX.openTab(p, "Assets for Sale"); await p.waitForTimeout(1200);
    const off = main.locator("button:disabled").first();
    if (await off.count()) { const s = await style(off, ["backgroundColor", "color"]); check(s.backgroundColor === rgb("#F2F4F7") && s.color === rgb("#667085"), `a button that cannot be pressed is grey on grey, not pale blue (${s.backgroundColor})`); }
    else check(false, "Assets for Sale should show a switched-off button on this fixture");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. A phone: the menu's three levels ──
  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);
    await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300);
    const area = p.getByTestId("function-area").filter({ hasText: "Asset Management" }).first();
    // 1.3.2: a function's name opens its home page (and on a phone the menu closes); the arrow beside it unfolds its pages and stays.
    await area.locator("xpath=following-sibling::button[@data-testid='function-fold']").click(); await p.waitForTimeout(300);
    const grp = p.getByRole("group", { name: "Asset Management" });
    const a = await style(area, ["fontSize", "fontWeight"]), g = await style(grp.getByTestId("tab-subgroup").first(), ["fontSize", "fontWeight", "textTransform", "color", "backgroundColor"]), t = await style(grp.getByRole("button", { name: /^Current Leases/ }), ["fontSize", "fontWeight", "color", "paddingLeft"]);
    check(a.fontSize === "15px" && Number(a.fontWeight) >= 600, `level 1, an area: 15px semibold (${a.fontSize}, ${a.fontWeight})`);
    check(g.textTransform === "uppercase" && Number(g.fontWeight) >= 700 && g.color !== t.color && g.backgroundColor !== "rgba(0, 0, 0, 0)", `level 2, a group: bold capitals, darker than a tab, on a grey band (${g.fontSize}, ${g.fontWeight})`);
    check(t.fontSize === "14px" && Number(t.fontWeight) === 400 && parseFloat(t.paddingLeft) >= 16, `level 3, a tab: 14px regular, indented (${t.fontSize}, ${t.fontWeight}, ${t.paddingLeft})`);
    check(Number(a.fontWeight) > Number(t.fontWeight) && Number(g.fontWeight) > Number(t.fontWeight) && parseFloat(a.fontSize) > parseFloat(t.fontSize) && parseFloat(t.fontSize) > parseFloat(g.fontSize), "the three levels differ in size and weight, not only in colour");
    await grp.getByRole("button", { name: /^Current Leases/ }).click(); await p.waitForTimeout(1500);
    await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300);
    const on = await style(p.getByRole("group", { name: "Asset Management" }).getByRole("button", { name: /^Current Leases/ }), ["fontWeight", "color", "borderLeftColor", "borderLeftWidth"]);
    check(Number(on.fontWeight) >= 600 && on.color === rgb("#1D4ED8") && on.borderLeftColor === rgb("#1D4ED8") && on.borderLeftWidth === "3px", `the tab you are on: bold, blue, with a blue bar (${on.fontWeight}, ${on.borderLeftWidth})`);
    check(await noSideScroll(p), "the phone does not scroll sideways with the menu open");
    // 1.3.2: the open menu covers the page; a press on the grey beside it closes it.
    await p.getByTestId("menu-dim").click({ position: { x: PHONE.width - 12, y: 400 } }); await p.waitForTimeout(300);
    check(!(await p.getByTestId("side-menu").isVisible()), "a press beside the open menu closes it");
    for (const tab of ["Rent Roll", "Portfolio Debt", "Valuation"]) {
      if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
      await FX.openTab(p, tab); await p.waitForTimeout(1500);
      check(await noSideScroll(p), `${tab}: with 13px text the phone still does not scroll sideways`);
    }
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
