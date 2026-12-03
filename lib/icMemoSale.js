// 1.2.6: the disposition IC memos (Preliminary and Final), built from the asset, its sale and the offers
// received. Every figure comes from the functions the Dispositions tabs use (lib/dispositions.js), so the
// memo ties to Assets for Sale, Offers, Track Record and Distribution Analysis. The sections are the mockup's
// (docs/mockups/ic_memo_126_G-sale.png), which the user accepted on 11/30.
import { BLOCKS, DISP_SECTIONS, MEMO_TYPES, memoTitle, mult, pct, rentShares, tenantSic, unitDiagram, usDate, usd } from "@/lib/icMemo";
import { modelAt, netProceeds, offersCompared, reasonLabel, saleDistribution, saleSubject, stageLabel, underwrittenReturns } from "@/lib/dispositions";
import { crossedOnSale, recourseOf } from "@/lib/loanRecourse";

const { draft, para, note, kv, table, section, monthYear, sfText } = BLOCKS;
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// The asset's units in the memo's shape (the rent roll's own figures).
export const memoUnits = (units = []) => units.filter((u) => n(u.squareFeet) > 0).map((u) => ({
  id: u.id, name: u.name || "", tenant: u.leaseStatus === "occupied" ? u.tenantName || "Tenant" : "", sf: n(u.squareFeet), rentPSF: n(u.currentRentPSF), expiry: u.leaseEnd || "", sicCode: u.sicCode || "", business: u.tenantBusiness || "",
}));

