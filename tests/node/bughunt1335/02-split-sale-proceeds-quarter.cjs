// splitSaleProceeds says it runs "on the fund's events before the quarter of the sale", but it finds the quarter start
// with quarterStartOf(), which expects a quarter END and simply goes back two months from the date it is given.
// For a sale on 2027-01-15 it uses events before 2026-11-01, so calls and distributions of November and December
// are left out, and the split is worked on the wrong capital and pref balances.
const { lib, ok, done, fmt } = require("./_h.cjs");
const D = lib("distributions"), T = lib("fundTimeline"), FP = lib("fundPlan");
const terms = { ...lib("fundTerms").DEFAULT_FUND_TERMS, gpCommitPct: 5, prefPct: 9 };
const events = [
  { date: "2026-01-15", amount: -1_000_000, kind: "call" },
  { date: "2026-12-10", amount: -1_000_000, kind: "call" }, // a call in the quarter before the sale
];
const saleDate = "2027-01-15", proceeds = 1_500_000;
const got = D.splitSaleProceeds(events, terms, saleDate, proceeds);
// Expected: the same waterfall on every event before the sale's quarter (2027-01-01).
const wf = T.computeDatedWaterfall([...events.filter((e) => e.date < "2027-01-01"), { date: saleDate, amount: proceeds, kind: "capital" }], FP.waterfallConfig(terms));
const row = wf.ledger.find((r) => r.date === saleDate && r.kind === "capital");
console.log(`expected LP ${fmt(row.lp)} GP ${fmt(row.gp)} (promote ${fmt(row.carry)}); splitSaleProceeds gives LP ${fmt(got.lp)} GP ${fmt(got.gp)}`);
ok(D.quarterStartOf("2027-03-31") === "2027-01-01", "quarterStartOf of a quarter end is right (2027-03-31 -> 2027-01-01)");
ok(Math.abs(got.lp - row.lp) < 0.01 && Math.abs(got.gp - row.gp) < 0.01, `$1.5M of proceeds against $2.0M of capital called: no promote, LP ${fmt(row.lp)} / GP ${fmt(row.gp)} (got LP ${fmt(got.lp)} / GP ${fmt(got.gp)})`);
done();
