// 1.2.12 (user, 12/1): odds on the Return Stress Testing tab (lib/stressSigma.js). The chance, in one year, of a move
// this large or larger in the direction that hurts; the user's three bands as the word beside it; for a whole
// stress, the odds of all the moves together and (from the simulation) of a return this bad or worse.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const S = j(R + "/lib/stressSigma.js"), SP = j(R + "/lib/samplePortfolio.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const VOL = S.DEFAULT_VOL;
const zero = Object.fromEntries(S.FACTORS.map((k) => [k, 0]));

// ── The bell curve's own figures ──
check(near(S.tailProb(0), 0.5, 1e-7) && near(S.tailProb(1), 0.1586553, 2e-7) && near(S.tailProb(2), 0.0227501, 2e-7) && near(S.tailProb(3), 0.0013499, 2e-7) && near(S.tailProb(1.645), 0.05, 1e-4), "the chance of a move of 1, 2 and 3 standard deviations or more is the normal curve's (15.9%, 2.3%, 0.13%)");
check(S.tailProb(0.5) > S.tailProb(1) && S.tailProb(1) > S.tailProb(2) && S.tailProb(2) > S.tailProb(4) && S.tailProb(4) > 0, "a larger move is always rarer");

// ── The user's bands ──
const band = (s) => S.bandOfSigma(s).label;
check(band(0.2) === "Plausible" && band(1) === "Plausible" && band(1.01) === "Unlikely" && band(1.5) === "Unlikely" && band(2) === "Unlikely" && band(2.01) === "Highly unlikely" && band(5) === "Highly unlikely",
  "within 1 standard deviation is Plausible, over 1 and up to 2 Unlikely, over 2 Highly unlikely");
const pb = (p) => S.bandOfProb(p).label;
check(pb(0.4) === "Plausible" && pb(S.tailProb(1)) === "Plausible" && pb(0.15) === "Unlikely" && pb(S.tailProb(2)) === "Unlikely" && pb(0.02) === "Highly unlikely" && pb(0) === "Highly unlikely",
  "for a whole stress the same bands as odds: as often as a 1 standard deviation move, down to a 2 standard deviation move, and rarer");
check([0.3, 1, 1.4, 2, 2.6].every((s) => S.bandOfProb(S.tailProb(s)).id === S.bandOfSigma(s).id), "the two ways of banding agree for a single move");

// ── The words for the odds ──
check(S.oddsText(S.tailProb(1)) === "about 1 year in 6" && S.oddsText(S.tailProb(2)) === "about 1 year in 44" && S.oddsText(0.11) === "about 1 year in 9" && S.oddsText(0.00285) === "about 1 year in 350" && S.oddsText(0.00081) === "about 1 year in 1,200",
  "odds read as whole years, and two figures past a hundred");
check(S.oddsText(0.5) === "about 1 year in 2, or more often" && S.oddsText(0.8) === "about 1 year in 2, or more often" && S.oddsText(0, { draws: 2000 }) === "rarer than 1 year in 2,000" && S.oddsText(null) === "" && S.oddsText(NaN) === "",
  "the ends are said plainly: as likely as not, and rarer than the simulation can count");

// ── Each factor ──
const ex = { vacancyDelta: 3, rentEscDelta: 2, rateDelta: 150, exitCapDelta: 0.5, opexDelta: 0, constructionDelta: -2 };
const fo = S.factorOdds(ex, VOL);
check(fo.vacancyDelta.sigma === 2 && fo.vacancyDelta.band.label === "Unlikely" && S.oddsText(fo.vacancyDelta.prob) === "about 1 year in 44" && fo.rentEscDelta.band.label === "Plausible" && S.oddsText(fo.rentEscDelta.prob) === "about 1 year in 6"
  && fo.rateDelta.sigma === 1.25 && fo.rateDelta.band.label === "Unlikely" && S.oddsText(fo.rateDelta.prob) === "about 1 year in 9" && fo.exitCapDelta.band.label === "Plausible",
  "the mockup's example: vacancy +3.0 points is 2.0 standard deviations, about 1 year in 44, Unlikely; rent growth cut 2.0 points about 1 year in 6, Plausible; rates +150 bp about 1 year in 9");
check(fo.opexDelta === null && fo.constructionDelta.favourable === true && !("prob" in fo.constructionDelta) && S.FACTORS.every((k) => S.factorOdds(zero, VOL)[k] === null), "a factor not moved has no odds, and a move that helps is marked as such with no odds");
check(S.FACTORS.every((k) => { const f = S.factorOdds({ ...zero, [k]: VOL[k] * 1.7 }, VOL)[k]; return near(f.sigma, 1.7, 1e-9) && near(f.prob, S.tailProb(1.7), 1e-12) && near(f.sigma, S.sigmas({ ...zero, [k]: VOL[k] * 1.7 }, VOL)[k], 1e-12); }),
  "every factor's odds are read off the same standard deviations the screen already shows");