// deal: the asset ({ id, inputs }). sale: its sale record. fundDeals / terms: the asset's portfolio (for the
// distribution and the crossed-loan check). hold: the Sell/Hold Analysis rows for the asset, when the caller has
// them: [{ label, forwardIrr, npv }]. comps: the firm's comparable sales near the asset, in the acquisition memo's
// shape: [{ name, date, price, psf, capPct }]. photos: how many pictures the asset has.
export function buildDispositionMemo({ type = "prelim_disp", deal = null, sale = null, fundDeals = [], terms = null, fundName = "", hold = null, comps = [], photos = 0, today = "" } = {}) {
  const prelim = MEMO_TYPES[type]?.stage !== "final";
  const inputs = deal?.inputs ?? {};
  const name = inputs.propertyName || "the asset";
  const sub = sale ? saleSubject(inputs, sale) : { whole: true, units: [], sf: 0, share: 1 };
  const offers = sale ? offersCompared(inputs, sale, { todayISO: today }) : [];
  const picked = offers.find((o) => o.selected) ?? null;
  const lead = picked ?? offers[0] ?? null; // the chosen offer, else the best net
  const at = sale?.contract?.closingDate || sale?.targetClose || today;
  const contractPrice = n(sale?.contract?.priceLog?.at?.(-1)?.price);
  const price = contractPrice || n(lead?.price) || n(sale?.targetPrice);
  const np = sale && price > 0 ? netProceeds(inputs, sale, price, at) : null;
  const uw = underwrittenReturns(inputs);
  const underContract = !!sale?.contract?.psaDate;
  const units = memoUnits(sub.units);
  const S = [];

  // 1. Recommendation and the ask
  S.push(section("recommendation", "Recommendation and the ask", [
    draft(lead && np
      ? `${prelim ? "Approve proceeding with" : "Approve"} the sale of ${sub.whole ? name : `${sub.units.length} unit${sub.units.length === 1 ? "" : "s"} of ${name} (${sfText(sub.sf)})`} to ${lead.buyer || "the buyer"} for ${usd(price)}${np.psf ? ` (${usd(np.psf)} per SF)` : ""}. Net proceeds after sale costs and the loan are ${usd(np.net)}${lead.irr != null ? `, for a ${pct(lead.irr)} IRR and a ${mult(lead.multiple)} equity multiple` : ""}${uw ? `, against ${pct(uw.irr)} and ${mult(uw.multiple)} underwritten` : ""}.${prelim ? " This is a preliminary memo: approval is sought to negotiate and sign the purchase and sale agreement." : ""}`
      : sale ? `No offer has been entered for the sale of ${name} yet. Add the offers on the Offers tab and this memo fills in.` : `${name} has no sale in progress.`),
    lead && np && table(["If it closes", ""], [["Price", usd(price)], ["Net proceeds", usd(np.net)], lead.irr != null && ["IRR", pct(lead.irr)], lead.multiple != null && ["Equity multiple", mult(lead.multiple)], lead.profit != null && ["Profit", usd(lead.profit)], ["Closing", usDate(at)]].filter(Boolean)),
  ], lead ? "" : "No offer has been entered."));

  // 2. The offer and its key terms
  S.push(section("offer", "The offer and its key terms", [
    lead ? kv([["Buyer", lead.buyer], ["Buyer type", lead.buyerType], ["Buyer's broker", lead.broker], ["Offer date", usDate(lead.date)], ["Price", usd(lead.price)], contractPrice && contractPrice !== n(lead.price) && ["Contract price", usd(contractPrice)],
      n(lead.deposit) > 0 && ["Deposit", usd(lead.deposit)], n(lead.ddDays) > 0 && ["Due diligence", `${n(lead.ddDays)} days`], n(lead.closingDays) > 0 && ["Closing", `${n(lead.closingDays)} days after due diligence`], ["Financing contingency", lead.financingContingency ? "Yes" : "No"],
      sale.contract?.psaDate && ["P&S signed", usDate(sale.contract.psaDate)], sale.contract?.hardDate && ["Deposit goes hard", usDate(sale.contract.hardDate)], sale.contract?.closingDate && ["Closing date", usDate(sale.contract.closingDate)]]) : para("No offer has been entered."),
    (lead?.keyTerms ?? []).length > 0 && table(["Key terms to call out", "The offer letter's words"], lead.keyTerms.map((k) => [k.term, k.quote])),
    lead && note((lead.keyTerms ?? []).length ? "Key terms read from the buyer's offer letter." : "No key terms have been read from an offer letter for this offer."),
    lead?.notes && para(lead.notes),
    offers.length > 1 && table(["Every offer received", "Price", "Net proceeds", "IRR", "Multiple"], offers.map((o) => [`${o.buyer || "Buyer"}${o.id === lead.id ? (picked ? " · Chosen" : " · Best net") : ""}`, usd(o.price), usd(o.net), pct(o.irr), mult(o.multiple)]), { base: offers.findIndex((o) => o.id === lead.id) }),
    offers.length > 0 && note("The Offers tab's own figures: each offer's net proceeds and the asset's return if it closed."),
  ], !lead ? "No offer has been entered." : !picked ? "No offer has been chosen yet: the best net proceeds is shown." : underContract ? "" : "The purchase and sale agreement is not signed: the price and terms can still change."));

  // 3. Property
  const address = [inputs.address, inputs.city, inputs.state].filter(Boolean).join(", ");
  S.push(section("property", "Property", [kv([["Address", address], ["Portfolio", fundName || inputs.fundName || ""], ["What is being sold", sub.whole ? "The whole asset" : `${sub.units.length} of its units`], ["Size", sfText(sub.sf)], ["Units", String(sub.units.length)],
    inputs.yearBuilt && ["Built", String(inputs.yearBuilt)], ["Reason for the sale", sale ? reasonLabel(sale.reason) : ""], ["Stage", sale ? stageLabel(sale.stage) : ""]])], address ? "" : "The asset's address is not entered."));

  // 4–6. Pictures, map, unit diagram
  S.push(section("pictures", "Pictures", [{ kind: "photos" }, !photos && para("No pictures have been added to this asset yet (Asset Business Plan, Photos and map).")], photos ? "" : "No pictures added."));
  S.push(section("map", "Map", [{ kind: "map", query: address }, note(address ? `${address}. The map shows on screen; a printed memo carries the address and a link.` : "")], address ? "" : "The address is not entered."));
  const diagram = unitDiagram(units, today);
  S.push(section("diagram", "Diagram of all the units", [diagram.length ? { kind: "diagram", units: diagram } : para("The asset has no units on its rent roll."), diagram.length > 0 && note("Each unit is drawn to its share of the space being sold and coloured by when its lease ends, counted from today.")], diagram.length ? "" : "No rent roll."));

  // 7. Tenant roster
  const { leased, share } = rentShares(units);
  const roster = leased.map((u) => ({ u, sic: tenantSic(u) }));
  const unsure = roster.filter((x) => !x.sic || x.sic.suggested).length;
  S.push(section("tenants", "Tenant roster", [
    leased.length ? table(["Tenant", "SIC code", "SF", "% of rent", "Lease ends"], roster.map(({ u, sic }) => [u.tenant, sic ? sic.label || sic.code : "Not set", Math.round(u.sf).toLocaleString("en-US"), pct(share(u)), monthYear(u.expiry)])) : para("No tenants are on the rent roll."),
    leased.length > 0 && note(unsure ? `${unsure} SIC code${unsure === 1 ? " is" : "s are"} missing or the app's suggestion. Set each on the Rent Roll.` : "SIC codes as entered on the Rent Roll."),
  ], !leased.length ? "No tenants on the rent roll." : unsure ? "Not every tenant's SIC code has been confirmed." : ""));

  // 8. What we did
  const acq = inputs.acquisitionDate || "";
  const then = acq ? modelAt(inputs, acq) : null, now = today ? modelAt(inputs, today) : null;
  const held = acq && today ? (Date.parse(today) - Date.parse(acq)) / 86400000 / 365.25 : null;
  S.push(section("history", "What we did", [
    kv([["Bought", usDate(acq)], ["Purchase price", usd(inputs.purchasePrice)], held != null && held > 0 && ["Held", `${held.toFixed(1)} years`], then && ["Equity invested", usd(then.equity * sub.share)], n(inputs.capexBudget) > 0 && ["Capital plan", usd(inputs.capexBudget)],
      then && ["NOI at purchase (next 12 months)", usd(then.noiFwd * sub.share)], now && ["NOI today (next 12 months)", usd(now.noiFwd * sub.share)], uw && ["Underwritten hold", `${n(uw.holdYears)} years`]]),
    note("From the asset's model: its purchase, its capital plan and its NOI as underwritten on those dates."),
  ], acq ? "" : "The purchase date is not entered."));

  // 9. Returns: sell now or hold
  S.push(section("returns", "Returns: sell now or hold", [
    lead && uw ? table(["", "This sale", "Underwritten"], [["IRR", pct(lead.irr), pct(uw.irr)], ["Equity multiple", mult(lead.multiple), mult(uw.multiple)], ["Sale price", usd(price), uw.exitValue ? usd(uw.exitValue * sub.share) : ""]]) : para("The comparison needs an offer and the asset's underwriting."),
    hold?.length ? table(["Sell/Hold Analysis", "Forward IRR", "NPV against selling"], hold.map((h) => [h.label, pct(h.forwardIrr), usd(h.npv)])) : note("The Sell/Hold Analysis tab compares selling now with holding and with refinancing."),
  ], lead && uw ? "" : "No offer to compare with the underwriting."));

  // 10. Market and comps (1.2.40): the sale's price per SF and cap rate (netProceeds, as on the Offers tab) against
  // the comparable sales on file (the list the acquisition memo uses).
  const cPsf = comps.map((c) => n(c.psf)).filter((v) => v > 0);
  const cCap = comps.map((c) => n(c.capPct)).filter((v) => v > 0);
  const avg = (a) => a.reduce((t, v) => t + v, 0) / a.length;
  const rng = (a, f) => (Math.min(...a) < Math.max(...a) ? ` (range ${f(Math.min(...a))} to ${f(Math.max(...a))})` : ""); // one comp, or all alike: no range
  const where = [inputs.city, inputs.state].filter(Boolean).join(", ");
  S.push(section("market", "Market and comps", [
    draft(comps.length
      ? `${comps.length} comparable sale${comps.length === 1 ? "" : "s"} ${comps.length === 1 ? "is" : "are"} on file${where ? ` for ${where}` : ""}.${np?.psf && cPsf.length ? ` At ${usd(np.psf)} per SF, this sale is ${np.psf >= avg(cPsf) ? "above" : "below"} the comps' average of ${usd(avg(cPsf))} per SF${rng(cPsf, usd)}.` : ""}${np?.capPct && cCap.length ? ` Its cap rate of ${pct(np.capPct, 2)} compares with the comps' average of ${pct(avg(cCap), 2)}${rng(cCap, (v) => pct(v, 2))}.` : ""}`
      : `No comparable sales are on file for this asset${where ? ` (${where})` : ""}. Add them on the Comps tab.`),
    comps.length > 0 && table(["Comparable sale", "Date", "Price", "Per SF", "Cap rate"], [
      ...(np && price > 0 ? [["This sale", usDate(at), usd(price), np.psf ? usd(np.psf) : "", np.capPct ? pct(np.capPct, 2) : ""]] : []),
      ...comps.map((c, i) => [`${i + 1}. ${c.name}`, usDate(c.date), usd(c.price), usd(c.psf), c.capPct ? pct(c.capPct, 2) : ""]),
    ]),
  ], comps.length ? "" : "No comparable sales on file."));

  // 11. Debt
  const cross = deal ? crossedOnSale(deal, fundDeals) : null;
  const rec = deal ? recourseOf(deal) : null;
  S.push(section("debt", "Debt", [
    np ? kv([["Loan payoff at closing", usd(np.payoff)], rec?.entered && ["Recourse", rec.label ?? ""], ["Crossed with another loan", cross ? "Yes" : "No"]]) : para("The payoff is worked out once there is a price."),
    cross && para(cross.text),
    np && note("The loan balance on the closing date from the asset's model (the sold part's share for a part sale). A prepayment cost is not included unless it is in the sale costs."),
  ], !np ? "No price yet." : cross ? "The loan is crossed: the lender's release is needed." : ""));

  // 12. Proceeds and distributions
  const dist = np && terms && deal ? saleDistribution(fundDeals, terms, deal.id, { date: at, net: np.net }) : null;
  S.push(section("proceeds", "Proceeds and distributions", [
    np ? table(["", ""], [["Sale price", usd(np.price)], ["Sale costs", usd(-np.costs)], ["Loan payoff", usd(-np.payoff)], ["Net proceeds", usd(np.net)],
      ...(dist ? [["To investors", usd(dist.lp)], ["To the GP", usd(dist.gp)], n(dist.carry) > 0 && ["of which promote", usd(dist.carry)], n(dist.held) > 0 && ["Held by the waterfall", usd(dist.held)]].filter(Boolean) : [])], { totalRow: 3 }) : para("The proceeds are worked out once there is a price."),
    np && note(dist ? `Split by ${fundName || "the portfolio"}'s waterfall on the closing date, as on Assets for Sale.` : "The split between investors and the GP needs the asset's portfolio terms."),
  ], !np ? "No price yet." : dist ? "" : "The distribution could not be worked out."));

  // 13. Risks, and the portfolio after the sale
  const risks = [];
  if (lead?.financingContingency) risks.push(`Financing contingency: ${lead.buyer || "the buyer"}'s offer depends on its loan.`);
  if (lead && !sale.contract?.hardDate) risks.push("The deposit is not hard yet: the buyer can still withdraw in due diligence.");
  if (lead?.earlier?.length) risks.push(`${lead.buyer} has made ${lead.earlier.length} earlier offer${lead.earlier.length === 1 ? "" : "s"} on other assets of ours.`);
  if (cross) risks.push(cross.text);
  if (offers.length > 1 && lead && offers[0].id !== lead.id) risks.push(`The chosen offer is not the highest net: ${offers[0].buyer || "another buyer"} nets ${usd(offers[0].net)} against ${usd(lead.net)}.`);
  const left = fundDeals.filter((d) => d.id !== deal?.id).length + (sub.whole ? 0 : 1);
  risks.push(`After the sale ${fundName || "the portfolio"} holds ${left} asset${left === 1 ? "" : "s"}.`);
  S.push(section("risks", "Risks, and the portfolio after the sale", [draft(risks.join("\n"))]));

  const sections = S.filter((s) => DISP_SECTIONS.some(([k]) => k === s.key));
  return { type, heading: memoTitle(type), subheading: [name, [inputs.city, inputs.state].filter(Boolean).join(", ")].filter(Boolean).join(" · "), asOf: today, sections, open: sections.filter((s) => s.status === "open") };
}
