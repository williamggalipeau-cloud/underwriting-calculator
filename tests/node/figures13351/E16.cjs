// E16. Portfolio Return -> Capital, Model Fund I: "Peak balance $39.71M" on the Subscription line card is below
// "sub line outstanding today $42.03M" on the card above it; and the capital activity table's total line reads
// "draws $39.71M · repayments $0" beside a line balance of $42.03M.
//   components/FundAnalysis.jsx:962  Peak balance = line.peak, the projected line (lib/subLine.js) opened with the
//     draws ENTERED; the automatic draws that paid fund expenses (lib/fundExpenses.js, its own "expense draws"
//     balance) are not in it.
//   components/FundAnalysis.jsx:706-711  "outstanding today" = entered + automatic draws.
//   components/CapitalActivity.jsx:211  the total line sums `activity` (entered rows); the running balance beside it
//     is worked on [...activity, ...autoActivity] (line 26).
// Worked independently here: the balance today is the draws less the repayments of every row the table lists; a
// peak can never be below a balance the line has already reached. Both expressions are read from the page's source.
const { ok, done, sum, firm, src, TODAY, lib } = require("./_e.cjs");
const { prCapital } = require("./_cap.cjs");
const CA = lib("capitalActivity"), V = lib("valuations");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`;
const terms = F.funds[F.MF], p = prCapital(F.of(F.MF), terms, TODAY);
const { capital, line, flows } = p;
const activity = terms.capitalActivity ?? [], autoActivity = flows.autoActivity ?? [];
const amt = (rows, type) => sum(rows.filter((a) => a.type === type && a.date <= TODAY).map((a) => Number(a.amount) || 0));
const today = amt(activity, "draw") + amt(autoActivity, "draw") - amt(activity, "repay") - amt(autoActivity, "repay");
console.log(`draws entered ${M(amt(activity, "draw"))} + automatic draws for fund expenses ${M(amt(autoActivity, "draw"))} - repayments ${M(amt(activity, "repay") + amt(autoActivity, "repay"))} = ${M(today)} on the line today`);
ok(Math.abs(capital.lineToday - today) < 1, `control: "sub line outstanding today" is ${M(today)}`);
// 1. Peak balance.
const peakExpr = src("components/FundAnalysis.jsx").match(/\["Peak balance", fmtM\((.+?)\), `/);
ok(!!peakExpr, "the Peak balance expression is found in components/FundAnalysis.jsx");
const expenses = flows.expenses, lineAt = flows.lineAt, quarterEnd = V.quarterEnd;
const peak = new Function("line", "capital", "flows", "expenses", "lineAt", "quarterEnd", "linePeak", `return (${peakExpr[1]});`)(line, capital, flows, expenses, lineAt, quarterEnd,
  // a fix may name the figure `linePeak`: the highest balance of the line with the expense draws on it
  Math.max(line.peak, capital.lineToday ?? 0, ...(expenses?.periods ?? []).map((q) => lineAt(quarterEnd(q.quarter)) + (q.bridgeEnd ?? 0))));
console.log(`Peak balance shown: ${M(peak)}`);
ok(peak >= today - 1, `the peak balance is not below today's balance of ${M(today)} (it shows ${M(peak)})`);
// 2. The capital activity table's total line.
const totExpr = src("components/CapitalActivity.jsx").match(/draws \{fmtM\(total\((\w+), "draw"\)\)\} · repayments \{fmtM\(total\((\w+), "repay"\)\)\}/);
ok(!!totExpr, "the total line is found in components/CapitalActivity.jsx");
const sorted = CA.withRunningTotals([...activity, ...autoActivity], terms.targetEquity);
const lists = { activity, autoActivity, sorted }, total = (rows, type) => sum(rows.filter((a) => a.type === type).map((a) => Number(a.amount) || 0));
const draws = total(lists[totExpr[1]], "draw"), repays = total(lists[totExpr[2]], "repay"), lastLine = sorted.at(-1).run.line;
console.log(`total line: draws ${M(draws)} · repayments ${M(repays)}; line balance beside it ${M(lastLine)}`);
ok(Math.abs(draws - repays - lastLine) < 1, `the total line's draws less repayments are the line balance beside them, ${M(lastLine)} (they give ${M(draws - repays)})`);
done();
