// ─── Sample Rent Delinquency records (1.1.37, sample data version 20) ────────
// The collection status, "next step by" date and dated notes of each tenant
// past due in a sample portfolio's latest aged receivables report. Built from
// the portfolio as it is (the tenants and amounts are the tab's own:
// rentDelinquency.delinquencyTab), by the functions the tab calls (setStatus,
// addNote, setNextBy). Only for a tenant that has no status or note yet.
import { delinquencyTab, setNextBy, setStatus, addNote, statusLabel } from "@/lib/rentDelinquency";

export const SAMPLE_DELINQUENCY_BY = "Sample data (fictional)";
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const usd = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

// The status a sample tenant is at, from how old its balance is.
export function sampleStatusFor(t) {
  if ((t.buckets.d180 ?? 0) + (t.buckets.over180 ?? 0) > 0.005) return "legal";
  if (t.late60 > 0.005) return "notice";
  if ((t.buckets.d60 ?? 0) > 0.005) return "plan";
  return "contacted";
}
const STEPS = { contacted: ["contacted"], plan: ["contacted", "plan"], notice: ["contacted", "notice"], legal: ["contacted", "notice", "legal"] };
const TEXT = {
  contacted: (t) => `Called about ${usd(t.delinquent)} past due. Tenant says payment is on its way.`,
  plan: (t) => `Agreed a payment plan for ${usd(t.delinquent)}: the past-due balance in equal parts with the next rent payments.`,
  notice: (t) => `Default notice sent for ${usd(t.delinquent)} past due.`,
  legal: (t) => `Referred to counsel. Security deposit ${usd(t.deposit)}; net exposure ${usd(t.netOfDeposit)}.`,
};

// terms: the portfolio's terms; deals: its deals. Returns the terms with the
// sample work added (the same object when there is nothing to add).
export function withSampleDelinquencyWork(name, terms, deals, { todayISO } = {}) {
  const tab = delinquencyTab(name, terms?.delinquency, deals);
  if (!tab || !todayISO) return terms;
  let dq = terms.delinquency, n = 0;
  for (const t of tab.tenants) {
    if (dq.work?.[t.tenantCode] || String(dq.notes?.[t.tenantCode] ?? "").trim()) continue; // a tenant someone has worked is left alone
    const steps = STEPS[sampleStatusFor(t)];
    steps.forEach((status, i) => {
      // Dated back from today, oldest first, after the report they follow.
      const at = `${addDays(todayISO, -4 - 9 * (steps.length - 1 - i))}T12:00:00.000Z`;
      dq = setStatus(dq, t.tenantCode, status, { at, by: SAMPLE_DELINQUENCY_BY, text: TEXT[status](t) });
    });
    if (steps.at(-1) === "plan") dq = addNote(dq, t.tenantCode, "First plan payment received with this month's rent.", { at: `${addDays(todayISO, -2)}T12:00:00.000Z`, by: SAMPLE_DELINQUENCY_BY });
    dq = setNextBy(dq, t.tenantCode, addDays(todayISO, 10 + 7 * (n++ % 3)));
  }
  return dq === terms.delinquency ? terms : { ...terms, delinquency: dq };
}
export const isSampleWork = (w) => (w?.history ?? []).length > 0 && w.history.every((e) => e.by === SAMPLE_DELINQUENCY_BY);
export { statusLabel };
