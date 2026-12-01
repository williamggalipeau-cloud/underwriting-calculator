// 1.2.9: the Custom Report (user, 12/1; mockup docs/mockups/reports_129_D).
// Pick the portfolio's assets, a period and the measures; the report is one
// row per asset ("5. Group by asset"), a total row and a chart of one measure
// ("6. ok"). It can be saved and run again for a later quarter, and each run
// is kept and listed in the Library ("7. yes"). For use inside the firm.
//
// Every measure is read from the function its own screen uses; none is worked
// out here a second time:
//   value, IRR, multiple, capital called, distributions, loan
//                        lib/valuations.js fundValuation (the asset's quarter)
//   occupancy            lib/uwActual.js rentRollOccupancy
//   NOI                  lib/businessPlan.js kpiActuals
//   IRR vs. underwriting lib/uwActual.js fundRows
//   rent past due        lib/rentDelinquency.js delinquencyTab
//   capital spent        lib/capitalProjects.js capitalRows
import { fundValuation, quarterLabel } from "@/lib/valuations";
import { rentRollOccupancy, fundRows } from "@/lib/uwActual";
import { kpiActuals } from "@/lib/businessPlan";
import { delinquencyTab } from "@/lib/rentDelinquency";
import { PAST_DUE } from "@/lib/delinquency";
import { capitalRows } from "@/lib/capitalProjects";

const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const sum = (xs) => xs.reduce((s, x) => s + (num(x) ?? 0), 0);

// [key, label, unit, how the total row is made, note]
//   total "sum": added up. "none": no total (a return is not added up).
//   "occupancy": weighted by square feet. "ltv": total loans over total value.
export const CUSTOM_MEASURES = [
  ["value", "Value", "$", "sum", "At the end of the period"],
  ["irr", "IRR", "%", "none", "The asset's equity IRR to date, at the valuation"],
  ["multiple", "Multiple", "x", "none", "The asset's equity multiple to date"],
  ["called", "Capital called", "$", "sum", "Equity put in during the period"],
  ["distributions", "Distributions", "$", "sum", "Paid out during the period"],
  ["noi", "NOI (annualized)", "$", "sum", "From the months of actuals loaded"],
  ["occupancy", "Occupancy", "%", "occupancy", "On the leases in effect at the end of the period"],
  ["loan", "Loan", "$", "sum", "Balance at the end of the period"],
  ["ltv", "Loan to value", "%", "ltv", "Loan over value"],
  ["pastDue", "Rent past due", "$", "sum", "From the latest aged receivables report by the end of the period"],
  ["capitalSpent", "Capital spent", "$", "sum", "On capital projects, to date"],
  ["vsUw", "IRR vs. underwriting", "pts", "none", "Actual and projected IRR less the underwritten IRR"],
];
export const measureOf = (k) => { const m = CUSTOM_MEASURES.find(([key]) => key === k); return m ? { key: m[0], label: m[1], unit: m[2], total: m[3], note: m[4] } : null; };
export const DEFAULT_MEASURES = ["value", "irr", "multiple", "distributions", "noi", "occupancy"];
export const MAX_QUARTERS = 12;

