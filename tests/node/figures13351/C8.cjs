// C8. Debt -> Rate protection on an asset with an executed cap (Airport Flex Park: a confirmation for a 1-year cap,
// strike 3.91% on SOFR, 1/30/2026 to 1/30/2027, premium $26,180). Typing 3 in "Initial strike" and 2 in "Cap term"
// (app/page.jsx:537-548 setCap: capEngineFields(capSettingsFor(quick, inputs), loan), then applyExecutedCap) leaves
// the table reading "Year 1 · Initial cap · 3.00% · 5.91% · $26,180 · EXECUTED" and "Year 2 · Held · 3.00% · 5.00%"
// at no cost. So (a) the SOFR strike beside an executed cap is the typed one, and strike + spread is not the all-in
// strike; (b) the cash flows cap year 2 at the typed strike although the only cap paid for ended on 1/30/2027.
// Expected, from the confirmation alone: year 1 strike 3.91% (+ 2.00% spread = 5.91%); the cap ends 12 months after
// the purchase, so any cap in force in year 2 is a new purchase with a cost in the cash flows.
const { lib, ok, done, fmt, sampleDeals } = require("../bughunt1335/_h.cjs");
const C = lib("calculations"), Q = lib("quickUnderwrite"), D = lib("dealDocApply");
const base = sampleDeals().find((d) => d.inputs.propertyName === "Airport Flex Park").inputs;
const executed = { holdYear: 1, provider: "Atlas Derivatives Bank", rating: "A+", strikePct: 3.91, effective: "2026-01-30", termination: "2027-01-30", notional: 4680000, premium: 26180 };
const inp0 = D.applyExecutedCap(base, executed);
const loan = C.underwrite(inp0).debt.loanAmount;
// The two edits, exactly as setCap makes them on a deal with no cap settings of its own.
const quick = { ...Q.QUICK_DEFAULTS, capStrikePct: 3, capTermYears: 2 };
const inp = (inp0.executedCaps ?? []).reduce(D.applyExecutedCap, { ...inp0, ...Q.capEngineFields(Q.capSettingsFor(quick, inp0, loan), loan) });
const cap = Q.capSettingsFor(quick, inp, loan);
const sofr = Q.capStrikeByYear(cap), allIn = inp.capStrikeRatesByYear, r = C.underwrite(inp);
const cost1 = r.annualCashFlows[0].capReplacement;                          // the cap bought at the end of year 1, for year 2
const uncapped2 = (inp.sofrForwardCurve?.[1] ?? NaN) + inp.spreadPct;
console.log(`spread ${inp.spreadPct}%; table year 1: SOFR strike ${sofr[0]}%, all-in ${allIn[0]}%, cost ${fmt(inp.capPremiumAmount)}; year 2: SOFR strike ${sofr[1]}%, all-in ${allIn[1]}%, bought at the end of year 1 for ${fmt(cost1)}; year 2 rate in the cash flows ${r.annualCashFlows[1].interestRate}% (uncapped ${uncapped2.toFixed(2)}%)`);
ok(Math.abs(sofr[0] - 3.91) < 0.005, `year 1's SOFR strike is the executed cap's, 3.91% (got ${sofr[0]}%)`);
ok(Math.abs(sofr[0] + inp.spreadPct - allIn[0]) < 0.005, `year 1: SOFR strike + spread = all-in strike, 3.91 + 2.00 = 5.91% (got ${sofr[0]} + ${inp.spreadPct} beside ${allIn[0]})`);
const cappedInYear2 = allIn[1] > 0 && allIn[1] < uncapped2 - 0.005;
ok(cappedInYear2, `control: the typed 2-year cap does lower year 2's rate (${allIn[1]}% against ${uncapped2.toFixed(2)}% uncapped), so the next check is not passed by there being no cap at all`);
ok(!cappedInYear2 || cost1 > 0, `the executed cap ends 1/30/2027, so a cap that lowers year 2's rate (${allIn[1]}% against ${uncapped2.toFixed(2)}% uncapped) was bought and paid for (cost in the cash flows: ${fmt(cost1)})`);
done();
