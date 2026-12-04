// Vacancy stress on an asset without units. The manual (7.18) listed three moves: vacancy % + x, renewal probability
// - 2x and downtime + 0.15x months. An asset without a rent roll has no downtime of its own (its vacancy % stands for
// the time between leases; only the rent-roll path reads downtimeBetweenLeases), so the third move changed nothing.
// 1.3.3.5.1: the fault was in the manual, not the figure. The manual now lists the two moves, and this proof holds it
// to that: the manual must not promise a downtime move here, and the two moves it does list must lower the return.
const fs = require("fs"), path = require("path");
const { lib, ok, done } = require("./_h.cjs");
const C = lib("calculations"), S = lib("stress");
const manual = fs.readFileSync(path.join(__dirname, "../../../docs/USER_MANUAL.md"), "utf8");
const line = manual.slice(manual.indexOf("  - Asset without units:"), manual.indexOf("  - Direct NOI:"));
ok(line.length > 20 && !/downtime\s*\+\s*0\.15x/.test(line.replace(/\n\s+/g, " ")), "the manual does not promise a longer downtime on an asset without units");
const base = { ...lib("defaultInputs").DEFAULT_INPUTS, units: [] };
const a = C.underwrite({ ...base, downtimeBetweenLeases: 2 }), b = C.underwrite({ ...base, downtimeBetweenLeases: 12 });
ok(Math.abs(b.returns.irr - a.returns.irr) < 1e-9, "downtime is not an input of an asset without units (the manual says so)");
const plan = C.underwrite(base), hit = C.underwrite(S.applyStress(base, { ...Object.fromEntries(lib("stressSigma").FACTORS.map((k) => [k, 0])), vacancyDelta: 10 }));
console.log(`no rent roll: plan IRR ${plan.returns.irr.toFixed(3)}%, with vacancy +10 points ${hit.returns.irr.toFixed(3)}%`);
ok(hit.returns.irr < plan.returns.irr - 0.1, "vacancy +10 points lowers the return of an asset without units");
done();
