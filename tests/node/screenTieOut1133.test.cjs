// 1.1.33 (finding C6): the SCREEN-TO-SCREEN tie-out. tests/node/sampleTieOut
// compares the sample documents with the app; this test compares one screen
// or report with another, on all three sample portfolios, and fails on any
// difference. Each block is one figure and every place it is shown.
//
// The definitions are the user's decisions of 11/28 (docs/review-1.1.30/
// FINDINGS.md): occupancy on the leases in effect on the screen's date; WALT
// weighted by rent; LTV on the latest valuation, else price plus capex spent;
// covenants from the loan document, then the Debt tab; the model's own gross
// multiple. A release that adds a figure shown in two places adds it here.
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const SF = j(R + "/lib/sampleFund.js"), V = j(R + "/lib/sampleVentures.js"), VD = j(R + "/lib/sampleVentureData.js"), SP = j(R + "/lib/samplePortfolio.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js"), { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js"), { sampleFundTermsPatch } = j(R + "/lib/sampleDocTerms.js");
const QR = j(R + "/lib/quarterlyReport.js"), AR = j(R + "/lib/assetReport.js"), AS = j(R + "/lib/assetSummary.js"), VAL = j(R + "/lib/valuations.js"), FD = j(R + "/lib/fundDebt.js");
const BP = j(R + "/lib/businessPlan.js"), LH = j(R + "/lib/leaseHistory.js"), LE = j(R + "/lib/leases.js"), UA = j(R + "/lib/uwActual.js"), RR = j(R + "/lib/riskReport.js"), FP = j(R + "/lib/fundPlan.js");
const COV = j(R + "/lib/covenants.js"), DA = j(R + "/lib/dealDocApply.js"), EN = j(R + "/lib/enterprise.js"), FL = j(R + "/lib/fundLimits.js");
const { underwrite, costAt } = j(R + "/lib/calculations.js");

let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.005) => (a == null && b == null) || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
const T = "2026-11-27", Q = VAL.lastCompletedQuarterEnd(T);

// The three sample portfolios as the app loads them.
const mf = SF.buildSampleFund({ todayISO: T });
const ven = V.buildSampleVentures({ baseInputs: DEFAULT_INPUTS, todayISO: T });
const snap = (d) => SP.snapshotDeal(d.inputs, d.id);
const portfolios = [
  { name: "Model Fund I", terms: { ...DEFAULT_FUND_TERMS, ...sampleFundTermsPatch({}), name: "Model Fund I" }, deals: mf.deals.map(snap), marks: mf.valuations ?? {} },
  ...V.SAMPLE_VENTURE_NAMES.map((name) => ({ name, terms: ven.funds[name], marks: ven.valuations,
    deals: ven.deals.filter((d) => d.inputs.fundName === name).map((d) => snap({ ...d, inputs: VD.withSampleVentureData(d.inputs, d.id, { todayISO: T }) })) })),
];
check(portfolios.every((p) => p.deals.length > 0 && p.terms), "the three sample portfolios are built");

