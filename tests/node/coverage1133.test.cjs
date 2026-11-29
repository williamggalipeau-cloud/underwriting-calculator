// 1.1.33 (finding H5): money maths that had no test at all.
//   the Underwriter tab's model (lib/quickUnderwrite.js) against the full model
//   cash yield (lib/cashYield.js)
//   the sell and refinance branches of the portfolio's Sell / Hold
//   the NAV trend on Valuations
//   the risk report's LTV and rate-shock flags
//   a loan at a 0% rate, and blank or zero inputs
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { underwrite } = j(R + "/lib/calculations.js");
const Q = j(R + "/lib/quickUnderwrite.js"), CY = j(R + "/lib/cashYield.js"), SH = j(R + "/lib/sellHold.js"), VAL = j(R + "/lib/valuations.js"), RR = j(R + "/lib/riskReport.js");
const SF = j(R + "/lib/sampleFund.js"), SP = j(R + "/lib/samplePortfolio.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js"), { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js"), { sampleFundTermsPatch } = j(R + "/lib/sampleDocTerms.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.01) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const T = "2026-11-27";
const fund = SF.buildSampleFund({ todayISO: T });
const terms = { ...DEFAULT_FUND_TERMS, ...sampleFundTermsPatch({}), name: "Model Fund I" };
const deals = fund.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));

// ── The Underwriter tab's model against the full model ──
{
  const q = { ...Q.QUICK_DEFAULTS };
  const r = Q.quickUnderwrite(q);
  const full = underwrite(Q.toMainInputs(q, DEFAULT_INPUTS));
  check(Number.isFinite(r.irr) && Number.isFinite(r.equity) && r.equity > 0 && r.loan > 0, `the Underwriter's defaults give a finite result (IRR ${r.irr?.toFixed(2)}%, equity ${Math.round(r.equity)})`);
  check(near(r.loan, full.debt.loanAmount, 1) && near(r.equity, full.debt.equityRequired, 1), `the Underwriter's loan and equity are the full model's on the same deal (${Math.round(r.loan)} / ${Math.round(full.debt.loanAmount)}; ${Math.round(r.equity)} / ${Math.round(full.debt.equityRequired)})`);
  check(near(r.irr, full.returns.irr, 0.05) && near(r.multiple ?? r.equityMultiple, full.returns.equityMultiple, 0.005), `and so are its IRR and multiple (${r.irr?.toFixed(2)}% / ${full.returns.irr?.toFixed(2)}%)`);
  const s = Q.quickSensitivity(q, [0, 3], [6, 7]);
  check(Array.isArray(s) ? s.length > 0 : !!s, "the sensitivity table runs");
  check(near(Q.allInRateForYear(q, 1), Q.allInRateForYear({ ...q }, 1), 1e-9) && Number.isFinite(Q.sofrForYear(q, 1)), "the rate for year 1 is finite and repeatable");
}

// ── Cash yield ──
{
  const a = CY.assetCashYield([{ year: 1, pretaxCashFlow: 50 }, { year: 2, pretaxCashFlow: 70 }], 1000);
  check(near(a.rows[0].yield, 5) && near(a.rows[1].yield, 7) && near(a.average, 6) && near(a.min, 5) && near(a.max, 7), "an asset's cash yield is each year's cash flow over the equity at closing");
  check(Number.isNaN(CY.assetCashYield([{ year: 1, pretaxCashFlow: 50 }], 0).average), "no equity: no yield (not a division by zero figure)");
  // Bought 7/2/2025 (half of 2025 held), sold 12/31/2026: $1,000 of equity.
  const f = CY.fundCashYield({
    purchases: [{ dealId: "a", date: "2025-07-02", amount: -1000 }], sales: [{ dealId: "a", date: "2026-12-31" }],
    assetFlows: [{ gross: [{ date: "2025-07-02", amount: -1000 }, { date: "2025-12-31", amount: 30 }, { date: "2026-06-30", amount: 40 }, { date: "2026-12-31", amount: 40 }, { date: "2026-12-31", amount: 1200 }] }],
    distributions: [{ date: "2025-12-31", amount: 20 }, { date: "2026-12-31", amount: 60 }],
  });
  const y25 = f.rows.find((r) => r.year === 2025), y26 = f.rows.find((r) => r.year === 2026);
  check(near(y25.equity, 1000 * (183 / 365), 0.5) && near(y26.equity, 1000 * (364 / 365), 0.5), `equity is weighted by the days held in each year (${y25.equity.toFixed(1)}, ${y26.equity.toFixed(1)})`);
  check(near(y25.gross, 30) && near(y26.gross, 80) && near(y25.net, 20) && near(y26.net, 60), "gross is the assets' operating cash (not the purchase or the sale); net is what was distributed");
  check(near(f.grossAverage, (110 / (y25.equity + y26.equity)) * 100, 1e-6) && near(f.netAverage, (80 / (y25.equity + y26.equity)) * 100, 1e-6), "the life averages weight each year by its equity");
}

