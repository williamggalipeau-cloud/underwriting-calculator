// C10. Asset Return -> Annual Cash Flows (components/ReturnsAnalysis.jsx:183-211). The row reads
// Adj. NOI, Debt Svc., Ext. Fee, "Caps / AM Fee", Pre-Tax CF, and the column "Caps / AM Fee" is
// capReplacement + belowLineAMFees (line 205). The pre-tax cash flow (lib/calculations.js:996) also takes off the
// construction management fee and the capital reserve below NOI (and adds lender TI draws and refinance proceeds),
// so the row does not add up: Airport Flex Park year 1, by hand from the screen:
// 831,222 - 261,739 - 27,186 = 542,297, shown 537,557 (short by the 4,740 construction management fee).
// The check is the sum of the parts the row shows against the total it shows.
const { lib, ok, done, fmt, sampleDeals } = require("../bughunt1335/_h.cjs");
const C = lib("calculations"), CS = lib("cashFlowStatement"), T = lib("testScenario");
// The column as the page shows it: lib/cashFlowStatement belowNoiOther once it is there, else line 205 as it is today.
const column = (cf) => (CS.belowNoiOther ? CS.belowNoiOther(cf) : (cf.capReplacement ?? 0) + (cf.belowLineAMFees ?? 0));
// On the sample deals four of the column's six parts are zero in every year (no refinance, no lender TI reserve, no
// reserve or asset management fee below NOI), so a wrong sign on one of them would pass. Two made-up deals switch
// them on: sample deal 1 with a lender TI reserve and a refinance at the end of year 3 (made-up terms), and the same
// deal on a typed NOI with a capital reserve and an asset management fee below NOI.
const s1 = sampleDeals()[0].inputs;
const refinance = { status: "planned", date: "", year: 3, loanAmount: 5200000, floatingRate: false, interestRatePct: 6, spreadPct: 0, termYears: 5, ioYears: 0, amortizationYears: 30, prepayCost: 20000, closingCosts: 50000 };
const madeUp = [
  { inputs: { ...s1, propertyName: "Made-up A (TI reserve + refinance)", tiReserve: { ...s1.tiReserve, enabled: true }, refinance } },
  { inputs: { ...s1, propertyName: "Made-up B (typed NOI, reserve and AM fee below NOI)", noiOverrideEnabled: true, capitalReserveAnnual: 25000, amFeeItems: [{ basis: "fixed", value: 12000 }] } },
];
const TERMS = ["capReplacement", "belowLineAMFees", "constructionMgmtFee", "reserveBelowNOI", "tiDrawApproved", "refinanceProceeds"];
const seen = Object.fromEntries(TERMS.map((t) => [t, 0]));
for (const d of madeUp) for (const cf of C.underwrite(d.inputs).annualCashFlows) for (const t of TERMS) if (Math.abs(cf[t] ?? 0) > 100) seen[t]++;
for (const t of TERMS) ok(seen[t] > 0, `control: ${t} is not zero in ${seen[t]} year(s) of the made-up deals, so its sign is tested`);
{ // the refinance, by hand: new loan 5,200,000 less the old loan's balance, the 20,000 prepayment cost and the 50,000 closing costs
  const cf = C.underwrite(madeUp[0].inputs).annualCashFlows[2];
  ok(cf.loanPayoff > 0 && Math.abs(cf.refinanceProceeds - (5200000 - cf.loanPayoff - 20000 - 50000)) < 1 && cf.refinanceProceeds > 0, `control: Made-up A year 3 refinance pays out 5,200,000 - ${fmt(cf.loanPayoff)} - 20,000 - 50,000 = ${fmt(5200000 - cf.loanPayoff - 70000)} (cash in, got ${fmt(cf.refinanceProceeds)})`);
  ok(column(cf) < 0, `Made-up A year 3: the column is cash in (negative: ${fmt(column(cf))}), the refinance proceeds outweighing the costs`);
  const b = C.underwrite(madeUp[1].inputs).annualCashFlows[1];
  ok(Math.abs(b.reserveBelowNOI - 25000) < 1 && Math.abs(b.belowLineAMFees - 12000) < 1, `control: Made-up B year 2 takes the typed 25,000 reserve and 12,000 fee below NOI (got ${fmt(b.reserveBelowNOI)} and ${fmt(b.belowLineAMFees)})`);
  // year 2 has no refinance and no TI draw, so the column is the four costs added: replacement cap + 12,000 + construction fee + 25,000
  ok(Math.abs(column(b) - (b.capReplacement + 12000 + b.constructionMgmtFee + 25000)) < 1, `Made-up B year 2: the column is ${fmt(b.capReplacement)} + 12,000 + ${fmt(b.constructionMgmtFee)} + 25,000 = ${fmt(b.capReplacement + 37000 + b.constructionMgmtFee)} (got ${fmt(column(b))})`);
}
const deals = [...sampleDeals(), ...T.generateTestScenario().savedDeals, ...madeUp];
let worst = 0;
for (const d of deals) {
  const r = C.underwrite(d.inputs);
  const gaps = r.annualCashFlows.map((cf) => cf.adjustedNOI - cf.debtService - (cf.extensionFee ?? 0) - column(cf) - cf.pretaxCashFlow);
  const g = Math.max(...gaps.map(Math.abs)); worst = Math.max(worst, g);
  const cf = r.annualCashFlows[0];
  console.log(`${d.inputs.propertyName}: year 1 ${fmt(cf.adjustedNOI)} - ${fmt(cf.debtService)} - ${fmt(cf.extensionFee ?? 0)} - ${fmt(column(cf))} = ${fmt(cf.adjustedNOI - cf.debtService - (cf.extensionFee ?? 0) - column(cf))}; Pre-Tax CF ${fmt(cf.pretaxCashFlow)}; gaps by year ${gaps.map((x) => fmt(Math.round(x))).join(", ")} (construction management fee ${fmt(cf.constructionMgmtFee)})`);
  ok(g < 1, `${d.inputs.propertyName}: every year's row adds up to its Pre-Tax CF`);
}
done();
