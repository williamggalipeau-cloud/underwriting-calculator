// 1.2.18 (user, 12/1; mockup docs/mockups/backtest_1218_*): the bell curve against what happened, the replay of a
// real year, the share of an asset's value that is the sale (bold, and by portfolio in the risk report), where
// the profit comes from, and the "internal" notes taken off. Everything is re-worked here from the figures the
// app already holds, so each new figure ties to its source.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 1e-6) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;

const B = j(R + "/lib/backtest.js"), PH = j(R + "/lib/publicHistory.js"), S = j(R + "/lib/stressSigma.js");
const SS = j(R + "/lib/saleShare.js"), VM = j(R + "/lib/valuationMethods.js"), V = j(R + "/lib/valuations.js"), C = j(R + "/lib/calculations.js");
const RR = j(R + "/lib/riskReport.js"), SP = j(R + "/lib/samplePortfolio.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");

// ── A. Each factor's history of yearly moves ──
const H = B.factorHistories(null, null);
{
  const rate = PH.nationalFigure(null, "rateDelta"), con = PH.nationalFigure(null, "constructionDelta"), rent = PH.nationalFigure(null, "rentEscDelta");
  check(H.rateDelta.moves.length === rate.changes.length && H.rateDelta.moves.every((m, i) => near(m.move, rate.changes[i].change) && m.period === rate.changes[i].quarter), "interest rate: a move is the change over the year, as received");
  const mean = con.changes.reduce((s, c) => s + c.change, 0) / con.changes.length;
  check(near(H.constructionDelta.mean, mean) && H.constructionDelta.moves.every((m, i) => near(m.move, con.changes[i].change - mean)), "construction cost: a move is the year's growth against the average growth (an overrun)");
  const rmean = rent.changes.reduce((s, c) => s + c.change, 0) / rent.changes.length;
  check(H.rentEscDelta.moves.every((m, i) => near(m.move, rmean - rent.changes[i].change)), "rent growth: a move is the average growth less the year's growth (a cut)");
  check(H.vacancyDelta === null && H.exitCapDelta === null, "with no Market Data and no data service, vacancy and cap rates have no history");
  check(near(H.rateDelta.sd, rate.sd) && near(H.constructionDelta.sd, con.sd) && near(H.rentEscDelta.sd, rent.sd), "the standard deviation of the moves is the one the Return Stress Testing table already shows");
  check(H.rateDelta.since === 2001 && H.rateDelta.years === rate.years && /New York Fed/.test(H.rateDelta.label), `the history says where it comes from and since when (${H.rateDelta.label}, ${H.rateDelta.since})`);
}

// ── B. History odds, counted ──
{
  const h = H.rateDelta, o = B.historyOdds(h, 300), count = h.moves.filter((m) => m.move >= 300).length;
  check(o.count === count && o.n === h.moves.length && near(o.prob, count / h.moves.length) && o.since === 2001 && count > 0, `a rise of 300 bp or more: ${o.count} of ${o.n} yearly changes`);
  check(B.historyOdds(h, 0) === null && B.historyOdds(h, -50) === null && B.historyOdds(null, 100) === null, "no history odds for a factor not moved, a move that helps, or no history");
  check(B.historyOdds({ ...h, years: 14.75 }, 100).thin === true && !B.historyOdds({ ...h, years: 15 }, 100).thin && B.HISTORY_MIN_YEARS === 15, "a history shorter than 15 years is not counted from");
  check(B.historyOdds(h, 100000).count === 0 && B.historyOdds(h, 100000).prob === 0, "a move larger than any on record counts none");
  const all = B.allHistoryOdds(H, { rateDelta: 300, vacancyDelta: 5 });
  check(all.rateDelta.count === count && all.vacancyDelta === null && all.opexDelta === null, "every factor at once");
}

// ── C. Has the bell curve held up? ──
{
  const t = B.heldUp(H);
  check(near(t.expects.one, S.tailProb(1)) && near(t.expects.two, S.tailProb(2)) && Math.round(t.expects.one * 100) === 16 && Math.round(t.expects.two * 1000) === 23, "the bell curve expects 16% of years beyond 1 standard deviation and 2.3% beyond 2");
  const r = t.rows.find((x) => x.factor === "rateDelta"), h = H.rateDelta;
  check(r.enough && r.oneCount === h.moves.filter((m) => m.move > h.sd).length && r.twoCount === h.moves.filter((m) => m.move > 2 * h.sd).length && near(r.one, r.oneCount / r.n) && near(r.two, r.twoCount / r.n), "interest rate: the shares are counted from the same moves");
  check(t.rows.length === S.FACTORS.length && t.rows.filter((x) => !x.enough).map((x) => x.factor).join() === "vacancyDelta,exitCapDelta", "a factor with no history, or too little, is listed as needing it");
}

