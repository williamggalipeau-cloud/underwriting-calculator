// 1.3.3.5.2 (open list E49): a hold year in calendar years.
//
// The model works an asset by hold year: year 1 runs from the purchase day to its first anniversary, and so on.
// A "by year" table is by calendar year, so each hold year's amount is shared between the calendar years it
// crosses, by days. Before, the whole hold year went in the calendar year it started in: a fund that bought its
// assets through 2026 showed a full first year of NOI and fees in 2026 and nothing in the year of the sales.
// Plan vs. actual (fund NOI by year) and GP / Operator / Total Economics (fees by year) both read this.
import { addYears } from "@/lib/fundTimeline";

const day = (iso) => Date.parse(`${iso}T00:00:00Z`) / 864e5;
// The calendar years hold year i (0-based) of an asset bought on acqISO crosses: [[year, share], …], shares adding to 1.
export function holdYearShares(acqISO, i) {
  const start = addYears(acqISO, i), end = addYears(acqISO, i + 1);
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
export function addByCalendarYear(into, acqISO, amounts) {
  (amounts ?? []).forEach((amount, i) => { for (const [y, share] of holdYearShares(acqISO, i)) into[y] = (into[y] ?? 0) + (Number(amount) || 0) * share; });
  return into;
}
// The same amounts by the calendar year each hold year starts in (how a plan frozen before 1.3.3.5.2 holds its NOI).
export function addByStartYear(into, acqISO, amounts) {
  (amounts ?? []).forEach((amount, i) => { const y = addYears(acqISO, i).slice(0, 4); into[y] = (into[y] ?? 0) + (Number(amount) || 0); });
  return into;
}
