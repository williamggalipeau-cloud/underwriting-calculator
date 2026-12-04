// 1.1.32 (sample data version 16): the loan holdback changed every sample
// asset's loan and equity. Sample records that were SAVED with the old
// figures (a plan revision's budget, a closed sale's loan payoff, the
// portfolio's capital activity, original plan, issued report and
// distribution proposals) are rebuilt here by the same functions that made
// them, from the assets as they are now.
//
// Only records the sample data itself created are touched, each recognised
// by its own id or its author ("Sample data (fictional)"). Anything a person
// added or changed (a second plan revision, their own proposal, their own
// capital activity rows, their own report) is left exactly as it is.
// Running it again changes nothing more.
import { netProceeds } from "@/lib/dispositions";
import { addSamplePlans } from "@/lib/samplePlans";
import { addSampleLeasing, SAMPLE_DOC_PROSPECT_ID } from "@/lib/sampleLeasing";
import { withSampleLeaseSteps } from "@/lib/sampleLeaseSteps";
import { withSampleMedia } from "@/lib/sampleMedia";
import { withSampleComps } from "@/lib/sampleComps";
import { withRiskTestData } from "@/lib/sampleRiskData";
import { sampleMarket, sampleMarks, SAMPLE_SM_PREFIX } from "@/lib/sampleMarket";
import { withSampleService } from "@/lib/sampleDataService";
import { servicesOf, suggestMatches } from "@/lib/dataService";
import { importConstruction, isTI, parseInvoices, parseJobs } from "@/lib/construction";
import { parseCSV } from "@/lib/fundTerms";
import { SAMPLE_CONSTRUCTION_AS_OF, SAMPLE_CONSTRUCTION_INVOICES_CSV, SAMPLE_CONSTRUCTION_JOBS_CSV } from "@/lib/sampleConstruction";
import { samplePipelineDeals } from "@/lib/samplePipeline";
import SAMPLE_BENCH from "@/lib/sampleBenchmarks.json";

const SAMPLE_BY = "Sample data (fictional)";
const r2 = (x) => Math.round(Number(x) * 100) / 100;

// A sample asset whose business plan is still the one sample revision: that
// revision is rebuilt (`freshPlan` = what the sample builder makes now).
// The plan's actuals, comments and settings are kept.
export function refreshSamplePlan(inputs, freshPlan) {
  const bp = inputs?.businessPlan, revs = bp?.revisions ?? [];
  if (!freshPlan?.revisions?.length || revs.length !== 1 || revs[0].by !== SAMPLE_BY) return inputs;
  if (JSON.stringify(revs[0]) === JSON.stringify(freshPlan.revisions[0])) return inputs;
  return { ...inputs, businessPlan: { ...bp, revisions: [freshPlan.revisions[0]] } };
}

// 1.1.33 (version 17): a Model Fund I asset's sample actuals, where they are
// still the sample's own (the import is recorded as "Sample data"). The lines
// now add up to the totals to the cent, as the sample income statement file
// does. Months a person imported or typed are never touched: their import
// replaces actualsSource.
// addMissing (1.3.3.5.2, version 35): also a month the sample builder makes now that the asset does not hold. The sold
// sample asset's last month (the month of its sale) is one: its model now runs to the sale date (open list E55).
export function refreshSampleActuals(inputs, freshPlan, { addMissing = false } = {}) {
  const bp = inputs?.businessPlan;
  if (!bp?.actuals || bp.actualsSource?.by !== SAMPLE_BY || !freshPlan?.actuals) return inputs;
  const next = { ...bp.actuals };
  let changed = false;
  for (const m of Object.keys(next)) if (freshPlan.actuals[m] && JSON.stringify(next[m]) !== JSON.stringify(freshPlan.actuals[m])) { next[m] = freshPlan.actuals[m]; changed = true; }
  if (addMissing) for (const m of Object.keys(freshPlan.actuals)) if (!next[m]) { next[m] = freshPlan.actuals[m]; changed = true; }
  if (!changed) return inputs;
  return { ...inputs, businessPlan: { ...bp, actuals: Object.fromEntries(Object.keys(next).sort().map((m) => [m, next[m]])) } };
}

