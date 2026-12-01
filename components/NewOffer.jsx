"use client";
// 1.2.23 (user, 12/1; mockup docs/mockups/start_1223_B and _C): a new offer, started on the Offers tab.
// Pick the listing (sales in progress only), then upload the buyer's letter and have it read, or type the
// offer in. A read letter changes nothing until Add offer is pressed; the file is put in the Document
// Library under the sale by itself. Follows the page template of 12/1 (title, one line, steps, fine print).
import { useMemo, useState } from "react";
import MoneyInput from "@/components/MoneyInput";
import { BUYER_TYPES, ROUNDS, stageLabel } from "@/lib/dispositions";
import { uploadDispDoc } from "@/lib/dispositionDocs";
import { saveDealAbstract, updateDealDoc } from "@/lib/dealDocs";
import { readDocument, readWords } from "@/lib/loanRead";
import { addTypedOffer, applyLetter, blankOfferForm, formProblem, letterPrice, letterRows, offerListings, offerPreview } from "@/lib/newOffer";
import { usDate } from "@/lib/format";

const money = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : `$${Math.round(Number(v)).toLocaleString("en-US")}`);
const lab = "text-xs font-semibold uppercase tracking-wide text-gray-600";
const btn = "inline-flex h-10 items-center rounded-md border px-3 text-sm font-medium";
const field = "h-9 rounded-md border border-gray-300 px-2 text-sm";
const show = (r) => (r.kind === "money" ? money(r.docValue) : r.kind === "date" ? usDate(r.docValue) : r.kind === "bool" ? (r.docValue ? "Subject to financing" : "No financing contingency") : r.kind === "number" ? `${r.docValue} days` : String(r.docValue));

