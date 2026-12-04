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
export function refreshSampleActuals(inputs, freshPlan) {
  const bp = inputs?.businessPlan;
  if (!bp?.actuals || bp.actualsSource?.by !== SAMPLE_BY || !freshPlan?.actuals) return inputs;
  const next = { ...bp.actuals };
  let changed = false;
  for (const m of Object.keys(next)) if (freshPlan.actuals[m] && JSON.stringify(next[m]) !== JSON.stringify(freshPlan.actuals[m])) { next[m] = freshPlan.actuals[m]; changed = true; }
  return changed ? { ...inputs, businessPlan: { ...bp, actuals: next } } : inputs;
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

  // The sample Portfolio Impact scenario, by id.
  const fs = new Map((fresh.impactScenarios ?? []).filter((x) => x.id === "sc-sample-1").map((x) => [x.id, x]));
  const sc = prev.impactScenarios ?? [];
  if (sc.some((x) => fs.has(x.id) && JSON.stringify(x) !== JSON.stringify(fs.get(x.id)))) set("impactScenarios", sc.map((x) => (fs.has(x.id) ? fs.get(x.id) : x)));

  return out;
}

// The portfolio's terms with the sample-made lists emptied, so the builders
// make every sample record afresh (they add only where a list is empty).
export const withoutSampleRecords = (terms = {}) => ({ ...terms, capitalActivity: [], impactScenarios: [], fundPlan: undefined, fundPlanTargets: {}, distributions: { ...(terms.distributions ?? {}), proposals: [] }, reports: { ...(terms.reports ?? {}), issued: [] } });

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
