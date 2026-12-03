// 1.2.6: investment committee memos made by the app (user, 11/30; mockup docs/mockups/ic_memo_126_*).
// Four memos, each with a clear heading: Preliminary and Final, for an acquisition and for a disposition.
// The Preliminary and the Final have the same sections (user: "Same. Call out the sections that are not
// finalized."); the Preliminary Acquisition memo also lists the loan quotes received and suggests which to
// pursue. Every figure is the app's own (the Underwriter's result, the Pipeline deal, the asset); the app
// writes the draft sentences around them and the user edits those. Pure functions only.
import { exitCapTable, quickUnderwrite } from "@/lib/quickUnderwrite";
import { sicLabel, suggestSic } from "@/lib/sicCodes";

export const MEMO_TYPES = {
  prelim_acq: { title: "Preliminary Acquisition IC Memo", side: "acq", stage: "prelim" },
  final_acq: { title: "Final Acquisition IC Memo", side: "acq", stage: "final" },
  prelim_disp: { title: "Preliminary Disposition IC Memo", side: "disp", stage: "prelim" },
  final_disp: { title: "Final Disposition IC Memo", side: "disp", stage: "final" },
};
export const memoTitle = (type) => MEMO_TYPES[type]?.title ?? "IC Memo";
export const memoTypesFor = (side) => Object.keys(MEMO_TYPES).filter((k) => MEMO_TYPES[k].side === side);

// The sections of an acquisition memo, in order. "quotes" is in the Preliminary memo only.
export const ACQ_SECTIONS = [
  ["recommendation", "Recommendation and the ask"],
  ["terms", "Deal summary and key terms"],
  ["owner", "Current owner"],
  ["property", "Property"],
  ["pictures", "Pictures"],
  ["map", "Map"],
  ["diagram", "Diagram of all the units"],
  ["tenants", "Tenant roster"],
  ["rentroll", "Rent roll: in place and planned"],
  ["market", "Market and comps"],
  ["capital", "Capital plan"],
  ["returns", "Underwriting and returns"],
  ["cashflows", "Expected cash flows"],
  ["quotes", "Loan quotes received"],
  ["debt", "Debt"],
  ["risks", "Risks and mitigants"],
  ["impact", "Portfolio impact"],
];
export const DISP_SECTIONS = [
  ["recommendation", "Recommendation and the ask"],
  ["offer", "The offer and its key terms"],
  ["property", "Property"],
  ["pictures", "Pictures"],
  ["map", "Map"],
  ["diagram", "Diagram of all the units"],
  ["tenants", "Tenant roster"],
  ["history", "What we did"],
  ["returns", "Returns: sell now or hold"],
  ["market", "Market and comps"], // 1.2.40 (user, 12/3: "did we add comps to the disposition IC memo?", "please add them")
  ["debt", "Debt"],
  ["proceeds", "Proceeds and distributions"],
  ["risks", "Risks, and the portfolio after the sale"],
];
export const sectionsFor = (type) => {
  const t = MEMO_TYPES[type];
  if (!t) return [];
  return t.side === "acq" ? ACQ_SECTIONS.filter(([k]) => k !== "quotes" || t.stage === "prelim") : DISP_SECTIONS;
};

