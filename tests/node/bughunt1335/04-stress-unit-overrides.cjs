// Opex overrun and Construction / TI overrun do not reach an asset with a rent roll. Each unit carries its own
// expense $/SF and TI $/SF (the Units page copies them onto every unit it creates, components/UnitRoll.jsx), and
// simulateUnit reads the unit's figure first. applyStress scales only the asset-level figures, which are then never
// read. The same defect as the vacancy slider fixed in 1.2.12. Manual 7.18: "Opex +x%: scales each expense line and
// the management %"; "Construction / TI / capex +x%".
const { lib, ok, done, sum, fmt, sampleDeals } = require("./_h.cjs");
const C = lib("calculations"), S = lib("stress");
const Z = { vacancyDelta: 0, rentEscDelta: 0, rateDelta: 0, exitCapDelta: 0, opexDelta: 0, constructionDelta: 0 };
const d = sampleDeals()[0];
// The sample asset on gross leases, so the landlord pays taxes, insurance, utilities, maintenance and janitorial.
const inputs = { ...d.inputs, leaseType: "Gross", units: d.inputs.units.map((u) => ({ ...u, leaseType: "Gross" })), capexBudget: 0 };
const lines = (r) => sum(r.annualCashFlows.map((c) => c.realEstateTax + c.insurance + c.utilities + c.maintenance + c.janitorial));
const base = C.underwrite(inputs);
const opex = C.underwrite(S.applyStress(inputs, { ...Z, opexDelta: 20 }));
console.log(`taxes, insurance, utilities, maintenance, janitorial over the hold: base ${fmt(lines(base))}, with Opex +20% ${fmt(lines(opex))}`);
ok(Math.abs(lines(opex) / lines(base) - 1.2) < 1e-6, `Opex +20% raises the five expense lines of a rent-roll asset by 20% (got ${((lines(opex) / lines(base) - 1) * 100).toFixed(2)}%)`);
const ti = (r) => sum(r.annualCashFlows.map((c) => c.tiAndLeasing));
const con = C.underwrite(S.applyStress(inputs, { ...Z, constructionDelta: 20 }));
console.log(`TI and leasing costs over the hold: base ${fmt(ti(base))}, with Construction +20% ${fmt(ti(con))}; IRR ${base.returns.irr.toFixed(3)}% -> ${con.returns.irr.toFixed(3)}%`);
ok(ti(con) > ti(base) + 1, `Construction / TI +20% raises the TI of a rent-roll asset (no capex budget): change ${fmt(ti(con) - ti(base))}`);
done();