const edited = S.factorOdds({ ...zero, rateDelta: 150 }, { ...VOL, rateDelta: 75 });
check(edited.rateDelta.sigma === 2 && edited.rateDelta.band.label === "Unlikely" && S.oddsText(edited.rateDelta.prob) === "about 1 year in 44", "a standard deviation the person edits changes the odds");

// ── The moves together ──
check(S.jointOdds(zero, VOL) === null && S.jointOdds({ ...zero, constructionDelta: -2 }, VOL) === null, "nothing moved, or only moves that help: no odds for the moves together");
const one = S.jointOdds({ ...zero, vacancyDelta: 3 }, VOL);
check(one.moved === 1 && one.prob === S.tailProb(2) && one.draws === null && one.band.label === "Unlikely", "one move: its own odds, exactly");
const I = S.FACTORS.map((_, i) => S.FACTORS.map((__, k) => (i === k ? 1 : 0)));
const indep = S.jointOdds({ ...zero, vacancyDelta: 1.5, rentEscDelta: 2 }, VOL, I);
check(near(indep.prob, S.tailProb(1) ** 2, 0.002) && indep.moved === 2, `two moves that have nothing to do with each other: the two odds multiplied (${indep.prob.toFixed(4)} against ${(S.tailProb(1) ** 2).toFixed(4)})`);
const corr = S.jointOdds({ ...zero, vacancyDelta: 1.5, rentEscDelta: 2 }, VOL);
check(corr.prob > indep.prob * 1.5 && corr.prob < S.tailProb(1), "the same two moves with their correlation: more likely together than if unrelated, and less likely than either alone");
const all = S.jointOdds(ex, VOL);
check(all.moved === 4 && near(all.prob, 0.0028, 0.0006) && all.band.label === "Highly unlikely" && S.oddsText(all.prob, { draws: all.draws }).startsWith("about 1 year in 3") && all.prob > fo.vacancyDelta.prob * fo.rentEscDelta.prob * fo.rateDelta.prob * fo.exitCapDelta.prob,
  `the example's four moves together: about 1 year in 350, Highly unlikely; the move that helps is left out (${all.prob})`);
check(JSON.stringify(S.jointOdds(ex, VOL)) === JSON.stringify(all), "the same stress always gives the same figure");
check(S.jointOdds({ ...ex, vacancyDelta: 4.5 }, VOL).prob < all.prob && S.jointOdds({ ...ex, opexDelta: 5 }, VOL).prob < all.prob, "a larger move, or one more move, makes the stress rarer");

// ── The return, from the simulation the tab already had ──
const f = buildSampleFund({ todayISO: "2026-12-01" });
const inputs = f.deals[0].inputs;
const sim = S.simulate(inputs, ex, { vol: VOL, paths: 2000, seed: 7 });
check(sim.paths > 1900 && sim.probWorse > 0 && sim.probWorse < 0.5 && sim.stressed < sim.base && near(sim.oneIn, 1 / sim.probWorse, 1e-9) && S.oddsText(sim.probWorse, { draws: sim.paths }) === `about 1 year in ${Math.round(1 / sim.probWorse)}`,
  `on a sample asset the example's return or worse turns up in a countable share of simulated years (${S.oddsText(sim.probWorse)}; IRR ${sim.stressed.toFixed(1)}% against ${sim.base.toFixed(1)}%)`);
check(sim.probWorse > all.prob, "a return this bad comes about by many mixes of moves, so it is more likely than this exact stress");
const mild = S.simulate(inputs, { ...zero, rentEscDelta: 0.5 }, { vol: VOL, paths: 2000, seed: 7 });
check(mild.probWorse > sim.probWorse && S.bandOfProb(mild.probWorse).label === "Plausible", "a mild stress is Plausible, and likelier than a severe one");

