// Sub line interest and unused fees for months before the day after final close are never charged to anyone.
// lib/fundExpenses.js builds its quarters from finalClose + 1 day; lib/subLine.js starts the line at the first call
// when that is earlier. Expected: every dollar the sub line accrues is a fund expense (manual 7.20, 7.11).
const { lib, ok, done, sum, fmt, sampleDeals, sampleTerms } = require("./_h.cjs");
const T = lib("fundTimeline"), SL = lib("subLine"), FE = lib("fundExpenses"), FP = lib("fundPlan"), FF = lib("fundFlows"), SP = lib("samplePortfolio");
const terms = sampleTerms(); // final close 2025-12-31
const fd = T.fundDates(terms);
// The sample fund, with its first three assets bought on 2025-03-14 (before the final close).
const deals = sampleDeals().map((d, i) => SP.snapshotDeal(i < 3 ? { ...d.inputs, acquisitionDate: "2025-03-14" } : d.inputs, d.id));
const events = deals.flatMap((d) => T.assetQuarterlyEvents(d, terms, FP.distPolicy(terms)).events);
const sl = SL.applySubLine(events, { line: FF.subLineTerms(terms), commitments: terms.targetEquity, finalClose: terms.finalClose, investmentPeriodEnd: fd.investmentPeriodEnd, payCosts: false });
const size = sl.stats.size;
const fx = FE.applyFundExpenses(sl.events, terms, { investmentPeriodEnd: fd.investmentPeriodEnd, lineCost: (m) => sl.stats.monthlyCosts.get(m) ?? null, lineHeadroom: (iso) => Math.max(0, size - sl.stats.balanceAt(iso)), purchases: events.filter((e) => e.kind === "call" && e.purchase) });
const accrued = sl.stats.totalCost;
const charged = sum(fx.periods.map((p) => p.lineInterest + p.lineUnused));
const before = sum([...sl.stats.monthlyCosts.entries()].filter(([m]) => m <= terms.finalClose).map(([, c]) => c.interest + c.unused));
console.log(`sub line cost accrued ${fmt(accrued)}; charged as a fund expense ${fmt(charged)}; accrued in months up to final close ${fmt(before)}`);
ok(Math.abs(accrued - charged) < 1, `every dollar of sub line cost is charged (missing ${fmt(accrued - charged)})`);
// Smallest form: one month of line cost dated before final close.
const mini = FE.applyFundExpenses(
  [{ date: "2025-06-30", amount: -1_000_000, kind: "call", purchase: true, dealId: "a" }, { date: "2028-06-30", amount: 1_500_000, kind: "capital", dealId: "a" }],
  { ...terms, mgmtFeePct: 0 }, { investmentPeriodEnd: "2027-12-31", lineCost: (m) => (m === "2025-09-30" ? { interest: 10_000, unused: 0 } : null) });
ok(Math.abs(mini.totals.lineCosts - 10_000) < 0.01, `a $10,000 line cost for September 2025 (final close 2025-12-31) is in the fund's line costs (got ${fmt(mini.totals.lineCosts)})`);
done();
