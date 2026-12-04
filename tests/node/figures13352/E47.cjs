// E47. The quarter-end sub line balance on NAV, on Portfolio Return's quarterly cash flows and on Distribution
// Analysis left out the fund expenses drawn on the same line ($30.90M against the capital record's $32.56M at
// 9/30/2026), while LP NAV was worked on the full balance and labelled "after $30.90M sub line".
// Expected, independently: the capital activity table's running sub line balance at the quarter end (every dated
// draw less every repayment to that day, the entered rows and the automatic expense rows), which is the record the
// user sees; and the LP NAV's own arithmetic (NAV + fund cash - LP and GP's liquidation = the line it took off).
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const { prCapital } = require("../figures13351/_cap.cjs");
const V = lib("valuations"), D = lib("distributions"), CA = lib("capitalActivity");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(3)}M`, near = (a, b, tol = 1) => Math.abs(a - b) <= tol;
const deals = F.of(F.MF);
for (const [label, terms] of [["with the sample capital record", F.funds[F.MF]], ["with nothing entered (the model)", { ...F.funds[F.MF], capitalActivity: [] }]]) {
  const p = prCapital(deals, terms, TODAY);
  const val = V.fundValuation(deals, F.valuations, terms, { todayISO: TODAY });
  const q = val.quarters.at(-1), qEnd = q.quarterEnd;
  // The capital record at the quarter end. With nothing entered, the purchases are the model's own line (its dated
  // draws are not listed as rows), so the record is that line plus the automatic expense rows.
  const table = CA.withRunningTotals([...(terms.capitalActivity ?? []), ...(p.flows.autoActivity ?? [])], terms.targetEquity).filter((a) => a.date <= qEnd && a.type !== "distribution");
  const expenseRows = (p.flows.autoActivity ?? []).filter((a) => a.date <= qEnd);
  const expenseNet = expenseRows.filter((a) => a.type === "draw").reduce((s, a) => s + a.amount, 0) - expenseRows.filter((a) => a.type === "repay").reduce((s, a) => s + a.amount, 0);
  const record = p.usingActuals ? table.at(-1).run.line : p.modelFlows.lineStats.balanceAt(qEnd) + expenseNet;
  const onNav = q.lineBalance;
  const onCashFlows = typeof p.flows.lineWithExpensesAt === "function" ? p.flows.lineWithExpensesAt(qEnd) : p.flows.lineAt(qEnd); // what the quarterly schedule prints (components/FundAnalysis.jsx)
  const onDist = D.distributable(deals, terms, qEnd, { todayISO: TODAY }).subLine.balance;
  console.log(`${label}, ${qEnd}: capital record ${M(record)} (of it fund expenses ${M(expenseNet)}); NAV page ${M(onNav)}; quarterly cash flows ${M(onCashFlows)}; Distribution Analysis ${M(onDist)}`);
  ok(expenseNet > 1000, `control, ${label}: fund expenses are outstanding on the line at ${qEnd} (${M(expenseNet)})`);
  ok(near(onNav, record), `${label}: NAV's sub line balance is the capital record's ${M(record)} (got ${M(onNav)})`);
  ok(near(onCashFlows, record), `${label}: the quarterly cash flows' sub line balance is the same (got ${M(onCashFlows)})`);
  ok(near(onDist, record), `${label}: Distribution Analysis's sub line balance is the same (got ${M(onDist)})`);
  // LP NAV is worked after the same balance: the liquidation the valuation runs is NAV - line - expense draws + fund cash.
  const expenseAtQ = p.flows.expenses?.expenseDrawsAt(qEnd) ?? 0;
  ok(near(p.flows.lineAt(qEnd) + expenseAtQ, record), `${label}: the balance LP NAV is worked after (${M(p.flows.lineAt(qEnd) + expenseAtQ)}) is the one shown`);
}
done();