// ── A history that barely moves is not measured from (found 12/1 on the sample submarkets) ──
{
  const bare = { ...f.market, services: undefined }; // 1.2.14: the sample data service set aside; this is about the firm's own history
  const flatV = f.deals.map((d) => S.volatility(bare, d.inputs.submarketId));
  check(f.deals.length === 9 && flatV.every((v) => S.FACTORS.every((k) => v.vol[k] >= S.DEFAULT_VOL[k] * S.MIN_MEASURED_SHARE)),
    "no sample asset has a standard deviation near zero: each is measured, or the default");
  // 1.2.13: rent growth has a national public series below the firm's own history, so only vacancy is certain to fall to the default.
  check(flatV.every((v) => v.vol.vacancyDelta === S.DEFAULT_VOL.vacancyDelta && v.source.vacancyDelta === S.TOO_FLAT && (v.source.rentEscDelta === S.TOO_FLAT ? v.vol.rentEscDelta === S.DEFAULT_VOL.rentEscDelta : /Bureau of Labor Statistics/.test(v.source.rentEscDelta))),
    "the sample submarkets' vacancy and rent history is too flat: it is set aside, and the source says why");
  const v0 = flatV[0], o = S.factorOdds({ ...zero, vacancyDelta: 3 }, v0.vol);
  check(near(o.vacancyDelta.sigma, 2, 1e-9) && o.vacancyDelta.band.label === "Unlikely",
    "on the first sample asset +3 points of vacancy is 2.0 standard deviations, as in the mockup");
  const sm = { id: "sm-x", name: "X", metro: "X", propertyType: "Industrial" };
  const mk = (vac) => ({ submarkets: [sm], stats: vac.map((x, i) => ({ id: `q${i}`, submarketId: sm.id, quarter: `${2023 + Math.floor(i / 4)}-Q${(i % 4) + 1}`, vacancyPct: x })), mapping: null });
  const moving = S.volatility(mk([5, 5.4, 6.1, 5.2, 4.1, 6.9, 7.5, 5.0, 4.4, 6.2]), sm.id), still = S.volatility(mk([5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9]), sm.id);
  check(moving.source.vacancyDelta === "Your submarket, 2.5 years (25%) + default (75%)" && moving.vol.vacancyDelta !== 1.5 && moving.vol.vacancyDelta > 0.15 && still.vol.vacancyDelta === 1.5 && still.source.vacancyDelta === S.TOO_FLAT,
    "a history that moves is still measured from; one that climbs in a straight line is not");
}

// ── The vacancy stress reaches an asset with a rent roll (user, 12/1: "yes, fix in 1.2.12") ──
{
  const { applyStress } = j(R + "/lib/stress.js"), C = j(R + "/lib/calculations.js");
  const irr = (inp, x) => C.underwrite(applyStress(inp, { ...zero, ...x })).returns.irr;
  const three = f.deals.slice(0, 3).map((d) => d.inputs);
  check(three.every((i) => i.units.length > 0 && i.units.every((u) => u.renewalProbabilityPct != null && u.downtimeBetweenLeases != null)), "the sample assets have a rent roll whose units carry their own renewal and downtime settings (the case the slider missed)");
  check(three.every((i) => irr(i, { vacancyDelta: 3 }) < irr(i, {}) - 0.5 && irr(i, { vacancyDelta: 10 }) < irr(i, { vacancyDelta: 3 }) - 1), `on each of them more vacancy now lowers the return, and more of it lowers it further (${irr(three[0], {}).toFixed(2)}%, ${irr(three[0], { vacancyDelta: 3 }).toFixed(2)}% at +3, ${irr(three[0], { vacancyDelta: 10 }).toFixed(2)}% at +10)`);
  const i0 = three[0], base = C.underwrite(i0), st = C.underwrite(applyStress(i0, { ...zero, vacancyDelta: 3 }));
  check(base.annualCashFlows.every((y, n) => { const z = st.annualCashFlows[n]; return near(z.grossRevenue, y.grossRevenue, 0.01) && near(z.physicalVacancy - y.physicalVacancy, y.grossRevenue * 0.03, 0.01); }),
    "the points are extra vacancy on gross revenue each year: +3 points takes exactly 3% of each year's gross revenue, on top of the vacancy the leases produce");
  const s3 = applyStress(i0, { ...zero, vacancyDelta: 3 });
  check(s3.stressVacancyPct === 3 && s3.vacancyPct === i0.vacancyPct && s3.renewalProbabilityPct === i0.renewalProbabilityPct && s3.downtimeBetweenLeases === i0.downtimeBetweenLeases && s3.units === i0.units, "nothing else about the asset or its rent roll is changed by the vacancy stress");
  check(JSON.stringify(C.underwrite(applyStress(i0, zero)).annualCashFlows) === JSON.stringify(base.annualCashFlows) && applyStress(i0, zero).stressVacancyPct === 0 && JSON.stringify(C.underwrite({ ...i0, stressVacancyPct: undefined }).returns) === JSON.stringify(base.returns), "with no stress nothing moves: the model's results are identical");
  const huge = C.underwrite(applyStress(i0, { ...zero, vacancyDelta: 500 })), neg = C.underwrite({ ...i0, stressVacancyPct: -500 });
  check(huge.annualCashFlows.every((y) => y.physicalVacancy <= y.grossRevenue + 0.01) && neg.annualCashFlows.every((y) => y.physicalVacancy >= 0), "vacancy can take no more than all of the revenue, and no less than none");
  // An asset without units is stressed as before.
  const flat = { ...i0, units: [] }, sf = applyStress(flat, { ...zero, vacancyDelta: 4 });
  check(!("stressVacancyPct" in sf) && sf.vacancyPct === (flat.vacancyPct ?? 0) + 4 && sf.renewalProbabilityPct === Math.max(0, (flat.renewalProbabilityPct ?? 60) - 8) && near(sf.downtimeBetweenLeases, (flat.downtimeBetweenLeases ?? 2) + 0.6, 1e-9) && irr(flat, { vacancyDelta: 4 }) < irr(flat, {}), "an asset without a rent roll is stressed as before: vacancy rate up, renewals down, downtime up");
  // The Risk Report's vacancy stress uses the same function.
  check(/applyStress\(a\.inp, \{ \.\.\.NO_SHOCK, \.\.\.f \}\)/.test(read("lib/riskReport.js")) && /\["vacancy", "Vacancy \+10 pts", \{ vacancyDelta: 10 \}\]/.test(read("lib/riskReport.js")), "the Risk Report's \"Vacancy +10 pts\" stress runs through the same rule, so it now shows an effect on rent-roll assets");
  // The simulation's vacancy draws now count too.
  const onlyVac = S.simulate(i0, { ...zero, vacancyDelta: 3 }, { vol: VOL, paths: 2000, seed: 7 });
  check(onlyVac.stressed < onlyVac.base - 0.5 && onlyVac.probWorse < 0.5, `so a vacancy-only stress has odds of its own (${S.oddsText(onlyVac.probWorse)})`);
}

