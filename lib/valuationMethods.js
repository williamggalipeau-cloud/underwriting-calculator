// 1.2.11 (user, 12/1): a value worked out by the app, by a method the person
// chooses: discounted cash flow, initial yield, term and reversion, hardcore.
// 1.2.15 (user, 12/1: "Clearly label that DCF (10yr) and the existing one DCF
// (Remaining Hold)"): two discounted cash flows. The one from 1.2.11 keeps its
// id ("dcf") and its figures and is named DCF (Remaining Hold); DCF (10yr)
// ("dcf10") discounts ten years from the date valued.
//
// This is an ADDITION beside the valuation rules (lib/valuations.js), not a
// change to them (user, 12/1: "this should be an addition - I don't want to
// completely revamp the existing logic"):
//   - nothing here is read by assetValuation, fundValuation, NAV or any return;
//   - nothing here writes to the rent roll, a lease or the business plan;
//   - an appraiser's value is never changed. A worked value reaches the value
//     carried only when the person presses "Use for Q1/Q3" on the Valuation
//     screen, which enters it as that quarter's internal value through the
//     entry the screen has always had (markFromWorked below). Q2 and Q4 stay the
//     independent appraisal: usableQuarter refuses them.
//
// No method makes a projection of its own. Each reads income the app holds:
//   dcf       the Cash Flow tab's cash flows before debt (lib/cashFlowStatement.js)
//   dcf10     the same underwriting run on past the plan's sale date: the years
//             it shares with the plan are the Cash Flow tab's own, to the dollar
//   initial   one year of NOI: the plan's (the Valuation screen's forward NOI)
//             and, where actuals are entered, the actual NOI
//   term      today's rent roll: each lease's rent until it ends, then market rent
//   hardcore  the same rent roll, cut the other way: passing rent for ever,
//             plus the uplift to market rent from the lease end
import { capexUndrawnAt, underwrite } from "@/lib/calculations";
import { buildCashFlowStatement } from "@/lib/cashFlowStatement";
import { actualNoi } from "@/lib/assetMedia";
import { unitsToday } from "@/lib/leaseHistory";
import { monthsHeld } from "@/lib/fundTimeline";
import { writeXlsx } from "@/lib/xlsx";

export const METHODS = [
  // The user, 12/1, on the mockup: "10 year is the start, followed by Remaining Hold and the other methods in the order they are in."
  // and: "Assets should show all figures. the 10 year DCF should just be atop of the list." So this is the order shown; the
  // 1.2.39 (user, 12/3: "valuation should default to 10DCF"): an asset with no method chosen now starts on DCF (10yr)
  // (DEFAULT_METHOD). A method the person chose stays, and a value already carried from a method keeps the method it used.
  // The ten-year DCF is how most buyers value a value-add asset: the first years' cash flows are uneven while the asset is
  // repositioned, and ten years looks through them. It is a valuation convention, not a plan to hold for ten years.
  { id: "dcf10", label: "DCF (10yr)", note: "Ten years from the date valued, then a sale: how most buyers value it" },
  { id: "dcf", label: "DCF (Remaining Hold)", note: "The business plan's remaining years, then its sale" },
  { id: "initial", label: "Initial yield", note: "Direct cap: one year of NOI ÷ yield" },
  { id: "term", label: "Term and reversion", note: "Passing rent for the term, then market rent" },
  { id: "hardcore", label: "Hardcore", note: "Layer method: passing rent for ever, plus the uplift" },
];
export const METHOD_IDS = METHODS.map((m) => m.id);
export const DEFAULT_METHOD = "dcf10";
export const methodLabel = (id) => METHODS.find((m) => m.id === id)?.label ?? "";
// A method's name inside a sentence: lower case, except a name that starts with an abbreviation.
export const methodWords = (id) => { const l = methodLabel(id); return /^DCF\b/.test(l) ? l : l.toLowerCase(); };
export const DCF10_YEARS = 10;
// The rates a method uses, in the order the screen asks for them.
export const RATE_FIELDS = {
  dcf: [{ key: "discountRatePct", label: "Discount rate" }, { key: "exitCapPct", label: "Exit cap rate" }],
  // One discount rate for both discounted cash flows, so they stay comparable; the sale at year 10 has its own cap rate.
  dcf10: [{ key: "discountRatePct", label: "Discount rate" }, { key: "terminalCapPct", label: "Cap rate at year 10" }],
  initial: [{ key: "initialYieldPct", label: "Initial yield" }],
  term: [{ key: "termYieldPct", label: "Term yield" }, { key: "reversionYieldPct", label: "Reversion yield" }],
  hardcore: [{ key: "hardcoreYieldPct", label: "Hardcore yield" }, { key: "topSliceYieldPct", label: "Top slice yield" }],
};
export const SETTING_KEYS = ["discountRatePct", "exitCapPct", "terminalCapPct", "initialYieldPct", "termYieldPct", "reversionYieldPct", "hardcoreYieldPct", "topSliceYieldPct", "costPct", "buyersCostsPct"];

