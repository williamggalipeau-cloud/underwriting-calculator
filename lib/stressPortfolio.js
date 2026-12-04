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
import { assetQuarterlyEvents, holdYearOn, xirr } from "@/lib/fundTimeline";
import { distPolicy } from "@/lib/fundPlan";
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
// todayISO (1.3.3.5.1, the user 12/4, open list E18): the DSCR is the hold year today falls in, not year 1 when that
// year is over (a year-1 lease-up figure said nothing about an asset in its fourth year). Without a date, year 1.
export function stressedDeal(deal, factors, todayISO = null, terms = null) {
  const si = applyStress(deal.inputs, factors);
  const sr = underwrite(si);
  const acq = deal.inputs?.acquisitionDate || terms?.finalClose; // an asset with no purchase date is dated at the final close, as its cash flows are
  const yr = todayISO && acq && todayISO > acq ? Math.min(sr.annualCashFlows.length, Math.max(1, holdYearOn(acq, todayISO))) : 1;
  const cfy = sr.annualCashFlows[yr - 1];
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
      dscr: yr > 1 ? (cfy?.debtService > 0 ? cfy.noi / cfy.debtService : NaN) : sr.debt.dscr,
      dscrYear: yr,
    },
  };
}
// 1.3.3.5.2 (open list E53): the base column of the per-asset table. Each asset with no factor moved, worked by the
// same function as its stressed figures, so base and stressed are the same measure (the DSCR of the same hold
// year). Before, the base read the saved asset's stored figures, which hold no DSCR: the base DSCR was blank.
export const baseDeals = (deals, todayISO = null, terms = null) => deals.map((d) => stressedDeal(d, ZERO_FACTORS, todayISO, terms));
// Which way a figure moved under the stress, at the precision it is shown: "better" | "worse" | "same", or "none"
// when there is no base figure. A stressed figure that cannot be worked (the equity is gone) is worse. The table
// colours by this: before, a figure was red below a fixed level, so a cash yield that rose still printed in red.
export function changeTone(base, stressed, higherIsBetter = true, dp = 2) {
  if (!Number.isFinite(base)) return "none";
  if (!Number.isFinite(stressed)) return "worse";
  const d = Number((stressed - base).toFixed(dp));
  return d === 0 ? "same" : (d > 0) === higherIsBetter ? "better" : "worse";
}
// A change as text at dp decimals: "+1.3", "-0.1"; one that rounds to zero is "0.0", never "-0.0" or "+0.0".
export function signedChange(delta, dp = 1) {
  if (!Number.isFinite(delta)) return "—";
  const r = Number(delta.toFixed(dp));
  return r === 0 ? (0).toFixed(dp) : `${r > 0 ? "+" : "-"}${Math.abs(r).toFixed(dp)}`;
}
// 1.3.3.5.1 (bug hunt 16): the flows are worked with the portfolio's own terms, as Portfolio Return works them (its
// acquisition and disposition fees, and its final close as the purchase date of an asset with no date). Without them
// "no factor moved" was not Portfolio Return's figure for a portfolio that charges those fees.
const eventsOf = (d, terms) => (terms ? assetQuarterlyEvents(d, terms, distPolicy(terms)) : assetQuarterlyEvents(d)).gross;
export const stressedEvents = (d, terms = null) => eventsOf({ ...d, irrFlows: d.stressedIrrFlows, opFlows: d.stressedOpFlows, reversion: d.stressedReversion, reserveBasis: d.stressedReserveBasis }, terms);
// The portfolio's IRR on quarterly dated flows, each asset from its acquisition date (as Portfolio Return).
export const portfolioIrr = (stressedDeals, terms = null) => xirr(stressedDeals.flatMap((d) => stressedEvents(d, terms))) * 100;
export const savedPortfolioIrr = (deals, terms = null) => xirr(deals.flatMap((d) => eventsOf(d, terms))) * 100;

// The whole portfolio under a stress. factorsOf(deal) is what that asset carries in total.
// { irr, rows: [{ id, name, irr, dscr, equityMultiple }], lowestIrr, lowestDscr }
export function portfolioStress(deals, factorsOf = () => ZERO_FACTORS, terms = null, todayISO = null) {
  const stressed = deals.map((d) => stressedDeal(d, factorsOf(d), todayISO, terms));
  return summarise(stressed, terms);
}
export function summarise(stressed, terms = null) {
  const rows = stressed.map((d) => ({ id: d.id, name: d.inputs?.propertyName || "Unnamed", irr: d.stressedMetrics.irr, dscr: d.stressedMetrics.dscr, dscrYear: d.stressedMetrics.dscrYear, equityMultiple: d.stressedMetrics.equityMultiple }));
  const low = (key) => rows.filter((r) => Number.isFinite(r[key])).reduce((m, r) => (m == null || r[key] < m[key] ? r : m), null);
  // An asset whose return cannot be worked under the stress (its equity is gone) is the lowest, not left out.
  const noReturn = rows.filter((r) => !Number.isFinite(r.irr));
  return { irr: stressed.length ? portfolioIrr(stressed, terms) : NaN, rows, lowestIrr: noReturn[0] ?? low("irr"), lowestDscr: low("dscr"), noReturn: noReturn.map((r) => r.name) };
}

