// E57. Underwriter, Detailed, Summary, "By year": the table had no general vacancy column, so rent + recoveries less
// expenses was above the NOI shown (Example Canyon Flex: by $5,865, $9,976 and $19,348 in years 2 to 4).
// The rule (manual 7.72): NOI of the year = base rent - free rent + recoveries - general vacancy - expenses.
// Checked here two ways that are not the NOI the function returns: (1) the row's own parts summed by hand,
// (2) general vacancy re-worked from its definition (the allowance on full income less the empty space already in
// the rent roll). And the page must print a column for it, or the table cannot foot.
const { lib, ok, done, pipe, src } = require("./_c.cjs");
const UD = lib("underwriterDetail");
const q = pipe().dealOf("sample-pl-2").quick;
const s = UD.detailSchedule(q.detail, { price: q.purchasePrice, acquisitionDate: q.acquisitionDate, years: q.holdYears });
let gaps = 0;
for (const r of s.years) {
  const shownBefore = Math.round(r.baseRent - r.freeRent) + Math.round(r.recoveries) - Math.round(r.opex); // the three money columns the table had
  const gap = shownBefore - Math.round(r.noi);
  const gvHand = Math.max(0, (Number(q.detail.leasing.generalVacancyPct) / 100) * (r.baseRent + r.recoveries + r.vacancyAtMarket) - r.vacancyAtMarket);
  console.log(`year ${r.year}: rent ${Math.round(r.baseRent - r.freeRent)} + recoveries ${Math.round(r.recoveries)} - expenses ${Math.round(r.opex)} = ${shownBefore}; NOI ${Math.round(r.noi)}; missing ${gap}; general vacancy by hand ${Math.round(gvHand)}`);
  if (Math.abs(gap) > 2) gaps++;
  ok(Math.abs(gvHand - r.generalVacancy) < 0.01, `year ${r.year}: general vacancy is the allowance less the rent roll's own vacancy (${Math.round(gvHand)})`);
  ok(Math.abs(r.baseRent - r.freeRent + r.recoveries - gvHand - r.opex - r.noi) < 0.01, `year ${r.year}: rent + recoveries - general vacancy - expenses = NOI`);
}
ok(gaps > 0, `control: without a general vacancy column ${gaps} year(s) do not foot (the reviewer's finding)`);
const page = src("components/UnderwriterDetail.jsx");
const head = (page.split("\n").find((l) => l.includes('"NOI before PM"')) ?? "");
ok(/"General vacancy"/.test(head) && /uw-year-vacancy/.test(page) && /neg\(r\.generalVacancy\)/.test(page), 'the "By year" table has a General vacancy column printing each year\'s figure');
ok(!/r\.generalVacancy \* 0/.test(page), "the NOI cell prints the year's NOI as it is");
// Two figures both labelled "Yr 1 NOI" in one fold: each now says which side of the management fee it is.
const qu = src("components/QuickUnderwrite.jsx");
ok(/Yr 1 NOI after the management fee \$\{usd\(r\.years\[0\]\?\.noi/.test(qu) && /Yr 1 NOI before the property management fee <b>\{usd\(inputs\.noiYear1\)\}/.test(qu), 'the fold says "after the management fee" on its line and "before the property management fee" inside');
done();