const num = (v) => (v === "" || v == null ? NaN : Number(v));
const pos = (v) => isFinite(num(v)) && num(v) > 0;
const r2 = (n) => Math.round(n * 100) / 100;
const r1 = (n) => Math.round(n * 10) / 10;
const DAY = 86400000;
const yearsBetween = (a, b) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY / 365.25;
// Years' purchase: what $1 a year for n years is worth today at yield y (a decimal).
export const yearsPurchase = (y, n) => (n <= 0 ? 0 : y > 0 ? (1 - Math.pow(1 + y, -n)) / y : n);
export const presentValue = (y, n) => Math.pow(1 + y, -Math.max(0, n));

// ── What the asset itself supplies ──
// deal: a fund deal ({ id, inputs }); acq: its acquisition date as the
// Valuation screen reads it; asOf: the date valued (today, or a quarter end).
export function methodBasis(deal, { asOf, acq }) {
  const inputs = deal.inputs ?? {};
  const results = underwrite(inputs);
  const statement = buildCashFlowStatement(inputs, results);
  const cfs = results.annualCashFlows;
  const hold = cfs.length;
  const months = Math.max(0, monthsHeld(acq, asOf));
  const elapsed = months / 12; // years of the plan already behind us
  // The hold year the date falls in (1-based), as lib/valuations.js counts it for its forward NOI.
  const year = Math.min(hold, Math.floor(elapsed + 1e-9) + 1);
  const planNoi = cfs[year - 1]?.noi ?? NaN;
  const last = cfs[hold - 1] ?? {};
  // Market rent on the date: the asset's market rent, grown as the underwriting grows it (lib/calculations.js).
  const marketRentPSF = (Number(inputs.rentPerSF) || 0) * Math.pow(1 + (Number(inputs.annualRentEscalationPct) || 0) / 100, Math.floor(months) / 12);
  const planCapPct = Number(inputs.exitCapRatePct) || NaN;
  const sold = Number(inputs.realizedSalePrice) > 0;
  return {
    inputs, results, statement, cfs, hold, months, elapsed, year, planNoi, marketRentPSF, planCapPct, sold, asOf, acq,
    sf: Number(inputs.squareFootage) || 0,
    units: Array.isArray(inputs.units) && inputs.units.length ? unitsToday(inputs, asOf) : [],
    actual: actualNoi(inputs, asOf),
    undrawn: capexUndrawnAt(results, months),
    // The NOI the plan sells on, whatever cap rate the sale is then priced at.
    exitNoi: isFinite(planCapPct) ? results.returns.exitValue * (planCapPct / 100) : NaN,
    sellingCostsPct: Number(results.returns.sellingCostsPct) || 0,
    // What the owner bears and the vacancy the plan allows, as a share of gross rent in the plan's last year.
    planCostPct: last.grossRevenue > 0 ? r1(((last.grossRevenue - last.noi) / last.grossRevenue) * 100) : 0,
    planIrrPct: statement.unlevered.irr, // the plan's own return before debt (Cash Flow tab), shown for comparison
    growthPct: Math.max(0, Number(inputs.annualRentEscalationPct) || 0),
  };
}

// 1.2.15: the same underwriting carried on for ten years from the date (and
// one year more, for the NOI the sale at year 10 is priced on). Nothing but
// the hold period changes, so each year the plan also holds is the same line
// as the Cash Flow tab's (tests/node/dcf1215.test.cjs fails if one differs).
// Worked once per basis, and only when a ten-year value is asked for.
const EXTENDED = new WeakMap();
export function extendedPlan(b) {
  if (EXTENDED.has(b)) return EXTENDED.get(b);
  const years = Math.ceil(b.elapsed + DCF10_YEARS - 1e-9) + 1;
  const inputs = { ...b.inputs, holdPeriodYears: years };
  const results = underwrite(inputs);
  const out = { years, results, statement: buildCashFlowStatement(inputs, results), cfs: results.annualCashFlows };
  EXTENDED.set(b, out);
  return out;
}

