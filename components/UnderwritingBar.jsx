"use client";
// 1.1.35: a pipeline deal's underwritings on the Underwriter (one per
// portfolio, lib/pipelineUnderwritings.js): "Model in", the saved
// underwritings as tabs, the side-by-side comparison when there are two or
// more, and the choice of which one becomes the asset on conversion.
import { useState } from "react";
import { money, pct, multiple, usDate } from "@/lib/format";

const short = (iso) => usDate(iso, { blankAs: "" }).replace(/\/\d{4}$/, "");
const NO_FUND = "No portfolio yet";

// row: the Pipeline row; cards: underwritingCards(row, deals, figures);
// activeDealId: the underwriting on screen; funds: [{ name, label }].
export default function UnderwritingBar({ row, cards = [], activeDealId, funds = [], canEdit, onModelIn, startedFrom = null }) {
  const active = cards.find((c) => c.dealId === activeDealId) ?? null;
  const taken = new Set(cards.map((c) => c.fund));
  const free = funds.filter((f) => !taken.has(f.name));
  if (!row || !active) return null;
  return (
    <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3 text-xs" data-testid="uw-bar">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 font-medium text-gray-700">
          Model in
          <select aria-label="Model in" data-testid="uw-model-in" value={active.fund} onChange={(e) => onModelIn(e.target.value)} className="rounded border border-gray-300 bg-white px-2 py-1 font-normal">
            {active.fund === "" && <option value="">Choose a portfolio…</option>}
            {funds.map((f) => <option key={f.name} value={f.name} disabled={!canEdit && !taken.has(f.name)}>{f.label}{taken.has(f.name) ? "" : active.fund === "" ? "" : " (new underwriting)"}</option>)}
          </select>
        </label>
        <span className="text-gray-500">{active.fund === "" ? "This underwriting is not in a portfolio yet. Choose one: it is saved with that portfolio." : "One saved underwriting per deal and portfolio. Choosing another portfolio opens its underwriting, or starts one as a copy of the most recent."}</span>
      </div>
      <div className="flex flex-wrap gap-1.5" data-testid="uw-tabs">
        {cards.map((c) => (
          <button key={c.dealId} type="button" data-testid="uw-tab" aria-pressed={c.dealId === activeDealId} onClick={() => c.dealId !== activeDealId && onModelIn(c.fund, c.dealId)} className={`rounded-lg border px-2.5 py-1.5 text-left ${c.dealId === activeDealId ? "border-blue-600 bg-blue-50" : "border-gray-200 bg-white hover:border-blue-300"}`}>
            <b className="block text-gray-900">{c.fund || NO_FUND}</b>
            <span className="text-gray-600">{[c.saved ? `saved ${short(c.saved)}` : "", c.irr != null ? `IRR ${pct(c.irr)}` : ""].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
        {canEdit && active.fund !== "" && free.length > 0 && (
          <label className="rounded-lg border border-dashed border-blue-300 px-2.5 py-1.5 text-blue-700">
            <b className="block">Add another portfolio</b>
            <select aria-label="Underwrite in another portfolio" data-testid="uw-add" value="" onChange={(e) => e.target.value && onModelIn(e.target.value)} className="mt-0.5 rounded border border-blue-200 bg-white px-1 py-0.5 text-gray-800">
              <option value="">Choose…</option>
              {free.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}
            </select>
          </label>
        )}
      </div>
      {startedFrom && startedFrom.dealId === activeDealId && (
        <p className="rounded-lg border border-gray-300 bg-gray-100 px-2.5 py-1.5 text-gray-900" data-testid="uw-started-from">
          Started from the {startedFrom.fund || "first"} underwriting{startedFrom.saved ? ` of ${short(startedFrom.saved)}` : ""}. Changes here do not touch it.
        </p>
      )}
      {cards.length > 1 && <CompareUnderwritings cards={cards} activeDealId={activeDealId} onOpen={(c) => onModelIn(c.fund, c.dealId)} />}
    </div>
  );
}

const ROWS = [
  ["Saved", (c) => short(c.saved) || "—"],
  ["Purchase price", (c) => money(c.price)],
  ["Loan", (c) => money(c.loan)],
  ["Equity", (c) => money(c.equity)],
  ["IRR", (c) => pct(c.irr)],
  ["Multiple", (c) => multiple(c.multiple)],
];

// The same deal, side by side (read-only; a column's heading opens that underwriting).
export function CompareUnderwritings({ cards, activeDealId, onOpen }) {
  return (
    <details className="rounded-lg border border-gray-200" data-testid="uw-compare" open>
      <summary className="cursor-pointer px-2.5 py-1.5 font-medium text-gray-700">Compare the {cards.length} underwritings</summary>
      <div className="overflow-x-auto px-2.5 pb-2">
        <table className="w-full text-xs">
          <thead><tr><th className="py-1 text-left font-medium text-gray-500"></th>{cards.map((c) => <th key={c.dealId} className="py-1 pl-3 text-right font-medium"><button type="button" onClick={() => c.dealId !== activeDealId && onOpen(c)} className={c.dealId === activeDealId ? "text-gray-900" : "text-blue-700 hover:underline"}>{c.fund || NO_FUND}</button></th>)}</tr></thead>
          <tbody>
            {ROWS.map(([label, f]) => <tr key={label} className="border-t border-gray-100"><td className="py-1 text-gray-600">{label}</td>{cards.map((c) => <td key={c.dealId} className="py-1 pl-3 text-right tabular-nums" data-testid={`uw-compare-${label.toLowerCase().replace(/\s+/g, "-")}`}>{f(c)}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// Converting a closed deal that has two or more underwritings.
export function ConvertDialog({ row, options = [], close, onCancel, onConvert }) {
  const [pick, setPick] = useState(options.find((o) => o.current)?.dealId ?? options[0]?.dealId ?? null);
  const chosen = options.find((o) => o.dealId === pick) ?? null;
  if (!row) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-3" role="dialog" aria-modal="true" aria-label={`Convert ${row.name} to an asset`} data-testid="convert-dialog">
      <div className="w-full max-w-md space-y-2 rounded-xl border border-gray-300 bg-white p-4 text-xs shadow-xl">
        <h3 className="text-sm font-semibold text-gray-900">Convert {row.name} to an asset</h3>
        <p className="text-gray-600">Closed {usDate(close)}. Choose the underwriting that becomes the asset. It joins that portfolio.</p>
        {options.map((o) => (
          <label key={o.dealId} data-testid="convert-option" className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 ${o.dealId === pick ? "border-blue-600 bg-blue-50" : "border-gray-200"}`}>
            <input type="radio" name="convert-underwriting" checked={o.dealId === pick} onChange={() => setPick(o.dealId)} className="mt-0.5" />
            <span><b className="text-gray-900">{o.fund}</b> <span className="text-gray-600">· {[o.saved ? `saved ${short(o.saved)}` : "", o.equity != null ? `equity ${money(o.equity)}` : "", o.irr != null ? `IRR ${pct(o.irr)}` : ""].filter(Boolean).join(" · ")}</span></span>
          </label>
        ))}
        <p className="text-gray-600">{options.length === 2 ? "The other underwriting stays" : "The other underwritings stay"} on the deal as history, and the conversion is in the change log.</p>
        <div className="flex items-center justify-between gap-2 pt-1">
          <button type="button" onClick={onCancel} className="rounded border border-gray-300 px-3 py-1.5 text-gray-700">Cancel</button>
          <button type="button" disabled={!chosen} onClick={() => chosen && onConvert(chosen.dealId)} className="rounded bg-blue-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40" data-testid="convert-confirm">Convert to an asset of {chosen?.fund ?? "…"}</button>
        </div>
      </div>
    </div>
  );
}
