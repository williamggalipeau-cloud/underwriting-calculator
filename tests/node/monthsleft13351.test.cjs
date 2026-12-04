// 1.3.3.5.1 (reviewer C6; the user, 12/4: "Mo. Left" counts from today). Unit 001 of the reviewer's asset: bought
// 2026-01-30, lease ends 2027-10-27, today 2026-11-27. By hand: November 27 to October 27 is 11 months (the page
// showed 21, counted from the purchase). The expected figures are counted on a calendar, not with the app's helper.
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "../..") } });
const L = jiti("../../lib/leases.js");
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const today = "2026-11-27";
const owned = { acquisitionDate: "2026-01-30" };
const unit = { leaseStatus: "occupied", leaseEnd: "2027-10-27", monthsRemaining: 21 };
ok(L.monthsLeftShown(unit, owned, today) === 11, `an owned asset: a lease to 10/27/2027 has 11 months left on 11/27/2026 (got ${L.monthsLeftShown(unit, owned, today)})`);
const noDate = { leaseStatus: "occupied", leaseEnd: "", monthsRemaining: 21 }; // 21 months from 1/30/2026 = 10/30/2027
ok(L.monthsLeftShown(noDate, owned, today) === 11, `the same lease held as 21 months from the purchase: 11 months left today (got ${L.monthsLeftShown(noDate, owned, today)})`);
const typed = L.monthsRemainingFromShown(24, owned, today); // 24 months from 11/27/2026 = 11/27/2028 = 34 months from 1/30/2026
ok(typed === 34 && L.monthsLeftShown({ ...noDate, monthsRemaining: typed }, owned, today) === 24, `24 typed in the column is kept as 34 months from the purchase and reads back as 24 (got ${typed})`);
const deal = { acquisitionDate: "2027-03-01" }; // not bought yet
ok(L.monthsLeftShown(unit, deal, today) === 8 && L.monthsRemainingFromShown(8, deal, today) === 8, `a deal closing 3/1/2027: counted from the closing, 8 months to 10/27/2027 (got ${L.monthsLeftShown(unit, deal, today)})`);
ok(L.monthsLeftShown({ leaseStatus: "occupied", leaseEnd: "2026-06-30", monthsRemaining: 5 }, owned, today) === 0, "a lease that has already ended shows 0, not a negative figure");
ok(L.monthsLeftShown({ leaseStatus: "vacant", monthsRemaining: 0 }, owned, today) === 0, "a vacant unit shows 0");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