// Where each rate starts when the person has not set it (the user's choice 4,
// 12/1: "A new asset starts from its last appraisal's cap rate and its
// business plan's exit cap rate"). row: the asset's latest valuation row
// (lib/valuations.js); appraisalRow: the row of the quarter its last appraisal
// was entered for. With no appraisal yet, the cap rate the value carried implies.
export function methodDefaults(basis, row = null, appraisalRow = null) {
  const appr = row?.lastAppraisal ?? null;
  // The last appraisal's cap rate: the one entered with it, else the one its value implies on the plan's NOI.
  const apprCap = pos(appr?.capRate) ? Number(appr.capRate) : pos(appraisalRow?.impliedCap) ? Number(appraisalRow.impliedCap) : NaN;
  const cap = isFinite(apprCap) ? apprCap : pos(row?.impliedCap) ? Number(row.impliedCap) : basis.planCapPct;
  const exitCap = isFinite(basis.planCapPct) ? basis.planCapPct : cap;
  return {
    method: DEFAULT_METHOD,
    initialYieldPct: r2(cap), termYieldPct: r2(cap), hardcoreYieldPct: r2(cap),
    reversionYieldPct: r2(exitCap), topSliceYieldPct: r2(exitCap), exitCapPct: r2(exitCap),
    terminalCapPct: r2(exitCap), // the sale at year 10 starts at the plan's exit cap rate; a spread for an older building is the person's to add
    // A cap rate is a discount rate less growth, so the discount rate starts at the plan's exit cap rate plus the plan's rent growth.
    discountRatePct: r2(exitCap + basis.growthPct),
    costPct: basis.planCostPct,
    buyersCostsPct: 0,
  };
}
// The person's settings on the asset (inputs.valueMethod), each one falling back to where it starts.
export function methodSettings(inputs, defaults) {
  const saved = inputs?.valueMethod ?? {};
  const out = { ...defaults, method: METHOD_IDS.includes(saved.method) ? saved.method : defaults.method };
  for (const k of SETTING_KEYS) {
    const v = num(saved[k]);
    if (isFinite(v) && (k === "costPct" || k === "buyersCostsPct" ? v >= 0 && v < 100 : v > 0 && v < 100)) out[k] = v;
  }
  return out;
}
// A change to one setting, as it is saved on the asset: a value equal to where it starts is not kept.
export function withSetting(inputs, key, value, defaults) {
  const next = { ...(inputs?.valueMethod ?? {}) };
  const v = key === "method" ? value : num(value);
  if (key === "method" ? !METHOD_IDS.includes(v) || v === defaults.method : !isFinite(v) || v === defaults[key]) delete next[key];
  else next[key] = v;
  const out = { ...inputs };
  if (Object.keys(next).length) out.valueMethod = next; else delete out.valueMethod;
  return out;
}

const net = (gross, s) => (s.buyersCostsPct > 0 ? gross / (1 + s.buyersCostsPct / 100) : gross);
const done = (b, s, id, gross, extra) => {
  const value = net(gross, s);
  return { id, label: methodLabel(id), available: isFinite(value) && value > 0, value, gross, buyersCosts: gross - value, psf: b.sf > 0 ? value / b.sf : NaN, ...extra };
};
const none = (id, why) => ({ id, label: methodLabel(id), available: false, why, value: NaN, gross: NaN, buyersCosts: 0, psf: NaN });