const prevQ = (q) => { const d = new Date(`${q}T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 0)).toISOString().slice(0, 10); };
// The quarter ends of a period of n quarters ending at `to`, oldest first.
export function periodQuarters(to, n = 1) {
  const out = [to];
  for (let i = 1; i < Math.max(1, Math.min(MAX_QUARTERS, Math.round(n) || 1)); i++) out.unshift(prevQ(out[0]));
  return out;
}

// def: { assetIds: null (all) | [ids], quarters, measures: [keys], chart: key }
export function buildCustomReport(deals, terms, marks, def = {}, { to, todayISO, curve } = {}) {
  const keys = (def.measures?.length ? def.measures : DEFAULT_MEASURES).filter((k) => measureOf(k));
  const qs = periodQuarters(to, def.quarters ?? 4);
  const from = qs[0], before = prevQ(from);
  const val = fundValuation(deals, marks ?? {}, terms, { todayISO, curve });
  const want = def.assetIds?.length ? new Set(def.assetIds) : null;
  const need = (k) => keys.includes(k);
  let dq = null;
  if (need("pastDue")) {
    const months = Object.keys(terms?.delinquency?.months ?? {}).filter((m) => m <= to).sort();
    try { dq = months.length ? delinquencyTab(terms.name, terms.delinquency, deals, { month: months.at(-1) }) : null; } catch { dq = null; }
  }
  const uw = need("vsUw") ? fundRows(deals.map((d) => ({ id: d.id, inputs: d.inputs })), to) : [];
  const rows = [];
  for (const a of val.assets) {
    if (want && !want.has(a.id)) continue;
    const deal = deals.find((d) => d.id === a.id);
    const row = a.byQuarter.get(to);
    if (!deal || !row) continue; // not owned at the end of the period
    const start = a.byQuarter.get(before) ?? null;
    const inp = deal.inputs;
    const v = {};
    if (need("value")) v.value = num(row.value);
    if (need("irr")) v.irr = row.heldAtCost ? null : num(row.irr);
    if (need("multiple")) v.multiple = num(row.tvpi);
    if (need("called")) v.called = (num(row.contrib) ?? 0) - (num(start?.contrib) ?? 0);
    if (need("distributions")) v.distributions = (num(row.dist) ?? 0) - (num(start?.dist) ?? 0);
    if (need("noi")) v.noi = num(kpiActuals(inp, to).noi);
    if (need("occupancy")) v.occupancy = num(rentRollOccupancy(inp, to));
    if (need("loan") || need("ltv")) { const debt = num(row.debt) ?? 0; if (need("loan")) v.loan = debt; if (need("ltv")) v.ltv = num(row.value) ? (debt / row.value) * 100 : null; }
    if (need("pastDue")) v.pastDue = dq ? sum(dq.tenants.filter((t) => t.dealId === a.id).flatMap((t) => PAST_DUE.map((b) => t.buckets?.[b]))) : null;
    if (need("capitalSpent")) { let cr = []; try { cr = capitalRows(inp, inp.businessPlan?.revisions?.at(-1)?.plan, inp.businessPlan); } catch { cr = []; } v.capitalSpent = sum(cr.map((x) => x.spent)); }
    if (need("vsUw")) v.vsUw = num(uw.find((x) => x.id === a.id)?.gap);
    rows.push({ id: a.id, name: a.name, sf: num(a.sf) ?? 0, value: num(row.value), debt: num(row.debt) ?? 0, values: v });
  }
  const total = {};
  for (const k of keys) {
    const how = measureOf(k).total;
    if (how === "sum") total[k] = rows.some((r) => r.values[k] != null) ? sum(rows.map((r) => r.values[k])) : null;
    else if (how === "occupancy") { const w = rows.filter((r) => r.values[k] != null && r.sf > 0); const sf = sum(w.map((r) => r.sf)); total[k] = sf > 0 ? sum(w.map((r) => (r.values[k] * r.sf) / 100)) / sf * 100 : null; }
    else if (how === "ltv") { const tv = sum(rows.map((r) => r.value)); total[k] = tv > 0 ? (sum(rows.map((r) => r.debt)) / tv) * 100 : null; }
    else total[k] = null;
  }
  const chartKey = keys.includes(def.chart) ? def.chart : keys[0];
  return {
    fund: terms?.name ?? "", to, from, quarters: qs.length,
    periodLabel: qs.length > 1 ? `${quarterLabel(from)} to ${quarterLabel(to)}` : quarterLabel(to),
    measures: keys.map(measureOf), allAssets: !want,
    rows: rows.map(({ id, name, values }) => ({ id, name, values })), total,
    chart: { ...measureOf(chartKey), bars: rows.map((r) => ({ id: r.id, name: r.name, value: r.values[chartKey] ?? null })) },
  };
}

// The result as one table (the same shape lib/reportParts.js tables have).
export function customTable(result) {
  return {
    key: "custom", title: `By asset · ${result.periodLabel}`, note: "",
    cols: [["Asset", "text"], ...result.measures.map((m) => [m.label, m.unit])],
    rows: result.rows.map((r) => [r.name, ...result.measures.map((m) => r.values[m.key] ?? null)]),
    total: result.rows.length > 1 ? [`Total (${result.rows.length} assets)`, ...result.measures.map((m) => result.total[m.key] ?? null)] : null,
    empty: "No asset of this portfolio was owned at the end of the period.",
  };
}
export function customXlsx(result, name = "Custom Report") {
  const t = customTable(result);
  return [
    [`${result.fund}: ${name}, ${result.periodLabel}`], [],
    t.cols.map(([l]) => l), ...t.rows, ...(t.total ? [t.total] : []), [],
    ["Measure", "What it is"], ...result.measures.map((m) => [m.label, m.note]),
    ["A return (IRR, multiple, IRR vs. underwriting) has no total: returns are not added up."],
  ];
}

// Saved on the portfolio: terms.reports.custom = [{ id, name, assetIds, quarters, measures, chart, by, at }]
// and terms.reports.customRuns = [{ id, reportId, name, v, by, at, result }].
const cleanDef = (def) => ({ assetIds: def.assetIds?.length ? [...def.assetIds] : null, quarters: periodQuarters("2000-12-31", def.quarters ?? 4).length, measures: (def.measures?.length ? def.measures : DEFAULT_MEASURES).filter((k) => measureOf(k)), chart: def.chart ?? "" });
export function saveCustom(reports, def, { name, by = "", at = new Date().toISOString(), id = null } = {}) {
  const title = String(name ?? "").trim();
  if (!title) return reports ?? {};
  const list = [...(reports?.custom ?? [])];
  const i = list.findIndex((x) => (id ? x.id === id : x.name === title));
  const entry = { id: i >= 0 ? list[i].id : id ?? `custom-${at.replace(/\D/g, "").slice(0, 14)}-${list.length + 1}`, name: title, ...cleanDef(def), by, at };
  if (i >= 0) list[i] = entry; else list.push(entry);
  return { ...(reports ?? {}), custom: list };
}
export function removeCustom(reports, id) {
  return { ...(reports ?? {}), custom: (reports?.custom ?? []).filter((x) => x.id !== id) };
}
// Keep a run: the result as it stood, with who and when. Runs are never changed.
export function fileCustomRun(reports, saved, result, { by = "", at = new Date().toISOString() } = {}) {
  const runs = [...(reports?.customRuns ?? [])];
  const v = runs.filter((x) => x.reportId === saved.id && x.result?.to === result.to).length + 1;
  runs.push(JSON.parse(JSON.stringify({ id: `run-${saved.id}-${result.to}-${v}`, reportId: saved.id, name: saved.name, v, by, at, result })));
  return { ...(reports ?? {}), customRuns: runs };
}
