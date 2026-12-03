// ─── Applying deal documents to the model (phase E) ─────────────────────────
// Each document type compares its abstract with the app's values, field by
// field; the user ticks the fields to take. Nothing changes until they apply,
// and each change is logged as from the document.
//
//   compareDoc(doc, { inputs, terms, results }) → rows [{ key, label, kind, appValue, docValue, differs, note, target }]
//   applyDoc(doc, keys, { inputs, terms }) → { inputs?, terms?, entries[] }
//   rentRollDiff / applyRentRoll, insuranceGaps, icVariance

import { RECOURSE_FIELDS, parseBadBoyBy, parseCrossType, parseRecourse, parseYesNo } from "@/lib/loanRecourse";
import { TYPE, docField, fieldValue, fieldsOf as FIELDS_OF, numberOf, dateOf } from "@/lib/dealDocTypes";
import { fieldOf as leaseField } from "@/lib/leaseAbstract";
import { addMonthsISO, monthsBetween, monthsRemainingFor } from "@/lib/leases";
import { COST_HOLD_MONTHS, quarterEnd, quarterLabel } from "@/lib/valuations";
import { suggestSic } from "@/lib/sicCodes";
import { todayLocalISO } from "@/lib/today";
import { covenantsOf } from "@/lib/covenants";
import { costAt } from "@/lib/calculations";

const r2 = (n) => Math.round(n * 100) / 100;
const close = (a, b, tol) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;

// Field → deal input: [doc key, input key, label, kind, transform(doc value, inputs, abs) → input value]
const DEAL_TARGETS = {
  om: [
    ["property_name", "propertyName", "Property name", "text"],
    ["address", "address", "Street address", "text"],
    ["city", "city", "City", "text"],
    ["state", "state", "State", "text"],
    ["zip", "zip", "ZIP", "text"],
    ["square_feet", "squareFootage", "Square footage", "number"],
    ["units", "unitCount", "Unit count", "number"],
    ["year_built", "yearBuilt", "Year built", "number"],
    ["asking_price", "purchasePrice", "Purchase price (asking)", "money"],
    ["in_place_noi", "noiYear1", "Year-1 NOI (used with Direct NOI)", "money"],
    ["occupancy", "vacancyPct", "Vacancy % (100 − occupancy)", "pct", (v) => r2(100 - v)],
  ],
  loi: [
    ["purchase_price", "purchasePrice", "Purchase price", "money"],
    ["deposit", "dealTerms.deposit", "Deposit", "money"],
    ["dd_days", "dealTerms.ddDays", "Due diligence (days)", "days"],
    ["closing_days", "dealTerms.closingDays", "Closing after due diligence (days)", "days"],
    ["financing_contingency", "dealTerms.financingContingency", "Financing contingency", "text"],
    ["loi_date", "dealTerms.loiDate", "LOI date", "date"],
  ],
  psa: [
    ["purchase_price", "purchasePrice", "Purchase price", "money"],
    ["initial_deposit", "dealTerms.deposit", "Initial deposit", "money"],
    ["additional_deposit", "dealTerms.additionalDeposit", "Additional deposit", "money"],
    ["deposit_hard_date", "dealTerms.depositHardDate", "Deposit goes hard", "date"],
    ["dd_expiry", "dealTerms.ddExpiry", "Due diligence expires", "date"],
    ["closing_date", "dealTerms.closingDate", "Closing date", "date"],
    ["reps_survival_months", "dealTerms.repsSurvivalMonths", "Reps survival (months)", "months"],
    ["reps_cap", "dealTerms.repsCap", "Reps cap", "money"],
    ["psa_date", "dealTerms.psaDate", "PSA effective date", "date"],
  ],
  loan: [
    ["loan_amount", "loanAmountActual", "Loan amount (actual; replaces the sizing tests)", "money"],
    ["spread_pct", "spreadPct", "Spread over the index", "pct"],
    ["index", "floatingRate", "Floating rate", "text", (v) => /sofr|libor|prime|floating/i.test(v)],
    ["initial_term_years", "loanTermYears", "Initial term (years)", "years"],
    ["extension_count", "extensionCount", "Extension options", "number"],
    ["extension_term_years", "extensionTermYears", "Years per extension", "years"],
    ["extension_fee", "extensionFeeAmount", "Extension fee ($)", "money"],
    ["io_years", "ioPeriodYears", "Interest-only years", "years"],
    ["amortization_years", "amortizationYears", "Amortization (years)", "years"],
    ["dscr_covenant", "loanCovenants.dscr", "DSCR covenant", "number"],
    ["debt_yield_covenant", "loanCovenants.debtYieldPct", "Debt yield covenant (%)", "pct"],
    ["ltv_covenant", "loanCovenants.ltvPct", "LTV covenant (%)", "pct"],
    ["covenant_testing", "loanCovenants.testing", "Covenant testing", "text"],
    ["cure", "loanCovenants.cure", "Cure", "text"],
    ["floor_pct", "loanTerms.floorPct", "Index floor (%)", "pct"],
    ["maturity_date", "loanTerms.maturityDate", "Initial maturity", "date"],
    ["lender", "loanTerms.lender", "Lender", "text"],
    ["cap_strike_pct", "loanTerms.capMaxStrikePct", "Cap requirement: maximum strike (%)", "pct"],
    ["cap_min_rating", "loanTerms.capMinRating", "Cap requirement: minimum rating", "text"],
    ["cap_replacement_days", "loanTerms.capReplacementDays", "Cap requirement: replace days before expiry", "days"],
    ["prepayment", "loanTerms.prepayment", "Prepayment", "text"],
    ["reserves", "loanTerms.reserves", "Reserves and holdbacks", "text"],
    // 1.1.32: the holdbacks inside the loan (the base case is the lender-funded capital budget and the TI reserve).
    ["capital_holdback", "loanTerms.holdbackCapex", "Capital holdback (held back at closing, drawn as built)", "money"],
    ["ti_holdback", "loanTerms.holdbackTI", "TI / leasing holdback", "money"],
    ["interest_on_undrawn", "loanTerms.interestOnUndrawn", "Interest on undrawn dollars", "text", (v) => /^\s*(yes|true|y)\b/i.test(String(v ?? ""))],
    ["holdback_release_conditions", "loanTerms.holdbackConditions", "Holdback release conditions", "text"],
    ["reporting", "loanTerms.reporting", "Reporting", "text"],
    // 1.2.5 (user, 11/30): recourse, guarantees, the guarantor's covenants and crossed loans (lib/loanRecourse.js).
    ["recourse", "loanTerms.recourse", "Recourse", "text", (v) => parseRecourse(v)],
    ["recourse_pct", "loanTerms.recoursePct", "Partial recourse (% of the loan)", "pct"],
    ["recourse_amount", "loanTerms.recourseAmount", "Partial recourse ($)", "money"],
    ["bad_boy_by", "loanTerms.badBoyBy", "Bad boy guarantee given by", "text", (v) => parseBadBoyBy(v)],
    ["guarantor_entity", "loanTerms.guarantorEntity", "Guarantor: GP entity", "text"],
    ["guarantor_principal", "loanTerms.guarantorPrincipal", "Guarantor: GP Principal", "text"],
    ["completion_guarantee", "loanTerms.completionGuarantee", "Completion guarantee", "text", (v) => parseYesNo(v)],
    ["completion_guarantor", "loanTerms.completionBy", "Completion guarantee given by", "text"],
    ["payment_guarantee", "loanTerms.paymentGuarantee", "Payment / carry guarantee", "text", (v) => parseYesNo(v)],
    ["payment_guarantor", "loanTerms.paymentBy", "Payment / carry guarantee given by", "text"],
    ["environmental_indemnity", "loanTerms.environmentalIndemnity", "Environmental indemnity", "text", (v) => parseYesNo(v)],
    ["environmental_indemnitor", "loanTerms.environmentalBy", "Environmental indemnity given by", "text"],
    ["guarantor_min_net_worth", "loanTerms.guarantorMinNetWorth", "Guarantor covenant: minimum net worth", "money"],
    ["guarantor_min_liquidity", "loanTerms.guarantorMinLiquidity", "Guarantor covenant: minimum liquidity", "money"],
    ["crossed_with", "loanTerms.crossedWithNames", "Crossed with (assets of the same portfolio)", "text"],
    ["cross_type", "loanTerms.crossType", "Crossing", "text", (v) => parseCrossType(v)],
  ],
  closing_acq: [
    ["contract_price", "purchasePrice", "Purchase price (actual)", "money"],
    ["closing_date", "acquisitionDate", "Acquisition date (actual)", "date"],
    ["closing_costs", "closingCosts", "Closing costs (one line, per the statement)", "money", (v, inp) => ({ ...Object.fromEntries(Object.keys(inp.closingCosts ?? {}).map((k) => [k, 0])), miscClosingCosts: v })],
    ["loan_proceeds", "actualBasis.loanProceeds", "Loan proceeds (actual)", "money"],
    ["equity_funded", "actualBasis.equityFunded", "Equity funded (actual)", "money"],
    ["seller_credits", "actualBasis.sellerCredits", "Seller credits", "money"],
    ["prorations", "actualBasis.prorations", "Prorations", "money"],
    ["deposits_transferred", "actualBasis.depositsTransferred", "Security deposits transferred", "money"],
  ],
  closing_disp: [
    ["sale_price", "realizedSalePrice", "Sale price (realized; replaces exit value)", "money"],
    ["selling_costs", "realizedSellingCosts", "Selling costs (realized)", "money"],
    ["closing_date", "holdPeriodYears", "Hold (years, to the sale)", "years", (v, inp) => Math.max(1, Math.round(monthsBetween(inp.acquisitionDate || v, v) / 12))],
    ["closing_date", "realizedSaleDate", "Sale date", "date"],
    ["net_proceeds", "realizedNetProceeds", "Net proceeds to equity", "money"],
    ["loan_payoff", "realizedLoanPayoff", "Loan payoff", "money"],
  ],
};
// 1.1.32: a loan term sheet is applied like the loan agreement (the agreement, applied later, replaces what it set).
DEAL_TARGETS.loan_term_sheet = DEAL_TARGETS.loan;