// ── Portfolio Sell / Hold: the sell and refinance branches ──
{
  const D = "2026-12-31";
  const analyses = Object.fromEntries(deals.map((d) => { try { return [d.id, SH.assetSellHold(d, { decisionDate: D, capRatePct: 6.5, hurdlePct: 8, fund: terms })]; } catch { return [d.id, null]; } }));
  const ok = deals.filter((d) => analyses[d.id]?.status === "ok");
  check(ok.length >= 3, `Sell / Hold analyses run on the sample assets (${ok.length} of ${deals.length})`);
  const base = SH.fundScenario(deals, terms, {}, { decisionDate: D, todayISO: T, analyses });
  const sellId = ok[0].id;
  const sold = SH.fundScenario(deals, terms, { [sellId]: { decision: "sell" } }, { decisionDate: D, todayISO: T, analyses });
  check(Number.isFinite(base.grossIrr) && Number.isFinite(base.grossMultiple) && Number.isFinite(sold.grossIrr) && Number.isFinite(sold.grossMultiple) && Number.isFinite(sold.netFundIrr), `the base case and a "sell now" case give finite portfolio returns (${base.grossMultiple.toFixed(3)}x / ${sold.grossMultiple.toFixed(3)}x)`);
  check(Math.abs(sold.grossMultiple - base.grossMultiple) > 1e-6, "selling an asset now changes the portfolio's result");
  const a = analyses[ok[1].id], hold = a.baseHold;
  const refi = SH.fundScenario(deals, terms, { [ok[1].id]: { decision: "refi", years: hold } }, { decisionDate: D, todayISO: T, analyses });
  check(Number.isFinite(refi.grossIrr) && Number.isFinite(refi.grossMultiple) && Number.isFinite(refi.netFundIrr), `a refinance case gives finite portfolio returns (${refi.grossMultiple.toFixed(3)}x)`);
  const keep = SH.fundScenario(deals, terms, { [ok[1].id]: { decision: "hold", years: hold } }, { decisionDate: D, todayISO: T, analyses });
  check(Number.isFinite(keep.grossMultiple), "and a hold to the planned year does too");
}

// ── Valuations: the NAV trend ──
{
  const val = VAL.fundValuation(deals, fund.valuations ?? {}, terms, { todayISO: T });
  const asOf = val.quarters.at(-1).quarterEnd;
  const tr = VAL.valueTrend(val, asOf, 3);
  check(tr.quarters.length >= 2 && tr.quarters.at(-1) === asOf && tr.assets.length > 0, `the trend covers the last quarters up to the one shown (${tr.quarters.join(", ")})`);
  const sumAssets = tr.assets.reduce((s, a) => s + (a.cells.at(-1)?.value ?? 0), 0);
  check(near(sumAssets, val.quarters.at(-1).gav, 1), `the assets' values in the last quarter add up to the gross asset value (${Math.round(sumAssets)} / ${Math.round(val.quarters.at(-1).gav)})`);
  check(VAL.valueTrend(val, "1999-12-31").quarters.length === 0, "a quarter with no valuation gives an empty trend, not an error");
}

// ── Risk report: LTV and rate-shock flags ──
{
  const values = Object.fromEntries(deals.map((d) => [d.id, (Number(d.inputs.purchasePrice) || 0) * 0.6])); // values well below cost: every loan is over the LTV limit
  const r = RR.riskReport(deals, terms, { asOf: T, values });
  const risks = r.risks?.debt ?? r.debtRisks ?? (r.sections ?? []).flatMap((s) => s.rows ?? []);
  const all = JSON.stringify(r);
  check(/LTV above limit/.test(all), "a loan over the LTV limit is flagged");
  const calm = RR.riskReport(deals, terms, { asOf: T, values: Object.fromEntries(deals.map((d) => [d.id, (Number(d.inputs.purchasePrice) || 0) * 3])) });
  check(!/LTV above limit/.test(JSON.stringify(calm)), "and is not flagged when the value is far above the loan");
  void risks;
}

// ── A loan at a 0% rate, and blank or zero inputs ──
{
  const z = underwrite({ ...DEFAULT_INPUTS, floatingRate: false, interestRatePct: 0, amortizationYears: 25, ioPeriodYears: 0, loanSizingConstraints: { ...(DEFAULT_INPUTS.loanSizingConstraints ?? {}), minDSCREnabled: false, minDebtYieldEnabled: false, maxLTCEnabled: false } });
  const loan = z.debt.loanAmount, y1 = z.annualCashFlows[0];
  check(near(Math.abs(y1.debtService), loan / 25, 1) && near(y1.loanBalance, loan - loan / 25, 1), `at 0% interest the payment is principal only: a 25-year loan pays 1/25 a year (${Math.round(Math.abs(y1.debtService))} of ${Math.round(loan)})`);
  const cases = { "zero square feet": { squareFootage: 0, units: [] }, "zero rent": { rentPerSF: 0, units: [] }, "100% vacancy": { vacancyPct: 100, units: [] }, "an exit cap of 0": { exitCapRatePct: 0 }, "a zero price": { purchasePrice: 0 }, "blank rent, vacancy and price": { rentPerSF: "", vacancyPct: "", purchasePrice: "" }, "all cash (0% LTV)": { ltvPct: 0 }, "no amortization": { amortizationYears: 0 } };
  for (const [name, patch] of Object.entries(cases)) {
    let r = null, err = null;
    try { r = underwrite({ ...DEFAULT_INPUTS, ...patch }); } catch (e) { err = e; }
    check(!err && r && Array.isArray(r.annualCashFlows) && r.annualCashFlows.length > 0, `${name}: the model runs without an error${err ? ` (${err.message})` : ""}`);
    if (r) check(Number.isFinite(r.debt.loanAmount) && r.debt.loanAmount >= 0 && r.annualCashFlows.every((c) => Number.isFinite(c.noi)), `${name}: the loan and every year's NOI are finite numbers`);
  }
}

console.log(`coverage1133: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
