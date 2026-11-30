// 1.2.5 (user, 11/30; mockup docs/mockups/loans_123_*, "yes to all"): what a
// loan asks of the people behind it.
//   - Recourse: non-recourse (with the standard bad boy carve-outs), partial
//     recourse (a percent of the loan or a dollar amount) or full recourse.
//   - The bad boy (carve-out) guarantee: given by the GP entity, the GP
//     Principal (a named person) or both; the names are held.
//   - Other guarantees: completion, payment / carry, environmental indemnity,
//     each yes or no with who gives it.
//   - Guarantor covenants: minimum net worth and minimum liquidity (held; no
//     reminder until 1.3).
//   - Crossed loans: the other assets of the same portfolio this loan is
//     crossed with (cross-default, cross-collateral or both). Crossing is
//     two-way: typed on one loan, it shows on both.
// Every term is on the asset as inputs.loanTerms.<field>. It is read from the
// term sheet or loan agreement (lib/dealDocApply.js, with the document's
// words kept beside it) or typed by hand on the Debt tab; each field shows
// which. Nothing here changes a return.

const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const txt = (v) => String(v ?? "").trim();

export const RECOURSE_TYPES = [["non", "Non-recourse"], ["partial", "Partial recourse"], ["full", "Full recourse"]];
export const BAD_BOY_BY = [["gp", "GP entity"], ["principal", "GP Principal"], ["both", "GP and GP Principal"]];
export const CROSS_TYPES = [["default", "Cross-default"], ["collateral", "Cross-collateral"], ["both", "Cross-default and cross-collateral"]];
export const GUARANTEES = [["completion", "completionGuarantee", "completionBy", "Completion guarantee"], ["payment", "paymentGuarantee", "paymentBy", "Payment / carry guarantee"], ["environmental", "environmentalIndemnity", "environmentalBy", "Environmental indemnity"]];
export const RECOURSE_FIELDS = ["recourse", "recoursePct", "recourseAmount", "badBoyBy", "guarantorEntity", "guarantorPrincipal", "completionGuarantee", "completionBy", "paymentGuarantee", "paymentBy", "environmentalIndemnity", "environmentalBy", "guarantorMinNetWorth", "guarantorMinLiquidity", "crossedWithNames", "crossType"];
const label = (list, k) => list.find(([v]) => v === k)?.[1] ?? "";
export const recourseLabel = (k) => label(RECOURSE_TYPES, k);
export const badBoyLabel = (k) => label(BAD_BOY_BY, k);
export const crossLabel = (k) => label(CROSS_TYPES, k);

// What a document says, as the app's own choices (used by lib/dealDocApply.js).
export const parseRecourse = (v) => (/non[-\s]?recourse/i.test(v) ? "non" : /partial|limited/i.test(v) ? "partial" : /full|recourse/i.test(v) ? "full" : null);
export const parseBadBoyBy = (v) => { const p = /principal|individual/i.test(v), g = /entity|general partner|\bGP\b(?!\s*principal)/i.test(String(v).replace(/GP Principal/gi, "")); return p && g ? "both" : p ? "principal" : g ? "gp" : null; };
export const parseCrossType = (v) => { const d = /default/i.test(v), c = /collateral/i.test(v); return d && c ? "both" : c ? "collateral" : d ? "default" : null; };
export const parseYesNo = (v) => (/^\s*(yes|true|y)\b/i.test(String(v ?? "")) ? true : /^\s*(no|none|false|n)\b/i.test(String(v ?? "")) ? false : null);

// Where a field came from: "document" (read from the loan agreement or term sheet), "hand" (typed), or "" (blank).
export function fieldSource(lt, field) {
  const v = lt?.[field];
  if (v === null || v === undefined || v === "") return "";
  const s = lt?.recourseSource?.[field];
  return s === "doc" ? "document" : s === "termsheet" ? "termsheet" : "hand";
}
export const sourceLabel = (s) => (s === "document" ? "From the loan agreement" : s === "termsheet" ? "From the term sheet" : s === "hand" ? "Entered by hand" : "");
export const fromDocument = (s) => s === "document" || s === "termsheet";

// A hand edit: the value, marked as typed (the document's words no longer describe it).
export function setByHand(lt, patch) {
  const next = { ...(lt ?? {}), ...patch };
  const src = { ...(lt?.recourseSource ?? {}) }, quotes = { ...(lt?.recourseQuotes ?? {}) };
  for (const k of Object.keys(patch)) { src[k] = "hand"; delete quotes[k]; }
  return { ...next, recourseSource: src, recourseQuotes: quotes };
}

const sameFund = (a, b) => !!a?.inputs?.fundName && a.inputs.fundName === b?.inputs?.fundName;

