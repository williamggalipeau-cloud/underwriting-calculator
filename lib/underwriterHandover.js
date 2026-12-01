// 1.2.4 (user, 11/30, question 7: "yes"): at closing, the detailed
// underwriting's rent roll becomes the asset's Rent Roll. Each unit of the
// build-up (lib/underwriterDetail.js) is written in the asset's own unit
// shape, with the lease it has (tenant, rent, dates, bumps, lease type) and
// the rollover assumptions of the Leasing sub-tab. Nothing is retyped.
//
// The asset's returns do not move: its NOI stays the year-by-year build-up it
// was underwritten on (inputs.noiByYear). The units are what the Rent Roll,
// Leases and the other unit tabs show and are kept up from.
import { DEFAULT_LEASING, monthsBetween } from "@/lib/underwriterDetail";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const TYPE = { nnn: "NNN", mg: "MG", gross: "Gross" };
const vacant = (u) => !(num(u.rentPSF) > 0) || !String(u.tenant ?? "").trim();

// detail: the underwriting's detail; inputs: the asset's inputs; closeISO: the
// closing date; blank(name, sf, inputs, occupied, monthsRemaining): the app's
// own blank unit (components/UnitRoll.jsx newUnit), so every field a unit
// carries is there.
export function assetUnitsFromDetail(detail, inputs, closeISO, blank) {
  const L = { ...DEFAULT_LEASING, ...(detail?.leasing ?? {}), renew: { ...DEFAULT_LEASING.renew, ...(detail?.leasing?.renew ?? {}) }, fresh: { ...DEFAULT_LEASING.fresh, ...(detail?.leasing?.fresh ?? {}) } };
  return (detail?.units ?? []).filter((u) => num(u.sf) > 0).map((u, i) => {
    const empty = vacant(u);
    const months = empty ? 0 : Math.max(1, monthsBetween(closeISO, u.expiry) + 1); // through the month it expires
    return {
      ...blank(u.name || `Unit ${i + 1}`, num(u.sf), inputs, !empty, months),
      id: `uw-${u.id}`,
      tenantName: empty ? "" : String(u.tenant).trim(),
      ...(!empty && u.sicCode ? { sicCode: String(u.sicCode) } : {}), // 1.2.6: the SIC code typed in the Underwriter goes with the tenant
      currentRentPSF: empty ? num(L.marketRentPSF) : num(u.rentPSF),
      ...(empty ? {} : { leaseStart: u.start || "", leaseEnd: u.expiry || "" }),
      annualEscalationPct: empty ? num(L.fresh.bumpPct) : num(u.bumpPct),
      leaseType: TYPE[empty ? L.newLeaseType : u.type] ?? "NNN",
      newLeaseTerm: Math.max(12, Math.round(num(L.fresh.termYears) * 12)),
      renewalProbabilityPct: num(L.renewalProbPct),
      downtimeBetweenLeases: num(L.fresh.downtimeMonths),
      freeRentMonthsNew: num(L.fresh.freeRentMonths),
      freeRentMonthsRenewal: num(L.renew.freeRentMonths),
      tiNewPSF: num(L.fresh.tiPSF),
      tiRenewalPSF: num(L.renew.tiPSF),
      leasingCommissionNewPct: num(L.fresh.lcPct),
      leasingCommissionRenewalPct: num(L.renew.lcPct),
      fromUnderwriting: true,
    };
  });
}

// The asset's inputs at closing: with the underwriting's rent roll, when it
// has one and the asset has no units of its own.
export function withUnderwrittenRentRoll(deal, closeISO, blank) {
  const d = deal?.quick?.detail;
  if (!d?.enabled || (deal.inputs?.units ?? []).length > 0) return deal;
  const units = assetUnitsFromDetail(d, deal.inputs, closeISO, blank);
  if (!units.length) return deal;
  const sf = units.reduce((s, u) => s + u.squareFeet, 0);
  return { ...deal, inputs: { ...deal.inputs, units, squareFootage: sf, unitCount: units.length } };
}