// The sample sale that closed (the joint venture's sold asset): its loan
// payoff and net proceeds, from the model as it is now. The price, costs and
// date are the sale's own and do not change.
export function refreshSampleClosedSale(inputs, dealId) {
  const id = `${dealId}-sale-1`;
  const sale = (inputs?.dispositions ?? []).find((s) => s.id === id && s.stage === "closed" && s.closing && s.startedFrom === "Sample data");
  if (!sale) return inputs;
  // As the sale was first closed: on the asset before its realized figures were written.
  const before = { ...inputs, realizedSalePrice: 0, realizedSellingCosts: 0, realizedSaleDate: "" };
  let np;
  try { np = netProceeds(before, sale, sale.closing.price, sale.closing.date); } catch { return inputs; }
  const loanPayoff = np.payoff, net = sale.closing.price - sale.closing.costs - loanPayoff;
  if (Math.abs(loanPayoff - sale.closing.loanPayoff) < 0.005 && Math.abs(net - sale.closing.net) < 0.005) return inputs;
  return { ...inputs, dispositions: inputs.dispositions.map((s) => (s.id === id ? { ...s, closing: { ...s.closing, loanPayoff, net } } : s)) };
}

// A portfolio's saved sample records. `fresh` is what the sample builder
// makes now for a portfolio that has none of them (the caller passes the
// terms with these lists emptied). Each sample record is replaced by its
// fresh version; the rest of each list is kept in place.
export function refreshSampleFundRecords(prev = {}, fresh = {}) {
  let out = prev;
  const set = (k, v) => { out = { ...out, [k]: v }; };

  // Capital activity: the sample rows ("sca-…"), by id.
  const fa = new Map((fresh.capitalActivity ?? []).filter((a) => String(a.id).startsWith("sca-")).map((a) => [a.id, a]));
  if ((prev.capitalActivity ?? []).some((a) => fa.has(a.id) && JSON.stringify(a) !== JSON.stringify(fa.get(a.id)))) set("capitalActivity", prev.capitalActivity.map((a) => (fa.has(a.id) ? { ...a, ...fa.get(a.id) } : a)));

  // Distribution proposals: the sample ones ("dp-sample…"), by id. What a person did to one (paid date, status) is kept.
  const fp = new Map((fresh.distributions?.proposals ?? []).filter((p) => String(p.id).startsWith("dp-sample")).map((p) => [p.id, p]));
  const props = prev.distributions?.proposals ?? [];
  if (props.some((p) => fp.has(p.id))) {
    const next = props.map((p) => { const f = fp.get(p.id); return f ? { ...p, amount: f.amount, lp: f.lp, gp: f.gp, heldBack: f.heldBack ?? p.heldBack, distributable: f.distributable, projectedCash: f.projectedCash, choice: f.choice } : p; });
    if (JSON.stringify(next) !== JSON.stringify(props)) set("distributions", { ...prev.distributions, proposals: next });
  }

  // The original plan: still the one sample version. Its targets follow only where they are still the sample's own.
  const pv = prev.fundPlan?.versions ?? [], fv = fresh.fundPlan?.versions ?? [];
  if (pv.length === 1 && pv[0].by === SAMPLE_BY && fv.length === 1 && JSON.stringify(pv[0]) !== JSON.stringify(fv[0])) {
    set("fundPlan", { ...prev.fundPlan, versions: [fv[0]] });
    const was = pv[0].returns ?? {}, t = prev.fundPlanTargets ?? {};
    const own = t.netIrrPct === r2(was.netLpIrr) && t.netMultiple === r2(was.netLpTvpi) && t.grossIrrPct === r2(was.grossIrr);
    if (own && fresh.fundPlanTargets) set("fundPlanTargets", fresh.fundPlanTargets);
  }

  // Issued reports: the sample one, by id.
  const fr = new Map((fresh.reports?.issued ?? []).filter((x) => x.by === SAMPLE_BY).map((x) => [x.id, x]));
  const issued = prev.reports?.issued ?? [];
  if (issued.some((x) => x.by === SAMPLE_BY && fr.has(x.id) && JSON.stringify(x) !== JSON.stringify(fr.get(x.id)))) set("reports", { ...prev.reports, issued: issued.map((x) => (x.by === SAMPLE_BY && fr.has(x.id) ? fr.get(x.id) : x)) });

  // 1.3.3.5.2.1: the sample Custom Report's filed run, by id (made by the Custom Report's own functions from the fund as
  // it is; a run a person filed is never touched).
  const fc = new Map((fresh.reports?.customRuns ?? []).filter((x) => x.by === SAMPLE_BY).map((x) => [x.id, x]));
  const runs = out.reports?.customRuns ?? [];
  if (runs.some((x) => x.by === SAMPLE_BY && fc.has(x.id) && JSON.stringify(x) !== JSON.stringify(fc.get(x.id)))) set("reports", { ...out.reports, customRuns: runs.map((x) => (x.by === SAMPLE_BY && fc.has(x.id) ? fc.get(x.id) : x)) });

  // The sample Portfolio Impact scenario, by id.
  const fs = new Map((fresh.impactScenarios ?? []).filter((x) => x.id === "sc-sample-1").map((x) => [x.id, x]));
  const sc = prev.impactScenarios ?? [];
  if (sc.some((x) => fs.has(x.id) && JSON.stringify(x) !== JSON.stringify(fs.get(x.id)))) set("impactScenarios", sc.map((x) => (fs.has(x.id) ? fs.get(x.id) : x)));

  return out;
}

