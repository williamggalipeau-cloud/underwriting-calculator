// 1.3.3.2 (the user, 12/3: "on each page that has a modeling tool, didn't we discuss adding a Reset button to return
// the page to it's default?"; scoped the same day: "All six", "Leave it out" for the Underwriter, "Ask first",
// "Replace both"): ONE Reset, in one place.
//
// Every page where figures are tried out has one button named Reset (components/ResetButton.jsx). It puts that page's
// trial figures back to what the page opens with before anyone changes them, and it is greyed out when nothing has
// been changed. It never deletes a saved scenario or version, a distribution proposal, a planned or closed refinance,
// or a valuation mark. This file holds the list of pages, the words, and what "changed" and "back to default" mean on
// each, so the pages, How this works, the manual and the tests cannot disagree.
import { DEFAULT_REFI } from "@/lib/sellHold";

export const RESET_LABEL = "Reset";
export const RESET_NOTHING = "Nothing here has been changed";

// The pages, in the order of the menu. `saved`: the trial figures are saved for the whole firm, so Reset asks first
// and only someone who may edit sees it. `puts`: what goes back (the button's hint, and the question's second line).
// `keeps`: what Reset never touches there.
export const RESET_PAGES = [
  { id: "impact", tab: "impact", testId: "impact-reset", saved: false, where: "Portfolio Impact",
    puts: "The candidates and \"Compare against\" back to how this page opened; the break-even and sensitivity runs cleared", keeps: "Saved scenarios and their versions are kept" },
  { id: "valuation", tab: "valuations", testId: "vm-reset", saved: true, where: "Value by method",
    puts: "Every rate and setting back to where it starts for this asset; the method you chose stays", keeps: "Values already used for a quarter and appraisals are kept" },
  { id: "stress", tab: "stress", testId: "stress-reset", saved: false, where: "Return Stress Testing",
    puts: "Every factor back to 0 for this asset", keeps: "" },
  { id: "refiplanner", tab: "funddebt", testId: "refi-planner-reset", saved: false, where: "Refinance planner",
    puts: "The first loan and the starting terms (6.5%, 65% LTV, 1.25x DSCR, 30 years)", keeps: "Refinances planned or closed on an asset are kept" },
  { id: "distribute", tab: "distributions", testId: "dist-reset", saved: false, where: "Distribution Analysis",
    puts: "Distribute back to 100% of what can be distributed", keeps: "Proposals and paid distributions are kept" },
  { id: "sellhold", tab: "sellhold", testId: "sellhold-reset", saved: true, where: "Sell/Hold Analysis",
    puts: "Every asset back to the base plan, its own exit cap and the starting refinance terms; the decision date back to today", keeps: "Saved scenarios are kept" },
  { id: "tiscenario", tab: "reports", testId: "ti-reset", saved: true, where: "TI funding scenario",
    puts: "Every scenario action removed", keeps: "Nothing changes on any asset" },
];
const BY_ID = new Map(RESET_PAGES.map((p) => [p.id, p]));
export const resetPage = (id) => BY_ID.get(id) ?? null;
export const resetHint = (id) => { const p = resetPage(id); return p ? `${p.puts}.${p.keeps ? ` ${p.keeps}.` : ""}` : ""; };
// The question on a page whose trial figures are saved for the whole firm. Null where Reset does not ask.
export const resetQuestion = (id) => { const p = resetPage(id); return p?.saved ? `Reset ${p.where}?\n\n${p.puts}. This changes it for everyone at your firm.${p.keeps ? ` ${p.keeps}.` : ""}` : null; };

const filled = (o) => !!o && typeof o === "object" && Object.keys(o).length > 0;
const same = (a, b) => Number(a) === Number(b);

// ── Sell/Hold Analysis (terms.sellHold on the portfolio) ──
// Opens with: no decisions (every asset on its base plan), each asset's own exit cap (no cap rate kept), the starting
// refinance terms (DEFAULT_REFI) and the decision date today (none kept).
export function sellHoldChanged(sh, todayISO) {
  const s = sh ?? {};
  if (s.decisionDate && s.decisionDate !== todayISO) return true;
  if (Object.values(s.decisions ?? {}).some((d) => d && d.decision && d.decision !== "base")) return true;
  if (Object.values(s.capRates ?? {}).some((v) => v != null && v !== "")) return true;
  return Object.values(s.refi ?? {}).some((r) => filled(r) && Object.keys(DEFAULT_REFI).some((k) => r[k] != null && !same(r[k], DEFAULT_REFI[k])));
}
// Everything else kept on the record stays, the saved scenarios first of all.
export function sellHoldReset(sh) {
  const { decisionDate: _d, capRates: _c, refi: _r, decisions: _x, ...rest } = sh ?? {};
  return { ...rest, decisions: {} };
}

// ── Valuation → Value by method (inputs.valueMethod on the asset) ──
// Opens with every rate and setting "where it starts" (methodDefaults). The method the person chose is kept.
export function valueMethodReset(inputs) {
  const next = { ...(inputs ?? {}) };
  const keep = inputs?.valueMethod?.method;
  if (keep) next.valueMethod = { method: keep }; else delete next.valueMethod;
  return next;
}

// ── Portfolio Impact (never saved) ── opens with the candidates handed to the page and "owned + other pipeline".
export const IMPACT_START_BASE = "all";
export function impactChanged({ base, selected, preselect, extra, viewing }) {
  const a = [...(selected ?? [])].sort(), b = [...new Set(preselect ?? [])].sort();
  return base !== IMPACT_START_BASE || a.length !== b.length || a.some((id, i) => id !== b[i]) || filled(extra) || !!viewing;
}

// ── Portfolio Debt → Refinance planner (never saved) ── opens on the first loan with these terms.
export const REFI_PLANNER_START = Object.freeze({ ratePct: 6.5, maxLtvPct: 65, minDscr: 1.25, amortYears: 30, minDebtYieldPct: "" });
export function refiPlannerChanged(terms, loanId, firstLoanId) {
  const t = terms ?? {};
  if (loanId && firstLoanId && loanId !== firstLoanId) return true;
  return Object.keys(REFI_PLANNER_START).some((k) => String(t[k] ?? "") !== String(REFI_PLANNER_START[k]));
}

// ── Distribution Analysis → Distribute (never saved) ── opens at 100% of what can be distributed.
export const DISTRIBUTE_START = Object.freeze({ mode: "pct", value: 100 });
export const distributeChanged = (choice) => choice?.mode !== DISTRIBUTE_START.mode || !same(choice?.value, DISTRIBUTE_START.value) || choice?.value === "";

// ── Reports → Risk report → TI funding scenario (terms.tiScenario.actions on the portfolio) ── opens with no actions.
export const tiScenarioChanged = (actions) => Array.isArray(actions) && actions.length > 0;
