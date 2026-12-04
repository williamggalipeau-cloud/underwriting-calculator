// 1.3.3.4 (the user, 12/3: "all scenarios should be able to run on an asset and portfolio basis. Right now the system
// just allows asset level testing."; 12/4, on docs/mockups/stress_1334_*.png: "Yes to all six questions").
//
// Return Stress Testing on the whole portfolio. Pure: no React, no dates of its own.
//   1. "Whole portfolio" is the first line of the page's picker and the page opens on it.
//   2. A factor moved on the portfolio is the same move on every asset (+3 points of vacancy on each).
//   3. A replay of a year uses each asset's own market history.
//   4. The odds assume the markets move together: one draw a year for all, sized by each market's own history.
//   5. An asset's own stress adds to the portfolio's.
//   6. One portfolio at a time (the assets the page is given).
// Every figure is the model's own: lib/stress.js moves the inputs, lib/calculations.js underwrites them and
// lib/fundTimeline.js dates the cash flows, exactly as Portfolio Return does.
import { applyStress } from "@/lib/stress";
import { underwrite } from "@/lib/calculations";
import { assetQuarterlyEvents, xirr } from "@/lib/fundTimeline";
import { DEFAULT_CORR, FACTORS, FACTOR_LABELS, cholesky, rng, volatility } from "@/lib/stressSigma";
import { factorHistories, replay, yearsWithHistory } from "@/lib/backtest";

export const PORTFOLIO_ID = "portfolio";
export const PORTFOLIO_PATHS = 1000;
export const ZERO_FACTORS = Object.freeze(Object.fromEntries(FACTORS.map((k) => [k, 0])));
export const isZero = (f) => FACTORS.every((k) => !(f?.[k] ?? 0));
// An asset's own stress adds to the portfolio's (choice 5). Rounded so 0.1 + 0.2 does not leave a tail.
export const addFactors = (a, b) => Object.fromEntries(FACTORS.map((k) => [k, Math.round(((a?.[k] ?? 0) + (b?.[k] ?? 0)) * 1e6) / 1e6]));

// The portfolio's stress is { factors, year }: sliders moved by hand, or a year replayed (then `byId` has each asset's
// own factors for that year). What one asset carries from it:
export const portfolioFactorsFor = (pf, id) => (pf?.year ? pf.byId?.[id] ?? ZERO_FACTORS : pf?.factors ?? ZERO_FACTORS);

// One asset under a stress: the fields lib/fundTimeline.js reads, and its own figures.
export function stressedDeal(deal, factors) {
  const si = applyStress(deal.inputs, factors);
  const sr = underwrite(si);
  return {
    ...deal,
    stressedInputs: si,
    stressedIrrFlows: sr.irrFlows ?? [],
    stressedOpFlows: sr.annualCashFlows.map((cf) => cf.pretaxCashFlow),
    stressedReversion: sr.returns.equityReversion,
    stressedReserveBasis: sr.annualCashFlows.map((cf) => (cf.debtService ?? 0) + (cf.tiAndLeasing ?? 0) + (cf.assetMgmtFees ?? cf.belowLineAMFees ?? 0) + (cf.managementFee ?? 0) + (cf.constructionMgmtFee ?? 0)),
    stressedMetrics: {
      irr: sr.returns.irr,
      equityMultiple: sr.returns.equityMultiple,
      yearOneCashOnCash: sr.returns.yearOneCashOnCash,
      equityRequired: sr.debt.equityRequired,
      dscr: sr.debt.dscr,
    },
  };
}
const stressedEvents = (d) => assetQuarterlyEvents({ ...d, irrFlows: d.stressedIrrFlows, opFlows: d.stressedOpFlows, reversion: d.stressedReversion, reserveBasis: d.stressedReserveBasis }).gross;
// The portfolio's IRR on quarterly dated flows, each asset from its acquisition date (as Portfolio Return).
export const portfolioIrr = (stressedDeals) => xirr(stressedDeals.flatMap(stressedEvents)) * 100;
export const savedPortfolioIrr = (deals) => xirr(deals.flatMap((d) => assetQuarterlyEvents(d).gross)) * 100;

// The whole portfolio under a stress. factorsOf(deal) is what that asset carries in total.
// { irr, rows: [{ id, name, irr, dscr, equityMultiple }], lowestIrr, lowestDscr }
export function portfolioStress(deals, factorsOf = () => ZERO_FACTORS) {
  const stressed = deals.map((d) => stressedDeal(d, factorsOf(d)));
  return summarise(stressed);
}
export function summarise(stressed) {
  const rows = stressed.map((d) => ({ id: d.id, name: d.inputs?.propertyName || "Unnamed", irr: d.stressedMetrics.irr, dscr: d.stressedMetrics.dscr, equityMultiple: d.stressedMetrics.equityMultiple }));
  const low = (key) => rows.filter((r) => Number.isFinite(r[key])).reduce((m, r) => (m == null || r[key] < m[key] ? r : m), null);
  return { irr: stressed.length ? portfolioIrr(stressed) : NaN, rows, lowestIrr: low("irr"), lowestDscr: low("dscr") };
}

