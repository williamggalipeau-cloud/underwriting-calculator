// E45 (with C2). Current Leases: every sample lease read "Not linked to a rent roll unit" / "Not on the rent roll yet"
// although its tenant is on the rent roll at the unit the lease itself names ("Premises: Unit 005"), and "Apply to
// rent roll" opened on "+ New unit" (it proposed a 19th unit). Cause: the load stored each sample lease with no unit.
// Checked against the lease abstracts (the unit each one names) and the rent roll, not against the linking function.
const fs = require("fs");
const { lib, ok, done, firm, ROOT, TODAY } = require("../figures13351/_e.cjs");
const SD = lib("sampleDocs"), LA = lib("leaseApply");
const F = firm();
const man = JSON.parse(fs.readFileSync(ROOT + "/public/sample-docs/manifest.json", "utf8"));
const deals = F.raw.filter((d) => d.id.startsWith("sample-deal-"));
const absOf = (l) => JSON.parse(fs.readFileSync(`${ROOT}/public/sample-docs/${l.abstract}`, "utf8"));
const field = (abs, k) => String(abs.fields.find((f) => f.key === k)?.value ?? "");
// 1. A new load: each sample lease is added on its unit.
const plan = SD.sampleDocPlan(man, { deals, docs: [], leases: [] });
const adds = plan.add.filter((x) => x.kind === "lease");
ok(adds.length === man.leases.length && adds.length === deals.length, `one sample lease per Model Fund I asset is added (${adds.length})`);
for (const l of adds) {
  const d = deals.find((x) => x.id === l.dealId), abs = absOf(l);
  const named = /Unit (\S+)/.exec(field(abs, "premises"))?.[1]?.replace(/[,.;]$/, "");
  const u = d.inputs.units.find((x) => x.name === named);
  ok(u && Array.isArray(l.unitIds) && l.unitIds.length === 1 && l.unitIds[0] === u.id, `${l.asset}: the ${l.tenant} lease names unit ${named}; it is added linked to that unit (${(l.unitIds ?? []).map((id) => d.inputs.units.find((x) => x.id === id)?.name).join(", ") || "no unit"})`);
  // C2: the lease ties to that unit: tenant, start, end and the rent in force on the purchase day.
  const tenant = field(abs, "tenant").split(",")[0];
  const end = LA.parseLongDate(field(abs, "expiration_date")), start = LA.parseLongDate(field(abs, "commencement_date"));
  const steps = LA.rentStepsFromSchedule(abs, u?.squareFeet), now = LA.stepOn(steps, d.inputs.acquisitionDate);
  ok(u && u.tenantName === tenant && u.leaseEnd === end && u.leaseStart === start && now && Math.abs(now.rentPSF - u.currentRentPSF) < 0.005,
    `${l.asset} unit ${named}: lease ${tenant}, ${start} to ${end}, $${now?.rentPSF} / SF on the purchase day; rent roll ${u?.tenantName}, ${u?.leaseStart} to ${u?.leaseEnd}, $${u?.currentRentPSF}`);
}
// 2. A firm that already holds the sample leases with no unit: the load links them (and nothing else).
const stored = man.leases.map((l, i) => ({ id: `L${i}`, deal_id: deals.find((d) => d.inputs.propertyName === l.asset).id, tenant: l.tenant, unit_ids: [], files: l.files.map((f) => ({ name: f.split("/").pop() })) }));
const mine = { id: "U1", deal_id: "sample-deal-1", tenant: "Blue Mesa Fulfillment", unit_ids: [], files: [{ name: "my-own-lease.pdf" }] };
const linkedByUser = { ...stored[1], id: "U2", unit_ids: ["chosen-by-the-user"] };
const held = [...stored.slice(0, 1), linkedByUser, ...stored.slice(2), mine];
const links = (SD.sampleLeaseLinks ?? (() => []))(man, { deals, leases: held });
ok(links.length === stored.length - 1, `the sample leases with no unit are linked: ${links.length} of ${stored.length - 1} (one was linked by the user)`);
for (const k of links) {
  const row = stored.find((x) => x.id === k.id), d = deals.find((x) => x.id === row?.deal_id), u = d?.inputs.units.find((x) => x.id === k.unit_ids?.[0]);
  ok(row && u && u.tenantName === row.tenant && k.unit_ids.length === 1, `${row?.tenant}: linked to unit ${u?.name}, where the rent roll has that tenant`);
}
ok(!links.some((k) => k.id === "U1"), "a lease the user uploaded for the same tenant (not a sample file) is left as it is");
ok(!links.some((k) => k.id === "U2"), "a sample lease the user already linked is left as it is");
ok((SD.sampleLeaseLinks ?? (() => [1]))(man, { deals, leases: held.map((r) => ({ ...r, unit_ids: links.find((k) => k.id === r.id)?.unit_ids ?? r.unit_ids })) }).length === 0, "a second run links nothing more");
// 3. "Apply to rent roll" opens on the unit that has the lease's tenant, not on "+ New unit".
const u5 = deals[0].inputs.units.find((u) => u.name === "005");
ok((LA.unitForLease ?? (() => null))({ unit_ids: [], tenant: "Blue Mesa Fulfillment" }, deals[0].inputs.units)?.id === u5.id, "a lease with no unit chosen: the unit whose tenant is the lease's tenant is offered first");
ok((LA.unitForLease ?? (() => 1))({ unit_ids: [], tenant: "Nobody Here LLC" }, deals[0].inputs.units) == null, "a tenant that is not on the rent roll: a new unit is offered");
done();