// ── Discounted cash flow ──
// Each remaining year of the plan: the Cash Flow tab's cash flow before debt
// (the part of the current year still to come), put back to the date at the
// discount rate; less the capital budget not yet drawn; plus the sale at the
// end of the plan, on the plan's exit NOI at the exit cap rate, less selling
// costs at the plan's rate.
export function dcfValue(b, s) {
  if (b.sold) return none("dcf", "This asset has been sold.");
  if (!(b.hold > 0) || b.elapsed >= b.hold) return none("dcf", "The business plan's hold period has ended, so there are no cash flows left to discount.");
  const d = s.discountRatePct / 100;
  const rows = [];
  for (let y = b.year; y <= b.hold; y++) {
    const share = Math.min(1, y - b.elapsed);
    const years = y - b.elapsed;
    const line = b.statement.rows[y - 1];
    const cashFlow = line.unleveredOp * share;
    rows.push({ year: y, share, monthsLeft: Math.round(share * 12), noi: line.noi * share, cashFlow, years, pv: cashFlow * presentValue(d, years) });
  }
  const saleYears = b.hold - b.elapsed;
  const saleGross = b.exitNoi / (s.exitCapPct / 100);
  const saleCosts = saleGross * (b.sellingCostsPct / 100);
  const sale = { noi: b.exitNoi, capPct: s.exitCapPct, gross: saleGross, costs: saleCosts, net: saleGross - saleCosts, years: saleYears, pv: (saleGross - saleCosts) * presentValue(d, saleYears) };
  const flows = rows.reduce((t, r) => t + r.pv, 0);
  const gross = flows + sale.pv - b.undrawn;
  return done(b, s, "dcf", gross, { rows, sale, flowsPv: flows, undrawn: b.undrawn, salePct: gross > 0 ? (sale.pv / gross) * 100 : NaN, rates: { discountRatePct: s.discountRatePct, exitCapPct: s.exitCapPct } });
}

// ── Discounted cash flow, ten years ──
// Ten years from the date valued, whatever is left of the plan: each year's
// cash flow before debt (the part of it inside the ten years), put back to the
// date at the discount rate; less the capital budget not yet drawn; plus a
// sale at the end of year 10 on the NOI of the 12 months that follow, at the
// cap rate for year 10, less selling costs at the plan's rate. The years past
// the plan's sale date are the same underwriting carried on (extendedPlan).
export function dcf10Value(b, s) {
  if (b.sold) return none("dcf10", "This asset has been sold.");
  if (!(b.hold > 0)) return none("dcf10", "The asset has no business plan to project from.");
  const x = extendedPlan(b), d = s.discountRatePct / 100, end = b.elapsed + DCF10_YEARS;
  const rows = [];
  for (let y = Math.floor(b.elapsed + 1e-9) + 1; y - 1 < end - 1e-9; y++) {
    const from = Math.max(y - 1, b.elapsed), to = Math.min(y, end), share = to - from, years = to - b.elapsed;
    const line = x.statement.rows[y - 1];
    const cashFlow = line.unleveredOp * share;
    rows.push({ year: y, share, months: Math.round(share * 12), noi: line.noi * share, cashFlow, years, pv: cashFlow * presentValue(d, years), inPlan: y <= b.hold });
  }
  // The 12 months after the ten years: what is left of the year the tenth year ends in, and the start of the next.
  const yEnd = Math.floor(end + 1e-9), part = end - yEnd;
  const noi = (x.cfs[yEnd]?.noi ?? NaN) * (1 - part) + (part > 1e-9 ? (x.cfs[yEnd + 1]?.noi ?? x.cfs[yEnd]?.noi ?? NaN) * part : 0);
  const saleGross = noi / (s.terminalCapPct / 100);
  const saleCosts = saleGross * (b.sellingCostsPct / 100);
  const sale = { noi, capPct: s.terminalCapPct, gross: saleGross, costs: saleCosts, net: saleGross - saleCosts, years: DCF10_YEARS, pv: (saleGross - saleCosts) * presentValue(d, DCF10_YEARS) };
  const flows = rows.reduce((t, r) => t + r.pv, 0);
  const gross = flows + sale.pv - b.undrawn;
  return done(b, s, "dcf10", gross, { rows, sale, flowsPv: flows, undrawn: b.undrawn, salePct: gross > 0 ? (sale.pv / gross) * 100 : NaN, rates: { discountRatePct: s.discountRatePct, terminalCapPct: s.terminalCapPct } });
}

// ── Initial yield (direct cap) ──
// One year of NOI ÷ the yield. On the plan's NOI (the same forward NOI the
// Valuation screen's implied cap rate uses) and, where actual NOI is entered,
// on that too (user, 12/1: plan, actual to date and the methods are three
// different readings; the gap between the first two is information).
export function initialYieldValue(b, s) {
  if (!(b.planNoi > 0)) return none("initial", "The business plan has no NOI for this year.");
  const y = s.initialYieldPct / 100;
  const gross = b.planNoi / y;
  const onActual = b.actual.months > 0 && b.actual.noi > 0 ? net(b.actual.noi / y, s) : NaN;
  return done(b, s, "initial", gross, { noi: b.planNoi, planYear: b.year, actualNoi: b.actual.months > 0 ? b.actual.noi : NaN, actualMonths: b.actual.months, actualFrom: b.actual.from, actualTo: b.actual.to, onActual, rates: { initialYieldPct: s.initialYieldPct } });
}

