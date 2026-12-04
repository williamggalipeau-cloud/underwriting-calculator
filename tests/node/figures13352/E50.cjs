// E50. Performance Report: "Net LP IRR -97.0%" and "Gross IRR -24.1%" where NAV says "n/m" for the same quarter.
// NAV (components/FundNav.jsx) shows no IRR until a year has passed since the first investment
// (lib/valuations.js MIN_IRR_YEARS): an IRR over a few months is not a return. The report printed the annualized
// figure for the same quarter.
// Expected: for the quarter NAV calls n/m, the report carries no IRR (and says why); a portfolio past its first year
// still carries the valuation's own figures.
// Also here: the sub line in the report's borrowing limit is the whole facility (E47).
// NOT in this proof (screen, components/Reports.jsx): "LP NAV $0" where net is n/m, and the limits table read as of
// today (leverage 60.3%) beside the debt section at the quarter end (59.6%).
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const QR = lib("quarterlyReport"), V = lib("valuations"), TS = lib("testScenario"), SP = lib("samplePortfolio");
const F = firm();
const build = (deals, terms) => {
  const marks = Object.fromEntries(deals.map((d) => [d.id, F.valuations[d.id] ?? {}]));
  const qEnd = V.lastCompletedQuarterEnd(TODAY);
  const r = QR.buildQuarterlyReport(deals, terms, marks, { qEnd, todayISO: TODAY, kind: "internal" });
  const q = V.fundValuation(deals, marks, terms, { todayISO: TODAY }).quarters.find((x) => x.quarterEnd === r.qEnd);
  return { r, q };
};
// The sample fund with the test scenario's assets and the capital record as a loaded firm held it (the reviewers' firm).
const extra = TS.generateTestScenario().savedDeals.map((d) => SP.snapshotDeal(d.inputs, d.id));
const young = build([...F.of(F.MF), ...extra], F.funds[F.MF]);
console.log(`${F.MF}, ${young.r.qEnd}: ${young.q.yearsSinceFirstCall.toFixed(2)} years since the first investment; NAV page: IRR n/m; report: net ${young.r.returns.netIrr}, gross ${young.r.returns.grossIrr}`);
ok(young.q.yearsSinceFirstCall < V.MIN_IRR_YEARS, "control: the quarter is under a year since the first investment, so NAV shows n/m for both IRRs");
ok(young.r.returns.grossIrr == null, `the report carries no gross IRR for that quarter (got ${young.r.returns.grossIrr})`);
ok(young.r.returns.netIrr == null, `the report carries no net LP IRR for that quarter (got ${young.r.returns.netIrr})`);
ok(typeof young.r.returns.irrNote === "string" && young.r.returns.irrNote.length > 0, "and says why (returns.irrNote)");
ok(young.r.returns.grossTvpi != null && Math.abs(young.r.returns.grossTvpi - young.q.gross.tvpi) < 1e-9, "the multiples are still the valuation's (a multiple needs no year)");
const row = (label) => QR.reportXlsx(young.r).find((x) => x[0] === label);
ok(row("Net LP IRR (%)")?.[1] === "n/m" && row("Gross IRR (%)")?.[1] === "n/m", `the Excel export says n/m for both (got ${row("Net LP IRR (%)")?.[1]}, ${row("Gross IRR (%)")?.[1]})`);
// A portfolio past its first year: the report's IRRs are the valuation's for the quarter.
const old = build(F.of(F.SMA), F.funds[F.SMA]);
ok(old.q.yearsSinceFirstCall >= V.MIN_IRR_YEARS && !old.q.net.nm, `control: ${F.SMA} is ${old.q.yearsSinceFirstCall.toFixed(1)} years in`);
ok(Math.abs(old.r.returns.grossIrr - old.q.gross.irr) < 1e-9 && Math.abs(old.r.returns.netIrr - old.q.net.irr) < 1e-9 && !old.r.returns.irrNote, `past the first year the report's IRRs are the valuation's (${old.r.returns.netIrr.toFixed(2)}% net, ${old.r.returns.grossIrr.toFixed(2)}% gross)`);
done();
