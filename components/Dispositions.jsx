"use client";

// Phase P: Dispositions group. view: "forsale" | "offers" | "trackrecord".
// Sales live on each asset (inputs.dispositions); onUpdate(dealId, fn) edits
// one asset's inputs (saved and logged like any edit).
import HowThisWorks from "@/components/HowThisWorks";
import { crossedOnSale } from "@/lib/loanRecourse";
import MoneyInput from "@/components/MoneyInput";
import { CONTRACT_DATES } from "@/lib/contractDates";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ACTIVE_SALE_STAGES, BUYER_TYPES, ROUNDS, SALE_REASONS, SALE_STAGES, activeSales, allSales, changeContractPrice, closeSale, makeBov, makeSale,
  closingFigures, netProceeds, offersCompared, reasonLabel, saleDistribution, saleSubject, salesXlsx, selectOffer, stageLabel, trackRecord, trackTotals, trackXlsx, underwrittenReturns,
} from "@/lib/dispositions";
import { CLOSED_DOC_TYPES, DISP_DOC_TYPES, OFFER_DOC_TYPES, SALE_DOC_TYPES, dispTypeLabel, dispositionDocs, uploadDispDoc } from "@/lib/dispositionDocs";
import { dealFileLink, listDealDocs, updateDealDoc } from "@/lib/dealDocs";
import NewOffer from "@/components/NewOffer";
import { offerListings } from "@/lib/newOffer";
import { DISP_REVIEW_TYPES, applyDisposition, canReview, dispositionRows } from "@/lib/dispositionApply";
import { DocViewer, ReviewPanel } from "@/components/Documents";
import { DEFAULT_FUND_TERMS } from "@/lib/fundTerms";
import { downloadBlob } from "@/lib/fundTerms";
import { writeXlsx } from "@/lib/xlsx";
import SaleComps from "@/components/SaleComps";
import { saleCompsXlsx } from "@/lib/assetMetrics";
import { todayLocalISO } from "@/lib/today";
import CardSwitch from "@/components/CardSwitch";