// ── The rent roll, lease by lease, for the two capitalisation methods ──
// passing: the lease's rent today, net of the owner's costs; market: market
// rent net of the same; years: what is left of the lease. A lease that has
// ended and holds over reverts at once. A vacant unit earns nothing until it
// is let: market rent starts after the unit's own downtime between leases.
export function leaseLines(b, s) {
  const k = 1 - s.costPct / 100;
  return b.units.map((u) => {
    const sf = Number(u.squareFeet) || 0;
    const occupied = u.leaseStatus === "occupied";
    const asking = !occupied && Number(u.currentRentPSF) > 0 ? Number(u.currentRentPSF) : NaN;
    const marketPSF = isFinite(asking) ? asking : b.marketRentPSF;
    const years = occupied
      ? Math.max(0, u.leaseEnd ? yearsBetween(b.asOf, u.leaseEnd) : 0)
      : Math.max(0, Number(u.downtimeBetweenLeases ?? b.inputs.downtimeBetweenLeases) || 0) / 12;
    return { unit: u.name ?? "", tenant: occupied ? u.tenantName || "" : "Vacant", occupied, sf, rentPSF: occupied ? Number(u.currentRentPSF) || 0 : 0, marketPSF, leaseEnd: occupied ? u.leaseEnd || "" : "", years, passing: occupied ? sf * (Number(u.currentRentPSF) || 0) * k : 0, market: sf * marketPSF * k };
  });
}
const rollTotals = (lines) => {
  const sum = (f) => lines.reduce((t, l) => t + f(l), 0);
  const leasedSF = sum((l) => (l.occupied ? l.sf : 0)), sf = sum((l) => l.sf);
  return {
    passing: sum((l) => l.passing), market: sum((l) => l.market), sf, leasedSF,
    passingPSF: leasedSF > 0 ? sum((l) => (l.occupied ? l.sf * l.rentPSF : 0)) / leasedSF : NaN,
    marketPSF: sf > 0 ? sum((l) => l.sf * l.marketPSF) / sf : NaN,
    // Average years left, weighted by passing rent.
    termYears: sum((l) => l.passing) > 0 ? sum((l) => l.passing * l.years) / sum((l) => l.passing) : 0,
  };
};
const termOf = (lines, ty, ry) => lines.map((l) => ({ ...l, term: l.passing * yearsPurchase(ty, l.years), reversion: ry > 0 ? (l.market / ry) * presentValue(ry, l.years) : NaN }));
// The single yield that gives the same value when used for both the term and the reversion.
export function equivalentYieldPct(lines, value) {
  if (!(value > 0) || !lines.length) return NaN;
  const at = (y) => termOf(lines, y, y).reduce((t, l) => t + l.term + l.reversion, 0);
  let lo = 0.0005, hi = 0.6;
  if (at(lo) < value || at(hi) > value) return NaN;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (at(mid) > value) lo = mid; else hi = mid; }
  return ((lo + hi) / 2) * 100;
}
const yieldsOf = (lines, totals, gross) => ({
  initialPct: gross > 0 ? (totals.passing / gross) * 100 : NaN,
  reversionaryPct: gross > 0 ? (totals.market / gross) * 100 : NaN,
  equivalentPct: equivalentYieldPct(lines, gross),
});

// ── Term and reversion ──
// Each lease: its net passing rent for the years it has left, at the term
// yield; then net market rent for ever, at the reversion yield, put back to
// the date.
export function termReversionValue(b, s) {
  if (!b.units.length) return none("term", "This method reads the rent roll, and this asset has no units entered.");
  const lines = termOf(leaseLines(b, s), s.termYieldPct / 100, s.reversionYieldPct / 100);
  const totals = rollTotals(lines);
  const term = lines.reduce((t, l) => t + l.term, 0), reversion = lines.reduce((t, l) => t + l.reversion, 0);
  const gross = term + reversion;
  return done(b, s, "term", gross, { lines, totals, term, reversion, yields: yieldsOf(lines, totals, gross), rates: { termYieldPct: s.termYieldPct, reversionYieldPct: s.reversionYieldPct } });
}

