// What Portfolio Return -> Capital shows, for the proofs: the flows and the line as components/FundAnalysis.jsx builds
// them, and the capital figures from lib/fundPlan.js fundCapital.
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
  // The capital figures are the shared function's (lib/fundPlan.js fundCapital), which the page, Portfolio Summary and
  // Home all read: no copy of its rules is kept here (a copy went stale when the page moved to `enteredActual`).
  const capital = FP.fundCapital(deals, terms, { todayISO, curve });
  return { capital, flows, modelFlows, line, fundWf, modelWf, waterfallEvents, assetFlows, usingActuals, fd };
}
module.exports = { prCapital };
