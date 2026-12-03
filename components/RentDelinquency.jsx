"use client";

// Property Management → Rent Delinquency (1.1.37, user 11/30). The first tab
// of Property Management: every tenant with a balance past due, from the
// portfolio's aged receivables uploads, with the responsible property
// manager, a collection status, a "next step by" date and dated notes.
// lib/rentDelinquency.js holds the figures; nothing is computed here.
import HowThisWorks from "@/components/HowThisWorks";
import { useState } from "react";
import { BUCKETS, CHARGE_TYPES, PAST_DUE, collections, trend } from "@/lib/delinquency";
import { STATUSES, addNote, delinquencyRows, delinquencyTab, entryStatusText, filterTenants, rollUp, setNextBy, setStatus, statusLabel } from "@/lib/rentDelinquency";
import { DelinquencyUpload, monthLabel } from "@/components/Delinquency";
import { usDate } from "@/lib/format";
import { downloadBlob } from "@/lib/fundTerms";
import { writeXlsx } from "@/lib/xlsx";

const usd = (n) => (n == null || !isFinite(n) ? "—" : `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`);
const signed = (n) => (n == null || !isFinite(n) ? "—" : `${n > 0 ? "+" : ""}${usd(n)}`);
const pct = (n, d = 1) => (n == null || !isFinite(n) ? "—" : `${n.toFixed(d)}%`);
const btn = "rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-40";
const sel = "rounded-md border border-gray-300 bg-white px-2 py-1";
const bucketLabel = (k) => BUCKETS.find((b) => b[0] === k)[1];
const STATUS_TONE = { "": "border-gray-200 bg-gray-50 text-gray-600", contacted: "border-gray-300 bg-white text-gray-800", plan: "border-blue-200 bg-blue-50 text-blue-700", notice: "border-amber-200 bg-amber-50 text-amber-800", legal: "border-red-200 bg-red-50 text-red-700", writeoff: "border-red-200 bg-red-50 text-red-700" };