for (const p of portfolios) {
  const N = p.name;
  const held = p.deals.filter((d) => d.inputs.acquisitionDate <= Q && !(d.inputs.realizedSaleDate && d.inputs.realizedSaleDate <= Q));
  const report = QR.buildQuarterlyReport(p.deals, p.terms, p.marks, { qEnd: Q, todayISO: T });
  const val = VAL.fundValuation(p.deals, p.marks, p.terms, { todayISO: T });
  const loansQ = FD.fundLoans(p.deals, p.marks, Q, { fund: p.terms });
  const summary = AS.assetSummary(p.deals, p.terms, { todayISO: T, marks: p.marks });

  // ── Occupancy: leases in effect on the screen's own date ──
  for (const d of held) {
    const A = d.inputs.propertyName, row = report.portfolio.find((x) => x.id === d.id);
    const atQ = LH.occupancyAt(d.inputs, Q).occupancyPct, today = LH.occupancyAt(d.inputs, T).occupancyPct;
    const ar = AR.buildAssetReport(p.deals, p.terms, p.marks, { assetId: d.id, qEnd: Q, todayISO: T });
    if (row && Number.isFinite(atQ)) check(near(row.occupancy, atQ), `${N} / ${A}: occupancy on the portfolio report (${row.occupancy}) = leases in effect at the quarter end (${atQ})`);
    if (ar && Number.isFinite(atQ)) check(near(ar.operations.occupancy, atQ) && near(ar.operations.occupancy, row?.occupancy), `${N} / ${A}: the asset report's occupancy = the portfolio report's for the same quarter`);
    if (ar) check(near(BP.assetKpis(d.inputs, Q).occupancy, atQ) || !Number.isFinite(atQ), `${N} / ${A}: the Business Plan's occupancy at the quarter end is the same figure`);
    const sRow = summary.rows.find((x) => x.id === d.id);
    if (sRow?.rentRoll && d.inputs.acquisitionDate <= T) check(near(sRow.occupancyPct, today) && near(BP.assetKpis(d.inputs, T).occupancy, today) && near(UA.rentRollOccupancy(d.inputs, T), today), `${N} / ${A}: occupancy today is one figure on Asset Summary, the Business Plan and Underwritten vs. Actual (${today})`);

    // ── WALT: weighted by rent, on today's leases ──
    const walt = LE.leaseAnalytics(LH.inputsToday(d.inputs, T), T).walt;
    if (Number.isFinite(walt)) check(near(BP.assetKpis(d.inputs, T).walt, walt) && near(sRow?.walt, walt), `${N} / ${A}: WALT is the rent-weighted figure on the Business Plan and Asset Summary (${walt?.toFixed(3)})`);
    if (ar && Number.isFinite(walt)) check(near(ar.operations.walt, LE.leaseAnalytics(LH.inputsToday(d.inputs, Q), Q).walt), `${N} / ${A}: the asset report's WALT is the same definition at the quarter end`);
  }
  // The portfolio's occupancy on the report = the SF-weighted sum of its rows.
  {
    const rows = report.portfolio.filter((x) => x.occupancy != null && x.sf > 0), sf = rows.reduce((s, x) => s + x.sf, 0);
    if (sf) check(near(QR.occupancyOf(report), rows.reduce((s, x) => s + x.occupancy * x.sf, 0) / sf), `${N}: the report's portfolio occupancy is the SF-weighted sum of its assets`);
  }

  // ── Value, debt and LTV at the quarter end: Valuations = Reports = Portfolio Debt ──
  const vq = val.quarters.find((x) => x.quarterEnd === Q) ?? val.quarters.at(-1);
  for (const l of loansQ) {
    const a = val.assets.find((x) => x.id === l.id), vrow = a?.byQuarter.get(Q), row = report.portfolio.find((x) => x.id === l.id);
    if (!vrow) continue;
    check(near(l.value, vrow.value, 0.5), `${N} / ${l.name}: Portfolio Debt's value (${Math.round(l.value)}) = the valuation's (${Math.round(vrow.value)})`);
    check(near(l.balance, vrow.debt, 0.5), `${N} / ${l.name}: Portfolio Debt's balance = the valuation's debt`);
    if (row) check(near(row.value, vrow.value, 0.5) && near(row.cost, vrow.cost, 0.5) && near(row.unrealized, vrow.unrealized, 0.5), `${N} / ${l.name}: the report's value, cost and unrealized gain are the valuation row's`);
    if (vrow.basis === "cost") {
      const d = p.deals.find((x) => x.id === l.id), months = (Date.parse(Q) - Date.parse(d.inputs.acquisitionDate)) / 86400000 / 30.4375;
      check(near(vrow.value, costAt(d.inputs, underwrite(d.inputs), months), 0.5), `${N} / ${l.name}: held at cost = price plus capex spent by the quarter end`);
    }
  }
  if (loansQ.length && vq) {
    const debt = loansQ.reduce((s, l) => s + l.balance, 0), value = loansQ.reduce((s, l) => s + l.value, 0);
    check(near(FD.fundLtvPct(loansQ), (debt / value) * 100, 1e-6), `${N}: Portfolio Debt's LTV is total debt over total value`);
    check(near(debt, report.debt.total, 1) && near(report.debt.total, report.nav.debt, 1), `${N}: total property debt is one figure on Portfolio Debt, the report and the report's NAV (${Math.round(debt)} / ${Math.round(report.debt.total)} / ${Math.round(report.nav.debt)})`);
    check(near(FD.fundLtvPct(loansQ), report.debt.ltv, 0.01), `${N}: the portfolio's LTV on Portfolio Debt (${FD.fundLtvPct(loansQ)?.toFixed(2)}%) = the report's (${report.debt.ltv?.toFixed(2)}%)`);
    check(near(value, vq.gav, 1) || loansQ.length !== held.length, `${N}: the value LTV is measured on = Valuations' gross asset value (${Math.round(value)} / ${Math.round(vq.gav)})`);
    for (const l of loansQ) { const ar = AR.buildAssetReport(p.deals, p.terms, p.marks, { assetId: l.id, qEnd: Q, todayISO: T }); if (ar) check(near(ar.debt.ltv, l.ltvPct, 0.01) && near(ar.debt.loan, l.balance, 1), `${N} / ${l.name}: the asset report's loan and LTV = Portfolio Debt's (${ar.debt.ltv?.toFixed(2)}% / ${l.ltvPct?.toFixed(2)}%)`); }
  }

  // ── Covenants: the certificate tests exactly the loan's covenants ──
  for (const d of held) {
    const cov = COV.covenantsOf(d.inputs), cert = FD.covenantCertificate(d, p.marks, Q), n = [cov.minDscr, cov.minDebtYieldPct, cov.maxLtvPct].filter((x) => x != null).length;
    if (!cert) continue;
    check(cert.rows.length === n, `${N} / ${d.inputs.propertyName}: the certificate has one test per covenant on the loan (${cert.rows.length} / ${n})`);
    const dscrRow = cert.rows.find((r) => r.test.startsWith("Debt service"));
    check((dscrRow?.required ?? null) === cov.minDscr, `${N} / ${d.inputs.propertyName}: the certificate's DSCR test is the loan's covenant (${cov.minDscr})`);
    const view = DA.covenantTests(d.inputs, underwrite(d.inputs))[0];
    if (view && cov.minDscr != null) check(view.dscrOk === (view.dscr >= cov.minDscr), `${N} / ${d.inputs.propertyName}: the Loan Agreement view tests the same DSCR covenant`);
  }
  {
    const rr = RR.riskReport(p.deals, p.terms, { asOf: T, values: Object.fromEntries(val.assets.map((a) => [a.id, a.rows.at(-1)?.value])) });
    for (const d of rr.debt ?? []) { const inp = p.deals.find((x) => x.id === d.id)?.inputs; if (inp) check(d.minDscr === COV.dscrTestOf(inp), `${N} / ${d.name}: the risk report's DSCR test is the loan's covenant (${d.minDscr})`); }
  }

  // ── Gross multiple: the model's own ──
  const proj = FP.fundProjection(p.deals, p.terms, { todayISO: T });
  const eq = p.deals.reduce((s, d) => s + -d.irrFlows[0], 0), back = p.deals.reduce((s, d) => s + d.irrFlows.slice(1).reduce((t, x) => t + x, 0), 0);
  check(near(proj.returns.grossMultiple, back / eq, 0.01), `${N}: Portfolio Plan's gross multiple (${proj.returns.grossMultiple?.toFixed(4)}) = paid back over equity from the assets' models (${(back / eq).toFixed(4)})`);
  check(near(summary.totals.em, back / eq, 0.01), `${N}: Asset Summary's total multiple (${summary.totals.em?.toFixed(4)}) is the same figure`);
  if (p.deals.length === 1) check(near(proj.returns.grossMultiple, underwrite(p.deals[0].inputs).returns.equityMultiple, 0.01), `${N}: a one-asset portfolio's gross multiple is that asset's model multiple`);
}

console.log(`screenTieOut1133: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
