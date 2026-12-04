// C6 (what is still open). Current Leases -> "Apply to rent roll" on an asset bought months ago (Airport Flex Park,
// bought 1/30/2026): (a) the row "Months remaining" counts from the purchase date (lib/leaseApply.js:168 and :268,
// monthsRemainingFor), where the Rent Roll's "Mo. Left" now counts from today (lib/leases.js:52 monthsLeftShown);
// (b) "WALT (by rent)" is worked as of the purchase date (components/Leases.jsx:439) where the Rent Roll tile and
// Asset Summary work it as of today (components/UnitRoll.jsx:427, lib/assetSummary.js:67).
// Expected by a second method: whole days from today to each lease end, / 30.4375 for months and / 365.25 for years.
const { lib, ok, done } = require("../bughunt1335/_h.cjs");
const L = lib("leases"), LA = lib("leaseApply"), LH = lib("leaseHistory");
const today = "2026-12-04";
// 1.3.3.5.2.1: the loaded sample firm (lib/sampleFund.js), which holds the sample records of the leases ended since purchase.
const inp = lib("sampleFund").buildSampleFund({ todayISO: today }).deals.find((d) => d.inputs.propertyName === "Airport Flex Park").inputs;
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;

// (a) the sample lease of unit 005 (Blue Mesa Fulfillment) ends April 30, 2027.
const abs = { fields: [{ key: "tenant", value: "Blue Mesa Fulfillment" }, { key: "expiration_date", value: "April 30, 2027" }] };
const unit = inp.units.find((u) => /Blue Mesa/.test(u.tenantName));
const row = LA.compareWithUnit(abs, unit, inp, today).find((r) => r.key === "monthsRemaining");
const handLease = Math.round(days(today, "2027-04-30") / 30.4375);          // 147 days: 5 months
const handUnit = Math.round(days(today, L.leaseEndOf(unit, inp)) / 30.4375);
console.log(`unit ${unit.name}: rent roll lease end ${L.leaseEndOf(unit, inp)}, Rent Roll "Mo. Left" ${L.monthsLeftShown(unit, inp, today)}; apply screen "Months remaining" ${row.unitValue} | ${row.abstractValue}`);
ok(Math.abs(row.abstractValue - handLease) <= 1, `"Months remaining" for a lease ending 4/30/2027 is ${handLease} months from today, ${today} (got ${row.abstractValue})`);
ok(Math.abs(row.unitValue - handUnit) <= 1 && row.unitValue === L.monthsLeftShown(unit, inp, today), `the rent roll side is the Rent Roll's own "Mo. Left", ${handUnit} (got ${row.unitValue})`);

// (b) WALT. The apply screen's figure: lib/leaseApply rollStats once it is there, else the expression in Leases.jsx:439.
// 1.3.3.5.2.1 (E44): the lease in force today, read off the unit's own records: a lease recorded since purchase that
// covers today (its rent and end), else the lease at purchase while it runs; a unit with neither is vacant today.
// On 12/4/2026 Airport Flex Park's unit 001 is on its renewal from 7/31/2026 and unit 002 on its new lease from 12/1/2026.
const inForce = inp.units.map((u) => {
  const later = (u.laterLeases ?? []).find((x) => x.start <= today && today <= x.end);
  if (later) return { sf: Number(u.squareFeet) || 0, psf: Number(later.rentPSF) || 0, end: later.end };
  const end = u.leaseStatus === "occupied" ? L.leaseEndOf(u, inp) : null;
  return end && end >= today && !u.moveOut ? { sf: Number(u.squareFeet) || 0, psf: Number(u.currentRentPSF) || 0, end } : null;
}).filter(Boolean);
ok(inp.units.filter((u) => u.laterLeases?.length).map((u) => u.name).join() === "001,002", "the sample records: units 001 and 002 each have a lease recorded since purchase");
const handWalt = inForce.reduce((s, x) => s + x.psf * x.sf * days(today, x.end) / 365.25, 0) / inForce.reduce((s, x) => s + x.psf * x.sf, 0);
const rentRollWalt = L.leaseAnalytics(LH.inputsToday(inp, today), today).walt;
const applyWalt = LA.rollStats ? LA.rollStats(inp.units, inp, today).walt : L.leaseAnalytics(inp, inp.acquisitionDate).walt;
console.log(`WALT by hand ${handWalt.toFixed(2)} yrs; Rent Roll tile ${rentRollWalt.toFixed(2)}; apply screen ${applyWalt.toFixed(2)}${LA.rollStats ? "" : " (as of the purchase date, " + inp.acquisitionDate + ")"}`);
ok(Math.abs(rentRollWalt - handWalt) < 0.02, `Rent Roll WALT is ${handWalt.toFixed(2)} years from today (got ${rentRollWalt.toFixed(2)})`);
ok(Math.abs(applyWalt - handWalt) < 0.02, `the apply screen's "WALT (by rent)" before the change is the Rent Roll's, ${handWalt.toFixed(2)} (got ${applyWalt.toFixed(2)})`);
done();
