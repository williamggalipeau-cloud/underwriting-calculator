// 1.2.28, design step 2, second part (user, 12/2: "I confirm all of your suggestions."; "Published. Proceed"): the
// Leasing pages on a phone. Tenant Credit, Available Units and the Leasing Pipeline are a card per row; a computer
// keeps the tables. Measured in a real browser; Supabase is mocked.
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

  const shownCards = (row) => row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").map((t) => t.getAttribute("data-card")));
  const shownPlain = (row) => row.locator("td:not([data-card])").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").length);
  const firstShown = (row) => row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top || x.getBoundingClientRect().left - y.getBoundingClientRect().left)[0].getAttribute("data-card"));

  // ── 1. A phone ──
  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);

    // Tenant Credit: a card per tenant.
    await phoneTab(p, "Tenant Credit"); await p.waitForTimeout(1500);
    const all = p.getByRole("tab", { name: /^All tenants/ }); await all.click(); await p.waitForTimeout(400);
    const rows = p.getByTestId("credit-row"); const n = await rows.count();
    check(n > 0 && /card-list/.test(await p.getByTestId("credit-table").getAttribute("class")), `Tenant Credit opens as cards on a phone (${n} tenants)`);
    const r0 = rows.first(), labels = await shownCards(r0);
    check(["title", "chip", "Credit record", "Score", "Annual rent", "Lease ends", "Review due", "actions"].every((k) => labels.includes(k)) && (await shownPlain(r0)) === 0, `a card: the tenant, its status, the credit record, score, annual rent, lease end, review due and the button (${labels.join(", ")})`);
    check((await firstShown(r0)) === "title" && (await style(r0, ["display"])).display === "grid", "the tenant is the first line of the card");
    check(await noSideScroll(p), "nothing runs off the side");
    const tableRent = async () => (await r0.locator('td[data-card="Annual rent"]').innerText()).trim();
    const rentCard = await tableRent();
    await r0.getByRole("button").last().click(); await p.waitForTimeout(500);
    check(await p.getByTestId("credit-detail").isVisible() && (await style(p.getByTestId("credit-detail"), ["display"])).display === "block", "its button opens the tenant's credit history under the card");
    await r0.getByRole("button", { name: "Close" }).click(); await p.waitForTimeout(300);
    const sw = p.getByTestId("credit-card-bar").getByTestId("card-switch");
    await sw.locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
    check(!/card-list/.test(await p.getByTestId("credit-table").getAttribute("class")) && (await tableRent()) === rentCard && await noSideScroll(p), `Table brings back the full table with the same figure (${rentCard})`);

    // Active Leasing: Available Units and the Leasing Pipeline.
    await phoneTab(p, "Active Leasing"); await p.waitForTimeout(1500);
    const vac = p.getByTestId("vacant-unit");
    if (await vac.count()) {
      const v0 = vac.first(), vl = await shownCards(v0);
      check(/card-list/.test(await p.getByTestId("vacant-table").getAttribute("class")) && ["title", "Days vacant", "SF", "Asking rent", "Plan target", "Leasing manager", "Best prospect"].every((k) => vl.includes(k)) && (await shownPlain(v0)) === 0, `Available Units: a card per unit with days vacant, SF, asking rent, plan target, the leasing manager and the best prospect (${vl.join(", ")})`);
      check((await firstShown(v0)) === "title", "the unit is the first line");
    } else check(false, "Available Units lists the vacant units of the sample fixture");
    check(await noSideScroll(p), "Active Leasing: nothing runs off the side");
    await FX.oneAsset(p); await p.waitForTimeout(600); // the tab opens on All; an asset's own view has Add prospect
    const add = p.getByRole("button", { name: /^(\+ )?Add prospect$/ }).first();
    // 1.3.3: a prospect is added and named on a computer; the phone then shows it as a card.
    check(!(await add.isVisible().catch(() => false)), "on a phone Add prospect is not shown (1.3.3)");
    if (await FX.onComputer(p, async () => { if (!(await add.count())) return false; await add.click(); await p.waitForTimeout(600); await p.getByTestId("prospect-row").first().getByLabel("Prospect", { exact: true }).fill("Sample Prospect Co"); await p.waitForTimeout(300); return true; })) {
      const pr = p.getByTestId("prospect-row").first(), pl = await shownCards(pr);
      check(/card-list/.test(await p.getByTestId("prospect-table").getAttribute("class")) && ["title", "chip", "Unit", "SF", "Proposed / SF", "Net effective", "vs. plan rent", "Next step", "Credit"].every((k) => pl.includes(k)) && (await shownPlain(pr)) === 0, `Leasing Pipeline: a card per prospect with its stage, unit, SF, proposed rent, net effective rent, rent against plan, next step and credit (${pl.join(", ")})`);

      check((await pr.getByLabel("Prospect", { exact: true }).inputValue()) === "Sample Prospect Co" && (await firstShown(pr)) === "title", "the prospect's name is the first line of the card");
      check(await noSideScroll(p), "with a prospect: nothing runs off the side");
      await p.getByTestId("prospect-card-bar").getByTestId("card-switch").locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
      check(!/card-list/.test(await p.getByTestId("prospect-table").getAttribute("class")) && (await pr.getByLabel("Prospect", { exact: true }).inputValue()) === "Sample Prospect Co", "Table brings back every column, with what was typed");
    } else check(false, "Active Leasing offers Add prospect on an asset");
    check((await p.getByTestId("leasing-scope-asset").count()) === 0 && (await p.getByTestId("leasing-showing").getAttribute("data-all")) === "false", "1.2.39: no second switch; the page says which asset it shows");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. A computer: the tables, as before ──
  {
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.saveLoadUpgrade(p);
    await FX.openTab(p, "Tenant Credit"); await p.waitForTimeout(1500);
    await p.getByRole("tab", { name: /^All tenants/ }).click(); await p.waitForTimeout(400);
    check((await style(p.getByTestId("credit-row").first(), ["display"])).display === "table-row" && !(await p.getByTestId("credit-card-bar").isVisible()), "Tenant Credit on a computer: rows of a table, no Cards / Table switch");
    await FX.openTab(p, "Active Leasing"); await p.waitForTimeout(1500);
    check((await p.getByTestId("vacant-unit").count()) === 0 || ((await style(p.getByTestId("vacant-unit").first(), ["display"])).display === "table-row" && !(await p.getByTestId("vacant-card-bar").isVisible())), "Active Leasing on a computer: rows of a table, no switch");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
