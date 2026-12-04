// Vacancy stress on an asset without units: the manual (7.18) lists three moves: vacancy % + x, renewal probability
// - 2x and downtime + 0.15x months. The downtime is never read on that path (only simulateUnit, the rent-roll path,
// reads downtimeBetweenLeases), so the third move changes nothing.
const { lib, ok, done } = require("./_h.cjs");
const C = lib("calculations");
const base = { ...lib("defaultInputs").DEFAULT_INPUTS, units: [] };
const a = C.underwrite({ ...base, downtimeBetweenLeases: 2 }), b = C.underwrite({ ...base, downtimeBetweenLeases: 12 });
console.log(`no rent roll: IRR with 2 months of downtime ${a.returns.irr.toFixed(4)}%, with 12 months ${b.returns.irr.toFixed(4)}%`);
ok(b.returns.irr < a.returns.irr - 1e-9, "ten more months of downtime between leases lowers the return of an asset without units");
done();
