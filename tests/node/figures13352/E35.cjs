// E35 (bug hunt of 1.3.3.5.1, repro 03; the cause of E30).
// 03. With no capital activity entered, "Sub line today" and "Dry powder" leave out the fund expenses the model itself
// has drawn on the line. lib/fundPlan.js:96-97 (fundCapital, model branch): lineAt = modelFlows.lineStats.balanceAt,
// the purchase draws only; the expense draws (management fee and line interest drawn on the same facility) are kept
// apart in lib/fundExpenses.js and are not added. The same fund with its purchase draws entered (the sample ledger:
// one line draw per purchase, "what the fund model already assumes, so no return, cash flow or dry powder figure
// moves", docs/USER_MANUAL.md "What's in 1.1.22") shows them, so the two modes disagree on the same facts.
// Expected, independently: line today = purchases on the line + the expense draws the model dates on or before today
// (its own dated ledger, with nothing entered), and dry powder = commitments - called - that line.
const { lib, ok, done, sum, firm, TODAY } = require("../figures13351/_e.cjs");
const FP = lib("fundPlan"), FS = lib("fundSummary"), FF = lib("fundFlows"), T = lib("fundTimeline");
const F = firm(), M = (x) => (x == null ? "none" : `$${(x / 1e6).toFixed(3)}M`);
const deals = F.of(F.MF), raw = F.raw.filter((d) => d.inputs.fundName === F.MF);
const ledger = F.funds[F.MF];                                    // the sample fund: one sub line draw per purchase entered
const model = { ...ledger, capitalActivity: [] };                // the same fund, nothing entered
const fd = T.fundDates(model);
const events = deals.flatMap((d) => T.assetQuarterlyEvents(d, model, FP.distPolicy(model)).events);
const purchases = -sum(events.filter((e) => e.kind === "call" && e.purchase && e.date <= TODAY).map((e) => e.amount));
const flows = FF.fundLpEvents(events, model, { todayISO: TODAY, investmentPeriodEnd: fd.investmentPeriodEnd });
const auto = (flows.autoActivity ?? []).filter((x) => x.date <= TODAY);
const expenseDraws = sum(auto.filter((x) => x.type === "draw").map((x) => x.amount)) - sum(auto.filter((x) => x.type === "repay").map((x) => x.amount));
const atQuarterEnd = flows.expenses.expenseDrawsAt(TODAY);       // the model's balance at the last quarter end (with interest)
const entered = sum(ledger.capitalActivity.filter((x) => x.type === "draw" && x.date <= TODAY).map((x) => x.amount));
const commitments = model.targetEquity;
const m = FP.fundCapital(deals, model, { todayISO: TODAY }), l = FP.fundCapital(deals, ledger, { todayISO: TODAY });
const sm = FS.capitalSummary(model, raw, TODAY);
console.log(`purchases on the line to ${TODAY}: ${M(purchases)}; the sample ledger's draws: ${M(entered)}`);
console.log(`fund expenses the model has drawn on the line to ${TODAY} (nothing entered): ${M(expenseDraws)} (${M(atQuarterEnd)} at the last quarter end)`);
console.log(`nothing entered:   line ${M(m.lineToday)}, dry powder ${M(m.dryPowderToday)}  (Portfolio Summary: ${M(sm.lineDrawn)}, ${M(sm.dryPowder)})`);
console.log(`purchases entered: line ${M(l.lineToday)}, dry powder ${M(l.dryPowderToday)}`);
ok(flows.mode === "model", "control: with nothing entered the fund is on the model");
ok(Math.abs(entered - purchases) < 1 && m.calledToDate === 0 && l.calledToDate === 0, "control: the ledger holds exactly the purchase draws the model assumes, and nothing is called either way");
ok(expenseDraws > 1000 && atQuarterEnd > 1000, `control: the model has fund expenses outstanding on the line (${M(expenseDraws)})`);
ok(Math.abs(l.lineToday - (purchases + expenseDraws)) < 1, `control: with the purchases entered, the line is purchases + expense draws = ${M(purchases + expenseDraws)}`);
ok(Math.abs(m.lineToday - (purchases + expenseDraws)) < 1, `with nothing entered the line today is also ${M(purchases + expenseDraws)} (got ${M(m.lineToday)})`);
ok(Math.abs(m.dryPowderToday - (commitments - purchases - expenseDraws)) < 1, `dry powder is commitments less that line, ${M(commitments - purchases - expenseDraws)} (got ${M(m.dryPowderToday)})`);
ok(Math.abs(m.dryPowderToday - l.dryPowderToday) < 1, `entering the draws the model already assumes moves no dry powder figure (it moves by ${M(m.dryPowderToday - l.dryPowderToday)})`);
ok(Math.abs(sm.dryPowder - (commitments - purchases - expenseDraws)) < 1, `Portfolio Summary / Home show the same dry powder (got ${M(sm.dryPowder)})`);
done();