// The other assets a deal's loan is crossed with, both ways: the ones it names
// (by id, typed by hand; or by name, as a document reads) and the ones that
// name it. Only assets of the same portfolio. [{ dealId, name, type, from }]
export function crossedWith(deal, deals = []) {
  const out = new Map();
  const names = (d) => txt(d.inputs?.loanTerms?.crossedWithNames).split(/\s*(?:;|,| and )\s*/i).map((s) => s.toLowerCase()).filter(Boolean);
  const ids = (d) => (Array.isArray(d.inputs?.loanTerms?.crossedWith) ? d.inputs.loanTerms.crossedWith : []);
  const points = (a, b) => ids(a).includes(b.id) || names(a).includes(txt(b.inputs?.propertyName).toLowerCase());
  for (const o of deals) {
    if (o.id === deal.id || !sameFund(deal, o)) continue;
    const mine = points(deal, o), theirs = points(o, deal);
    if (!mine && !theirs) continue;
    const type = (mine ? deal : o).inputs.loanTerms?.crossType || "default";
    out.set(o.id, { dealId: o.id, name: o.inputs.propertyName || "Unnamed asset", type, typeLabel: crossLabel(type), lender: o.inputs.loanTerms?.lender || o.inputs.lenderName || "", from: mine ? "this loan" : "the other loan" });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// One loan's recourse, read for display. loanAmount: the loan (for a percent of it).
export function recourseOf(deal, { deals = [], loanAmount = null } = {}) {
  const lt = deal?.inputs?.loanTerms ?? {};
  const type = RECOURSE_TYPES.some(([k]) => k === lt.recourse) ? lt.recourse : "";
  const pct = num(lt.recoursePct), amt = num(lt.recourseAmount), loan = num(loanAmount);
  // The dollars the guarantor answers for: the whole loan when full; the stated amount, or the percent of the loan, when partial.
  const exposure = type === "full" ? loan : type === "partial" ? (amt ?? (pct != null && loan != null ? (loan * pct) / 100 : null)) : type === "non" ? 0 : null;
  const by = BAD_BOY_BY.some(([k]) => k === lt.badBoyBy) ? lt.badBoyBy : "";
  const guarantors = [by !== "principal" && txt(lt.guarantorEntity), by !== "gp" && txt(lt.guarantorPrincipal)].filter(Boolean);
  return {
    type, label: recourseLabel(type), pct, amount: amt, exposure,
    detail: type === "non" ? "With the standard bad boy carve-outs" : type === "partial" ? (amt != null ? "A dollar amount of the loan" : pct != null ? `${pct}% of the loan` : "The amount is not entered") : type === "full" ? "The whole loan" : "",
    badBoyBy: by, badBoyLabel: badBoyLabel(by), guarantorEntity: txt(lt.guarantorEntity), guarantorPrincipal: txt(lt.guarantorPrincipal), guarantors,
    guarantees: GUARANTEES.map(([key, flag, byField, name]) => ({ key, flag, byField, name, given: lt[flag] === true ? true : lt[flag] === false ? false : null, by: txt(lt[byField]) })),
    minNetWorth: num(lt.guarantorMinNetWorth), minLiquidity: num(lt.guarantorMinLiquidity),
    crossed: crossedWith(deal, deals), crossType: lt.crossType || "",
    entered: RECOURSE_FIELDS.some((f) => lt[f] !== null && lt[f] !== undefined && lt[f] !== ""),
  };
}

// A portfolio's loans: one row a loan, and what the guarantor must hold to
// meet every loan at once (the tightest covenant of each kind).
// loans: [{ deal, loanAmount }].
export function portfolioRecourse(loans, deals = loans.map((l) => l.deal)) {
  const rows = loans.map(({ deal, loanAmount }) => ({ dealId: deal.id, name: deal.inputs.propertyName || "Unnamed asset", loanAmount, ...recourseOf(deal, { deals, loanAmount }) }));
  const withNW = rows.filter((r) => r.minNetWorth != null), withLiq = rows.filter((r) => r.minLiquidity != null);
  const top = (list, k) => list.reduce((m, r) => (m == null || r[k] > m[k] ? r : m), null);
  const nw = top(withNW, "minNetWorth"), liq = top(withLiq, "minLiquidity");
  return {
    rows,
    recourseExposure: rows.reduce((s, r) => s + (r.exposure ?? 0), 0),
    recourseLoans: rows.filter((r) => r.type === "partial" || r.type === "full").length,
    notEntered: rows.filter((r) => !r.type).length,
    tightestNetWorth: nw ? { amount: nw.minNetWorth, name: nw.name } : null,
    tightestLiquidity: liq ? { amount: liq.minLiquidity, name: liq.name } : null,
    // Each crossing once: [{ a, b, typeLabel }], by name.
    crossedList: rows.flatMap((r) => r.crossed.filter((c) => r.name.localeCompare(c.name) < 0 || !rows.some((x) => x.dealId === c.dealId)).map((c) => ({ a: r.name, b: c.name, type: c.type, typeLabel: c.typeLabel }))),
    crossedPairs: rows.reduce((s, r) => s + r.crossed.length, 0) / 2,
    crossedLoans: rows.filter((r) => r.crossed.length > 0).length,
    guarantors: [...new Set(rows.flatMap((r) => r.guarantors))].sort(),
  };
}

// For a sale: the loans that stay behind crossed with the asset being sold.
export function crossedOnSale(deal, deals = []) {
  const c = crossedWith(deal, deals);
  return c.length ? { count: c.length, names: c.map((x) => x.name), text: `Its loan is crossed with ${c.map((x) => `${x.name} (${x.typeLabel.toLowerCase()})`).join(" and ")}. Selling it needs the lender's release, and may need a paydown of the other loan.` } : null;
}