// T-12 lines → $/SF (or %) inputs.
const T12_TARGETS = [
  ["real_estate_taxes", "realEstateTaxPSF", "Real estate tax $/SF"],
  ["insurance", "insurancePSF", "Insurance $/SF"],
  ["utilities", "utilitiesPSF", "Utilities $/SF"],
  ["repairs_maintenance", "maintenancePSF", "Maintenance $/SF"],
  ["janitorial", "janitorialPSF", "Janitorial $/SF"],
  ["other_income", "otherIncomePSF", "Other income $/SF"],
];

// LPA / PPM fields → fund terms.
const TERM_TARGETS = [
  ["commitments", "targetEquity", "Total commitments ($)", "money"],
  ["gp_commit_pct", "gpCommitPct", "GP commitment (%)", "pct"],
  ["mgmt_fee_pct", "mgmtFeePct", "Management fee (%)", "pct"],
  ["pref_pct", "prefPct", "Preferred return (%)", "pct"],
  ["catch_up_pct", "catchUpGpPct", "GP catch-up (%)", "pct"],
  // 1.1.12 (user, 11/27): a new fund's promote reads from its LPA: the tiers
  // (e.g. "80/20 to a 12% IRR; 70/30 to an 18% IRR; 60/40 thereafter") and
  // whether they apply marginally (the default) or as a cliff.
  ["promote", "tiers", "Promote tiers", "tiers"],
  ["tier_method", "tierMethod", "Promote tier method", "tierMethod"],
  ["investment_period_years", "investmentPeriodYears", "Investment period (years)", "years"],
  ["term_years", "termYears", "Fund term (years)", "years"],
  ["extension_count", "extensionCount", "Extension options", "number"],
  ["extension_years", "extensionYears", "Extension length (years)", "years"],
  ["sub_line_pct", "subLineSizePct", "Sub line size (%)", "pct"],
  ["acq_fee_pct", "acqFeePct", "Acquisition fee (%)", "pct"],
  ["disp_fee_pct", "dispFeePct", "Disposition fee (%)", "pct"],
  ["partner_name", "partnerName", "JV partner", "text"],
  ["client_name", "clientName", "Client", "text"],
  ["incentive_fee_pct", "incentiveFeePct", "Incentive fee (%)", "pct"],
  ["incentive_hurdle_pct", "incentiveHurdlePct", "Incentive fee hurdle (%)", "pct"],
  ["fees_charged_on", "revenueYieldBasis", "Revenue Yield basis (fees charged on)", "basis"],
  // (sponsor_name dropped in 1.1.10: the sponsor is always this firm)
  ["am_fee_paid_to", "feeToMgmt", "Asset management fee paid to", "payee"],
  ["pm_fee_paid_to", "feeToPm", "Property management fee paid to", "payee"],
  ["cm_fee_paid_to", "feeToCm", "Construction management fee paid to", "payee"],
  // 1.1.29 (user, 11/28): target return, the investor and the agreement's dates.
  ["target_irr_pct", "fundPlanTargets.netIrrPct", "Target return: net IRR (%)", "pct"],
  ["target_multiple", "fundPlanTargets.netMultiple", "Target return: equity multiple (x)", "number"],
  ["target_cash_yield_pct", "fundPlanTargets.cashYieldPct", "Target return: cash yield (%)", "pct"],
  ["investor_type", "investorType", "Investor type", "investorType"],
  ["authority", "authority", "Investment authority", "authority"],
  ["agreement_date", "finalClose", "Agreement date", "date"],
  ["outside_sale_date", "outsideSaleDate", "Outside sale date", "date"],
  ["buy_sell_date", "buySellDate", "Buy-sell available from", "date"],
  ["termination_notice_days", "terminationNoticeDays", "Termination notice (days)", "days"],
];
// "the Client shall approve each Investment" → "approval"; "full discretion" → "discretionary".
export function authorityOf(v) {
  const s = String(v ?? "").toLowerCase();
  if (!s.trim()) return null;
  if (/non-?discretion|approv|consent/.test(s)) return "approval";
  if (/discretion/.test(s)) return "discretionary";
  return null;
}
// The investor type as the setup screen lists it.
export function investorTypeOf(v) {
  const s = String(v ?? "").toLowerCase();
  if (!s.trim()) return null;
  if (/pension|retirement/.test(s)) return "Pension fund";
  if (/insur/.test(s)) return "Insurance company";
  if (/endow|foundation/.test(s)) return "Endowment or foundation";
  if (/family/.test(s)) return "Family office";
  if (/sovereign/.test(s)) return "Sovereign wealth fund";
  if (/fund of funds/.test(s)) return "Fund of funds";
  return "Other";
}
// "paid to the Operating Member" → "sponsor"; "a third-party manager" →
// "third" (GP vs. Sponsor Economics, 11/24). 1.1.10 (user, 11/26): the GP
// earns no fees, so a fee the document pays to the General Partner (the
// firm's GP entity) reads as the sponsor's.
export function payeeOf(v) {
  const s = String(v ?? "").toLowerCase();
  if (!s.trim()) return null;
  if (/third[- ]party|outsourc|unaffiliated|independent (property )?manager/.test(s)) return "third";
  if (/\b(gp|general partner|capital partner|investor member)\b/.test(s)) return "sponsor";
  if (/sponsor|operator|operating (member|partner)|managing member|manager|developer/.test(s)) return "sponsor";
  return null;
}
// "80/20 to a 12% IRR; 70/30 to an 18% IRR; 60/40 thereafter" → promote tiers
// (each: LP / GP split up to its IRR hurdle; the last has none). Null when
// the text can't be read that way (the tiers are then entered by hand).
export function tiersOf(v) {
  const parts = String(v ?? "").split(/;|\n/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const part of parts) {
    const sp = /(\d+(?:\.\d+)?)\s*%?\s*\/\s*(\d+(?:\.\d+)?)/.exec(part);
    if (!sp) return null;
    const rest = part.slice(sp.index + sp[0].length);
    const irr = /(\d+(?:\.\d+)?)\s*%/.exec(rest);
    out.push({ irrThreshold: irr && !/thereafter|above all/i.test(rest) ? Number(irr[1]) : null, lpSplit: Number(sp[1]), gpSplit: Number(sp[2]) });
  }
  if (!out.length || out.some((t) => Math.abs(t.lpSplit + t.gpSplit - 100) > 0.01)) return null;
  if (out.slice(0, -1).some((t) => t.irrThreshold == null) || out.at(-1).irrThreshold != null) {
    // The last tier is open-ended; the others need a hurdle.
    if (out.at(-1).irrThreshold != null && out.slice(0, -1).every((t) => t.irrThreshold != null)) out.push({ irrThreshold: null, lpSplit: out.at(-1).lpSplit, gpSplit: out.at(-1).gpSplit });
    else return null;
  }
  return out;
}
export const tiersLabel = (tiers) => (Array.isArray(tiers) ? tiers.map((t) => `${t.lpSplit}/${t.gpSplit}${t.irrThreshold != null ? ` to a ${t.irrThreshold}% IRR` : " thereafter"}`).join("; ") : "");
// "marginal" unless the document says the split applies to all distributions / profit once a hurdle is met.
export function tierMethodOf(v) {
  const s = String(v ?? "").toLowerCase();
  if (!s.trim()) return null;
  if (/cliff|all (distributions|profits?)|whole|look[- ]?back to the first dollar|retroactive/.test(s) && !/marginal|within (its|each) (tier|band)|only to/.test(s)) return "cliff";
  return "marginal";
}
// "LP commitments only" → "lp"; "LP and GP commitments" → "lp+gp" (Revenue Yield, 11/24).
export function feeBasisOf(v) {
  const s = String(v ?? "").toLowerCase();
  if (!s.trim()) return null;
  if (/\b(lp|limited partners?)\b[^.]*\bonly\b|excluding (the )?(gp|general partner|sponsor)|only (the )?(lp|limited partner)/.test(s)) return "lp";
  if (/\b(gp|general partner|sponsor)\b|all (partners|commitments)|total commitments/.test(s)) return "lp+gp";
  if (/\b(lp|limited partners?)\b/.test(s)) return "lp";
  return null;
}

