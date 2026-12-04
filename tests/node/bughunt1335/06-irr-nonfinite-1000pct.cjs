// calcIRR returns 10 (shown as 1,000%) when a flow is not a finite number, instead of "no IRR" (NaN). The sign-change
// guard `npvLo * npvHi > 0` is false for NaN, and every bisection step then moves the low end up to the 1,000% bound.
// Reached with an exit cap rate of 0 (or blank read as 0): exit value = NOI / 0 = Infinity. Manual 7.7: the IRR shows
// "—" when it cannot be worked.
const { lib, ok, done, sampleDeals } = require("./_h.cjs");
const C = lib("calculations");
const a = C.calcIRR([-100, 10, NaN]);
ok(Number.isNaN(a), `calcIRR([-100, 10, NaN]) is NaN, not 10 = 1,000% (got ${a})`);
const r = C.underwrite({ ...sampleDeals()[0].inputs, exitCapRatePct: 0 });
console.log(`exit cap 0%: exit value ${r.returns.exitValue}, IRR ${r.returns.irr}%, equity multiple ${r.returns.equityMultiple}`);
ok(!Number.isFinite(r.returns.irr), `an asset with a 0% exit cap rate has no IRR (got ${r.returns.irr}%)`);
done();
