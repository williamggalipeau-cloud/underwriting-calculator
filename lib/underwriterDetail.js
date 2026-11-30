// 1.2.3 (user, 11/30): the detailed Underwriter, part 1: the NOI built up
// from the property, its rent roll, the market leasing assumptions, the
// expenses, what tenants pay back (recoveries) and the property tax
// reassessed on the purchase price. Mockup: docs/mockups/underwriter_detail_*.
//
// It lives on the Underwriter's inputs as `detail`. `withDetail` runs the
// build-up and writes its result where both models already look (see
// lib/noiOverride.js): noiYear1, noiGrowthPct, noiByYear and
// leasingCostsByYear. Quick mode (one NOI and a growth rate) is unchanged.
//
// The arithmetic, month by month from the acquisition date:
//   - A lease in place pays its rent, stepped up by its bump on each
//     anniversary, through the month it expires.
//   - When a lease expires the space rolls on the blended assumptions (the
//     usual expected-value method): renewal probability p weights the
//     renewal and new-tenant columns for downtime, free rent, tenant
//     improvements, commission, term and bumps. The new rent is the market
//     rent of that month.
//   - A vacant unit leases on the new-tenant column in the month chosen.
//   - Recoveries: a NNN lease pays its share (its SF over the building's) of
//     the recoverable expenses; a modified gross lease pays its share of the
//     increase over its base year; a gross lease pays none. An optional cap
//     limits a lease's recovery to its first year's grown at the cap rate.
//   - Property taxes follow the seller's bill until the reassessment year,
//     then price × the tax rate, grown from there.
//   - General vacancy is taken on potential income, less the vacancy already
//     in the rent roll (so an empty bay is not counted twice).
// NOI here is before the property management fee, which both models take
// from the Underwriter's own fee setting, as they do in Quick mode.
import { impliedGrowthPct } from "@/lib/noiOverride";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? ""));
const ym = (iso) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
// Whole months from a to b by the calendar (the day is ignored).
export const monthsBetween = (a, b) => (isDate(a) && isDate(b) ? ym(b) - ym(a) : 0);

export const LEASE_TYPES = [["nnn", "NNN"], ["mg", "Modified gross"], ["gross", "Gross"]];
export const leaseTypeLabel = (k) => LEASE_TYPES.find(([v]) => v === k)?.[1] ?? "NNN";
export const DETAIL_TABS = [["summary", "Summary"], ["property", "Property"], ["rentroll", "Rent roll"], ["leasing", "Leasing"], ["expenses", "Expenses"], ["capital", "Capital"], ["debt", "Debt"], ["exit", "Exit"]];

let seq = 0;
const newId = (p) => `${p}-${Date.now().toString(36)}-${(++seq).toString(36)}`;
export const makeUnit = (o = {}) => ({ id: newId("du"), name: "", tenant: "", sf: null, rentPSF: null, start: "", expiry: "", bumpPct: 3, type: "nnn", capPct: null, ...o });
export const makeExpense = (o = {}) => ({ id: newId("dx"), name: "", annual: null, growthPct: 3, recoverable: true, kind: "other", ...o });

export const DEFAULT_LEASING = Object.freeze({
  marketRentPSF: null, marketGrowthPct: 3, generalVacancyPct: 5, renewalProbPct: 65, vacantLeaseUpMonth: 6, newLeaseType: "nnn",
  renew: { downtimeMonths: 0, freeRentMonths: 1, tiPSF: 2, lcPct: 2, termYears: 3, bumpPct: 3 },
  fresh: { downtimeMonths: 6, freeRentMonths: 3, tiPSF: 8, lcPct: 6, termYears: 5, bumpPct: 3 },
});
export const DEFAULT_TAX = Object.freeze({ reassess: false, ratePct: null, startYear: 1, growthPct: 2 });
// 1.2.4, part 2: the capital plan, the loan's structure and sizing tests, and the exit.
export const makeProject = (o = {}) => ({ id: newId("dp"), project: "", type: "Other", year: 1, budget: null, lenderFunded: true, notes: "", ...o });
export const DEFAULT_CAPITAL = Object.freeze({ projects: [], reservePSF: null });
export const DEFAULT_DEBT = Object.freeze({ rateType: "floating", fixedRatePct: null, ioYears: null, originationFeePct: null, minDscr: null, minDebtYieldPct: null });
export const DEFAULT_EXIT = Object.freeze({ forwardNoi: true, targetIrrPct: 10 });
export const newDetail = () => ({
  enabled: true, sellerNoi: null,
  property: { sf: null, yearBuilt: null, clearHeightFt: null, dockDoors: null, driveIns: null, landAcres: null, parkingSpaces: null, officePct: null },
  units: [],
  leasing: JSON.parse(JSON.stringify(DEFAULT_LEASING)),
  expenses: [makeExpense({ id: "dx-tax", name: "Property taxes", kind: "tax", growthPct: 2 }), makeExpense({ id: "dx-ins", name: "Insurance", kind: "insurance" }), makeExpense({ id: "dx-cam", name: "CAM and repairs" })],
  tax: { ...DEFAULT_TAX },
  capital: { projects: [], reservePSF: null },
  debt: { ...DEFAULT_DEBT },
  exit: { ...DEFAULT_EXIT },
});