const get = (o, path) => path.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
function set(o, path, v) {
  const ks = path.split(".");
  if (ks.length === 1) return { ...o, [path]: v };
  return { ...o, [ks[0]]: set(o[ks[0]] ?? {}, ks.slice(1).join("."), v) };
}
const same = (kind, a, b) => {
  if (a == null || a === "") return b == null || b === "";
  if (["money", "number", "days", "months", "years"].includes(kind)) return close(Number(a), Number(b), Math.max(0.5, Math.abs(Number(b)) * 0.0005));
  if (kind === "pct") return close(Number(a), Number(b), 0.005);
  if (typeof a === "object") return JSON.stringify(a) === JSON.stringify(b);
  return String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
};
const closingTotal = (cc) => Object.values(cc ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);

export function compareDoc(doc, { inputs = {}, terms = {} } = {}) {
  const abs = doc.abstract;
  const type = doc.doc_type;
  if (!abs) return [];
  const rows = [];
  if (DEAL_TARGETS[type]) {
    for (const [key, target, label, kind, fn] of DEAL_TARGETS[type]) {
      const raw = fieldValue(abs, type, key);
      if (raw == null) continue;
      const docValue = fn ? fn(raw, inputs, abs) : raw;
      if (docValue == null || (typeof docValue === "number" && !isFinite(docValue))) continue;
      let appValue = get(inputs, target);
      let differs = !same(kind, appValue, docValue);
      let note = "";
      if (target === "closingCosts") {
        appValue = closingTotal(inputs.closingCosts);
        differs = !close(appValue, raw, 0.5);
        note = "Replaces the closing cost lines with one line for the statement's total";
      }
      if (target === "noiYear1" && !inputs.noiOverrideEnabled) note = "Used only when NOI is entered directly (Direct NOI)";
      if (target === "purchasePrice" && isFinite(Number(appValue)) && isFinite(Number(docValue))) {
        const d = Number(docValue) - Number(appValue);
        if (d) note = `${d > 0 ? "+" : "−"}$${Math.abs(d).toLocaleString("en-US")} vs the underwritten price`;
      }
      rows.push({ key: `${key}→${target}`, docKey: key, target, label, kind: target === "closingCosts" ? "money" : kind, appValue, docValue: target === "closingCosts" ? raw : docValue, setValue: docValue, differs, note });
    }
  }
  if (type === "t12") {
    const sf = Number(inputs.squareFootage) || 0;
    for (const [key, target, label] of T12_TARGETS) {
      const annual = fieldValue(abs, type, key);
      if (annual == null || !(sf > 0)) continue;
      const psf = r2(annual / sf);
      const app = Number(inputs[target]) || 0;
      const variance = app ? ((psf - app) / app) * 100 : NaN;
      rows.push({ key: `${key}→${target}`, docKey: key, target, label, kind: "money", appValue: app, docValue: psf, setValue: psf, differs: !close(app, psf, 0.005), note: `$${Math.round(annual).toLocaleString("en-US")} / ${sf.toLocaleString("en-US")} SF${isFinite(variance) ? ` · ${variance >= 0 ? "+" : ""}${variance.toFixed(0)}% vs underwriting` : ""}`, flag: isFinite(variance) && Math.abs(variance) > 10 });
    }
    const fee = fieldValue(abs, type, "management_fee");
    const egr = ["gross_rent", "other_income", "recoveries"].map((k) => fieldValue(abs, type, k) ?? 0).reduce((a, b) => a + b, 0);
    if (fee != null && egr > 0) {
      const pct = r2((fee / egr) * 100);
      rows.push({ key: "management_fee→managementFeePct", docKey: "management_fee", target: "managementFeePct", label: "Management fee (% of revenue)", kind: "pct", appValue: inputs.managementFeePct, docValue: pct, setValue: pct, differs: !close(Number(inputs.managementFeePct), pct, 0.005), note: `$${Math.round(fee).toLocaleString("en-US")} / $${Math.round(egr).toLocaleString("en-US")} revenue` });
    }
  }
  if (["lpa", "ppm", "jva", "sma"].includes(type)) {
    const known = new Set((FIELDS_OF(type) ?? []).map(([k]) => k));
    for (const [key, target, label, kind] of TERM_TARGETS) {
      if (!known.has(key)) continue;
      const raw = fieldValue(abs, type, key);
      const v = kind === "basis" ? feeBasisOf(raw) : kind === "payee" ? payeeOf(raw) : kind === "tiers" ? tiersOf(raw) : kind === "tierMethod" ? tierMethodOf(raw) : kind === "authority" ? authorityOf(raw) : kind === "investorType" ? investorTypeOf(raw) : raw;
      if (v == null) continue;
      if (kind === "tiers" || kind === "tierMethod") {
        const show = (x) => (kind === "tiers" ? tiersLabel(x) : x === "cliff" ? "Cliff (one split on all profit)" : "Marginal (each split within its IRR band)");
        const cur = kind === "tiers" ? terms.tiers : terms.tierMethod ?? "marginal";
        rows.push({ key: `${key}→${target}`, docKey: key, target, label, kind: "text", appValue: show(cur), docValue: show(v), setValue: v, differs: JSON.stringify(cur) !== JSON.stringify(v), note: "", scope: "fund" });
        continue;
      }
      const curV = target.includes(".") ? terms[target.split(".")[0]]?.[target.split(".")[1]] : terms[target];
      const lbl = (x) => (kind === "authority" ? (x === "approval" ? "The client approves each deal" : x === "discretionary" ? "Discretionary" : x) : kind === "basis" ? (x === "lp" ? "LP commitments only" : x ? "LP + GP commitments" : x) : kind === "payee" ? ({ sponsor: "Sponsor", gp: "GP", third: "Third party (outsourced)" }[x] ?? "Sponsor") : x);
      rows.push({ key: `${key}→${target}`, docKey: key, target, label, kind: ["basis", "payee", "authority", "investorType"].includes(kind) ? "text" : kind, appValue: lbl(curV), docValue: lbl(v), setValue: v, differs: kind === "basis" ? (curV ?? "lp+gp") !== v || !terms.revenueYieldBasisSource : kind === "payee" ? (curV ?? "sponsor") !== v : !same(kind, curV, v), note: "", scope: "fund" });
    }
    // 1.1.29: an agreement can list several restrictions of the same kind
    // (two "other" clauses, say); each after the first gets a key of its own.
    const seenLimit = {};
    for (const l0 of abs.limits ?? []) {
      const nth = (seenLimit[l0.key] = (seenLimit[l0.key] ?? 0) + 1);
      const l = nth > 1 ? { ...l0, key: `${l0.key}_${nth}` } : l0;
      const cur = (terms.limits ?? []).find((x) => x.key === l.key);
      const docValue = l.unit === "text" ? l.limit : numberOf(l.limit);
      rows.push({ key: `limit:${l.key}`, docKey: l.key, target: `limits.${l.key}`, label: `Limit: ${l.label}`, kind: l.unit === "%" ? "pct" : l.unit === "years" ? "years" : l.unit === "$" ? "money" : "text", appValue: cur ? cur.limit : null, docValue, setValue: { ...l, limit: docValue }, differs: !cur || !same(l.unit === "text" ? "text" : "number", cur.limit, docValue), note: l.basis ?? "", limit: l, scope: "fund" });
    }
  }
  if (type === "rate_cap") {
    const cap = capFromDoc(doc, inputs);
    const cur = (inputs.executedCaps ?? []).find((x) => x.holdYear === cap.holdYear);
    rows.push({
      key: `executedCap:${cap.holdYear}`, docKey: "cap", target: "executedCaps", label: `Executed cap, hold year ${cap.holdYear} (${cap.holdYear === 1 ? "initial" : "renewal"})`, kind: "text",
      appValue: cur ? `${cur.provider}, ${cur.strikePct}% strike` : "modeled", docValue: `${cap.provider}${cap.rating ? ` (${cap.rating})` : ""}, ${cap.strikePct}% ${cap.index || "strike"}, ${cap.effective} to ${cap.termination}, $${Math.round(cap.premium || 0).toLocaleString("en-US")} premium`,
      setValue: cap, differs: JSON.stringify(cur ?? null) !== JSON.stringify(cap), note: "Uses the executed provider, strike, dates and premium for this cap in the cash flows",
    });
  }
  if (type === "ic_memo") {
    const snap = icSnapshot(abs);
    rows.push({ key: "icApproved", docKey: "ic", target: "icApproved", label: "As-approved baseline (reference; doesn't change the model)", kind: "text", appValue: inputs.icApproved ? `approved ${inputs.icApproved.approval_date ?? ""}` : null, docValue: `approved ${snap.approval_date ?? ""}, ${Object.keys(snap).length - 2} figures`, setValue: snap, differs: JSON.stringify(inputs.icApproved ?? null) !== JSON.stringify(snap) });
    const conds = (abs.conditions ?? []).map((c, i) => ({ id: `c${i + 1}`, text: c.text, deadline: c.deadline || "", done: false }));
    if (conds.length) {
      const keep = new Map((inputs.icConditions ?? []).map((c) => [c.text, c]));
      const merged = conds.map((c) => keep.get(c.text) ?? c);
      rows.push({ key: "icConditions", docKey: "conditions", target: "icConditions", label: "Conditions of approval (checklist)", kind: "text", appValue: (inputs.icConditions ?? []).length ? `${inputs.icConditions.length} conditions` : null, docValue: `${conds.length} conditions`, setValue: merged, differs: JSON.stringify((inputs.icConditions ?? []).map((c) => c.text)) !== JSON.stringify(conds.map((c) => c.text)) });
    }
  }
  return rows;
}

