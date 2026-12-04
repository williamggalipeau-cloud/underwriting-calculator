// 1.3.3.4 (the user, 12/3: "all scenarios should be able to run on an asset and portfolio basis. Right now the system
// just allows asset level testing."; 12/4: "Yes to all six questions" on docs/mockups/stress_1334_*.png).
// Return Stress Testing on the whole portfolio (lib/stressPortfolio.js). Every figure is the sample fund's own
// (lib/sampleFund.js): none is made up, and the portfolio's figures tie to the assets' and to Portfolio Return's.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) { pass++; console.log("PASS " + m); } else { fail++; console.log("FAIL " + m); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const P = j(R + "/lib/stressPortfolio.js");
const C = j(R + "/lib/calculations.js");
const ST = j(R + "/lib/stress.js");
const SG = j(R + "/lib/stressSigma.js");
const BT = j(R + "/lib/backtest.js");
const FT = j(R + "/lib/fundTimeline.js");
const SP = j(R + "/lib/samplePortfolio.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const T = "2026-11-27";
const f = buildSampleFund({ todayISO: T });
// The assets as the app holds them: each with its saved cash flows (snapshotDeal), which Portfolio Return reads.
const deals = f.deals.map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) }));
const Z = P.ZERO_FACTORS;

// ── No stress: the portfolio's page ties to Portfolio Return and to each asset ──
const base = P.portfolioStress(deals);
const saved = FT.xirr(deals.flatMap((d) => FT.assetQuarterlyEvents(d).gross)) * 100;
check(deals.length === 9 && near(base.irr, saved), `with no factor moved the portfolio IRR is Portfolio Return's own (${base.irr.toFixed(4)}% = ${saved.toFixed(4)}%)`);
check(near(P.savedPortfolioIrr(deals), saved), "savedPortfolioIrr is the same figure");
check(base.rows.every((r, i) => r.id === deals[i].id && near(r.irr, C.underwrite(deals[i].inputs).returns.irr)), "each asset's IRR in the list is that asset's own underwriting");
check(base.lowestIrr.irr === Math.min(...base.rows.map((r) => r.irr)) && base.lowestDscr.dscr === Math.min(...base.rows.map((r) => r.dscr)), `the lowest IRR and the lowest DSCR are the lowest of the list (${base.lowestIrr.name} ${base.lowestIrr.irr.toFixed(1)}%, ${base.lowestDscr.name} ${base.lowestDscr.dscr.toFixed(2)}x)`);

// ── Choice 2: one move is the same move on every asset ──
const move = { ...Z, vacancyDelta: 3, rateDelta: 100, exitCapDelta: 0.5 };
const all = P.portfolioStress(deals, () => move);
check(all.rows.every((r, i) => near(r.irr, C.underwrite(ST.applyStress(deals[i].inputs, move)).returns.irr)), "a factor moved on the portfolio is that same move on each asset (each IRR is the asset's own under it)");
check(all.irr < base.irr && all.rows.every((r, i) => r.irr < base.rows[i].irr), `+3 pts vacancy, +100 bp and +0.50 exit cap lowers the portfolio IRR and every asset's (${base.irr.toFixed(1)}% to ${all.irr.toFixed(1)}%)`);
const sd = deals.map((d) => P.stressedDeal(d, move));
check(near(P.portfolioIrr(sd), all.irr) && near(P.summarise(sd).irr, all.irr), "the portfolio IRR is worked from the stressed assets' dated cash flows");

