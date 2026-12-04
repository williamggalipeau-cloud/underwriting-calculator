// ─── Phase M: fund impact of acquiring a deal (modeling only) ───────────────
// The fund with vs. without one or more candidate deals, never changing the
// fund. base: "owned" (assets already bought) or "all" (owned plus the
// fund's other pipeline assets; the default). A candidate is always left out
// of the "without" side.
//
// Returns per side: gross IRR and multiple, net LP IRR and multiple (through
// the fund's sub line, expenses and waterfall: lib/fundPlan fundProjection),
// GP promote, equity, dry powder, the largest tenant / industry / state
// shares, and every fund limit (lib/fundLimits) with the breaches the
// candidates would cause. With several candidates, each one's share of the
// change in net LP IRR (added one at a time to the base, scaled to the total).

import { snapshotDeal } from "@/lib/samplePortfolio";
import { fundCapital, fundProjection } from "@/lib/fundPlan";
import { actualFor, checkLimits, limitInputs } from "@/lib/fundLimits";
import { acquisitionDate } from "@/lib/fundTimeline";

// A deal counts as pipeline when it has no fund or is bought after today.
export const isPipeline = (deal, todayISO, fallbackClose = "") => !deal.inputs?.fundName?.trim() || (deal.inputs?.acquisitionDate || fallbackClose) > todayISO;

const snap = (d) => (Array.isArray(d.irrFlows) ? d : snapshotDeal(d.inputs, d.id));

// 1.3.3.5.2 (E34): dry powder is the portfolio's ONE figure (lib/fundPlan fundCapital: commitments less called, less
// the sub line, less purchases no capital activity is entered for), as Portfolio Summary and Portfolio Return show
// it today, less the equity of the assets on this side that are not bought yet (the candidates, and with "all" the
// portfolio's other pipeline assets). Before, each side took commitments less the purchase equity of every asset
// (a sold one included, nothing for later calls, fund expenses or the line): a third figure.
// fundDeals: the portfolio's own deals as they are (the candidates never among them).
export function dryPowderToday(fundDeals, terms, { todayISO, curve } = {}) {
  if (!(Number(terms.targetEquity) > 0)) return null;
  try { return fundCapital(fundDeals.map(snap), terms, { todayISO, curve }).dryPowderToday; } catch { return null; }
}

function side(deals, terms, { todayISO, curve, powderToday = null, notBought = () => false }) {
  const snaps = deals.map(snap);
  const p = fundProjection(snaps, terms, { todayISO, curve });
  const li = limitInputs(deals, { todayISO });
  const commitments = Number(terms.targetEquity) || 0;
  const equity = p.assets.reduce((s, a) => s + a.equity, 0);
  return {
    returns: p.returns,
    equity,
    dryPowder: powderToday == null ? null : powderToday - p.assets.filter((a) => notBought(a.id)).reduce((s, a) => s + a.equity, 0),
    assets: p.assets.length,
    conc: {
      tenant: actualFor("single_tenant_pct", li, commitments),
      state: actualFor("state_pct", li, commitments),
      asset: actualFor("single_asset_pct", li, commitments),
      ltv: actualFor("fund_ltv_pct", li, commitments),
    },
    limits: checkLimits(terms, li),
  };
}

