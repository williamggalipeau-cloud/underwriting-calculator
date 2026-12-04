// Shared for agent C's proofs (Underwriter, Portfolio Impact, asset lists): the sample pipeline with its sample
// underwritings, built by the app's own builders the way app/page.jsx's load does (pipelineToDeal, sampleRemodel),
// and the three "test scenario" saved snapshots of Model Fund I (lib/testScenario.js), as the full test firm has them.
const E = require("../figures13351/_e.cjs");
const { lib, TODAY } = E;
let cache = null;
function pipe() {
  if (cache) return cache;
  const SU = lib("samplePipelineUw"), V = lib("sampleVentures"), SUD = lib("sampleUnderwriterDetail");
  const { samplePipelineDeals } = lib("samplePipeline"), { toQuickInputs } = lib("pipeline");
  const { QUICK_DEFAULTS, toMainInputs } = lib("quickUnderwrite"), { DEFAULT_INPUTS } = lib("defaultInputs");
  const makeDeal = (pl) => { const quick = { ...QUICK_DEFAULTS, ...toQuickInputs(pl), acquisitionDate: pl.expectedClose || TODAY }; return { id: `pl-x-${pl.id}`, linked: true, quick, inputs: toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: pl.name || "Pipeline deal", address: pl.address, city: pl.city, state: pl.state, ...(pl.sf ? { squareFootage: pl.sf } : {}), fundName: "", units: [] }), pipelineId: pl.id }; };
  const remodel = (d, patch) => { const quick = { ...d.quick, ...patch }; return { ...d, quick, inputs: d.linked ? toMainInputs(quick, d.inputs) : d.inputs }; };
  const F = E.firm();
  const names = { fund: F.MF, jv: F.JV };
  const sampleRows = [...samplePipelineDeals(TODAY), ...V.sampleVenturePipeline(TODAY)];
  const plan = SU.sampleUnderwritingPlan(sampleRows, [], { names, today: TODAY, makeDeal, remodel });
  const rows = sampleRows.map(plan.patchRow);
  const uw = plan.addDeals.map((d) => SUD.withSampleDetail(d, rows.find((r) => r.id === d.pipelineId), remodel));
  const snapshots = lib("testScenario").generateTestScenario().savedDeals;
  cache = { rows, uw, snapshots, open: [...F.raw, ...uw], dealOf: (rowId, n = 1) => uw.find((d) => d.id === SU.sampleUwId(rowId, n)), makeDeal, remodel };
  return cache;
}
module.exports = { ...E, pipe };