const isVacant = (u) => !(num(u.rentPSF) > 0) || !String(u.tenant ?? "").trim();
const leasingOf = (d) => ({ ...DEFAULT_LEASING, ...(d?.leasing ?? {}), renew: { ...DEFAULT_LEASING.renew, ...(d?.leasing?.renew ?? {}) }, fresh: { ...DEFAULT_LEASING.fresh, ...(d?.leasing?.fresh ?? {}) } });

// The blended terms a space rolls on (p = renewal probability, 0 to 1).
export function blendedRoll(leasing, p) {
  const L = leasingOf({ leasing });
  const mix = (k) => p * num(L.renew[k]) + (1 - p) * num(L.fresh[k]);
  return { downtimeMonths: Math.round(mix("downtimeMonths")), freeRentMonths: mix("freeRentMonths"), tiPSF: mix("tiPSF"), lcPct: mix("lcPct"), termMonths: Math.max(12, Math.round(mix("termYears") * 12)), bumpPct: mix("bumpPct") };
}

// Each expense line's amount in a year (1 = the first year after closing).
export function expenseForYear(line, year, { price = 0, tax = DEFAULT_TAX } = {}) {
  const t = { ...DEFAULT_TAX, ...(tax ?? {}) };
  if (line.kind === "tax" && t.reassess && num(t.ratePct) > 0 && year >= Math.max(1, Math.round(num(t.startYear) || 1))) {
    return num(price) * (num(t.ratePct) / 100) * Math.pow(1 + num(t.growthPct) / 100, year - Math.max(1, Math.round(num(t.startYear) || 1)));
  }
  return num(line.annual) * Math.pow(1 + num(line.growthPct) / 100, year - 1);
}

// The property's facts that come from the rent roll (so they always agree with it).
export function propertyStats(detail, { asOf = "", acquisitionDate = "" } = {}) {
  const units = (detail?.units ?? []).filter((u) => num(u.sf) > 0);
  const rollSF = units.reduce((s, u) => s + num(u.sf), 0);
  const sf = rollSF || num(detail?.property?.sf);
  const leased = units.filter((u) => !isVacant(u));
  const leasedSF = leased.reduce((s, u) => s + num(u.sf), 0);
  const sizes = units.map((u) => num(u.sf));
  const rent = leased.reduce((s, u) => s + num(u.sf) * num(u.rentPSF), 0);
  const from = isDate(asOf) ? asOf : acquisitionDate;
  const walt = rent > 0 && isDate(from) ? leased.reduce((s, u) => s + num(u.sf) * num(u.rentPSF) * Math.max(0, isDate(u.expiry) ? monthsBetween(from, u.expiry) / 12 : 0), 0) / rent : null;
  return {
    sf, fromRentRoll: rollSF > 0, unitCount: units.length, vacantUnits: units.length - leased.length, minSF: sizes.length ? Math.min(...sizes) : null, maxSF: sizes.length ? Math.max(...sizes) : null, avgSF: sizes.length ? rollSF / sizes.length : null,
    leasedSF, vacantSF: rollSF - leasedSF, occupancyPct: rollSF > 0 ? (leasedSF / rollSF) * 100 : null, baseRent: rent, avgRentPSF: leasedSF > 0 ? rent / leasedSF : null, waltYears: walt,
  };
}