// IC memo → the as-approved snapshot stored on the deal.
export function icSnapshot(abs) {
  const out = { doc: abs.title ?? "IC memo" };
  for (const k of ["approval_date", "approvers", "price", "total_cost", "loan", "equity", "noi1", "going_in_cap", "exit_cap", "irr", "multiple", "coc1", "hold_years", "capex"]) {
    const v = fieldValue(abs, "ic_memo", k);
    if (v != null) out[k] = v;
  }
  return out;
}

// Sets a term; "fundPlanTargets.netIrrPct" sets the key inside that object.
export function setTermPath(terms, target, value) {
  if (!target.includes(".")) return { ...terms, [target]: value };
  const [a, b] = target.split(".");
  return { ...terms, [a]: { ...(terms[a] ?? {}), [b]: value } };
}

// Applies the chosen rows. Returns new inputs (deal types) or terms (fund
// types) and change-log entries ({ key, field, from, to }).
export function applyDoc(doc, keys, { inputs = {}, terms = {} } = {}) {
  const rows = compareDoc(doc, { inputs, terms }).filter((r) => keys.includes(r.key));
  let nextInputs = inputs;
  let nextTerms = terms;
  const entries = [];
  for (const r of rows) {
    if (r.scope === "fund") {
      if (r.target.startsWith("limits.")) {
        const limits = (nextTerms.limits ?? []).filter((x) => x.key !== r.docKey);
        nextTerms = { ...nextTerms, limits: [...limits, { ...r.setValue, docId: doc.id, quote: r.limit.evidence?.[0]?.quote ?? "" }] };
      } else {
        // 1.1.29: remember the term came from the agreement (the setup review page shows it).
        nextTerms = { ...setTermPath(nextTerms, r.target, r.setValue), termSources: { ...(nextTerms.termSources ?? {}), [r.target]: "doc" } };
        if (r.target === "subLineSizePct") nextTerms.subLineEnabled = r.setValue > 0;
        if (r.target === "revenueYieldBasis") nextTerms.revenueYieldBasisSource = "doc";
      }
    } else if (r.target === "executedCaps") {
      nextInputs = applyExecutedCap(nextInputs, r.setValue);
    } else {
      nextInputs = set(nextInputs, r.target, r.setValue);
      // 1.2.5: a recourse term read from the loan document keeps the document's words beside it, and is marked as read (not typed).
      if (r.target.startsWith("loanTerms.") && RECOURSE_FIELDS.includes(r.target.slice(10))) {
        const f = r.target.slice(10);
        const quote = (doc.abstract?.fields ?? []).find((x) => x.key === r.docKey)?.evidence?.[0]?.quote ?? "";
        nextInputs = set(set(nextInputs, `loanTerms.recourseSource.${f}`, doc.doc_type === "loan_term_sheet" ? "termsheet" : "doc"), `loanTerms.recourseQuotes.${f}`, quote);
      }
      if (r.target === "squareFootage" && nextInputs.units?.length) {/* rent roll units keep their own SF */}
    }
    entries.push({ key: r.target, field: r.label, from: r.appValue ?? undefined, to: typeof r.setValue === "object" ? r.docValue : r.setValue });
  }
  if (doc.doc_type === "closing_acq" && rows.length) nextInputs = set(nextInputs, "actualBasis.docId", doc.id);
  if (doc.doc_type === "closing_disp" && rows.length) nextInputs = set(nextInputs, "realizedSaleDocId", doc.id);
  if (doc.doc_type === "loan" && rows.length) nextInputs = set(nextInputs, "loanTerms.docId", doc.id);
  if (doc.doc_type === "loan_term_sheet" && rows.length) nextInputs = set(nextInputs, "loanTerms.termSheetDocId", doc.id);
  return { inputs: nextInputs, terms: nextTerms, entries };
}