// ── Choice 5: an asset's own stress adds to the portfolio's ──
const own = { ...Z, vacancyDelta: 2, constructionDelta: 10 };
const sum = P.addFactors(move, own);
check(sum.vacancyDelta === 5 && sum.rateDelta === 100 && sum.constructionDelta === 10 && P.addFactors({ ...Z, exitCapDelta: 0.1 }, { ...Z, exitCapDelta: 0.2 }).exitCapDelta === 0.3, "the two stresses add, factor by factor, with no rounding tail");
const withOwn = P.portfolioStress(deals, (d) => (d.id === deals[2].id ? sum : move));
check(withOwn.rows.every((r, i) => (i === 2 ? r.irr < all.rows[i].irr : near(r.irr, all.rows[i].irr))) && withOwn.irr < all.irr, `one asset's own stress on top moves that asset and the portfolio, and no other asset (${all.irr.toFixed(2)}% to ${withOwn.irr.toFixed(2)}%)`);
check(P.isZero(Z) && P.isZero(undefined) && !P.isZero(own), "isZero knows a stress from none");
check(P.portfolioFactorsFor({ factors: move, year: null }, "x") === move && P.portfolioFactorsFor({ factors: move, year: 2009, byId: { x: own } }, "x") === own && P.isZero(P.portfolioFactorsFor({ factors: move, year: 2009, byId: {} }, "y")), "an asset carries the portfolio's factors, or its own market's when a year is replayed");

// ── Choice 3: a replay uses each asset's own market ──
for (const y of [2008, 2009, 2020]) {
  const r = P.portfolioReplay(deals, f.market, y);
  const each = deals.map((d) => BT.replay(BT.factorHistories(f.market, d.inputs.submarketId), y).factors);
  check(deals.every((d, i) => SG.FACTORS.every((k) => r.byId[d.id][k] === each[i][k])), `${y}: each asset's factors are the replay of its own market's history`);
  check(r.rows.every((row) => { const vs = each.map((e) => e[row.factor]); return row.min === Math.min(...vs) && row.max === Math.max(...vs) && row.same === (row.min === row.max); }), `${y}: each factor's row is the range across the assets' markets`);
  check(SG.FACTORS.every((k) => Math.abs(r.mean[k] - each.reduce((a, e) => a + e[k], 0) / each.length) <= (k === "rateDelta" ? 0.5 : 0.05) + 1e-9), `${y}: the sliders sit at the average of the assets' moves`);
  const irr = P.portfolioStress(deals, (d) => r.byId[d.id]);
  check(Number.isFinite(irr.irr) && irr.rows.every((row, i) => near(row.irr, C.underwrite(ST.applyStress(deals[i].inputs, each[i])).returns.irr)), `${y}: the portfolio's replay is each asset under its own market's year (${irr.irr.toFixed(1)}%)`);
}
const r09 = P.portfolioReplay(deals, f.market, 2009);
check(r09.rows.some((x) => x.moved && x.same) && r09.rows.some((x) => x.moved && !x.same), "in the sample history some moves are national (the same in every market) and some are each market's own");
check(new Set(deals.map((d) => d.inputs.submarketId)).size > 1, "the sample assets are in more than one market, so the replay is a real test");
const yrs = P.portfolioYears(deals, f.market);
check(yrs.includes(2009) && yrs.every((y, i) => i === 0 || y < yrs[i - 1]), "the years on offer are every year some asset's market has history for, newest first");