// ── D. Replay a real year ──
{
  check(B.replayYears("2026-12-01").join() === "2005,2008,2009,2020,2021,2022,2023,2024,2025", "the buttons in 2026: the named years and the five years before this one");
  check(B.replayYears("2027-01-02").join() === "2005,2008,2009,2020,2022,2023,2024,2025,2026" && B.replayYears("2024-06-30").join() === "2005,2008,2009,2019,2020,2021,2022,2023", "the five years roll with the date; a year is listed once");
  const r = B.replay(H, 2022), q4 = (k) => H[k].moves.find((m) => m.year === 2022 && m.q === 4);
  check(r.factors.rateDelta === Math.round(q4("rateDelta").move) && r.factors.rateDelta > 400 && near(r.factors.constructionDelta, Math.round(q4("constructionDelta").move * 10) / 10), `2022: each factor is its move from the fourth quarter of 2021 to the fourth of 2022 (rates +${r.factors.rateDelta} bp)`);
  check(r.factors.vacancyDelta === 0 && r.factors.exitCapDelta === 0 && r.missing.join() === "Vacancy,Exit cap" && r.rows.filter((x) => !x.moved).length === 2 && r.moved === 4, "a factor with no history for the year is left at 0 and named");
  check(B.replay(H, 2008).factors.rateDelta < 0, "a move that helped is replayed as it happened (rates fell in 2008)");
  check(/in the year, against a .*% average/.test(r.rows.find((x) => x.factor === "constructionDelta").detail) && B.moveText("rateDelta", 426) === "+426 bp" && B.moveText("constructionDelta", 16.5) === "+16.5%" && B.moveText("vacancyDelta", -1.2) === "-1.2 pts", "each row says how the move was worked out, in the factor's unit");
  const ys = B.yearsWithHistory(H);
  check(ys[0] === 2025 && ys.includes(2001) && ys.every((y, i) => i === 0 || y < ys[i - 1]), "“Other” lists every year with history, newest first");
  check(S.FACTORS.every((k) => k in r.factors) && Object.keys(r.factors).length === S.FACTORS.length, "a replay sets every factor the Return Stress Testing tab has");
}

// ── E. Value at sale, and where the profit comes from (the sample fund) ──
const T = "2026-12-01", Q = "2026-09-30";
const f = buildSampleFund({ todayISO: T });
const deals = f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));
const FUND = SP.SAMPLE_FUND_NAME;
const terms = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: FUND, ...f.termsPatch };
{
  const s = SS.saleShare([{ name: FUND, deals, terms }], f.valuations, { asOf: Q, todayISO: T });
  const val = V.fundValuation(deals, f.valuations, terms, { todayISO: T }), tbl = VM.workedTable(deals, val, Q);
  const p = s.portfolios[0];
  check(s.assetPct === 75 && s.portfolioPct === 85 && s.portfolios.length === 1 && p.assets.length === tbl.length && tbl.length >= 5, `one portfolio, every asset valued (${p.assets.length})`);
  check(p.assets.every((a) => { const m = tbl.find((t) => t.id === a.id).worked.byId.dcf10; return a.available && near(a.pct, m.salePct) && near(a.value, m.gross) && near(a.sale, m.sale.pv) && near(a.pct, (m.sale.pv / m.gross) * 100); }), "each asset's share is the Valuations tab's own “% of the value is the sale”, DCF (10yr)");
  const value = p.assets.reduce((x, a) => x + a.value, 0), sale = p.assets.reduce((x, a) => x + a.sale, 0);
  check(near(p.pct, (sale / value) * 100) && near(p.value, value) && near(p.sale, sale), `the portfolio's figure weights each asset by its value (${p.pct.toFixed(1)}%)`);
  check(!p.red && p.flagged === 0 && s.flagged === 0, "on the sample assets nothing reaches 75% or 85%");
  const mid = (Math.min(...p.assets.map((a) => a.pct)) + Math.max(...p.assets.map((a) => a.pct))) / 2;
  const t2 = SS.saleShare([{ name: FUND, deals, terms }], f.valuations, { asOf: Q, todayISO: T, assetPct: mid, portfolioPct: p.pct - 1 }).portfolios[0];
  check(t2.red && t2.flagged === p.assets.filter((a) => a.pct >= mid).length && t2.flagged > 0 && t2.flagged < p.assets.length && t2.assets.every((a) => a.flagged === a.pct >= mid), "lower lines mark the assets at or over the asset line and turn the portfolio red");
  const exact = SS.saleShare([{ name: FUND, deals, terms }], f.valuations, { asOf: Q, todayISO: T, assetPct: p.assets[0].pct, portfolioPct: p.pct }).portfolios[0];
  check(exact.red && exact.assets[0].flagged, "exactly at a line counts as at the line");
  const two = SS.saleShare([{ name: "A", deals: deals.slice(0, 3), terms }, { name: "B", deals: deals.slice(3), terms }, { name: "Empty", deals: [], terms }], f.valuations, { asOf: Q, todayISO: T });
  check(two.portfolios.length === 2 && two.portfolios[0].assets.length === 3 && near(two.portfolios[0].value + two.portfolios[1].value, p.value, 1e-3), "assets are grouped by portfolio; a portfolio with no asset is left out");
  // The risk report: thresholds, Excel rows.
  check(RR.DEFAULT_RISK_THRESHOLDS.saleShareAssetPct === 75 && RR.DEFAULT_RISK_THRESHOLDS.saleSharePortfolioPct === 85 && /Value at sale/.test(RR.RISK_THRESHOLD_LABELS.saleShareAssetPct), "the two lines are risk thresholds of the portfolio: 75% and 85% unless changed");
  const rows = SS.saleShareRows(s);
  check(rows[0][0].startsWith("Value at sale") && rows[1][0] === FUND && near(rows[1][3], p.pct) && rows.slice(2, 2 + p.assets.length).every((r, i) => r[0].trim() === p.assets[i].name && near(r[3], p.assets[i].pct)), "the Excel rows carry the same figures");
  const r = RR.riskReport(deals, terms, { asOf: Q, values: {} });
  r.saleShare = s;
  const x = RR.riskXlsx(FUND, r);
  check(x.some((row) => String(row[0]).startsWith("Value at sale")) && !/INTERNAL|not for distribution/.test(JSON.stringify(x)) && r.thresholds.saleShareAssetPct === 75, "the risk report's Excel file has the section, and no “internal” note");
}
{
  for (const d of deals.slice(0, 4)) {
    const r = C.underwrite(d.inputs), p = SS.profitSplit(d.inputs);
    const cf = r.annualCashFlows.reduce((s, c) => s + c.pretaxCashFlow, 0);
    check(near(p.income + p.sale + p.paydown, p.total, 1e-3) && near(p.total, (r.returns.equityMultiple - 1) * r.returns.totalEquityInvested, 1) && near(p.income, cf, 1e-3) && near(p.sale, r.returns.exitValue - r.returns.sellingCosts - r.debt.totalCost, 1e-3)
      && near(p.paydown, r.debt.totalCost - r.returns.totalEquityInvested - r.annualCashFlows.at(-1).loanBalance, 1) && near(p.parts.reduce((s, x) => s + x.pct, 0), 100, 1e-6),
      `${d.inputs.propertyName}: income, sale and loan paid down add to the profit behind the equity multiple`);
  }
  const amort = SS.profitSplit({ ...deals[0].inputs, interestOnlyYears: 0, interestOnlyMonths: 0 });
  check(amort.paydown >= 0 && near(amort.income + amort.sale + amort.paydown, amort.total, 1e-3), "the three parts still add when the loan is paid down");
}