// ─── Rent roll ───────────────────────────────────────────────────────────────
export function docUnit(u, base, inputs) {
  const leaseEnd = dateOf(u.lease_end) || "";
  const occupied = String(u.status ?? "occupied").toLowerCase() !== "vacant";
  // 1.1.31: a rent roll that gives no business or lease start for a unit
  // keeps what the unit has, as long as the tenant is the same (it used to
  // blank both without showing or logging it).
  const sameTenant = occupied && String(u.tenant ?? "").trim().toLowerCase() === String(base.tenantName ?? "").trim().toLowerCase();
  const business = u.business ?? (sameTenant ? base.businessDescription ?? "" : "");
  return {
    ...base,
    name: String(u.name ?? base.name),
    squareFeet: numberOf(u.sf) || base.squareFeet,
    tenantName: occupied ? String(u.tenant ?? "") : "",
    businessDescription: business,
    sicCode: suggestSic(business) || base.sicCode || "",
    leaseStatus: occupied ? "occupied" : "vacant",
    leaseType: ["NNN", "MG", "Gross"].includes(u.lease_type) ? u.lease_type : base.leaseType,
    currentRentPSF: isFinite(numberOf(u.rent_psf)) ? numberOf(u.rent_psf) : base.currentRentPSF,
    annualEscalationPct: isFinite(numberOf(u.escalation_pct)) ? numberOf(u.escalation_pct) : base.annualEscalationPct,
    leaseStart: dateOf(u.lease_start) || (sameTenant ? base.leaseStart || "" : ""),
    leaseEnd,
    monthsRemaining: occupied ? Math.max(1, monthsRemainingFor(inputs, leaseEnd) ?? base.monthsRemaining ?? 12) : 0,
  };
}
const UNIT_KEYS = [["tenantName", "Tenant"], ["squareFeet", "SF"], ["leaseStatus", "Status"], ["leaseType", "Lease type"], ["currentRentPSF", "Rent $/SF"], ["leaseEnd", "Lease end"], ["annualEscalationPct", "Escalation %"]];

// New, changed and removed units (matched by unit name).
export function rentRollDiff(abs, units, inputs, newUnit) {
  const byName = new Map(units.map((u) => [String(u.name).trim().toLowerCase(), u]));
  const seen = new Set();
  const added = [];
  const changed = [];
  for (const du of abs.units ?? []) {
    const k = String(du.name).trim().toLowerCase();
    const cur = byName.get(k);
    if (!cur) { added.push(docUnit(du, newUnit(String(du.name), numberOf(du.sf) || 0), inputs)); continue; }
    seen.add(k);
    const next = docUnit(du, cur, inputs);
    const diffs = UNIT_KEYS.filter(([f]) => !same(typeof next[f] === "number" ? "number" : "text", cur[f], next[f])).map(([f, l]) => ({ field: f, label: l, from: cur[f], to: next[f] }));
    if (diffs.length) changed.push({ unit: next, before: cur, diffs });
  }
  const removed = units.filter((u) => !seen.has(String(u.name).trim().toLowerCase()) && !added.some((a) => a.name === u.name));
  return { added, changed, removed, unchanged: seen.size - changed.length };
}

// mode "merge": update matches and add new units, keep the rest; "replace":
// the rent roll becomes the document's units (matched units keep their ids
// and assumptions).
export function applyRentRoll(abs, units, inputs, newUnit, mode = "merge") {
  const d = rentRollDiff(abs, units, inputs, newUnit);
  const changedBy = new Map(d.changed.map((c) => [c.before.id, c.unit]));
  let out = units.map((u) => changedBy.get(u.id) ?? u);
  if (mode === "replace") {
    const removedIds = new Set(d.removed.map((u) => u.id));
    out = out.filter((u) => !removedIds.has(u.id));
  }
  out = [...out, ...d.added];
  const entries = [
    ...d.changed.flatMap((c) => c.diffs.map((x) => ({ key: x.field, field: x.label, from: x.from, to: x.to, unitId: c.unit.id, unitName: c.unit.name }))),
    ...d.added.map((u) => ({ key: "unit", field: "Unit added", from: undefined, to: `${u.squareFeet} SF${u.tenantName ? ` · ${u.tenantName}` : ""}`, unitId: u.id, unitName: u.name })),
    ...(mode === "replace" ? d.removed.map((u) => ({ key: "unit", field: "Unit removed", from: `${u.squareFeet} SF${u.tenantName ? ` · ${u.tenantName}` : ""}`, to: undefined, unitId: u.id, unitName: u.name })) : []),
  ];
  return { units: out, entries, diff: d };
}

// 1.2.41: only the units the person ticked (Rent Roll, a PDF read in the app). names: the document's unit names to
// take. Ticked units are updated or added; nothing is removed, and a unit not ticked is left as it is.
export function applyRentRollPicked(abs, units, inputs, newUnit, names) {
  const pick = new Set([...names].map((x) => String(x).trim().toLowerCase()));
  return applyRentRoll({ ...abs, units: (abs.units ?? []).filter((u) => pick.has(String(u.name).trim().toLowerCase())) }, units, inputs, newUnit, "merge");
}

// ─── Insurance ───────────────────────────────────────────────────────────────
const amt = (re, s) => {
  const m = s.match(re);
  return m ? Number(m[1].replace(/,/g, "")) : NaN;
};
// A lease's insurance requirements from its abstract.
export function leaseInsuranceRequirements(leaseAbs) {
  const f = leaseField(leaseAbs, "insurance_requirements");
  if (!f) return null;
  const s = String(f.value);
  return {
    cglOccurrence: amt(/(?:CGL|general liability)[^;]*?\$([\d,]+)[^;$]*?per occurrence/i, s),
    cglAggregate: amt(/\$([\d,]+)[^;$]*?aggregate/i, s),
    umbrella: amt(/umbrella[^;]*?\$([\d,]+)/i, s),
    auto: amt(/auto[^;]*?\$([\d,]+)/i, s),
    pollution: amt(/pollution[^;]*?\$([\d,]+)/i, s),
    workersComp: /workers'? ?comp/i.test(s),
    additionalInsured: /additional insured/i.test(s),
    waiver: /waiver of subrogation/i.test(s),
    clause: f.clause ?? "",
    text: s,
  };
}

// Gaps in a certificate: lapsed or expiring policies (60 days), and, for a
// tenant certificate, anything below the lease's requirements.
export function insuranceGaps(certAbs, { leaseAbs = null, asOf = todayLocalISO() } = {}) {
  const gaps = [];
  const pols = certAbs?.policies ?? [];
  const pol = (c) => pols.find((p) => String(p.coverage).toLowerCase() === c);
  const soon = new Date(new Date(`${asOf}T00:00:00Z`).getTime() + 60 * 86400000).toISOString().slice(0, 10);
  for (const p of pols) {
    const exp = dateOf(p.expiry) || p.expiry;
    if (exp && exp < asOf) gaps.push({ severity: "high", text: `${p.coverage} policy ${p.policy_no ?? ""} expired ${exp}` });
    else if (exp && exp <= soon) gaps.push({ severity: "medium", text: `${p.coverage} policy ${p.policy_no ?? ""} expires ${exp} (within 60 days)` });
  }
  const req = leaseAbs ? leaseInsuranceRequirements(leaseAbs) : null;
  if (req) {
    const need = (label, cov, field, min) => {
      if (!isFinite(min)) return;
      const p = pol(cov);
      const have = p ? numberOf(p[field] ?? p.limit) : NaN;
      if (!p) gaps.push({ severity: "high", text: `No ${label} on the certificate; the lease requires $${min.toLocaleString("en-US")}` });
      else if (!(have >= min)) gaps.push({ severity: "high", text: `${label} $${(have || 0).toLocaleString("en-US")} is below the lease's $${min.toLocaleString("en-US")}` });
    };
    need("general liability per occurrence", "cgl", "per_occurrence", req.cglOccurrence);
    need("general liability aggregate", "cgl", "aggregate", req.cglAggregate);
    need("umbrella", "umbrella", "limit", req.umbrella);
    need("auto liability", "auto", "limit", req.auto);
    need("pollution liability", "pollution", "limit", req.pollution);
    if (req.workersComp && !pol("workers_comp")) gaps.push({ severity: "medium", text: "No workers' compensation on the certificate; the lease requires it" });
    if (req.additionalInsured && pol("cgl") && pol("cgl").additional_insured !== true) gaps.push({ severity: "medium", text: "Landlord not shown as additional insured on the general liability policy" });
    if (req.waiver && !pols.some((p) => p.waiver_of_subrogation === true)) gaps.push({ severity: "low", text: "No waiver of subrogation shown" });
  }
  return gaps;
}

