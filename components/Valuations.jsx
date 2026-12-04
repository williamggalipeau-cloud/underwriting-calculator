"use client";

import HowThisWorks from "@/components/HowThisWorks";
import { lockInfo } from "@/lib/soldLock";
import MoneyInput from "@/components/MoneyInput";
import { moneyShort, usDate } from "@/lib/format";
import { StatusChip } from "@/components/MarketCheck";
import { flagsOf, gapLabel, latestMark, marketCheck } from "@/lib/marketCheck";
import { fundOptionLabel, fundType } from "@/lib/fundTypes";
import { Fragment, useMemo, useRef, useState } from "react";
import CardSwitch from "@/components/CardSwitch";
import Fold from "@/components/Fold";
import { DEFAULT_FUND_TERMS, downloadBlob, safeFileName } from "@/lib/fundTerms";
import FundTypeBadge from "@/components/FundTypeBadge";
import { actualNoi, capOnActual } from "@/lib/assetMedia";
import {
  DUE_DAYS,
  MIN_IRR_YEARS,
  fundValuation,
  gridFromMarksFile,
  marksFromGrid,
  marksTemplateXlsx,
  quarterLabel,
  valuationHistoryXlsx,
  valuationImpact,
  valueTrend,
} from "@/lib/valuations";
import { todayLocalISO } from "@/lib/today";
import ValueByMethod from "@/components/ValueByMethod";
import { METHOD_MARK_KEYS, basisWords, methodLabel, workedTable, workedXlsx } from "@/lib/valuationMethods";

const fmt = (n, d = 0) =>
  n == null || !isFinite(n) ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtM = (v) => moneyShort(v);
const fmtPct = (n, d = 1) => (n == null || !isFinite(n) ? "—" : `${n.toFixed(d)}%`);
const fmtX = (n) => (n == null || !isFinite(n) ? "—" : `${n.toFixed(2)}x`);
const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${Number(m)}/${Number(d)}/${y}`;
};
const quartersOf = (val) => val?.quarters ?? [];
const irrText = (irr, years) => (years < MIN_IRR_YEARS ? "n/m" : fmtPct(irr));
const signed = (n, f) => (n == null || !isFinite(n) ? "—" : n > 0 ? `+${f(n)}` : f(n));
const tone = (n) => (n > 0 ? "text-emerald-700" : n < 0 ? "text-red-600" : "text-gray-500");

function Change({ c }) {
  if (!c) return null;
  if (c.acquired) return <div className="text-xs text-gray-500">Acquired</div>;
  return (
    <div className={`text-xs ${tone(c.change)}`}>
      {signed(c.change, fmtM)} <span className="text-gray-500">·</span> {signed(c.changePct, (n) => fmtPct(n, 1))}
    </div>
  );
}

// Fair value for the last four quarters with the change from each prior quarter.
function ValueTrend({ trend }) {
  if (!trend.quarters.length) return null;
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200" data-testid="value-trend">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gray-100 bg-gray-50 px-3 py-2">
        <h4 className="text-xs font-semibold text-gray-700">Value change, quarter over quarter</h4>
        <span className="text-xs text-gray-500">Last four quarters to {quarterLabel(trend.quarters.at(-1))} · change from the prior quarter in $ and %</span>
      </div>
      <div className="overflow-auto"><table className="w-full text-xs tabular-nums">
        <thead className="text-gray-500">
          <tr>
            <th className="px-2.5 py-2 text-left font-medium">Asset</th>
            {trend.quarters.map((q) => <th key={q} className="px-2.5 py-2 text-right font-medium whitespace-nowrap">{quarterLabel(q)}</th>)}
            <th className="px-2.5 py-2 text-right font-medium whitespace-nowrap" title="Exit cap rate in the asset's plan (deal inputs)">Exit cap (plan)</th>
            <th className="px-2.5 py-2 text-right font-medium whitespace-nowrap" title="Forward NOI ÷ fair value at the latest quarter">Implied cap now</th>
          </tr>
        </thead>
        <tbody>
          {trend.assets.map((a) => (
            <tr key={a.id} className="border-t border-gray-100">
              <td className="px-2.5 py-1.5 text-left font-medium text-gray-800">{a.name}</td>
              {a.cells.map((c, i) => (
                <td key={i} className="px-2.5 py-1.5 text-right align-top">
                  {c ? <><div className="font-medium text-gray-900">{fmtM(c.value)}</div><Change c={c} /></> : <span className="text-gray-300">—</span>}
                </td>
              ))}
              <td className="px-2.5 py-1.5 text-right align-top">{fmtPct(a.exitCapPct, 2)}</td>
              <td className="px-2.5 py-1.5 text-right align-top text-gray-600">{fmtPct(a.impliedCap, 2)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-gray-200 bg-gray-50/60">
            <td className="px-2.5 py-1.5 text-left font-semibold text-gray-800">
              Fund total
              <div className="text-xs font-normal text-gray-500">Same-store: assets valued in both quarters</div>
            </td>
            {trend.fund.map((f) => (
              <td key={f.quarterEnd} className="px-2.5 py-1.5 text-right align-top">
                <div className="font-semibold text-gray-900">{fmtM(f.value)}</div>
                <div className={`text-xs ${tone(f.change)}`}>{signed(f.change, fmtM)} · {signed(f.changePct, (n) => fmtPct(n, 1))}</div>
                <div className={`text-xs ${tone(f.sameStoreChange)}`}>same-store {signed(f.sameStorePct, (n) => fmtPct(n, 1))}</div>
              </td>
            ))}
            <td className="px-2.5 py-1.5 text-right align-top font-semibold" title="Weighted by fair value">{fmtPct(trend.fundExitCapPct, 2)}</td>
            <td />
          </tr>
        </tbody>
      </table></div>
    </div>
  );
}

const BASIS = {
  appraisal: { label: "Appraisal", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  internal: { label: "Internal", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  rollforward: { label: "Roll-forward", cls: "bg-gray-50 text-gray-600 border-gray-200" },
  cost: { label: "Cost", cls: "bg-gray-50 text-gray-500 border-gray-200" },
  held: { label: "Cost (first 6 mo)", cls: "bg-gray-50 text-gray-500 border-gray-200" },
};
function BasisBadge({ row }) {
  if (row.overdue) return <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">Appraisal overdue</span>;
  if (row.appraisalPending) return <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700">Appraisal due</span>;
  const b = BASIS[row.heldAtCost ? "held" : row.basis];
  // 1.2.11: an internal value that came from a worked value says which method.
  const by = row.basis === "internal" && !row.heldAtCost && row.mark?.method ? methodLabel(row.mark.method) : "";
  return <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${b.cls}`} title={by ? `Worked value: ${by}` : undefined}>{b.label}{by ? `: ${by.toLowerCase()}` : ""}</span>;
}