// fundDeals: the fund's deals (owned and pipeline); candidates: deals to add
// (their fund is set to this fund for the run).
export function fundImpact(fundDeals, terms, candidates, { todayISO, curve, base = "all", dryPowderNow } = {}) {
  const ids = new Set(candidates.map((c) => c.id));
  const others = fundDeals.filter((d) => !ids.has(d.id) && (base === "all" || !isPipeline(d, todayISO, terms.finalClose)));
  const cands = candidates.map((c) => ({ ...c, inputs: { ...c.inputs, fundName: terms.name, acquisitionDate: c.inputs.acquisitionDate || todayISO } }));
  // Today's dry powder, from the portfolio's own deals as Portfolio Summary reads them (all of them: the figure only
  // counts what is dated to today, and a sold asset's capital was still called).
  // dryPowderNow: that figure when the caller already has it (the Pipeline report asks once for all its deals).
  const own = fundDeals.filter((d) => !ids.has(d.id) && d.inputs?.fundName?.trim());
  const powderToday = dryPowderNow !== undefined ? dryPowderNow : dryPowderToday(own, terms, { todayISO, curve });
  const ownIds = new Set(own.filter((d) => !isPipeline(d, todayISO, terms.finalClose)).map((d) => d.id)); // bought by today
  const ctx = { todayISO, curve, powderToday, notBought: (id) => !ownIds.has(id) };
  const without = side(others, terms, ctx);
  const withC = side([...others, ...cands], terms, ctx);
  const delta = (k) => {
    const a = withC.returns[k], b = without.returns[k];
    return a != null && b != null ? a - b : null;
  };
  const limits = withC.limits.map((l, i) => ({ ...l, before: without.limits[i], newBreach: l.status === "breached" && without.limits[i]?.status !== "breached" }));
  // Each candidate's share of the net LP IRR change (alone on the base).
  let shares = null;
  if (cands.length > 1) {
    const alone = cands.map((c) => {
      const r = side([...others, c], terms, ctx).returns.netLpIrr;
      return { id: c.id, name: c.inputs.propertyName || c.id, change: r != null && without.returns.netLpIrr != null ? r - without.returns.netLpIrr : null };
    });
    const sum = alone.reduce((s, x) => s + (x.change ?? 0), 0);
    const total = delta("netLpIrr");
    shares = alone.map((x) => ({ ...x, share: sum && total != null && x.change != null ? (x.change / sum) * total : null }));
  }
  const candEquity = withC.equity - without.equity;
  return {
    base,
    without,
    with: withC,
    change: {
      grossIrr: delta("grossIrr"),
      grossMultiple: delta("grossMultiple"),
      netLpIrr: delta("netLpIrr"),
      netLpTvpi: delta("netLpTvpi"),
      gpPromote: delta("gpPromote"),
      equity: candEquity,
    },
    dryPowderUsedPct: without.dryPowder > 0 ? (candEquity / without.dryPowder) * 100 : null,
    overCommitted: withC.dryPowder != null && withC.dryPowder < 0,
    limits,
    newBreaches: limits.filter((l) => l.newBreach),
    shares,
    candidates: cands.map((c) => ({ id: c.id, name: c.inputs.propertyName || c.id, close: acquisitionDate(c, terms) })),
  };
}

export const IMPACT_ROWS = [
  ["grossIrr", "Gross IRR", "%"],
  ["grossMultiple", "Gross multiple", "x"],
  ["netLpIrr", "Net LP IRR", "%"],
  ["netLpTvpi", "Net LP multiple", "x"],
  ["gpPromote", "GP promote", "$"],
];

export function impactXlsx(fundName, r, { scenario = "" } = {}) {
  return [
    [`${fundName}: fund impact${scenario ? ` · ${scenario}` : ""} (Scenario - not actual)`],
    [`Candidates: ${r.candidates.map((c) => c.name).join(", ")} · base: ${r.base === "all" ? "owned plus other pipeline assets" : "owned assets only"}`],
    [],
    ["", "Without", "With", "Change"],
    ...IMPACT_ROWS.map(([k, l]) => [l, r.without.returns[k], r.with.returns[k], r.change[k]]),
    ["Equity", r.without.equity, r.with.equity, r.change.equity],
    ["Dry powder", r.without.dryPowder, r.with.dryPowder, r.with.dryPowder != null && r.without.dryPowder != null ? r.with.dryPowder - r.without.dryPowder : null],
    ["Largest tenant, % of rent", r.without.conc.tenant.value, r.with.conc.tenant.value],
    ["Largest state, % of value", r.without.conc.state.value, r.with.conc.state.value],
    ["Fund LTV %", r.without.conc.ltv.value, r.with.conc.ltv.value],
    [],
    ["Limit", "Limit value", "Before", "After", "Status after"],
    ...r.limits.map((l) => [l.label, l.limit, l.before?.actual, l.actual, `${l.status}${l.newBreach ? " (new breach)" : ""}`]),
    ...(r.shares ? [[], ["Candidate", "Net LP IRR change alone", "Share of the combined change"], ...r.shares.map((x) => [x.name, x.change, x.share])] : []),
  ];
}