// ── Choice 4: the odds assume the markets move together ──
const few = deals.slice(0, 3), opts = { market: f.market, paths: 60, seed: 7 };
const a = P.simulatePortfolio(few, opts), b = P.simulatePortfolio(few, opts);
check(a.length === 60 && a.every((v, i) => v === b[i]) && a.every((v, i) => i === 0 || v >= a[i - 1]), "the simulation gives the same sorted outcomes every time it is run");
const runner = P.portfolioSimulator(few, opts);
let steps = 0; while (!runner.step(7)) steps++;
check(steps > 1 && runner.progress() === 1 && runner.outcomes().every((v, i) => v === a[i]), `worked in steps (${steps + 1}) it gives the same outcomes as in one go`);
// One draw a year for every market: the same simulation with ONE asset, drawn alone, and that asset inside the three.
const vols = few.map((d) => SG.volatility(f.market, d.inputs.submarketId).vol);
const L = SG.cholesky(SG.DEFAULT_CORR), norm = SG.rng(7), byHand = [];
for (let p = 0; p < 60; p++) {
  const e = SG.FACTORS.map(() => norm()), z = SG.FACTORS.map((_, i) => L[i].reduce((s, l, k) => s + l * e[k], 0));
  byHand.push(P.portfolioIrr(few.map((d, n) => P.stressedDeal(d, Object.fromEntries(SG.FACTORS.map((k, i) => [k, z[i] * vols[n][k]]))))));
}
byHand.sort((x, y) => x - y);
check(byHand.every((v, i) => near(v, a[i])), "each simulated year is one draw taken by every asset, sized by that asset's own market's standard deviations");
const spread = (xs) => { const m = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length); };
const edited = P.simulatePortfolio(few, { ...opts, volEdits: { vacancyDelta: 6, exitCapDelta: 2 } });
check(spread(edited) > spread(a), `a standard deviation typed on the page widens the portfolio's outcomes (${spread(a).toFixed(1)} to ${spread(edited).toFixed(1)} points)`);
const stressed = P.portfolioStress(few, () => move).irr, d1 = P.distribution(a, stressed), d0 = P.distribution(a, P.portfolioStress(few).irr);
check(d1.paths === 60 && near(d1.probWorse, a.filter((v) => v <= stressed).length / 60) && d1.probWorse < d0.probWorse, `the odds are the share of simulated years as bad or worse (${(d1.probWorse * 100).toFixed(0)}% under the stress, ${(d0.probWorse * 100).toFixed(0)}% at the plan)`);
check(d1.histogram.reduce((s, h) => s + h.count, 0) === 60 && d1.p5 <= d1.p50 && d1.p50 <= d1.p95, "the bars hold every simulated year once");
check(P.distribution([], 1) === null, "no outcomes, no odds");

// ── Words ──
check(P.factorsText(move) === "vacancy +3.0 pts, rate +100 bp, exit cap +0.50 pts" && P.factorsText(Z) === "" && P.factorsText({ ...Z, rateDelta: -9, opexDelta: 5 }) === "rate −9 bp, opex +5%", `the portfolio's stress in words ("${P.factorsText(move)}")`);