// The leases in place that expire in each calendar year.
export function rolloverByYear(detail) {
  const units = (detail?.units ?? []).filter((u) => num(u.sf) > 0 && !isVacant(u) && isDate(u.expiry));
  const total = (detail?.units ?? []).reduce((s, u) => s + num(u.sf), 0);
  const by = new Map();
  for (const u of units) { const y = u.expiry.slice(0, 4); by.set(y, [...(by.get(y) ?? []), u]); }
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([year, list]) => { const sf = list.reduce((s, u) => s + num(u.sf), 0); return { year, units: list.map((u) => u.name || u.tenant), sf, pct: total > 0 ? (sf / total) * 100 : 0, rent: list.reduce((s, u) => s + num(u.sf) * num(u.rentPSF), 0) }; });
}

// The build-up: one row a year for `years` years from the acquisition date.
export function detailSchedule(detail, { price = 0, acquisitionDate = "", years = 5 } = {}) {
  const L = leasingOf(detail);
  const units = (detail?.units ?? []).filter((u) => num(u.sf) > 0);
  const totalSF = units.reduce((s, u) => s + num(u.sf), 0) || num(detail?.property?.sf);
  const months = Math.max(1, Math.round(years)) * 12;
  const p = Math.min(1, Math.max(0, num(L.renewalProbPct) / 100));
  const market = (m) => num(L.marketRentPSF) * Math.pow(1 + num(L.marketGrowthPct) / 100, m / 12);
  const lines = detail?.expenses ?? [];
  const nYears = Math.max(1, Math.round(years));
  const expYear = Array.from({ length: nYears }, (_, i) => lines.map((x) => expenseForYear(x, i + 1, { price, tax: detail?.tax })));
  const recoverableYear = expYear.map((amts) => amts.reduce((s, a, k) => s + (lines[k].recoverable ? a : 0), 0));

  const rows = Array.from({ length: nYears }, (_, i) => ({ year: i + 1, baseRent: 0, freeRent: 0, recoveries: 0, vacancyAtMarket: 0, generalVacancy: 0, egi: 0, expenses: expYear[i], opex: expYear[i].reduce((s, a) => s + a, 0), noi: 0, ti: 0, lc: 0, leasingCosts: 0, occupiedSFMonths: 0, occupancyPct: null }));

  for (const u of units) {
    const sf = num(u.sf), share = totalSF > 0 ? sf / totalSF : 0;
    // The leases this unit will have: [{ from, to (months, inclusive), rentPSF, bumpPct, anniv0, freeMonths, type, capPct, first }]
    const leases = [];
    let cursor = 0; // the next month with no lease
    const roll = (startAfter, blend, type) => { // a new lease from the first month after the downtime
      const b = blend;
      const from = startAfter + b.downtimeMonths;
      if (from >= months) return months;
      const rent0 = market(from);
      let total = 0;
      for (let k = 0; k < b.termMonths; k++) total += (sf * rent0 * Math.pow(1 + b.bumpPct / 100, Math.floor(k / 12))) / 12;
      leases.push({ from, to: from + b.termMonths - 1, rentPSF: rent0, bumpPct: b.bumpPct, anniv0: 0, freeMonths: b.freeRentMonths, type, capPct: null, ti: sf * b.tiPSF, lc: total * (b.lcPct / 100) });
      return from + b.termMonths;
    };
    if (isVacant(u)) {
      cursor = roll(Math.max(0, Math.round(num(L.vacantLeaseUpMonth))), { ...blendedRoll(L, 0), downtimeMonths: 0 }, L.newLeaseType || "nnn");
    } else {
      const last = isDate(u.expiry) && isDate(acquisitionDate) ? monthsBetween(acquisitionDate, u.expiry) : months - 1; // no expiry typed: in place for the whole period
      const s0 = isDate(u.start) && isDate(acquisitionDate) ? Math.max(0, monthsBetween(u.start, acquisitionDate)) : 0;
      if (last >= 0) leases.push({ from: 0, to: last, rentPSF: num(u.rentPSF), bumpPct: num(u.bumpPct), anniv0: s0, freeMonths: 0, type: u.type || "nnn", capPct: u.capPct, ti: 0, lc: 0, inPlace: true });
      cursor = Math.max(0, last + 1);
    }
    const blend = blendedRoll(L, p);
    while (cursor < months) cursor = roll(cursor, blend, L.newLeaseType || u.type || "nnn");

    const leaseAt = (m) => leases.find((x) => m >= x.from && m <= x.to);
    for (let m = 0; m < months; m++) {
      const y = Math.floor(m / 12), row = rows[y];
      const lease = leaseAt(m);
      if (!lease) { row.vacancyAtMarket += (sf * market(m)) / 12; continue; }
      const k = m - lease.from;
      const steps = Math.floor((lease.anniv0 + k) / 12) - Math.floor(lease.anniv0 / 12);
      const rent = (sf * lease.rentPSF * Math.pow(1 + lease.bumpPct / 100, steps)) / 12;
      row.baseRent += rent;
      if (k < lease.freeMonths) row.freeRent += rent * Math.min(1, lease.freeMonths - k);
      if (k === 0 && !lease.inPlace) { row.ti += lease.ti; row.lc += lease.lc; }
      row.occupiedSFMonths += sf;
      // Recoveries
      const firstYear = Math.floor(lease.from / 12);
      let rec = 0;
      if (lease.type === "nnn") rec = (share * recoverableYear[y]) / 12;
      else if (lease.type === "mg") rec = (share * Math.max(0, recoverableYear[y] - recoverableYear[firstYear])) / 12;
      if (rec > 0 && num(lease.capPct) > 0) rec = Math.min(rec, ((share * recoverableYear[firstYear]) / 12) * Math.pow(1 + num(lease.capPct) / 100, y - firstYear));
      row.recoveries += rec;
    }
  }
  for (const row of rows) {
    const potential = row.baseRent + row.recoveries + row.vacancyAtMarket;
    row.generalVacancy = Math.max(0, (num(L.generalVacancyPct) / 100) * potential - row.vacancyAtMarket);
    row.egi = row.baseRent - row.freeRent + row.recoveries - row.generalVacancy;
    row.noi = row.egi - row.opex;
    row.leasingCosts = row.ti + row.lc;
    row.occupancyPct = totalSF > 0 ? (row.occupiedSFMonths / (totalSF * 12)) * 100 : null;
  }
  return { years: rows, totalSF, lines: lines.map((x) => ({ id: x.id, name: x.name, recoverable: !!x.recoverable, kind: x.kind })) };
}

