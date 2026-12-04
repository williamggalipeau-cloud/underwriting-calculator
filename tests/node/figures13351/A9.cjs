// A9. Model Fund I, 2026 Q3. The Performance Report says "loans ... 59.7% of value" (and Valuation says the same);
// the limits table of the same report and the Risk Report say "Aggregate leverage, % of gross asset value ... 63.1%
// · property loans / value", "near its limit" of 65%.
// lib/fundLimits.js:63 takes each asset's loan as debt.loanAmount, the whole loan with the lender's holdback not yet
// drawn in it; value (line 49) counts capital work only as it is drawn. Every other page divides the balance owed on
// the date by that value (lib/valuations.js:188, lib/riskReport.js:181, lib/fundDebt.js:79, since 1.1.31 / 1.1.32).
// Expected, two ways: (1) by hand, each loan as funded at closing plus the holdback drawn in the whole months held,
// over price plus the capital spent by then; (2) the valuation's own loans / gross asset value for the quarter.
// (The other half of A9, a 30% and a 35% limit on one state, is two limits from two sources, each labelled:
// "Internal" (Risk limits) and "document" (LPA / PPM). Not a fault.)
const { lib, ok, done, fmt, sum, sampleTerms } = require("../bughunt1335/_h.cjs");
const SF = lib("sampleFund"), SP = lib("samplePortfolio"), FL = lib("fundLimits"), V = lib("valuations");
const todayISO = "2026-11-27", qEnd = "2026-09-30";
const sf = SF.buildSampleFund({ todayISO });
const deals = sf.deals.map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) }));
const terms = { ...sampleTerms(), ...sf.termsPatch, name: SP.SAMPLE_FUND_NAME };
const owned = deals.filter((d) => d.inputs.acquisitionDate <= qEnd);
// (1) by hand
const C = lib("calculations");
let loans = 0, full = 0, value = 0;
for (const d of owned) {
  const r = C.underwrite(d.inputs), D = r.debt;
  const m = Math.floor((Date.parse(qEnd) - Date.parse(d.inputs.acquisitionDate)) / 86400000 / 30.4375);   // all bought in 2026: inside year 1
  const drawn = sum((D.capexDrawByMonth ?? []).slice(0, Math.min(12, m)));
  loans += D.initialFunding + drawn; full += D.loanAmount;
  value += d.inputs.purchasePrice + (d.inputs.capexBudget || 0) - (D.capexFromLoan - drawn);
}
const hand = (loans / value) * 100;
// (2) the valuation's quarter
const val = V.fundValuation(deals, sf.valuations ?? {}, terms, { todayISO });
const q = val.quarters.find((x) => x.quarterEnd === qEnd);
const values = Object.fromEntries(val.assets.map((a) => [a.id, a.byQuarter.get(qEnd)?.value]).filter(([, v]) => v != null));
// The limit's figure, as the report makes it (lib/quarterlyReport.js:126).
const li = FL.limitInputs(deals.filter((d) => values[d.id] != null), { values, todayISO: qEnd });
const lim = FL.actualFor("fund_ltv_pct", li, terms.targetEquity);
console.log(`${owned.length} assets owned on ${qEnd}: loans owed ${fmt(loans)} (whole loans ${fmt(full)}, holdback not yet drawn ${fmt(full - loans)}); value at cost ${fmt(value)}; by hand ${hand.toFixed(1)}%`);
console.log(`valuation for the quarter: loans ${fmt(q.debt)} / gross asset value ${fmt(q.gav)} = ${((q.debt / q.gav) * 100).toFixed(1)}%;  limit "Aggregate leverage": ${lim.value.toFixed(1)}% (${lim.what})`);
ok(Math.abs((q.debt / q.gav) * 100 - (sum(li.assets.map((a) => a.value)) > 0 ? (loans / sum(li.assets.map((a) => a.value))) * 100 : NaN)) < 0.05, `the valuation's loans / value agrees with the loans owed by hand over the same values`);
ok(Math.abs(lim.value - (q.debt / q.gav) * 100) < 0.05, `"Aggregate leverage" is the loans owed over value, ${((q.debt / q.gav) * 100).toFixed(1)}%, as the report's own line says (got ${lim.value.toFixed(1)}%)`);
done();
