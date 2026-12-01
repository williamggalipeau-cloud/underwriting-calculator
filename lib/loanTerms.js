// 1.2.21: what Loan setup does with a loan document once it has been read.
//   - For the asset's loan, the terms go through the same comparison and the
//     same apply step as on Documents (lib/dealDocApply.js compareDoc/applyDoc).
//   - For a refinance, the document's terms start the new loan's form
//     (refinanceFromAbstract): nothing is saved until the person saves it.
//   - On the Underwriter, the terms are set beside the Underwriter's own loan
//     fields (quickLoanRows) and the ticked ones are applied (applyQuickRows).
// The words and page each value was read from come with every row.
import { dateOf, docField, fieldValue } from "@/lib/dealDocTypes";
import { BLANK_REFINANCE } from "@/lib/refinance";

const num = (v) => (v == null || v === "" || !isFinite(Number(v)) ? null : Number(v));
export const evidenceOf = (abs, key) => { const e = docField(abs, key)?.evidence?.[0]; return e ? { quote: String(e.quote ?? ""), page: e.page ?? null } : null; };
const isFloating = (v) => /sofr|libor|prime|floating/i.test(String(v ?? ""));
// A fixed rate stated as the "index" (such as "Fixed, 5.75%"): the rate, or null.
export const fixedRateOf = (v) => { const s = String(v ?? ""); if (isFloating(s)) return null; const m = /(\d+(?:\.\d+)?)\s*%/.exec(s); return m ? Number(m[1]) : null; };

// The new loan's form, started from a document read for a refinance. Terms the document does not give keep the form's starting values.
export function refinanceFromAbstract(abs, docType, docId = null) {
  const v = (k) => fieldValue(abs, docType, k);
  const index = v("index");
  const out = { ...BLANK_REFINANCE, docId, status: docType === "loan" ? "closed" : "planned" };
  const set = (k, x) => { if (x != null && x !== "") out[k] = x; };
  set("lender", v("lender") ? String(v("lender")) : null);
  set("date", dateOf(v("loan_date")) || null);
  set("loanAmount", num(v("loan_amount")));
  if (index != null) { out.floatingRate = isFloating(index); const f = fixedRateOf(index); if (f != null) out.interestRatePct = f; }
  set("spreadPct", num(v("spread_pct")));
  set("termYears", num(v("initial_term_years")));
  set("ioYears", num(v("io_years")));
  set("amortizationYears", num(v("amortization_years")));
  return out;
}
// Which of the new loan's fields a document gave, with where each was read: [{ field, label, value, quote, page }].
const REFI_FROM = [["lender", "lender", "Lender"], ["date", "loan_date", "Closing date"], ["loanAmount", "loan_amount", "Loan amount"], ["floatingRate", "index", "Index"], ["spreadPct", "spread_pct", "Spread"], ["termYears", "initial_term_years", "Term"], ["ioYears", "io_years", "Interest-only years"], ["amortizationYears", "amortization_years", "Amortization"]];
export function refinanceSources(abs, docType) {
  return REFI_FROM.filter(([, k]) => fieldValue(abs, docType, k) != null).map(([field, k, label]) => ({ field, label, value: String(docField(abs, k)?.value ?? ""), ...(evidenceOf(abs, k) ?? { quote: "", page: null }) }));
}

// ── The Underwriter (a deal being priced): the document beside the Underwriter's own loan fields ──
const QUICK = [
  ["loan_amount", "ltvPct", "Loan to value (%)", "pct", (x, q) => (q.purchasePrice > 0 ? Math.round((x / q.purchasePrice) * 1000) / 10 : null)],
  ["spread_pct", "spreadPct", "Spread (%)", "pct"], ["initial_term_years", "initialTermYears", "Initial term (years)", "years"],
  ["extension_count", "extensionCount", "Extension options", "number"], ["extension_term_years", "extensionTermYears", "Years per extension", "years"],
  ["extension_fee", "extensionFee", "Extension fee ($)", "money"], ["amortization_years", "amortYears", "Amortization (years; 0 is interest only)", "years"],
  ["cap_strike_pct", "capStrikePct", "Rate cap strike (%)", "pct"],
];
export function quickLoanRows(abs, docType, quick = {}) {
  const rows = [];
  for (const [key, target, label, kind, fn] of QUICK) {
    const raw = num(fieldValue(abs, docType, key));
    if (raw == null) continue;
    const docValue = fn ? fn(raw, quick) : raw;
    if (docValue == null) continue;
    const appValue = num(quick[target]);
    rows.push({ key: `${key}→${target}`, docKey: key, target, label, kind, appValue, docValue, setValue: docValue, differs: appValue == null || Math.abs(appValue - docValue) > 0.005, note: key === "loan_amount" ? `$${Math.round(raw).toLocaleString("en-US")} over the price` : "", ...(evidenceOf(abs, key) ?? { quote: "", page: null }) });
  }
  return rows;
}
export function applyQuickRows(quick, rows, keys) {
  let next = quick;
  for (const r of rows) if (keys.includes(r.key)) next = { ...next, [r.target]: r.docValue };
  return next;
}
