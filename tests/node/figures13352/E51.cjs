// E51. Plan vs. actual's "Forecast" (net LP 30.3%, 2.19x) differed from Portfolio Return and GP Economics (28.0%,
// 2.21x) on the sample firm with the test scenario loaded. The forecast is the fund model alone
// (lib/fundPlan.js fundProjection); Portfolio Return runs on the capital record to today and the model after. On the
// sample firm the record is meant to be exactly what the model assumes, so the two must agree; they did not because
// the record had no entry for the test scenario's purchases (E31), which were then read as capital called.
// Expected: with the sample record rebuilt from the assets (E31), the forecast and Portfolio Return are one figure,
// with the test scenario and without it.
// NOT here (screen, components/FundPlan.jsx): on a firm whose own capital record differs from the model, the page
// should say the forecast is the model alone.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const { prCapital } = require("../figures13351/_cap.cjs");
const FP = lib("fundPlan"), SFD = lib("sampleFundData"), TS = lib("testScenario"), SP = lib("samplePortfolio");
const F = firm();
const testDeals = TS.generateTestScenario().savedDeals;
const raw = [...F.raw.filter((d) => d.inputs.fundName === F.MF), ...testDeals];
const withTest = raw.map((d) => SP.snapshotDeal(d.inputs, d.id));
const show = (label, deals, terms) => {
  const pr = prCapital(deals, terms, TODAY), fc = FP.fundProjection(deals, terms, { todayISO: TODAY }).returns;
  console.log(`${label}: forecast ${fc.netLpIrr.toFixed(2)}% / ${fc.netLpTvpi.toFixed(3)}x; Portfolio Return ${pr.fundWf.lpIRR.toFixed(2)}% / ${pr.fundWf.lpEquityMultiple.toFixed(3)}x (${pr.flows.mode})`);
  return { pr, fc, same: Math.abs(fc.netLpIrr - pr.fundWf.lpIRR) < 0.005 && Math.abs(fc.netLpTvpi - pr.fundWf.lpEquityMultiple) < 0.0005 };
};
const plain = show("sample fund", F.of(F.MF), F.funds[F.MF]);
ok(plain.pr.flows.mode === "actual" && plain.same, "the sample fund: the Plan's forecast and Portfolio Return's net LP IRR and multiple are one figure");
const held = show("with the test scenario, the record as a loaded firm held it", withTest, F.funds[F.MF]);
const rebuilt = typeof SFD.withSampleCapitalRecord === "function" ? SFD.withSampleCapitalRecord(F.funds[F.MF], raw, { todayISO: TODAY }) : F.funds[F.MF];
const after = show("with the test scenario, the record rebuilt from the assets", withTest, rebuilt);
ok(!held.same, "control: with the old record the two differ (the fault the reviewers saw)");
ok(after.pr.flows.mode === "actual" && after.same, `with the test scenario loaded they are one figure too (${after.fc.netLpIrr.toFixed(2)}% / ${after.pr.fundWf.lpIRR.toFixed(2)}%)`);
done();
