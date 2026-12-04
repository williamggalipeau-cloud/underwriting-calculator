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
const deals = [...sampleDeals(), ...T.generateTestScenario().savedDeals];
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