// 1.2.4: what the Capital, Debt and Exit sub-tabs add to the Underwriter's
// model, or null in Quick mode (and every figure is then as it was). A deal
// detailed in 1.2.3 has none of the three and reads as before: the single
// capital budget, a floating loan at the loan-to-value, the sale on the final
// year's NOI.
//   - Capital: each project in the year it is done. The budget the model uses
//     is the list's total; the lender-funded projects are held back inside
//     the loan and drawn evenly through their year. The projects are written
//     in the asset model's own shape (lib/capitalProjects.js), so the Asset
//     Business Plan carries the same list.
//   - A capital reserve ($ / SF a year) comes out of cash flow below NOI.
//   - Debt: floating (SOFR, a cap and a spread, as Quick) or a fixed rate;
//     years of interest-only before the amortization; an origination fee; and
//     the loan sized to the smallest of loan-to-value, a minimum debt service
//     coverage and a minimum debt yield, on the Year 1 NOI.
//   - Exit: the exit cap on the NOI of the year after the sale (forward), or
//     on the final year's as in Quick.
export function detailTerms(q) {
  const d = q?.detail;
  if (!d?.enabled) return null;
  const list = (d.capital?.projects ?? []).filter((p) => num(p.budget) > 0);
  const projects = list.map((p) => { const year = Math.max(1, Math.round(num(p.year)) || 1); return { id: p.id, project: p.project || "Capital project", type: p.type || "Other", scope: p.notes ?? "", budget: num(p.budget), startMonth: (year - 1) * 12 + 1, months: 12, expectedReturn: "", lenderFunded: p.lenderFunded !== false, uw: true }; });
  const capex = projects.reduce((s, p) => s + p.budget, 0);
  const sf = propertyStats(d).sf || num(q.sf);
  const debt = d.debt ?? {};
  const io = debt.ioYears === null || debt.ioYears === undefined || debt.ioYears === "" ? null : Math.max(0, Math.round(num(debt.ioYears)));
  return {
    projects, hasProjects: projects.length > 0, capex, lenderCapex: projects.reduce((s, p) => s + (p.lenderFunded ? p.budget : 0), 0),
    reservePSF: num(d.capital?.reservePSF), reserveSF: sf, reserveAnnual: num(d.capital?.reservePSF) * sf,
    rateType: debt.rateType === "fixed" && num(debt.fixedRatePct) > 0 ? "fixed" : "floating", fixedRatePct: num(debt.fixedRatePct),
    ioYears: io, originationFeePct: Math.max(0, num(debt.originationFeePct)), minDscr: Math.max(0, num(debt.minDscr)), minDebtYieldPct: Math.max(0, num(debt.minDebtYieldPct)),
    forwardExit: !!d.exit?.forwardNoi, targetIrrPct: num(d.exit?.targetIrrPct) || 10,
  };
}

