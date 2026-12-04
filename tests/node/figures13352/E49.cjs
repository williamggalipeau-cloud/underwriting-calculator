// E49. The "By year" tables of Plan vs. actual (fund NOI) and Total Economics (fees) put each asset's whole first hold
// year in the calendar year it was bought and nothing in the year it is sold: Model Fund I showed fund NOI of $8.01M
// in 2026 (the sum of every asset's first twelve months, though the assets were bought through the year) and no 2030;
// Total Economics showed property management of $0.46M in 2026 against $0.16M earned to date.
// By hand here: each hold year runs from the purchase day to its anniversary, and its amount is shared between the
// calendar years it crosses by days. Second method for the fees: what is earned "to date" on 12/31 of a year (the
// page's own to-date figure, worked on the time passed) must equal the by-year table up to that year.
const { lib, ok, done, firm, sum, TODAY } = require("../figures13351/_e.cjs");
const FP = lib("fundPlan"), GE = lib("gpEconomics"), FT = lib("fundTimeline"), { underwrite } = lib("calculations");
const F = firm(), deals = F.of(F.MF), terms = F.funds[F.MF];
const M = (x) => `$${(x / 1e6).toFixed(3)}M`, near = (a, b, t = 1) => Math.abs(a - b) <= t;
const day = (iso) => Date.parse(iso + "T00:00:00Z") / 864e5;
// Hand split of one hold year's amount over calendar years, by days.
function split(acq, i, amount, into) {
  const s = FT.addYears(acq, i), e = FT.addYears(acq, i + 1), total = day(e) - day(s);
  for (let y = Number(s.slice(0, 4)); y <= Number(e.slice(0, 4)); y++) {
    const a = Math.max(day(s), day(`${y}-01-01`)), b = Math.min(day(e), day(`${y + 1}-01-01`));
    if (b > a) into[y] = (into[y] ?? 0) + amount * (b - a) / total;
  }
}
const hand = {}, pmHand = {}, cmHand = {}, started = {};
let firstYearNoi = 0, allNoi = 0;
for (const d of deals) {
  const acq = FT.acquisitionDate(d, terms), n = d.irrFlows.length - 1, r = underwrite({ ...d.inputs, holdPeriodYears: n });
  r.annualCashFlows.slice(0, n).forEach((cf, i) => {
    split(acq, i, cf.noi, hand); split(acq, i, Math.max(0, cf.managementFee ?? 0), pmHand); split(acq, i, Math.max(0, cf.constructionMgmtFee ?? 0), cmHand);
    const y0 = FT.addYears(acq, i).slice(0, 4); started[y0] = (started[y0] ?? 0) + cf.noi;
    allNoi += cf.noi; if (i === 0) firstYearNoi += cf.noi;
  });
}
const years = Object.keys(hand).sort();
console.log(`Model Fund I, ${deals.length} assets; calendar years ${years[0]} to ${years.at(-1)}; first hold years add to ${M(firstYearNoi)}`);
// 1. Plan vs. actual: fund NOI by calendar year.
const cur = FP.fundProjection(deals, terms, { todayISO: TODAY });
const noiOf = (y) => cur.years.find((r) => String(r.year) === String(y))?.noi ?? 0;
for (const y of years) ok(near(noiOf(y), hand[y]), `Plan vs. actual, fund NOI ${y}: ${M(hand[y])} by days (the hold years starting in ${y} add to ${M(started[y] ?? 0)}); the table shows ${M(noiOf(y))}`);
ok(near(sum(cur.years.map((r) => r.noi)), allNoi, 2), `the years add to the whole hold's NOI, ${M(allNoi)} (table ${M(sum(cur.years.map((r) => r.noi)))})`);
ok(noiOf(years.at(-1)) > 0, `the last calendar year (${years.at(-1)}) has NOI: assets are still held in it`);
// A plan frozen from this projection carries the same years; a plan frozen before (NOI by the year each hold year
// starts) is shown on calendar years when its assets are the ones the model has, and is said to be on the old basis if not.
const frozen = FP.freezePlan(cur, { label: "Original plan" });
const oldPlan = { ...frozen, noiBasis: undefined, assets: frozen.assets.map(({ noi, ...a }) => a), years: frozen.years.map((r) => ({ ...r, noi: started[r.year] ?? 0 })) };
const conv = (FP.planNoiYears ?? (() => ({ years: oldPlan.years })))(oldPlan, cur);
ok(years.every((y) => near(conv.years.find((r) => String(r.year) === y)?.noi ?? 0, hand[y])) && !conv.startYearBasis, `a plan frozen before this fix (2026: ${M(started["2026"] ?? 0)}) reads on calendar years (2026: ${M(conv.years.find((r) => String(r.year) === "2026")?.noi ?? 0)}; by hand ${M(hand["2026"])})`);
const moved = { ...oldPlan, years: oldPlan.years.map((r) => ({ ...r, noi: r.noi * 1.1 })) };
const kept = (FP.planNoiYears ?? (() => ({})))(moved, cur);
ok(kept.startYearBasis === true && near(kept.years?.[0]?.noi ?? 0, moved.years[0].noi), "a plan frozen before this fix whose assets have changed since keeps its own figures and is marked as on the old basis");
// 2. Total Economics / GP Economics: property and construction management fees by calendar year.
const ge = GE.fundGpEconomics(F.MF, deals, terms, { todayISO: TODAY });
const row = (y) => ge.years.find((r) => String(r.year) === String(y)) ?? {};
for (const y of years) ok(near(row(y).pm ?? 0, pmHand[y] ?? 0) && near(row(y).cm ?? 0, cmHand[y] ?? 0), `fees ${y}: property management ${M(pmHand[y] ?? 0)}, construction management ${M(cmHand[y] ?? 0)} by days; the table shows ${M(row(y).pm ?? 0)} and ${M(row(y).cm ?? 0)}`);
// Second method: earned to date at each year end = the by-year table up to that year.
for (const y of years.slice(0, 3)) {
  const at = GE.fundGpEconomics(F.MF, deals, terms, { todayISO: `${Number(y) + 1}-01-01` });
  const td = sum(at.assets.map((a) => a.td?.pm ?? 0)), upTo = sum(at.years.filter((r) => String(r.year) <= y).map((r) => r.pm ?? 0));
  ok(near(td, upTo, 5), `property management earned by the end of ${y}: ${M(td)} to date; the by-year table up to ${y} adds to ${M(upTo)}`);
}
done();
