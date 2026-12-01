// 1.2.21 (user, 12/1: "if we refinanced, we'd need to create a new loan"; mockup
// docs/mockups/loansetup_1221_*): a refinance is a NEW loan from a date. The
// first loan stays on the asset as it was (inputs' own loan fields); the new
// one is inputs.refinance:
//   { status: "planned" | "closed", date, year, lender, loanAmount,
//     floatingRate, interestRatePct, spreadPct, termYears, ioYears,
//     amortizationYears, prepayCost, closingCosts, docId, note }
// The model works in years, so the new loan takes over at the END of the hold
// year closest to its date (refinanceYear). In that year the old balance is
// paid off, the prepayment cost and the closing costs are paid, and what is
// left of the new loan goes to equity (the net proceeds; negative when cash
// has to be paid in). From the next year the new loan's rate, interest-only
// period and amortization set the payments. An asset holds one loan at a time.
//
// No import from lib/calculations.js here: the core calculation reads this file.
import { addYears } from "@/lib/fundTimeline";
import { monthsBetween } from "@/lib/leases";

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const REFI_STATUSES = [["planned", "Planned"], ["closed", "Closed"]];
export const BLANK_REFINANCE = { status: "planned", date: "", year: null, lender: "", loanAmount: 0, floatingRate: false, interestRatePct: 0, spreadPct: 0, termYears: 5, ioYears: 0, amortizationYears: 30, prepayCost: 0, closingCosts: 0, docId: null, note: "" };

// The refinance as the model reads it, or null when there is none to apply.
export function refinanceOf(inputs) {
  const r = inputs?.refinance;
  if (!r || !(n(r.loanAmount) > 0)) return null;
  const year = refinanceYear(inputs);
  if (!(year >= 1)) return null;
  return {
    status: r.status === "closed" ? "closed" : "planned", date: r.date || "", year, lender: String(r.lender ?? ""), loanAmount: n(r.loanAmount),
    floatingRate: !!r.floatingRate, interestRatePct: n(r.interestRatePct), spreadPct: n(r.spreadPct), termYears: Math.max(0, n(r.termYears)),
    ioYears: Math.max(0, n(r.ioYears)), amortizationYears: Math.max(0, n(r.amortizationYears)), prepayCost: Math.max(0, n(r.prepayCost)), closingCosts: Math.max(0, n(r.closingCosts)),
    docId: r.docId ?? null, note: String(r.note ?? ""),
  };
}

// The hold year at whose end the new loan takes over: from the date and the
// acquisition date when both are held (the closest year end, at least 1),
// else the year typed.
export function refinanceYear(inputs) {
  const r = inputs?.refinance;
  if (!r) return null;
  const acq = inputs?.acquisitionDate;
  if (r.date && acq && r.date > acq) return Math.max(1, Math.round(monthsBetween(acq, r.date) / 12));
  const y = Math.round(n(r.year));
  return y >= 1 ? y : null;
}
// The date the new loan starts, for the screens: its own date, else the year end the model uses.
export function refinanceDate(inputs) {
  const r = inputs?.refinance;
  if (!r) return "";
  if (r.date) return r.date;
  const y = refinanceYear(inputs);
  return y && inputs?.acquisitionDate ? addYears(inputs.acquisitionDate, y) : "";
}

// The new loan's rate in a hold year, as a fraction. Floating: the same index the first loan uses (the forward curve
// when loaded, else the flat index) plus the new spread. The new loan carries no cap or swap in this version.
export function refinanceRate(inputs, refi, year) {
  if (!refi.floatingRate) return refi.interestRatePct / 100;
  const curve = inputs.sofrForwardCurve;
  const index = Array.isArray(curve) && curve.length >= year && curve[year - 1] != null ? curve[year - 1] : inputs.indexRatePct ?? 0;
  return (index + refi.spreadPct) / 100;
}

// Does the refinance apply inside this hold? (A sale in or before its year comes first.)
export const refinanceApplies = (inputs, holdYears = inputs?.holdPeriodYears) => { const r = refinanceOf(inputs); return !!r && r.year < n(holdYears); };

