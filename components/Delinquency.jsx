"use client";

import { useMemo, useRef, useState } from "react";
import { BUCKETS, PAST_DUE, REPORT_FIELDS, SYSTEMS, likelyHeader, parseAgedReport, suggestMapping, systemLabel, trend } from "@/lib/delinquency";
import { assetLine } from "@/lib/rentDelinquency";
import { usDate } from "@/lib/format";
import { parseCSV } from "@/lib/fundTerms";
import { readXlsxGrid } from "@/lib/xlsx";

const usd = (n) => (n == null || !isFinite(n) ? "—" : `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`);
const pct = (n, d = 1) => (n == null || !isFinite(n) ? "—" : `${n.toFixed(d)}%`);
const btn = "rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-40";
export const monthLabel = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export async function readGrid(file) {
  if (/\.xlsx$/i.test(file.name)) return readXlsxGrid(await file.arrayBuffer());
  return parseCSV(await file.text());
}

// Fund total card (also on Portfolio Return).
export function DelinquencySummary({ delinq, deals, title = "Rent delinquency", onOpen }) {
  const t = useMemo(() => trend(delinq, deals), [delinq, deals]);
  if (!t.length) return null;
  const last = t.at(-1);
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 text-xs" data-testid="delinquency-summary">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{title} · {monthLabel(last.month)} ({systemLabel(delinq?.months?.[last.month]?.system ?? delinq?.mapping?.system)})</p>
        {onOpen && <button type="button" onClick={onOpen} className="text-blue-600 hover:underline">Details</button>}
      </div>
      <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {[
          ["Past due", usd(last.delinquent), `${pct(last.pctRent)} of monthly rent`],
          ...PAST_DUE.map((k) => [BUCKETS.find((b) => b[0] === k)[1], usd(last.buckets[k]), pct(last.bucketPct[k])]),
          ["Tenants late", String(last.tenantsDelinquent), `net of deposits ${usd(last.netOfDeposits)}`],
        ].map(([l, v, sub]) => (
          <div key={l}><p className="text-[10px] uppercase tracking-wide text-gray-500">{l}</p><p className="font-semibold tabular-nums">{v}</p><p className="text-[10px] text-gray-500">{sub}</p></div>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-gray-500">
        Change vs last month: <span className={last.change > 0 ? "font-medium text-red-700" : last.change < 0 ? "font-medium text-emerald-700" : ""}>{isFinite(last.change) ? `${last.change > 0 ? "+" : ""}${usd(last.change)}` : "—"}</span>
        {" · "}Current (not yet late) {usd(last.buckets.current)} · prepaid {usd(last.prepaid)} · total balance {usd(last.total)}
      </p>
    </div>
  );
}

// The upload of the aged receivables report, from any accounting system
// (1.1.37). The same component on Property Management → Rent Delinquency and
// on the Rent Roll: one data set behind both (the user's answer 2, 11/30).
export function DelinquencyUpload({ deals, delinq, canEdit, email = "", onChange, onSaved }) {
  const [draft, setDraft] = useState(null); // { parsed, mapping, file, columns? }
  const [match, setMatch] = useState(null); // { grid, file, headerIndex, columns } : an unknown layout, matched by hand
  const [err, setErr] = useState("");
  const fileRef = useRef(null);
  const ledgerRef = useRef(null);
  const system = delinq?.mapping?.system ?? "yardi";
  const months = Object.keys(delinq?.months ?? {}).sort();
  const setSystem = (k) => onChange((cur) => ({ ...(cur ?? {}), mapping: { ...((cur ?? {}).mapping ?? {}), system: k } }), `Rent delinquency: accounting system set to ${systemLabel(k)}`);

  const read = (grid, file, columns, headerIndex = null) => {
    const parsed = parseAgedReport(grid, { columnMap: columns ?? {}, headerIndex });
    setDraft({ parsed, mapping: suggestMapping(parsed.rows, deals, delinq?.mapping ?? {}), file, columns });
    setMatch(null);
  };
  const upload = async (file) => {
    setErr(""); setDraft(null); setMatch(null);
    let grid;
    try { grid = await readGrid(file); } catch (e) { return setErr(e.message || String(e)); }
    const saved = delinq?.mapping?.columns ?? {};
    try {
      read(grid, file.name, saved);
    } catch (e) {
      // A layout Baywise does not know: the columns are matched by hand, once.
      const hi = likelyHeader(grid);
      if (hi < 0) return setErr(e.message || String(e));
      setMatch({ grid, file: file.name, headerIndex: hi, columns: { ...saved } });
      if (system !== "other") setErr(`This file does not look like a ${systemLabel(system)} aged receivables report. Match its columns below; the match is saved for next month.`);
    }
  };
  const save = () => {
    const { parsed, mapping, file, columns } = draft;
    if (!parsed.asOf) return setErr("Choose the report's month-end date.");
    onChange((cur) => ({ ...(cur ?? {}), mapping: { ...mapping, system, columns: columns ?? (cur ?? {}).mapping?.columns ?? {} }, months: { ...((cur ?? {}).months ?? {}), [parsed.asOf]: { rows: parsed.rows, file, system, uploadedAt: new Date().toISOString(), by: email } }, notes: (cur ?? {}).notes ?? {} }),
      `Imported ${systemLabel(system)} aged receivables for ${parsed.asOf} (${parsed.rows.length} rows, ${file})`);
    setDraft(null); setErr("");
    onSaved?.(parsed.asOf);
  };
  const uploadLedger = async (file) => {
    try {
      const grid = await readGrid(file);
      onChange((cur) => ({ ...(cur ?? {}), ledger: { grid, file: file.name, uploadedAt: new Date().toISOString() } }), `Imported tenant ledger (${file.name})`);
    } catch (e) { setErr(e.message || String(e)); }
  };

  const unmappedProps = draft ? [...new Set(draft.parsed.rows.filter((r) => !draft.mapping.properties[r.property]).map((r) => r.property))] : [];
  const unmappedTenants = draft ? [...new Map(draft.parsed.rows.filter((r) => draft.mapping.properties[r.property] && !draft.mapping.tenants[r.tenantCode]).map((r) => [r.tenantCode, r])).values()] : [];
  const headers = match ? (match.grid[match.headerIndex] ?? []).map((h) => String(h ?? "").trim()).filter(Boolean) : [];

  return (
    <div className="space-y-2" data-testid="delinquency-upload">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">Accounting system
          <select value={system} disabled={!canEdit} onChange={(e) => setSystem(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1" aria-label="Accounting system" data-testid="delinquency-system">
            {Object.entries(SYSTEMS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        {canEdit && (
          <>
            <input ref={fileRef} type="file" accept=".csv,.xlsx" className="sr-only" aria-label="Upload aged receivables" onChange={(e) => { if (e.target.files?.[0]) upload(e.target.files[0]); e.target.value = ""; }} />
            <button type="button" onClick={() => fileRef.current?.click()} className={`${btn} border-blue-600 bg-blue-600 text-white`}>Upload aged receivables</button>
            <input ref={ledgerRef} type="file" accept=".csv,.xlsx" className="sr-only" aria-label="Upload tenant ledger" onChange={(e) => { if (e.target.files?.[0]) uploadLedger(e.target.files[0]); e.target.value = ""; }} />
            <button type="button" onClick={() => ledgerRef.current?.click()} className={`${btn} border-gray-300 bg-white text-gray-700`}>Upload tenant ledger</button>
          </>
        )}
      </div>
      <p className="text-[11px] text-gray-500">{system === "other" ? "Any aged receivables report as CSV or Excel: you match its columns once, and the match is saved for next month." : `The ${systemLabel(system)} aged receivables report as CSV or Excel, each month.`} Past due = 1–30 through over 180 days; current charges aren&apos;t late yet. No live connection: the report is uploaded.</p>
      {err && <p className="rounded border border-red-200 bg-red-50 px-2 py-1 text-red-800" data-testid="delinquency-error">{err}</p>}

      {match && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3" data-testid="delinquency-match">
          <p className="font-medium">{match.file}: match the report&apos;s columns</p>
          <label className="flex items-center gap-1">Header row
            <select value={match.headerIndex} onChange={(e) => setMatch({ ...match, headerIndex: Number(e.target.value) })} className="rounded border border-gray-300 px-1" aria-label="Header row">
              {match.grid.slice(0, 15).map((r, i) => <option key={i} value={i}>{`Row ${i + 1}: ${(r ?? []).filter(Boolean).slice(0, 4).join(", ").slice(0, 60)}`}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {REPORT_FIELDS.map(([field, label]) => (
              <label key={field} className="flex items-center justify-between gap-2">{label}
                <select value={match.columns[field] ?? ""} onChange={(e) => setMatch({ ...match, columns: { ...match.columns, [field]: e.target.value } })} className="w-40 rounded border border-gray-300 px-1" aria-label={`Column for ${label}`}>
                  <option value="">(not in the report)</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { try { setErr(""); read(match.grid, match.file, Object.fromEntries(Object.entries(match.columns).filter(([, h]) => h)), match.headerIndex); } catch (e) { setErr(e.message || String(e)); } }} className={`${btn} border-blue-600 bg-blue-600 text-white`}>Read the report</button>
            <button type="button" onClick={() => { setMatch(null); setErr(""); }} className={`${btn} border-gray-200 bg-white text-gray-600`}>Cancel</button>
          </div>
        </div>
      )}

      {draft && (
        <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3" data-testid="delinquency-draft">
          <p className="font-medium">{draft.file}: {draft.parsed.rows.length} rows{draft.parsed.asOf ? ` as of ${draft.parsed.asOf}` : ""}</p>
          {!draft.parsed.asOf && <label className="flex items-center gap-1">Month-end <input type="date" onChange={(e) => setDraft({ ...draft, parsed: { ...draft.parsed, asOf: e.target.value } })} className="rounded border border-gray-300 px-1" aria-label="Report date" /></label>}
          {draft.parsed.warnings.map((w, i) => <p key={i} className="text-amber-800">⚠ {w}</p>)}
          {unmappedProps.map((code) => (
            <label key={code} className="flex items-center gap-2">Property <span className="font-mono">{code}</span> →
              <select value="" onChange={(e) => setDraft({ ...draft, mapping: suggestMapping(draft.parsed.rows, deals, { ...draft.mapping, properties: { ...draft.mapping.properties, [code]: e.target.value } }) })} className="rounded border border-gray-300 px-1" aria-label={`Asset for ${code}`}>
                <option value="">Choose asset…</option>
                {deals.map((d) => <option key={d.id} value={d.id}>{d.inputs.propertyName}</option>)}
              </select>
            </label>
          ))}
          {unmappedTenants.map((r) => {
            const d = deals.find((x) => x.id === draft.mapping.properties[r.property]);
            return (
              <label key={r.tenantCode} className="flex items-center gap-2">Tenant <span className="font-mono">{r.tenantCode}</span> {r.tenant} →
                <select value="" onChange={(e) => setDraft({ ...draft, mapping: { ...draft.mapping, tenants: { ...draft.mapping.tenants, [r.tenantCode]: e.target.value } } })} className="rounded border border-gray-300 px-1" aria-label={`Unit for ${r.tenantCode}`}>
                  <option value="">Choose unit…</option>
                  {(d?.inputs?.units ?? []).map((u) => <option key={u.id} value={u.id}>{u.name}{u.tenantName ? ` · ${u.tenantName}` : ""}</option>)}
                </select>
              </label>
            );
          })}
          <p className="text-gray-600">{Object.keys(draft.mapping.properties).length} property codes and {Object.keys(draft.mapping.tenants).length} tenant codes mapped (kept for next month).</p>
          <div className="flex gap-2">
            <button type="button" onClick={save} className={`${btn} border-blue-600 bg-blue-600 text-white`}>Save {draft.parsed.asOf ? monthLabel(draft.parsed.asOf) : "month"}</button>
            <button type="button" onClick={() => setDraft(null)} className={`${btn} border-gray-200 bg-white text-gray-600`}>Cancel</button>
          </div>
        </div>
      )}

      {months.length > 0 && (
        <p className="text-[11px] text-gray-600" data-testid="delinquency-files">Reports on file: {[...months].reverse().map((m) => { const f = delinq.months[m]; return `${usDate(m)} (${systemLabel(f.system ?? delinq.mapping?.system)}${f.file ? `, ${f.file}` : ""}${f.by ? `, by ${f.by}` : ""})`; }).join(" · ")}</p>
      )}
    </div>
  );
}

// Rent Roll: this asset's line, a link to the tab, and the same upload
// (1.1.37, the user's answers 2 and 5: the upload in both places; the Rent
// Roll's section a summary line and a link).
export default function Delinquency({ fundName, deals, dealId, delinq, canEdit, email, onChange, onOpen }) {
  const line = assetLine(delinq, deals, dealId);
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-900" data-testid="delinquency">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p data-testid="delinquency-line">
          <span className="text-sm font-semibold">Rent delinquency</span>{" · "}
          {line ? <>{usd(line.pastDue)} past due ({pct(line.pctRent)} of monthly rent) · {line.tenants} tenant{line.tenants === 1 ? "" : "s"}{line.late60 > 0 ? <span className="font-medium text-red-700"> · 61+ days {usd(line.late60)}</span> : null} · as of {usDate(line.asOf)}</> : <span className="text-gray-500">no report yet for {fundName}</span>}
        </p>
        <span className="flex gap-3">
          {onOpen && <button type="button" onClick={onOpen} className="text-blue-600 hover:underline" data-testid="delinquency-open">Open Rent Delinquency</button>}
          {canEdit && <button type="button" onClick={() => setOpen(!open)} className="text-blue-600 hover:underline" data-testid="delinquency-upload-toggle">{open ? "Hide upload" : "Upload a report"}</button>}
        </span>
      </div>
      {open && <DelinquencyUpload deals={deals} delinq={delinq} canEdit={canEdit} email={email} onChange={onChange} />}
    </div>
  );
}
