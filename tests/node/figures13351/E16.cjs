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
const CA = lib("capitalActivity");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`;
const terms = F.funds[F.MF], p = prCapital(F.of(F.MF), terms, TODAY);
const { capital, line, flows } = p;
const activity = terms.capitalActivity ?? [], autoActivity = flows.autoActivity ?? [];
const amt = (rows, type) => sum(rows.filter((a) => a.type === type && a.date <= TODAY).map((a) => Number(a.amount) || 0));
const today = amt(activity, "draw") + amt(autoActivity, "draw") - amt(activity, "repay") - amt(autoActivity, "repay");
console.log(`draws entered ${M(amt(activity, "draw"))} + automatic draws for fund expenses ${M(amt(autoActivity, "draw"))} - repayments ${M(amt(activity, "repay") + amt(autoActivity, "repay"))} = ${M(today)} on the line today`);
ok(Math.abs(capital.lineToday - today) < 1, `control: "sub line outstanding today" is ${M(today)}`);
// 1. Peak balance. The page's own function (lib/fundPlan linePeakOf) is run on the page's inputs; the expected figure is the running sum made below.
const page = src("components/FundAnalysis.jsx");
ok(/const linePeak = linePeakOf\(line, capital, flows\);/.test(page), "the page's peak is lib/fundPlan linePeakOf on the page's own line, capital and flows");
ok(/\["Peak balance", fmtM\(linePeak\)/.test(page), 'the "Peak balance" tile prints linePeak');
const peak = lib("fundPlan").linePeakOf(line, capital, flows);
console.log(`Peak balance shown: ${M(peak)}`);
ok(peak >= today - 1, `the peak balance is not below today's balance of ${M(today)} (it shows ${M(peak)})`);
// The highest balance the line has reached so far, row by row (lib/capitalActivity withRunningTotals on the rows the table lists).
const runRows = CA.withRunningTotals([...activity, ...autoActivity], terms.targetEquity).filter((r) => r.date <= TODAY);
const peakToDate = Math.max(...runRows.map((r) => r.run.line));
ok(Math.abs(peakToDate - today) < 1, `control: the line has only been drawn so far, so its highest balance to date is today's, ${M(peakToDate)}`);
ok(peak >= peakToDate - 1, `the peak balance is not below the highest running balance of the rows to date, ${M(peakToDate)} (it shows ${M(peak)})`);
// The highest balance over the line's whole life, by a running sum made here: the rows entered, the expense draws and
// repayments of the whole projection (flows.expenses.allLedger), and the projected repayments of the purchase draws
// (the sub line call events after today, their principal).
const moves = [
  ...activity.filter((a) => a.type === "draw" || a.type === "repay").map((a) => ({ date: a.date, d: (a.type === "draw" ? 1 : -1) * (Number(a.amount) || 0) })),
  ...(flows.expenses?.allLedger ?? []).filter((a) => a.type === "draw" || a.type === "repay").map((a) => ({ date: a.date, d: (a.type === "draw" ? 1 : -1) * a.amount })),
  ...flows.events.filter((e) => e.subLine && e.kind === "call" && e.date > TODAY).map((e) => ({ date: e.date, d: -(e.principal ?? 0) })),
].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.d - a.d)); // on one day, draws before repayments
let run = 0, top = { bal: 0, date: "" }, runToday = 0;
for (const m of moves) { run += m.d; if (run > top.bal) top = { bal: run, date: m.date }; if (m.date <= TODAY) runToday = run; }
ok(Math.abs(runToday - today) < 1, `control: the running sum reaches today's balance, ${M(today)} (${M(runToday)})`);
// (A repayment of expense draws also pays their interest, which is on no draw row, so the sum is only exact up to the
// first such repayment: the peak must come before it.)
const firstExpRepay = (flows.expenses?.allLedger ?? []).filter((a) => a.type === "repay").map((a) => a.date).sort()[0] ?? "9999";
ok(top.date < firstExpRepay && top.date > TODAY, `control: the highest balance, on ${top.date}, comes after today and before the first repayment of expense draws (${firstExpRepay})`);
console.log(`highest running balance over the line's life: $${Math.round(top.bal).toLocaleString("en-US")} on ${top.date}; the page shows $${Math.round(peak).toLocaleString("en-US")}`);
ok(Math.abs(peak - top.bal) < 1, `the peak balance is the highest running balance of the line, ${M(top.bal)} on ${top.date} (it shows ${M(peak)})`);
// 2. The capital activity table's total line.
const totExpr = src("components/CapitalActivity.jsx").match(/draws \{fmtM\(total\((\w+), "draw"\)\)\} · repayments \{fmtM\(total\((\w+), "repay"\)\)\}/);
ok(!!totExpr, "the total line is found in components/CapitalActivity.jsx");
const sorted = CA.withRunningTotals([...activity, ...autoActivity], terms.targetEquity);
const lists = { activity, autoActivity, sorted }, total = (rows, type) => sum(rows.filter((a) => a.type === type).map((a) => Number(a.amount) || 0));
const draws = total(lists[totExpr[1]], "draw"), repays = total(lists[totExpr[2]], "repay"), lastLine = sorted.at(-1).run.line;
console.log(`total line: draws ${M(draws)} · repayments ${M(repays)}; line balance beside it ${M(lastLine)}`);
ok(Math.abs(draws - repays - lastLine) < 1, `the total line's draws less repayments are the line balance beside them, ${M(lastLine)} (they give ${M(draws - repays)})`);
done();
