// 1.3.3.5.2.1 (open list E44; the user, 12/4: "expired leases should be marked as vacant until the lease is renewed
// or the unit is rented to a new tenant"; "The sample data should show a mix of lease re-ups (60%), vacancies (10%),
// and new leases (30)").
//
// On a sample asset still owned, each unit whose last recorded lease (the lease at purchase, or one signed since) has
// ended on or before the load's date, with nothing recorded after it, gets what happened, as a real record written
// with the functions the Rent Roll's own forms call (lib/leaseHistory.js addLaterLease and recordMoveOut):
//   - six in ten: a renewal by the same tenant from the day after the end;
//   - three in ten: a new lease to a new tenant, from the first of the month after the unit's own downtime;
//   - one in ten: the tenant moved out at the end of its lease (vacant from then on).
// The terms are the unit's own and the asset's (the unit's new lease term, downtime, free rent, TI and leasing
// commission; the asset's market rent grown at its yearly rent growth to the lease's start, 98% of it on a renewal),
// as the sample joint venture's leases signed since purchase are written (lib/sampleVentures.js withLeasesSince).
// Which of the three a unit gets is fixed by the asset and the unit's place among its ended leases (oldest first), so
// a fresh load and an upgraded firm make the same records on the same day. A unit with a record after its lease
// ended (the person's own, or one made here before) is left as it is. The load's date is held at SAMPLE_ENDED_AS_OF
// (below); a sold asset is left as it is (its leases are
// the buyer's after the sale date).
import { addLaterLease, hasLeaseTerm, laterLeasesOf, moveOutOf, recordMoveOut } from "@/lib/leaseHistory";
import { addMonthsISO, leaseEndOf, monthsBetween } from "@/lib/leases";
import { isSold } from "@/lib/assetStatus";

export const SAMPLE_ENDED_BY = "Sample data (fictional)";
// R renewal, N new tenant, V vacant: six, three and one in ten.
export const ENDED_CYCLE = ["R", "N", "R", "R", "N", "R", "R", "V", "R", "N"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const r2 = (v) => Math.round(v * 100) / 100;
const WORDS = ["Bluebird", "Cedar", "Harbor", "Meadow", "Granite", "Summit", "Willow", "Keystone", "Prairie", "Beacon", "Lantern", "Orchard"];
const KINDS = ["Supply", "Fabrication", "Logistics", "Services", "Distribution", "Workshop", "Electric", "Interiors"];
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1_000_003, 7);
const newTenantName = (dealId, unitName) => { const h = hash(`${dealId}:${unitName}`); return `Example ${WORDS[h % WORDS.length]} ${KINDS[Math.floor(h / WORDS.length) % KINDS.length]} LLC`; };
// Where each sample asset starts in the cycle, so the mix on the sample firm is near six, three and one in ten from
// the first few leases on (on the as-of date below: three renewals, one new tenant, one move-out; the two sample
// leases that end just after it, on 11/28 and 11/30/2026, show the rule itself). Any other asset: by its id.
const OFFSETS = { "sample-deal-1": 0, "sample-deal-2": 2, "sample-deal-3": 7, "sample-deal-4": 1, "sample-deal-5": 3, "sample-deal-6": 6, "sample-deal-7": 8, "sample-deal-8": 9, "sample-deal-9": 4, "sample-jv-1": 0, "sample-jv-2": 5, "sample-jv-3": 1, "sample-sma-1": 4 };
export const endedOffset = (dealId) => OFFSETS[dealId] ?? hash(dealId) % ENDED_CYCLE.length;

// The unit's last recorded lease and its end, when it ended on or before `todayISO` with nothing after it.
function endedOn(unit, inputs, todayISO) {
  if (moveOutOf(unit, inputs)) return null;
  const later = laterLeasesOf(unit);
  if (later.length) { const last = later.at(-1); return last.end <= todayISO ? { end: last.end, tenantName: last.tenantName, rentPSF: Number(last.rentPSF) } : null; }
  if (unit.leaseStatus !== "occupied" || !hasLeaseTerm(unit)) return null;
  const end = leaseEndOf(unit, inputs);
  return end && end <= todayISO && end >= inputs.acquisitionDate ? { end, tenantName: unit.tenantName ?? "", rentPSF: Number(unit.currentRentPSF) || 0 } : null;
}

