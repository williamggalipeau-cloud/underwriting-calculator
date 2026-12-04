// Sample data → Add sample prospects (user, 11/25, 1.1.2): a fictional leasing
// pipeline for every Model Fund I asset (Asset Management → Active Leasing):
//   - prospects on the vacant units, at different stages (inquiry to lease
//     out, one lost); some units have none, so the Dashboard's Vacant Units
//     shows what still needs a tenant;
//   - a renewal on each asset's next lease to expire, so every asset has a
//     pipeline;
//   - rent comps on the asset (they apply to whichever unit is being leased):
//     the asset's standard sample set, only where the asset has none;
//   - a fictional leasing manager on each asset (one unit has its own);
//   - a Vacant since date on each vacant unit that has none (30–300 days ago).
// Next steps fall over the coming weeks (some within 7 days, so they show in
// Actions Needed). Deterministic for a given asset and date. Earlier sample
// prospects are replaced; anything a user entered is kept.
import { makeProspect } from "@/lib/leasing";
import { sampleRentComps } from "@/lib/sampleComps";

export const SAMPLE_PROSPECT_PREFIX = "sample-lp-";
const SOURCE = "Sample (fictional)";
const TENANTS = ["Example Drone Works", "Sample Cabinetry LLC", "Fictional Marine Supply", "Placeholder Coffee Roasters", "Demo Fitness Equipment", "Model Signworks", "Test Brewing Co.", "Illustrative Auto Detailing", "Example Lighting Supply", "Sample Pet Products", "Fictional Print Shop", "Demo Solar Installers", "Placeholder Tile Distributors", "Model Bike Assembly", "Test Kitchen Commissary", "Illustrative Flooring Co.", "Example Medical Supply", "Sample Glass & Mirror", "Fictional HVAC Services", "Demo Event Rentals"];
const BROKERS = ["Example Realty Advisors", "Sample Commercial Brokers", "Fictional Industrial Partners", "Direct (no broker)"];
// Fictional leasing managers, one per asset (in turn); one unit is handled by another.
export const SAMPLE_LEASING_MANAGERS = ["Casey Morgan", "Riley Chen", "Avery Santos"];
const NEXT = {
  inquiry: ["Send the flyer and floor plan", "Schedule a tour"],
  tour: ["Second tour with the owner", "Follow up after the tour"],
  proposal: ["Counter on TI and free rent", "Send the revised proposal"],
  loi: ["Send the lease draft", "Credit review of financials"],
  leaseout: ["Comments back on the lease draft", "Lease out for signature"],
};
// Prospects on each vacant unit, by the unit's place in the fund (repeats).
const PATTERN = [["loi", "tour"], ["tour"], [], ["proposal", "inquiry", "lost"], ["leaseout"], ["inquiry"], [], ["tour", "proposal"], ["loi"], ["proposal"], [], ["inquiry", "tour"], []];