// ── A year replayed on the portfolio (choice 3) ──
// { year, byId, rows, missing, mean }: rows are one per factor, `same` when every asset's market had the same move
// (rates and costs are national), else the range across the assets' markets. `mean` is where the sliders sit.
export function portfolioReplay(deals, market, year) {
  const per = deals.map((d) => ({ id: d.id, r: replay(factorHistories(market, d.inputs?.submarketId), year) }));
  const byId = Object.fromEntries(per.map((p) => [p.id, p.r.factors]));
  const rows = FACTORS.map((k) => {
    const vs = per.map((p) => p.r.factors[k]), moved = per.some((p) => p.r.rows.find((x) => x.factor === k)?.moved);
    const min = Math.min(...vs), max = Math.max(...vs);
    return { factor: k, label: FACTOR_LABELS[k], moved, same: min === max, value: vs[0] ?? 0, min, max };
  });
  const mean = Object.fromEntries(FACTORS.map((k) => { const s = per.reduce((a, p) => a + p.r.factors[k], 0) / (per.length || 1); return [k, k === "rateDelta" ? Math.round(s) : Math.round(s * 10) / 10]; }));
  return { year, byId, rows, mean, missing: rows.filter((r) => !r.moved).map((r) => r.label) };
}
// Every year some asset's market has history for (the "Other" list), newest first.
export const portfolioYears = (deals, market) => [...new Set(deals.flatMap((d) => yearsWithHistory(factorHistories(market, d.inputs?.submarketId))))].sort((a, b) => b - a);

// ── The simulation (choice 4) ──
// Each simulated year draws ONE set of market moves (correlated across the six factors, lib/stressSigma.js). Every
// asset takes that same draw, sized by its own market's standard deviations, and the portfolio's IRR is worked for
// the year. With nine assets and a thousand years that is nine thousand underwritings, so it is done in steps:
// step(n) runs n more years and returns true when finished, so a page stays responsive while it works.
export function portfolioSimulator(deals, { market = null, volEdits = {}, corr = DEFAULT_CORR, paths = PORTFOLIO_PATHS, seed = 7 } = {}) {
  const L = cholesky(corr);
  if (!L) throw new Error("The correlations aren't consistent (not positive definite).");
  const vols = deals.map((d) => ({ ...volatility(market, d.inputs?.submarketId).vol, ...volEdits }));
  const norm = rng(seed), out = [];
  let done = 0;
  const step = (n = paths) => {
    for (let i = 0; i < n && done < paths; i++, done++) {
      const e = FACTORS.map(() => norm());
      const z = FACTORS.map((_, a) => L[a].reduce((s, l, k) => s + l * e[k], 0));
      try {
        const v = portfolioIrr(deals.map((d, j) => stressedDeal(d, Object.fromEntries(FACTORS.map((k, a) => [k, z[a] * vols[j][k]])))));
        if (Number.isFinite(v)) out.push(v);
      } catch { /* a year the model cannot work is left out */ }
    }
    return done >= paths;
  };
  return { step, progress: () => done / paths, outcomes: () => out.slice().sort((a, b) => a - b) };
}
export function simulatePortfolio(deals, opts = {}) {
  const s = portfolioSimulator(deals, opts);
  s.step(opts.paths ?? PORTFOLIO_PATHS);
  return s.outcomes();
}
// Where a stressed portfolio IRR falls among the simulated years (outcomes sorted, lowest first).
export function distribution(outcomes, stressedIrr) {
  const n = outcomes.length;
  if (!n) return null;
  const pct = (q) => outcomes[Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1))))];
  const worse = Number.isFinite(stressedIrr) ? outcomes.filter((v) => v <= stressedIrr).length : 0;
  const lo = outcomes[0], hi = outcomes[n - 1], bins = 24, w = (hi - lo) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, i) => ({ from: lo + i * w, to: lo + (i + 1) * w, count: 0 }));
  for (const x of outcomes) histogram[Math.min(bins - 1, Math.floor((x - lo) / w))].count++;
  return { paths: n, stressed: stressedIrr, probWorse: worse / n, p5: pct(0.05), p50: pct(0.5), p95: pct(0.95), histogram };
}
// "vacancy +3.0 pts, rate +100 bp": the portfolio's stress in words, for the strip on an asset's page.
const SHORT = { vacancyDelta: "vacancy", rentEscDelta: "rent growth cut", rateDelta: "rate", exitCapDelta: "exit cap", opexDelta: "opex", constructionDelta: "construction" };
export function factorsText(f) {
  const sign = (v) => (v >= 0 ? "+" : "−");
  return FACTORS.filter((k) => f?.[k]).map((k) => { const v = f[k], a = Math.abs(v); return `${SHORT[k]} ${sign(v)}${k === "rateDelta" ? `${Math.round(a)} bp` : k === "opexDelta" || k === "constructionDelta" ? `${a}%` : k === "exitCapDelta" ? `${a.toFixed(2)} pts` : `${a.toFixed(1)} pts`}`; }).join(", ");
}