// ── Formatting (the memo's own, so the screen, the PDF and the Word file read the same) ──
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const usd = (v) => (v == null || !Number.isFinite(Number(v)) ? "" : `${Number(v) < 0 ? "(" : ""}$${Math.abs(Math.round(Number(v))).toLocaleString("en-US")}${Number(v) < 0 ? ")" : ""}`);
export const pct = (v, d = 1) => (v == null || !Number.isFinite(Number(v)) ? "n/a" : `${Number(v) < 0 ? "(" : ""}${Math.abs(Number(v)).toFixed(d)}%${Number(v) < 0 ? ")" : ""}`);
export const mult = (v) => (v == null || !Number.isFinite(Number(v)) ? "n/a" : `${Number(v).toFixed(2)}x`);
const thousands = (v) => { const k = Math.round(n(v) / 1000); return k < 0 ? `(${Math.abs(k).toLocaleString("en-US")})` : k === 0 ? "" : k.toLocaleString("en-US"); };
export const usDate = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso ?? "")) ? `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}/${iso.slice(0, 4)}` : "");
const monthYear = (iso) => (/^\d{4}-\d{2}/.test(String(iso ?? "")) ? `${+iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");
const sfText = (v) => `${Math.round(n(v)).toLocaleString("en-US")} SF`;
const monthsBetween = (a, b) => (/^\d{4}-\d{2}/.test(a ?? "") && /^\d{4}-\d{2}/.test(b ?? "") ? (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)) : null);

// ── Loan quotes (new in 1.2.6): the quotes received on a purchase, kept on the Pipeline deal ──
let seq = 0;
export const newQuoteId = () => `lq-${Date.now().toString(36)}-${(++seq).toString(36)}`;
export const QUOTE_RECOURSE = [["non", "Non-recourse"], ["partial", "Partial recourse"], ["full", "Full recourse"]];
export const quoteRecourseLabel = (k) => QUOTE_RECOURSE.find(([v]) => v === k)?.[1] ?? "Non-recourse";
export const makeQuote = (o = {}) => ({ id: newQuoteId(), lender: "", received: "", ltvPct: null, amount: null, rateType: "floating", spreadPct: null, fixedRatePct: null, termYears: null, ioYears: null, amortYears: null, originationFeePct: null, recourse: "non", notes: "", selected: false, ...o });
export const quotesOf = (row) => (Array.isArray(row?.loanQuotes) ? row.loanQuotes : []);
export const quoteReady = (q) => !!String(q?.lender ?? "").trim() && (n(q?.ltvPct) > 0 || n(q?.amount) > 0) && (q?.rateType === "fixed" ? n(q?.fixedRatePct) > 0 : q?.spreadPct != null && q?.spreadPct !== "");
// Choosing a quote: one at most.
export const selectQuote = (quotes, id) => quotes.map((q) => ({ ...q, selected: q.id === id ? !q.selected : false }));

// The Underwriter's inputs with a quote's terms in place of the deal's own loan. In Quick mode the model has
// no fixed rate, interest-only period or origination fee (those are the Detailed Underwriter's), so there a
// quote is compared on its amount, spread, term and amortization, and `partial` says so.
export function quickWithQuote(quick, quote) {
  const price = n(quick?.purchasePrice);
  const ltvPct = n(quote.ltvPct) > 0 ? n(quote.ltvPct) : price > 0 ? (n(quote.amount) / price) * 100 : n(quick?.ltvPct);
  const q = { ...quick, ltvPct };
  if (quote.rateType !== "fixed" && quote.spreadPct != null && quote.spreadPct !== "") q.spreadPct = n(quote.spreadPct);
  if (n(quote.termYears) > 0) q.initialTermYears = n(quote.termYears);
  if (quote.amortYears != null && quote.amortYears !== "") q.amortYears = n(quote.amortYears);
  const detailed = !!quick?.detail?.enabled;
  if (detailed) {
    const debt = { ...(quick.detail.debt ?? {}) };
    debt.rateType = quote.rateType === "fixed" ? "fixed" : "floating";
    debt.fixedRatePct = quote.rateType === "fixed" ? n(quote.fixedRatePct) : debt.fixedRatePct ?? null;
    if (quote.ioYears != null && quote.ioYears !== "") debt.ioYears = n(quote.ioYears);
    if (quote.originationFeePct != null && quote.originationFeePct !== "") debt.originationFeePct = n(quote.originationFeePct);
    q.detail = { ...quick.detail, debt };
  }
  const partial = !detailed && (quote.rateType === "fixed" || n(quote.ioYears) > 0 || n(quote.originationFeePct) > 0);
  return { quick: q, partial };
}

// Each quote run through the Underwriter, and the one to pursue. The rule, stated in the memo: the highest
// IRR, except that a non-recourse quote within NON_RECOURSE_MARGIN points of the best is preferred to a
// recourse one. A quote the user has chosen is reported as chosen; the suggestion is still shown.
export const NON_RECOURSE_MARGIN = 1;
export function compareQuotes(quick, quotes = []) {
  const rows = quotes.filter(quoteReady).map((quote) => {
    const { quick: q, partial } = quickWithQuote(quick, quote);
    const r = quickUnderwrite(q);
    return { quote, partial, loan: r.loan, rate: r.rate * 100, equity: r.equity, irr: r.irr, multiple: r.equityMultiple, dscr: r.years?.[0]?.dscr ?? null, binding: r.sizing?.bindingName ?? "" };
  });
  if (!rows.length) return { rows, best: null, suggested: null, selected: null, reason: "" };
  const ranked = [...rows].sort((a, b) => (n(b.irr) - n(a.irr)) || (n(b.loan) - n(a.loan)));
  const best = ranked[0];
  let suggested = best, reason;
  const safer = best.quote.recourse !== "non" ? ranked.find((r) => r.quote.recourse === "non" && n(best.irr) - n(r.irr) <= NON_RECOURSE_MARGIN) : null;
  if (safer) {
    suggested = safer;
    reason = `${safer.quote.lender} is suggested: it is non-recourse and its IRR (${pct(safer.irr)}) is within ${NON_RECOURSE_MARGIN.toFixed(1)} point of the highest (${best.quote.lender}, ${pct(best.irr)}, ${quoteRecourseLabel(best.quote.recourse).toLowerCase()}).`;
  } else {
    const next = ranked[1];
    reason = `${best.quote.lender} is suggested: it gives the highest IRR (${pct(best.irr)}${next ? `, against ${pct(next.irr)} for ${next.quote.lender}` : ""})${best.quote.recourse !== "non" ? `. Note that it is ${quoteRecourseLabel(best.quote.recourse).toLowerCase()}` : " and it is non-recourse"}.`;
  }
  const selected = rows.find((r) => r.quote.selected) ?? null;
  return { rows, best, suggested, selected, reason };
}

// ── The memo record, kept on the Pipeline deal (a purchase) or on the sale ──
// { id, type, status: "draft" | "issued", createdAt, createdBy, issuedAt, issuedBy,
//   text: { sectionKey: the user's own wording }, off: [sectionKey left out],
//   snapshot: the sections as issued (frozen), decision: { result, date, conditions, by } }
export const newMemoId = () => `icm-${Date.now().toString(36)}-${(++seq).toString(36)}`;
export const makeMemo = (type, { today = "", by = "", id = null } = {}) => ({ id: id ?? newMemoId(), type, status: "draft", createdAt: today, createdBy: by, issuedAt: "", issuedBy: "", text: {}, off: [], snapshot: null, decision: null });
export const memosOf = (holder) => (Array.isArray(holder?.icMemos) ? holder.icMemos : []);
export const versionOf = (holder, memo) => memosOf(holder).filter((m) => m.type === memo.type).findIndex((m) => m.id === memo.id) + 1;
export const upsertMemo = (holder, memo) => {
  const list = memosOf(holder);
  return { ...holder, icMemos: list.some((m) => m.id === memo.id) ? list.map((m) => (m.id === memo.id ? memo : m)) : [...list, memo] };
};
export const removeMemo = (holder, id) => ({ ...holder, icMemos: memosOf(holder).filter((m) => m.id !== id || m.status === "issued") }); // an issued memo is a record: it is kept
export const setMemoText = (memo, key, text) => (memo.status === "issued" ? memo : { ...memo, text: { ...memo.text, [key]: text } });
export const toggleSection = (memo, key) => (memo.status === "issued" ? memo : { ...memo, off: memo.off.includes(key) ? memo.off.filter((k) => k !== key) : [...memo.off, key] });
// Issuing freezes the memo: its sections as they read now, with the date and who issued it.
export const issueMemo = (memo, built, { today = "", by = "" } = {}) => (memo.status === "issued" ? memo : { ...memo, status: "issued", issuedAt: today, issuedBy: by, snapshot: { heading: built.heading, subheading: built.subheading, asOf: built.asOf, sections: built.sections, open: built.open } });
export const DECISIONS = [["approved", "Approved"], ["conditions", "Approved with conditions"], ["declined", "Declined"]];
export const decisionLabel = (k) => DECISIONS.find(([v]) => v === k)?.[1] ?? "";
export const setDecision = (memo, { result, date = "", conditions = "", by = "" }) => ({ ...memo, decision: DECISIONS.some(([v]) => v === result) ? { result, date, conditions: result === "conditions" ? conditions : "", by } : null });

// What is shown for a memo: an issued one reads as it was issued; a draft is built from the deal as it is
// now, with the user's own wording in place of the drafted wording and the sections left out removed.
export function memoView(memo, built) {
  if (memo.status === "issued" && memo.snapshot) return { ...memo.snapshot, issued: true };
  const sections = built.sections.filter((s) => !memo.off.includes(s.key)).map((s) => {
    const mine = memo.text?.[s.key];
    if (mine == null || !s.blocks.some((b) => b.kind === "draft")) return s;
    return { ...s, blocks: s.blocks.map((b) => (b.kind === "draft" ? { ...b, text: mine, edited: true } : b)) };
  });
  return { ...built, sections, open: sections.filter((s) => s.status === "open"), issued: false };
}

// ── Building blocks ──
const draft = (text) => ({ kind: "draft", text }); // wording the app drafted; the user edits it
const para = (text) => ({ kind: "text", text });
const note = (text) => ({ kind: "note", text }); // a source line under a table
const kv = (rows) => ({ kind: "kv", rows: rows.filter((r) => r && r[1] !== "" && r[1] != null) });
const table = (head, rows, opts = {}) => ({ kind: "table", head, rows, ...opts });
const section = (key, title, blocks, open = "") => ({ key, title, status: open ? "open" : "final", open, blocks: blocks.filter(Boolean) });

// The rent each leased unit pays in place, and its share.
export function rentShares(units) {
  const leased = units.filter((u) => String(u.tenant ?? "").trim() && n(u.sf) > 0);
  const total = leased.reduce((s, u) => s + n(u.sf) * n(u.rentPSF), 0);
  return { leased, total, share: (u) => (total > 0 ? (n(u.sf) * n(u.rentPSF) / total) * 100 : 0) };
}

// What the underwriting plans for a unit over the hold.
export function plannedFor(unit, { leasing = {}, closing = "", holdYears = 5 } = {}) {
  const market = n(leasing.marketRentPSF);
  const mkt = market > 0 ? ` at $${market.toFixed(2)}` : " at market";
  if (!String(unit.tenant ?? "").trim()) return `Leased in month ${Math.max(1, Math.round(n(leasing.vacantLeaseUpMonth) || 6))}${mkt}`;
  const m = monthsBetween(closing, unit.expiry);
  if (m != null && m <= holdYears * 12) return `Renew or re-lease ${monthYear(unit.expiry)}${mkt}${n(leasing.renewalProbPct) > 0 ? ` (${Math.round(n(leasing.renewalProbPct))}% renewal)` : ""}`;
  return `In place${n(unit.bumpPct) > 0 ? `, ${n(unit.bumpPct)}% bumps` : ""}`;
}

// The unit diagram: each unit drawn to its share of the building, coloured by lease expiry from the closing date.
export function unitDiagram(units, closing) {
  const total = units.reduce((s, u) => s + n(u.sf), 0);
  return units.filter((u) => n(u.sf) > 0).map((u) => {
    const m = String(u.tenant ?? "").trim() ? monthsBetween(closing, u.expiry) : null;
    const status = !String(u.tenant ?? "").trim() ? "vacant" : m != null && m <= 12 ? "soon" : m != null && m <= 24 ? "mid" : "later";
    return { id: u.id, name: u.name || "", tenant: u.tenant || "", sf: n(u.sf), share: total > 0 ? n(u.sf) / total : 0, status };
  });
}
export const DIAGRAM_KEY = [["soon", "expires within 12 months"], ["mid", "12 to 24 months"], ["later", "later"], ["vacant", "vacant"]];

// The SIC code of a tenant: the one typed on the unit, else the app's suggestion from the tenant's name.
export const tenantSic = (u) => { const c = String(u.sicCode ?? "").trim() || suggestSic(String(u.business ?? u.tenant ?? "")); return c ? { code: c, label: sicLabel(c), suggested: !String(u.sicCode ?? "").trim() } : null; };

// ── The acquisition memo ──
// row: the Pipeline deal. uw: its underwriting ({ quick, inputs }). fundName: the portfolio it is underwritten in.
// terms: what the LOI or P&S states, gathered by the caller: { source: "loi" | "psa" | "", doc, price, deposit, ddDays, quotes: { field: words } }.
// impact: the Portfolio Impact table for this deal: [{ label, before, after }] (the caller runs lib/fundImpact.js).
// comps: [{ name, date, price, psf, capPct }]. photos: how many pictures the deal has.
export function buildAcquisitionMemo({ type = "prelim_acq", row = {}, uw = null, fundName = "", terms = {}, impact = null, comps = [], photos = 0, today = "" } = {}) {
  const prelim = MEMO_TYPES[type]?.stage !== "final";
  const quick = uw?.quick ?? null;
  const r = quick ? quickUnderwrite(quick) : null;
  const detail = quick?.detail?.enabled ? quick.detail : null;
  const units = detail?.units ?? [];
  const closing = quick?.acquisitionDate || row.expectedClose || "";
  const price = n(quick?.purchasePrice) || n(terms.price) || n(row.askingPrice);
  const sf = n(row.sf);
  const quotes = quotesOf(row);
  const cmp = quick ? compareQuotes(quick, quotes) : { rows: [], best: null, suggested: null, selected: null, reason: "" };
  const hold = Math.round(n(quick?.holdYears)) || 0;
  const name = row.name || "the property";
  const S = [];

  // 1. Recommendation and the ask
  S.push(section("recommendation", "Recommendation and the ask", [
    draft(r
      ? `${prelim ? "Approve continuing with" : "Approve"} the purchase of ${name} for ${usd(price)}${sf > 0 ? ` (${usd(price / sf)} per SF)` : ""}${fundName ? ` in ${fundName}` : ""}, with ${usd(r.equity)} of equity and a ${usd(r.loan)} loan. The underwriting gives a ${pct(r.irr)} IRR and a ${mult(r.equityMultiple)} equity multiple over a ${hold}-year hold.${prelim ? " This is a preliminary memo: approval is sought to spend on due diligence and to pursue the loan suggested below." : ""}`
      : `${name} has not been underwritten yet. Underwrite it in the Underwriter and this memo fills in.`),
    r && table(["Underwritten return", ""], [["IRR", pct(r.irr)], ["Equity multiple", mult(r.equityMultiple)], ["Profit", usd(r.profit)], ["Going-in cap rate", pct(r.goingInCap, 2)], ["Hold", `${hold} years`]]),
  ], r ? "" : "The deal has no underwriting yet."));

  // 2. Deal summary and key terms
  const signed = !!row.psaDate || terms.source === "psa";
  S.push(section("terms", "Deal summary and key terms", [
    kv([["Price", usd(price)], sf > 0 && ["Price per SF", usd(price / sf)], n(row.askingPrice) > 0 && n(row.askingPrice) !== price && ["Asking price", usd(row.askingPrice)],
      n(terms.deposit) > 0 && ["Deposit", usd(terms.deposit)], row.depositDue && ["Deposit due", usDate(row.depositDue)], row.ddDeadline && ["Due diligence ends", usDate(row.ddDeadline)],
      row.hardDate && ["Deposit goes hard", usDate(row.hardDate)], closing && ["Closing", usDate(closing)], quick && ["Closing costs", usd(quick.closingCosts)], row.loiDate && ["LOI signed", usDate(row.loiDate)], row.psaDate && ["P&S signed", usDate(row.psaDate)]]),
    note(terms.source ? `Terms read from the ${terms.source === "psa" ? "purchase and sale agreement" : "letter of intent"}${terms.doc ? ` (${terms.doc})` : ""}; dates from the Pipeline deal.` : "Price and costs from the underwriting; dates from the Pipeline deal. No LOI or P&S has been read for this deal."),
  ], signed ? "" : "The purchase and sale agreement is not signed: the price, deposit and dates can still change."));

  // 3. Current owner
  S.push(section("owner", "Current owner", [kv([["Seller", row.seller || ""], ["Source of the deal", row.source || ""]]), !row.seller && para("The seller has not been entered on the Pipeline deal.")], row.seller ? "" : "The current owner is not entered."));

  // 4. Property
  const facts = [["Address", [row.address, row.city, row.state].filter(Boolean).join(", ")], ["Market", row.market || ""], sf > 0 && ["Size", `${sfText(sf)}${row.unitCount ? ` · ${row.unitCount} units` : ""}${row.landAcres ? ` · ${row.landAcres} acres` : ""}`],
    row.yearBuilt && ["Built", `${row.yearBuilt}${row.clearHeightFt ? ` · ${row.clearHeightFt} ft clear` : ""}`], (row.dockDoors || row.driveIns) && ["Loading", [row.dockDoors ? `${row.dockDoors} dock doors` : "", row.driveIns ? `${row.driveIns} drive-ins` : ""].filter(Boolean).join(" · ")],
    row.officePct != null && row.officePct !== "" && ["Office", pct(row.officePct, 0)], row.parkingSpaces && ["Parking", `${row.parkingSpaces} spaces`], row.occupancyPct != null && row.occupancyPct !== "" && ["Leased", pct(row.occupancyPct)]];
  S.push(section("property", "Property", [kv(facts)], row.yearBuilt && sf > 0 ? "" : "The property's description is incomplete on the Pipeline deal."));

  // 5–7. Pictures, map, unit diagram
  S.push(section("pictures", "Pictures", [{ kind: "photos" }, !photos && para("No pictures have been added to this deal yet.")], photos ? "" : "No pictures added."));
  const address = [row.address, row.city, row.state].filter(Boolean).join(", ");
  S.push(section("map", "Map", [{ kind: "map", query: address }, note(address ? `${address}. The map shows on screen; a printed memo carries the address and a link.` : "")], address ? "" : "The address is not entered."));
  const diagram = unitDiagram(units, closing);
  S.push(section("diagram", "Diagram of all the units", [diagram.length ? { kind: "diagram", units: diagram } : para("The units are drawn from the Detailed Underwriter's rent roll, which this deal does not have yet."), diagram.length && note("Each unit is drawn to its share of the building and coloured by when its lease ends, counted from closing.")], diagram.length ? "" : "No rent roll has been entered in the Detailed Underwriter."));

  // 8. Tenant roster with SIC code
  const { leased, share } = rentShares(units);
  const roster = leased.map((u) => ({ u, sic: tenantSic(u) }));
  const noSic = roster.filter((x) => !x.sic).length, guessed = roster.filter((x) => x.sic?.suggested).length;
  S.push(section("tenants", "Tenant roster", [
    leased.length ? table(["Tenant", "SIC code", "SF", "% of rent", "Lease ends"], roster.map(({ u, sic }) => [u.tenant, sic ? sic.label || sic.code : "Not set", Math.round(n(u.sf)).toLocaleString("en-US"), pct(share(u)), monthYear(u.expiry)])) : para("No tenants have been entered in the Detailed Underwriter's rent roll."),
    leased.length > 0 && note(guessed || noSic ? `${guessed ? `${guessed} SIC code${guessed === 1 ? " is" : "s are"} the app's suggestion from the tenant's name` : ""}${guessed && noSic ? "; " : ""}${noSic ? `${noSic} tenant${noSic === 1 ? " has" : "s have"} none` : ""}. Set each on the Underwriter's rent roll.` : "SIC codes as entered on the rent roll."),
  ], !leased.length ? "No rent roll has been entered in the Detailed Underwriter." : noSic || guessed ? "Not every tenant's SIC code has been confirmed." : ""));

  // 9. Rent roll: in place and planned
  const leasedSf = leased.reduce((s, u) => s + n(u.sf), 0), allSf = units.reduce((s, u) => s + n(u.sf), 0);
  S.push(section("rentroll", "Rent roll: in place and planned", [
    units.length ? table(["Unit", "In place", "Lease ends", "Planned"], [
      ...units.map((u) => [`${u.name || "Unit"} · ${Math.round(n(u.sf)).toLocaleString("en-US")}`, String(u.tenant ?? "").trim() ? `$${n(u.rentPSF).toFixed(2)}` : "Vacant", monthYear(u.expiry), plannedFor(u, { leasing: detail.leasing, closing, holdYears: hold })]),
      [sfText(allSf), allSf > 0 ? `${pct((leasedSf / allSf) * 100)} leased` : "", "", n(detail.leasing?.generalVacancyPct) > 0 ? `${pct(100 - n(detail.leasing.generalVacancyPct), 0)} after general vacancy` : ""],
    ], { total: true, planned: 3 }) : para("The deal is underwritten in Quick mode (year 1 NOI and a growth rate), so there is no rent roll to show. Turn on Detailed in the Underwriter to add one."),
    units.length > 0 && note(`Rent per SF a year. ${n(detail.leasing?.marketRentPSF) > 0 ? `Market rent $${n(detail.leasing.marketRentPSF).toFixed(2)} per SF${n(detail.leasing.marketGrowthPct) > 0 ? ` growing ${n(detail.leasing.marketGrowthPct)}% a year` : ""}. ` : ""}From the Detailed Underwriter's Rent roll and Leasing tabs.`),
  ], units.length ? "" : "No rent roll: the deal is underwritten in Quick mode."));

  // 10. Market and comps
  S.push(section("market", "Market and comps", [
    draft(comps.length
      ? `${comps.length} comparable sale${comps.length === 1 ? "" : "s"} ${comps.length === 1 ? "is" : "are"} on file${row.market ? ` for ${row.market}` : ""}. At ${usd(sf > 0 ? price / sf : 0)} per SF${r ? ` and a ${pct(r.goingInCap, 2)} going-in cap rate` : ""}, the purchase compares with an average of ${usd(comps.reduce((s, c) => s + n(c.psf), 0) / comps.length)} per SF across them.`
      : `No comparable sales are on file for this deal${row.market ? ` (${row.market})` : ""}. Add them on the Comps tab.`),
    comps.length > 0 && table(["Comparable sale", "Date", "Price", "Per SF", "Cap rate"], comps.map((c, i) => [`${i + 1}. ${c.name}`, usDate(c.date), usd(c.price), usd(c.psf), c.capPct ? pct(c.capPct, 2) : ""])),
  ], comps.length ? "" : "No comparable sales on file."));

  // 11. Capital plan
  const projects = detail?.capital?.projects ?? [];
  const capTotal = projects.reduce((s, p) => s + n(p.budget), 0), capLoan = projects.filter((p) => p.lenderFunded).reduce((s, p) => s + n(p.budget), 0);
  const reserve = n(detail?.capital?.reservePSF) * allSf;
  S.push(section("capital", "Capital plan", [
    projects.length ? table(["Project", "Year", "Budget", "Paid by"], [...projects.map((p) => [p.project || p.type, String(p.year ?? ""), usd(p.budget), p.lenderFunded ? "Loan" : "Equity"]), ["Total", "", usd(capTotal), capLoan > 0 ? `${usd(capLoan)} loan` : ""]], { total: true })
      : para(quick && n(quick.capex) > 0 ? `One capital budget of ${usd(quick.capex)}, ${quick.capexLenderFunded ? "funded by the loan" : "funded by equity"}. No project list has been entered.` : "No capital plan has been entered."),
    reserve > 0 && note(`Plus a capital reserve of $${n(detail.capital.reservePSF).toFixed(2)} per SF (${usd(reserve)} a year), taken below NOI.`),
  ], projects.length ? "" : "No project list: the capital plan is one figure or none."));

  // 12. Underwriting and returns
  const cap = quick ? exitCapTable(quick) : [];
  S.push(section("returns", "Underwriting and returns", [
    r && kv([["Purchase price", usd(price)], ["Loan", `${usd(r.loan)} · ${pct(price > 0 ? (r.loan / price) * 100 : 0, 0)} of price`], ["Equity at closing", usd(r.equity)], ["Year 1 NOI", usd(r.years?.[0]?.noi)], ["Going-in cap rate", pct(r.goingInCap, 2)],
      ["Exit cap rate", pct(quick.exitCapPct, 2)], ["Sale price", usd(r.years?.[r.years.length - 1]?.salePrice)], ["IRR", pct(r.irr)], ["Equity multiple", mult(r.equityMultiple)], ["Profit", usd(r.profit)]]),
    cap.length > 0 && table(["Exit cap rate", "IRR", "Multiple", "Sale price"], cap.map((c) => [`${c.cap.toFixed(1)}%${c.isBase ? " · Base case" : ""}`, pct(c.irr), mult(c.equityMultiple), usd(c.salePrice)]), { base: cap.findIndex((c) => c.isBase) }),
    r && note(`The Underwriter's own figures${detail ? " (Detailed)" : " (Quick)"}. Each row of the table is the whole model run at that exit cap.`),
  ], r ? (detail ? "" : "Underwritten in Quick mode: the NOI is a year 1 figure and a growth rate, not a rent roll.") : "The deal has no underwriting yet."));

  // 13. Expected cash flows ($ thousands)
  const ys = r?.years ?? [];
  const other = (y) => n(y.leasingCosts) + n(y.reserve) + n(y.cmFee) + n(y.amFee) + n(y.capCost) + n(y.extFee);
  const saleNet = (y) => n(y.salePrice) - n(y.saleCosts) - n(y.loanPayoff);
  S.push(section("cashflows", "Expected cash flows", [
    ys.length ? table(["", "Close", ...ys.map((y) => `Yr ${y.year}`)], [
      ["NOI", "", ...ys.map((y) => thousands(y.noi))],
      ["Debt service", "", ...ys.map((y) => thousands(-n(y.debtService)))],
      ["Leasing, fees, reserve, rate cap", "", ...ys.map((y) => thousands(-other(y)))],
      ["Sale, net of costs and the loan", "", ...ys.map((y) => (n(y.salePrice) > 0 ? thousands(saleNet(y)) : ""))],
      ["To equity", thousands(-r.equity), ...ys.map((y) => thousands(y.netCF))],
    ], { total: true }) : para("The cash flows come from the underwriting, which this deal does not have yet."),
    ys.length > 0 && note("$ thousands. The Underwriter's own years."),
  ], r ? "" : "The deal has no underwriting yet."));

  // 14 (Preliminary only). Loan quotes received
  if (prelim) {
    S.push(section("quotes", "Loan quotes received", [
      cmp.rows.length ? table(["Lender", "Loan", "Rate", "Term", "Recourse", "IRR", "Multiple"], cmp.rows.map((x) => [
        `${x.quote.lender}${cmp.suggested?.quote.id === x.quote.id ? " · Suggested" : ""}${x.quote.selected ? " · Chosen" : ""}`, usd(x.loan),
        x.quote.rateType === "fixed" ? `${n(x.quote.fixedRatePct).toFixed(2)}% fixed` : `SOFR + ${n(x.quote.spreadPct).toFixed(2)}%`,
        [n(x.quote.termYears) > 0 ? `${n(x.quote.termYears)} yr` : "", n(x.quote.ioYears) > 0 ? `${n(x.quote.ioYears)} yr IO` : ""].filter(Boolean).join(", "), quoteRecourseLabel(x.quote.recourse), pct(x.irr), mult(x.multiple)]),
      { base: cmp.rows.findIndex((x) => x.quote.id === cmp.suggested?.quote.id) }) : para("No loan quotes have been entered for this deal. Add them under Loan quotes on this page."),
      cmp.rows.length > 0 && draft(`${cmp.reason}${cmp.selected && cmp.selected.quote.id !== cmp.suggested.quote.id ? ` ${cmp.selected.quote.lender} has been chosen instead.` : ""}`),
      cmp.rows.length > 0 && note(`Each quote is run through the Underwriter with everything else unchanged. The suggestion is the highest IRR, except that a non-recourse quote within ${NON_RECOURSE_MARGIN.toFixed(1)} point of the best is preferred to a recourse one.${cmp.rows.some((x) => x.partial) ? " In Quick mode a quote's fixed rate, interest-only period and fee are not modelled; turn on Detailed for those." : ""}`),
    ], cmp.rows.length ? (cmp.selected ? "" : "No lender has been chosen yet.") : "No loan quotes entered."));
  }

  // 15. Debt
  const chosen = cmp.selected?.quote ?? null;
  const dq = chosen ? quickUnderwrite(quickWithQuote(quick, chosen).quick) : r;
  S.push(section("debt", "Debt", [
    dq ? kv([["Lender", chosen?.lender || ""], ["Loan", `${usd(dq.loan)} · ${pct(price > 0 ? (dq.loan / price) * 100 : 0, 0)} of price`],
      ["Rate", chosen?.rateType === "fixed" || detail?.debt?.rateType === "fixed" ? `Fixed, ${pct(dq.rate * 100, 2)}` : `Floating, SOFR + ${n(chosen?.spreadPct ?? quick.spreadPct).toFixed(2)}% (${pct(dq.rate * 100, 2)} in year 1)`],
      ["Term", `${n(chosen?.termYears) || n(quick.initialTermYears)} years${!chosen && n(quick.extensionCount) > 0 ? ` + ${n(quick.extensionCount)} one-year extension${n(quick.extensionCount) === 1 ? "" : "s"}` : ""}`],
      n(dq.originationFee) > 0 && ["Origination fee", usd(dq.originationFee)], ["Sized by", dq.sizing?.bindingName || "Loan to value"], dq.years?.[0]?.dscr != null && ["Debt service coverage, year 1", `${n(dq.years[0].dscr).toFixed(2)}x`],
      chosen && ["Recourse", quoteRecourseLabel(chosen.recourse)]]) : para("The loan comes from the underwriting, which this deal does not have yet."),
    dq && note(chosen ? `The terms of ${chosen.lender}'s quote, chosen under Loan quotes, run through the Underwriter.` : "The Underwriter's own loan assumptions. No lender's quote has been chosen, so recourse and guarantees are not known yet."),
  ], !dq ? "The deal has no underwriting yet." : chosen ? (row.loanCommitment ? "" : "The lender's commitment has not been received.") : "No lender has been chosen: these are the underwriting's assumptions."));

  // 16. Risks and mitigants
  S.push(section("risks", "Risks and mitigants", [draft(acquisitionRisks({ row, quick, r, detail, units, closing, cap, chosen: chosen ?? cmp.suggested?.quote ?? null }).join("\n"))]));

  // 17. Portfolio impact
  S.push(section("impact", "Portfolio impact", [
    impact?.length ? table([fundName || "Portfolio", "Before", "After"], impact.map((x) => [x.label, x.before, x.after])) : para(fundName ? `The effect on ${fundName} could not be worked out for this deal.` : "The deal is not underwritten in a portfolio yet, so there is no portfolio effect to show. Choose one under Model in on the Underwriter."),
    impact?.length > 0 && note("The Portfolio Impact tab's own figures: the portfolio with this purchase and without it."),
  ], impact?.length ? "" : fundName ? "The portfolio effect has not been worked out." : "Not underwritten in a portfolio."));

  const sections = S.filter((s) => sectionsFor(type).some(([k]) => k === s.key));
  return { type, heading: memoTitle(type), subheading: [name, [row.city, row.state].filter(Boolean).join(", ")].filter(Boolean).join(" · "), asOf: today, sections, open: sections.filter((s) => s.status === "open"), quotes: cmp };
}