// ── Hardcore (layer) ──
// Each lease: the rent that is there today and after the lease end (the lower
// of passing and market rent) for ever, at the hardcore yield; plus the top
// slice at its own yield: the uplift to market rent, for ever from the lease
// end, or, where the unit is let above market, the overage for the lease term only.
export function hardcoreValue(b, s) {
  if (!b.units.length) return none("hardcore", "This method reads the rent roll, and this asset has no units entered.");
  const hy = s.hardcoreYieldPct / 100, ty = s.topSliceYieldPct / 100;
  const lines = leaseLines(b, s).map((l) => {
    const over = l.passing > l.market;
    const core = (over ? l.market : l.passing) / hy;
    const top = over ? (l.passing - l.market) * yearsPurchase(ty, l.years) : ((l.market - l.passing) / ty) * presentValue(ty, l.years);
    return { ...l, over, core, top };
  });
  const totals = rollTotals(lines);
  const core = lines.reduce((t, l) => t + l.core, 0), top = lines.reduce((t, l) => t + l.top, 0);
  const gross = core + top;
  return done(b, s, "hardcore", gross, { lines, totals, core, top, yields: yieldsOf(lines, totals, gross), rates: { hardcoreYieldPct: s.hardcoreYieldPct, topSliceYieldPct: s.topSliceYieldPct } });
}

const VALUE_OF = { dcf: dcfValue, dcf10: dcf10Value, initial: initialYieldValue, term: termReversionValue, hardcore: hardcoreValue };

// How far the chosen method's value moves when its rates move.
const STEPS = { discountRatePct: [-0.5, 0, 0.5], exitCapPct: [-0.25, 0, 0.25], terminalCapPct: [-0.25, 0, 0.25], termYieldPct: [-0.5, 0, 0.5], reversionYieldPct: [-0.25, 0, 0.25], hardcoreYieldPct: [-0.25, 0, 0.25], topSliceYieldPct: [-0.5, 0, 0.5], initialYieldPct: [-0.5, -0.25, 0, 0.25, 0.5] };
export function valueRange(b, s, id) {
  const [rowF, colF] = RATE_FIELDS[id];
  const at = (patch) => VALUE_OF[id](b, { ...s, ...patch }).value;
  if (!colF) return { rowField: null, colField: rowF, cols: STEPS[rowF.key].map((d) => r2(s[rowF.key] + d)), rows: [{ rate: null, values: STEPS[rowF.key].map((d) => at({ [rowF.key]: s[rowF.key] + d })) }], mid: [0, STEPS[rowF.key].indexOf(0)] };
  const cols = STEPS[colF.key].map((d) => r2(s[colF.key] + d));
  return {
    rowField: rowF, colField: colF, cols,
    rows: STEPS[rowF.key].map((d) => ({ rate: r2(s[rowF.key] + d), values: STEPS[colF.key].map((c) => at({ [rowF.key]: s[rowF.key] + d, [colF.key]: s[colF.key] + c })) })),
    mid: [STEPS[rowF.key].indexOf(0), STEPS[colF.key].indexOf(0)],
  };
}

// ── Everything the screen, the exports and Chat show for one asset ──
// a: the asset's valuation (lib/valuations.js assetValuation), read only: for
// its acquisition date, the value carried and where the rates start. asOf: the
// date valued, a quarter end on the Valuation screen, so the worked value and
// the value carried beside it are of the same day; row: that quarter's row. Returns
// the four methods side by side, the one chosen, and what each is against the
// value carried.
export function workedValues(deal, a, { asOf, row = a?.rows?.at(-1) ?? null } = {}) {
  const basis = methodBasis(deal, { asOf, acq: a?.acq ?? deal.inputs?.acquisitionDate ?? asOf });
  const defaults = methodDefaults(basis, row, row?.lastAppraisal ? a.byQuarter?.get(row.lastAppraisal.quarterEnd) ?? null : null);
  const settings = methodSettings(deal.inputs, defaults);
  const carried = row?.value > 0 ? row.value : NaN;
  const methods = METHOD_IDS.map((id) => {
    const m = VALUE_OF[id](basis, settings);
    return { ...m, note: METHODS.find((x) => x.id === id).note, vsCarriedPct: m.available && carried > 0 ? (m.value / carried - 1) * 100 : NaN };
  });
  const chosen = methods.find((m) => m.id === settings.method);
  return { asOf, basis, defaults, settings, carried, methods, chosen, byId: Object.fromEntries(methods.map((m) => [m.id, m])), range: chosen.available ? valueRange(basis, settings, chosen.id) : null };
}

