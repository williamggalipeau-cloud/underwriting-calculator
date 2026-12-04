// 1.3.3.5.2 (open list E49): a hold year in calendar years.
//
// The model works an asset by hold year: year 1 runs from the purchase day to its first anniversary, and so on.
// A "by year" table is by calendar year, so each hold year's amount is shared between the calendar years it
// crosses, by days. Before, the whole hold year went in the calendar year it started in: a fund that bought its
// assets through 2026 showed a full first year of NOI and fees in 2026 and nothing in the year of the sales.
// Plan vs. actual (fund NOI by year) and GP / Operator / Total Economics (fees by year) both read this.
import { addYears } from "@/lib/fundTimeline";

const day = (iso) => Date.parse(`${iso}T00:00:00Z`) / 864e5;
// The business plan's months (lib/businessPlan.js) run in calendar-month slots from the purchase month: hold year i
// (0-based) is slots 12i to 12i + 11. A sold asset's last hold year (i) takes the slots from its anniversary month to
// the sale month, both counted (follow-up review of 1.3.3.5.2, H3): 1 to 13 of them, since a sale earlier in its
// month than the purchase was falls one slot past the year's twelve. 12 with no sale date.
const monthNo = (iso) => Number(String(iso).slice(0, 4)) * 12 + Number(String(iso).slice(5, 7)) - 1;
export function saleYearMonths(acqISO, saleISO, i) {
  if (!/^\d{4}-\d{2}/.test(acqISO ?? "") || !/^\d{4}-\d{2}/.test(saleISO ?? "")) return 12;
  return Math.max(1, Math.min(13, monthNo(saleISO) - monthNo(acqISO) - 12 * i + 1));
}
// The calendar years hold year i (0-based) of an asset bought on acqISO crosses: [[year, share], …], shares adding to 1.
// exitISO (review of 1.3.3.5.2, bug hunt B3): the day the asset was sold. A hold year never runs past it: the last
// year of a sold asset ends on the sale date, so none of its NOI or fees lands in a calendar year after the sale.
export function holdYearShares(acqISO, i, exitISO = "") {
  const start = addYears(acqISO, i), full = addYears(acqISO, i + 1);
  const end = exitISO && exitISO > start && exitISO < full ? exitISO : full;
  const total = day(end) - day(start);
  if (!(total > 0)) return [[start.slice(0, 4), 1]];
  const out = [];
  for (let y = Number(start.slice(0, 4)); y <= Number(end.slice(0, 4)); y++) {
    const a = Math.max(day(start), day(`${y}-01-01`)), b = Math.min(day(end), day(`${y + 1}-01-01`));
    if (b > a) out.push([String(y), (b - a) / total]);
  }
  return out;
}
// Adds amounts by hold year ([year 1, year 2, …]) into a { calendarYear: total } map.
export function addByCalendarYear(into, acqISO, amounts, exitISO = "") {
  (amounts ?? []).forEach((amount, i) => { for (const [y, share] of holdYearShares(acqISO, i, exitISO)) into[y] = (into[y] ?? 0) + (Number(amount) || 0) * share; });
  return into;
}
// The same amounts by the calendar year each hold year starts in (how a plan frozen before 1.3.3.5.2 holds its NOI).
export function addByStartYear(into, acqISO, amounts) {
  (amounts ?? []).forEach((amount, i) => { const y = addYears(acqISO, i).slice(0, 4); into[y] = (into[y] ?? 0) + (Number(amount) || 0); });
  return into;
}