// Insurance the lender requires (from the loan agreement's abstract) against
// the owner's certificate (phase L leftover, 11/24). Returns gaps like
// insuranceGaps, each prefixed "Lender requires". No terms read in → [].
export function loanInsuranceRequirements(loanAbs) {
  if (!loanAbs) return null;
  const v = (k) => fieldValue(loanAbs, "loan", k);
  const r = {
    propertyBasis: v("ins_property_basis"), propertyMin: v("ins_property_min"), maxDeductible: v("ins_max_deductible"),
    cglOccurrence: v("ins_cgl_occurrence"), cglAggregate: v("ins_cgl_aggregate"), umbrella: v("ins_umbrella"),
    lossOfRentsMonths: v("ins_loss_of_rents_months"), flood: v("ins_flood"), floodMin: v("ins_flood_min"),
    minRating: v("ins_min_rating"), lenderNamed: v("ins_lender_named"), lender: v("lender"),
  };
  return Object.entries(r).some(([k, x]) => k !== "lender" && x != null && x !== "") ? r : null;
}
// A.M. Best ratings in order, best first; ratings outside the list compare as unknown.
const BEST = ["A++", "A+", "A", "A-", "B++", "B+", "B", "B-", "C++", "C+", "C", "C-"];
const bestRank = (s) => { const m = String(s ?? "").toUpperCase().match(/\b([ABC][+-]{0,2})(?=\s|$|,|\/)/); return m ? BEST.indexOf(m[1]) : -1; };
const notRequired = (s) => /\b(not required|none|n\/a|no)\b/i.test(String(s ?? ""));
export function lenderInsuranceGaps(certAbs, loanAbs) {
  const req = loanInsuranceRequirements(loanAbs);
  if (!req) return [];
  const gaps = [];
  const pols = certAbs?.policies ?? [];
  const pol = (c) => pols.find((p) => String(p.coverage).toLowerCase() === c);
  const amt = (p, field) => (p ? numberOf(p[field] ?? p.limit) : NaN);
  const $ = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
  const L = "the loan";
  const prop = pol("property");
  if (req.propertyMin != null || req.propertyBasis) {
    if (!prop) gaps.push({ severity: "high", text: `No property policy on the certificate; ${L} requires ${req.propertyBasis || $(req.propertyMin)}` });
    else if (req.propertyMin != null && !(amt(prop, "limit") >= req.propertyMin)) gaps.push({ severity: "high", text: `Property limit ${$(amt(prop, "limit") || 0)} is below ${L}'s ${$(req.propertyMin)}` });
  }
  if (req.maxDeductible != null) for (const p of pols) { const d = numberOf(p.deductible); if (isFinite(d) && d > req.maxDeductible) gaps.push({ severity: "medium", text: `${p.coverage} deductible ${$(d)} is above ${L}'s maximum ${$(req.maxDeductible)}` }); }
  const need = (label, cov, field, min) => {
    if (min == null) return;
    const p = pol(cov);
    if (!p) gaps.push({ severity: "high", text: `No ${label} on the certificate; ${L} requires ${$(min)}` });
    else if (!(amt(p, field) >= min)) gaps.push({ severity: "high", text: `${label} ${$(amt(p, field) || 0)} is below ${L}'s ${$(min)}` });
  };
  need("general liability per occurrence", "cgl", "per_occurrence", req.cglOccurrence);
  need("general liability aggregate", "cgl", "aggregate", req.cglAggregate);
  need("umbrella", "umbrella", "limit", req.umbrella);
  if (req.lossOfRentsMonths > 0 && !pol("loss_of_rents")) gaps.push({ severity: "high", text: `No loss of rents cover on the certificate; ${L} requires ${req.lossOfRentsMonths} months` });
  if (req.flood && !notRequired(req.flood)) {
    if (!pol("flood")) gaps.push({ severity: "high", text: `No flood policy on the certificate; ${L} requires it (${req.flood})` });
    else if (req.floodMin != null && !(amt(pol("flood"), "limit") >= req.floodMin)) gaps.push({ severity: "high", text: `Flood limit ${$(amt(pol("flood"), "limit") || 0)} is below ${L}'s ${$(req.floodMin)}` });
  }
  if (req.minRating) {
    const need = bestRank(req.minRating), have = bestRank(certAbs?.fields ? fieldValue(certAbs, "insurance_cert", "insurer_rating") : null);
    if (need >= 0 && have >= 0 && have > need) gaps.push({ severity: "medium", text: `Insurer rated ${BEST[have]}, below ${L}'s minimum ${BEST[need]}` });
    else if (need >= 0 && have < 0) gaps.push({ severity: "low", text: `Insurer rating not shown; ${L} requires ${BEST[need]} or better` });
  }
  if (req.lenderNamed && !notRequired(req.lenderNamed) && req.lender) {
    const holder = String(certAbs?.fields ? fieldValue(certAbs, "insurance_cert", "holder") ?? "" : "").toLowerCase();
    const key = String(req.lender).toLowerCase().replace(/[,.]/g, "").split(/\s+/).filter((w) => w.length > 2 && !["the", "bank", "national", "association", "llc", "inc"].includes(w))[0];
    if (key && !holder.includes(key)) gaps.push({ severity: "medium", text: `${req.lender} not shown as certificate holder (mortgagee / loss payee); ${L} requires it` });
  }
  return gaps.map((g) => ({ ...g, source: "loan" }));
}

// ─── IC approved vs current ──────────────────────────────────────────────────
// results: underwrite(inputs). Returns rows [{ label, approved, current, diff, kind }].
export function icVariance(ic, inputs, results) {
  if (!ic) return [];
  const cf1 = results?.annualCashFlows?.[0] ?? {};
  const eq = results?.debt?.equityRequired;
  const cur = {
    price: inputs.purchasePrice,
    total_cost: (inputs.purchasePrice ?? 0) + (results?.closingCosts?.total ?? closingTotal(inputs.closingCosts)) + (inputs.capexBudget ?? 0),
    loan: results?.debt?.loanAmount,
    equity: eq,
    noi1: cf1.noi,
    going_in_cap: inputs.purchasePrice ? (cf1.noi / inputs.purchasePrice) * 100 : NaN,
    exit_cap: inputs.exitCapRatePct,
    irr: results?.returns?.irr,
    multiple: results?.returns?.equityMultiple,
    coc1: eq ? (cf1.pretaxCashFlow / eq) * 100 : NaN,
    hold_years: inputs.holdPeriodYears,
    capex: inputs.capexBudget,
  };
  const LBL = { price: ["Price", "money"], total_cost: ["Total cost", "money"], loan: ["Loan", "money"], equity: ["Equity", "money"], noi1: ["Year-1 NOI", "money"], going_in_cap: ["Going-in cap", "pct"], exit_cap: ["Exit cap", "pct"], irr: ["IRR", "pct"], multiple: ["Multiple", "x"], coc1: ["Year-1 cash-on-cash", "pct"], hold_years: ["Hold (years)", "number"], capex: ["Capex", "money"] };
  return Object.entries(LBL)
    .filter(([k]) => ic[k] != null)
    .map(([k, [label, kind]]) => ({ key: k, label, kind, approved: ic[k], current: cur[k], diff: isFinite(cur[k]) ? cur[k] - ic[k] : NaN }));
}

export const typeLabel = (t) => TYPE[t]?.label ?? t;
export { docField };

// ─── Loan agreement and rate caps (phase F) ──────────────────────────────────
// A cap confirmation → { holdYear, provider, rating, strikePct (index strike),
// effective, termination, notional, premium, index, docId }. The hold year is
// the year of the hold its effective date falls in.
export function capFromDoc(doc, inputs = {}) {
  const a = doc.abstract;
  const v = (k) => fieldValue(a, "rate_cap", k);
  const effective = v("effective_date") ?? "";
  const acq = inputs.acquisitionDate || effective;
  const holdYear = effective && acq ? Math.max(1, Math.floor(monthsBetween(acq, effective) / 12 + 1e-6) + 1) : 1;
  return {
    holdYear, provider: v("counterparty") ?? "", rating: v("counterparty_rating") ?? "", strikePct: v("strike_pct"), effective, termination: v("termination_date") ?? "",
    notional: v("notional"), premium: v("premium"), index: v("index") ?? "", tradeDate: v("trade_date") ?? "", docId: doc.id,
  };
}

