// What Portfolio Return -> Capital shows (components/FundAnalysis.jsx:630-722, copied line for line), for the proofs.
const { lib } = require("./_e.cjs");
function prCapital(deals, terms, todayISO, curve) {
  const T = lib("fundTimeline"), FF = lib("fundFlows"), FP = lib("fundPlan"), CA = lib("capitalActivity");
  const fd = T.fundDates(terms);
  const distPolicy = (terms.distributionPolicy ?? "reserve") === "payout" ? { mode: "payout", payoutPct: terms.incomePayoutPct ?? 100 } : { mode: "reserve", reserveYears: terms.reserveYears ?? 1 };
  const assetFlows = deals.map((d) => T.assetQuarterlyEvents(d, terms, distPolicy));
  const waterfallEvents = assetFlows.flatMap((a) => a.events);
  const cfg = FP.waterfallConfig(terms);
  const modelFlows = FF.fundLpEvents(waterfallEvents, { ...terms, capitalActivity: [] }, { todayISO, curve, investmentPeriodEnd: fd.investmentPeriodEnd });
  const flows = FF.fundLpEvents(waterfallEvents, terms, { todayISO, curve, investmentPeriodEnd: fd.investmentPeriodEnd });
  const usingActuals = flows.mode === "actual";
  const line = usingActuals ? flows.lineStats : modelFlows.lineStats;
  const fundWf = T.computeDatedWaterfall(flows.events, { ...cfg, feeAfterISO: flows.feeAfterISO });
  const modelWf = usingActuals ? T.computeDatedWaterfall(modelFlows.events, cfg) : fundWf;
  const calls = modelWf.ledger.filter((r) => r.kind === "call" || r.kind === "fee").map((r) => ({ date: r.date, amount: -(r.lp + r.gp) })).filter((c) => c.amount > 0);
  const calledBy = (iso) => calls.filter((c) => c.date <= iso).reduce((s, c) => s + c.amount, 0);
  const commitments = terms.targetEquity ?? 0;
  const lineAt = (iso) => (modelFlows.lineStats ? modelFlows.lineStats.balanceAt(iso) : 0);
  const modelCapital = { commitments, calledToDate: calledBy(todayISO), dryPowderToday: commitments - calledBy(todayISO) - lineAt(todayISO), lineToday: lineAt(todayISO), calls };
  const activity = terms.capitalActivity ?? [];
  const modelNeeds = [...waterfallEvents.filter((e) => e.kind === "call" && e.amount < 0).map((e) => ({ date: e.date, amount: -e.amount, dealId: e.dealId, purchase: e.purchase })), ...modelFlows.events.filter((e) => e.fundExpense && e.amount < 0).map((e) => ({ date: e.date, amount: -e.amount }))];
  const manual = activity.filter((a) => !a.auto);
  const actual = CA.actualCapital(manual.length ? [...manual, ...(flows.autoActivity ?? [])] : manual, { todayISO, ipEndISO: fd.investmentPeriodEnd, commitments, modelCalls: modelNeeds });
  const capital = actual.hasActuals ? { ...actual, commitments, actual: true } : modelCapital;
  return { capital, modelCapital, flows, modelFlows, line, fundWf, modelWf, waterfallEvents, assetFlows, usingActuals, fd };
}
module.exports = { prCapital };