// The portfolio's terms with the sample-made lists emptied, so the builders
// make every sample record afresh (they add only where a list is empty).
export const withoutSampleRecords = (terms = {}) => ({ ...terms, capitalActivity: [], impactScenarios: [], fundPlan: undefined, fundPlanTargets: {}, distributions: { ...(terms.distributions ?? {}), proposals: [] }, reports: { ...(terms.reports ?? {}), issued: [], custom: [], customRuns: [] } });

// 1.3.3.5.1 (sample data version 34): Quick prices a sale on the NOI of the year after it, as Detailed does. The
// joint venture's and separate account's sample assets are underwritten in Quick, so a firm that already holds them
// gets the same setting a fresh load builds (lib/quickUnderwrite.js toMainInputs), on the asset as it is now and on
// its underwriting baseline. Only where the setting is not there; nothing else on the asset changes.
export function withSampleForwardExit(inputs) {
  if (!inputs) return inputs;
  const base = inputs.uwBaseline?.inputs;
  const needBase = !!base && base.exitOnForwardNoi === undefined;
  if (inputs.exitOnForwardNoi !== undefined && !needBase) return inputs;
  return { ...inputs, ...(inputs.exitOnForwardNoi === undefined ? { exitOnForwardNoi: true } : {}), ...(needBase ? { uwBaseline: { ...inputs.uwBaseline, inputs: { ...base, exitOnForwardNoi: true } } } : {}) };
}

// ─── 1.3.3.5.2 (sample data version 35, open list S1): no manual loading ─────────────────────────────────────────────
// What "Load Model Fund I" added and the automatic load did not: business plans with their actuals, the leasing
// prospects, the submarkets with their statistics and each asset's tag, the valuations, the tenant improvement jobs,
// the three sample pipeline deals, and (on a firm whose sample assets were saved without them) the drawn photos and
// floor plan, the sales and rent comps and the lenders, cap providers and environmental entries.
// Each step below adds one of those where the firm does not hold it, to the asset or the firm's data as it is now,
// with the function the button calls. Nothing a person entered is replaced, and a second run changes nothing.
// A firm that pressed the button already holds all of it, so nothing changes there.
const isSampleAsset = (d) => /^sample-deal-\d+$/.test(String(d?.id ?? ""));
const hasPlan = (inp) => (inp?.businessPlan?.revisions ?? []).length > 0;
// The asset's own prospects: the one written for the sample leasing documents is added by its own step and does not count.
const hasProspects = (inp) => (inp?.leasing?.prospects ?? []).some((p) => p.id !== SAMPLE_DOC_PROSPECT_ID);
let tiParsed = null;
// The sample tenant improvement jobs (the capital jobs have their own step, lib/sampleConstructionLoad.js), only on an asset that holds no tenant improvement job.
function withSampleTiJobs(inputs, dealId) {
  if ((inputs?.construction?.jobs ?? []).some(isTI)) return inputs;
  tiParsed ??= { jobs: parseJobs(parseCSV(SAMPLE_CONSTRUCTION_JOBS_CSV)), invoices: parseInvoices(parseCSV(SAMPLE_CONSTRUCTION_INVOICES_CSV)) };
  const have = new Set((inputs.construction?.jobs ?? []).map((j) => j.code));
  const jobs = tiParsed.jobs.filter((j) => isTI(j) && !have.has(j.code));
  if (!jobs.length) return inputs;
  const r = importConstruction([{ id: dealId, inputs }], { jobs, invoices: tiParsed.invoices.filter((i) => jobs.some((j) => j.code === i.code)), asOf: inputs.construction?.asOf || SAMPLE_CONSTRUCTION_AS_OF, source: "sample" });
  return r.updates[dealId] ? { ...inputs, construction: r.updates[dealId] } : inputs;
}