function Tile({ label, value, tone = "", testId }) {
  return (
    <div className={`rounded-lg border px-2.5 py-1.5 ${tone || "border-gray-200 bg-white"}`} data-testid={testId}>
      <p className="text-sm font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}

// One tenant, opened: the charges behind the balance, status, next step, notes.
function TenantDetail({ t, canEdit, email, onWork, onOpenTab }) {
  const [text, setText] = useState("");
  const stamp = () => ({ at: new Date().toISOString(), by: email });
  const charges = Object.keys(CHARGE_TYPES).filter((k) => (t.byCharge?.[k] ?? 0) > 0.005);
  return (
    <div className="space-y-2 border-t border-gray-100 bg-gray-50/60 p-3" data-testid="dq-detail">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1">Status
          <select value={t.work.status} disabled={!canEdit} onChange={(e) => onWork(t, (dq) => setStatus(dq, t.tenantCode, e.target.value, stamp()), { field: "Collection status", from: statusLabel(t.work.status), to: statusLabel(e.target.value) })} className={sel} aria-label={`Status for ${t.tenant}`} data-testid="dq-status">
            {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1">Next step by
          <input type="date" value={t.work.nextBy} disabled={!canEdit} onChange={(e) => onWork(t, (dq) => setNextBy(dq, t.tenantCode, e.target.value), { field: "Next step by", from: t.work.nextBy ? usDate(t.work.nextBy) : "none", to: e.target.value ? usDate(e.target.value) : "none" })} className={sel} aria-label={`Next step by for ${t.tenant}`} data-testid="dq-nextby" />
        </label>
        <span className="text-gray-600" data-testid="dq-detail-manager">Property manager: <span className="font-medium text-gray-900">{t.manager}</span></span>
      </div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full tabular-nums" data-testid="dq-charges">
          <thead className="bg-gray-50 text-gray-500"><tr>{["Charge", ...PAST_DUE.map(bucketLabel), "Past due"].map((h) => <th key={h} className="px-2 py-1 text-right font-medium first:text-left">{h}</th>)}</tr></thead>
          <tbody>
            {charges.map((k) => (
              <tr key={k} className="border-t border-gray-100">
                <td className="px-2 py-1">{CHARGE_TYPES[k]}{k === "other" && t.otherCodes?.length ? <span className="text-gray-500"> ({t.otherCodes.join(", ")})</span> : null}</td>
                {PAST_DUE.map((b) => <td key={b} className="px-2 py-1 text-right">{t.chargeBuckets?.[k]?.[b] ? usd(t.chargeBuckets[k][b]) : ""}</td>)}
                <td className="px-2 py-1 text-right font-medium">{usd(t.byCharge[k])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-gray-600">Security deposit {usd(t.deposit)} · covers {usd(t.depositCovers)} · net {usd(t.netOfDeposit)}{isFinite(t.monthsOwed) ? ` · ${t.monthsOwed.toFixed(1)} months of rent` : ""}{t.guarantor ? ` · guarantor: ${t.guarantor}` : ""}{t.buckets.prepay ? ` · prepaid ${usd(t.buckets.prepay)}` : ""}</p>
      <div data-testid="dq-notes">
        <p className="font-medium">Notes</p>
        {t.work.history.length === 0 && <p className="text-gray-500">No notes yet.</p>}
        {t.work.history.map((e) => (
          <div key={e.id} className="mt-1 rounded-lg border border-gray-200 bg-white px-2 py-1" data-testid="dq-note">
            <p className="text-xs text-gray-500">{e.earlier ? "Earlier note" : [usDate(String(e.at).slice(0, 10)), e.by, entryStatusText(e)].filter(Boolean).join(" · ")}</p>
            {e.text && <p>{e.text}</p>}
          </div>
        ))}
        {canEdit && (
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="What was done, what was agreed" aria-label={`Note for ${t.tenant}`} className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-1" data-testid="dq-note-text" />
            <button type="button" disabled={!text.trim()} onClick={() => { onWork(t, (dq) => addNote(dq, t.tenantCode, text, stamp()), { field: "Collection note", from: "", to: text.trim() }); setText(""); }} className={`${btn} border-blue-600 bg-blue-600 text-white`} data-testid="dq-note-add">Add note</button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onOpenTab("units", t.dealId)} className={`${btn} border-gray-300 bg-white text-blue-700`}>Open rent roll</button>
        <button type="button" onClick={() => onOpenTab("credit", t.dealId)} className={`${btn} border-gray-300 bg-white text-blue-700`}>Open tenant credit</button>
      </div>
    </div>
  );
}

// funds: the portfolios in view ({ name: terms }); dealsOf(name): that
// portfolio's deals ({ id, inputs }); onChange(fundName, updater, note, log).
export default function RentDelinquency({ funds, dealsOf, canEdit, email = "", onChange, onOpenTab, scopeLabel = "" }) {
  const names = Object.keys(funds ?? {});
  const [monthPick, setMonthPick] = useState(null);
  const [f, setF] = useState({ asset: "", manager: "", charge: "", age: "", status: "all" });
  const [open, setOpen] = useState(null);
  const [uploadFor, setUploadFor] = useState(null);
  const one = names.length === 1 ? names[0] : null;
  const tabs = names.map((n) => delinquencyTab(n, funds[n]?.delinquency, dealsOf(n), { month: one ? monthPick : null }));
  const model = rollUp(tabs);
  const single = one ? tabs[0] : null;
  const list = filterTenants(model.tenants, f);
  const assets = [...new Map(model.tenants.map((t) => [t.dealId, t.asset])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const onWork = (t, updater, log) => onChange(t.fund, updater, null, { ...log, item: `${t.tenant} (${t.asset})`, key: [t.tenantCode, log.field] });
  const withData = tabs.filter(Boolean);
  const tr = single ? trend(funds[one].delinquency, dealsOf(one)) : [];
  const coll = single && funds[one].delinquency?.ledger?.grid ? collections(funds[one].delinquency.ledger.grid, funds[one].delinquency.mapping, dealsOf(one)) : [];
  const exportXlsx = async () => downloadBlob(await writeXlsx(delinquencyRows({ ...model, tenants: list }, { label: scopeLabel || one || "All portfolios" }), { sheetName: "Rent delinquency" }), `rent-delinquency-${model.newest || "report"}.xlsx`);

  return (
    <div className="space-y-4 text-xs text-gray-900" data-testid="rent-delinquency">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[22px] leading-7 font-semibold">Rent Delinquency</h2>
          {single && <p className="text-gray-600" data-testid="dq-asof">Report as of <span className="font-semibold text-gray-900">{usDate(single.asOf)}</span> · {single.systemLabel}{single.file ? ` · ${single.file}` : ""}{single.uploadedAt ? ` · uploaded ${usDate(single.uploadedAt.slice(0, 10))}` : ""}{single.by ? ` by ${single.by}` : ""}</p>}
          {!one && <p className="text-gray-600">{scopeLabel || "All portfolios"}: each portfolio&apos;s latest report.</p>}
          <HowThisWorks tab="delinquency" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {single && single.months.length > 1 && (
            <select data-view value={single.asOf} onChange={(e) => setMonthPick(e.target.value)} className={sel} aria-label="Report month" data-testid="dq-month">
              {single.months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          )}
          {withData.length > 0 && <button type="button" onClick={exportXlsx} className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="dq-export">Export Excel</button>}
        </div>
      </div>

      {withData.length === 0 && <p className="rounded-xl border border-gray-200 bg-white p-4 text-gray-600" data-testid="dq-empty">No aged receivables report yet{one ? ` for ${one}` : ""}. Upload one below. Reports from Yardi, MRI and AppFolio are read as they come.</p>}

      {withData.length > 0 && (
        <>
          {!one && (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white" data-testid="dq-rollup">
              <table className="card-list w-full tabular-nums" data-testid="delinq-funds-table">
                <thead className="bg-gray-50 text-gray-500"><tr>{["Portfolio", "As of", "Past due", "61+ days", "Net of deposits", "Tenants"].map((h) => <th key={h} className="px-2 py-1.5 text-right font-medium first:text-left">{h}</th>)}</tr></thead>
                <tbody>
                  {model.rows.map((r) => (
                    <tr key={r.fund} className="border-t border-gray-100">
                      <td data-card="title" className="px-2 py-1">{r.fund}</td>
                      <td data-card="As of" className={`px-2 py-1 text-right ${r.stale ? "font-medium text-amber-700" : ""}`}>{usDate(r.asOf)}{r.stale ? " (older report)" : ""}</td>
                      <td data-card="Past due" className="px-2 py-1 text-right">{usd(r.pastDue)}</td><td data-card="61+ days" className="px-2 py-1 text-right">{usd(r.late60)}</td><td data-card="Net of deposits" className="px-2 py-1 text-right">{usd(r.net)}</td><td data-card="Tenants" className="px-2 py-1 text-right">{r.tenants}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-gray-200 font-semibold"><td className="px-2 py-1">Total</td><td /><td className="px-2 py-1 text-right">{usd(model.totals.pastDue)}</td><td className="px-2 py-1 text-right">{usd(model.totals.late60)}</td><td className="px-2 py-1 text-right">{usd(model.totals.net)}</td><td className="px-2 py-1 text-right">{model.totals.tenants}</td></tr>
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="dq-tiles">
            <Tile label="Past due, all charges" value={usd(model.totals.pastDue)} testId="dq-pastdue" />
            <Tile label="Net of security deposits" value={usd(model.totals.net)} testId="dq-net" />
            <Tile label={single?.prevAsOf ? `Change from ${usDate(single.prevAsOf)}` : "Change from the last report"} value={<span className={model.totals.change > 0 ? "text-red-700" : model.totals.change < 0 ? "text-emerald-700" : ""}>{signed(model.totals.change)}</span>} testId="dq-change" />
            <Tile label="1–30 days" value={usd(model.totals.buckets.d30)} />
            <Tile label="31–60 days" value={usd(model.totals.buckets.d60)} />
            <Tile label={`61+ days · ${model.totals.late60Tenants} tenant${model.totals.late60Tenants === 1 ? "" : "s"}`} value={<span className={model.totals.late60 > 0 ? "text-red-700" : ""}>{usd(model.totals.late60)}</span>} tone={model.totals.late60 > 0 ? "border-red-200 bg-red-50" : ""} testId="dq-late60" />
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white" data-testid="dq-bycharge">{/* a short table: it fits a phone as it is, so it is not one of the sideways-scrolling tables (app/globals.css) */}
              <table className="w-full tabular-nums">
                <thead className="bg-gray-50 text-gray-500"><tr>{["By charge", "Past due", "61+ days"].map((h) => <th key={h} className="px-2 py-1.5 text-right font-medium first:text-left">{h}</th>)}</tr></thead>
                <tbody>
                  {model.byCharge.map((c) => (
                    <tr key={c.key} className={`border-t border-gray-100 ${c.pastDue ? "" : "text-gray-400"}`}>
                      <td className="px-2 py-1">{c.label}{c.codes.length ? <span className="text-gray-500"> ({c.codes.join(", ")})</span> : null}</td>
                      <td className="px-2 py-1 text-right">{usd(c.pastDue)}</td><td className="px-2 py-1 text-right">{usd(c.late60)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white" data-testid="dq-bymanager">{/* a short table: it fits a phone as it is, so it is not one of the sideways-scrolling tables (app/globals.css) */}
              <table className="w-full tabular-nums">
                <thead className="bg-gray-50 text-gray-500"><tr>{["By property manager", "Assets", "Tenants", "Past due", "61+"].map((h) => <th key={h} className="px-2 py-1.5 text-right font-medium first:text-left">{h}</th>)}</tr></thead>
                <tbody>
                  {model.byManager.map((m) => (
                    <tr key={m.manager} className="border-t border-gray-100">
                      <td className="px-2 py-1"><button type="button" onClick={() => setF({ ...f, manager: f.manager === m.manager ? "" : m.manager })} className={`text-left hover:underline ${f.manager === m.manager ? "font-semibold text-blue-700" : "text-blue-700"}`}>{m.manager}</button></td>
                      <td className="px-2 py-1 text-right">{m.assets}</td><td className="px-2 py-1 text-right">{m.tenants}</td><td className="px-2 py-1 text-right">{usd(m.pastDue)}</td><td className={`px-2 py-1 text-right ${m.late60 > 0 ? "font-medium text-red-700" : ""}`}>{usd(m.late60)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white">
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-2" data-testid="dq-filters">
              <span className="font-semibold">Tenants past due</span>
              <select data-view value={f.asset} onChange={(e) => setF({ ...f, asset: e.target.value })} className={sel} aria-label="Asset filter"><option value="">All assets</option>{assets.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
              <select data-view value={f.manager} onChange={(e) => setF({ ...f, manager: e.target.value })} className={sel} aria-label="Property manager filter" data-testid="dq-filter-manager"><option value="">All property managers</option>{model.byManager.map((m) => <option key={m.manager} value={m.manager}>{m.manager}</option>)}</select>
              <select data-view value={f.charge} onChange={(e) => setF({ ...f, charge: e.target.value })} className={sel} aria-label="Charge filter"><option value="">All charges</option>{model.byCharge.filter((c) => c.pastDue).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
              <select data-view value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })} className={sel} aria-label="Age filter"><option value="">Any age</option><option value="late60">61+ days</option>{PAST_DUE.map((k) => <option key={k} value={k}>{bucketLabel(k)} days</option>)}</select>
              <select data-view value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={sel} aria-label="Status filter" data-testid="dq-filter-status"><option value="all">Any status</option>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <span className="text-gray-500" data-testid="dq-count">{list.length} of {model.tenants.length}</span>
            </div>
            <div data-testid="dq-tenants">
              {list.map((t) => {
                const key = `${t.fund}|${t.tenantCode}`;
                return (
                  <div key={key} className="border-b border-gray-100 last:border-b-0" data-testid="dq-tenant">
                    <button type="button" onClick={() => setOpen(open === key ? null : key)} className="block w-full px-3 py-2 text-left hover:bg-gray-50" aria-expanded={open === key}>
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold">{t.tenant}</span>
                        <span className="flex items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[t.work.status] ?? STATUS_TONE[""]}`} data-testid="dq-status-chip">{statusLabel(t.work.status)}</span>
                          <span className="text-sm font-semibold tabular-nums">{usd(t.delinquent)}</span>
                        </span>
                      </span>
                      <span className="block text-gray-600">{!one ? `${t.fund} · ` : ""}{t.asset}{t.unitName ? ` · ${t.unitName}` : ""} · <span data-testid="dq-manager">{t.manager}</span>{t.late60 > 0 ? <span className="font-semibold text-red-700"> · 61+ days: {usd(t.late60)}</span> : null}</span>
                      <span className="block tabular-nums text-gray-600">
                        {PAST_DUE.filter((k) => t.buckets[k] > 0.005).map((k) => `${bucketLabel(k)}: ${usd(t.buckets[k])}`).join(" · ")}
                        {" · "}deposit {usd(t.deposit)} · net {usd(t.netOfDeposit)}
                        {t.change != null && <span className={t.change > 0 ? "text-red-700" : t.change < 0 ? "text-emerald-700" : ""}> · {t.isNew ? "new this month" : `${signed(t.change)} from last report`}</span>}
                        {t.work.nextBy ? ` · next step by ${usDate(t.work.nextBy)}` : ""}
                      </span>
                    </button>
                    {open === key && <TenantDetail t={t} canEdit={canEdit} email={email} onWork={onWork} onOpenTab={onOpenTab} />}
                  </div>
                );
              })}
              {list.length === 0 && <p className="p-3 text-gray-500">No tenant matches these filters.</p>}
            </div>
          </div>

          {withData.some((t) => t.unmapped.length) && <p className="text-amber-800" data-testid="dq-unmapped">⚠ {withData.reduce((s, t) => s + t.unmapped.length, 0)} rows have a property code not matched to an asset: upload the report again to match them.</p>}
          {tr.length > 1 && <p className="text-xs text-gray-600" data-testid="delinquency-trend">Trend: {tr.map((t) => `${monthLabel(t.month)} ${usd(t.delinquent)} (${pct(t.pctRent)})`).join(" → ")}</p>}
          {coll.length > 0 && (
            <div className="rounded-xl border border-gray-200 bg-white p-3" data-testid="collections">
              <p className="font-medium">Collections vs credit-loss assumption (tenant ledger {funds[one].delinquency.ledger.file})</p>
              {coll.map((c) => <p key={c.dealId} className={c.belowAssumption ? "text-red-700" : ""}>{c.asset}: collected {pct(c.collectedPct)} of {usd(c.charged)} charged (underwriting assumes {pct(c.expectedPct)}){c.belowAssumption ? " ⚠ below the assumption" : ""}</p>)}
            </div>
          )}
        </>
      )}

      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3" data-testid="dq-uploads">
        <p className="text-sm font-semibold">Aged receivables reports</p>
        {names.length === 0 && <p className="text-gray-500">No portfolio yet.</p>}
        {names.map((n) => (
          <div key={n} className="space-y-1">
            {!one && <button type="button" onClick={() => setUploadFor(uploadFor === n ? null : n)} className="font-medium text-blue-700 hover:underline">{n}{uploadFor === n ? " (hide)" : ""}</button>}
            {(one || uploadFor === n) && <DelinquencyUpload deals={dealsOf(n)} delinq={funds[n]?.delinquency ?? {}} canEdit={canEdit} email={email} onChange={(updater, note) => onChange(n, updater, note)} onSaved={(asOf) => setMonthPick(asOf)} />}
          </div>
        ))}
      </div>
    </div>
  );
}