// The drafted risks: each a risk and its mitigant, from the deal's own figures.
export function acquisitionRisks({ row = {}, quick = null, r = null, detail = null, units = [], closing = "", cap = [], chosen = null } = {}) {
  const out = [];
  const { leased, share } = rentShares(units);
  const soon = leased.filter((u) => { const m = monthsBetween(closing, u.expiry); return m != null && m <= 12; });
  if (soon.length) out.push(`Leases ending in the first year: ${soon.map((u) => `${u.tenant} (${u.name || "unit"}, ${monthYear(u.expiry)}, ${pct(share(u))} of rent)`).join("; ")}. Mitigant: underwritten at a ${Math.round(n(detail?.leasing?.renewalProbPct))}% renewal probability with downtime and leasing costs.`);
  const vacant = units.filter((u) => !String(u.tenant ?? "").trim() && n(u.sf) > 0);
  if (vacant.length) out.push(`Vacancy at closing: ${vacant.map((u) => `${u.name || "unit"} (${sfText(u.sf)})`).join(", ")}. Mitigant: lease-up is underwritten in month ${Math.max(1, Math.round(n(detail?.leasing?.vacantLeaseUpMonth) || 6))}, with its costs in the capital plan and leasing costs.`);
  const big = leased.filter((u) => share(u) >= 25).sort((a, b) => share(b) - share(a))[0];
  if (big) out.push(`Tenant concentration: ${big.tenant} pays ${pct(share(big))} of the rent. Mitigant: its lease runs to ${monthYear(big.expiry)}.`);
  if (r && cap.length) {
    const base = cap.find((c) => c.isBase), up = cap.find((c) => base && c.cap >= base.cap + 0.5);
    if (base && up) out.push(`Exit cap rate: the return depends on the sale. At ${up.cap.toFixed(1)}% instead of ${base.cap.toFixed(1)}% the IRR is ${pct(up.irr)}, not ${pct(base.irr)}.${quick && n(quick.exitCapPct) < n(r.goingInCap) - 0.25 ? ` The exit cap is below the going-in cap rate (${pct(r.goingInCap, 2)}), so the return relies on values rising.` : ""}`);
  }
  const projects = detail?.capital?.projects ?? [];
  const y1 = projects.filter((p) => Number(p.year) === 1).reduce((s, p) => s + n(p.budget), 0);
  if (y1 > 0) out.push(`Capital work in year 1: ${usd(y1)} across ${projects.filter((p) => Number(p.year) === 1).length} project${projects.filter((p) => Number(p.year) === 1).length === 1 ? "" : "s"}. Mitigant: ${projects.some((p) => p.lenderFunded && Number(p.year) === 1) ? "the loan-funded part is held back in the loan" : "budgeted in the equity at closing"}.`);
  if (r && r.years?.[0]?.dscr != null && n(r.years[0].dscr) < 1.25) out.push(`Debt service coverage is ${n(r.years[0].dscr).toFixed(2)}x in year 1, under 1.25x.`);
  if (quick && detail?.debt?.rateType !== "fixed" && chosen?.rateType !== "fixed") out.push(`Floating rate: the loan is SOFR plus a spread. Mitigant: ${n(quick.capStrikePct) > 0 ? `a rate cap at ${pct(quick.capStrikePct, 2)} is in the underwriting` : "no rate cap is in the underwriting"}.`);
  if (chosen && chosen.recourse !== "non") out.push(`Recourse: ${chosen.lender}'s loan is ${quoteRecourseLabel(chosen.recourse).toLowerCase()}, so the guarantor is liable beyond the bad boy carve-outs.`);
  if (r && n(r.extensionsNeeded) > 0) out.push(`The hold runs past the loan's first term: ${n(r.extensionsNeeded)} extension${n(r.extensionsNeeded) === 1 ? " is" : "s are"} needed.`);
  if (!out.length) out.push(row.name ? "No specific risk stands out from the figures entered so far. Add the risks you see." : "Add the risks you see.");
  return out;
}

// The building blocks, for the sale memo (lib/icMemoSale.js).
export const BLOCKS = { draft, para, note, kv, table, section, monthYear, sfText };

// What is not finalized, for the memo's opening box.
export const openItems = (view) => (view.sections ?? []).filter((s) => s.status === "open").map((s) => ({ key: s.key, title: s.title, why: s.open }));

// A memo's flat text (the Word file and the tests read it): the heading, then each section.
export function memoText(view) {
  const lines = [view.heading, view.subheading, ""];
  for (const s of view.sections) {
    lines.push(`${s.title}${s.status === "open" ? " (not finalized)" : ""}`);
    for (const b of s.blocks) {
      if (b.kind === "draft" || b.kind === "text" || b.kind === "note") lines.push(b.text);
      else if (b.kind === "kv") for (const [k, v] of b.rows) lines.push(`${k}: ${v}`);
      else if (b.kind === "table") { lines.push(b.head.join(" | ")); for (const row of b.rows) lines.push(row.join(" | ")); }
      else if (b.kind === "diagram") lines.push(b.units.map((u) => `${u.name} ${u.tenant || "Vacant"} ${Math.round(u.sf)}`).join(" | "));
    }
    lines.push("");
  }
  return lines.join("\n");
}
