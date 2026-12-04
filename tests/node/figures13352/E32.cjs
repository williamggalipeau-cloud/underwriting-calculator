// E32. OPEN (not fixed in lib: it needs a decision and the sample agreements, see the report of agent A).
// The two smaller sample portfolios call more than their commitments: Sample Industrial Venture I and Sample Separate
// Account A. The rule for the tie-out test: a sample portfolio never calls more than its commitments, to date or over
// its life, so its dry powder is never negative.
// Worked here from the dated events themselves (purchases + later asset calls + fund expense calls), not from
// fundCapital. This proof FAILS until the sample commitments or the sample assets are changed.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const { prCapital } = require("../figures13351/_cap.cjs");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`;
for (const name of [F.MF, F.JV, F.SMA]) {
  const terms = F.funds[name], p = prCapital(F.of(name), { ...terms, capitalActivity: [] }, TODAY);
  const calls = p.waterfallEvents.filter((e) => e.kind === "call" && e.amount < 0);
  const purchases = -calls.filter((e) => e.purchase).reduce((s, e) => s + e.amount, 0);
  const later = -calls.filter((e) => !e.purchase).reduce((s, e) => s + e.amount, 0);
  const expenses = -p.modelFlows.events.filter((e) => e.fundExpense && e.amount < 0).reduce((s, e) => s + e.amount, 0);
  const need = purchases + later + expenses, commitments = Number(terms.targetEquity) || 0;
  console.log(`${name}: commitments ${M(commitments)}; purchases ${M(purchases)} + later asset calls ${M(later)} + fund expense calls ${M(expenses)} = ${M(need)} over its life; dry powder today ${M(p.capital.dryPowderToday)}`);
  ok(need <= commitments + 1, `${name}: what it calls over its life (${M(need)}) is within its commitments (${M(commitments)})`);
  ok(p.capital.calledToDate <= commitments + 1 && p.capital.dryPowderToday >= -1, `${name}: called to date ${M(p.capital.calledToDate)} is within commitments, dry powder ${M(p.capital.dryPowderToday)} is not negative`);
}
done();
