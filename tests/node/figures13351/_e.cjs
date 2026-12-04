// Shared for the E proofs: the sample firm built from the app's own builders (no saved file), as the pages see it.
const H = require("../bughunt1335/_h.cjs");
// FIG_ROOT=<a patched copy of the project> runs the same proofs against that copy (to check a proposed fix).
const ROOT = process.env.FIG_ROOT || require("path").resolve(__dirname, "../../..");
const lib = process.env.FIG_ROOT ? ((j) => (name) => j(ROOT + "/lib/" + name + ".js"))(require(ROOT + "/node_modules/jiti")(__filename, { alias: { "@": ROOT } })) : H.lib;
const src = (rel) => require("fs").readFileSync(ROOT + "/" + rel, "utf8");
const TODAY = "2026-11-27"; // the reviewer's fixed "today"
let cache = null;
function firm() {
  if (cache) return cache;
  const SP = lib("samplePortfolio"), SF = lib("sampleFund"), SFD = lib("sampleFundData"), SV = lib("sampleVentures"), SVD = lib("sampleVentureData");
  const { DEFAULT_FUND_TERMS } = lib("fundTerms"), { DEFAULT_INPUTS } = lib("defaultInputs");
  const fund = SF.buildSampleFund({ todayISO: TODAY });
  const v = SVD.sampleVenturesFull({ deals: fund.deals, funds: {}, valuations: fund.valuations }, { baseInputs: DEFAULT_INPUTS, todayISO: TODAY }, SV.sampleVenturesToAdd);
  const raw = [...fund.deals, ...v.deals];
  const funds = {};
  const t0 = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, ...(fund.termsPatch ?? {}), name: SP.SAMPLE_FUND_NAME, targetEquity: SP.SAMPLE_FUND_COMMITMENTS };
  const valuations = { ...fund.valuations, ...v.valuations };
  funds[SP.SAMPLE_FUND_NAME] = { ...t0, ...SFD.sampleFundData(raw, t0, { todayISO: TODAY, valuations }) };
  for (const [n, t] of Object.entries(v.funds)) funds[n] = { ...DEFAULT_FUND_TERMS, ...t, name: n };
  const deals = raw.filter((d) => d.inputs.fundName).map((d) => ({ ...SP.snapshotDeal(d.inputs, d.id), live: true }));
  cache = { raw, deals, funds, valuations, gp: v.gp, MF: SP.SAMPLE_FUND_NAME, JV: SV.SAMPLE_JV_NAME, SMA: SV.SAMPLE_SMA_NAME, of: (n) => deals.filter((d) => d.inputs.fundName === n) };
  return cache;
}
module.exports = { ...H, lib, src, ROOT, TODAY, firm };
