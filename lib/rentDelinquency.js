// ─── Property Management → Rent Delinquency (1.1.37) ─────────────────────────
// User, 11/30: "we need to add one new tab called Rent Delinquency. It should
// be the first tab, and it should show all the delinquent rents we've already
// coded into the app. This data should all be linked to Yardi or whatever GL
// the company uses." "Make sure the new tab identifies the name of the
// responsible property manager."
//
// One data set, read by every screen: the portfolio's monthly aged
// receivables uploads (lib/delinquency.js, stored on the portfolio as
// terms.delinquency). This file is the tab's view of it, plus what the tab
// adds: each tenant's collection status, "next step by" date and dated notes.
//
//   delinquency.work = { [tenantCode]: { status, nextBy, history: [
//     { id, at, by, text, from?, to? } ] } }
//
// `from`/`to` are set on an entry that changed the status. The single
// free-text note a tenant had before 1.1.37 (delinquency.notes[code]) reads
// as one undated entry at the bottom of the history; it is not rewritten.
import { aggregate, CHARGE_TYPES, PAST_DUE, systemLabel } from "@/lib/delinquency";
import { late60, LATE_60 } from "@/lib/agedRent";
import { propertyManagerLabel } from "@/lib/propertyManager";

const r2 = (x) => Math.round(x * 100) / 100;

// The user's answer 1 (11/30): "your list".
export const STATUSES = [["", "No status yet"], ["contacted", "Contacted"], ["plan", "Payment plan"], ["notice", "Default notice sent"], ["legal", "Legal"], ["writeoff", "Write-off proposed"]];
export const statusLabel = (k) => STATUSES.find((s) => s[0] === (k ?? ""))?.[1] ?? STATUSES[0][1];
export const NOT_ASSIGNED = "Not assigned";
export const managerOf = (inputs) => propertyManagerLabel(inputs) || NOT_ASSIGNED;

// A tenant's status, next step and history, newest first.
export function workOf(delinq, code) {
  const w = delinq?.work?.[code] ?? {};
  const history = [...(w.history ?? [])].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const old = String(delinq?.notes?.[code] ?? "").trim();
  if (old) history.push({ id: "earlier-note", at: "", by: "", text: old, earlier: true });
  return { status: w.status ?? "", nextBy: w.nextBy ?? "", history };
}

let seq = 0;
const entryId = (at) => `dn-${String(at).replace(/\D/g, "").slice(0, 14)}-${(++seq).toString(36)}`;
const put = (delinq, code, patch, entry) => {
  const w = delinq?.work?.[code] ?? {};
  return { ...(delinq ?? {}), work: { ...(delinq?.work ?? {}), [code]: { status: w.status ?? "", nextBy: w.nextBy ?? "", ...patch, history: entry ? [...(w.history ?? []), entry] : w.history ?? [] } } };
};
// Each returns the portfolio's delinquency with the change made. A status
// change and a note are each kept with the day and the person.
export function setStatus(delinq, code, status, { at, by = "", text = "" } = {}) {
  const from = delinq?.work?.[code]?.status ?? "";
  if (from === status && !String(text).trim()) return delinq;
  return put(delinq, code, { status }, { id: entryId(at), at, by, text: String(text).trim(), ...(from !== status ? { from, to: status } : {}) });
}
export function addNote(delinq, code, text, { at, by = "" } = {}) {
  const t = String(text ?? "").trim();
  return t ? put(delinq, code, {}, { id: entryId(at), at, by, text: t }) : delinq;
}
export const setNextBy = (delinq, code, nextBy) => ((delinq?.work?.[code]?.nextBy ?? "") === (nextBy ?? "") ? delinq : put(delinq, code, { nextBy: nextBy ?? "" }, null));

// "status Default notice sent → Legal", "status → Contacted", or "" for a plain note.
export const entryStatusText = (e) => (e.to == null ? "" : `status ${e.from ? `${statusLabel(e.from)} ` : ""}→ ${statusLabel(e.to)}`);

