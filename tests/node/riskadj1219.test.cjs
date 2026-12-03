// 1.2.19 (user, 12/1; mockup docs/mockups/riskadj_*, picture A, "for each asset"): the risk-adjusted return of one
// asset, from the outcomes the Return Stress Testing simulation already draws. Every figure is re-worked here from those
// outcomes, so the card ties to the simulation it stands beside.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 1e-9) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;

const RA = j(R + "/lib/riskAdjusted.js"), S = j(R + "/lib/stressSigma.js"), FC = j(R + "/lib/forwardCurve.js"), C = j(R + "/lib/calculations.js");
const SP = j(R + "/lib/samplePortfolio.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");

// ── A. The arithmetic, on a small set worked by hand ──
{
  const xs = Array.from({ length: 40 }, (_, i) => i - 5); // -5 … 34
  const r = RA.riskAdjusted(xs, { riskFreePct: 4, targetPct: 10 });
  const mean = xs.reduce((a, b) => a + b, 0) / 40, sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / 39);
  const dd = Math.sqrt(xs.reduce((s, x) => s + Math.min(0, x - 10) ** 2, 0) / 40);
  check(r.n === 40 && near(r.mean, mean) && near(r.sd, sd), "expected IRR is the average; the spread is the sample standard deviation");
  check(near(r.sharpe, (mean - 4) / sd), "Sharpe = (expected IRR less the risk-free rate) ÷ the spread");
  check(near(r.downside, dd) && near(r.sortino, (mean - 4) / dd) && r.sortino > r.sharpe, "Sortino divides by the shortfall below the target only");
  check(r.missCount === 15 && near(r.missPct, 37.5) && r.lossCount === 5 && near(r.lossPct, 12.5), "missing the target and losing money are counted (below the target, below zero)");
  check(r.p5 === xs[Math.floor(0.05 * 39)] && r.min === -5 && r.max === 34, "the worst 5% is the outcome 95% of them beat");
  check(r.histogram.length === RA.RISK_BINS && r.histogram.reduce((s, h) => s + h.count, 0) === 40 && r.histogram[0].zone === "loss" && r.histogram.at(-1).zone === "ok" && r.histogram.some((h) => h.zone === "below"), "the chart's bars hold every outcome, marked a loss, below the target, or at or over it");
  check(RA.riskAdjusted(xs.slice(0, 10), {}) === null && RA.riskAdjusted([], {}) === null, "too few outcomes give no figures");
  const flat = RA.riskAdjusted(Array.from({ length: 40 }, () => 12), { riskFreePct: 4, targetPct: 10 });
  check(flat.sharpe === null && flat.sortino === null && flat.missPct === 0, "no spread, no ratio (nothing is divided by zero)");
  const noT = RA.riskAdjusted(xs, { riskFreePct: 4 });
  check(near(noT.targetPct, mean), "with no target the average stands in");
}

// ── B. On the sample assets, from the simulation's own outcomes ──
const T = "2026-12-01";
const f = buildSampleFund({ todayISO: T });
const deals = f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));
{
  const zero = Object.fromEntries(S.FACTORS.map((k) => [k, 0]));
  for (const d of deals.slice(0, 2)) {
    const sim = S.simulate(d.inputs, zero, { paths: 400, seed: 7 });
    check(Array.isArray(sim.outcomes) && sim.outcomes.length === sim.paths && sim.outcomes.every((v, i) => i === 0 || v >= sim.outcomes[i - 1]), `${d.inputs.propertyName}: the simulation hands over every outcome, sorted`);
    const rf = RA.defaultRiskFree(d.inputs, { todayISO: T }), plan = C.underwrite(d.inputs).returns.irr, tg = RA.defaultTarget(d.inputs, plan);
    const r = RA.riskAdjusted(sim.outcomes, { riskFreePct: rf.pct, targetPct: tg.pct });
    check(near(r.mean, sim.mean, 1e-9) && near(r.p5, sim.p5) && r.n === sim.paths, "the expected IRR and the worst 5% are the simulation's own");
    check(near(r.sharpe, (sim.mean - rf.pct) / r.sd) && r.sd > 0 && isFinite(r.sortino) && r.missPct >= 0 && r.missPct <= 100 && r.lossPct <= r.missPct, `Sharpe ${r.sharpe.toFixed(2)}, Sortino ${r.sortino.toFixed(2)}, ${r.missPct.toFixed(0)}% below the target`);
    const again = S.simulate(d.inputs, { ...zero, rateDelta: 200 }, { paths: 400, seed: 7 });
    check(JSON.stringify(again.outcomes) === JSON.stringify(sim.outcomes), "the outcomes are the same draws whatever stress is set, so the card does not move with the sliders");
  }
}

// ── C. Where the two rates start ──
{
  const inp = deals[0].inputs, hold = Math.round(inp.holdPeriodYears);
  const rf = RA.defaultRiskFree(inp, { todayISO: T });
  const ys = FC.annualCurveForHold(inp.acquisitionDate > T ? inp.acquisitionDate : T, hold);
  check(near(rf.pct, Math.round((ys.reduce((a, b) => a + b, 0) / ys.length) * 100) / 100) && /forward curve, 1-month Term SOFR/.test(rf.source) && rf.asOf === FC.FORWARD_CURVE_AS_OF && rf.pct > 0 && rf.pct < 10, `the risk-free rate starts at the forward curve's average over the hold (${rf.pct}%)`);
  const withKpi = { ...inp, businessPlan: { revisions: [{ plan: { kpis: [{ key: "irr", target: 14 }] } }] } };
  check(RA.defaultTarget(withKpi, 20).pct === 14 && /business plan's IRR target/.test(RA.defaultTarget(withKpi, 20).source), "the target is the business plan's IRR target");
  const none = RA.defaultTarget({ ...inp, businessPlan: undefined }, 17.123);
  check(none.pct === 17.1 && /no target is set/.test(none.source), "with no target in the plan, the plan's own IRR stands in, and the card says so");
}

// ── D. The screen ──
{
  const st = read("components/StressTest.jsx");
  check(/data-testid="stress-risk-adjusted"/.test(st) && ["ra-mean", "ra-sd", "ra-sharpe", "ra-sortino"].every((k) => st.includes(`"${k}"`)) && ["ra-miss", "ra-loss", "ra-p5", "ra-histogram", "ra-how"].every((k) => st.includes(`data-testid="${k}"`)), "the card is on Return Stress Testing with its four figures, the chart and the downside");
  check(/aria-label="Risk-free rate"/.test(st) && /aria-label="Target IRR"/.test(st) && /is not saved/.test(st) && /rank assets better than they measure them/.test(st), "both rates can be typed; the card says what it is and its limits");
  check(/curve=\{effectiveCurve\(baseCurve, anchorToLive, live\)\}/.test(read("app/page.jsx")), "Return Stress Testing is given the rate curve");
  check(!/Information ratio|information ratio/.test(st), "asset level only: no portfolio table and no information ratio");
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