// The units of an asset whose lease has ended with nothing recorded after it, oldest end first.
export function sampleEndedUnits(inputs, todayISO) {
  if (!inputs || !ISO.test(inputs.acquisitionDate ?? "") || inputs.acquisitionDate > todayISO || isSold(inputs, todayISO)) return [];
  return (inputs.units ?? []).map((u) => ({ u, e: endedOn(u, inputs, todayISO) })).filter((x) => x.e)
    .sort((a, b) => (a.e.end < b.e.end ? -1 : a.e.end > b.e.end ? 1 : String(a.u.name).localeCompare(String(b.u.name))));
}

// What a unit gets: "R", "N" or "V", by the asset and the unit's place among the ended leases of `todayISO`.
export function sampleEndedPlan(dealId, inputs, todayISO) {
  const off = endedOffset(dealId);
  return sampleEndedUnits(inputs, todayISO).map((x, k) => ({ unitId: x.u.id, unit: x.u.name, end: x.e.end, tenantName: x.e.tenantName, what: ENDED_CYCLE[(off + k) % ENDED_CYCLE.length] }));
}

// The sample's as-of date for these records, as for the joint venture's leases signed since purchase
// (lib/sampleVentures.js SAMPLE_VENTURE_AS_OF): the records do not depend on the day the sample is loaded, so the
// sample documents written from the fund (IC memos, broker models, the Yardi files) tie to it whenever it is loaded.
// A sample lease that ends after this date is shown as the rule says: vacant, with nothing recorded, until a person
// records what happened.
export const SAMPLE_ENDED_AS_OF = "2026-11-27";
export function withSampleEndedLeases(inputs, dealId, { todayISO }) {
  const asOf = todayISO && todayISO < SAMPLE_ENDED_AS_OF ? todayISO : SAMPLE_ENDED_AS_OF;
  const plan = sampleEndedPlan(dealId, inputs, asOf);
  if (!plan.length) return inputs;
  const market = (iso) => (Number(inputs.rentPerSF) || 0) * Math.pow(1 + (Number(inputs.annualRentEscalationPct) || 0) / 100, Math.max(0, monthsBetween(inputs.acquisitionDate, iso)) / 12);
  let cur = inputs;
  for (const p of plan) {
    const u = cur.units.find((x) => x.id === p.unitId);
    if (p.what === "V") {
      const r = recordMoveOut(cur, u.id, { date: p.end, tenantName: p.tenantName, reason: "expired", note: "Sample data: did not renew", by: SAMPLE_ENDED_BY, at: `${p.end}T12:00:00.000Z` });
      if (!r.error) cur = r.inputs;
      continue;
    }
    const renew = p.what === "R";
    const months = Math.max(12, Math.round(Number(u.newLeaseTerm) || 36));
    const gap = Math.max(1, Math.round(Number(u.downtimeBetweenLeases ?? inputs.downtimeBetweenLeases ?? 2) || 2));
    const start = renew ? addDays(p.end, 1) : `${addMonthsISO(addDays(p.end, 1), gap).slice(0, 8)}01`;
    const lease = {
      id: `${u.id}-e${(laterLeasesOf(u).length) + 1}`, kind: renew ? "renewal" : "new", tenantName: renew ? p.tenantName : newTenantName(p.unitId.replace(/^mtm-[a-z0-9]+-/, `${dealId}-`), u.name),
      start, end: addDays(addMonthsISO(start, months), -1), rentPSF: r2(market(start) * (renew ? 0.98 : 1)), escalationPct: Number(u.annualEscalationPct ?? inputs.annualRentEscalationPct ?? 3) || 0,
      freeMonths: renew ? Number(u.freeRentMonthsRenewal ?? 0) || 0 : Number(u.freeRentMonthsNew ?? inputs.freeRentMonthsNew ?? 1) || 0,
      tiPSF: renew ? Number(u.tiRenewalPSF ?? inputs.tiPerSFRenewal ?? 2) || 0 : Number(u.tiNewPSF ?? inputs.tiPerSFNew ?? 8) || 0,
      lcPct: renew ? Number(u.leasingCommissionRenewalPct ?? inputs.leasingCommissionRenewalPct ?? 2) : Number(u.leasingCommissionNewPct ?? inputs.leasingCommissionNewPct ?? 6),
      source: "Sample lease",
    };
    const r = addLaterLease(cur, u.id, lease, { by: SAMPLE_ENDED_BY, at: `${start < asOf ? start : asOf}T12:00:00.000Z`, source: "Sample lease" });
    if (!r.error) cur = r.inputs;
  }
  return cur;
}
