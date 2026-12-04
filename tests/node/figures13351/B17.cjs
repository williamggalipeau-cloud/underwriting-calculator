// B17. The pipeline report "for" one portfolio counted deals underwritten only in another portfolio in its totals,
// its closings by quarter and its effect on the portfolio (lib/pipelineReport.js). Now: every active deal is still
// LISTED, but `here` (the report's own totals), the closings and the effect count only the deals that are `mine`:
// underwritten in this portfolio, or not underwritten anywhere yet. `here` on a row means underwritten in this portfolio.
// A made-up pipeline of four deals for a made-up portfolio "Fund X", each figure summed by hand below:
//   A  not underwritten: asking $10,000,000, 50%, closing 2/15/2027. Equity is the report's 35% estimate: $3,500,000.
//   B  not underwritten: asking  $6,000,000, 25%, closing 5/10/2027. Equity $2,100,000.
//   C  underwritten ONLY in "Other Fund" (sample asset 1's model), 80%, closing 2/20/2027.        Not Fund X's.
//   D  underwritten in Fund X (sample asset 2's model, Route 9 Small Bay), 40%, closing 2/25/2027.
//      Its equity from the parts: 12,500,000 price + 500,000 closing costs + 45,451 rate cap + 1,000,000 capital
//      budget - 8,125,000 loan = $5,920,451.
// Fund X's own: A + B + D = 3 deals, price 10,000,000 + 6,000,000 + 12,500,000 = $28,500,000,
//   equity 3,500,000 + 2,100,000 + 5,920,451 = $11,520,451,
//   weighted 1,750,000 + 525,000 + 2,368,180.40 = $4,643,180.40.
// Closings: 2027-Q1 holds A and D (not C): 2 deals, $9,420,451; 2027-Q2 holds B: $2,100,000.
const { lib, ok, done, fmt, sampleDeals } = require("../bughunt1335/_h.cjs");
const PR = lib("pipelineReport"), FT = lib("fundTerms"), SP = lib("samplePortfolio");
const T = "2026-11-27";
const s = sampleDeals();
const model = (d, id) => ({ ...d, id, inputs: { ...d.inputs, fundName: "" } });       // a pipeline model belongs to no portfolio yet
// Fund X owns one asset (sample asset 3), so an effect on the portfolio can be worked at all.
const ownedAsset = { ...s[2], id: "own-1", inputs: { ...s[2].inputs, fundName: "Fund X" } };
const deals = [model(s[0], "uw-c"), model(s[1], "uw-d"), ownedAsset].map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) }));
const row = (id, name, extra) => ({ id, name, stage: "screening", city: "Madeup", state: "CA", sf: 50000, ...extra });
const rows = [
  row("A", "Deal A", { askingPrice: 10000000, probabilityPct: 50, expectedClose: "2027-02-15" }),
  row("B", "Deal B", { askingPrice: 6000000, probabilityPct: 25, expectedClose: "2027-05-10" }),
  row("C", "Deal C", { askingPrice: 9000000, probabilityPct: 80, expectedClose: "2027-02-20", dealId: "uw-c", underwritings: [{ fund: "Other Fund", dealId: "uw-c", at: "2026-11-01" }] }),
  row("D", "Deal D", { askingPrice: 12000000, probabilityPct: 40, expectedClose: "2027-02-25", dealId: "uw-d", underwritings: [{ fund: "Fund X", dealId: "uw-d", at: "2026-11-02" }] }),
];
const terms = { ...FT.DEFAULT_FUND_TERMS, name: "Fund X", targetEquity: 50000000 };
const rep = PR.pipelineReport({ deals: rows }, deals, terms, { todayISO: T });
const listed = [...rep.top, ...rep.rest], by = Object.fromEntries(listed.map((r) => [r.id, r]));
const near = (a, b) => Math.abs(a - b) < 1;
ok(listed.length === 4 && rep.firmTotals.count === 4 && rep.totals.count === 3, `every active deal is still listed: 4 (listed ${listed.length}, whole pipeline ${rep.firmTotals.count}); the report's totals count the 3 of this portfolio (${rep.totals.count})`);
ok(near(by.A.equity, 3500000) && near(by.B.equity, 2100000) && near(by.D.price, 12500000) && near(by.D.equity, 5920451), `control: the rows' equity is $3,500,000, $2,100,000 and (D, from its model) $5,920,451 (got ${fmt(by.A.equity)}, ${fmt(by.B.equity)}, ${fmt(by.D.equity)})`);
ok(by.C.equity > 1000000 && by.C.screened === true, `control: deal C has a model and equity of its own (${fmt(by.C.equity)}), so leaving it out is visible`);
// `here` and `mine` on each row.
ok(by.A.here === false && by.B.here === false && by.C.here === false && by.D.here === true, `"here" marks only the deal underwritten in Fund X (A ${by.A.here}, B ${by.B.here}, C ${by.C.here}, D ${by.D.here})`);
ok(by.A.mine === true && by.B.mine === true && by.C.mine === false && by.D.mine === true, `"mine": Fund X's own deal and the two not underwritten anywhere; not the one underwritten only in Other Fund (A ${by.A.mine}, B ${by.B.mine}, C ${by.C.mine}, D ${by.D.mine})`);
// The report's own totals, summed by hand above.
ok(rep.here.count === 3, `Fund X's own deals: 3 (got ${rep.here.count})`);
ok(near(rep.here.price, 28500000), `their price: 10,000,000 + 6,000,000 + 12,500,000 = $28,500,000 (got ${fmt(rep.here.price)})`);
ok(near(rep.here.equity, 11520451), `their equity: 3,500,000 + 2,100,000 + 5,920,451 = $11,520,451 (got ${fmt(rep.here.equity)})`);
ok(near(rep.here.weightedEquity, 4643180.4), `weighted by probability: 1,750,000 + 525,000 + 2,368,180.40 = $4,643,180.40 (got ${fmt(rep.here.weightedEquity)})`);
ok(near(rep.firmTotals.equity - rep.totals.equity, by.C.equity) && rep.firmTotals.equity > rep.totals.equity + 1000000 && near(rep.totals.equity, rep.here.equity), `the whole pipeline's total is higher than the report's by deal C's equity alone (${fmt(rep.firmTotals.equity - rep.totals.equity)} against ${fmt(by.C.equity)})`);
// Closings by quarter.
const q1 = rep.closings.find((q) => q.quarter === "2027-Q1") ?? rep.closings[0], q2 = rep.closings[1];
console.log(`closings: ${rep.closings.map((q) => `${q.quarter} ${q.count} deal(s) ${fmt(q.equity)}`).join("; ")}`);
ok(rep.closings.length === 2 && q1.count === 2 && near(q1.equity, 9420451), `the first quarter's closings are A and D, 3,500,000 + 5,920,451 = $9,420,451, without deal C which closes in the same quarter (got ${q1.count} deals, ${fmt(q1.equity)})`);
ok(q2 && q2.count === 1 && near(q2.equity, 2100000) && near(q2.cumEquity, 11520451), `the second quarter's is B, $2,100,000; cumulative $11,520,451 (got ${fmt(q2?.equity)}, ${fmt(q2?.cumEquity)})`);
// The effect on the portfolio is quoted only from an underwriting in this portfolio.
ok(by.C.impact === null, `no effect on Fund X is quoted for deal C, underwritten in another portfolio (got ${by.C.impact})`);
ok(typeof by.D.impact === "number" && isFinite(by.D.impact), `control: deal D, underwritten in Fund X, has one (${by.D.impact})`);
// The same pipeline read for Other Fund: C is its own, D is not.
const other = PR.pipelineReport({ deals: rows }, deals, { ...terms, name: "Other Fund" }, { todayISO: T });
const ob = Object.fromEntries([...other.top, ...other.rest].map((r) => [r.id, r]));
ok(other.here.count === 3 && ob.C.mine === true && ob.D.mine === false && near(other.here.equity, 3500000 + 2100000 + ob.C.equity), `read for Other Fund, its own are A, B and C (count ${other.here.count}, equity ${fmt(other.here.equity)})`);
done();