import { usDate as usDateOf } from "@/lib/format";
const money = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : `$${Math.round(Number(v)).toLocaleString("en-US")}`);
const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}%`);
const usDate = (iso) => usDateOf(iso, { blankAs: "" }); // lib/format.js (1.1.34)
const inp = "rounded border border-gray-200 px-1.5 py-0.5 text-xs disabled:bg-transparent disabled:border-transparent";
const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium";
const num = (v) => (v === "" || v == null ? null : Number(v));
const STAGE_CLS = { preparing: "bg-gray-100 text-gray-700", marketing: "bg-gray-100 text-gray-700", offers: "bg-gray-100 text-gray-700", contract: "bg-amber-50 text-amber-800", closed: "bg-emerald-50 text-emerald-800", withdrawn: "bg-red-50 text-red-700" };

function Field({ label, children }) {
  return <label className="flex flex-col gap-0.5"><span className="text-xs text-gray-500">{label}</span>{children}</label>;
}

const STATUS = { uploaded: ["Uploaded", "border-gray-200 bg-gray-50 text-gray-700"], abstracted: ["Abstracted – review", "border-amber-200 bg-amber-50 text-amber-800"], applied: ["Applied", "border-emerald-200 bg-emerald-50 text-emerald-800"] };
const showV = (kind, v) => (v == null || v === "" ? "—" : kind === "money" ? money(v) : kind === "pct" ? `${Number(v).toFixed(2)}%` : kind === "bool" ? (v ? "Yes" : "None") : kind === "date" ? usDate(v) : kind === "text" && v === "contract" ? "Under contract" : String(v));

// Version 1.1 (user, 11/25): one disposition document read by Claude and
// applied field by field to its sale, offer or closing.
function DispDocCard({ d, docCtx }) {
  const [panel, setPanel] = useState(null);
  const [ticks, setTicks] = useState(null);
  const [msg, setMsg] = useState(null);
  const doc = { ...d.doc, doc_type: d.type }; // a document filed as "other" reads as its real type
  const inputs = docCtx.inputsOf(d.dealId);
  const { rows, target, error } = inputs && doc.abstract ? dispositionRows(inputs, d, doc.abstract) : { rows: [] };
  const checked = ticks ?? Object.fromEntries(rows.map((x) => [x.key, x.checked]));
  const keys = rows.filter((x) => checked[x.key] && !x.info).map((x) => x.key);
  const open = async (path, page) => { try { const url = await dealFileLink(path); window.open(page ? `${url}#page=${page}` : url, "_blank", "noopener"); } catch (e) { setMsg(e.message); } };
  async function apply() {
    docCtx.onUpdate(d.dealId, (inp) => applyDisposition(inp, d, doc.abstract, keys, { docId: d.id, by: docCtx.email ?? "", todayISO: docCtx.todayISO }).inputs);
    try { await updateDealDoc(d.id, { status: "applied", applied_at: new Date().toISOString(), applied_by_email: docCtx.email ?? null }); } catch { /* the inputs are saved either way */ }
    setMsg(`Applied ${keys.length} field${keys.length === 1 ? "" : "s"} to ${target}.`);
    setPanel(null); setTicks(null);
    await docCtx.reload();
  }
  const st = STATUS[d.doc.status] ?? STATUS.uploaded;
  return (
    <div className="mt-1 rounded-lg border border-gray-200 bg-white p-2 text-xs" data-testid="disp-doc-card">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${st[1]}`}>{st[0]}</span>
        <span className="text-xs text-gray-500">Applies to: {DISP_REVIEW_TYPES[d.type]}</span>
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {doc.abstract && <button type="button" onClick={() => setPanel(panel === "view" ? null : "view")} className="rounded border border-gray-300 bg-white px-2 py-0.5 text-xs font-medium text-gray-900">{panel === "view" ? "Hide abstract" : "View abstract"}</button>}
        {docCtx.canEdit && doc.abstract && <button type="button" onClick={() => setPanel(panel === "apply" ? null : "apply")} className="rounded border border-gray-300 bg-white px-2 py-0.5 text-xs font-medium text-gray-900" data-testid="disp-apply-open">{panel === "apply" ? "Close" : "Apply"}</button>}
        {docCtx.canEdit && <button type="button" onClick={() => setPanel(panel === "review" ? null : "review")} className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">{doc.abstract ? "Re-review with Claude" : "Review with Claude"}</button>}
      </div>
      {msg && <p className="mt-1 text-xs text-emerald-700" role="status">{msg}</p>}
      {panel === "view" && doc.abstract && <DocViewer doc={doc} onOpen={open} />}
      {panel === "review" && <ReviewPanel doc={doc} assetName={d.asset} userId={docCtx.userId} email={docCtx.email} onError={setMsg} onSaved={async () => { setPanel("apply"); await docCtx.reload(); }} />}
      {panel === "apply" && doc.abstract && (
        <div className="mt-2 space-y-2" data-testid="disp-apply">
          {error ? <p className="text-red-700">{error}</p> : <p className="font-semibold">Apply to {target}</p>}
          {rows.length > 0 && (
            <table className="w-full">
              <thead className="text-xs text-gray-500"><tr><th className="w-6" /><th className="text-left">Field</th><th className="text-left">Now</th><th className="text-left">Document says</th><th className="text-left">Quote</th></tr></thead>
              <tbody>{rows.map((x) => (
                <tr key={x.key} className={`border-t border-gray-100 align-top ${x.differs ? "bg-amber-50/60" : ""}`} data-testid="disp-apply-row">
                  <td>{!x.info && <input type="checkbox" aria-label={`Apply ${x.label}`} checked={!!checked[x.key]} onChange={(e) => setTicks({ ...checked, [x.key]: e.target.checked })} />}</td>
                  <td className="pr-2">{x.label}</td>
                  <td className="pr-2 text-gray-600">{showV(x.kind, x.appValue)}</td>
                  <td className="pr-2 font-semibold">{showV(x.kind, x.docValue)}{!x.differs && !x.info ? <span className="ml-1 font-normal text-emerald-700">✓ matches</span> : null}</td>
                  <td className="text-xs italic text-gray-500">{x.quote ? `"${x.quote}"` : ""}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {!error && <button type="button" disabled={!keys.length} onClick={apply} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-40" data-testid="disp-apply-go">Apply {keys.length} field{keys.length === 1 ? "" : "s"}</button>}
        </div>
      )}
    </div>
  );
}

// Upload area for a sale, offer or closed sale (signed in, editors only).
function DocBox({ docs = [], types, docCtx, label = "Documents", compact = false }) {
  const ref = useRef(null);
  const [type, setType] = useState(types[0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [shown, setShown] = useState(null);
  const open = async (d) => { const f = d.doc.files?.[0]; if (f) window.open(await dealFileLink(f.path), "_blank", "noopener"); };
  if (!docCtx) return compact ? null : <p className="text-xs text-gray-500">{label}: sign in to the firm to upload (BOVs, listing agreement, OM, PSA, closing statement…).</p>;
  return (
    <div className={compact ? "" : "rounded border border-gray-200 bg-white p-2"} data-testid="disp-docs">
      {!compact && <p className="mb-1 font-semibold">{label}</p>}
      {docs.length > 0 && <ul className="mb-1 space-y-0.5">{docs.map((d) => <li key={d.id}><button type="button" onClick={() => open(d)} className="text-left text-blue-700 hover:underline">{d.typeLabel}: {d.name}</button>{d.by ? <span className="text-gray-500"> · {d.by}</span> : null}
        {canReview(d.type) && docCtx.inputsOf && <button type="button" onClick={() => setShown(shown === d.id ? null : d.id)} className="ml-1.5 text-xs text-blue-700 hover:underline" data-testid="disp-doc-claude">{shown === d.id ? "Close" : d.doc.abstract ? "Review / apply" : "Review with Claude"}</button>}
        {shown === d.id && <DispDocCard d={d} docCtx={docCtx} />}</li>)}</ul>}
      {docCtx.canEdit && (
        <div className="flex flex-wrap items-center gap-1.5">
          {types.length > 1 && <select aria-label="Document type" value={type} onChange={(e) => setType(e.target.value)} className={inp}>{types.map((k) => <option key={k} value={k}>{dispTypeLabel(k)}</option>)}</select>}
          <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40">{busy ? "Uploading…" : `Upload ${types.length === 1 ? dispTypeLabel(types[0]) : "PDF"}`}</button>
          <input ref={ref} type="file" accept="application/pdf" className="hidden" data-testid="disp-file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setBusy(true); setMsg(null); try { await docCtx.upload({ ...docCtx.at, type: types.length === 1 ? types[0] : type, file: f }); setMsg(`Uploaded ${f.name}.`); } catch (err) { setMsg(err.message); } finally { setBusy(false); } }} />
          {msg && <span className="text-xs text-gray-500">{msg}</span>}
        </div>
      )}
    </div>
  );
}

// ── One sale, expanded ──
function SaleCard({ x, sales, canEdit, onUpdateSale, onClose, todayISO, docs = [], docCtx = null, split = null, crossed = null, onMemo = null, onOffers = null, workflowFor = null }) {
  const s = x.sale;
  const sub = saleSubject(x.inputs, s);
  const offers = offersCompared(x.inputs, s, { allSales: sales, todayISO });
  const set = (patch, label) => onUpdateSale((cur) => ({ ...cur, ...patch }), label);
  const setIn = (key, patch) => onUpdateSale((cur) => ({ ...cur, [key]: { ...cur[key], ...patch } }));
  const [closing, setClosing] = useState(null);
  const sel = offers.find((o) => o.selected);
  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50/50 p-3 text-xs" data-testid="sale-card">
      {/* 1.2.5 (user, 11/30): the asset's loan is crossed with another loan of the portfolio. */}
      {/* 1.2.6: the sale's IC memos */}
      {onMemo && <p><button type="button" onClick={() => onMemo(x.dealId, x.sale.id)} data-testid="sale-memo" className="rounded-lg border border-blue-600 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">IC memo{(x.sale.icMemos ?? []).length ? ` (${x.sale.icMemos.length})` : ""}</button></p>}
      {workflowFor ? workflowFor({ kind: "sale", id: x.sale.id, name: x.asset, fund: x.fund ?? "" }) : null}
      {crossed && <p className="rounded bg-warn-soft px-2 py-1.5 text-warn" data-testid="sale-crossed"><span className="mr-1 rounded bg-amber-200 px-1.5 py-0.5 font-semibold text-amber-900">Crossed loan</span>{crossed.text}</p>}
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Stage">
          <select aria-label="Stage" value={s.stage} disabled={!canEdit} onChange={(e) => set({ stage: e.target.value })} className={inp}>{SALE_STAGES.map(([k, l]) => <option key={k} value={k} disabled={k === "closed"}>{l}</option>)}</select>
        </Field>
        {s.stage === "withdrawn" && <Field label="Withdrawn because"><input aria-label="Withdrawn reason" value={s.withdrawnReason ?? ""} disabled={!canEdit} onChange={(e) => set({ withdrawnReason: e.target.value })} className={`${inp} w-48`} /></Field>}
        <Field label="Reason"><select aria-label="Reason" value={s.reason} disabled={!canEdit} onChange={(e) => set({ reason: e.target.value })} className={inp}>{SALE_REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Target price"><MoneyInput aria-label="Target price" type="number" value={s.targetPrice ?? ""} disabled={!canEdit} onChange={(e) => set({ targetPrice: num(e.target.value) })} className={`${inp} w-28`} /></Field>
        <Field label="Target cap (%)"><input aria-label="Target cap" type="number" step="0.05" value={s.targetCapPct ?? ""} disabled={!canEdit} onChange={(e) => set({ targetCapPct: num(e.target.value) })} className={`${inp} w-20`} /></Field>
        <Field label="Target close"><input aria-label="Target close" type="date" value={s.targetClose ?? ""} disabled={!canEdit} onChange={(e) => set({ targetClose: e.target.value })} className={inp} /></Field>
        <span className="pb-1 text-gray-500">{sub.sf ? `${Math.round(sub.sf).toLocaleString("en-US")} SF${s.targetPrice ? ` · $${(s.targetPrice / sub.sf).toFixed(0)}/SF` : ""}` : ""}</span>
      </div>

      {/* Broker */}
      <div>
        <p className="mb-1 font-semibold">Broker opinions of value</p>
        <table className="w-full tabular-nums">
          <thead className="text-gray-500"><tr><th className="text-left font-medium">Broker</th><th className="text-right font-medium">Price</th><th className="text-right font-medium">Cap (%)</th><th className="text-right font-medium">Fee (%)</th><th className="text-left font-medium pl-2">Notes</th><th /></tr></thead>
          <tbody>
            {(s.bovs ?? []).map((b) => (
              <tr key={b.id} className={s.brokerChosen && s.brokerChosen === b.broker ? "bg-emerald-50" : ""}>
                {["broker", "price", "capPct", "feePct", "notes"].map((k) => (
                  <td key={k} className={k === "broker" || k === "notes" ? "pl-0" : "text-right"}>
                    <input aria-label={`BOV ${k}`} type={["price", "capPct", "feePct"].includes(k) ? "number" : "text"} value={b[k] ?? ""} disabled={!canEdit} onChange={(e) => onUpdateSale((cur) => ({ ...cur, bovs: cur.bovs.map((z) => (z.id === b.id ? { ...z, [k]: ["price", "capPct", "feePct"].includes(k) ? num(e.target.value) : e.target.value } : z)) }))} className={`${inp} ${k === "notes" ? "w-48" : k === "broker" ? "w-36" : "w-24 text-right"}`} />
                  </td>
                ))}
                <td>{canEdit && <button type="button" onClick={() => set({ brokerChosen: b.broker })} className="text-xs text-blue-700 hover:underline">{s.brokerChosen === b.broker ? "Chosen" : "Choose"}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {canEdit && <button type="button" onClick={() => onUpdateSale((cur) => ({ ...cur, bovs: [...(cur.bovs ?? []), makeBov()] }))} className="mt-1 text-xs text-blue-700 hover:underline">Add BOV</button>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Field label="Listed for sale"><input aria-label="Listed for sale" type="date" value={s.listing?.listDate ?? ""} disabled={!canEdit} onChange={(e) => setIn("listing", { listDate: e.target.value })} className={inp} /></Field>
          <Field label="Listing fee (%)"><input aria-label="Listing fee" type="number" step="0.05" value={s.listing?.feePct ?? ""} disabled={!canEdit} onChange={(e) => setIn("listing", { feePct: num(e.target.value) })} className={`${inp} w-20`} /></Field>
          <Field label="Listing term (months)"><input aria-label="Listing term" type="number" value={s.listing?.termMonths ?? ""} disabled={!canEdit} onChange={(e) => setIn("listing", { termMonths: num(e.target.value) })} className={`${inp} w-20`} /></Field>
          <Field label="Exclusions"><input aria-label="Listing exclusions" value={s.listing?.exclusions ?? ""} disabled={!canEdit} onChange={(e) => setIn("listing", { exclusions: e.target.value })} className={`${inp} w-48`} /></Field>
          <Field label="CAs signed"><input aria-label="CAs signed" type="number" value={s.marketing?.casSigned ?? 0} disabled={!canEdit} onChange={(e) => setIn("marketing", { casSigned: num(e.target.value) ?? 0 })} className={`${inp} w-16`} /></Field>
          <Field label="Tours"><input aria-label="Tours" type="number" value={s.marketing?.tours ?? 0} disabled={!canEdit} onChange={(e) => setIn("marketing", { tours: num(e.target.value) ?? 0 })} className={`${inp} w-16`} /></Field>
          <Field label="Call for offers"><input aria-label="Call for offers" type="date" value={s.marketing?.callForOffers ?? ""} disabled={!canEdit} onChange={(e) => setIn("marketing", { callForOffers: e.target.value })} className={inp} /></Field>
        </div>
      </div>

      {/* 1.1.16: this sale's comps (the disposition set) */}
      <SaleComps inputs={x.inputs} sale={s} canEdit={canEdit} onUpdateSale={onUpdateSale} todayISO={todayISO} />

      {/* Offers on this sale */}
      <div>
        <p className="mb-1 font-semibold" data-testid="sale-offers-line">Offers ({offers.length}){offers.some((o) => o.price) ? ` · best net ${money(Math.max(...offers.filter((o) => o.price).map((o) => o.net)))}` : ""}</p>
        {offers.length > 0 && (
          <table className="w-full tabular-nums" data-testid="sale-offers">
            <thead className="text-gray-500"><tr><th className="text-left font-medium">Buyer</th><th className="text-left font-medium">Round</th><th className="text-right font-medium">Price</th><th className="text-right font-medium">$/SF</th><th className="text-right font-medium">Cap</th><th className="text-right font-medium">Costs</th><th className="text-right font-medium">Loan payoff</th><th className="text-right font-medium">Net proceeds</th><th /></tr></thead>
            <tbody>{offers.map((o) => (
              <tr key={o.id} className={`border-t border-gray-100 ${o.selected ? "bg-emerald-50 font-medium" : ""}`}>
                <td>{o.buyer || "—"}{o.earlier.length > 0 && <span className="ml-1 rounded bg-gray-100 px-1 text-xs text-gray-700" title={o.earlier.map((e) => `${e.asset}: ${money(e.price)} (${usDate(e.date)})`).join("; ")}>{o.earlier.length} earlier</span>}</td>
                <td>{ROUNDS.find(([k]) => k === o.round)?.[1]}</td>
                <td className="text-right">{money(o.price)}</td><td className="text-right">{o.psf ? `$${o.psf.toFixed(0)}` : "—"}</td><td className="text-right">{pct(o.capPct, 2)}</td>
                <td className="text-right">{money(o.costs)}</td><td className="text-right">{money(o.payoff)}</td><td className="text-right font-semibold">{money(o.net)}</td>
                <td className="text-right">{canEdit && <button type="button" onClick={() => onUpdateSale((cur) => selectOffer(cur, o.id))} className="text-xs text-blue-700 hover:underline">{o.selected ? "Selected ✓" : "Select"}</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        {/* 1.2.23 (user, 12/1): offers start on the Offers tab; a listing shows its count and a way there. */}
        {onOffers && <button type="button" onClick={() => onOffers(s.id)} className="mt-1 text-sm font-semibold text-blue-700 hover:underline" data-testid="sale-open-offers">{offers.length ? "Open offers ›" : ACTIVE_SALE_STAGES.includes(s.stage) ? "Add the first offer on Offers ›" : "Open offers ›"}</button>}
      </div>

      {/* Contract */}
      <div className="flex flex-wrap items-end gap-2">
        <p className="w-full font-semibold">Under contract</p>
        {CONTRACT_DATES.map(([k, l]) => (
          <Field key={k} label={l}><input aria-label={l} type="date" value={s.contract?.[k] ?? ""} disabled={!canEdit} onChange={(e) => setIn("contract", { [k]: e.target.value })} className={inp} /></Field>
        ))}
        {/* 1.2.2: the closing calendar's two added dates of a sale under contract. */}
        {[["estoppelsDue", "Estoppels due"], ["icApproval", "IC approval of the sale"]].map(([k, l]) => (
          <Field key={k} label={l}><input aria-label={l} type="date" value={s.contract?.[k] ?? ""} disabled={!canEdit} onChange={(e) => setIn("contract", { [k]: e.target.value })} className={inp} /></Field>
        ))}
        <Field label="Deposit"><MoneyInput aria-label="Deposit" type="number" value={s.contract?.deposit ?? ""} disabled={!canEdit} onChange={(e) => setIn("contract", { deposit: num(e.target.value) })} className={`${inp} w-24`} /></Field>
        <Field label="Contract price">
          <MoneyInput aria-label="Contract price" type="number" defaultValue={s.contract?.price ?? sel?.price ?? ""} disabled={!canEdit} onBlur={(e) => { const v = num(e.target.value); if (v != null && v !== (s.contract?.price ?? sel?.price)) onUpdateSale((cur) => changeContractPrice(cur, v, { reason: window.prompt("Reason for the price change (credit, re-trade…)?") || "" })); }} className={`${inp} w-28`} />
        </Field>
        {(s.contract?.priceLog ?? []).length > 0 && <span className="pb-1 text-gray-500">Price changes: {s.contract.priceLog.map((p) => `${money(p.from)} → ${money(p.to)}${p.reason ? ` (${p.reason})` : ""}`).join("; ")}</span>}
      </div>

      {/* Closing */}
      {s.closing ? (
        <div className="space-y-1">
          <p className="rounded bg-emerald-50 px-2 py-1.5 text-emerald-900" data-testid="sale-closed">Closed {usDate(s.closing.date)}: price {money(s.closing.price)}, costs {money(s.closing.costs)}, loan payoff {money(s.closing.loanPayoff)}, net proceeds {money(s.closing.net)}.{s.scope !== "partial" ? " The asset's model now uses this sale (Portfolio Return, valuations, header figures)." : ""}</p>
          {split && <p className="rounded bg-white px-2 py-1.5 text-gray-700" data-testid="sale-split">Through {x.fund}&apos;s waterfall: LPs {money(split.lp)}, GP {money(split.gp)} ({split.gpPct.toFixed(1)}% to the GP){split.held > 1 ? `, ${money(split.held)} held back` : ""}.</p>}
        </div>
      ) : canEdit && ACTIVE_SALE_STAGES.includes(s.stage) && (
        closing ? (
          <div className="flex flex-wrap items-end gap-2 rounded border border-emerald-200 bg-white p-2">
            <Field label="Closing date"><input aria-label="Closed on" type="date" value={closing.date} onChange={(e) => setClosing({ ...closing, date: e.target.value })} className={inp} /></Field>
            <Field label="Sale price"><MoneyInput aria-label="Sale price" type="number" value={closing.price} onChange={(e) => setClosing({ ...closing, price: e.target.value })} className={`${inp} w-28`} /></Field>
            <Field label="Selling costs (blank = model)"><MoneyInput aria-label="Selling costs" type="number" value={closing.costs} onChange={(e) => setClosing({ ...closing, costs: e.target.value })} className={`${inp} w-28`} /></Field>
            <Field label="Loan payoff (blank = model)"><MoneyInput aria-label="Loan payoff" type="number" value={closing.payoff} onChange={(e) => setClosing({ ...closing, payoff: e.target.value })} className={`${inp} w-28`} /></Field>
            {closing.date && closing.price && <span className="pb-1 text-gray-600">Net ≈ {money(closingFigures(x.inputs, s, { date: closing.date, price: Number(closing.price), costs: num(closing.costs), loanPayoff: num(closing.payoff) }).net)}</span>}
            <button type="button" disabled={!closing.date || !closing.price} onClick={() => { onClose({ date: closing.date, price: Number(closing.price), costs: num(closing.costs), loanPayoff: num(closing.payoff) }); setClosing(null); }} className={`${btn} border-blue-700 bg-blue-700 text-white disabled:opacity-40`}>Record closing</button>
            <button type="button" onClick={() => setClosing(null)} className="text-gray-500 hover:underline">Cancel</button>
          </div>
        ) : <button type="button" onClick={() => setClosing({ date: s.contract?.closingDate || todayISO, price: s.contract?.price ?? sel?.price ?? "", costs: "", payoff: "" })} className={`${btn} border-gray-300 bg-white text-gray-900`}>Record closing statement…</button>
      )}
      <DocBox docs={docs.filter((d) => !d.offerId)} types={s.closing ? [...SALE_DOC_TYPES, ...CLOSED_DOC_TYPES.filter((k) => !SALE_DOC_TYPES.includes(k))] : SALE_DOC_TYPES} docCtx={docCtx && { ...docCtx, at: { dealId: x.dealId, saleId: s.id } }} label="Sale documents (BOVs, listing agreement, OM, PSA, estoppels, closing statement)" />
    </div>
  );
}

// ── Start a sale ──
function NewSale({ deals, onStart }) {
  const [dealId, setDealId] = useState("");
  const [scope, setScope] = useState("whole");
  const [unitIds, setUnitIds] = useState([]);
  const [reason, setReason] = useState("plan_complete");
  const d = deals.find((x) => x.id === dealId);
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-blue-200 bg-blue-50/40 p-3 text-xs" data-testid="new-sale">
      <Field label="Asset"><select aria-label="Sale asset" value={dealId} onChange={(e) => { setDealId(e.target.value); setUnitIds([]); }} className={inp}><option value="">Choose…</option>{deals.map((x) => <option key={x.id} value={x.id}>{x.inputs.propertyName || x.id}</option>)}</select></Field>
      <Field label="What's sold"><select aria-label="What's sold" value={scope} onChange={(e) => setScope(e.target.value)} className={inp}><option value="whole">Whole asset</option><option value="partial" disabled={!(d?.inputs.units ?? []).length}>Selected units</option></select></Field>
      {scope === "partial" && d && (
        <div className="flex max-w-xl flex-wrap gap-1.5">{(d.inputs.units ?? []).map((u) => (
          <label key={u.id} className="flex items-center gap-1 rounded border border-gray-200 bg-white px-1.5 py-0.5"><input type="checkbox" checked={unitIds.includes(u.id)} onChange={(e) => setUnitIds(e.target.checked ? [...unitIds, u.id] : unitIds.filter((z) => z !== u.id))} />{u.name || u.id} · {Number(u.squareFeet || 0).toLocaleString("en-US")} SF</label>
        ))}</div>
      )}
      <Field label="Reason"><select aria-label="Sale reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inp}>{SALE_REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <button type="button" disabled={!dealId || (scope === "partial" && !unitIds.length)} onClick={() => { onStart(dealId, makeSale({ scope, unitIds, reason })); setDealId(""); setUnitIds([]); setScope("whole"); }} className={`${btn} border-blue-600 bg-blue-600 text-white disabled:opacity-40`}>Start sale</button>
    </div>
  );
}

export default function Dispositions({ view = "forsale", deals = [], valuations = {}, canEdit = false, onUpdate, todayISO = todayLocalISO(), scopeName = "", workspaceId = null, email = null, userId = null, funds = {}, fundDeals = [], initialOpen = null , onMemo = null, gate = null, onOffers = null, offerStart = null, workflowFor = null }) {
  const [newOffer, setNewOffer] = useState(offerStart ? { saleId: offerStart } : null); // 1.2.23: the New offer panel on the Offers tab
  const [offerDone, setOfferDone] = useState("");
  const [open, setOpen] = useState(initialOpen);
  const [showDone, setShowDone] = useState(false);
  const [cardView, setCardView] = useState(true); // 1.2.1: on a phone, a card per offer (or the full table)
  const [allDocs, setAllDocs] = useState([]);
  const [docFilter, setDocFilter] = useState({ asset: "", type: "" });
  const reload = () => (workspaceId ? listDealDocs(workspaceId).then(setAllDocs).catch(() => {}) : Promise.resolve());
  useEffect(() => { reload(); }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps
  // 1.3.3.5: only the documents of the assets being worked on. The store holds the whole firm's, so with one portfolio
  // chosen a sale document of another portfolio's asset was listed under its record id as a "removed sale".
  const dDocs = useMemo(() => { const mine = new Set(deals.map((d) => d.id)); return dispositionDocs(allDocs, deals).filter((d) => mine.has(d.dealId)); }, [allDocs, deals]);
  const [docOpen, setDocOpen] = useState(null);
  const docCtx = workspaceId ? { canEdit, email, userId, todayISO, reload, onUpdate, inputsOf: (id) => deals.find((x) => x.id === id)?.inputs ?? null, upload: async (a) => { await uploadDispDoc(workspaceId, a, email); await reload(); } } : null;
  // 1.2.23: a letter read on New offer is filed under the sale before its offer exists; the offer carries the document's id (docId).
  const docsFor = (saleId, offerId = undefined, docId = null) => dDocs.filter((d) => d.saleId === saleId && (offerId === undefined || d.offerId === offerId || (docId && d.id === docId)));
  const splitFor = (x) => {
    if (!x.sale.closing || !x.fund || !funds[x.fund]) return null;
    try { return saleDistribution(fundDeals.filter((d) => d.inputs?.fundName === x.fund), { ...DEFAULT_FUND_TERMS, ...funds[x.fund], name: x.fund }, x.dealId, x.sale.closing); } catch { return null; }
  };
  const pdf = async (kind, rows) => {
    const { salesPdf, trackPdf } = await import("@/lib/dispositionsPdf");
    const blob = kind === "track" ? await trackPdf(rows, { todayISO, scopeName }) : await salesPdf(rows, { todayISO, scopeName });
    downloadBlob(blob, `${kind === "track" ? "track-record" : "assets-for-sale"}-${todayISO}.pdf`);
  };
  const sales = useMemo(() => allSales(deals), [deals]);
  const owned = deals.filter((d) => d.inputs.fundName && d.inputs.acquisitionDate && d.inputs.acquisitionDate <= todayISO && !(d.inputs.realizedSaleDate && d.inputs.realizedSaleDate <= todayISO));
  const updateSale = (dealId, saleId) => (fn) => onUpdate(dealId, (inp) => ({ ...inp, dispositions: (inp.dispositions ?? []).map((s) => (s.id === saleId ? fn(s) : s)) }));
  const exportX = async (rows, name, kind) => downloadBlob(await writeXlsx(kind === "track" ? trackXlsx(rows) : [...salesXlsx(rows, { todayISO }), [], ...saleCompsXlsx(rows, { todayISO })], { sheetName: name }), `${name.toLowerCase().replace(/\s+/g, "-")}-${todayISO}.xlsx`);

  if (view === "dispdocs") {
    const saleName = new Map(sales.map((x) => [x.sale.id, `${x.asset}${x.sale.scope === "partial" ? " (part)" : ""} · ${stageLabel(x.sale.stage)}`]));
    const rowsD = dDocs.filter((d) => (!docFilter.asset || d.dealId === docFilter.asset) && (!docFilter.type || d.type === docFilter.type));
    const assets = [...new Map(dDocs.map((d) => [d.dealId, d.asset])).entries()];
    return (
      <div className="space-y-3 text-gray-900" data-testid="disp-documents">
        <div><h2 className="text-[22px] leading-7 font-semibold">Disposition Documents</h2><p className="text-xs text-gray-500">Every document on a sale, offer or closed sale. The same store as Library → Documents (each file kept once); upload them on the sale, its offers or its Track Record row.</p><HowThisWorks tab="dispdocs" /></div>
        {!workspaceId ? <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">Sign in to the firm to see and upload documents.</p> : (
          <>
            <div className="flex flex-wrap gap-2 text-xs">
              <Field label="Asset"><select data-view aria-label="Filter asset" value={docFilter.asset} onChange={(e) => setDocFilter({ ...docFilter, asset: e.target.value })} className={inp}><option value="">All</option>{assets.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Field>
              <Field label="Type"><select data-view aria-label="Filter type" value={docFilter.type} onChange={(e) => setDocFilter({ ...docFilter, type: e.target.value })} className={inp}><option value="">All</option>{DISP_DOC_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            </div>
            {rowsD.length === 0 ? <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">No disposition documents yet.</p> : (
              <div className="overflow-x-auto rounded-xl border border-gray-200"><table className="card-list w-full text-xs" data-testid="disp-docs-table"><thead className="bg-gray-50 text-gray-500"><tr>{["Asset", "Sale", "Offer", "Type", "File", "Uploaded by", "Status", ""].map((h, i) => <th key={i} className="px-2 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
                <tbody>{rowsD.map((d) => {
                  const offer = d.offerId ? sales.flatMap((x) => x.sale.offers ?? []).find((o) => o.id === d.offerId) : null;
                  return <Fragment key={d.id}><tr className="border-t border-gray-100" data-testid="disp-doc-row"><td data-card="title" className="px-2 py-1">{d.asset}</td><td data-card="Sale" data-card-wide="" className="px-2 py-1 text-gray-600">{saleName.get(d.saleId) ?? "removed sale"}</td><td data-card={offer ? "Offer" : undefined} className="px-2 py-1 text-gray-600">{offer ? offer.buyer || "offer" : ""}</td><td data-card="Type" data-card-wide="" className="px-2 py-1">{d.typeLabel}</td><td data-card="File" data-card-wide="" className="px-2 py-1 break-words"><button type="button" onClick={async () => { const f = d.doc.files?.[0]; if (f) window.open(await dealFileLink(f.path), "_blank", "noopener"); }} className="text-left text-blue-700 hover:underline">{d.name}</button></td><td data-card={d.by ? "Uploaded by" : undefined} data-card-wide="" className="px-2 py-1 text-gray-500">{d.by ?? ""}</td><td data-card="chip" className="px-2 py-1"><span className={`rounded border px-1.5 py-0.5 text-xs ${(STATUS[d.doc.status] ?? STATUS.uploaded)[1]}`}>{(STATUS[d.doc.status] ?? STATUS.uploaded)[0]}</span></td><td data-card={canReview(d.type) ? "actions" : undefined} className="px-2 py-1">{canReview(d.type) && <button type="button" onClick={() => setDocOpen(docOpen === d.id ? null : d.id)} className="text-blue-700 hover:underline" data-testid="disp-doc-review">{docOpen === d.id ? "Close" : d.doc.abstract ? "Review / apply" : "Review with Claude"}</button>}</td></tr>
                  {docOpen === d.id && <tr data-card-row="plain"><td colSpan={8} className="bg-gray-50 px-2 pb-2"><DispDocCard d={d} docCtx={docCtx} /></td></tr>}</Fragment>;
                })}</tbody></table></div>
            )}
          </>
        )}
      </div>
    );
  }

  if (view === "trackrecord") {
    const rows = trackRecord(deals, valuations);
    return (
      <div className="space-y-3 text-gray-900" data-testid="track-record">
        <div className="flex flex-wrap items-end justify-between gap-2"><div className="min-w-0"><h2 className="text-[22px] leading-7 font-semibold">Track Record</h2><p className="text-xs text-gray-500">{scopeName ? `${scopeName}: ` : ""}every closed sale: realized results against the acquisition underwriting and the last valuation mark.</p><HowThisWorks tab="trackrecord" /></div>
          <div className="flex gap-2"><button type="button" disabled={!rows.length} onClick={() => pdf("track", rows)} className={`${btn} border-gray-300 bg-white disabled:opacity-40`}>Export PDF</button><button type="button" disabled={!rows.length} onClick={() => exportX(rows, "Track record", "track")} className={`${btn} border-gray-300 bg-white disabled:opacity-40`}>Export Excel</button></div></div>
        {rows.length === 0 ? <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">No closed sales yet. Record a closing statement on Assets for Sale.</p> : (
          <>
            <div className="flex items-center justify-between gap-2 sm:hidden" data-testid="sold-card-bar"><span className="text-xs text-gray-600">{rows.length} sale{rows.length === 1 ? "" : "s"}{cardView ? " · every column in Table" : ""}</span><CardSwitch cards={cardView} onChange={setCardView} /></div>
            <div className="overflow-x-auto rounded-xl border border-gray-200"><table className={`w-full text-xs tabular-nums ${cardView ? "card-list" : ""}`} data-testid="sold-table">
              <thead className="bg-gray-50 text-gray-500"><tr>{["Asset", "Bought", "Purchase", "Sold", "Sale price", "Net proceeds", "Hold", "IRR", "UW IRR", "Multiple", "UW multiple", "Profit", "vs. last valuation", ...(docCtx ? ["Documents"] : [])].map((h) => <th key={h} className="px-2 py-1.5 text-left font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.saleId} data-testid="sold-row" className="border-t border-gray-100">
                  <td data-card="title" className="px-2 py-1">{r.asset}{r.partial && <span className="ml-1 rounded bg-amber-50 px-1 text-xs text-amber-800">part · {Math.round(r.sf).toLocaleString("en-US")} SF</span>}<div className="text-xs text-gray-500">{r.fund}</div></td>
                  <td data-card="Bought" className="px-2 py-1">{usDate(r.purchaseDate)}</td><td data-card="Purchase" className="px-2 py-1">{money(r.purchasePrice)}</td><td data-card="Sold" className="px-2 py-1">{usDate(r.saleDate)}</td><td data-card="Sale price" className="px-2 py-1">{money(r.salePrice)}</td><td data-card="Net proceeds" className="px-2 py-1">{money(r.netProceeds)}</td>
                  <td data-card="Hold" className="px-2 py-1">{r.holdYears != null ? `${r.holdYears.toFixed(1)} yr` : "—"}</td><td data-card="IRR" className="px-2 py-1 font-semibold" data-testid="sold-irr">{r.underOneYear ? "n/m" : pct(r.irr)}</td><td className="px-2 py-1 text-gray-500">{pct(r.uw?.irr)}</td>
                  <td data-card="Multiple" className="px-2 py-1">{r.multiple != null && Number.isFinite(r.multiple) ? `${r.multiple.toFixed(2)}x` : "—"}</td><td className="px-2 py-1 text-gray-500">{r.uw?.multiple != null && Number.isFinite(r.uw.multiple) ? `${r.uw.multiple.toFixed(2)}x` : "—"}</td>
                  <td data-card="Profit" className="px-2 py-1">{money(r.profit)}</td><td data-card="vs. last valuation" data-card-wide="" className="px-2 py-1">{r.vsMarkPct != null ? `${r.vsMarkPct >= 0 ? "+" : ""}${r.vsMarkPct.toFixed(1)}%` : "no valuation"}</td>
                  <td data-card="Documents" data-card-wide="" className="px-2 py-1"><DocBox compact docs={docsFor(r.saleId).filter((d) => CLOSED_DOC_TYPES.includes(d.type))} types={CLOSED_DOC_TYPES} docCtx={docCtx && { ...docCtx, at: { dealId: r.dealId, saleId: r.saleId } }} /></td>
                </tr>
              ))}</tbody>
            </table></div>
            <div className="overflow-x-auto"><table className="text-xs tabular-nums" data-testid="track-totals"><thead className="text-gray-500"><tr>{["", "Sales", "Purchase", "Sale", "Net proceeds", "Profit"].map((h) => <th key={h} className="px-2 py-1 text-left font-medium">{h}</th>)}</tr></thead>
              <tbody>{trackTotals(rows).map((t) => <tr key={t.key} className={t.key === "Firm" ? "font-semibold" : ""}><td className="px-2 py-1">{t.key}</td><td className="px-2 py-1">{t.sales}</td><td className="px-2 py-1">{money(t.purchase)}</td><td className="px-2 py-1">{money(t.sale)}</td><td className="px-2 py-1">{money(t.net)}</td><td className="px-2 py-1">{money(t.profit)}</td></tr>)}</tbody></table></div>
            <p className="text-xs text-gray-500">IRR, multiple and profit for a whole sale run through the asset&apos;s model with the realized sale; for a partial sale they cover the part sold (its share of equity in, its net proceeds out). UW = the frozen acquisition underwriting if the asset had one when the sale closed; else the asset&apos;s underwriting as it stood when the sale closed (a baseline frozen after the sale does not replace it). A sale closed before 1.3.3.5.1 with no frozen underwriting shows none. An IRR over less than a year shows n/m.</p>
          </>
        )}
      </div>
    );
  }

  if (view === "offers") {
    const rows = sales.filter((x) => showDone || ACTIVE_SALE_STAGES.includes(x.sale.stage));
    const setOffer = (x, offerId, patch) => updateSale(x.dealId, x.sale.id)((cur) => ({ ...cur, offers: cur.offers.map((o) => (o.id === offerId ? { ...o, ...patch } : o)) }));
    return (
      <div className="space-y-3 text-gray-900" data-testid="offers-view">
        <div className="flex flex-wrap items-end justify-between gap-2"><div className="min-w-0"><h2 className="text-[22px] leading-7 font-semibold">Offers</h2><p className="text-sm text-gray-700">Every offer on your listings, by sale, with net proceeds after costs and loan payoff. Select one per sale.</p><HowThisWorks tab="offers" ownLine /></div>
          <label className="text-xs text-gray-600"><input data-view type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Include closed and withdrawn</label></div>
        {/* 1.2.23 (user, 12/1): a new offer starts here, on an active listing. */}
        {canEdit && !newOffer && <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setOfferDone(""); setNewOffer({ saleId: "" }); }} className="inline-flex h-10 items-center rounded-md border border-blue-700 bg-blue-700 px-3 text-sm font-medium text-white" data-testid="new-offer">+ New offer</button></div>}
        {offerDone && !newOffer && <p className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-900" role="status" data-testid="new-offer-done">{offerDone}</p>}
        {newOffer && <NewOffer key={newOffer.saleId} sales={sales} startSaleId={newOffer.saleId} canEdit={canEdit} workspaceId={workspaceId} email={email} gate={gate} todayISO={todayISO} onUpdate={onUpdate} onReload={reload} onClose={(msg) => { setNewOffer(null); setOfferDone(typeof msg === "string" ? msg : ""); }} />}
        <div className="flex justify-end sm:hidden"><CardSwitch cards={cardView} onChange={setCardView} /></div>
        {rows.every((x) => !(x.sale.offers ?? []).length) && !newOffer && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center" data-testid="offers-empty">
            <p className="text-sm font-semibold">No offers yet</p>
            <p className="mt-1 text-sm text-gray-700">{offerListings(sales).length ? "Add the first offer on an active listing." : "An offer goes on a sale in progress. Start the sale on Assets for Sale first."}</p>
            {canEdit && offerListings(sales).length > 0 && <button type="button" onClick={() => { setOfferDone(""); setNewOffer({ saleId: "" }); }} className="mt-3 inline-flex h-10 items-center rounded-md border border-blue-700 bg-blue-700 px-3 text-sm font-medium text-white" data-testid="offers-empty-new">+ New offer</button>}
          </div>
        )}
        {rows.filter((x) => (x.sale.offers ?? []).length).map((x) => (
          <div key={x.sale.id} className="rounded-xl border border-gray-200 p-3 text-xs" data-testid="offer-group">
            <div className="mb-1 flex items-center justify-between gap-2"><p className="font-semibold">{x.asset} <span className={`ml-1 rounded px-1.5 py-0.5 text-xs ${STAGE_CLS[x.sale.stage]}`}>{stageLabel(x.sale.stage)}</span></p>
              {canEdit && ACTIVE_SALE_STAGES.includes(x.sale.stage) && <button type="button" onClick={() => { setOfferDone(""); setNewOffer({ saleId: x.sale.id }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="inline-flex h-8 items-center rounded-md border border-gray-300 bg-white px-2.5 text-xs font-medium" data-testid="offer-add">+ Add offer</button>}</div>
            <div className="overflow-x-auto"><table className={`w-full tabular-nums ${cardView ? "card-list card-1col" : ""}`} data-testid="offers-table">
              <thead className="text-gray-500"><tr>{["Buyer", "Type", "Broker", "Date", "Round", "Price", "Deposit", "DD days", "Close days", "Financing", "Notes", "Offer document", "Net proceeds", "IRR if it closes", "Multiple", ""].map((h) => <th key={h} className="px-1 text-left font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{(() => { const list = offersCompared(x.inputs, x.sale, { allSales: sales, todayISO, sort: false }); const best = Math.max(...list.filter((z) => z.price).map((z) => z.net)); return list.map((o) => (
                <tr key={o.id} className={`border-t border-gray-100 ${o.selected ? "bg-emerald-50" : ""}`}>
                  <td data-card="Buyer" className="px-1"><input aria-label="Buyer" value={o.buyer} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { buyer: e.target.value })} className={`${inp} w-32`} />{o.earlier.length > 0 && <div className="text-xs text-gray-700">Earlier: {o.earlier.map((e) => `${e.asset} ${money(e.price)}`).join("; ")}</div>}
                    {(o.history ?? []).length > 0 && <details className="text-xs text-gray-500" data-testid="offer-history"><summary className="cursor-pointer">History ({o.history.length})</summary>{[...o.history].reverse().map((h, i) => <div key={i}>{usDate(h.at)}: {money(h.terms.price)}{h.terms.deposit != null ? `, ${money(h.terms.deposit)} deposit` : ""}{h.terms.ddDays != null ? `, ${h.terms.ddDays}-day DD` : ""}{h.terms.financingContingency ? ", financing contingency" : ""}</div>)}</details>}</td>
                  <td data-card="Type" className="px-1"><select aria-label="Buyer type" value={o.buyerType} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { buyerType: e.target.value })} className={inp}>{BUYER_TYPES.map((t) => <option key={t}>{t}</option>)}</select></td>
                  <td data-card="Broker" className="px-1"><input aria-label="Offer broker" value={o.broker} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { broker: e.target.value })} className={`${inp} w-24`} /></td>
                  <td data-card="Date" className="px-1"><input aria-label="Offer date" type="date" value={o.date} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { date: e.target.value })} className={inp} /></td>
                  <td data-card="Round" className="px-1"><select aria-label="Round" value={o.round} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { round: e.target.value })} className={inp}>{ROUNDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
                  <td data-card="Price" className="px-1"><MoneyInput aria-label="Offer price" type="number" value={o.price ?? ""} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { price: num(e.target.value) })} className={`${inp} w-28`} /><div className="text-xs text-gray-500">{o.psf ? `$${o.psf.toFixed(0)}/SF` : ""}{o.capPct ? ` · ${o.capPct.toFixed(2)}% cap` : ""}</div></td>
                  <td data-card="Deposit" className="px-1"><MoneyInput aria-label="Offer deposit" type="number" value={o.deposit ?? ""} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { deposit: num(e.target.value) })} className={`${inp} w-24`} /></td>
                  <td data-card="DD days" className="px-1"><input aria-label="DD days" type="number" value={o.ddDays ?? ""} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { ddDays: num(e.target.value) })} className={`${inp} w-14`} /></td>
                  <td data-card="Close days" className="px-1"><input aria-label="Closing days" type="number" value={o.closingDays ?? ""} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { closingDays: num(e.target.value) })} className={`${inp} w-14`} /></td>
                  <td data-card="Financing contingency" className="px-1"><input aria-label="Financing contingency" type="checkbox" checked={!!o.financingContingency} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { financingContingency: e.target.checked })} /></td>
                  <td data-card="Notes" className="px-1"><input aria-label="Offer notes" value={o.notes} disabled={!canEdit} onChange={(e) => setOffer(x, o.id, { notes: e.target.value })} className={`${inp} w-36`} /></td>
                  {/* 1.2.2 (user, 11/30): the buyer's offer document has its own column (it was a small button under Notes). */}
                  <td data-card="Offer document" className="px-1 min-w-[9rem]" data-testid="offer-doc">{docCtx ? <DocBox compact docs={docsFor(x.sale.id, o.id, o.docId)} types={OFFER_DOC_TYPES} docCtx={{ ...docCtx, at: { dealId: x.dealId, saleId: x.sale.id, offerId: o.id } }} /> : <span className="text-gray-500">Sign in to upload</span>}</td>
                  <td data-card="Net proceeds" className="px-1 font-semibold" data-testid="offer-net">{o.price ? money(o.net) : "—"}{o.price > 0 && o.net === best && list.filter((z) => z.price).length > 1 && <span className="ml-1 rounded bg-emerald-50 px-1 text-xs text-emerald-700">best</span>}</td>
                  {/* 1.2.2 (user, 11/30): the asset's return if this offer closed, beside the underwriting. */}
                  <td data-card="IRR if it closes" className="px-1 whitespace-nowrap" data-testid="offer-irr">{o.underOneYear ? "n/m" : o.irr != null ? pct(o.irr) : "—"}</td>
                  <td data-card="Multiple" className="px-1 whitespace-nowrap" data-testid="offer-multiple">{o.multiple != null ? `${o.multiple.toFixed(2)}x` : "—"}</td>
                  <td data-card="actions" className="px-1">{canEdit && <button type="button" onClick={() => updateSale(x.dealId, x.sale.id)((cur) => selectOffer(cur, o.id))} className="text-xs text-blue-700 hover:underline">{o.selected ? "Selected ✓" : "Select"}</button>}</td>
                </tr>
              )); })()}</tbody>
            </table></div>
            {/* 1.2.6 (user, 11/30): the key terms of each offer letter that should be called out, with the letter's own words. */}
            {(x.sale.offers ?? []).some((o) => (o.keyTerms ?? []).length) && (
              <div className="mt-2 rounded-lg border border-gray-200 bg-white p-2" data-testid="offer-key-terms">
                <p className="text-xs font-semibold text-gray-700">Key terms to call out <span className="font-normal text-gray-500">(from each offer letter)</span></p>
                {(x.sale.offers ?? []).filter((o) => (o.keyTerms ?? []).length).map((o) => (
                  <div key={o.id} className="mt-1"><p className="text-xs font-medium">{o.buyer || "Buyer"}</p>
                    <ul className="list-disc pl-4 text-xs text-gray-700">{o.keyTerms.map((k) => <li key={k.term}><b>{k.term}.</b> <span className="text-gray-600">&ldquo;{k.quote}&rdquo;</span></li>)}</ul></div>
                ))}
              </div>
            )}
            {(() => {
              // 1.2.2 (user, 11/30): the offers side by side, summarized: the best one's return against the underwriting.
              const u = underwrittenReturns(x.inputs); const at = x.sale.contract?.closingDate || x.sale.targetClose || todayISO;
              const priced = offersCompared(x.inputs, x.sale, { allSales: sales, todayISO }).filter((o) => o.price);
              const top = priced[0], low = priced.at(-1);
              const d = top && u && top.irr != null ? top.irr - u.irr : null;
              return (<>
                {top && <p className="mt-2 rounded-lg bg-gray-50 px-2 py-1.5 text-xs text-gray-900" data-testid="offer-summary"><b>If accepted:</b> {top.buyer || "the best offer"} at {money(top.price)} nets {money(top.net)}, {top.underOneYear ? "" : `a ${pct(top.irr)} IRR and `}{top.multiple != null ? `${top.multiple.toFixed(2)}x` : "—"} on the asset since purchase{top.underOneYear ? ` (IRR n/m: held under a year; underwritten ${u?.multiple != null ? `${u.multiple.toFixed(2)}x over ${u.holdYears} years` : "—"})` : ""}{d != null ? `, ${Math.abs(d).toFixed(1)} points ${d >= 0 ? "above" : "below"} the underwritten ${pct(u.irr)} (${u.multiple?.toFixed(2)}x over ${u.holdYears} years)` : ""}.{priced.length > 1 ? (top.underOneYear ? ` The ${priced.length} offers range from ${low.multiple?.toFixed(2)}x to ${top.multiple?.toFixed(2)}x.` : ` The ${priced.length} offers range from ${pct(low.irr)} to ${pct(top.irr)} IRR (${low.multiple?.toFixed(2)}x to ${top.multiple?.toFixed(2)}x).`) : ""}</p>}
                <p className="mt-1 text-xs text-gray-500" data-testid="offer-uw">IRR and multiple: the asset&apos;s return since purchase if the offer closed on {usDate(at)} (equity in, each year&apos;s cash flow, then the offer&apos;s net proceeds), worked out as a closed sale is on Track Record. An IRR over less than a year shows n/m.</p>
              </>);
            })()}
          </div>
        ))}
      </div>
    );
  }

  // Assets for Sale
  const rows = sales.filter((x) => showDone || ACTIVE_SALE_STAGES.includes(x.sale.stage));
  return (
    <div className="space-y-3 text-gray-900" data-testid="for-sale">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="text-[22px] leading-7 font-semibold">Assets for Sale</h2><p className="text-xs text-gray-500">{scopeName ? `${scopeName}: ` : ""}every sale in progress: what&apos;s sold, why and the target, stage, broker, marketing, contract and closing.</p><HowThisWorks tab="forsale" /></div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-gray-600"><input data-view type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Include closed and withdrawn</label>
          <button type="button" disabled={!activeSales(deals).length} onClick={() => pdf("sales", activeSales(deals))} className={`${btn} border-gray-300 bg-white disabled:opacity-40`}>Export PDF</button>
          <button type="button" disabled={!activeSales(deals).length} onClick={() => exportX(activeSales(deals), "Assets for sale")} className={`${btn} border-gray-300 bg-white disabled:opacity-40`}>Export Excel</button>
        </div>
      </div>
      {canEdit && <NewSale deals={owned} onStart={(dealId, sale) => { onUpdate(dealId, (inp) => ({ ...inp, dispositions: [...(inp.dispositions ?? []), sale] })); setOpen(sale.id); }} />}
      {rows.length === 0 ? <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">No sales in progress.</p> : (
        <div className="space-y-2">
          {rows.map((x) => {
            const sub = saleSubject(x.inputs, x.sale);
            const best = offersCompared(x.inputs, x.sale, { todayISO })[0];
            return (
              <div key={x.sale.id} className="rounded-xl border border-gray-200 bg-white" data-testid="sale-row">
                <button type="button" onClick={() => setOpen(open === x.sale.id ? null : x.sale.id)} className="flex w-full flex-wrap items-center gap-3 px-3 py-2 text-left text-xs">
                  <span className="font-semibold">{x.asset}</span>
                  <span className="text-gray-500">{x.sale.scope === "partial" ? `Part: ${sub.units.map((u) => u.name || u.id).join(", ")} (${Math.round(sub.sf).toLocaleString("en-US")} SF)` : "Whole asset"}</span>
                  <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${STAGE_CLS[x.sale.stage]}`}>{stageLabel(x.sale.stage)}</span>
                  <span className="text-gray-500">{reasonLabel(x.sale.reason)}</span>
                  <span className="text-gray-600">Target {money(x.sale.targetPrice)}{x.sale.targetClose ? ` by ${usDate(x.sale.targetClose)}` : ""}</span>
                  <span className="ml-auto text-gray-600">{(x.sale.offers ?? []).length} offer{(x.sale.offers ?? []).length === 1 ? "" : "s"}{best?.net != null ? ` · best net ${money(best.net)}` : ""}</span>
                </button>
                {open === x.sale.id && <div className="border-t border-gray-100 p-2"><SaleCard workflowFor={workflowFor} onMemo={onMemo} onOffers={onOffers} crossed={crossedOnSale(deals.find((d) => d.id === x.dealId) ?? { id: x.dealId, inputs: {} }, deals)} x={x} sales={sales} canEdit={canEdit} todayISO={todayISO} docs={docsFor(x.sale.id)} docCtx={docCtx} split={splitFor(x)} onUpdateSale={updateSale(x.dealId, x.sale.id)} onClose={(c) => onUpdate(x.dealId, (inp) => closeSale(inp, x.sale.id, c))} /></div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
