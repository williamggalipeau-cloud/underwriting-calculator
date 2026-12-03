// 1.2.26, design step 1, second half (user, 12/1; docs/review-1.2/REVIEW.md): one upload button, one toggle and
// colour with one meaning, measured in a real browser. Supabase is mocked.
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
const phoneTab = async (p, name) => { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300); await FX.openTab(p, name); };
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  const user = { id: "u1", email: "t@example.com", app_metadata: { provider: "email", providers: ["email"] }, identities: [{ provider: "email" }] };
  const style = (loc, props) => loc.evaluate((el, ps) => { const cs = getComputedStyle(el); return Object.fromEntries(ps.map((k) => [k, cs[k]])); }, props);
  const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

  const BLUE = rgb("#1D4ED8"), TINT = rgb("#EEF4FF"), WHITE = rgb("#FFFFFF"), OFFLINE = rgb("#D0D5DD"), INK = rgb("#344054");
  const togLook = (loc) => style(loc, ["borderTopColor", "backgroundColor", "color", "fontWeight", "borderTopLeftRadius", "fontSize"]);

  // ── 1. A desk: the upload button, the toggle, colour ──
  {
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.saveLoadUpgrade(p);

    // One upload button.
    await FX.openTab(p, "Portfolio Summary"); await p.waitForTimeout(1200);
    const up = p.getByTestId("fs-docs").locator(".upload-btn").first();
    const us = await style(up, ["borderTopStyle", "borderTopColor", "backgroundColor", "color", "fontWeight"]);
    check((await up.innerText()).trim() === "Upload document", `Portfolio Summary: the button says "Upload document" (${(await up.innerText()).trim()})`);
    check(us.borderTopStyle === "dashed" && us.borderTopColor === BLUE && us.backgroundColor === TINT && us.color === BLUE && Number(us.fontWeight) >= 600, `it is the one upload button: a dashed blue outline on a blue tint (${JSON.stringify(us)})`);
    check((await up.evaluate((el) => getComputedStyle(el, "::before").content)).length > 2, "with an up arrow in front");
    await FX.openTab(p, "Rent Roll"); await p.waitForTimeout(1200);
    const rr = p.locator("main .upload-btn").first();
    const rs = await style(rr, ["borderTopStyle", "borderTopColor", "backgroundColor"]);
    check(/^Upload [a-z]/.test((await rr.innerText()).trim()) && rs.borderTopStyle === "dashed" && rs.borderTopColor === us.borderTopColor && rs.backgroundColor === us.backgroundColor, `Rent Roll: its upload button looks the same and starts with "Upload" (${(await rr.innerText()).trim()})`);

    // One toggle.
    await FX.openTab(p, "Closing Calendar"); await p.waitForTimeout(1200);
    const kinds = p.getByTestId("cal-kind"), views = p.getByTestId("cal-view");
    const kOn = await togLook(p.locator('[data-testid="cal-kind"][data-on="true"]')), kOff = await togLook(p.locator('[data-testid="cal-kind"][data-on="false"]').first());
    check((await kinds.count()) === 3, "three kinds: all, purchases, sales");
    const vOn = await togLook(p.locator('[data-testid="cal-view"][data-on="true"]')), vOff = await togLook(p.locator('[data-testid="cal-view"][data-on="false"]').first());
    check(kOn.borderTopColor === BLUE && kOn.backgroundColor === TINT && kOn.color === BLUE && Number(kOn.fontWeight) >= 600, `Closing Calendar: the choice that is on has a blue outline on a blue tint, in bold (${JSON.stringify(kOn)})`);
    check(kOff.borderTopColor === OFFLINE && kOff.backgroundColor === WHITE && kOff.color === INK, `one that is off is white with a grey outline (${JSON.stringify(kOff)})`);
    check(JSON.stringify(kOn) === JSON.stringify(vOn) && JSON.stringify(kOff) === JSON.stringify(vOff), "the page's two rows of choices look the same (they were a navy pill and a blue block)");
    check((await views.count()) === 3 && (await p.locator('[data-testid="cal-view"][data-on="true"]').count()) === 1, "one view is on at a time");
    const other = p.locator('[data-testid="cal-view"][data-on="false"]').first(); const name = (await other.innerText()).trim();
    await other.click(); await p.waitForTimeout(400);
    check(((await p.locator('[data-testid="cal-view"][data-on="true"]').innerText()).trim()) === name && (await p.locator('[data-testid="cal-view"][data-on="true"]').getAttribute("aria-selected")) === "true", `pressing "${name}" turns it on, and it still tells a screen reader it is selected`);
    check((await p.getByTestId("card-switch").count()) === 0 || !(await p.getByTestId("card-switch").first().isVisible()), "the phone's Cards / Table switch does not show on a computer");

    await FX.openTab(p, "Total Economics"); await p.waitForTimeout(1500);
    const tabs = p.locator('main [role="tablist"] .tog');
    const tOn = await togLook(p.locator('main [role="tablist"] .tog[data-on="true"]').first());
    check((await tabs.count()) >= 3 && JSON.stringify(tOn) === JSON.stringify(kOn), "Total Economics: its row of views is the same toggle (it was a grey switch)");

    // Colour: a total is dark, not blue; nothing on the page is purple.
    const total = p.getByTestId("fe-total");
    const fig = await style(total.locator("p").nth(1), ["color"]);
    check(fig.color === rgb("#101828") || /^(rgb\(16, 24, 40\)|oklch|lab|color)/.test(fig.color) && fig.color !== BLUE, `the total to the firm is dark text, not blue (${fig.color})`);
    const hues = await p.locator("main").evaluate((root) => { const bad = []; for (const el of root.querySelectorAll("*")) { if (!el.offsetParent) continue; const cs = getComputedStyle(el); for (const k of ["color", "backgroundColor", "borderTopColor"]) { const m = cs[k].match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)/); if (!m) continue; const [r, g, bl] = m.slice(1).map(Number); if (r > g + 25 && bl > g + 25 && Math.max(r, bl) > 90) bad.push(`${el.tagName} ${cs[k]}`); } } return bad.slice(0, 5); });
    check(hues.length === 0, `no purple or violet on the page (${hues.join("; ") || "none"})`);
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. A phone: the toggle rows wrap and nothing runs off the side ──
  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);
    await phoneTab(p, "Closing Calendar"); await p.waitForTimeout(1200);
    check(await noSideScroll(p), "Closing Calendar on a phone: no sideways scroll");
    const h = await p.getByTestId("cal-view").first().evaluate((el) => el.getBoundingClientRect().height);
    check(h >= 32, `a choice is at least 32px tall, easy to press (${Math.round(h)}px)`);
    await phoneTab(p, "Asset Summary"); await p.waitForTimeout(1200);
    const sw = p.getByTestId("card-switch").first();
    if (await sw.count()) {
      const on = await togLook(sw.locator('.tog[data-on="true"]')), off = await togLook(sw.locator('.tog[data-on="false"]'));
      check(on.borderTopColor === BLUE && on.backgroundColor === TINT && off.backgroundColor === WHITE, "Asset Summary on a phone: Cards / Table is the same toggle");
      await sw.locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
      check((await sw.locator('.tog[data-on="true"]').innerText()).trim() === "Table", "and it still switches to the table");
    } else check(false, "Asset Summary on a phone shows the Cards / Table switch");
    check(await noSideScroll(p), "Asset Summary on a phone: no sideways scroll");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