const months = (delinq) => Object.keys(delinq?.months ?? {}).sort();

// One portfolio's tab. deals: the portfolio's deals ({ id, inputs }).
// null when the portfolio has no report.
export function delinquencyTab(fundName, delinq, deals, { month = null } = {}) {
  const ms = months(delinq);
  if (!ms.length) return null;
  const asOf = month && ms.includes(month) ? month : ms.at(-1);
  const prevAsOf = ms[ms.indexOf(asOf) - 1] ?? null;
  const cur = aggregate(delinq.months[asOf], delinq.mapping, deals);
  const prev = prevAsOf ? aggregate(delinq.months[prevAsOf], delinq.mapping, deals) : null;
  const tenants = cur.tenants.filter((t) => t.delinquent > 0.005).map((t) => {
    const before = prev?.tenants.find((x) => x.tenantCode === t.tenantCode);
    const deal = deals.find((d) => d.id === t.dealId);
    return {
      ...t, fund: fundName, manager: managerOf(deal?.inputs), late60: r2(late60(t.buckets)),
      change: prev ? r2(t.delinquent - (before?.delinquent ?? 0)) : null, isNew: !!prev && !((before?.delinquent ?? 0) > 0.005),
      work: workOf(delinq, t.tenantCode),
    };
  });
  const file = delinq.months[asOf] ?? {};
  return {
    fund: fundName, asOf, prevAsOf, months: ms, system: file.system ?? delinq.mapping?.system ?? "yardi", systemLabel: systemLabel(file.system ?? delinq.mapping?.system), file: file.file ?? "", uploadedAt: file.uploadedAt ?? "", by: file.by ?? "",
    tenants, unmapped: cur.unmapped, ...totalsOf(tenants, prev ? r2(cur.fund.delinquent - prev.fund.delinquent) : null),
  };
}

// Totals, by charge and by property manager, for a list of the tab's tenants.
export function totalsOf(tenants, change = null) {
  const sum = (f) => r2(tenants.reduce((s, t) => s + (f(t) || 0), 0));
  const buckets = Object.fromEntries(PAST_DUE.map((k) => [k, sum((t) => t.buckets[k])]));
  const byCharge = Object.keys(CHARGE_TYPES).map((key) => ({
    key, label: CHARGE_TYPES[key], pastDue: sum((t) => t.byCharge?.[key]), late60: sum((t) => t.byCharge60?.[key]),
    codes: key === "other" ? [...new Set(tenants.flatMap((t) => t.otherCodes ?? []))] : [],
  }));
  const names = [...new Set(tenants.map((t) => t.manager))].sort((a, b) => (a === NOT_ASSIGNED) - (b === NOT_ASSIGNED) || a.localeCompare(b));
  const byManager = names.map((manager) => {
    const xs = tenants.filter((t) => t.manager === manager);
    return { manager, tenants: xs.length, assets: new Set(xs.map((t) => t.dealId)).size, pastDue: r2(xs.reduce((s, t) => s + t.delinquent, 0)), late60: r2(xs.reduce((s, t) => s + t.late60, 0)), net: r2(xs.reduce((s, t) => s + t.netOfDeposit, 0)) };
  });
  return {
    totals: { pastDue: sum((t) => t.delinquent), net: sum((t) => t.netOfDeposit), change, buckets, late60: r2(LATE_60.reduce((s, k) => s + buckets[k], 0)), late60Tenants: tenants.filter((t) => t.late60 > 0.005).length, tenants: tenants.length },
    byCharge, byManager,
  };
}

// The roll-up over several portfolios. tabs: delinquencyTab results (nulls
// dropped). A portfolio whose latest report is older than the newest is `stale`.
export function rollUp(tabs) {
  const list = tabs.filter(Boolean);
  const newest = list.reduce((m, t) => (t.asOf > m ? t.asOf : m), "");
  const rows = list.map((t) => ({ fund: t.fund, asOf: t.asOf, stale: t.asOf < newest, pastDue: t.totals.pastDue, late60: t.totals.late60, net: t.totals.net, tenants: t.totals.tenants }));
  const tenants = list.flatMap((t) => t.tenants).sort((a, b) => b.delinquent - a.delinquent || a.asset.localeCompare(b.asset));
  const change = list.every((t) => t.totals.change == null) ? null : r2(list.reduce((s, t) => s + (t.totals.change ?? 0), 0));
  return { rows, newest, tenants, ...totalsOf(tenants, change) };
}