// ── How this works, for the section (user, 12/1) ──
{
  const HW = j(R + "/lib/howItWorks.js"), h = HW.HOW_IT_WORKS.stressodds, manual = read("docs/USER_MANUAL.md");
  check(h && h.manual === "7.47" && h.points.length === 8 && manual.includes(h.short) && h.points.every((p) => manual.includes(p)) && /<HowThisWorks tab="stressodds"/.test(read("components/StressTest.jsx")), "the \"How unusual is this stress?\" section has its own How this works note, carried word for word in the manual");
  check(/1 year in 6/.test(h.points[1]) && /1 year in 44/.test(h.points[1]) && /2,000 years/.test(h.points[2]) && /100,000 simulated years/.test(h.points[3]) && /bell curve/.test(h.points[7]) && /For the whole portfolio: 1,000 years/.test(h.points.join(" ")) && HW.HOW_IT_WORKS.stress.points.some((p) => /points of gross rent each year/.test(p)), "it gives the bands, how each of the two answers is worked out, where a standard deviation comes from and the caution; the tab's own note states the new vacancy rule");
}

// ── Wiring ──
const ui = read("components/StressTest.jsx");
check(/\{\.\.\.rowOdds\("vacancyDelta"\)\}/.test(ui) && (ui.match(/\{\.\.\.rowOdds\("\w+"\)\}/g) ?? []).length === 6 && /: \{ sigma: sig\[k\], odds: odds\[k\], hist: hOdds\[k\] \}/.test(ui) && /data-testid="factor-odds"/.test(ui), "each of the six factors shows its odds");
check(/data-testid="odds-return"/.test(ui) && /data-testid="odds-joint"/.test(ui) && /bandOfProb\(simNow\.probWorse\)/.test(ui) && /A return this bad or worse, by any mix of moves/.test(ui) && /moves all together, each this large or larger/.test(ui), "the whole stress has two answers: the return (the headline), and the moves together");
check(/useEffect\(\(\) => \{\s*if \(isPortfolio \|\| isBaseCase \|\| sim\?\.key === simKey\) return undefined;/.test(ui) && /sim\?\.key === simKey \? sim : null/.test(ui) && /setSim\(\{ key: simKey, \.\.\.simulate\(/.test(ui), "the simulation runs by itself after a change, and its result is shown only for the stress it was run for");
check(/does not mean &quot;cannot happen&quot;/.test(ui) && /direction that hurts/.test(ui) && /= \{sigma\.toFixed\(1\)\}σ/.test(ui) && /All shocks together: \$\{combined\.toFixed\(1\)\}σ from the base case/.test(ui), "the caution is on the screen, and what the tab showed before is still there");
check(/data-testid="stress-reset"[^>]*>Reset<\/button>/.test(ui.replace(/\s+/g, " ")) && /onClick=\{resetCurrentFactors\} disabled=\{slidersAtZero\} data-testid="stress-reset"/.test(ui) && (ui.match(/onClick=\{resetCurrentFactors\}/g) ?? []).length === 1, "one Reset button, at the top of the factors, resting when nothing is moved (user, 12/1)");
const ver = j(R + "/lib/version.js");
{ const [maj, min, pat] = ver.APP_VERSION.split(".").map(Number); check(maj === 1 && (min > 2 || (min === 2 && pat >= 12)) && JSON.parse(read("package.json")).version === ver.APP_VERSION, `the version is 1.2.12 or a later patch (${ver.APP_VERSION})`); }
void SP;

console.log(`stress1212: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
