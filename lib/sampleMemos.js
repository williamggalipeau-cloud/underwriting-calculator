// 1.2.6 (sample data version 25): the sample material for IC memos, so the memo page can be tried without
// typing: SIC codes on the sample underwriting's tenants, three loan quotes on the sample purchase that has a
// detailed underwriting, a draft Preliminary Acquisition memo on it, and a draft Preliminary Disposition memo
// on each sample sale with offers. A memo record holds no figures: its content is built from the deal as it is
// (lib/icMemo.js), so the sample memo always ties to the Underwriter and to the Offers tab. The quotes are
// lenders' terms (a percent of the price, a spread, a rate), not amounts of their own. Fictional names.
import { isSampleSale } from "@/lib/closingCalendar";
import { makeMemo, makeQuote, memosOf, quotesOf } from "@/lib/icMemo";
import { SAMPLE_DETAIL_ROW } from "@/lib/sampleUnderwriterDetail";
import { sampleSale } from "@/lib/sampleDocTerms";

// The sample tenants' SIC codes (lib/sampleUnderwriterDetail.js names the tenants).
export const SAMPLE_TENANT_SIC = { "Example Freight Co": "4213", "Sample Tool Supply": "5085", "Demo Packaging": "3089", "Placeholder Labs": "8731" };
// A sample underwriting's sample tenants, each with its SIC code where it has none.
export function withSampleSic(deal) {
  const units = deal?.quick?.detail?.units;
  if (!String(deal?.id ?? "").startsWith("sample-uw-") || !Array.isArray(units)) return deal;
  const next = units.map((u) => (String(u.id).startsWith("sample-du-") && !u.sicCode && SAMPLE_TENANT_SIC[u.tenant] ? { ...u, sicCode: SAMPLE_TENANT_SIC[u.tenant] } : u));
  return next.some((u, i) => u !== units[i]) ? { ...deal, quick: { ...deal.quick, detail: { ...deal.quick.detail, units: next } } } : deal;
}

export const sampleQuotes = (today = "") => [
  makeQuote({ id: "sample-lq-1", lender: "Example Bank", received: today, ltvPct: 65, rateType: "floating", spreadPct: 1.75, termYears: 3, ioYears: 3, originationFeePct: 1, recourse: "non", notes: "Fictional sample quote." }),
  makeQuote({ id: "sample-lq-2", lender: "Sample Credit Fund", received: today, ltvPct: 70, rateType: "floating", spreadPct: 2.6, termYears: 3, ioYears: 3, originationFeePct: 1.5, recourse: "full", notes: "Fictional sample quote: more proceeds, full recourse." }),
  makeQuote({ id: "sample-lq-3", lender: "Demo Life Co", received: today, ltvPct: 60, rateType: "fixed", fixedRatePct: 5.9, termYears: 5, ioYears: 2, originationFeePct: 0.5, recourse: "non", notes: "Fictional sample quote: fixed rate." }),
];
// The sample purchase with a detailed underwriting: its loan quotes and a draft Preliminary Acquisition memo, each only when it has none.
export function withSampleMemoRow(row, today = "") {
  if (row?.id !== SAMPLE_DETAIL_ROW) return row;
  let out = row;
  if (!quotesOf(row).length) out = { ...out, loanQuotes: sampleQuotes(today) };
  if (!memosOf(row).length) out = { ...out, icMemos: [makeMemo("prelim_acq", { today, by: "", id: "sample-icm-acq" })] };
  return out;
}
// A sample sale with offers: a draft Preliminary Disposition memo, only when it has none.
export function withSampleSaleMemo(sale, today = "") {
  if (!isSampleSale(sale) || !["offers", "contract"].includes(sale.stage) || !(sale.offers ?? []).length || memosOf(sale).length) return sale;
  return { ...sale, icMemos: [makeMemo("prelim_disp", { today, by: "", id: `sample-icm-${sale.id}` })] };
}

// The key terms to call out of each sample offer letter (read from the letters into lib/sampleDocTerms.json), on a
// sample sale made before 1.2.6: each sample offer gets its own, only when it has none.
export function withSampleKeyTerms(sale, dealId) {
  if (!isSampleSale(sale)) return sale;
  const want = sampleSale(dealId)?.offers ?? [];
  const offers = (sale.offers ?? []).map((o) => { const w = want.find((x) => x.id === o.id); return w?.keyTerms?.length && !(o.keyTerms ?? []).length ? { ...o, keyTerms: w.keyTerms } : o; });
  return offers.some((o, i) => o !== sale.offers[i]) ? { ...sale, offers } : sale;
}