// The Model Fund I assets, each with what it is missing. `deals` is every deal the firm holds, as it is now; the
// same list comes back when nothing is missing. tags: { dealId: submarketId } from withSampleLoadMarket.
// The order is the button's (lib/sampleFund.js): rent steps, then the plan (built on that cash flow), then leasing.
export function withSampleLoadAssets(deals, { todayISO, tags = {} } = {}) {
  if (!Array.isArray(deals) || !todayISO) return deals;
  let out = deals.map((d) => {
    if (!isSampleAsset(d) || !d.inputs) return d;
    let x = d;
    try { x = withSampleComps(withRiskTestData(withSampleMedia(x)), todayISO); } catch { x = d; }
    let inp = x.inputs;
    try { inp = withSampleLeaseSteps(inp, d.id); } catch { /* the rent steps stay as they are */ }
    try { inp = withSampleTiJobs(inp, d.id); } catch { /* the jobs stay as they are */ }
    if (!inp.submarketId && tags[d.id]) inp = { ...inp, submarketId: tags[d.id] };
    return inp === d.inputs ? d : { ...x, inputs: inp };
  });
  // Business plans and actuals, only on an asset with no plan (addSamplePlans would also add actuals to a person's own plan: not here).
  const noPlan = out.filter((d) => isSampleAsset(d) && d.inputs && !hasPlan(d.inputs));
  if (noPlan.length) {
    let plans = { updates: {} };
    try { plans = addSamplePlans(noPlan, { todayISO }); } catch { /* no plan is added */ }
    out = out.map((d) => (plans.updates[d.id] && !hasPlan(d.inputs) ? { ...d, inputs: { ...d.inputs, businessPlan: plans.updates[d.id] } } : d));
  }
  // The leasing prospects, the leasing manager and "vacant since", only on an asset with no prospects of its own.
  // Worked over all the sample assets, as the button does (the prospects' names run on from asset to asset).
  if (out.some((d) => isSampleAsset(d) && d.inputs && !hasProspects(d.inputs))) {
    let leasing = { updates: {} };
    try { leasing = addSampleLeasing(out.filter((d) => isSampleAsset(d) && d.inputs), { todayISO }); } catch { /* no prospects are added */ }
    // An asset the builder has no prospects for (no rent roll) is left as it is, so a second run changes nothing.
    out = out.map((d) => (leasing.updates[d.id] && !hasProspects(d.inputs) && hasProspects(leasing.updates[d.id]) ? { ...d, inputs: { ...d.inputs, ...leasing.updates[d.id] } } : d));
  }
  return out.some((d, i) => d !== deals[i]) ? out : deals;
}

