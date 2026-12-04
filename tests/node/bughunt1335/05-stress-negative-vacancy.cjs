// A vacancy factor below zero (the simulation draws them: lib/stressPortfolio.js and lib/stressSigma.js size a normal
// draw by the market's standard deviation) takes the asset-level vacancy below 0% on an asset with no rent roll:
// "vacancy" becomes extra revenue above gross, and the renewal probability passes 100%, which makes the new-lease
// share of TI negative. The rent-roll path clamps at zero (calculations.js:859); this path does not.
const { lib, ok, done, fmt } = require("./_h.cjs");
const C = lib("calculations"), S = lib("stress");
const { DEFAULT_INPUTS } = lib("defaultInputs");
const inputs = { ...DEFAULT_INPUTS, units: [], vacancyPct: 3, renewalProbabilityPct: 95 };
const st = S.applyStress(inputs, { vacancyDelta: -4.5, rentEscDelta: 0, rateDelta: 0, exitCapDelta: 0, opexDelta: 0, constructionDelta: 0 }); // a -3 sigma year at the default 1.5 pts
const r = C.underwrite(st), y1 = r.annualCashFlows[0];
console.log(`stressed vacancy ${st.vacancyPct}%, renewal probability ${st.renewalProbabilityPct}%; year 1 gross ${fmt(y1.grossRevenue)}, vacancy ${fmt(y1.physicalVacancy)}, EGR ${fmt(y1.effectiveGrossRevenue + y1.creditLoss)}`);
ok(st.vacancyPct >= 0, `vacancy is never below 0% (got ${st.vacancyPct}%)`);
ok(st.renewalProbabilityPct <= 100, `renewal probability is never above 100% (got ${st.renewalProbabilityPct}%)`);
ok(y1.physicalVacancy >= 0, `vacancy loss is never negative (got ${fmt(y1.physicalVacancy)})`);
done();