// Records the executed cap and puts its terms in the cash flows: the premium
// (initial cap or that year's replacement), the all-in strike (index strike
// + spread) for the years it covers, and the provider.
export function applyExecutedCap(inputs, cap) {
  const caps = [...(inputs.executedCaps ?? []).filter((x) => x.holdYear !== cap.holdYear), cap].sort((a, b) => a.holdYear - b.holdYear);
  const next = { ...inputs, executedCaps: caps };
  if (isFinite(cap.premium)) {
    if (cap.holdYear === 1) next.capPremiumAmount = cap.premium;
    else {
      const repl = [...(inputs.capReplacementCosts ?? [])];
      repl[cap.holdYear - 2] = cap.premium;
      next.capReplacementCosts = repl;
    }
  }
  if (isFinite(cap.strikePct)) {
    const years = Math.max(1, Math.round(monthsBetween(cap.effective, cap.termination) / 12) || 1);
    const byYear = [...(inputs.capStrikeRatesByYear ?? [])];
    for (let y = cap.holdYear - 1; y < cap.holdYear - 1 + years; y++) byYear[y] = r2(cap.strikePct + (Number(inputs.spreadPct) || 0));
    next.capStrikeRatesByYear = byYear;
    if (cap.holdYear === 1) next.capStrikeRatePct = byYear[0];
  }
  return next;
}

// Rating scale (S&P / Fitch style; Moody's mapped) for comparing ratings.
const SCALE = ["AAA", "AA+", "AA", "AA-", "A+", "A", "A-", "BBB+", "BBB", "BBB-", "BB+", "BB", "BB-", "B+", "B", "B-"];
const MOODYS = { Aaa: "AAA", Aa1: "AA+", Aa2: "AA", Aa3: "AA-", A1: "A+", A2: "A", A3: "A-", Baa1: "BBB+", Baa2: "BBB", Baa3: "BBB-" };
export function ratingRank(r) {
  const m = String(r ?? "").match(/\b(AAA|AA[+-]?|A[+-]?|BBB[+-]?|BB[+-]?|B[+-]?|Aaa|Aa[123]|A[123]|Baa[123])(?![a-z])/);
  if (!m) return NaN;
  const k = MOODYS[m[1]] ?? m[1];
  return SCALE.indexOf(k);
}

// Checks an executed cap against the loan's cap requirement and the loan:
// strike at or below the maximum, notional at least the loan, term to the
// maturity or the next extension (or at least the required term), rating at
// or above the minimum. Returns [{ severity, text }].
export function capChecks(cap, inputs = {}) {
  const out = [];
  const lt = inputs.loanTerms ?? {};
  if (isFinite(lt.capMaxStrikePct) && isFinite(cap.strikePct) && cap.strikePct > lt.capMaxStrikePct + 1e-9) out.push({ severity: "high", text: `Strike ${cap.strikePct}% is above the loan's maximum ${lt.capMaxStrikePct}%` });
  const loan = Number(inputs.loanAmountActual) || NaN;
  if (isFinite(loan) && isFinite(cap.notional) && cap.notional < loan - 0.5) out.push({ severity: "high", text: `Notional $${cap.notional.toLocaleString("en-US")} is below the loan of $${loan.toLocaleString("en-US")}` });
  if (lt.capMinRating && cap.rating) {
    const have = ratingRank(cap.rating), need = ratingRank(lt.capMinRating);
    if (isFinite(have) && isFinite(need) && have > need) out.push({ severity: "high", text: `Counterparty rated ${cap.rating}, below the loan's minimum ${lt.capMinRating}` });
  } else if (lt.capMinRating && !cap.rating) out.push({ severity: "medium", text: "The confirmation doesn't state the counterparty's rating" });
  const months = monthsBetween(cap.effective, cap.termination);
  if (isFinite(months) && months < 11.5) out.push({ severity: "medium", text: `Cap term ${Math.round(months)} months is under a year` });
  if (lt.maturityDate && cap.termination && cap.termination < lt.maturityDate) {
    const yearsLeft = monthsBetween(cap.termination, lt.maturityDate) / 12;
    out.push({ severity: "low", text: `Expires ${cap.termination}, before the loan matures (${lt.maturityDate}): a replacement cap is needed${yearsLeft > 0 ? ` for about ${yearsLeft.toFixed(1)} more years` : ""}` });
  }
  if (!lt.capMaxStrikePct && !lt.capMinRating) out.push({ severity: "low", text: "No loan agreement applied yet: apply it to check the cap against the loan's requirement" });
  return out;
}

// Covenant tests by year from the model: DSCR, debt yield and LTV (on the
// cost at each year end: the price plus capex spent) against the loan's
// covenants (1.1.33: lib/covenants, the document first, then the Debt tab).
export function covenantTests(inputs, results) {
  const cov = covenantsOf(inputs);
  const cfs = results?.annualCashFlows ?? [];
  return cfs.map((c, i) => {
    const dscr = c.debtService > 0 ? c.noi / c.debtService : NaN;
    const dy = c.loanBalance > 0 ? (c.noi / c.loanBalance) * 100 : NaN;
    const cost = costAt(inputs, results, 12 * (i + 1));
    const ltv = cost > 0 ? (c.loanBalance / cost) * 100 : NaN;
    return {
      year: i + 1, dscr, debtYield: dy, ltv,
      dscrOk: cov.minDscr == null || !isFinite(dscr) || dscr >= cov.minDscr,
      dyOk: cov.minDebtYieldPct == null || !isFinite(dy) || dy >= cov.minDebtYieldPct,
      ltvOk: cov.maxLtvPct == null || !isFinite(ltv) || ltv <= cov.maxLtvPct,
    };
  });
}

// ─── Appraisal → Valuations (phase G) ────────────────────────────────────────
// The quarter is the one the effective date of value falls in. The mark is
// { value, source: "appraisal", appraiser, capRate, notes, docId, page }.
// results: underwrite(inputs), for the NOI and cap rate comparison.
export function appraisalMark(doc, inputs = {}, marks = {}, results = null) {
  const a = doc.abstract;
  const v = (k) => fieldValue(a, "appraisal", k);
  const eff = v("effective_date");
  const value = v("value");
  if (!eff || !(value > 0)) return null;
  const q = quarterEnd(eff);
  const acq = inputs.acquisitionDate || eff;
  const heldAtCost = q === quarterEnd(acq) || q <= addMonthsISO(acq, COST_HOLD_MONTHS);
  const page = docField(a, "value")?.evidence?.[0]?.page ?? null;
  const mark = {
    value, source: "appraisal", appraiser: v("appraiser") ?? "", capRate: v("cap_rate") ?? "",
    notes: `From appraisal${doc.title ? ` (${doc.title})` : ""}, effective ${eff}${page ? `, p. ${page}` : ""}`, docId: doc.id, page,
  };
  const cur = marks[q] ?? {};
  const rows = [
    ["value", "Fair value ($)", "money"], ["source", "Source", "text"], ["appraiser", "Appraiser", "text"], ["capRate", "Cap rate (%)", "pct"],
  ].map(([k, label, kind]) => ({ key: k, label, kind, appValue: cur[k], docValue: mark[k], differs: !same(kind, cur[k], mark[k]) }));
  // Appraisal vs underwriting: NOI of the hold year the date falls in, the
  // going-in cap (year-1 NOI ÷ price) and the exit cap.
  const yr = Math.max(1, Math.min(results?.annualCashFlows?.length ?? 1, Math.floor(monthsBetween(acq, eff) / 12) + 1));
  const uwNOI = results?.annualCashFlows?.[yr - 1]?.noi;
  const noi = v("noi");
  const cap = v("cap_rate");
  const goingIn = results && inputs.purchasePrice ? (results.annualCashFlows[0].noi / inputs.purchasePrice) * 100 : NaN;
  const vsUw = [
    noi != null && isFinite(uwNOI) ? { label: `NOI vs underwritten year ${yr}`, appraisal: noi, underwriting: uwNOI, kind: "money", diffPct: ((noi - uwNOI) / uwNOI) * 100 } : null,
    cap != null && isFinite(goingIn) ? { label: "Cap rate vs going-in cap", appraisal: cap, underwriting: goingIn, kind: "pct", diffBp: (cap - goingIn) * 100 } : null,
    cap != null && isFinite(inputs.exitCapRatePct) ? { label: "Cap rate vs exit cap", appraisal: cap, underwriting: inputs.exitCapRatePct, kind: "pct", diffBp: (cap - inputs.exitCapRatePct) * 100 } : null,
    isFinite(value) && inputs.purchasePrice ? { label: "Value vs purchase price", appraisal: value, underwriting: inputs.purchasePrice, kind: "money", diffPct: ((value - inputs.purchasePrice) / inputs.purchasePrice) * 100 } : null,
  ].filter(Boolean);
  return { quarter: q, quarterLabel: quarterLabel(q), heldAtCost, mark, rows, vsUw, existing: cur.value > 0 ? cur : null };
}

