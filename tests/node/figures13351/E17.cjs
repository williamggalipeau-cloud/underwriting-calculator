// E17. Operator Economics, All portfolios: Revenue Yield "a year" is below every portfolio's own figure.
// lib/gpEconomics.js:464-474 combineRevenueYield divides the combined life yield (all fees / all commitments) by ONE
// life, "the earliest acquisition to the latest sale among them" (lines 468-470): 8.4 years for three portfolios whose
// own lives are 4.0 to 5.4 years. A combined rate cannot be below each of its parts.
// Worked independently here: each portfolio earns fees / life a year on its commitments; the firm's yearly yield is
// the sum of those yearly fees over the sum of the commitments (the commitment-weighted average of the three rates).
const { lib, ok, done, sum, firm, TODAY } = require("./_e.cjs");
const G = lib("gpEconomics");
const F = firm();
const names = [F.MF, F.JV, F.SMA];
const per = names.map((n) => G.fundGpEconomics(n, F.of(n), F.funds[n], { todayISO: TODAY }));
const day = (iso) => Date.parse(iso + "T00:00:00Z") / 86400000;
const parts = per.map((f) => {
  const ry = f.parties.sponsor.revenueYield; // the operator's fees on this portfolio
  const start = f.assets.map((a) => a.acq).sort()[0], end = f.assets.map((a) => a.exit).sort().at(-1);
  const years = (day(end) - day(start)) / 365.25, committed = Number(F.funds[f.fund].targetEquity);
  return { fund: f.fund, fees: ry.fees, committed, years, rate: (ry.fees / committed / years) * 100, shown: ry.perYearPct };
});
for (const x of parts) console.log(`${x.fund}: fees $${(x.fees / 1e6).toFixed(2)}M / commitments $${(x.committed / 1e6).toFixed(0)}M / ${x.years.toFixed(2)} years = ${x.rate.toFixed(2)}% a year (page ${x.shown.toFixed(2)}%)`);
ok(parts.every((x) => Math.abs(x.rate - x.shown) < 0.005), "control: each portfolio's own yearly Revenue Yield is fees / commitments / its life");
const hand = (sum(parts.map((x) => x.fees / x.years)) / sum(parts.map((x) => x.committed))) * 100;
const all = G.firmPartyEconomics(per, "sponsor").totals.revenueYield;
const lo = Math.min(...parts.map((x) => x.rate)), hi = Math.max(...parts.map((x) => x.rate));
console.log(`All portfolios: yearly fees $${(sum(parts.map((x) => x.fees / x.years)) / 1e6).toFixed(2)}M / commitments $${(sum(parts.map((x) => x.committed)) / 1e6).toFixed(0)}M = ${hand.toFixed(2)}% a year; the page shows ${all.perYearPct.toFixed(2)}% a year "over ${all.lifeYears.toFixed(1)} years"`);
ok(Math.abs(all.pct - (sum(parts.map((x) => x.fees)) / sum(parts.map((x) => x.committed))) * 100) < 0.005, `control: the life Revenue Yield is all fees / all commitments, ${all.pct.toFixed(2)}%`);
ok(all.perYearPct >= lo - 0.005 && all.perYearPct <= hi + 0.005, `the combined yearly yield lies between the lowest (${lo.toFixed(2)}%) and highest (${hi.toFixed(2)}%) of its parts (it is ${all.perYearPct.toFixed(2)}%)`);
ok(Math.abs(all.perYearPct - hand) < 0.005, `the combined yearly yield is ${hand.toFixed(2)}% (it is ${all.perYearPct.toFixed(2)}%)`);
done();
