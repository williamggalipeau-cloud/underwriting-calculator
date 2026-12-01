"use client";

// 1.2.9: Reports → Custom Report (lib/customReport.js). Build it once: the
// assets, the period, the measures. One row per asset, a total row and a
// chart of one measure. Save it to run again for a later quarter; "Run and
// file" keeps the result as it stood and lists it in the Library.
import { useMemo, useState } from "react";
import { CUSTOM_MEASURES, DEFAULT_MEASURES, MAX_QUARTERS, buildCustomReport, customTable, customXlsx, fileCustomRun, removeCustom, saveCustom } from "@/lib/customReport";
import { partCell } from "@/lib/reportParts";
import { downloadBlob, safeFileName } from "@/lib/fundTerms";
import { quarterLabel } from "@/lib/valuations";
import { writeXlsx } from "@/lib/xlsx";
import { todayLocalISO } from "@/lib/today";
import { usDate } from "@/lib/format";
import { PartTable } from "@/components/ReportPartsView";

const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40";

// One measure by asset: a bar per asset from a zero line, the value at its end.
// One series, so one colour and no legend; the table below is the same figures.
function MeasureChart({ chart }) {
  const bars = chart.bars.filter((b) => b.value != null);
  if (!bars.length) return <p className="rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-500" data-testid="custom-chart-none">No figure to chart for {chart.label}.</p>;
  const lo = Math.min(0, ...bars.map((b) => b.value)), hi = Math.max(0, ...bars.map((b) => b.value)), span = hi - lo || 1;
  const zero = ((0 - lo) / span) * 100;
  return (
    <figure className="rounded-xl border border-gray-200 bg-white p-3" data-testid="custom-chart">
      <figcaption className="mb-2 text-sm font-semibold text-gray-800">{chart.label} by asset</figcaption>
      <ul className="space-y-1.5">
        {bars.map((b) => {
          const w = (Math.abs(b.value) / span) * 100, left = b.value >= 0 ? zero : zero - w;
          const text = partCell(b.value, chart.unit);
          return (
            <li key={b.id} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-2 text-xs sm:grid-cols-[minmax(0,13rem)_1fr]" data-testid="custom-bar" title={`${b.name}: ${text}`}>
              <span className="truncate text-gray-700">{b.name}</span>
              <span className="flex items-center gap-2">
                <span className="relative block h-3 flex-1 border-l border-gray-300">
                  <span className="absolute top-0 h-3 rounded-r bg-primary" style={{ left: `${left}%`, width: `${Math.max(w, 0.5)}%` }} />
                </span>
                <span className="w-20 shrink-0 text-right tabular-nums text-gray-900">{text}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

export default function CustomReport({ fundName, terms, deals, marks, curve, qEnd, canEdit, email, onFundTermsChange, openRunId = "" }) {
  const store = terms.reports ?? {};
  const saved = store.custom ?? [];
  const runs = store.customRuns ?? [];
  const [def, setDef] = useState({ assetIds: null, quarters: 4, measures: DEFAULT_MEASURES, chart: "value" });
  const [name, setName] = useState("");
  const [savedId, setSavedId] = useState("");
  const [runId, setRunId] = useState(openRunId);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const t0 = todayLocalISO();
  const live = useMemo(() => buildCustomReport(deals, terms, marks, def, { to: qEnd, todayISO: t0, curve }), [deals, terms, marks, def, qEnd, t0, curve]);
  const run = runs.find((x) => x.id === runId) ?? null;
  const result = run ? run.result : live;
  const title = run ? run.name : name.trim() || "Custom Report";
  const table = customTable(result);
  const owned = deals.map((d) => ({ id: d.id, name: d.inputs.propertyName || d.id }));
  const allIds = deals.map((d) => d.id);
  const picked = def.assetIds ?? allIds;
  const toggleAsset = (id) => { const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]; setDef({ ...def, assetIds: next.length === allIds.length || next.length === 0 ? null : next }); };
  const toggleMeasure = (k) => { const next = def.measures.includes(k) ? def.measures.filter((x) => x !== k) : CUSTOM_MEASURES.map(([key]) => key).filter((key) => key === k || def.measures.includes(key)); if (next.length) setDef({ ...def, measures: next, chart: next.includes(def.chart) ? def.chart : next[0] }); };
  const base = `${safeFileName(fundName)}-${safeFileName(title)}-${result.to}`;
  const load = (x) => { setDef({ assetIds: x.assetIds ?? null, quarters: x.quarters ?? 4, measures: x.measures?.length ? x.measures : DEFAULT_MEASURES, chart: x.chart || x.measures?.[0] || "value" }); setName(x.name); setSavedId(x.id); setRunId(""); setMsg(null); };
  const save = () => {
    if (!canEdit || !name.trim()) return null;
    const reports = saveCustom(store, def, { name, by: email ?? "", id: savedId || null });
    const entry = reports.custom.find((x) => x.name === name.trim());
    onFundTermsChange(fundName, { reports });
    setSavedId(entry?.id ?? "");
    setMsg({ ok: true, text: `Saved “${name.trim()}”. Run it for any quarter from the list below.` });
    return { reports, entry };
  };
  const file = (x, res) => {
    if (!canEdit) return;
    onFundTermsChange(fundName, { reports: fileCustomRun(store, x, res, { by: email ?? "" }) });
    setMsg({ ok: true, text: `Filed “${x.name}” for ${res.periodLabel}. It is listed below and in the Document Library.` });
  };
  const fileNow = () => {
    if (!canEdit || !name.trim()) return;
    const reports = saveCustom(store, def, { name, by: email ?? "", id: savedId || null });
    const entry = reports.custom.find((x) => x.name === name.trim());
    onFundTermsChange(fundName, { reports: fileCustomRun(reports, entry, live, { by: email ?? "" }) });
    setSavedId(entry.id);
    setMsg({ ok: true, text: `Saved and filed “${entry.name}” for ${live.periodLabel}. It is listed below and in the Document Library.` });
  };
  const pdf = async () => {
    setBusy(true);
    try { const { customReportPdf } = await import("@/lib/customReportPdf"); downloadBlob(await customReportPdf(result, { name: title, filed: run }), `${base}.pdf`); }
    catch (e) { setMsg({ ok: false, text: `Couldn't make the PDF: ${e.message}` }); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4" data-testid="custom-report">
      {msg && <p className={`rounded-lg border px-3 py-2 text-xs ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} data-testid="custom-msg">{msg.text}</p>}
      {run ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="custom-run-banner">
          <span><span className="font-semibold">{run.name}</span> · {run.result.periodLabel} · filed {usDate(String(run.at).slice(0, 10))}{run.by ? ` by ${run.by}` : ""}. The figures are as they stood that day.</span>
          <button type="button" className={`${btn} border-amber-300 bg-white`} onClick={() => setRunId("")}>Back to the builder</button>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs" data-testid="custom-covers">
            <h3 className="text-sm font-semibold text-gray-800">1 · What it covers</h3>
            <p className="mt-1 text-gray-500">{fundName} · ending {quarterLabel(qEnd)} (the quarter chosen above).</p>
            <label className="mt-2 flex items-center gap-2 text-gray-700">Period
              <select aria-label="Period" data-testid="custom-quarters" value={def.quarters} onChange={(e) => setDef({ ...def, quarters: Number(e.target.value) })} className="rounded-lg border border-gray-300 px-2 py-1.5 text-gray-900">
                {Array.from({ length: MAX_QUARTERS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? "The quarter" : `${n} quarters`}</option>)}
              </select>
              <span className="text-gray-500">{live.periodLabel}</span>
            </label>
            <p className="mt-2 font-medium text-gray-700">Assets <span className="font-normal text-gray-500">· {def.assetIds ? `${def.assetIds.length} of ${allIds.length}` : `all ${allIds.length}`}</span></p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {owned.map((a) => (
                <label key={a.id} className="flex items-center gap-1.5"><input type="checkbox" data-testid="custom-asset" checked={picked.includes(a.id)} onChange={() => toggleAsset(a.id)} /> {a.name}</label>
              ))}
            </div>
            <p className="mt-2 text-gray-500">One row per asset. An asset not owned at the end of the period is left out.</p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs" data-testid="custom-measures">
            <h3 className="text-sm font-semibold text-gray-800">2 · Measures</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CUSTOM_MEASURES.map(([k, label, , , note]) => {
                const on = def.measures.includes(k);
                return <button key={k} type="button" data-testid={`custom-measure-${k}`} aria-pressed={on} title={note} onClick={() => toggleMeasure(k)} className={`min-h-8 rounded-full border px-3 py-1 font-medium ${on ? "border-primary bg-blue-50 text-primary" : "border-gray-300 bg-white text-gray-700"}`}>{label}</button>;
              })}
            </div>
            <label className="mt-3 flex items-center gap-2 text-gray-700">Chart
              <select aria-label="Chart" data-testid="custom-chart-pick" value={live.chart.key} onChange={(e) => setDef({ ...def, chart: e.target.value })} className="rounded-lg border border-gray-300 px-2 py-1.5 text-gray-900">
                {live.measures.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
              </select>
            </label>
            <p className="mt-2 text-gray-500">Each measure is the figure its own screen shows. Hold the pointer on a measure to see what it is.</p>
          </div>
        </div>
      )}

      <div className="space-y-3" data-testid="custom-result">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-gray-800">{run ? title : "3 · Result"} <span className="font-normal text-gray-500">· {result.periodLabel}</span></h3>
          <span className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="custom-pdf" onClick={pdf}>{busy ? "Making PDF…" : "PDF"}</button>
            <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="custom-xlsx" onClick={() => downloadBlob(writeXlsx(customXlsx(result, title), { sheetName: "Custom Report", title: `Baywise · ${fundName} ${title}` }), `${base}.xlsx`)}>Excel</button>
          </span>
        </div>
        <MeasureChart chart={result.chart} />
        <PartTable t={table} />
        <p className="text-xs text-gray-500">A return (IRR, multiple, IRR vs. underwriting) has no total: returns are not added up. For use inside the firm.</p>
      </div>

      {!run && canEdit && (
        <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs" data-testid="custom-save">
          <h3 className="text-sm font-semibold text-gray-800">4 · Save it</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input aria-label="Report name" data-testid="custom-name" value={name} onChange={(e) => { setName(e.target.value); if (savedId && saved.find((x) => x.id === savedId)?.name !== e.target.value) setSavedId(""); }} placeholder="Name this report" className="w-64 rounded-lg border border-gray-300 px-2 py-1.5" />
            <button type="button" disabled={!name.trim()} className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="custom-save-btn" onClick={save}>Save</button>
            <button type="button" disabled={!name.trim()} className={`${btn} border-blue-600 bg-blue-600 text-white`} data-testid="custom-file-btn" onClick={fileNow}>Save, run and file</button>
          </div>
          <p className="mt-1 text-gray-500">A saved report keeps the assets, the length of the period, the measures and the chart, and can be run for any quarter. Filing keeps the figures as they stand today.</p>
        </div>
      )}

      <div className="rounded-xl border border-gray-200 p-3 text-xs" data-testid="custom-saved">
        <h3 className="mb-2 text-sm font-semibold text-gray-800">Saved custom reports · {fundName}</h3>
        {saved.length === 0 ? <p className="text-gray-500">None saved yet.</p> : (
          <ul className="space-y-1.5">
            {saved.map((x) => {
              const last = runs.filter((r) => r.reportId === x.id).at(-1);
              return (
                <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-100 px-2 py-1.5" data-testid="custom-saved-row">
                  <span><span className="font-semibold">{x.name}</span> <span className="text-gray-500">· {x.assetIds ? `${x.assetIds.length} assets` : "all assets"} · {x.quarters === 1 ? "one quarter" : `${x.quarters} quarters`} · {x.measures.length} measures{last ? ` · last filed for ${last.result.periodLabel}` : " · not filed yet"}</span></span>
                  <span className="flex flex-wrap gap-2">
                    <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="custom-load" onClick={() => load(x)}>Open</button>
                    {canEdit && <button type="button" className={`${btn} border-blue-600 bg-blue-600 text-white`} data-testid="custom-run" onClick={() => file(x, buildCustomReport(deals, terms, marks, x, { to: qEnd, todayISO: t0, curve }))}>Run and file for {quarterLabel(qEnd)}</button>}
                    {canEdit && <button type="button" className={`${btn} border-gray-300 bg-white text-gray-500`} data-testid="custom-remove" onClick={() => window.confirm(`Remove the saved report “${x.name}”? Runs already filed are kept.`) && onFundTermsChange(fundName, { reports: removeCustom(store, x.id) })}>Remove</button>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {runs.length > 0 && (
          <>
            <h4 className="mb-1 mt-3 font-semibold text-gray-700">Filed runs</h4>
            <ul className="space-y-1.5">
              {[...runs].reverse().map((x) => (
                <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-100 px-2 py-1.5" data-testid="custom-run-row">
                  <span><span className="font-semibold">{x.name}</span> · {x.result.periodLabel} <span className="text-gray-500">· v{x.v} · {usDate(String(x.at).slice(0, 10))}{x.by ? ` by ${x.by}` : ""}</span></span>
                  <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="custom-run-open" onClick={() => { setRunId(x.id); setMsg(null); window.scrollTo?.({ top: 0 }); }}>Open</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