// ── The page ──
const page = read("components/StressTest.jsx");
check(/<option value=\{PORTFOLIO_ID\}>\{manyFunds \? "All portfolios" : "Whole portfolio"\}/.test(page) && page.indexOf("<option value={PORTFOLIO_ID}>") < page.indexOf('<option value="active">'), "choice 1: Whole portfolio is the first line of the page's picker");
check(/hasPortfolio \? PORTFOLIO_ID : "active"/.test(page), "choice 1: the page opens on the whole portfolio when there is one");
check(/addFactors\(portfolioFactorsFor\(pf, deal\.id\), factorsById\[deal\.id\]/.test(page), "choice 5: each asset is stressed by the portfolio's factors plus its own");
check(/data-testid="pf-carried"/.test(page) && /data-testid="pf-assets"/.test(page) && /data-testid="pf-odds"/.test(page), "the page has the strip on an asset, the list of assets and the portfolio's odds");
const how = j(R + "/lib/howItWorks.js");
check(/whole portfolio/i.test(JSON.stringify(how.HOW_IT_WORKS?.stress ?? how.default?.stress ?? how)), "How this works says the stress can be run on the whole portfolio");

// ── Added after an independent review of this release's tests (12/4): checks that do not use the code as its own yardstick ──
// Pinned figures of the sample fund (the mockup the user agreed, docs/mockups/stress_1334_*.png).
check(base.irr.toFixed(1) === "34.0" && all.irr.toFixed(1) === "28.6", `pinned: the plan is 34.0% and +3 pts vacancy, +100 bp, +0.50 exit cap on all nine is 28.6% (${base.irr.toFixed(1)}%, ${all.irr.toFixed(1)}%)`);
// 1.3.3.5: the replay's expense and construction moves now reach assets with a rent roll (they changed nothing
// before, tests/node/bughunt1335/04), so the replay moved from the 11.5% pinned in 1.3.3.4 (costs fell in 2009, which helps a little).
// 1.3.3.5.2 (open list E21): the made-up sample service's history now has a made-up 2008 to 2010 downturn (before, its 2009 was a random
// year: cap rates fell in some sample markets and a replay of 2008 improved the return). In its 2009 every sample market's cap rate rises
// 0.7 points and demand falls behind supply, so the replay moved from the 11.6% pinned in 1.3.3.5. The direction is proved in tests/node/figures13352/E21.cjs.
const REPLAY_2009 = "3.2";
const replay09 = P.portfolioStress(deals, (d) => P.portfolioReplay(deals, f.market, 2009).byId[d.id]).irr.toFixed(1);
check(replay09 === REPLAY_2009, `pinned: a replay of 2009 is ${REPLAY_2009}% (got ${replay09}%)`);
// Every factor does something on its own, in the right direction, and by a sensible amount (points of portfolio IRR).
for (const [k, v, atLeast] of [["vacancyDelta", 3, 1], ["rentEscDelta", 1, 0.5], ["rateDelta", 100, 0.01], ["exitCapDelta", 0.5, 2], ["opexDelta", 5, 0.1], ["constructionDelta", 10, 0.3]]) {
  const one = P.portfolioStress(deals, () => ({ ...Z, [k]: v }));
  check(base.irr - one.irr > atLeast && one.rows.every((r, i) => r.irr <= base.rows[i].irr + 1e-9) && one.rows.some((r, i) => r.irr < base.rows[i].irr - 1e-6), `${k} +${v} alone lowers the portfolio IRR by more than ${atLeast} pts (${(base.irr - one.irr).toFixed(2)})`);
}
check(P.portfolioStress(deals, () => ({ ...Z, rateDelta: -100 })).irr > base.irr + 0.5, "a fall in rates raises the portfolio IRR (the caps hold a rise back, not a fall)");
// Adding is the same as one move of the total, worked without addFactors.
check(near(P.portfolioStress(deals, (d) => (d.id === deals[2].id ? P.addFactors({ ...Z, vacancyDelta: 3 }, { ...Z, vacancyDelta: 2 }) : Z)).rows[2].irr, C.underwrite(ST.applyStress(deals[2].inputs, { ...Z, vacancyDelta: 5 })).returns.irr), "portfolio +3 and own +2 on an asset is that asset at +5");
// An asset whose return cannot be worked is the lowest, not left out.
{
  const wipe = { ...Z, vacancyDelta: 60, exitCapDelta: 6, rateDelta: 600 };
  const w = P.portfolioStress(deals, () => wipe), gone = w.rows.filter((r) => !Number.isFinite(r.irr));
  check(gone.length > 0 && !Number.isFinite(w.lowestIrr.irr) && w.lowestIrr.id === gone[0].id && w.noReturn.length === gone.length && base.noReturn.length === 0, `under a wipe-out stress an asset with no return is named as the lowest (${gone.length} of 9 have none)`);
}
// The odds: no odds for a return that cannot be worked; years that cannot be worked count as worse; edges.
{
  const o = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  check(P.distribution(o, NaN).probWorse === null && P.distribution(o, -5).probWorse === 0 && P.distribution(o, 5).probWorse === 0.5 && P.distribution(o, 99).probWorse === 1, "odds: none for a return that cannot be worked, 0 below every year, a half at the middle, 1 above every year");
  const u = P.distribution(o, 5, 10);
  check(u.paths === 20 && u.unworkable === 10 && u.probWorse === 0.75, "simulated years that cannot be worked count as worse than the stress (5 + 10 of 20)");
  const flat = P.distribution([4, 4, 4], 4), single = P.distribution([4], 3);
  check(flat.probWorse === 1 && flat.histogram.reduce((a, h) => a + h.count, 0) === 3 && single.probWorse === 0 && single.p50 === 4 && P.distribution([], 4) === null, "odds: all-equal years, a single year and no years are handled");
  const s = P.portfolioSimulator(deals.slice(0, 2), { market: f.market, paths: 5 }); s.step(5);
  check(s.outcomes().length + s.unworkable() === 5, "every simulated year is either an outcome or counted as unworkable");
}
// A replay with history for only some assets says which, and the sliders average only the assets that have it.
{
  const noSub = deals.map((d, i) => (i === 0 ? { ...d, inputs: { ...d.inputs, submarketId: undefined } } : d));
  const full = P.portfolioReplay(deals, f.market, 2009), r = P.portfolioReplay(noSub, f.market, 2009);
  const unmoved = SG.FACTORS.filter((k) => full.byId[deals[0].id][k] !== 0 && r.byId[deals[0].id][k] === 0);
  check(full.partial.length === 0, "2009: every sample asset's market has the history, so nothing is flagged");
  check(unmoved.length === 0 || (r.partial.length === 1 && r.partial[0].id === deals[0].id && r.partial[0].labels.length >= unmoved.length && r.missing.length === full.missing.length), `an asset with no market of its own is named with the factors not moved for it (${r.partial[0]?.labels.join(", ") ?? "none: the national series covers it"})`);
  check(unmoved.every((k) => { const vs = deals.slice(1).map((d) => r.byId[d.id][k]); return Math.abs(r.mean[k] - vs.reduce((a, b) => a + b, 0) / vs.length) <= 0.05 + 1e-9; }), "and its zeros do not pull the sliders' average down");
  const none = P.portfolioReplay([], f.market, 2009);
  check(none.rows.every((x) => Number.isFinite(x.min) && Number.isFinite(x.max) && !x.moved) && !Number.isFinite(P.portfolioStress([]).irr) && P.portfolioStress([]).lowestIrr === null, "an empty portfolio gives no moves and no return, without an error");
}
check(P.factorsText({ ...Z, vacancyDelta: -2, rateDelta: -50, opexDelta: 5 }) === "vacancy −2.0 pts, rate −50 bp, opex +5%" && P.factorsText(Z) === "", "the stress in words shows falls with a minus and nothing for no stress");
// The common draw is the cautious reading: the same markets drawn independently spread the portfolio's return less.
{
  const N = 120, L = SG.cholesky(SG.DEFAULT_CORR), vols = deals.map((d) => SG.volatility(f.market, d.inputs.submarketId).vol);
  const together = P.simulatePortfolio(deals, { market: f.market, paths: N, seed: 11 });
  const norms = deals.map((_, i) => SG.rng(100 + i)), apart = [];
  for (let n = 0; n < N; n++) {
    const v = P.portfolioIrr(deals.map((d, i) => { const e = SG.FACTORS.map(() => norms[i]()); const z = SG.FACTORS.map((_, a) => L[a].reduce((t, l, k) => t + l * e[k], 0)); return P.stressedDeal(d, Object.fromEntries(SG.FACTORS.map((k, a) => [k, z[a] * vols[i][k]]))); }));
    if (Number.isFinite(v)) apart.push(v);
  }
  const spread = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
  check(spread(together) > spread(apart) * 1.3, `markets moving together spread the portfolio's return more than markets drawn apart (${spread(together).toFixed(1)} against ${spread(apart).toFixed(1)} pts)`);
}
// The page: the typed standard deviations of one market are not carried to the others, and the rate note is shown.
{
  const src = read("components/StressTest.jsx");
  check(/portfolioSimulator\(savedDeals, \{ market, terms: fundTerms \}\)/.test(src) && /data-testid="pf-rate-note"/.test(src) && /data-testid="replay-partial"/.test(src) && /data-testid="odds-none"/.test(src), "the page simulates with each market's own standard deviations, and has the rate note, the partial-history note and the no-odds line");
  check(/manyFunds \? "All portfolios" : "Whole portfolio"/.test(src), "with every portfolio's assets on the page the picker says All portfolios, not one portfolio");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