// ── Portfolio Impact tab: compare, break-even, sensitivity, saved scenarios ──

// Each candidate alone on the base, ranked by its effect on fund net LP IRR.
export function compareCandidates(fundDeals, terms, candidates, opts) {
  return candidates
    .map((c) => {
      const r = fundImpact(fundDeals, terms, [c], opts);
      return { id: c.id, name: c.inputs.propertyName || c.id, netLpIrr: r.change.netLpIrr, netLpTvpi: r.change.netLpTvpi, equity: r.change.equity, breaches: r.newBreaches.map((l) => l.label) };
    })
    .sort((a, b) => (b.netLpIrr ?? -Infinity) - (a.netLpIrr ?? -Infinity));
}

// Highest purchase price at which the fund's net LP IRR with the candidate
// stays at or above `targetIrr` (default: the fund without it) and no limit
// is newly breached. Bisection between 50% and 150% of the price.
export function breakEvenPrice(fundDeals, terms, cand, opts = {}, { targetIrr = null, steps = 14 } = {}) {
  const p0 = Number(cand.inputs.purchasePrice) || 0;
  if (!(p0 > 0)) return null;
  const at = (price) => fundImpact(fundDeals, terms, [{ ...cand, inputs: { ...cand.inputs, purchasePrice: price } }], opts);
  const base = at(p0);
  const target = targetIrr ?? base.without.returns.netLpIrr;
  const okAt = (r) => r.with.returns.netLpIrr != null && r.with.returns.netLpIrr >= target - 1e-9 && r.newBreaches.length === 0;
  let lo = p0 * 0.5, hi = p0 * 1.5;
  if (!okAt(at(lo))) return { price: null, target, note: "Even at half the price the target isn't met." };
  if (okAt(at(hi))) return { price: hi, target, note: "Meets the target even at 150% of the price.", capped: true };
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    if (okAt(at(mid))) lo = mid; else hi = mid;
  }
  return { price: Math.floor(lo / 1000) * 1000, target, vsAsk: ((lo - p0) / p0) * 100 };
}

// Fund net LP IRR across the candidate's price (±10%) and exit cap (±50 bps).
export function sensitivity(fundDeals, terms, cand, opts = {}) {
  const p0 = Number(cand.inputs.purchasePrice) || 0;
  const c0 = Number(cand.inputs.exitCapRatePct) || 0;
  const prices = [-10, 0, 10];
  const caps = [-0.5, 0, 0.5];
  return {
    prices: prices.map((d) => p0 * (1 + d / 100)),
    caps: caps.map((d) => c0 + d),
    grid: caps.map((dc) => prices.map((dp) => fundImpact(fundDeals, terms, [{ ...cand, inputs: { ...cand.inputs, purchasePrice: p0 * (1 + dp / 100), exitCapRatePct: c0 + dc } }], opts).with.returns.netLpIrr)),
  };
}

// Named scenarios with frozen versions, kept on the fund's record
// (terms.impactScenarios): [{ id, name, versions: [{ v, at, by, note, base,
// candidates: [{ id, name, inputs }], result }] }]. A saved version never
// changes; any change or a re-run saves a new one.
export function saveScenarioVersion(scenarios, { id = null, name, note = "", by = "", at = new Date().toISOString(), base, candidates, result }) {
  const list = [...(scenarios ?? [])];
  let i = id ? list.findIndex((s) => s.id === id) : -1;
  if (i < 0) { list.push({ id: id ?? `sc-${Date.now().toString(36)}`, name, versions: [] }); i = list.length - 1; }
  const sc = list[i];
  const v = (sc.versions.at(-1)?.v ?? 0) + 1;
  list[i] = { ...sc, name: name || sc.name, versions: [...sc.versions, JSON.parse(JSON.stringify({ v, at, by, note, base, candidates: candidates.map((c) => ({ id: c.id, name: c.inputs.propertyName || c.id, inputs: c.inputs })), result }))] };
  return list;
}
