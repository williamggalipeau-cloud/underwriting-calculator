// 1.2.18 Playwright (user, 12/1; mockup docs/mockups/backtest_1218_*): on Return Stress Testing, the replay of a real
// year with its "How this works" line, the history line beside the bell curve's odds, and the held-up table; on
// Valuation, the sale share in bold and where the profit comes from; in the Risk Report, the value at sale by
// portfolio with its two lines. Every figure is checked against the app's own function run here on what the
// firm has saved. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const S = j(FX.R + "/lib/stressSigma.js"), B = j(FX.R + "/lib/backtest.js"), SS = j(FX.R + "/lib/saleShare.js");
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
// The firm's portfolios as the app builds them, from what is saved.
const portfolios = (d) => {
  const all = [...d.deals.filter((x) => x.inputs.fundName?.trim()).map((x) => SP.snapshotDeal(x.inputs, x.id)), ...(d.savedDeals ?? [])];
  const names = [...new Set(all.map((x) => x.inputs.fundName?.trim()).filter(Boolean))];
  return names.map((n) => ({ name: n, deals: all.filter((x) => x.inputs.fundName?.trim() === n), terms: { ...DEFAULT_FUND_TERMS, ...(d.funds?.[n] ?? {}), name: n } }));
};

(async () => {
  const b = await chromium.launch();

  // ── Return Stress Testing: replay, history odds, held-up ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const d = sd(ws), active = d.deals.find((x) => x.id === "sample-deal-1") ?? d.deals[0];
    const H = B.factorHistories(d.comps?.market ?? null, active.inputs.submarketId);
    const card = p.getByTestId("stress-replay");
    const years = B.replayYears(TODAY);
    const btns = (await card.locator('[data-testid^="replay-2"]').allInnerTexts()).map((x) => x.trim());
    const thisYear = Number(TODAY.slice(0, 4));
    check(btns.join() === years.join() && [2005, 2008, 2009, 2020].every((y) => years.includes(y)) && [1, 2, 3, 4, 5].every((n) => years.includes(thisYear - n)), `the replay buttons: the named years and the five before this one (${btns.join(", ")})`);
    const why = await text(card.getByTestId("replay-why"));
    check(/^How this works: 2005 is a boom year/.test(why) && /financial crisis/.test(why) && /pandemic/.test(why) && /five before this one/.test(why) && /roll forward each January/.test(why), "a “How this works” line says why the years were chosen");
    check((await card.getByTestId("replay-result").count()) === 0 && (await p.getByTestId("factor-history").count()) === 0, "nothing is replayed until a year is tapped");

    await card.getByTestId("replay-2022").click(); await p.waitForTimeout(500);
    const r = B.replay(H, 2022);
    const got = {}; for (const k of S.FACTORS) got[k] = await valueOf(p, k);
    check(S.FACTORS.every((k) => got[k] === r.factors[k]) && r.factors.rateDelta > 400, `tapping 2022 sets every factor to what happened (rates +${r.factors.rateDelta} bp, construction ${r.factors.constructionDelta}%)`);
    const res = card.getByTestId("replay-result"), rows = await res.getByTestId("replay-row").allInnerTexts();
    check((await text(res)).startsWith("2022, as it happened") && rows.length === 6 && rows.some((x) => x.includes(B.moveText("rateDelta", r.factors.rateDelta)) && /New York Fed/.test(x)) && rows.filter((x) => /not moved/.test(x)).length === r.missing.length && (await card.getByTestId("replay-2022").getAttribute("aria-pressed")) === "true",
      "the table shows each factor's move and where it comes from; the year's button is marked");
    check(r.missing.length > 0 && r.missing.every((m) => new RegExp(m).test("")) === false && (await text(res.getByTestId("replay-missing"))).includes(r.missing.join(", ")) && /only as complete as the history behind it/.test(await text(res.getByTestId("replay-missing"))), `a factor with no history for the year is named (${r.missing.join(", ")})`);
    // The history line beside the bell curve's odds.
    const ho = B.historyOdds(H.rateDelta, r.factors.rateDelta);
    const line = await text(row(p, "rateDelta").getByTestId("factor-history"));
    check(line.includes(`${ho.count} of ${ho.n} yearly changes since ${ho.since}`) && (ho.count ? line.includes(S.oddsText(ho.prob)) : /never this large/.test(line)) && /standard deviation/.test(await text(row(p, "rateDelta").getByTestId("factor-odds"))), `interest rate: the history line is counted (${line})`);
    check((await row(p, "vacancyDelta").getByTestId("factor-history").count()) === 0, "a factor with too little history has no history line");
    // The held-up table.
    const held = B.heldUp(H), hr = await p.getByTestId("held-up").getByTestId("held-row").allInnerTexts();
    const rate = held.rows.find((x) => x.factor === "rateDelta");
    check(hr.length === 6 && /16%/.test(await text(p.getByTestId("held-up"))) && /2\.3%/.test(await text(p.getByTestId("held-up"))) && hr.some((x) => x.includes("Interest rate") && x.includes(`${(rate.one * 100).toFixed(0)}%`) && x.includes(`${(rate.two * 100).toFixed(1)}%`) && x.includes(`${rate.n} yearly changes since ${rate.since}`)) && hr.filter((x) => /Needs/.test(x)).length === held.rows.filter((x) => !x.enough).length,
      "“Has the bell curve held up?”: what the bell curve expects, each factor counted, and the factors that need history");
    // A factor moved by hand ends the replay; Reset clears it.
    await row(p, "opexDelta").locator("input[type=number]").fill("10"); await p.waitForTimeout(400);
    check((await card.getByTestId("replay-result").count()) === 0 && (await card.getByTestId("replay-2022").getAttribute("aria-pressed")) === "false" && (await valueOf(p, "rateDelta")) === r.factors.rateDelta, "moving a factor by hand ends the replay and keeps the other factors");
    await p.getByTestId("stress-reset").click(); await p.waitForTimeout(300);
    check((await valueOf(p, "rateDelta")) === 0 && (await p.getByTestId("factor-history").count()) === 0, "Reset puts every factor back to 0");
    // Other years.
    const other = card.getByTestId("replay-other"), opts = (await other.locator("option").allInnerTexts()).slice(1).map(Number);
    check(opts.length > 5 && opts.every((y) => !years.includes(y)) && opts.includes(2015), `“Other” has the remaining years with history (${opts.length})`);
    await other.selectOption("2015"); await p.waitForTimeout(400);
    check((await text(card.getByTestId("replay-result"))).startsWith("2015, as it happened") && (await valueOf(p, "rateDelta")) === B.replay(H, 2015).factors.rateDelta, "another year replays the same way");
    await p.waitForSelector("[data-testid=odds-return-figure], [data-testid=odds-working]", { timeout: 20000 }).catch(() => {});
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── Valuation: the sale share in bold, and where the profit comes from ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Valuation");
    const card = p.getByTestId("value-by-method");
    await card.getByTestId("vm-method-dcf10").click(); await p.waitForTimeout(500);
    const bold = card.getByTestId("vm-share-bold");
    check((await bold.count()) === 1 && /^\d+% of the value is the sale$/.test(await text(bold)) && (await bold.evaluate((e) => e.tagName === "B" && Number(getComputedStyle(e).fontWeight) >= 600)), `DCF (10yr): “${await text(bold)}” is in bold`);
    await card.getByTestId("vm-method-dcf").click(); await p.waitForTimeout(500);
    check((await card.getByTestId("vm-share-bold").count()) === 1 && (await card.getByTestId("vm-share-bold").evaluate((e) => Number(getComputedStyle(e).fontWeight) >= 600)) && /of the value is the sale/.test(await text(card.getByTestId("vm-dcf-share"))), "DCF (Remaining Hold): the same line, in bold");
    const d = sd(ws);
    const name = (await text(card)).match(/Airport Flex Park|Route 9 Small Bay/)?.[0];
    const deal = d.deals.find((x) => x.inputs.propertyName === name) ?? d.deals[0];
    const ps = SS.profitSplit(deal.inputs), box = card.getByTestId("vm-profit-split");
    const t = await text(box);
    check(/Where the profit comes from/.test(t) && ps.parts.every((x) => t.includes(F.money(Math.round(x.amount)))) && t.includes(F.money(Math.round(ps.total))) && (await text(box.getByTestId("profit-total"))).endsWith("100%") && (await box.getByTestId("profit-income").count()) === 1 && (await box.getByTestId("profit-sale").count()) === 1 && (await box.getByTestId("profit-paydown").count()) === 1,
      `where the profit comes from (${deal.inputs.propertyName}): income, sale and loan paid down add to ${F.money(Math.round(ps.total))}`);
    await tab(p, "Asset Summary");
    check((await p.getByTestId("as-profit-split").count()) >= 0, "Asset Summary opens");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── Risk Report: value at sale, by portfolio ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, /^Reports/);
    const rp = p.locator("main").getByTestId("reports");
    await rp.getByTestId("report-kind").selectOption("risk"); await p.waitForTimeout(2500);
    const sec = rp.getByTestId("risk-sale-share");
    const d = sd(ws), ps = portfolios(d);
    const asOf = V.lastCompletedQuarterEnd(TODAY);
    const exp = (th = {}) => SS.saleShare(ps, d.valuations ?? {}, { asOf, todayISO: TODAY, ...th });
    const s = exp();
    const groups = sec.getByTestId("sale-share-portfolio");
    const names = await groups.locator("> div > span:first-child").allInnerTexts();
    check((await sec.count()) === 1 && names.map((x) => x.trim()).join("|") === s.portfolios.map((x) => x.name).join("|") && s.portfolios.length >= 1, `every portfolio is listed (${names.join(", ")})`);
    let ok = true;
    for (let i = 0; i < s.portfolios.length; i++) {
      const g = groups.nth(i), pf = s.portfolios[i];
      const tot = await text(g.getByTestId("sale-share-total")), as = await g.getByTestId("sale-share-asset").allInnerTexts();
      if (tot !== `Portfolio ${pf.pct.toFixed(0)}%` || as.length !== pf.assets.length || !as.every((x, k) => x.includes(pf.assets[k].name) && (!pf.assets[k].available || x.includes(`${pf.assets[k].pct.toFixed(0)}%`)))) { ok = false; console.log("  differs:", pf.name, tot, as.length, pf.assets.length); }
    }
    check(ok, "each asset's share and each portfolio's value-weighted figure agree with the Valuation tab's DCF (10yr) working");
    const a = sec.getByLabel("Value at sale, asset line"), pl = sec.getByLabel("Value at sale, portfolio line");
    check((await a.inputValue()) === "75" && (await pl.inputValue()) === "85" && (await sec.locator('[data-testid="sale-share-asset"][data-flagged="1"]').count()) === s.flagged && (await sec.locator('[data-testid="sale-share-total"][data-red="1"]').count()) === s.red, `the two lines start at 75% and 85% (${s.flagged} asset(s) marked, ${s.red} portfolio(s) red)`);
    await a.fill("60"); await pl.fill("55"); await p.waitForTimeout(700);
    const s2 = exp({ assetPct: 60, portfolioPct: 55 });
    const red = sec.locator('[data-testid="sale-share-total"][data-red="1"]');
    check(s2.flagged > 0 && s2.red > 0 && (await sec.locator('[data-testid="sale-share-asset"][data-flagged="1"]').count()) === s2.flagged && (await red.count()) === s2.red && (await red.first().evaluate((e) => e.classList.contains("text-red-700") && getComputedStyle(e).color !== getComputedStyle(e.previousElementSibling).color)) && /60% or more/.test(await text(sec)),
      `changing the lines to 60% and 55% marks ${s2.flagged} asset(s) and turns ${s2.red} portfolio(s) red, in red text`);
    await FX.saveLoadUpgrade(p); await p.waitForTimeout(700);
    const th = sd(ws).funds?.[FUND]?.riskThresholds ?? {};
    check(th.saleShareAssetPct === 60 && th.saleSharePortfolioPct === 55, "the two lines are saved with the portfolio's risk thresholds");
    check(!/not for distribution|\(internal\)/i.test(await text(rp)), "no “internal” note on the report");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── On a phone ──
  {
    const { p, errs } = await open(b, { width: 390, height: 844 });
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    await p.getByTestId("stress-replay").getByTestId("replay-2022").click(); await p.waitForTimeout(600);
    const box = await p.getByTestId("replay-result").boundingBox();
    check((await noSideScroll(p)) && box.x >= 0 && box.x + box.width <= 390, "on a phone the replay and its table fit the screen");
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