// ── F. The screens, and the “internal” notes ──
{
  const st = read("components/StressTest.jsx"), vm = read("components/ValueByMethod.jsx"), rr = read("components/RiskReport.jsx");
  check(/data-testid="stress-replay"/.test(st) && /data-testid="replay-why"/.test(st) && /How this works:/.test(st) && /roll forward each January/.test(st) && /data-testid="held-up"/.test(st) && /data-testid="factor-history"/.test(st), "Return Stress Testing has the replay card with its “How this works” line, the history line and the held-up table");
  check((vm.match(/data-testid="vm-share-bold"/g) ?? []).length === 2 && /<ProfitSplit /.test(vm) && /<ProfitSplit /.test(read("components/AssetSummary.jsx")), "the sale share is bold in both DCF workings; the profit split is on Valuations and Asset Summary");
  check(/testId="risk-sale-share"/.test(rr) && /saleShareAssetPct/.test(rr) && /portfolios=\{allPortfolios\}/.test(read("components/Reports.jsx")), "the risk report has the section, its two lines, and every portfolio");
  const strip = (s) => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");
  const files = ["lib/quarterlyReportPdf.js", "lib/assetReportPdf.js", "lib/riskReportPdf.js", "lib/customReportPdf.js", "lib/gpEconomicsPdf.js", "lib/benchmarkPdf.js", "lib/riskReport.js", "lib/quarterlyReport.js", "lib/gpPartners.js", "lib/gpEconomics.js", "lib/firmEconomics.js", "lib/benchmarks.js", "components/Reports.jsx", "components/Benchmarking.jsx", "components/FirmEconomics.jsx", "components/GpPartners.jsx", "components/GpEconomics.jsx", "app/layout.jsx"];
  const left = files.filter((p) => /INTERNAL|\(internal\)|\(internal;|not for distribution|Internal: |Internal\. /i.test(strip(read(p)).replace(/doc\.internal/g, "")) && /INTERNAL -|INTERNAL ·|· INTERNAL|\(internal\)|\(internal;|not for distribution|"Internal: |Internal\. |INTERNAL,/.test(strip(read(p))));
  check(left.length === 0, `no “internal” note is left on a report, an export or a title (${left.join(", ") || "none"})`);
  check(/Appraisal \/ Internal/.test(read("components/Valuations.jsx")) && /Internal limit/.test(read("components/FundLimits.jsx")) && /Internal spreadsheet/.test(read("components/Pipeline.jsx")) && /Licensed data/.test(read("components/Benchmarking.jsx")), "the four other uses stay: the valuation source, internal limits, the internal spreadsheet, licensed data");
  check(/CRE Intelligence and Analytics/.test(read("app/layout.jsx")) && /CRE Intelligence and Analytics/.test(read("README.md")) && /^# Baywise · CRE Intelligence and Analytics/.test(read("docs/USER_MANUAL.md")), "the titles carry the subtitle");
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