// The tenant list, filtered. f: { asset, manager, charge, age, status }; "" = all.
export function filterTenants(tenants, f = {}) {
  return tenants.filter((t) =>
    (!f.asset || t.dealId === f.asset) && (!f.manager || t.manager === f.manager) && (!f.charge || (t.byCharge?.[f.charge] ?? 0) > 0.005)
    && (!f.age || (f.age === "late60" ? t.late60 > 0.005 : (t.buckets[f.age] ?? 0) > 0.005)) && (f.status == null || f.status === "all" || t.work.status === f.status));
}

// "Next step by" dates for Home's calendar (the user's answer 2): only for
// tenants still past due in the portfolio's latest report.
export function delinquencyDates(funds, dealsOf) {
  const out = [];
  for (const [name, terms] of Object.entries(funds ?? {})) {
    const tab = delinquencyTab(name, terms?.delinquency, dealsOf(name));
    for (const t of tab?.tenants ?? []) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(t.work.nextBy)) out.push({ kind: "delinquency", tab: "delinquency", dealId: t.dealId, asset: t.asset, date: t.work.nextBy, text: `Rent collection, next step: ${t.tenant} (${t.asset})${t.work.status ? `, ${statusLabel(t.work.status).toLowerCase()}` : ""}` });
    }
  }
  return out;
}

// One asset's line for the Rent Roll (the user's answer 5: "summary line and link").
export function assetLine(delinq, deals, dealId) {
  const ms = months(delinq);
  if (!ms.length) return null;
  const a = aggregate(delinq.months[ms.at(-1)], delinq.mapping, deals);
  const row = a.assets.find((x) => x.dealId === dealId);
  const xs = a.tenants.filter((t) => t.dealId === dealId && t.delinquent > 0.005);
  return { asOf: ms.at(-1), pastDue: row?.delinquent ?? 0, pctRent: row?.pctRent ?? NaN, tenants: xs.length, late60: r2(xs.reduce((s, t) => s + late60(t.buckets), 0)) };
}

// The tab as rows for Excel: totals, by charge, by manager, then the tenants.
export function delinquencyRows(model, { label = "" } = {}) {
  const out = [[`Rent delinquency${label ? `: ${label}` : ""}`], []];
  out.push(["Past due, all charges", model.totals.pastDue], ["Net of security deposits", model.totals.net], ["61+ days", model.totals.late60], ["Tenants past due", model.totals.tenants], []);
  out.push(["By charge", "Past due", "61+ days"], ...model.byCharge.filter((c) => c.pastDue || c.late60).map((c) => [c.label + (c.codes.length ? ` (${c.codes.join(", ")})` : ""), c.pastDue, c.late60]), []);
  out.push(["Property manager", "Assets", "Tenants", "Past due", "61+ days", "Net of deposits"], ...model.byManager.map((m) => [m.manager, m.assets, m.tenants, m.pastDue, m.late60, m.net]), []);
  out.push(["Portfolio", "Asset", "Unit", "Tenant", "Property manager", "1–30", "31–60", "61–90", "91–180", "Over 180", "Past due", "Security deposit", "Net of deposit", "Change from last report", "Status", "Next step by", "Latest note"]);
  for (const t of model.tenants) out.push([t.fund, t.asset, t.unitName ?? "", t.tenant, t.manager, ...PAST_DUE.map((k) => t.buckets[k]), t.delinquent, t.deposit, t.netOfDeposit, t.change ?? "", statusLabel(t.work.status), t.work.nextBy, t.work.history[0]?.text ?? ""]);
  return out;
}