// ─── Estoppels, CAM reconciliation and billing (phase H) ─────────────────────
const low = (x) => String(x ?? "").toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
// The lease (abstracted, same asset) whose tenant matches a name.
export function leaseForTenant(leases, dealId, tenant) {
  const t = low(tenant).split(" ").slice(0, 2).join(" ");
  return (leases ?? []).find((l) => l.deal_id === dealId && l.abstract && t && (low(l.tenant).startsWith(t) || low(leaseField(l.abstract, "tenant")?.value).startsWith(t))) ?? null;
}
// The abstract's monthly rent on a date (rent schedule rows, all spaces).
export function scheduledMonthlyRent(abs, iso) {
  const rows = (abs?.rent_schedule ?? []).filter((r) => r.start && r.start <= iso && (!r.end || iso <= r.end));
  return rows.length ? rows.reduce((s, r) => s + (Number(r.monthly_rent) || 0), 0) : NaN;
}
const absDate = (abs, key) => dateOf(leaseField(abs, key)?.value);
const absMoney = (abs, key) => numberOf(leaseField(abs, key)?.value);
const pctIn = (text) => Number(String(text ?? "").match(/(\d+(?:\.\d+)?)\s*%/)?.[1]);

// Estoppel vs the lease abstract and the rent roll unit. Returns rows
// [{ label, estoppel, lease, unit, ok, severity }].
export function estoppelChecks(doc, leaseAbs, unit) {
  const a = doc.abstract;
  const v = (k) => fieldValue(a, "estoppel", k);
  const asOf = v("estoppel_date") || todayLocalISO();
  const out = [];
  const add = (label, est, lease, unitVal, ok, severity = "high") => out.push({ label, estoppel: est, lease, unit: unitVal, ok, severity: ok ? "ok" : severity });
  if (leaseAbs) {
    const exp = absDate(leaseAbs, "expiration_date"), com = absDate(leaseAbs, "commencement_date");
    if (v("expiration_date")) add("Expiration", v("expiration_date"), exp, unit?.leaseEnd ?? "", v("expiration_date") === exp && (!unit?.leaseEnd || unit.leaseEnd === exp));
    if (v("commencement_date")) add("Commencement", v("commencement_date"), com, unit?.leaseStart ?? "", v("commencement_date") === com);
    if (v("monthly_rent") != null) {
      const lr = scheduledMonthlyRent(leaseAbs, asOf);
      const ur = unit ? r2(((unit.currentRentPSF ?? 0) * (unit.squareFeet ?? 0)) / 12) : NaN;
      add("Monthly base rent", v("monthly_rent"), r2(lr), ur, close(v("monthly_rent"), lr, 0.5), "high");
    }
    if (v("security_deposit") != null) {
      const ld = absMoney(leaseAbs, "security_deposit");
      add("Security deposit", v("security_deposit"), ld, unit?.securityDeposit ?? "", close(v("security_deposit"), ld, 0.5) && (unit?.securityDeposit == null || unit.securityDeposit === "" || close(v("security_deposit"), Number(unit.securityDeposit), 0.5)), "medium");
    }
    if (v("renewal_options") != null) {
      const lo = String(leaseField(leaseAbs, "renewal_option")?.value ?? "");
      const n = (t) => (/^none|no option/i.test(t) ? 0 : Number(t.match(/\((\d+)\)/)?.[1] ?? (t.match(/\b(one|two|three)\b/i) ? { one: 1, two: 2, three: 3 }[t.match(/\b(one|two|three)\b/i)[1].toLowerCase()] : NaN)));
      add("Renewal options", v("renewal_options"), lo.slice(0, 80), unit?.renewalOptions ?? "", n(String(v("renewal_options"))) === n(lo), "medium");
    }
    if (v("amendments") != null) {
      const docs = Math.max(0, (leaseAbs.documents ?? []).length - 1);
      const est = /^none/i.test(String(v("amendments"))) ? 0 : (String(v("amendments")).match(/amendment/gi) ?? []).length || 1;
      add("Amendments", v("amendments"), `${docs} in the abstract`, "", est === docs, "medium");
    }
  }
  for (const [k, label] of [["tenant_defaults", "Tenant defaults"], ["landlord_defaults", "Landlord defaults or claims"]]) {
    const t = v(k);
    if (t != null) add(label, t, "", "", /^(none|no )/i.test(String(t).trim()), k === "landlord_defaults" ? "high" : "medium");
  }
  if (v("prepaid_rent") > 0) add("Prepaid rent", v("prepaid_rent"), "", "", false, "medium");
  return out;
}

// CAM reconciliation: per tenant, the recoverable amount under the lease
// (pro rata share; management fee capped at the lease's % of revenue; base
// year deducted) vs the amount billed. Returns { tenants: [...], fee }.
export function camCheck(doc, leases) {
  const a = doc.abstract;
  const v = (k) => fieldValue(a, "cam", k);
  const opex = v("total_opex"), fee = v("management_fee"), rev = v("gross_revenue");
  const tenants = (a.tenants ?? []).map((t) => {
    const lease = leaseForTenant(leases, doc.deal_id, t.tenant);
    const billed = numberOf(t.billed);
    if (!lease) return { tenant: t.tenant, billed, noLease: true };
    const share = pctIn(leaseField(lease.abstract, "pro_rata_share")?.value);
    const feeCap = pctIn(leaseField(lease.abstract, "management_fee")?.value);
    const excessFee = isFinite(feeCap) && isFinite(fee) && isFinite(rev) ? Math.max(0, fee - (feeCap / 100) * rev) : 0;
    const baseYear = numberOf(t.base_year_amount) || 0;
    const recoverable = isFinite(share) && isFinite(opex) ? r2((share / 100) * (opex - excessFee) - baseYear) : NaN;
    const billedShare = numberOf(t.share_pct);
    const issues = [];
    if (isFinite(billedShare) && isFinite(share) && Math.abs(billedShare - share) > 0.005) issues.push(`billed at ${billedShare}% share; the lease says ${share}%`);
    if (excessFee > 0.5) issues.push(`management fee is ${((fee / rev) * 100).toFixed(2)}% of revenue, over the lease's ${feeCap}% cap ($${Math.round(excessFee).toLocaleString("en-US")} not recoverable)`);
    return { tenant: t.tenant, leaseId: lease.id, share, billedShare, feeCap, recoverable, billed, diff: isFinite(recoverable) ? r2(billed - recoverable) : NaN, issues };
  });
  return { tenants, fee: { fee, rev, pct: isFinite(fee) && rev ? (fee / rev) * 100 : NaN } };
}

// Billing: each charge's base rent vs the lease's scheduled monthly rent.
export function billingCheck(doc, leases) {
  return (doc.abstract.charges ?? []).map((c) => {
    const lease = leaseForTenant(leases, doc.deal_id, c.tenant);
    const iso = /^\d{4}-\d{2}$/.test(c.month) ? `${c.month}-01` : dateOf(c.month);
    const billed = numberOf(c.base_rent);
    const due = lease && iso ? r2(scheduledMonthlyRent(lease.abstract, iso)) : NaN;
    return { tenant: c.tenant, month: c.month, billed, due, diff: isFinite(due) ? r2(billed - due) : NaN, noLease: !lease };
  });
}
