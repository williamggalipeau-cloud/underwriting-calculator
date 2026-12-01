// 1.2.23 (user, 12/1: "They should be able to enter a new offer in the offers section"; "offers should only be
// allowable for active listings"; mockup docs/mockups/start_1223_*): a new offer starts on the Offers tab. The
// listing is picked among the sales in progress, and the offer is typed in or read from the buyer's letter.
// The figures shown before anything is saved come from the functions the Offers table itself uses
// (lib/dispositions.js netProceeds, lib/dispositionApply.js dispositionRows), so the preview and the saved
// offer cannot differ.
import { ACTIVE_SALE_STAGES, makeOffer, netProceeds } from "@/lib/dispositions";
import { applyDisposition, dispositionRows } from "@/lib/dispositionApply";
import { evidenceOf } from "@/lib/loanTerms";

const n = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

// The listings a new offer can be put on: sales in progress only. A closed or withdrawn sale, and an asset with no sale, are not offered.
export const offerListings = (sales) => (sales ?? []).filter((x) => ACTIVE_SALE_STAGES.includes(x.sale?.stage));

// What an offer at this price nets, on the date the Offers table uses for the sale, and where it stands against the asking price.
export function offerPreview(inputs, sale, price, todayISO) {
  const p = n(price);
  if (!sale || !(p > 0)) return null;
  const at = sale.contract?.closingDate || sale.targetClose || todayISO;
  const np = netProceeds(inputs, sale, p, at);
  const asking = n(sale.targetPrice);
  return { price: p, net: np.net, costs: np.costs, payoff: np.payoff, asking: asking > 0 ? asking : null, vsAskingPct: asking > 0 ? ((p - asking) / asking) * 100 : null };
}

// The typed form's starting values.
export const blankOfferForm = (todayISO = "") => ({ buyer: "", buyerType: "Private investor", broker: "", date: todayISO, round: "initial", price: "", deposit: "", ddDays: "", closingDays: "", financingContingency: false, notes: "" });
export const formProblem = (f) => (!String(f?.buyer ?? "").trim() ? "Enter the buyer." : !(n(f?.price) > 0) ? "Enter the price." : "");

// A typed offer added to the sale: the same record and the same stage step as an offer added any other way.
export function addTypedOffer(inputs, saleId, form) {
  const sale = (inputs?.dispositions ?? []).find((s) => s.id === saleId);
  if (!sale || !ACTIVE_SALE_STAGES.includes(sale.stage) || formProblem(form)) return inputs;
  const offer = makeOffer({ buyer: String(form.buyer).trim(), buyerType: form.buyerType || "Private investor", broker: String(form.broker ?? "").trim(), date: form.date || "", round: form.round || "initial",
    price: n(form.price), deposit: n(form.deposit), ddDays: n(form.ddDays), closingDays: n(form.closingDays), financingContingency: !!form.financingContingency, notes: String(form.notes ?? "") });
  return { ...inputs, dispositions: inputs.dispositions.map((s) => (s.id === saleId ? { ...s, offers: [...(s.offers ?? []), offer], stage: ["preparing", "marketing"].includes(s.stage) ? "offers" : s.stage } : s)) };
}

// A read letter beside the sale: the rows to tick (each with the words and the page it was read from) and what they go to.
export function letterRows(inputs, saleId, abstract) {
  const res = dispositionRows(inputs, { type: "offer_letter", saleId }, abstract);
  return { ...res, rows: (res.rows ?? []).map((r) => ({ ...r, page: evidenceOf(abstract, r.docKey)?.page ?? null })) };
}
// The price the ticked rows would give the offer (the letter's, else the offer's own), for the preview.
export const letterPrice = (res, keys) => { const r = (res?.rows ?? []).find((x) => x.key === "price"); return r && keys.includes("price") ? r.docValue : res?.offer?.price ?? null; };
export const applyLetter = (inputs, saleId, abstract, keys, opts) => applyDisposition(inputs, { type: "offer_letter", saleId }, abstract, keys, opts);

// Assets for Sale: a listing's offers in one line (how many, and the best net proceeds).
export function offersLine(inputs, sale, todayISO) {
  const priced = (sale?.offers ?? []).filter((o) => n(o.price) > 0);
  const best = priced.length ? Math.max(...priced.map((o) => offerPreview(inputs, sale, o.price, todayISO).net)) : null;
  return { count: (sale?.offers ?? []).length, bestNet: best };
}
