// Fair value counts lender-funded capex as it is drawn from the holdback ("the same months the loan balance grows",
// calculations.js:551-556), but the loan balance used for NAV follows the draws only in hold year 1
// (valuations.js:185). From year 2 it is the balance at the start of the hold year, so every dollar the lender has
// advanced since then raises the value and not the debt: NAV, TVPI, RVPI and the interim IRR are overstated until
// the next anniversary, when NAV drops back.
const { lib, ok, done, fmt, sampleDeals } = require("./_h.cjs");
const C = lib("calculations"), V = lib("valuations"), SP = lib("samplePortfolio");
const d0 = sampleDeals()[0]; // bought 2026-01-30, interest-only loan, $300,000 capital budget funded by the lender
// The same budget as one project built in months 13 to 18 (hold year 2).
const inputs = { ...d0.inputs, capitalProjects: [{ id: "p1", name: "Roof", budget: 300000, startMonth: 13, months: 6 }] };
const deal = SP.snapshotDeal(inputs, d0.id);
const r = C.underwrite(inputs);
const v = V.assetValuation(deal, {}, { todayISO: "2028-06-30" });
console.log("quarter      value        debt in NAV  loan actually advanced   value - debt");
const rows = v.rows.filter((x) => x.quarterEnd >= "2026-12-31" && x.quarterEnd <= "2028-03-31");
for (const x of rows) {
  const advanced = r.debt.loanAmount - C.capexUndrawnAt(r, lib("fundTimeline").monthsHeld(v.acq, x.quarterEnd));
  x._adv = advanced;
  console.log(`${x.quarterEnd}  ${fmt(x.value).padStart(11)}  ${fmt(x.debt).padStart(11)}  ${fmt(advanced).padStart(11)}            ${fmt(x.value - x.debt).padStart(11)}`);
}
const q = rows.find((x) => x.quarterEnd === "2027-09-30");
ok(Math.abs(q.debt - q._adv) < 1, `at 2027-09-30 the debt in NAV is the loan advanced by then, ${fmt(q._adv)} (got ${fmt(q.debt)}: NAV overstated by ${fmt(q._adv - q.debt)})`);
const eq = rows.map((x) => x.value - x.debt);
ok(Math.max(...eq) - Math.min(...eq) < 1, `with no marks and an interest-only loan, value less debt does not move when the lender funds capex (range ${fmt(Math.max(...eq) - Math.min(...eq))})`);
done();