// Which loan is in force on a date: { refinanced, loan } where loan is the terms the screens show.
export function loanInForce(inputs, asOfISO) {
  const inp = inputs ?? {};
  const refi = refinanceOf(inp);
  const start = refi ? refinanceDate(inp) : "";
  const first = { which: "first", lender: inp.lenderName || inp.loanTerms?.lender || "", floatingRate: !!inp.floatingRate, interestRatePct: n(inp.interestRatePct), spreadPct: n(inp.spreadPct), termYears: n(inp.loanTermYears), ioYears: n(inp.ioPeriodYears), amortizationYears: n(inp.amortizationYears), start: inp.acquisitionDate || "" };
  if (!refi || !start || !asOfISO || asOfISO < start) return { refinanced: false, loan: first, refinance: refi, start };
  return { refinanced: true, refinance: refi, start, loan: { which: "refinance", lender: refi.lender, floatingRate: refi.floatingRate, interestRatePct: refi.interestRatePct, spreadPct: refi.spreadPct, termYears: refi.termYears, ioYears: refi.ioYears, amortizationYears: refi.amortizationYears, loanAmount: refi.loanAmount, start, maturity: refi.termYears ? addYears(start, refi.termYears) : "" } };
}

// The loan history for the screens, oldest first, from the model's result (result.debt.refinance is worked out by underwrite()).
// Each row: { which, label, status, lender, start, end, loanAmount, rateText, termYears, payoff? ... }.
export const rateText = (l) => (l.floatingRate ? `SOFR + ${n(l.spreadPct).toFixed(2)}%` : `${n(l.interestRatePct).toFixed(2)}% fixed`);
export function loanHistory(inputs, result, todayISO = "") {
  const inp = inputs ?? {};
  const d = result?.debt ?? {};
  const rf = d.refinance ?? null;
  const start = rf ? refinanceDate(inp) : "";
  const firstLoan = { which: "first", label: rf ? "First loan" : "Loan", lender: inp.lenderName || inp.loanTerms?.lender || "", start: inp.acquisitionDate || "", end: rf ? start : "", loanAmount: n(d.loanAmount), rateText: rateText(inp), termYears: n(inp.loanTermYears),
    status: rf && start && todayISO && todayISO >= start ? "Paid off" : rf ? "In force until the refinance" : "In force" };
  if (!rf) return [firstLoan];
  const closed = rf.status === "closed";
  return [firstLoan, { which: "refinance", label: "Refinance", lender: rf.lender, start, end: "", loanAmount: rf.loanAmount, rateText: rateText(rf), termYears: rf.termYears, year: rf.year,
    status: closed ? (start && todayISO && todayISO < start ? "Closed, starts later" : "In force") : "Planned", payoff: rf.payoff, prepayCost: rf.prepayCost, closingCosts: rf.closingCosts, netProceeds: rf.netProceeds }];
}

// What a refinance form shows before it is saved: the same figures the model will produce, from a trial run.
// underwriteFn is lib/calculations.js underwrite (passed in, so this file does not import it).
export function refinancePreview(inputs, draft, underwriteFn) {
  const trial = { ...inputs, refinance: draft };
  const refi = refinanceOf(trial);
  if (!refi) return { ok: false, why: "Enter the new loan's amount and its date (or the hold year it closes in)." };
  if (!(refi.year < n(inputs.holdPeriodYears))) return { ok: false, why: `The asset is sold at the end of year ${n(inputs.holdPeriodYears)}: a refinance has to close before that.` };
  let before, after;
  try { before = underwriteFn({ ...inputs, refinance: null }); after = underwriteFn(trial); } catch { return { ok: false, why: "The model could not be run with these terms." }; }
  const rf = after.debt.refinance;
  if (!rf) return { ok: false, why: "The refinance does not fall inside the hold." };
  return { ok: true, year: rf.year, payoff: rf.payoff, prepayCost: rf.prepayCost, closingCosts: rf.closingCosts, newLoan: rf.loanAmount, netProceeds: rf.netProceeds,
    irrBefore: before.returns.irr, irrAfter: after.returns.irr, multipleBefore: before.returns.equityMultiple, multipleAfter: after.returns.equityMultiple,
    dsBefore: before.annualCashFlows[rf.year]?.debtService ?? null, dsAfter: after.annualCashFlows[rf.year]?.debtService ?? null };
}