function rng(seedText) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r, a, b) => a + r() * (b - a);
const pick = (r, xs) => xs[Math.floor(r() * xs.length) % xs.length];
const r2 = (x) => Math.round(x * 100) / 100;
const addDays = (iso, k) => { const t = new Date(`${iso}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + Math.round(k)); return t.toISOString().slice(0, 10); };
const slug = (s) => String(s).replace(/\W+/g, "-").toLowerCase();
const asking = (inp, u) => Number(u.marketRentPSF) || Number(inp.rentPerSF) || Number(u.currentRentPSF) || 14;

// One asset's sample prospects and unit comps. start: the asset's first
// vacant unit's place in the fund (so the pattern runs across assets).
export function sampleLeasingFor(inp, { todayISO, start = 0 }) {
  const r = rng(`leasing:${inp.propertyName}:${todayISO}`);
  const units = inp.units ?? [];
  const vacant = units.filter((u) => u.leaseStatus !== "occupied");
  const prospects = [];
  let t = Math.floor(r() * TENANTS.length);
  vacant.forEach((u, i) => {
    const ask = asking(inp, u);
    PATTERN[(start + i) % PATTERN.length].forEach((stage, k) => {
      const tenant = TENANTS[t++ % TENANTS.length];
      const lost = stage === "lost";
      const far = ["proposal", "loi", "leaseout"].includes(stage);
      prospects.push(makeProspect({
        id: `${SAMPLE_PROSPECT_PREFIX}${slug(inp.propertyName)}-${slug(u.name || u.id)}-${k + 1}`,
        unitId: u.id, kind: "new", tenant, source: pick(r, ["Broker", "Broker", "Direct", "Sign call", "Website"]), broker: pick(r, BROKERS),
        stage, lostReason: lost ? "Chose a larger space elsewhere" : "",
        sf: Number(u.squareFeet) || null, askingRentPSF: r2(ask),
        proposedRentPSF: far || lost ? r2(ask * between(r, 0.95, 0.99)) : null,
        termMonths: pick(r, [36, 48, 60, 60, 63]), freeMonths: pick(r, [0, 1, 1, 2, 3]), tiPSF: Math.round(between(r, 2, 10)), escalationPct: 3.5,
        expectedStart: addDays(todayISO, between(r, 45, 120)),
        nextStep: lost ? "" : pick(r, NEXT[stage]), nextDate: lost ? "" : addDays(todayISO, between(r, 1, 21)),
        notes: "Fictional sample prospect.", createdAt: `${addDays(todayISO, -between(r, 10, 60))}T12:00:00.000Z`,
      }));
    });
  });
  // A renewal on the next lease to expire, so every asset has a pipeline.
  const next = units.filter((u) => u.leaseStatus === "occupied" && u.leaseEnd && u.leaseEnd >= todayISO).sort((a, b) => (a.leaseEnd < b.leaseEnd ? -1 : 1))[0];
  if (next) {
    prospects.push(makeProspect({
      id: `${SAMPLE_PROSPECT_PREFIX}${slug(inp.propertyName)}-${slug(next.name || next.id)}-renewal`,
      unitId: next.id, kind: "renewal", tenant: next.tenantName || "Existing tenant", source: "Existing tenant", broker: "",
      stage: pick(r, ["proposal", "inquiry", "tour"]), sf: Number(next.squareFeet) || null,
      askingRentPSF: r2(asking(inp, next)), proposedRentPSF: r2(asking(inp, next) * 0.97), termMonths: 60, freeMonths: 0, tiPSF: 2, escalationPct: 3.5,
      expectedStart: next.leaseEnd, nextStep: "Renewal proposal to the tenant", nextDate: addDays(todayISO, between(r, 3, 28)),
      notes: "Fictional sample renewal.", createdAt: `${addDays(todayISO, -20)}T12:00:00.000Z`,
    }));
  }
  return { prospects };
}

// A unit that was vacant at purchase has been vacant since the purchase at the latest.
const isISODate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x ?? ""));
const vacantAtPurchaseSince = (date, acquisitionDate) => (isISODate(acquisitionDate) && isISODate(date) && date > acquisitionDate ? acquisitionDate : date);
// The load step for a firm that already holds the sample (1.3.3.5.2, open list E43): on a unit that was vacant at
// purchase with no lease or move-out since, a "Vacant since" date later than the purchase becomes the purchase
// date. Only that field, only on such a unit; a second run changes nothing.
export function withSampleVacantSince(inputs) {
  const acq = inputs?.acquisitionDate;
  if (!isISODate(acq) || !Array.isArray(inputs?.units)) return inputs;
  let changed = false;
  const units = inputs.units.map((u) => {
    if (u.leaseStatus === "occupied" || (u.laterLeases ?? []).length || u.moveOut || !isISODate(u.vacantSince) || u.vacantSince <= acq) return u;
    changed = true;
    return { ...u, vacantSince: acq };
  });
  return changed ? { ...inputs, units } : inputs;
}
// { updates: { dealId: { leasingManager, leasing, units? } }, counts: { prospects, comps, assets } }.
export function addSampleLeasing(deals, { todayISO } = {}) {
  const updates = {};
  let start = 0, np = 0, nc = 0, k = 0;
  const sample = deals.filter((d) => d.id.startsWith("sample-deal-")).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  for (const d of sample) {
    const inp = d.inputs;
    const { prospects } = sampleLeasingFor(inp, { todayISO, start });
    start += (inp.units ?? []).filter((u) => u.leaseStatus !== "occupied").length;
    const cur = inp.leasing ?? {};
    // Rent comps belong to the asset (any unit being leased): the asset's
    // standard sample set (as Add sample comps), only when it has none with a rent.
    const added = (cur.comps ?? []).some((c) => Number(c.rentPSF) > 0) ? [] : sampleRentComps(inp, todayISO);
    // The asset's leasing manager (kept if set); Harbor Light's second vacant
    // unit goes to another manager, to show a unit-level assignment.
    const manager = String(inp.leasingManager ?? "").trim() || SAMPLE_LEASING_MANAGERS[k++ % SAMPLE_LEASING_MANAGERS.length];
    // Each vacant unit without a Vacant since date gets one (30 to 300 days ago).
    const vac = (inp.units ?? []).filter((u) => u.leaseStatus !== "occupied");
    const r = rng(`vacant:${inp.propertyName}:${todayISO}`);
    const patch = new Map();
    vac.forEach((u, i) => {
      const p = {};
      // 1.3.3.5.2 (open list E43): these units were vacant when the asset was bought (the rent roll is the
      // purchase day's), so a date after the purchase would say the unit emptied later: never after the purchase.
      if (!u.vacantSince) p.vacantSince = vacantAtPurchaseSince(addDays(todayISO, -Math.round(between(r, 30, 300))), inp.acquisitionDate);
      if (inp.propertyName === "Harbor Light Industrial" && i === 1 && !u.leasingManager) p.leasingManager = SAMPLE_LEASING_MANAGERS.find((m) => m !== manager);
      if (Object.keys(p).length) patch.set(u.id, p);
    });
    const units = patch.size ? (inp.units ?? []).map((u) => (patch.has(u.id) ? { ...u, ...patch.get(u.id) } : u)) : null;
    updates[d.id] = { leasingManager: manager, ...(units ? { units } : {}), leasing: {
      prospects: [], compMapping: null, ...cur,
      prospects: [...(cur.prospects ?? []).filter((p) => !String(p.id).startsWith(SAMPLE_PROSPECT_PREFIX)), ...prospects],
      comps: [...(cur.comps ?? []), ...added],
    } };
    np += prospects.length; nc += added.length;
  }
  return { updates, counts: { prospects: np, comps: nc, assets: Object.keys(updates).length } };
}

// 1.1.23: one prospect with fixed terms, on Airport Flex Park's first vacant
// unit, for the sample leasing documents (proposal, letter of intent, lease
// draft, approval memo, broker report). The prospects above change with the
// day they are added, so a document cannot be written for them; this one
// never changes, and everything in its documents is read from it.
export const SAMPLE_DOC_PROSPECT_ID = "sample-dlp-airport-flex-park-1";
export const SAMPLE_DOC_PROSPECT_DEAL = "sample-deal-1";
export function sampleDocProspect(inp, dealId) {
  if (dealId !== SAMPLE_DOC_PROSPECT_DEAL) return null;
  const u = (inp?.units ?? []).find((x) => x.leaseStatus !== "occupied");
  if (!u) return null;
  const ask = asking(inp, u);
  return makeProspect({
    id: SAMPLE_DOC_PROSPECT_ID, unitId: u.id, kind: "new", tenant: "Example Bike Works LLC", source: "Broker", broker: "Sample Commercial Brokers", stage: "leaseout",
    sf: Number(u.squareFeet) || null, askingRentPSF: r2(ask), proposedRentPSF: r2(ask * 0.98), termMonths: 60, freeMonths: 2, tiPSF: 6, escalationPct: 3,
    expectedStart: "2027-02-01", nextStep: "Lease out for signature", nextDate: "2026-12-15",
    notes: "Fictional sample prospect with documents (proposal, letter of intent, lease draft, approval memo).", createdAt: "2026-10-01T12:00:00.000Z",
  });
}
// Adds it where the asset does not have it (nothing else on the asset changes).
export function withSampleDocProspect(inp, dealId) {
  const p = sampleDocProspect(inp, dealId);
  if (!p || (inp.leasing?.prospects ?? []).some((x) => x.id === p.id)) return inp;
  return { ...inp, leasing: { prospects: [], comps: [], compMapping: null, ...(inp.leasing ?? {}), prospects: [...(inp.leasing?.prospects ?? []), p] } };
}
