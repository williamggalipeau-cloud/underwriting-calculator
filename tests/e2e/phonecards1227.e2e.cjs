// 1.2.27, design step 2, first part (user, 12/2, on the mockup docs/mockups/step2_*.png: "I confirm all of your
// suggestions."): on a phone the Rent Roll is a card per unit, and its summary tiles sit two across. A computer keeps
// the grid. Measured in a real browser; Supabase is mocked.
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

  // ── 1. A phone: a card per unit ──
  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);
    await phoneTab(p, "Rent Roll"); await p.waitForTimeout(1500);
    const table = p.getByTestId("rr-table"), units = p.getByTestId("rr-unit");
    const n = await units.count();
    check(n > 0 && /card-list/.test(await table.getAttribute("class")), `the Rent Roll opens as cards on a phone (${n} units)`);
    check(await noSideScroll(p), "nothing runs off the side");
    const first = units.first();
    const box = await first.boundingBox();
    check(box.width <= 390 && box.width > 300 && (await style(first, ["display", "borderTopLeftRadius"])).display === "grid", `a unit is a card the width of the screen (${Math.round(box.width)}px)`);
    const labels = await first.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").map((t) => t.getAttribute("data-card")));
    check(labels.slice().sort().join(", ") === ["Annual rent", "Lease ends", "Rent / SF", "SF", "actions", "chip", "sub", "title"].sort().join(", "), `the card shows the unit, the tenant, its status and the four figures you confirmed: SF, rent / SF, lease end, annual rent (${labels.join(", ")})`);
    const hidden = await first.locator("td:not([data-card])").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").length);
    check(hidden === 0, "the other columns stay in the table view");
    const name = first.getByLabel("Unit name"), tenant = first.getByLabel("Tenant name");
    const nb = await name.boundingBox(), tb = await tenant.boundingBox();
    check((await style(name, ["fontWeight"])).fontWeight >= "600" && nb.y < tb.y && tb.width > 250, `the unit is the bold first line, the tenant under it at full width (${Math.round(tb.width)}px)`);
    const dateBox = await first.getByLabel("Lease end date").boundingBox();
    // 1.3.3: a phone shows the date as text, without the calendar button, so the box is narrower and the date still whole.
    check(dateBox.width >= 80, `the lease end shows its whole date (${Math.round(dateBox.width)}px)`);
    const last = await first.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top).at(-1).getAttribute("data-card"));
    const det = first.getByRole("button", { name: /^Lease details for unit/ });
    check(last === "actions" && /Lease details/.test(await det.innerText()), `"Lease details" is at the foot of the card (${last})`);
    // The figures are the same ones the table holds, and still editable on the card.
    const sf = first.getByLabel("Square feet"); const was = await sf.inputValue();
    const countBefore = (await p.getByTestId("rr-card-count").innerText()).trim();
    await det.click(); await p.waitForTimeout(500);
    check((await det.getAttribute("aria-expanded")) === "true" && await p.locator('tr[data-card-row="plain"]').first().isVisible(), "pressing it opens the unit's lease details under the card");
    await det.click(); await p.waitForTimeout(300);
    // Summary tiles two across.
    const tiles = p.getByTestId("rr-stats").locator("> div");
    const t0 = await tiles.nth(0).boundingBox(), t1 = await tiles.nth(1).boundingBox(), t2 = await tiles.nth(2).boundingBox();
    check(Math.abs(t0.y - t1.y) < 2 && t1.x > t0.x + t0.width - 1 && t2.y > t0.y + 10 && Math.abs(t0.width - t1.width) < 2, "the summary tiles sit two across, the same width");
    // Cards / Table.
    const sw = p.getByTestId("card-switch");
    check(await sw.isVisible() && (await sw.locator('.tog[data-on="true"]').innerText()).trim() === "Cards" && /every column in Table/.test(countBefore), `Cards is on, and the line says where the rest is (${countBefore})`);
    await sw.locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
    check(!/card-list/.test(await table.getAttribute("class")) && (await first.locator("td").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").length)) > 15, "Table brings back the full grid, every column");
    check((await first.getByLabel("Square feet").inputValue()) === was, `the same figure in both views (${was} SF)`);
    check(await noSideScroll(p), "the grid scrolls inside its own box, not the page");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. A computer: the grid, as before ──
  {
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.saveLoadUpgrade(p);
    await FX.openTab(p, "Rent Roll"); await p.waitForTimeout(1500);
    const first = p.getByTestId("rr-unit").first();
    check((await style(first, ["display"])).display === "table-row" && (await p.locator('[data-testid="rr-table"] thead').isVisible()), "on a computer a unit is a row of the grid, with its headings");
    check(!(await p.getByTestId("rr-card-bar").isVisible()), "and there is no Cards / Table switch");
    check(!/Lease details/.test(await first.getByRole("button", { name: /^Lease details for unit/ }).innerText()), "the arrow has no words beside it in the grid");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
