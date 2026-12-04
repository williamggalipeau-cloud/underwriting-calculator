// The asset waterfall places the yearly flows on 1 January 2001, 2002, ... and accrues the pref by actual days / 365
// (lib/fundTimeline.js). The span 2001 to 2005 holds a leap day, so four "years" are 1,461 days = 4.0027 years and
// the pref (and each IRR hurdle) grows a little more than four years' worth, while the IRRs shown beside it are
// worked on whole years. Expected (manual 7.8: annual flows "a year apart"): pref = capital x (1.08^4 - 1).
const { lib, ok, done, fmt } = require("./_h.cjs");
const C = lib("calculations");
const eq = 10_000_000, back = 15_000_000;
const wf = C.computeWaterfall([-eq, 0, 0, 0, back], eq, { lpEquityPct: 100, preferredReturnPct: 8, catchUpGpPct: 0, tiers: [{ irrThreshold: null, lpSplit: 80, gpSplit: 20 }] });
const expected = 0.2 * (back - eq * Math.pow(1.08, 4));
console.log(`promote expected ${fmt(expected)}, got ${fmt(wf.gpCarry)} (difference ${fmt(expected - wf.gpCarry)})`);
ok(Math.abs(wf.gpCarry - expected) < 1, `promote on $10M held four years at an 8% pref, 80/20 with no catch-up, is ${fmt(expected)} (got ${fmt(wf.gpCarry)})`);
done();
