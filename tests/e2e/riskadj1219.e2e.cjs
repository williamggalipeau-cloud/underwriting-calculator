const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const S = j(FX.R + "/lib/stressSigma.js"), RA = j(FX.R + "/lib/riskAdjusted.js"), C = j(FX.R + "/lib/calculations.js");
const SP = j(FX.R + "/lib/samplePortfolio.js"), V = j(FX.R + "/lib/valuations.js"), F = j(FX.R + "/lib/format.js");
const { DEFAULT_FUND_TERMS } = j(FX.R + "/lib/fundTerms.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = SP.SAMPLE_FUND_NAME;
const TODAY = new Date().toLocaleDateString("en-CA");
const LABEL = { vacancyDelta: "Higher Unit Vacancy", rentEscDelta: "Lower Rent Increases", rateDelta: "Interest Rate Rise", exitCapDelta: "Exit Cap Rate Expansion", opexDelta: "Operating Expense Overrun", constructionDelta: "Construction / TI Overrun" };

const open = async (b, viewport = { width: 1280, height: 900 }) => {
  saved = null;
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, acceptDownloads: true });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, ws };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const row = (p, k) => p.locator("div", { has: p.locator(`> div.flex.items-center.gap-4:has-text("${LABEL[k]}")`) }).last();
const valueOf = async (p, k) => Number(await row(p, k).locator("input[type=number]").inputValue());
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
const text = async (loc) => (await loc.innerText()).replace(/\s+/g, " ").trim();
const f1 = (n) => `${n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const f2 = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const volsOf = async (p) => { const out = {}; for (const k of S.FACTORS) out[k] = Number(await p.getByTestId("stress-sigma").getByLabel(`${S.FACTOR_LABELS[k]} volatility`).inputValue()); return out; };

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const card = p.getByTestId("stress-risk-adjusted");
    check((await card.count()) === 1 && /Risk-adjusted return/.test(await text(p.getByTestId("stress-fold-risk"))), "the Risk-adjusted return card is on Return Stress Testing (1.2.35: in its fold)");
    await card.getByTestId("ra-sharpe").waitFor({ timeout: 30000 });
    const d = sd(ws), active = d.deals.find((x) => x.id === "sample-deal-1") ?? d.deals[0];
    const rf = Number(await card.getByLabel("Risk-free rate").inputValue()), tg = Number(await card.getByLabel("Target IRR").inputValue());
    const rf0 = RA.defaultRiskFree(active.inputs, { todayISO: TODAY }), tg0 = RA.defaultTarget(active.inputs, C.underwrite(active.inputs).returns.irr);
    check(rf > 0 && rf < 10 && tg === tg0.pct && (await text(card.getByTestId("ra-how"))).includes(tg0.source) && /forward curve, 1-month Term SOFR/.test(await text(card.getByTestId("ra-how"))), `the two rates start from the app's own figures (risk-free ${rf}%, target ${tg}%: ${tg0.source})`);
    // The same figures worked here: the simulation's outcomes on the standard deviations the screen shows.
    const vol = await volsOf(p);
    const zero = Object.fromEntries(S.FACTORS.map((k) => [k, 0]));
    const sim = S.simulate(active.inputs, zero, { vol, paths: 2000, seed: 7 });
    const exp = (o = {}) => RA.riskAdjusted(sim.outcomes, { riskFreePct: rf, targetPct: tg, ...o });
    const got = async () => ({ mean: await text(card.getByTestId("ra-mean")), sd: await text(card.getByTestId("ra-sd")), sharpe: await text(card.getByTestId("ra-sharpe")), sortino: await text(card.getByTestId("ra-sortino")), miss: await text(card.getByTestId("ra-miss")), loss: await text(card.getByTestId("ra-loss")), p5: await text(card.getByTestId("ra-p5")) });
    const same = (g, r) => g.mean === f1(r.mean) && g.sd === `${r.sd.toFixed(1)} pts` && g.sharpe === f2(r.sharpe) && g.sortino === (r.sortino == null ? "—" : f2(r.sortino)) && g.miss === `${r.missPct.toFixed(0)}%` && g.loss === `${r.lossPct.toFixed(0)}%` && g.p5 === f1(r.p5);
    let g = await got(), r = exp();
    check(same(g, r), `expected IRR ${g.mean}, spread ${g.sd}, Sharpe ${g.sharpe}, Sortino ${g.sortino}, missing the target ${g.miss}, worst 5% ${g.p5}: each is the simulation's own outcomes worked again`);
    const bars = card.getByTestId("ra-histogram").locator("> div");
    check((await bars.count()) === RA.RISK_BINS && (await bars.evaluateAll((els) => els.map((e) => e.getAttribute("data-zone")).join())) === r.histogram.map((h) => h.zone).join(), "the chart has a bar for each band of outcomes, marked a loss, below the target, or over it");
    // The card does not move with the sliders.
    const row = p.locator("div", { has: p.locator('> div.flex.items-center.gap-4:has-text("Interest Rate Rise")') }).last();
    await row.locator("input[type=number]").fill("200"); await p.waitForTimeout(1500);
    check(same(await got(), r), "moving a stress factor does not change the card: it is the asset with no factor moved");
    // Typing the two rates.
    await card.getByLabel("Risk-free rate").fill("2"); await card.getByLabel("Target IRR").fill("8"); await p.waitForTimeout(500);
    g = await got(); r = RA.riskAdjusted(sim.outcomes, { riskFreePct: 2, targetPct: 8 });
    check(same(g, r) && (await text(card)).includes("Chance of missing the 8.0% target"), `a risk-free rate of 2% and a target of 8% re-work the ratios and the downside (Sharpe ${g.sharpe}, missing ${g.miss})`);
    await card.getByLabel("Target IRR").fill(""); await p.waitForTimeout(400);
    check(Number(await card.getByLabel("Target IRR").inputValue()) === tg0.pct, "clearing a box puts its starting figure back");
    check(!/Information ratio/i.test(await text(card)), "asset level only: no information ratio");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }
  {
    const { p, errs } = await open(b, { width: 390, height: 844 });
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const card = p.getByTestId("stress-risk-adjusted");
    await card.getByTestId("ra-sharpe").waitFor({ timeout: 30000 });
    const box = await card.boundingBox();
    check((await noSideScroll(p)) && box.x >= 0 && box.x + box.width <= 390, "on a phone the card fits the screen");
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
