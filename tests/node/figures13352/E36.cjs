// E36 (bug hunt repro 06). Rent Roll "Mo. Left": the figure typed is not the figure then shown. components/UnitRoll.jsx:741 shows
// monthsLeftShown(...) and, on a change, stores monthsRemainingFromShown(typed, ...) (both new in 1.3.3.5.1,
// lib/leases.js:52-58). The two round separately: shown = round(months from today to the lease end), stored =
// typed + round(months from the purchase date to today). When the day of the month of "today" is 15 days from the
// purchase day, both halves land on .5 and both round up, so the lease ends a month later than typed.
// Expected: for every purchase date, typing N months left shows N (and re-typing the figure shown changes nothing).
const { lib, ok, done } = require("../figures13351/_e.cjs");
const L = lib("leases");
const today = "2026-12-04";
// By hand, one case: bought 3/19/2025. From 3/19/2025 to 12/4/2026 is 20 months and 15 days. The user types 10 months left.
const inputs = { acquisitionDate: "2025-03-19" };
const stored = L.monthsRemainingFromShown(10, inputs, today);
const end = L.leaseEndOf({ leaseStatus: "occupied", monthsRemaining: stored }, inputs);
const shown = L.monthsLeftShown({ leaseStatus: "occupied", monthsRemaining: stored }, inputs, today);
console.log(`bought ${inputs.acquisitionDate}, today ${today}: typed 10 -> stored ${stored} months from purchase -> lease ends ${end} -> shown ${shown}`);
ok(end === "2027-10-04" || shown === 10, `typing 10 months left on ${today} shows 10 (lease end about 10/4/2027); got ${shown}, lease end ${end} (10 months and 15 days away)`);
// A figure that is only re-typed must not move: a 60-month lease from purchase shows 39 or 40; typing that back.
const u = { leaseStatus: "occupied", monthsRemaining: 60 };
const s0 = L.monthsLeftShown(u, inputs, today), back = L.monthsRemainingFromShown(s0, inputs, today);
console.log(`a lease of 60 months from purchase shows ${s0}; typing ${s0} again stores ${back}`);
ok(back === 60, `re-typing the figure shown leaves the lease where it was (60 months from purchase; got ${back})`);
// How often: every purchase day of the month, for this "today".
let bad = [];
for (let d = 1; d <= 28; d++) {
  const inp = { acquisitionDate: `2025-03-${String(d).padStart(2, "0")}` };
  const st = L.monthsRemainingFromShown(10, inp, today);
  const sh = L.monthsLeftShown({ leaseStatus: "occupied", monthsRemaining: st }, inp, today);
  if (sh !== 10) bad.push(`${inp.acquisitionDate}: shown ${sh}`);
}
console.log(`purchase days (of 28) on which typing 10 does not show 10, today ${today}: ${bad.length ? bad.join("; ") : "none"}`);
ok(bad.length === 0, "typing 10 shows 10 whatever the day of the month the asset was bought");
// Wider: every purchase day of 2025, several figures typed, three "today"s. And an asset not bought yet counts from
// its purchase date, so the figure typed is the figure stored.
let n = 0, wrong = [];
for (const t of ["2026-12-04", "2026-11-27", "2027-02-28"]) for (let day = 0; day < 365; day++) {
  const acq = new Date(Date.UTC(2025, 0, 1 + day)).toISOString().slice(0, 10);
  for (const typed of [0, 1, 10, 37, 120]) {
    const inp = { acquisitionDate: acq };
    const sh = L.monthsLeftShown({ leaseStatus: "occupied", monthsRemaining: L.monthsRemainingFromShown(typed, inp, t) }, inp, t);
    n++; if (sh !== typed) wrong.push(`${acq}/${t}/${typed}->${sh}`);
  }
}
console.log(`${n} cases, ${wrong.length} where the figure shown is not the figure typed${wrong.length ? ": " + wrong.slice(0, 8).join("; ") : ""}`);
ok(wrong.length === 0, "typing N shows N for every purchase day of a year, five figures and three dates");
ok(L.monthsRemainingFromShown(24, { acquisitionDate: "2027-03-01" }, today) === 24, "control: an asset not bought yet counts from its purchase date (typed 24, stored 24)");
done();