function MarkEditor({ asset, marks, onChange, onOpenDoc }) {
  const set = (q, patch) => {
    const cur = marks[q] ?? {};
    const next = { ...cur, ...patch };
    const empty = !(next.value > 0) && !next.appraiser && !next.notes && !(next.capex > 0) && !(next.capRate > 0);
    const copy = { ...marks };
    if (empty) delete copy[q];
    else copy[q] = next;
    onChange(copy);
  };
  const numIn = (v) => (v === "" ? undefined : Number(v));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs tabular-nums">
        <thead className="text-gray-500">
          <tr className="border-b border-gray-200">
            {["Quarter", "Type", "Fair value ($)", "Source", "Appraiser", "Cap rate %", "Capex since ($)", "Notes", "Basis used", "Value used", "NAV", "IRR", "TVPI"].map((h) => (
              <th key={h} className="px-2 py-1.5 text-left font-medium whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {asset.rows.map((r) => {
            const m = marks[r.quarterEnd] ?? {};
            return (
              <tr key={r.quarterEnd} className="border-b border-gray-100">
                <td className="px-2 py-1 whitespace-nowrap font-medium text-gray-700">{quarterLabel(r.quarterEnd)}</td>
                <td className="px-2 py-1 whitespace-nowrap text-gray-500" title={r.heldAtCost ? "Held at cost for the first 6 months after acquisition" : ""}>{r.heldAtCost ? "At cost (first 6 mo)" : r.appraisalQuarter ? "Appraisal" : "Internal"}</td>
                <td className="px-2 py-1">
                  <MoneyInput
                    type="number"
                    step="10000"
                    value={m.value ?? ""}
                    placeholder={fmt(r.value)}
                    disabled={r.heldAtCost && !(m.value > 0)}
                    title={r.heldAtCost ? (r.markIgnored ? "Not used: the asset is held at cost for its first 6 months. Clear it or keep it for reference." : "Held at cost for the first 6 months after acquisition") : ""}
                    onChange={(e) => set(r.quarterEnd, { value: numIn(e.target.value), source: m.source ?? (r.appraisalQuarter ? "appraisal" : "internal"), ...(m.method ? Object.fromEntries(METHOD_MARK_KEYS.map((k) => [k, undefined])) : {}) })}
                    className={`w-32 rounded border px-1.5 py-0.5 text-right disabled:bg-gray-50 ${r.markIgnored ? "border-amber-300 text-gray-500 line-through" : "border-gray-300"}`}
                    aria-label={`Fair value ${quarterLabel(r.quarterEnd)}`}
                  />
                </td>
                <td className="px-2 py-1">
                  <select
                    value={m.source ?? (r.appraisalQuarter ? "appraisal" : "internal")}
                    onChange={(e) => set(r.quarterEnd, { source: e.target.value })}
                    className="rounded border border-gray-300 px-1 py-0.5"
                  >
                    <option value="appraisal">Appraisal</option>
                    <option value="internal">Internal</option>
                  </select>
                </td>
                <td className="px-2 py-1">
                  <input value={m.appraiser ?? ""} onChange={(e) => set(r.quarterEnd, { appraiser: e.target.value })} className="w-32 rounded border border-gray-300 px-1.5 py-0.5" />
                  {m.docId && onOpenDoc && (
                    <button type="button" onClick={() => onOpenDoc(m.docId, m.page)} className="ml-1 text-xs text-blue-600 hover:underline" title={m.notes || "Open the appraisal"} data-testid="mark-pdf">PDF{m.page ? ` p. ${m.page}` : ""}</button>
                  )}
                </td>
                <td className="px-2 py-1">
                  <input type="number" step="0.05" value={m.capRate ?? ""} onChange={(e) => set(r.quarterEnd, { capRate: numIn(e.target.value) })} className="w-16 rounded border border-gray-300 px-1.5 py-0.5 text-right" />
                </td>
                <td className="px-2 py-1">
                  <MoneyInput type="number" step="10000" value={m.capex ?? ""} onChange={(e) => set(r.quarterEnd, { capex: numIn(e.target.value) })} className="w-24 rounded border border-gray-300 px-1.5 py-0.5 text-right" />
                </td>
                <td className="px-2 py-1">
                  <input value={m.notes ?? ""} onChange={(e) => set(r.quarterEnd, { notes: e.target.value })} className="w-36 rounded border border-gray-300 px-1.5 py-0.5" />
                </td>
                <td className="px-2 py-1 whitespace-nowrap"><BasisBadge row={r} /></td>
                <td className="px-2 py-1 text-right font-semibold text-gray-900">{fmtM(r.value)}</td>
                <td className="px-2 py-1 text-right">{fmtM(r.nav)}</td>
                <td className="px-2 py-1 text-right">{irrText(r.irr, r.yearsHeld)}</td>
                <td className="px-2 py-1 text-right">{fmtX(r.tvpi)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-1.5 text-xs text-gray-500">
        Quarters ending within 6 months of acquisition are held at cost (the purchase price plus the capital budget drawn by the quarter end on the plan&apos;s schedule), whatever the quarter; no appraisal is due for them. After that, leave Fair value blank to use the roll-forward (last mark plus capex since). An entered Q1/Q3 value overrides the roll-forward; so does a worked value you chose to use (Value by method, below the asset list), which shows its method under Basis used.
      </p>
    </div>
  );
}

function ImportPanel({ deals, valuation, onImport, onClose }) {
  const [msg, setMsg] = useState(null);
  const fileRef = useRef(null);
  async function handle(file) {
    try {
      const res = marksFromGrid(await gridFromMarksFile(file), deals);
      if (!res.count) {
        setMsg({ ok: false, text: `No marks imported.${res.unmatched.length ? ` Unknown assets: ${res.unmatched.join(", ")}.` : ""}` });
        return;
      }
      onImport(res.updates);
      setMsg({
        ok: true,
        text: `Imported ${res.count} valuation${res.count === 1 ? "" : "s"}.` +
          (res.skipped ? ` ${res.skipped} row${res.skipped === 1 ? "" : "s"} skipped (no date or value).` : "") +
          (res.unmatched.length ? ` Not matched to an asset: ${res.unmatched.join(", ")}.` : ""),
      });
    } catch (e) {
      setMsg({ ok: false, text: e.message || String(e) });
    }
  }
  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-gray-800">Import valuations</h4>
        <button type="button" onClick={onClose} className="text-xs text-gray-500 hover:text-gray-800">Close</button>
      </div>
      <p className="text-xs text-gray-600">
        Upload an Excel (.xlsx) or CSV file with columns <span className="font-medium">Asset, Quarter end, Fair value</span>{" "}and optionally
        Source (Appraisal / Internal), Appraiser, Cap rate, Capex since last mark and Notes. Asset names must match the deal names. Any date in a
        quarter (or &quot;2026 Q2&quot;) is filed at that quarter end. Imported marks replace existing ones for the same asset and quarter. An exported
        valuation history can be re-imported.
      </p>
      <div className="flex flex-wrap gap-2">
        <input ref={fileRef} type="file" accept=".xlsx,.csv,.txt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = ""; }} />
        <button type="button" onClick={() => fileRef.current?.click()} className="upload-btn rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">Upload valuations</button>
        <button type="button" onClick={async () => downloadBlob(await marksTemplateXlsx(valuation), "valuation-marks-template.xlsx")} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
          Download template (your assets & quarters)
        </button>
      </div>
      {msg && <p className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </div>
  );
}

export default function Valuations({ deals, funds = {}, marks = {}, onMarksChange, curve, onOpenDoc, onOpenFundReturn, market = null, onDealInputs = null, email = "" }) {
  const fundNames = useMemo(() => [...new Set(deals.map((d) => d.inputs.fundName?.trim()).filter(Boolean))], [deals]);
  const [fundPick, setFundPick] = useState(null);
  const fundName = fundNames.includes(fundPick) ? fundPick : fundNames[0];
  const fundDeals = useMemo(() => deals.filter((d) => d.inputs.fundName?.trim() === fundName), [deals, fundName]);
  const terms = useMemo(() => ({ ...DEFAULT_FUND_TERMS, ...(funds[fundName] ?? {}), name: fundName }), [funds, fundName]);
  const todayISO = todayLocalISO();
  const val = useMemo(
    () => (fundName ? fundValuation(fundDeals, marks, terms, { todayISO, curve }) : null),
    [fundName, fundDeals, marks, terms, todayISO, curve]
  );
  const [asOfPick, setAsOfPick] = useState(null);
  const [open, setOpen] = useState(null);
  const [cards, setCards] = useState(true); // 1.2.30 (design step 2): on a phone, a card per row (or the full table)
  const [showImport, setShowImport] = useState(false);
  const [methodPick, setMethodPick] = useState(null); // 1.2.11: the asset shown in Value by method
  // 1.2.11: each asset's worked value on the quarter shown, by its own method (read only; lib/valuationMethods.js).
  const workedAt = quartersOf(val).some((q) => q.quarterEnd === asOfPick) ? asOfPick : quartersOf(val).at(-1)?.quarterEnd;
  const workedRows = useMemo(() => (val && workedAt ? workedTable(fundDeals, val, workedAt) : []), [val, fundDeals, workedAt]);
  const worked = useMemo(() => new Map(workedRows.map((t) => [t.id, t.worked.chosen])), [workedRows]);

  if (!fundName) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
        <p className="text-sm text-gray-600">No fund assets yet.</p>
        <p className="mt-1 text-xs text-gray-500">Put deals in a fund (Fund field, or Load Model Fund I) to value them here.</p>
      </div>
    );
  }

  const quarters = val.quarters;
  const asOf = quarters.some((q) => q.quarterEnd === asOfPick) ? asOfPick : quarters.at(-1)?.quarterEnd;
  const fq = quarters.find((q) => q.quarterEnd === asOf);
  const heldAssets = val.assets.filter((a) => a.byQuarter.has(asOf));
  const sched = val.schedule;
  const overdue = sched.filter((s) => s.status === "overdue");
  const due = sched.filter((s) => s.status === "due");
  const upcoming = sched.filter((s) => s.status === "upcoming");
  const nextDate = upcoming[0]?.quarterEnd;
  const nextGroup = upcoming.filter((s) => s.quarterEnd === nextDate);
  const doneCount = sched.filter((s) => s.status === "done").length;

  // 1.2.33, design step 3 (the answer first): the page opens on the portfolio's value at the quarter shown. The totals
  // are the sums of the asset rows below, so the answer and the list cannot differ.
  const tot = heldAssets.reduce((t, a) => { const r = a.byQuarter.get(asOf); return { value: t.value + r.value, cost: t.cost + r.cost, unrealized: t.unrealized + r.unrealized, debt: t.debt + r.debt, nav: t.nav + r.nav }; }, { value: 0, cost: 0, unrealized: 0, debt: 0, nav: 0 });
  const apprStatus = overdue.length ? "bad" : due.length ? "warn" : "good";

  const setAssetMarks = (id, m) => onMarksChange({ ...marks, [id]: m });
  const importMarks = (updates) => {
    const next = { ...marks };
    for (const [id, qs] of Object.entries(updates)) next[id] = { ...(next[id] ?? {}), ...qs };
    onMarksChange(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[22px] leading-7 font-semibold text-gray-900">Valuation <FundTypeBadge type={funds[fundName]?.type} /></h2>
          <p className="text-xs text-gray-500">
            Quarterly fair value by asset. Q2 and Q4 are independent appraisals; Q1 and Q3 roll the last mark forward (plus capex). Fund NAV
            and interim returns are on Portfolio Return.
          </p>
          <HowThisWorks tab="valuations" />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {fundNames.length > 1 && (
            <select data-view value={fundName} onChange={(e) => setFundPick(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5">
              {fundNames.map((n) => <option key={n} value={n}>{fundOptionLabel(n, funds)}</option>)}
            </select>
          )}
          {quarters.length > 0 && (
            <label className="flex items-center gap-1.5">
              <span className="text-gray-500">As of</span>
              <select data-view value={asOf} onChange={(e) => setAsOfPick(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5">
                {[...quarters].reverse().map((q) => <option key={q.quarterEnd} value={q.quarterEnd}>{quarterLabel(q.quarterEnd)} ({fmtDate(q.quarterEnd)})</option>)}
              </select>
            </label>
          )}
          <button type="button" data-edit onClick={() => setShowImport((v) => !v)} className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700">Import valuations</button>
          <button
            type="button"
            disabled={!quarters.length}
            title="PDF summary of quarter-over-quarter value changes by asset (four quarters to the As of quarter)"
            onClick={async () => {
              const { valueTrendPdf } = await import("@/lib/valuationPdf");
              const trend = valueTrend(val, asOf, 4);
              const impact = valuationImpact(fundDeals, marks, terms, { todayISO, curve }, val, trend.quarters);
              const blob = await valueTrendPdf(val, trend, { fundName, fundType: fundType(funds[fundName]?.type), todayISO, impact, worked: workedTable(fundDeals, val, asOf).map((t) => ({ ...t, basisWords: basisWords(t) })) });
              downloadBlob(blob, `${safeFileName(fundName)}-valuation-changes-${asOf}.pdf`);
            }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Export PDF
          </button>
          <button
            type="button"
            disabled={!quarters.length}
            onClick={async () => downloadBlob(await valuationHistoryXlsx(val), `${safeFileName(fundName)}-valuations.xlsx`)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            Export history
          </button>
        </div>
      </div>

      {showImport && <ImportPanel deals={fundDeals} valuation={val} onImport={importMarks} onClose={() => setShowImport(false)} />}

      {/* The answer: the portfolio's value at the quarter shown. */}
      {fq && heldAssets.length > 0 && (
        <>
          <div className="rounded-xl border border-gray-900 bg-white px-4 py-3" data-testid="val-answer">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">Portfolio value · {quarterLabel(asOf)}</p>
            <p className="text-[26px] font-bold leading-8 text-gray-900 tabular-nums" data-testid="val-answer-value">{fmtM(tot.value)}</p>
            <p className="mt-0.5 text-[13px] text-gray-700">
              <span data-testid="val-answer-change" className={tot.unrealized < 0 ? "font-semibold text-neg" : tot.unrealized > 0 ? "font-semibold text-pos" : ""}>{tot.unrealized > 0 ? "+" : ""}{fmtM(tot.unrealized)} ({fmtPct(tot.cost ? (tot.unrealized / tot.cost) * 100 : 0)})</span> against cost · {heldAssets.length} asset{heldAssets.length === 1 ? "" : "s"} ·{" "}
              <span data-testid="val-answer-appraisals" data-status={apprStatus} className={`inline-block rounded-full px-2 text-xs font-semibold ${apprStatus === "bad" ? "bg-neg-soft text-neg" : apprStatus === "warn" ? "bg-warn-soft text-amber-900" : "bg-pos-soft text-pos"}`}>{overdue.length ? `${overdue.length} appraisal${overdue.length === 1 ? "" : "s"} overdue` : due.length ? `${due.length} appraisal${due.length === 1 ? "" : "s"} due now` : "Appraisals up to date"}</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="val-tiles">
            {[["Cost", fmtM(tot.cost), "what was paid, with capex"], ["Loans", fmtM(tot.debt), `${fmtPct(tot.value ? (tot.debt / tot.value) * 100 : 0)} of value`], ["Equity NAV", fmtM(tot.nav), "the assets' equity"], ["Appraisals", `${doneCount} done`, nextDate ? `next ${quarterLabel(nextDate)}` : "none upcoming"]].map(([l, v, sub]) => (
              <div key={l} className="rounded-xl border border-gray-200 bg-white px-3 py-2">
                <p className="text-xs text-gray-600">{l}</p>
                <p className="text-lg font-bold text-gray-900 tabular-nums">{v}</p>
                <p className="text-xs text-gray-600">{sub}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Appraisal schedule: a fold; open when an appraisal is overdue or due (something to do sits at the top, open). */}
      <Fold testId="val-fold-schedule" title="Appraisal schedule (Q2 & Q4)" defaultOpen={overdue.length > 0 || due.length > 0}
        summary={`${overdue.length} overdue · ${due.length} due now · ${doneCount} done${nextDate ? ` · next ${quarterLabel(nextDate)}, ${nextGroup.length} asset${nextGroup.length === 1 ? "" : "s"}` : ""}`}>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="sr-only">Appraisal schedule</span>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">{overdue.length} overdue</span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700">{due.length} due now</span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">{doneCount} done</span>
            {nextDate && <span className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">Next: {quarterLabel(nextDate)} · {nextGroup.length} asset{nextGroup.length === 1 ? "" : "s"}</span>}
          </div>
        </div>
        {(overdue.length > 0 || due.length > 0 || nextGroup.length > 0) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[...overdue, ...due, ...nextGroup].map((s) => (
              <button
                key={`${s.assetId}-${s.quarterEnd}`}
                type="button"
                disabled={s.status === "upcoming"}
                onClick={() => { setOpen(s.assetId); setAsOfPick(null); }}
                title={s.status === "upcoming" ? "Not yet due" : "Open this asset to enter the appraisal"}
                className={`rounded-lg border px-2 py-1 text-xs ${
                  s.status === "overdue" ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    : s.status === "due" ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    : "border-gray-200 bg-gray-50 text-gray-500"
                }`}
              >
                {s.asset} · {quarterLabel(s.quarterEnd)}
                {s.status === "overdue" && " · overdue"}
                {s.status === "due" && ` · due by ${fmtDate(s.dueBy)}`}
              </button>
            ))}
          </div>
        )}
        <p className="mt-1.5 text-xs text-gray-500">
          An appraisal is due at each Q2 and Q4 end after the acquisition quarter (assets are held at cost in that quarter) and is overdue {DUE_DAYS} days
          after quarter end. Until it is entered, the asset is carried at its roll-forward value.
        </p>
            </Fold>

      {!fq ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">
          No completed quarters yet. The first asset is valued at the end of its acquisition quarter.
        </div>
      ) : (
        <>
          <p className="rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-2 text-xs text-gray-600" data-testid="fund-nav-moved">
            Fund NAV, gross and net LP interim returns and the fund&apos;s quarter-by-quarter totals are on{" "}
            {onOpenFundReturn ? <button type="button" onClick={onOpenFundReturn} className="font-semibold text-blue-600 hover:underline">Portfolio Return →</button> : <span className="font-semibold">Portfolio Return</span>}
          </p>

          {/* Assets */}
          <div className="flex items-center justify-between gap-2 sm:hidden" data-testid="val-card-bar"><span className="text-xs text-gray-600">{heldAssets.length} asset{heldAssets.length === 1 ? "" : "s"}{cards ? " · every column in Table" : ""}</span><CardSwitch cards={cards} onChange={setCards} /></div>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className={`w-full text-xs tabular-nums ${cards ? "card-list" : ""}`} data-testid="val-assets-table">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  {["Asset", "Fair value", "Basis", "Worked value", "Last appraisal", "Value / SF", "Implied cap", "Unrealized vs cost", "Loan", "Equity NAV", "Interim IRR", "TVPI", "DPI", ""].map((h, i) => (
                    <th key={i} className={`px-2.5 py-2 font-medium whitespace-nowrap ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heldAssets.map((a) => {
                  const r = a.byQuarter.get(asOf);
                  const isOpen = open === a.id;
                  return (
                    <Fragment key={a.id}>
                      <tr data-testid="val-asset-row" className={`border-t border-gray-100 ${isOpen ? "bg-blue-50/40" : "hover:bg-gray-50"}`}>
                        <td data-card="title" className="px-2.5 py-2 text-left">
                          <div className="font-medium text-gray-800">{a.name}</div>
                          <div className="text-xs text-gray-500">Acquired {fmtDate(a.acq)} · exit {fmtDate(a.exit)}</div>
                        </td>
                        <td data-card="Fair value" className="px-2.5 py-2 text-right font-semibold text-gray-900">{fmtM(r.value)}</td>
                        <td data-card="Basis" className="px-2.5 py-2 text-right whitespace-nowrap"><BasisBadge row={r} /></td>
                        <td data-card="Worked value" data-card-wide="" className="px-2.5 py-2 text-right whitespace-nowrap" data-testid="worked-cell">
                          {(() => {
                            const m = worked.get(a.id);
                            if (!m?.available) return <span className="text-gray-400">—</span>;
                            return <button type="button" onClick={() => { setMethodPick(a.id); document.querySelector('[data-testid="value-by-method"]')?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="text-right hover:underline" title="Open Value by method for this asset"><span className="block font-medium text-gray-900">{fmtM(m.value)}</span><span className="block text-xs text-gray-500">{m.label}</span></button>;
                          })()}
                        </td>
                        <td data-card="Last appraisal" data-card-wide="" className="px-2.5 py-2 text-right text-gray-600">
                          {r.lastAppraisal ? `${fmtM(r.lastAppraisal.value)} · ${quarterLabel(r.lastAppraisal.quarterEnd)}` : "—"}
                        </td>
                        <td data-card="Value / SF" className="px-2.5 py-2 text-right">${fmt(r.psf)}</td>
                        <td data-card="Implied cap" className="px-2.5 py-2 text-right">
                          {fmtPct(r.impliedCap, 2)}
                          {(() => {
                            const act = actualNoi(fundDeals.find((d) => d.id === a.id)?.inputs, asOf);
                            if (!act.months) return null;
                            return (
                              <div className="text-xs text-gray-500" data-testid="actual-noi-cap" title={`Actual NOI ${act.months < 12 ? `(${act.months} months, annualized)` : "(trailing 12 months)"} ${fmtM(act.noi)}, ${act.from} to ${act.to}, ÷ this quarter's value`}>
                                {fmtPct(capOnActual(act.noi, r.value), 2)} on actual
                              </div>
                            );
                          })()}
                        </td>
                        <td data-card="Unrealized vs cost" data-card-wide="" className={`px-2.5 py-2 text-right ${r.unrealized < 0 ? "text-red-600" : r.unrealized > 0 ? "text-emerald-700" : ""}`}>
                          {fmtM(r.unrealized)} <span className="text-gray-500">({fmtPct((r.unrealized / r.cost) * 100)})</span>
                        </td>
                        <td data-card="Loan" className="px-2.5 py-2 text-right">{fmtM(r.debt)}</td>
                        <td data-card="Equity NAV" className="px-2.5 py-2 text-right font-semibold">{fmtM(r.nav)}</td>
                        <td data-card="Interim IRR" className="px-2.5 py-2 text-right">{irrText(r.irr, r.yearsHeld)}</td>
                        <td data-card="TVPI" className={`px-2.5 py-2 text-right ${r.tvpi < 1 ? "text-red-600" : ""}`}>{fmtX(r.tvpi)}</td>
                        <td className="px-2.5 py-2 text-right">{fmtX(r.dpi)}</td>
                        <td data-card="actions" className="px-2.5 py-2 text-right">
                          <button type="button" onClick={() => setOpen(isOpen ? null : a.id)} className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50">
                            {isOpen ? "Close" : "Valuations"}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-blue-50/20" data-card-row="plain">
                          <td colSpan={14} className="px-3 py-3">
                            {(() => {
                              // 1.2.20: a sold asset's valuations are locked, as its model has been since 1.2.7.
                              const lock = lockInfo(deals.find((d) => d.id === a.id)?.inputs);
                              return (
                                <>
                                  {lock.locked && <p className="mb-2 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-xs text-gray-700" data-testid="val-locked"><span className="mr-2 rounded-full border border-gray-300 bg-white px-2 py-0.5 font-medium">Locked</span>Sold {lock.soldDate ? `on ${lock.soldDate.slice(5, 7).replace(/^0/, "")}/${lock.soldDate.slice(8, 10).replace(/^0/, "")}/${lock.soldDate.slice(0, 4)}` : ""}: its valuations cannot be changed. An Admin can unlock the asset for a correction from the lock bar on the asset&apos;s own tabs; it locks again after 24 hours.</p>}
                                  <fieldset disabled={lock.locked} className="min-w-0" data-testid={lock.locked ? "val-locked-fields" : undefined}>
                                    <MarkEditor asset={a} marks={marks[a.id] ?? {}} onChange={(m) => setAssetMarks(a.id, m)} onOpenDoc={onOpenDoc} />
                                  </fieldset>
                                </>
                              );
                            })()}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 1.2.11 (user, 12/1): a value worked out by a chosen method, beside the value carried. */}
          <ValueByMethod market={market} deals={fundDeals} assets={heldAssets} asOf={asOf} marks={marks} onAssetMarks={setAssetMarks} onDealInputs={onDealInputs} pick={methodPick ?? open} onPick={setMethodPick} email={email}
            onExport={async (id) => downloadBlob(await workedXlsx(workedRows, { working: id }), `${safeFileName(fundName)}-value-by-method-${asOf}.xlsx`)} />

          {/* Market check (1.1, user 11/25): each asset's latest mark and model assumptions vs. its submarket. */}
          {(() => {
            const flags = flagsOf(terms);
            const checks = fundDeals.map((d) => ({ d, c: marketCheck(d.inputs, market, { mark: latestMark(marks[d.id]), flags }) }));
            const tagged = checks.filter((x) => x.c.submarket);
            return (
              <div className="space-y-1.5" data-testid="valuation-market-check">
                <h3 className="text-sm font-semibold text-gray-900">Market check <span className="font-normal text-gray-500">· latest valuation and assumptions vs. each asset&apos;s submarket (Library → Market Data)</span></h3>
                {tagged.length === 0 ? <p className="rounded-lg border border-dashed border-gray-300 px-3 py-2 text-xs text-gray-500">No asset in {fundName} is tagged to a submarket yet. Tag assets on Library → Market Data to compare them with the market.</p> : (
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full text-xs tabular-nums">
                      <thead className="bg-gray-50 text-gray-500"><tr>{["Asset", "Submarket", "Source", "Cap rate", "Market rent", "Vacancy", "Rent growth"].map((h) => <th key={h} className="px-2 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
                      <tbody>{checks.map(({ d, c }) => (
                        <tr key={d.id} className="border-t border-gray-100" data-testid="valuation-market-row">
                          <td className="px-2 py-1.5 font-medium">{d.inputs.propertyName}</td>
                          <td className="px-2 py-1.5 text-gray-600">{c.submarket ? `${c.submarket.name}${c.quarter ? ` · ${c.quarter.replace("-", " ")}` : ""}` : <span className="text-gray-500">not tagged</span>}</td>
                          {/* 1.2.39 (user, 12/3: "in Valuation market check, please note the source"): where the market's figures come from, and when */}
                          <td className="px-2 py-1.5 text-gray-600" data-testid="valuation-market-source">{c.submarket ? (c.source ? `${c.source}${c.sourceDate ? ` · ${usDate(c.sourceDate)}` : ""}` : "No source noted") : "—"}</td>
                          {["cap", "rent", "vacancy", "growth"].map((k) => { const r = c.rows.find((x) => x.kind === k); return <td key={k} className="px-2 py-1.5">{r ? <span className="flex flex-wrap items-center gap-1"><span className="text-gray-600">{gapLabel(r)}</span><StatusChip r={r} /></span> : "—"}</td>; })}
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
                <p className="text-xs text-gray-500">Difference = this asset minus the market (cap rate in bp, rent in %, vacancy and growth in points). Cap rate is the latest mark&apos;s, else the exit cap. Flags at {fundName}&apos;s levels: ±{flags.capBp} bp, ±{flags.rentPct}%, ±{flags.vacancyPts} pts, ±{flags.growthPts} pt; red past {flags.redMultiple}× (Edit fund → Market check flag levels).</p>
              </div>
            );
          })()}

          <ValueTrend trend={valueTrend(val, asOf, 4)} />

          <p className="text-xs text-gray-500 leading-relaxed">
            <span className="font-medium text-gray-500">Method:</span>{" "}assets are held at cost (the price plus the capital budget drawn by the quarter end on the plan&apos;s schedule) in the acquisition quarter.
            Each later quarter uses the entered mark if there is one, otherwise the last mark plus capex since. Equity NAV = fair value − loan
            balance + the asset&apos;s cash reserve. Interim returns use actual cash flows to date plus NAV as the ending value; IRRs under one year
            show n/m. Net LP assumes the fund sells everything at NAV on the quarter end, repays the sub line, and runs the proceeds through the
            fund waterfall. LP calls and the sub line balance are your actual capital activity when it&apos;s entered (Portfolio Return),
            otherwise the model. Closing costs and cap premiums are not in fair value, so TVPI starts below 1.0x.
          </p>
        </>
      )}
    </div>
  );
}