// The firm's market data and valuations with the sample's, where the firm holds none.
//   Submarkets and their eight quarters: only when the firm holds no sample submarket at all.
//   A firm with a data service file of its own: the sample submarkets are matched by name to that service's markets
//   (the matching the upload screen suggests), so the sample assets read the firm's own figures with their source
//   and date. The made-up service is added only when the firm holds no service file (lib/sampleDataService.js).
//   Valuations: only when the firm holds no valuation on any sample asset.
// Returns { market, valuations, tags }: the same market and valuations when nothing is missing; tags are for the
// sample assets with no submarket (withSampleLoadAssets).
export function withSampleLoadMarket({ market = null, valuations = {}, deals = [], todayISO } = {}) {
  const sample = (deals ?? []).filter((d) => isSampleAsset(d) && d.inputs);
  if (!sample.length || !todayISO) return { market, valuations, tags: {} };
  const cur = { submarkets: [], stats: [], mapping: null, ...(market ?? {}) };
  const m = sampleMarket(sample, { todayISO });
  let next = market;
  if (!cur.submarkets.some((s) => String(s.id).startsWith(SAMPLE_SM_PREFIX))) {
    next = { ...cur, submarkets: [...cur.submarkets, ...m.submarkets], stats: [...cur.stats, ...m.stats] };
    const sv = servicesOf(next), names = [...new Set(Object.values(sv.series ?? {}).flatMap((mk) => Object.keys(mk ?? {})))];
    if (sv.files.length && names.length) {
      const found = suggestMatches(m.submarkets, names, sv.mapping);
      const add = Object.fromEntries(Object.entries(found ?? {}).filter(([id, name]) => name && !sv.mapping?.[id]));
      if (Object.keys(add).length) next = { ...next, services: { ...sv, mapping: { ...sv.mapping, ...add } } };
    }
    next = withSampleService(next, { todayISO });
  }
  // A tag only to a submarket the firm holds.
  const held = new Set((next?.submarkets ?? []).map((s) => s.id));
  const tags = Object.fromEntries(Object.entries(m.tags).filter(([id, sm]) => held.has(sm) && !sample.find((d) => d.id === id)?.inputs?.submarketId));
  // Valuations: a firm that holds one on any sample asset has had the sample marks (or entered its own); an asset
  // still held at cost there stays at cost, so no saved figure moves.
  let nextVal = valuations;
  if (!sample.some((d) => Object.keys(valuations?.[d.id] ?? {}).length)) {
    const marks = sampleMarks(sample, { todayISO });
    if (Object.keys(marks).length) nextVal = { ...(valuations ?? {}), ...marks };
  }
  return { market: next, valuations: nextVal, tags };
}

// The three sample pipeline deals, only on a firm that holds none of them (one a person removed stays removed).
export const SAMPLE_PIPELINE_IDS = ["sample-pl-1", "sample-pl-2", "sample-pl-3"];
export function withSampleLoadPipeline(rows, { todayISO, by = "" } = {}) {
  const cur = rows ?? [];
  if (!todayISO || cur.some((r) => SAMPLE_PIPELINE_IDS.includes(r?.id))) return rows;
  return [...cur, ...samplePipelineDeals(todayISO, { by })];
}

// 1.3.3.5.2 (sample data version 35, open list E2b): the sample peer rows for vintage years added to the sample
// files since the firm loaded them (Model Fund I's own vintage had no row, so Benchmarking showed no quartile).
// Only on a vintage series that is still the sample's own (its source says so); only vintage years the firm's copy
// does not hold; a series the firm uploaded is never touched. The same object comes back when nothing is missing.
const SAMPLE_BENCH_SOURCE = "Sample (fictional)"; // lib/sampleFundData.js SAMPLE_BENCHMARK_SOURCE
export function withSampleVintageRows(benchmarks, bench = SAMPLE_BENCH) {
  const held = benchmarks?.vintage;
  if (!held) return benchmarks;
  let next = null;
  for (const [key, v] of Object.entries(bench?.vintage ?? {})) {
    const cur = held[key];
    if (!cur || cur.source !== SAMPLE_BENCH_SOURCE || !(cur.rows ?? []).length) continue;
    const have = new Set(cur.rows.map((r) => r.vintage));
    const add = (v.rows ?? []).filter((r) => !have.has(r.vintage));
    if (add.length) (next ??= { ...held })[key] = { ...cur, rows: [...cur.rows, ...add] };
  }
  return next ? { ...benchmarks, vintage: next } : benchmarks;
}
