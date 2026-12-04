// 09. Stress test "lowest DSCR": an asset with no purchase date is always read in hold year 1, while the same
// call dates its cash flows from the portfolio's final close. lib/stressPortfolio.js:38 (stressedDeal, 1.3.3.5.1 E18)
// takes the hold year from deal.inputs.acquisitionDate only; portfolioStress() is handed the portfolio's terms
// (line 68) and uses them for the flows ("its final close as the purchase date of an asset with no date", line 58),
// but not for the year. So for such an asset the page still shows the year-1 (lease-up) DSCR and labels it "year 1",
// the very figure E18 was raised about.
// Expected, by hand: final close 1/15/2023, today 11/27/2026 -> three anniversaries have passed -> hold year 4.
const { lib, ok, done, firm, TODAY } = require("./_e.cjs");
const S = lib("stressPortfolio"), T = lib("fundTimeline"), C = lib("calculations");
const F = firm();
// 1.3.3.5.2.1: the asset as bought (without the leases recorded since its real purchase date, lib/leaseHistory.js
// inputsAtPurchase): moved to a 2023 purchase date, a lease recorded for 2026 would fall in hold year 4 of one copy and
// nowhere in the other, and this proof is about the hold year only.
const src0 = F.of(F.MF)[0], src = { ...src0, inputs: lib("leaseHistory").inputsAtPurchase(src0.inputs) };
const terms = { ...F.funds[F.MF], finalClose: "2023-01-15" };
const dated = { ...src, inputs: { ...src.inputs, acquisitionDate: "2023-01-15" } };
const undated = { ...src, inputs: { ...src.inputs, acquisitionDate: "" } };
const cfs = C.underwrite(undated.inputs).annualCashFlows;
const byYear = cfs.map((c) => (c.noi / c.debtService).toFixed(2));
ok(T.acquisitionDate(undated, terms) === "2023-01-15", "control: the fund model dates an asset with no purchase date at the final close (1/15/2023)");
const a = S.portfolioStress([dated], () => S.ZERO_FACTORS, terms, TODAY).rows[0];
const b = S.portfolioStress([undated], () => S.ZERO_FACTORS, terms, TODAY).rows[0];
console.log(`DSCR by hold year: ${byYear.join(", ")}`);
console.log(`purchase date typed (1/15/2023): DSCR ${a.dscr.toFixed(2)}, hold year ${a.dscrYear}`);
console.log(`no purchase date (final close 1/15/2023): DSCR ${b.dscr.toFixed(2)}, hold year ${b.dscrYear}`);
ok(a.dscrYear === 4 && a.dscr.toFixed(2) === byYear[3], "control: with the date typed the DSCR is hold year 4's");
ok(b.dscrYear === 4 && b.dscr.toFixed(2) === byYear[3], `with no date typed the DSCR is also hold year 4's, ${byYear[3]} (got year ${b.dscrYear}, ${b.dscr.toFixed(2)})`);
done();
