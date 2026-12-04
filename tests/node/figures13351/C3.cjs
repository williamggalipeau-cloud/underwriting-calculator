// C3. Debt -> Rate protection, on an asset whose cap was typed in the asset model (the three test-scenario assets of
// Model Fund I: no cap settings of their own). The fold's title and Cash Flow show the premium the cash flows pay; the
// schedule inside the fold (components/RateCapSchedule.jsx:103-122) is built from capSettingsFor(deal.quick, inputs),
// which falls back to QUICK_DEFAULTS (3.91% SOFR strike, 1-year caps, market priced) and so prices a cap the deal
// does not have. Expected, by hand, for Riverside Commerce Park: loan $10.8M x 62% = $6,696,000; premium 1.00% of the
// loan = $66,960; all-in strike 9.50% less the 2.50% spread = 7.00% on SOFR; 3-year caps.
const { lib, ok, done, fmt } = require("../bughunt1335/_h.cjs");
const C = lib("calculations"), Q = lib("quickUnderwrite"), T = lib("testScenario");
for (const [name, price, ltv] of [["Riverside Commerce Park", 10_800_000, 62], ["Northgate Flex Center", 5_200_000, 65]]) {
  const d = T.generateTestScenario().savedDeals.find((x) => x.inputs.propertyName === name);
  const inp = d.inputs, r = C.underwrite(inp);
  const loan = price * ltv / 100, premium = loan * 0.01;                       // by hand
  ok(Math.abs(r.debt.loanAmount - loan) < 1 && Math.abs(r.debt.capPremium - premium) < 1, `${name}: the cash flows pay ${fmt(premium)} for the cap at closing (got ${fmt(r.debt.capPremium)})`);
  // What the schedule on the Debt page shows (the same calls as RateCapSchedule.jsx:101-122).
  const cap = Q.capSettingsFor(d.quick, inp, r.debt.loanAmount);
  const sched = Q.capSchedule(cap, r.debt.loanAmount);
  const buys = [0, ...sched.replacements.map((x) => x.year)];
  const total = buys.reduce((s, y) => s + (y === 0 ? inp.capPremiumAmount ?? sched.initial : C.capReplacementCostAt(inp, y)), 0);
  const paid = r.debt.capPremium + r.annualCashFlows.reduce((s, y) => s + (y.capReplacement || 0), 0);
  console.log(`${name}: schedule year 1 cost ${fmt(inp.capPremiumAmount ?? sched.initial)}, total ${fmt(total)}; cash flows pay ${fmt(paid)}; schedule strike ${Q.capStrikeByYear(cap)[0]}% SOFR + ${inp.spreadPct}% spread beside all-in ${inp.capStrikeRatePct}%; schedule cap term ${cap.capTermYears} yr, deal ${inp.capTermYears} yr`);
  ok(Math.abs(total - paid) < 1, `${name}: "Total cap cost" in the schedule is what the cash flows pay for caps, ${fmt(paid)} (got ${fmt(total)})`);
  ok(Math.abs(Q.capStrikeByYear(cap)[0] + inp.spreadPct - inp.capStrikeRatePct) < 0.005, `${name}: SOFR strike + spread = the all-in strike: ${inp.capStrikeRatePct} - ${inp.spreadPct} = ${(9.5 - 2.5).toFixed(2)}% (schedule shows ${Q.capStrikeByYear(cap)[0]}%)`);
  ok(cap.capTermYears === inp.capTermYears, `${name}: the schedule's cap term is the deal's, ${inp.capTermYears} years (got ${cap.capTermYears})`);
}
done();