// Break-even occupancy of a year: the share of the building's potential income
// (every square foot paying, in place or at market, with its recoveries)
// needed to cover the operating expenses, the property management fee and the
// debt service.
export function breakEvenOccupancy(row, { pmFee = 0, debtService = 0 } = {}) {
  const potential = num(row?.baseRent) + num(row?.recoveries) + num(row?.vacancyAtMarket);
  return potential > 0 ? ((num(row?.opex) + num(pmFee) + num(debtService)) / potential) * 100 : null;
}

// Enough to build a NOI from: a rent roll with at least one paying lease.
export const detailReady = (detail) => !!detail?.enabled && (detail.units ?? []).some((u) => num(u.sf) > 0 && !isVacant(u));

// The Underwriter's inputs with the build-up written where the models read
// it. Run after every change while Detailed is on.
export function withDetail(q) {
  const d = q?.detail;
  if (!d?.enabled) {
    if (!Array.isArray(q?.noiByYear) && !Array.isArray(q?.leasingCostsByYear)) return q;
    const { noiByYear: _a, noiByYearGrowthPct: _b, leasingCostsByYear: _c, ...rest } = q; // eslint-disable-line no-unused-vars
    // Back to Quick: the NOI and growth typed before Detailed was switched on.
    return { ...rest, ...(d?.quickNoiYear1 != null ? { noiYear1: d.quickNoiYear1, noiGrowthPct: d.quickNoiGrowthPct ?? rest.noiGrowthPct } : {}) };
  }
  if (!detailReady(d)) {
    if (!Array.isArray(q.noiByYear)) return q;
    const { noiByYear: _a, noiByYearGrowthPct: _b, leasingCostsByYear: _c, ...rest } = q; // eslint-disable-line no-unused-vars
    return rest;
  }
  const hold = Math.max(1, Math.round(num(q.holdYears)));
  // 1.2.4: with the exit on forward NOI the build-up runs one year past the sale (the buyer's first year).
  const fwd = d.exit?.forwardNoi ? 1 : 0;
  const s = detailSchedule(d, { price: q.purchasePrice, acquisitionDate: q.acquisitionDate, years: hold + fwd });
  const noiByYear = s.years.map((r) => Math.round(r.noi));
  const g0 = impliedGrowthPct(noiByYear.slice(0, hold)); // the growth over the hold, as before
  return { ...q, noiYear1: noiByYear[0], noiGrowthPct: g0, noiByYear, noiByYearGrowthPct: g0, leasingCostsByYear: s.years.slice(0, hold).map((r) => Math.round(r.leasingCosts)) };
}

// Switch Detailed on (keeping what was typed in Quick, to go back to) or off.
export function setDetailEnabled(q, on) {
  const d = q?.detail ?? newDetail();
  const next = on
    ? { ...d, enabled: true, ...(d.quickNoiYear1 == null && !Array.isArray(q.noiByYear) ? { quickNoiYear1: q.noiYear1, quickNoiGrowthPct: q.noiGrowthPct } : {}), ...(d.sellerNoi == null && !Array.isArray(q.noiByYear) ? { sellerNoi: q.noiYear1 } : {}) }
    : { ...d, enabled: false };
  return withDetail({ ...q, detail: next });
}