export default function NewOffer({ sales = [], startSaleId = "", canEdit = false, workspaceId = null, email = null, gate = null, todayISO, onUpdate, onReload, onClose }) {
  const listings = useMemo(() => offerListings(sales), [sales]);
  const [saleId, setSaleId] = useState(listings.some((x) => x.sale.id === startSaleId) ? startSaleId : listings[0]?.sale.id ?? "");
  const x = listings.find((l) => l.sale.id === saleId) ?? null;
  const canRead = !!workspaceId && (!gate || gate.allowed);
  const whyNot = !workspaceId ? "Sign in to your firm to upload a letter and have it read. You can still type the offer in." : gate && !gate.allowed ? (readWords(gate.reason) || "Reading documents in the app is not available to you.").replace("type the terms in", "type the offer in") : "";
  const [how, setHow] = useState(canRead ? "upload" : "type");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(null); // { doc, abstract }
  const [ticked, setTicked] = useState(new Set());
  const [form, setForm] = useState(() => blankOfferForm(todayISO));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const res = useMemo(() => (reading && x ? letterRows(x.inputs, x.sale.id, reading.abstract) : null), [reading, x]);
  const keys = [...ticked];
  const preview = x ? offerPreview(x.inputs, x.sale, reading ? letterPrice(res, keys) : form.price, todayISO) : null;

  const upload = async (file) => {
    if (!file || !x) return;
    setError(""); setBusy("Putting the letter in Documents…");
    let doc = null;
    try { doc = await uploadDispDoc(workspaceId, { dealId: x.dealId, saleId: x.sale.id, type: "offer_letter", file }, email); }
    catch (e) { setError(e?.message || "The file could not be uploaded."); setBusy(""); return; }
    setBusy(`Reading ${file.name}… this can take a minute.`);
    try {
      const out = await readDocument(workspaceId, doc, "offer_letter");
      await saveDealAbstract(doc.id, out.abstract);
      const rows = letterRows(x.inputs, x.sale.id, out.abstract).rows;
      setTicked(new Set(rows.filter((r) => r.checked).map((r) => r.key)));
      setReading({ doc, abstract: out.abstract, name: file.name });
    } catch (e) { setError(`${e?.message || "The letter could not be read just now."} The file is in Documents under this sale; you can type the offer in below.`); setHow("type"); }
    finally { setBusy(""); onReload?.(); }
  };
  const addRead = async () => {
    if (!reading || !x || !keys.length) return;
    setError(""); setBusy("Saving…");
    try {
      onUpdate(x.dealId, (inp) => applyLetter(inp, x.sale.id, reading.abstract, keys, { docId: reading.doc.id, by: email ?? "", todayISO }).inputs);
      try { await updateDealDoc(reading.doc.id, { status: "applied", applied_at: new Date().toISOString(), applied_by_email: email ?? null }); } catch { /* the offer is saved either way */ }
      onReload?.(); onClose?.(`Offer ${res?.offer ? "updated" : "added"} on ${x.asset}. The letter is in Documents under this sale.`);
    } catch (e) { setError(e?.message || String(e)); }
    finally { setBusy(""); }
  };
  const addTyped = () => {
    const why = formProblem(form);
    if (why || !x) { setError(why); return; }
    onUpdate(x.dealId, (inp) => addTypedOffer(inp, x.sale.id, form));
    onClose?.(`Offer from ${form.buyer.trim()} added on ${x.asset}.`);
  };

  if (!listings.length) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center" data-testid="new-offer-none">
        <p className="text-sm font-semibold">No active listings</p>
        <p className="mt-1 text-sm text-gray-700">An offer goes on a sale in progress. Start the sale on Assets for Sale first.</p>
        <button type="button" onClick={() => onClose?.()} className={`${btn} mt-3 border-gray-300 bg-white`}>Close</button>
      </div>
    );
  }
  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 text-gray-900" data-testid="new-offer-panel">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="text-base font-semibold">New offer</h3><p className="text-sm text-gray-700">Add an offer to one of your active listings.</p></div>
        <button type="button" onClick={() => onClose?.()} className="text-sm font-medium text-blue-700 hover:underline" data-testid="new-offer-close">Cancel</button>
      </div>

      <div>
        <p className={lab}>1 · Which listing</p>
        <select aria-label="Listing" value={saleId} disabled={!!reading || !!busy} onChange={(e) => setSaleId(e.target.value)} className={`${field} mt-1.5 h-10 w-full sm:w-96`} data-testid="offer-listing">
          {listings.map((l) => <option key={l.sale.id} value={l.sale.id}>{l.asset} · {stageLabel(l.sale.stage)}</option>)}
        </select>
        <p className="mt-1 text-xs text-gray-600">{listings.length} active listing{listings.length === 1 ? "" : "s"}. To list another asset, start its sale on Assets for Sale.</p>
      </div>

      {!reading && (
        <div>
          <p className={lab}>2 · How</p>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="How to add the offer">
            {[["upload", "Upload the offer letter", "Baywise reads the letter and fills in the offer for you to check. Nothing is saved until you confirm."], ["type", "Type it in", "Buyer, price, deposit, dates and conditions in one form."]].map(([k, t, d]) => (
              <button key={k} type="button" role="radio" aria-checked={how === k} disabled={k === "upload" && !canRead} onClick={() => { setHow(k); setError(""); }} data-testid={`offer-how-${k}`}
                className={`rounded-lg border p-3 text-left disabled:opacity-60 ${how === k ? "border-2 border-blue-700 bg-blue-50" : "border-gray-300 bg-white"}`}>
                <span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-gray-700">{d}</span>
              </button>
            ))}
          </div>
          {!canRead && <p className="mt-1.5 text-xs text-gray-700" data-testid="offer-read-whynot">{whyNot}</p>}
        </div>
      )}

      {!reading && how === "upload" && canRead && (
        <div>
          <label className={`${btn} cursor-pointer border-dashed border-blue-700 bg-blue-50 text-blue-700 ${busy || !canEdit ? "pointer-events-none opacity-60" : ""}`} data-testid="offer-letter-upload">
            ⬆ Upload offer letter
            <input type="file" accept="application/pdf" className="sr-only" disabled={!!busy || !canEdit} data-testid="offer-letter-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; upload(f); }} />
          </label>
          <p className="mt-1.5 text-xs text-gray-600">PDF. The letter is filed in the Document Library by itself, under this sale. Reading counts under your firm&apos;s Chat spending limit.</p>
        </div>
      )}

      {!reading && how === "type" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="offer-form">
          <label className="flex flex-col gap-1"><span className={lab}>Buyer</span><input aria-label="New offer buyer" value={form.buyer} onChange={set("buyer")} className={field} /></label>
          <label className="flex flex-col gap-1"><span className={lab}>Buyer type</span><select aria-label="New offer buyer type" value={form.buyerType} onChange={set("buyerType")} className={field}>{BUYER_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className={lab}>Buyer&apos;s broker</span><input aria-label="New offer broker" value={form.broker} onChange={set("broker")} className={field} /></label>
          <label className="flex flex-col gap-1"><span className={lab}>Offer date</span><input aria-label="New offer date" type="date" value={form.date} onChange={set("date")} className={field} /></label>
          <label className="flex flex-col gap-1"><span className={lab}>Round</span><select aria-label="New offer round" value={form.round} onChange={set("round")} className={field}>{ROUNDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="flex flex-col gap-1"><span className={lab}>Price</span><MoneyInput aria-label="New offer price" type="number" value={form.price} onChange={set("price")} className={field} /></label>
          <label className="flex flex-col gap-1"><span className={lab}>Deposit</span><MoneyInput aria-label="New offer deposit" type="number" value={form.deposit} onChange={set("deposit")} className={field} /></label>
          <label className="flex flex-col gap-1"><span className={lab}>Due diligence (days)</span><input aria-label="New offer due diligence days" type="number" value={form.ddDays} onChange={set("ddDays")} className={field} /></label>
          <label className="flex flex-col gap-1"><span className={lab}>Closing (days after)</span><input aria-label="New offer closing days" type="number" value={form.closingDays} onChange={set("closingDays")} className={field} /></label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-1"><input aria-label="New offer financing contingency" type="checkbox" checked={form.financingContingency} onChange={set("financingContingency")} /> Subject to financing</label>
          <label className="flex flex-col gap-1 sm:col-span-2"><span className={lab}>Notes</span><input aria-label="New offer notes" value={form.notes} onChange={set("notes")} className={field} /></label>
        </div>
      )}

      {reading && res && (
        <div className="overflow-hidden rounded-lg border border-gray-200" data-testid="offer-read-rows">
          <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-3 py-2.5">
            <div><p className="text-base font-semibold">Read from the letter</p><p className="text-xs text-gray-600">{reading.name} · goes to {res.target}</p></div>
            <span className="rounded-full bg-slate-800 px-2 text-xs font-semibold leading-5 text-white">{res.rows.length} term{res.rows.length === 1 ? "" : "s"}</span>
          </div>
          {res.rows.length === 0 && <p className="p-3 text-sm text-gray-700">No offer terms were found in this letter. Type the offer in instead.</p>}
          {res.rows.map((r) => (
            <label key={r.key} className="flex cursor-pointer gap-2.5 border-t border-gray-100 px-3 py-2.5 first:border-t-0" data-testid="offer-read-row" data-key={r.key}>
              <input type="checkbox" className="mt-0.5 h-4 w-4" checked={ticked.has(r.key)} onChange={() => setTicked((p) => { const s = new Set(p); if (s.has(r.key)) s.delete(r.key); else s.add(r.key); return s; })} aria-label={`Use ${r.label}`} />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-3 text-sm font-semibold"><span>{r.label}</span><span className="text-right tabular-nums">{show(r)}</span></span>
                {r.quote && <span className="mt-0.5 block text-xs text-gray-700">&ldquo;{r.quote}&rdquo;</span>}
                <span className="block text-xs text-gray-600">{r.page ? `Page ${r.page}` : ""}{r.appValue != null && r.appValue !== "" && r.differs ? `${r.page ? " · " : ""}the offer has ${r.kind === "money" ? money(r.appValue) : String(r.appValue)} now` : ""}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {preview && (
        <div className="grid grid-cols-2 gap-2 sm:max-w-md" data-testid="offer-preview">
          <div className="rounded-lg border border-gray-200 p-3"><p className="text-xs text-gray-600">Net proceeds</p><p className="text-xl font-semibold tabular-nums" data-testid="offer-preview-net">{money(preview.net)}</p><p className="text-xs text-gray-600">after costs and loan payoff</p></div>
          <div className="rounded-lg border border-gray-200 p-3"><p className="text-xs text-gray-600">vs. asking</p><p className="text-xl font-semibold tabular-nums" data-testid="offer-preview-asking">{preview.vsAskingPct == null ? "—" : `${preview.vsAskingPct >= 0 ? "+" : "−"}${Math.abs(preview.vsAskingPct).toFixed(1)}%`}</p><p className="text-xs text-gray-600">{preview.asking ? `${money(preview.asking)} asked` : "no asking price on the sale"}</p></div>
        </div>
      )}

      {busy && <p className="text-sm text-gray-700" role="status" data-testid="offer-busy">{busy}</p>}
      {error && <p className="text-sm text-red-700" role="alert" data-testid="offer-error">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {reading && <button type="button" disabled={!!busy || !canEdit || !keys.length} onClick={addRead} className={`${btn} border-blue-700 bg-blue-700 text-white disabled:opacity-50`} data-testid="offer-read-add">{res?.offer ? "Update offer" : "Add offer"}</button>}
        {reading && <button type="button" disabled={!!busy} onClick={() => { setReading(null); setHow("type"); setError(""); }} className={`${btn} border-gray-300 bg-white`} data-testid="offer-read-type">Type it in instead</button>}
        {!reading && how === "type" && <button type="button" disabled={!canEdit} onClick={addTyped} className={`${btn} border-blue-700 bg-blue-700 text-white disabled:opacity-50`} data-testid="offer-form-save">Add offer</button>}
      </div>
      <p className="text-xs text-gray-600">Net proceeds = price, less selling costs, less loan payoff, on the sale&apos;s closing date. The same figure the offers table shows once the offer is added.</p>
    </div>
  );
}