// The rates a method used, in words, for the valuation history and the exports.
const pct2 = (n) => `${Number(n).toFixed(2)}%`;
export function ratesText(m) {
  return (RATE_FIELDS[m.id] ?? []).map((f) => `${f.label.toLowerCase()} ${pct2(m.rates?.[f.key])}`).join(", ");
}

// ── Using a worked value as a quarter's value ──
// Only the asset's last completed quarter, and only when that quarter is the
// firm's own (Q1 or Q3, after the months held at cost) and holds no
// appraisal. a: the asset's valuation (lib/valuations.js assetValuation).
export function usableQuarter(a, marks = {}) {
  const row = a?.rows?.at(-1);
  if (!row) return { ok: false, quarterEnd: null, why: "No quarter has ended since this asset was bought." };
  const q = row.quarterEnd;
  if (row.heldAtCost) return { ok: false, quarterEnd: q, why: "The asset is held at cost for its first six months." };
  if (row.appraisalQuarter) return { ok: false, quarterEnd: q, why: "Q2 and Q4 are the independent appraisal's. A worked value can be used for Q1 and Q3 only." };
  if (row.basis === "appraisal") return { ok: false, quarterEnd: q, why: "This quarter already carries an appraisal, which a worked value never replaces." };
  const mark = marks[q] ?? {};
  return { ok: true, quarterEnd: q, row, usedMethod: mark.value > 0 && mark.method ? mark.method : null, entered: mark.value > 0 && !mark.method };
}
// The quarter's entry when a worked value is used: an internal value, with the method, its rates, and who chose it and when.
// A value typed by hand for the quarter before is kept beside it (methodWas), so taking the worked value off puts it back.
export function markFromWorked(mark, m, { by = "", at = "", asOf = "" } = {}) {
  const cur = mark ?? {};
  const was = cur.method ? cur.methodWas : cur.value > 0 ? { value: cur.value, source: cur.source ?? "internal", notes: cur.notes ?? "" } : undefined;
  return { ...cur, value: Math.round(m.value), source: "internal", method: m.id, methodRates: { ...m.rates }, methodAsOf: asOf, methodBy: by, methodAt: at, notes: `${m.label}: ${ratesText(m)}`, ...(was ? { methodWas: was } : {}) };
}
// The worked value comes off: back to the value entered by hand before it, or else to the roll-forward. Whatever else was entered for the quarter stays.
export function clearUsedMark(mark) {
  const rest = { ...(mark ?? {}) }, was = rest.methodWas;
  for (const k of ["value", "source", "method", "methodRates", "methodAsOf", "methodBy", "methodAt", "methodWas", "notes"]) delete rest[k];
  return was?.value > 0 ? { ...rest, value: was.value, source: was.source, notes: was.notes } : rest;
}
// When a value is typed over by hand, it is no longer a method's value.
export const METHOD_MARK_KEYS = ["method", "methodRates", "methodAsOf", "methodBy", "methodAt", "methodWas"];

