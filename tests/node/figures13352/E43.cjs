// E43. Sample business plans: milestones read "done" for leases that were never signed (Airport Flex Park: "Renew unit
// 001 / 002 / 003 done", "Lease unit 012 done", while the Rent Roll shows 001 and 002 ended with no lease recorded and
// 012 vacant). And Active Leasing says unit 012 is vacant "since 8/29/2026" though it was vacant at the 1/30/2026 purchase.
// Checked against the rent roll itself (each unit's leases signed since purchase, read here from the unit), not
// against the plan's maker.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const HOME = lib("home"), SL = lib("sampleLeasing"), SP = lib("samplePlans");
const F = firm();
const sample = F.raw.filter((d) => /^sample-(deal|jv|sma)-/.test(d.id) && d.inputs.businessPlan?.revisions?.length);
const signedSince = (u, today) => (u?.laterLeases ?? []).some((l) => l.start && l.start <= today);
let leaseDone = 0, leaseOpen = 0;
for (const d of sample) {
  const inp = d.inputs, plan = inp.businessPlan.revisions.at(-1).plan, bad = [];
  for (const m of plan.milestones ?? []) {
    const mm = /^(Renew|Re-tenant|Lease) unit (\S+)/.exec(m.label);
    if (!mm) continue;
    const u = (inp.units ?? []).find((x) => x.name === mm[2]);
    if (m.status === "done") { leaseDone++; if (!signedSince(u, TODAY)) bad.push(`${m.label}: done, no lease signed since purchase on the rent roll`); }
    else if (m.due && m.due < TODAY) leaseOpen++;
  }
  ok(bad.length === 0, `${inp.propertyName}: every leasing milestone marked done has its lease on the rent roll${bad.length ? " (" + bad.slice(0, 3).join("; ") + (bad.length > 3 ? `; and ${bad.length - 3} more` : "") + ")" : ""}`);
}
console.log(`leasing milestones: ${leaseDone} done with their lease on the rent roll, ${leaseOpen} past due and still open`);
// The two stories still show: Route 9 Small Bay has a late milestone.
const r9 = sample.find((d) => d.inputs.propertyName === "Route 9 Small Bay");
ok(r9 && r9.inputs.businessPlan.revisions[0].plan.milestones.some((m) => lib("businessPlan").milestoneStatus(m, TODAY) === "late"), "Route 9 Small Bay (the asset behind plan) still has a late milestone");
// A milestone with its lease on the rent roll is done (hand-made asset: unit A renewed on 3/1/2026, unit B not).
{
  const inp = { acquisitionDate: "2026-01-15", units: [{ id: "a", name: "A", laterLeases: [{ id: "l1", kind: "renewal", start: "2026-03-01", end: "2029-02-28", rentPSF: 20 }] }, { id: "b", name: "B" }] };
  const ms = SP.sampleMilestones([{ id: "m1", unitId: "a", label: "Renew unit A", due: "2026-02-01", status: "open" }, { id: "m2", unitId: "b", label: "Renew unit B", due: "2026-02-01", status: "open" }, { id: "m3", label: "Annual business plan review", due: "2026-06-01", status: "open" }, { id: "m4", unitId: "a", label: "Renew unit A again", due: "2027-06-01", status: "open" }], inp, "2026-12-01");
  ok(ms[0].status === "done" && ms[1].status === "open" && ms[2].status === "done" && ms[3].status === "open", `unit A renewed on 3/1/2026: its milestone is done; unit B, no lease: open (late); the annual review that was due: done; a milestone not yet due: open (got ${ms.map((m) => m.status).join(", ")})`);
}
// Vacant since: a unit that was vacant when the asset was bought, with no lease or move-out since, cannot have become vacant after the purchase.
const mf = F.raw.filter((d) => d.id.startsWith("sample-deal-"));
const rows = HOME.vacantUnits(mf, { todayISO: TODAY });
let checked = 0;
for (const v of rows) {
  const d = mf.find((x) => x.id === v.dealId), u = d.inputs.units.find((x) => x.id === v.unitId);
  if (!u || u.leaseStatus === "occupied" || (u.laterLeases ?? []).length || u.moveOut) continue; // vacant at purchase, nothing since
  checked++;
  ok(v.vacantSince <= d.inputs.acquisitionDate, `${v.asset} unit ${v.unit}: vacant when bought on ${d.inputs.acquisitionDate}, so vacant since that day at the latest (Active Leasing says since ${v.vacantSince}, ${v.daysVacant} days)`);
}
ok(checked >= 5, `checked ${checked} units vacant at purchase`);
// The load step for a firm that already holds the sample: only that date, only on such a unit.
{
  const inp = { acquisitionDate: "2026-01-30", units: [
    { id: "1", name: "012", leaseStatus: "vacant", vacantSince: "2026-08-29" },
    { id: "2", name: "013", leaseStatus: "vacant", vacantSince: "2025-11-01" },
    { id: "3", name: "014", leaseStatus: "vacant", vacantSince: "2026-08-29", moveOut: { date: "2026-08-28" } },
    { id: "4", name: "015", leaseStatus: "occupied", tenantName: "T" }] };
  const out = SL.withSampleVacantSince(inp);
  ok(out.units[0].vacantSince === "2026-01-30" && out.units[1] === inp.units[1] && out.units[2] === inp.units[2] && out.units[3] === inp.units[3], "load step: a unit vacant at purchase dated later moves to the purchase date; an earlier date, a unit with a move-out and an occupied unit are left as they are");
  ok(SL.withSampleVacantSince(out) === out, "load step: a second run changes nothing");
}
done();
