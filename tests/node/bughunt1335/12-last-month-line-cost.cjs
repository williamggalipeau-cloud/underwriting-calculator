// The sub line's cost for the month the last asset is sold in is never charged when the sale is before the month end.
// The month loop means to pay it on the sale date (`date: m <= end ? m : end`), but the line before it
// (`if (m > end && m > q.end) break;`) always leaves first, because q.end is never later than end.
const { lib, ok, done, fmt } = require("./_h.cjs");
const FE = lib("fundExpenses");
const terms = { ...lib("fundTerms").DEFAULT_FUND_TERMS, finalClose: "2025-12-31", mgmtFeePct: 0 };
const run = (saleDate) => FE.applyFundExpenses(
  [{ date: "2026-01-15", amount: -1_000_000, kind: "call", purchase: true, dealId: "a" }, { date: saleDate, amount: 1_500_000, kind: "capital", dealId: "a" }],
  terms, { investmentPeriodEnd: "2027-12-31", lineCost: (m) => (m === "2028-11-30" ? { interest: 4_000, unused: 500 } : null) });
const atMonthEnd = run("2028-11-30"), midMonth = run("2028-11-15");
console.log(`line cost for November 2028 of $4,500: charged ${fmt(atMonthEnd.totals.lineCosts)} when the last sale is on 11/30, ${fmt(midMonth.totals.lineCosts)} when it is on 11/15`);
ok(Math.abs(atMonthEnd.totals.lineCosts - 4_500) < 0.01, "charged when the last sale is on the month end (control)");
ok(Math.abs(midMonth.totals.lineCosts - 4_500) < 0.01, `charged on the sale date when the last sale is mid-month (got ${fmt(midMonth.totals.lineCosts)})`);
done();