// ── One line per asset, for the Valuation list, the PDF, the Excel file and Chat ──
// valuation: fundValuation(); asOf: the quarter end shown. The same call the
// screen makes, so a worked value is the same figure wherever it appears.
export function workedTable(deals, valuation, asOf) {
  const out = [];
  for (const a of valuation?.assets ?? []) {
    const row = a.byQuarter.get(asOf), deal = deals.find((d) => d.id === a.id);
    if (!row || !deal) continue;
    let w = null;
    try { w = workedValues(deal, a, { asOf, row }); } catch { w = null; }
    if (!w) continue;
    const v = (id) => (w.byId[id].available ? w.byId[id].value : NaN);
    out.push({
      id: a.id, asset: a.name, asOf, carried: row.value, basis: row.heldAtCost ? "cost" : row.basis, usedMethod: row.basis === "internal" && row.mark?.method ? row.mark.method : null,
      method: w.chosen.id, methodLabel: w.chosen.label, value: w.chosen.available ? w.chosen.value : NaN, vsCarriedPct: w.chosen.vsCarriedPct, rates: w.chosen.available ? ratesText(w.chosen) : "",
      dcf: v("dcf"), dcf10: v("dcf10"), initial: v("initial"), initialOnActual: w.byId.initial.available ? w.byId.initial.onActual : NaN, term: v("term"), hardcore: v("hardcore"), worked: w,
    });
  }
  return out;
}
const BASIS_WORDS = { appraisal: "Appraisal", internal: "Internal (entered)", rollforward: "Roll-forward", cost: "Cost" };
export const basisWords = (t) => (t.usedMethod ? `Internal (${methodWords(t.usedMethod)}, used)` : BASIS_WORDS[t.basis] ?? "");
// The Excel file: every asset's values by each method, then one asset's working line by line.
export function workedXlsx(table, { working = null } = {}) {
  const rnd = (n, d = 0) => (isFinite(n) ? Number(n.toFixed(d)) : "");
  const header = ["Asset", "As of", "Value carried ($)", "Basis", "Method", "Worked value ($)", "Against value carried (%)", "Rates", "DCF (Remaining Hold) ($)", "DCF (10yr) ($)", "Initial yield ($)", "Initial yield, on actual NOI ($)", "Term and reversion ($)", "Hardcore ($)"];
  const rows = table.map((t) => [t.asset, t.asOf, rnd(t.carried), basisWords(t), t.methodLabel, rnd(t.value), rnd(t.vsCarriedPct, 1), t.rates, rnd(t.dcf), rnd(t.dcf10), rnd(t.initial), rnd(t.initialOnActual), rnd(t.term), rnd(t.hardcore)]);
  const out = [["Value by method: a value worked out by the app, beside the value each asset carries. It is not the value carried unless Basis says it was used."], [], header, ...rows];
  const t = working ? table.find((x) => x.id === working) : null;
  for (const m of t ? t.worked.methods.filter((x) => x.available) : []) {
    out.push([], [`${t.asset}: ${m.label} (${ratesText(m)})`]);
    if (m.id === "dcf") {
      out.push(["Year", "Share of the year left", "NOI ($)", "Cash flow before debt ($)", "Years from the date", "Discounted ($)"]);
      for (const r of m.rows) out.push([r.year, rnd(r.share, 4), rnd(r.noi), rnd(r.cashFlow), rnd(r.years, 4), rnd(r.pv)]);
      out.push([`Sale, end of year ${t.worked.basis.hold}`, "", rnd(m.sale.noi), rnd(m.sale.net), rnd(m.sale.years, 4), rnd(m.sale.pv)], ["Capital budget not yet drawn", "", "", "", "", rnd(-m.undrawn)]);
    } else if (m.id === "dcf10") {
      out.push(["Plan year", "Share of the year inside the ten years", "NOI ($)", "Cash flow before debt ($)", "Years from the date", "Discounted ($)", "Past the plan's sale date"]);
      for (const r of m.rows) out.push([r.year, rnd(r.share, 4), rnd(r.noi), rnd(r.cashFlow), rnd(r.years, 4), rnd(r.pv), r.inPlan ? "" : "yes"]);
      out.push(["Sale, end of year 10 (on the next 12 months' NOI)", "", rnd(m.sale.noi), rnd(m.sale.net), rnd(m.sale.years, 4), rnd(m.sale.pv)], ["Capital budget not yet drawn", "", "", "", "", rnd(-m.undrawn)]);
    } else if (m.id === "initial") {
      out.push(["Plan NOI ($)", "Yield (%)", "Actual NOI ($)", "Value on actual NOI ($)"], [rnd(m.noi), rnd(m.rates.initialYieldPct, 2), rnd(m.actualNoi), rnd(m.onActual)]);
    } else {
      const [a, b] = m.id === "term" ? [["Term ($)", "term"], ["Reversion ($)", "reversion"]] : [["Hardcore ($)", "core"], ["Top slice ($)", "top"]];
      out.push(["Unit", "Tenant", "Square feet", "Lease ends", "Years left", "Net passing rent ($)", "Net market rent ($)", a[0], b[0]]);
      for (const l of m.lines) out.push([l.unit, l.tenant, l.sf, l.leaseEnd, rnd(l.years, 2), rnd(l.passing), rnd(l.market), rnd(l[a[1]]), rnd(l[b[1]])]);
    }
    out.push(["Value ($)", rnd(m.value)]);
  }
  return writeXlsx(out, { sheetName: "Value by method", colWidths: header.map((h) => Math.max(14, Math.min(30, h.length + 2))) });
}
