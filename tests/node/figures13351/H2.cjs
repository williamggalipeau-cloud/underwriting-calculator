// 02. Pressing "Add" on Capital activity (a row of type "call", amount 0: components/CapitalActivity.jsx:40) switches
// Portfolio Summary, Home and Portfolio Return -> Capital to "capital activity" figures, with nothing entered.
// lib/fundPlan.js:104 `entered` tests only the type of a hand-made row, not that it has a date and an amount above 0
// (the test lib/fundFlows.js:49 hasCapitalActivity and lib/capitalActivity.js:40 both apply). With `entered` true the
// automatic expense draws are added, actualCapital() sees them as real draws, and the ledger takes over: the line is
// then only the expense draws, and every purchase becomes "untagged". The returns stay on the model (fundFlows).
// Expected, independently: the purchases to date are on the line (sum of the dated purchase events), so the line
// today cannot be below them while nothing has been called.
const { lib, ok, done, sum, firm, TODAY } = require("./_e.cjs");
const FP = lib("fundPlan"), FS = lib("fundSummary"), FF = lib("fundFlows"), T = lib("fundTimeline");
const F = firm(), M = (x) => (x == null ? "none" : `$${(x / 1e6).toFixed(3)}M`);
const deals = F.of(F.MF), raw = F.raw.filter((d) => d.inputs.fundName === F.MF);
const none = { ...F.funds[F.MF], capitalActivity: [] };                       // Model Fund I with no capital activity
const blank = { ...none, capitalActivity: [{ id: "ca-x", date: TODAY, type: "call", amount: 0, purpose: "other", notes: "" }] }; // what "Add" stores
const events = deals.flatMap((d) => T.assetQuarterlyEvents(d, none, FP.distPolicy(none)).events);
const purchases = -sum(events.filter((e) => e.kind === "call" && e.purchase && e.date <= TODAY).map((e) => e.amount));
const a = FP.fundCapital(deals, none, { todayISO: TODAY }), b = FP.fundCapital(deals, blank, { todayISO: TODAY });
const sa = FS.capitalSummary(none, raw, TODAY), sb = FS.capitalSummary(blank, raw, TODAY);
console.log(`purchase equity to ${TODAY}, from the dated events: ${M(purchases)}`);
console.log(`no activity:        called ${M(a.calledToDate)}, line ${M(a.lineToday)}, dry powder ${M(a.dryPowderToday)}, source "${sa.calledSource}"`);
console.log(`one row, amount $0: called ${M(b.calledToDate)}, line ${M(b.lineToday)}, dry powder ${M(b.dryPowderToday)}, untagged ${M(b.untaggedAmount)}, source "${sb.calledSource}"`);
ok(!FF.hasCapitalActivity(blank), "control: the fund's cash flows do not count an empty row as capital activity (returns stay on the model)");
// 1.3.3.5.2 (E35): the line also carries the fund expenses the model has drawn on it by today (its own dated entries).
const fdH = T.fundDates(none), autoH = (FF.fundLpEvents(events, none, { todayISO: TODAY, investmentPeriodEnd: fdH.investmentPeriodEnd }).autoActivity ?? []).filter((x) => x.date <= TODAY);
const expenseDraws = sum(autoH.filter((x) => x.type === "draw").map((x) => x.amount)) - sum(autoH.filter((x) => x.type === "repay").map((x) => x.amount));
ok(a.calledToDate === 0 && Math.abs(a.lineToday - (purchases + expenseDraws)) < 1, `control: with no activity nothing is called and the purchases (${M(purchases)}) and the fund expenses drawn (${M(expenseDraws)}) are on the line`);
ok(b.actual === false && sb.calledSource !== "capital activity", `an empty row does not switch the figures to "capital activity" (actual=${b.actual}, source "${sb.calledSource}")`);
ok(Math.abs(b.lineToday - a.lineToday) < 1, `the line today is unchanged by an empty row: ${M(a.lineToday)} (got ${M(b.lineToday)})`);
ok(Math.abs(sb.lineDrawn - sa.lineDrawn) < 1 && Math.abs(sb.dryPowder - sa.dryPowder) < 1, `Portfolio Summary / Home: line ${M(sa.lineDrawn)} and dry powder ${M(sa.dryPowder)} unchanged (got ${M(sb.lineDrawn)} and ${M(sb.dryPowder)})`);
done();
