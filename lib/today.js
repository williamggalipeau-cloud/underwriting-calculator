// Today's date where the person is (their own clock), as YYYY-MM-DD.
//
// 1.1.31: the app used to take "today" from the UTC date
// (new Date().toISOString().slice(0, 10)). In California that is already
// tomorrow from 4 pm (5 pm in summer), so due dates, "days ago", the current
// quarter and anything else measured from today ran a day ahead each evening.
export function todayLocalISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