// ── A year replayed on the portfolio (choice 3) ──
// { year, byId, rows, missing, partial, mean }: rows are one per factor, `same` when every asset's market had the same
// move (rates and costs are national), else the range across the assets' markets. `mean` is where the sliders sit: the
// average over the assets whose market has history for the factor. `missing` are factors no market has history for;
// `partial` are the assets left unmoved on a factor that other assets' markets do have history for.
export function portfolioReplay(deals, market, year) {
  const per = deals.map((d) => ({ id: d.id, name: d.inputs?.propertyName || "Unnamed", r: replay(factorHistories(market, d.inputs?.submarketId), year) }));
  const movedOf = (p, k) => !!p.r.rows.find((x) => x.factor === k)?.moved;
  const byId = Object.fromEntries(per.map((p) => [p.id, p.r.factors]));
  const rows = FACTORS.map((k) => {
    const withHistory = per.filter((p) => movedOf(p, k)), vs = withHistory.map((p) => p.r.factors[k]);
    const min = vs.length ? Math.min(...vs) : 0, max = vs.length ? Math.max(...vs) : 0;
    return { factor: k, label: FACTOR_LABELS[k], moved: vs.length > 0, same: min === max, value: vs[0] ?? 0, min, max, assets: vs.length };
  });
  const mean = Object.fromEntries(FACTORS.map((k) => { const w = per.filter((p) => movedOf(p, k)), s = w.reduce((a, p) => a + p.r.factors[k], 0) / (w.length || 1); return [k, k === "rateDelta" ? Math.round(s) : Math.round(s * 10) / 10]; }));
  const partial = per.map((p) => ({ id: p.id, name: p.name, labels: rows.filter((r) => r.moved && !movedOf(p, r.factor)).map((r) => r.label) })).filter((x) => x.labels.length);
  return { year, byId, rows, mean, missing: rows.filter((r) => !r.moved).map((r) => r.label), partial };
}
// Every year some asset's market has history for (the "Other" list), newest first.
export const portfolioYears = (deals, market) => [...new Set(deals.flatMap((d) => yearsWithHistory(factorHistories(market, d.inputs?.submarketId))))].sort((a, b) => b - a);

// ── The simulation (choice 4) ──
// Each simulated year draws ONE set of market moves (correlated across the six factors, lib/stressSigma.js). Every
// asset takes that same draw, sized by its own market's standard deviations, and the portfolio's IRR is worked for
// the year. With nine assets and a thousand years that is nine thousand underwritings, so it is done in steps:
// step(n) runs n more years and returns true when finished, so a page stays responsive while it works.
// A simulated year in which the portfolio's return cannot be worked (the equity is gone) is not dropped: it is counted
// in unworkable(), and distribution() counts it as worse than any stress.
// The standard deviations are always each asset's own market's: a figure typed on one asset's page is that market's and
// is not carried to the other markets (volEdits is for tests and a later release).
export function portfolioSimulator(deals, { market = null, volEdits = {}, corr = DEFAULT_CORR, paths = PORTFOLIO_PATHS, seed = 7, terms = null } = {}) {
  const L = cholesky(corr);
  if (!L) throw new Error("The correlations aren't consistent (not positive definite).");
  const vols = deals.map((d) => ({ ...volatility(market, d.inputs?.submarketId).vol, ...volEdits }));
  const norm = rng(seed), out = [];
  let done = 0, unworkable = 0;
  const step = (n = paths) => {
    for (let i = 0; i < n && done < paths; i++, done++) {
      const e = FACTORS.map(() => norm());
      const z = FACTORS.map((_, a) => L[a].reduce((s, l, k) => s + l * e[k], 0));
      try {
        const v = portfolioIrr(deals.map((d, j) => stressedDeal(d, Object.fromEntries(FACTORS.map((k, a) => [k, z[a] * vols[j][k]])))), terms);
        if (Number.isFinite(v)) out.push(v); else unworkable++;
      } catch { unworkable++; }
    }
    return done >= paths;
  };
  return { step, progress: () => done / paths, outcomes: () => out.slice().sort((a, b) => a - b), unworkable: () => unworkable };
}
export function simulatePortfolio(deals, opts = {}) {
  const s = portfolioSimulator(deals, opts);
  s.step(opts.paths ?? PORTFOLIO_PATHS);
  return s.outcomes();
}
// Where a stressed portfolio IRR falls among the simulated years (outcomes sorted, lowest first).
// probWorse is null when the stressed return itself cannot be worked: there are then no odds to give, and "rarer than
// 1 year in 1,000" would be the opposite of the truth. `unworkable` simulated years count as worse than the stress.
export function distribution(outcomes, stressedIrr, unworkable = 0) {
  const n = outcomes.length;
  if (!n) return null;
  const pct = (q) => outcomes[Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1))))];
  const worse = outcomes.filter((v) => v <= stressedIrr).length;
  const lo = outcomes[0], hi = outcomes[n - 1], bins = 24, w = (hi - lo) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, i) => ({ from: lo + i * w, to: lo + (i + 1) * w, count: 0 }));
  for (const x of outcomes) histogram[Math.min(bins - 1, Math.floor((x - lo) / w))].count++;
  return { paths: n + unworkable, unworkable, stressed: stressedIrr, probWorse: Number.isFinite(stressedIrr) ? (worse + unworkable) / (n + unworkable) : null, p5: pct(0.05), p50: pct(0.5), p95: pct(0.95), histogram };
}
// "vacancy +3.0 pts, rate +100 bp": the portfolio's stress in words, for the strip on an asset's page.
const SHORT = { vacancyDelta: "vacancy", rentEscDelta: "rent growth cut", rateDelta: "rate", exitCapDelta: "exit cap", opexDelta: "opex", constructionDelta: "construction" };
export function factorsText(f) {
  const sign = (v) => (v >= 0 ? "+" : "−");
  return FACTORS.filter((k) => f?.[k]).map((k) => { const v = f[k], a = Math.abs(v); return `${SHORT[k]} ${sign(v)}${k === "rateDelta" ? `${Math.round(a)} bp` : k === "opexDelta" || k === "constructionDelta" ? `${a}%` : k === "exitCapDelta" ? `${a.toFixed(2)} pts` : `${a.toFixed(1)} pts`}`; }).join(", ");
}
