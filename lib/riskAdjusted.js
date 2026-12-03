// 1.2.19 (user, 12/1; mockup docs/mockups/riskadj_*, picture A: "I only want
// to do this for each asset"): return for the risk taken, for one asset, from
// the simulated outcomes Return Stress Testing already draws (lib/stressSigma.js).
//   Expected IRR   the average of the simulated IRRs
//   Spread         their standard deviation (the sample one, n − 1)
//   Sharpe ratio   (expected IRR − risk-free rate) ÷ spread
//   Sortino ratio  the same top line ÷ the downside deviation: the root of the
//                  average squared shortfall below the target (an outcome at
//                  or above the target counts as no shortfall)
//   Missing the target, losing money: the share of outcomes below the target, below zero
//   Worst 5%       the IRR that 95% of the outcomes beat
// The risk-free rate starts at the average of the forward curve the app
// already holds (1-month Term SOFR) over the asset's hold; a person can type
// another, such as a Treasury yield. The target starts at the business plan's
// IRR target, else the plan's own IRR.
import { annualCurveForHold, DEFAULT_CURVE } from "@/lib/forwardCurve";
import { stdev } from "@/lib/publicHistory";

export const RISK_BINS = 14;

export function riskAdjusted(outcomes, { riskFreePct, targetPct } = {}) {
  const xs = (outcomes ?? []).filter((v) => Number.isFinite(v)).slice().sort((a, b) => a - b);
  const n = xs.length;
  if (n < 30) return null;
  const mean = xs.reduce((a, b) => a + b, 0) / n, sd = stdev(xs);
  const rf = Number.isFinite(riskFreePct) ? riskFreePct : 0, target = Number.isFinite(targetPct) ? targetPct : mean;
  const downside = Math.sqrt(xs.reduce((s, x) => s + Math.min(0, x - target) ** 2, 0) / n);
  const below = xs.filter((x) => x < target).length, loss = xs.filter((x) => x < 0).length;
  const p5 = xs[Math.min(n - 1, Math.max(0, Math.floor(0.05 * (n - 1))))];
  const lo = xs[0], hi = xs[n - 1], w = (hi - lo) / RISK_BINS || 1;
  const histogram = Array.from({ length: RISK_BINS }, (_, i) => ({ from: lo + i * w, to: lo + (i + 1) * w, count: 0 }));
  for (const x of xs) histogram[Math.min(RISK_BINS - 1, Math.floor((x - lo) / w))].count++;
  for (const h of histogram) h.zone = h.to <= 0 ? "loss" : h.to <= target ? "below" : "ok";
  return {
    n, mean, sd, riskFreePct: rf, targetPct: target,
    sharpe: sd > 0 ? (mean - rf) / sd : null,
    downside, sortino: downside > 0 ? (mean - rf) / downside : null,
    missCount: below, missPct: (below / n) * 100, lossCount: loss, lossPct: (loss / n) * 100,
    p5, min: lo, max: hi, histogram,
  };
}

// Where the two rates start for an asset.
export function defaultRiskFree(inputs, { todayISO, curve = DEFAULT_CURVE } = {}) {
  const hold = Math.max(1, Math.round(Number(inputs?.holdPeriodYears) || 5));
  const start = inputs?.acquisitionDate && inputs.acquisitionDate > (todayISO ?? "") ? inputs.acquisitionDate : todayISO;
  try {
    const ys = annualCurveForHold(start, hold, "termSofr1M", curve).filter((v) => Number.isFinite(v));
    if (ys.length) return { pct: Math.round((ys.reduce((a, b) => a + b, 0) / ys.length) * 100) / 100, source: `${curve.source ?? "forward curve"} forward curve, 1-month Term SOFR, the average over ${hold} year${hold === 1 ? "" : "s"}`, asOf: curve.asOf ?? "" };
  } catch { /* fall through */ }
  return { pct: 4, source: "a default", asOf: "" };
}
export function defaultTarget(inputs, planIrr) {
  const bp = inputs?.businessPlan, cur = bp?.revisions?.[bp.revisions.length - 1]?.plan, first = bp?.revisions?.[0]?.plan;
  const t = Number((cur?.kpis ?? first?.kpis ?? []).find((x) => x.key === "irr")?.target);
  return t > 0 ? { pct: t, source: "the business plan's IRR target" } : { pct: Number.isFinite(planIrr) ? Math.round(planIrr * 10) / 10 : NaN, source: "the plan's own IRR (no target is set in the business plan)" };
}
