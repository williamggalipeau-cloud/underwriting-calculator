// 1.3.3.5.2 (S8): a sale that was withdrawn, on a Model Fund I sample asset that has no other sale, so that
// "Include closed and withdrawn" on Assets for Sale and on Offers has something to show. (The sample firm's closed
// sale is the joint venture's sold asset; Model Fund I holds no sold asset.)
//
// The story: an owner-occupier made an unsolicited offer at the price the fund paid; the broker's opinion of value
// was the asset's latest valuation, above the offer; the fund withdrew the sale. Every figure is the asset's own:
//   broker's opinion = the asset's latest valuation (value and cap rate), dated the day of that valuation
//   the offer        = the asset's purchase price, two weeks later
//   the comps        = the asset's own acquisition comps, copied as the app copies them for any sale
// Nothing is added when the asset already has a sale, has no valuation, or was not bought below that valuation
// (the story would not be true). Pure: the same asset and valuations always give the same sale.
import { makeBov, makeOffer, makeSale } from "@/lib/dispositions";
import { copyAcquisitionComps } from "@/lib/assetMetrics";
import { realizedSaleTiming } from "@/lib/calculations";

export const SAMPLE_WITHDRAWN_DEAL = "sample-deal-1";
export const SAMPLE_WITHDRAWN_SALE_ID = "sample-sale-1-withdrawn";
// Not "Sample sale (fictional)": that name marks the sales in progress that the sample documents are read into.
export const SAMPLE_WITHDRAWN_FROM = "Unsolicited offer (fictional sample)";
const OFFER_DAYS_AFTER = 14;

const usd = (v) => `$${Math.round(v).toLocaleString("en-US")}`;
const addDays = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

// The sale itself, or null when the story cannot be told from this asset. marks: { "YYYY-MM-DD": { value, capRate } }.
export function sampleWithdrawnSale(inputs, marks) {
  const q = Object.keys(marks ?? {}).filter((k) => /^\d{4}-\d\d-\d\d$/.test(k) && Number(marks[k]?.value) > 0).sort().pop();
  const paid = Number(inputs?.purchasePrice);
  if (!q || !(paid > 0) || !(paid < Number(marks[q].value)) || !(q > String(inputs?.acquisitionDate ?? ""))) return null;
  const value = Number(marks[q].value), cap = Number(marks[q].capRate);
  const n = SAMPLE_WITHDRAWN_DEAL.replace(/\D/g, "");
  let sale = {
    ...makeSale({ reason: "opportunistic", targetPrice: value, startedFrom: SAMPLE_WITHDRAWN_FROM }),
    id: SAMPLE_WITHDRAWN_SALE_ID, createdAt: `${q}T12:00:00.000Z`, stage: "withdrawn",
    withdrawnReason: `The only offer (${usd(paid)}) was the price paid for the asset, below the broker's opinion of value (${usd(value)}). The asset stays in the plan.`,
    bovs: [{ ...makeBov({ broker: "Sample Flex Brokerage (fictional)", price: value, capPct: Number.isFinite(cap) && cap > 0 ? cap : null, notes: `The asset's valuation of ${q}; BOV dated ${q}` }), id: `sample-bov-${n}-w1` }],
    offers: [{ ...makeOffer({ buyer: "Sample Avionics Supply Co. (fictional)", buyerType: "User / owner-occupier", date: addDays(q, OFFER_DAYS_AFTER), price: paid, notes: "Unsolicited offer from a business that would occupy the building." }), id: `sample-offer-${n}-w1` }],
  };
  if ((inputs?.salesComps?.comps ?? []).length) sale = { ...sale, comps: copyAcquisitionComps(inputs, sale, { todayISO: q }).state };
  return sale;
}

// The load step and the builder's step: adds the sale to its asset; any other asset, or an asset that already has
// a sale (the sample's or the user's), comes back untouched. valuations: { [dealId]: marks }.
export function withSampleWithdrawnSale(inputs, dealId, { valuations = {} } = {}) {
  if (dealId !== SAMPLE_WITHDRAWN_DEAL || (inputs?.dispositions ?? []).length) return inputs;
  const sale = sampleWithdrawnSale(inputs, valuations?.[dealId]);
  return sale ? { ...inputs, dispositions: [sale] } : inputs;
}

// 1.3.3.5.2 (E55), for a firm that already holds the sample: the sold sample asset (the joint venture's) as closing
// a sale now leaves it. The hold becomes the year the sale fell in (it was the nearest whole year) and the closing
// statement's loan payoff is written on the asset beside the price and costs. The model already reads both from the
// sale, so no figure moves: this only makes a saved firm hold what a new one does. Run after refreshSampleClosedSale
// (lib/sampleRefresh.js), which sets the closing's payoff. Any other asset comes back untouched.
export function withSampleSoldAsClosed(inputs, dealId) {
  const sale = (inputs?.dispositions ?? []).find((s) => s.id === `${dealId}-sale-1` && s.stage === "closed" && s.closing && s.startedFrom === "Sample data" && (s.scope ?? "whole") === "whole");
  if (!sale || inputs.realizedSaleDate !== sale.closing.date) return inputs;
  const t = realizedSaleTiming(inputs);
  if (!t) return inputs;
  const payoff = Number(sale.closing.loanPayoff);
  const next = { holdPeriodYears: t.modelYears, ...(Number.isFinite(payoff) && payoff > 0 ? { realizedLoanPayoff: payoff } : {}) };
  return Object.entries(next).every(([k, v]) => inputs[k] === v) ? inputs : { ...inputs, ...next };
}
