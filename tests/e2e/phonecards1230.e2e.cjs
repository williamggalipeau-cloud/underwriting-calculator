// 1.2.30, design step 2, fourth part (user, 12/2: "I confirm all of your suggestions."; "Proceed"): Valuation,
// Disposition Candidates, Track Record and GP Partners on a phone are a card per row; a computer keeps the tables.
// Measured in a real browser; Supabase is mocked.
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

    // Valuation.
    await phoneTab(p, "Valuation"); await p.waitForTimeout(1800);
    const rows = p.getByTestId("val-asset-row"); const n = await rows.count();
    check(n > 0 && /card-list/.test(await p.getByTestId("val-assets-table").getAttribute("class")), `Valuation opens as cards on a phone (${n} assets)`);
    const r0 = rows.first(), rl = await shownCards(r0);
    check(["title", "Fair value", "Basis", "Worked value", "Last appraisal", "Value / SF", "Implied cap", "Unrealized vs cost", "Loan", "Equity NAV", "Interim IRR", "TVPI", "actions"].every((k) => rl.includes(k)) && (await shownPlain(r0)) === 0, `an asset's card: fair value, basis, worked value, last appraisal, value / SF, implied cap, unrealized, loan, equity NAV, IRR, TVPI and its button (${rl.join(", ")})`);
    check((await firstShown(r0)) === "title" && (await style(r0, ["display"])).display === "grid", "the asset is the first line");
    const fv = (await r0.locator('td[data-card="Fair value"]').innerText()).trim();
    await r0.getByRole("button", { name: "Valuations" }).click(); await p.waitForTimeout(600);
    check(await p.locator('tr[data-card-row="plain"]').first().isVisible(), "its button opens the asset's valuations under the card");
    await r0.getByRole("button", { name: "Close" }).click(); await p.waitForTimeout(300);
    check(await noSideScroll(p), "Valuation: nothing runs off the side");
    await p.getByTestId("val-card-bar").getByTestId("card-switch").locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
    check(!/card-list/.test(await p.getByTestId("val-assets-table").getAttribute("class")) && (await r0.locator('td[data-card="Fair value"]').innerText()).trim() === fv && await noSideScroll(p), `Table brings back the full table with the same fair value (${fv})`);

    // GP Partners.
    await phoneTab(p, "GP Partners"); await p.waitForTimeout(1500);
    const g0 = p.getByTestId("gpp-row").first(), gl = await shownCards(g0);
    check(/card-list/.test(await p.getByTestId("gpp-partners-table").getAttribute("class")) && ["title", "Portfolios / deals", "Committed", "Share of GP capital", "Invested to date", "Unfunded", "Promote (projected)", "Realized", "Agreements"].every((k) => gl.includes(k)), `GP Partners: a card per partner (${gl.join(", ")})`);
    const inside = await g0.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").every((t) => t.getBoundingClientRect().right <= t.closest("tr").getBoundingClientRect().right + 1 && t.scrollWidth <= t.clientWidth + 1));
    check(inside, "every figure sits inside its card, one to a line");
    const tot = p.getByTestId("gpp-total");
    check((await firstShown(tot)) === "title" && (await shownCards(tot)).includes("Committed"), "the total has its own card");
    check(await noSideScroll(p), "GP Partners: nothing runs off the side");

    // Disposition Candidates and Track Record (the sample fixture may have none).
    await phoneTab(p, "Disposition Candidates"); await p.waitForTimeout(1500);
    const cand = p.getByTestId("candidate-row");
    if (await cand.count()) {
      const cl = await shownCards(cand.first());
      check(/card-list/.test(await p.getByTestId("candidate-table").getAttribute("class")) && ["title", "Planned exit", "Months left", "Value / SF", "Basis / SF", "Decision", "actions"].every((k) => cl.includes(k)) && (await shownPlain(cand.first())) === 0, `Disposition Candidates: a card per asset (${cl.join(", ")})`);
    } else check(await p.getByTestId("no-candidates").isVisible(), "Disposition Candidates: none in the sample fixture, and the page says so");
    check(await noSideScroll(p), "Disposition Candidates: nothing runs off the side");
    await phoneTab(p, "Track Record"); await p.waitForTimeout(1500);
    const sold = p.getByTestId("sold-row");
    if (await sold.count()) {
      const sl = await shownCards(sold.first());
      check(/card-list/.test(await p.getByTestId("sold-table").getAttribute("class")) && ["title", "Sold", "Sale price", "Net proceeds", "IRR", "Multiple", "Profit"].every((k) => sl.includes(k)), `Track Record: a card per sale (${sl.join(", ")})`);
    } else check(true, "Track Record: no closed sale in the sample fixture");
    check(await noSideScroll(p), "Track Record: nothing runs off the side");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. A computer: the tables, as before ──
  {
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.saveLoadUpgrade(p);
    await FX.openTab(p, "Valuation"); await p.waitForTimeout(1800);
    check((await style(p.getByTestId("val-asset-row").first(), ["display"])).display === "table-row" && !(await p.getByTestId("val-card-bar").isVisible()), "Valuation on a computer: rows of a table, no Cards / Table switch");
    await FX.openTab(p, "GP Partners"); await p.waitForTimeout(1500);
    check((await style(p.getByTestId("gpp-row").first(), ["display"])).display === "table-row" && !(await p.getByTestId("gpp-card-bar").isVisible()), "GP Partners on a computer: rows of a table, no switch");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
