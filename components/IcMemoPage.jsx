"use client";

// 1.2.6: IC memos made by the app (user, 11/30; mockup docs/mockups/ic_memo_126_*). One page for a deal:
// a purchase (a Pipeline deal) or a sale (an asset for sale). It lists the deal's memos, makes a new one of
// either kind (Preliminary or Final), shows a memo with its heading, its "Not finalized" box and its sections,
// lets the drafted wording be edited, and issues it (frozen from then on). A purchase also keeps its loan
// quotes here; the Preliminary memo compares them and suggests one.
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_FUND_TERMS, downloadBlob, safeFileName } from "@/lib/fundTerms";
import { fundImpact } from "@/lib/fundImpact";
import { currentUnderwriting } from "@/lib/pipelineUnderwritings";
import { addPhotos, mediaOf, orderedPhotos, googleEmbedUrl } from "@/lib/assetMedia";
import { assetFileLinks, checkAssetFile, imageDataUrl, isSamplePath, uploadAssetFile } from "@/lib/assetPhotos";
import {
  DECISIONS, DIAGRAM_KEY, MEMO_TYPES, QUOTE_RECOURSE, buildAcquisitionMemo, compareQuotes, decisionLabel, issueMemo, makeMemo, makeQuote, memoTitle, memoTypesFor, memoView, memosOf, mult, pct,
  quoteReady, quotesOf, removeMemo, selectQuote, setDecision, setMemoText, toggleSection, upsertMemo, usDate, usd, versionOf,
} from "@/lib/icMemo";
import { buildDispositionMemo } from "@/lib/icMemoSale";

const btn = "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-40";
const primary = "rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40";
const inp = "mt-0.5 block w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm";
const DIAGRAM_BG = { soon: "bg-neg-soft", mid: "bg-warn-soft", later: "bg-pos-soft", vacant: "bg-gray-100" };
const numOrNull = (v) => (v === "" || v == null ? null : Number(v));

// The comparable sales near a deal: the same state and the same city or submarket, newest first, six at most.
export function compsNear(row, list = []) {
  const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase() && String(a ?? "").trim() !== "";
  return list.filter((c) => same(c.state, row.state) && (same(c.city, row.city) || same(c.submarket, row.market)) && Number(c.price) > 0)
    .sort((a, b) => String(b.saleDate ?? "").localeCompare(String(a.saleDate ?? ""))).slice(0, 6)
    .map((c) => ({ name: c.name || c.city || "Comparable", date: c.saleDate || "", price: Number(c.price), psf: Number(c.pricePSF) || (Number(c.sf) > 0 ? Number(c.price) / Number(c.sf) : 0), capPct: Number(c.capRate) || null }));
}

// The Portfolio Impact table for one deal in its portfolio: with it and without it.
export function impactRows(uw, fundName, funds, fundDeals, { todayISO, curve }) {
  if (!uw?.linked || !fundName || !funds?.[fundName]) return null;
  try {
    const terms = { ...DEFAULT_FUND_TERMS, ...funds[fundName], name: fundName };
    const r = fundImpact(fundDeals.filter((d) => d.inputs?.fundName === fundName), terms, [uw], { todayISO, curve, base: "all" }); // 1.3.3.5.2 (A11, E59): every asset of the portfolio by the one rule (lib/portfolioAssets.js), saved snapshots included, as Home, Portfolio Impact and the Underwriter count them (it left the saved snapshots out: "Assets 9 → 10" beside Home's 12)
    const p = (v) => (v == null ? "n/a" : pct(v));
    return [
      { label: "Assets", before: String(r.without.assets), after: String(r.with.assets) },
      { label: "Equity invested", before: usd(r.without.equity), after: usd(r.with.equity) },
      { label: "Gross IRR", before: p(r.without.returns.grossIrr), after: p(r.with.returns.grossIrr) },
      { label: "Net IRR to investors", before: p(r.without.returns.netLpIrr), after: p(r.with.returns.netLpIrr) },
      { label: "Net multiple to investors", before: mult(r.without.returns.netLpTvpi), after: mult(r.with.returns.netLpTvpi) },
      { label: "Loan to value", before: p(r.without.conc.ltv?.value), after: p(r.with.conc.ltv?.value) },
      { label: "Largest tenant", before: p(r.without.conc.tenant?.value), after: p(r.with.conc.tenant?.value) },
      { label: "New limit breaches", before: "", after: r.newBreaches.length ? r.newBreaches.map((l) => l.label ?? l.key).join(", ") : "None" },
    ];
  } catch { return null; }
}

function Photos({ photos, signedIn }) {
  const [links, setLinks] = useState({});
  const paths = photos.map((p) => p.path).filter((p) => signedIn || isSamplePath(p));
  const key = paths.join("|");
  useEffect(() => { let on = true; if (paths.length) assetFileLinks(paths).then((l) => on && setLinks(l)).catch(() => {}); return () => { on = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!photos.length) return null;
  return (
    <div className="grid grid-cols-3 gap-1.5" data-testid="memo-photos">
      {photos.slice(0, 6).map((p) => (
        <figure key={p.id} className="overflow-hidden rounded border border-gray-200 bg-gray-100">
          {links[p.path] ? <img src={links[p.path]} alt={p.caption || p.name || "Picture"} className="h-20 w-full object-cover sm:h-28" /> : <div className="flex h-20 items-center justify-center text-xs text-gray-500 sm:h-28">{signedIn || isSamplePath(p.path) ? "Loading…" : "Sign in to see it"}</div>}
          {p.caption && <figcaption className="truncate px-1 py-0.5 text-[11px] text-gray-600">{p.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

function Block({ b, memo, sectionKey, canEdit, onText, photos, signedIn }) {
  if (b.kind === "draft") {
    const editable = canEdit && memo.status !== "issued";
    return (
      <div className="rounded-r-md border-l-[3px] border-blue-600 bg-primary-soft px-2.5 py-2" data-testid="memo-draft">
        {editable
          ? <textarea aria-label={`Wording: ${sectionKey}`} value={b.text} onChange={(e) => onText(sectionKey, e.target.value)} rows={Math.min(12, Math.max(3, Math.ceil(b.text.length / 70) + b.text.split("\n").length - 1))} className="block w-full resize-y rounded border border-blue-200 bg-white px-2 py-1.5 text-sm leading-relaxed" />
          : <p className="whitespace-pre-line text-sm leading-relaxed">{b.text}</p>}
        {memo.status !== "issued" && <p className="mt-1 text-[11px] text-gray-900">{b.edited ? "Your wording." : "Drafted by the app from the deal's figures. Edit it as you like."}{b.edited && editable && <button type="button" className="ml-2 font-medium underline" onClick={() => onText(sectionKey, null)}>Back to the app&apos;s draft</button>}</p>}
      </div>
    );
  }
  if (b.kind === "text") return <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{b.text}</p>;
  if (b.kind === "note") return b.text ? <p className="text-[11px] leading-4 text-gray-500">{b.text}</p> : null;
  if (b.kind === "kv") return (
    <table className="w-full text-sm" data-testid="memo-kv"><tbody>{b.rows.map(([k, v]) => <tr key={k} className="border-t border-gray-100 first:border-t-0"><td className="py-1 pr-2 text-gray-600">{k}</td><td className="py-1 text-right font-medium tabular-nums">{v}</td></tr>)}</tbody></table>
  );
  if (b.kind === "table") return (
    <table className="w-full text-xs tabular-nums sm:text-sm" data-testid="memo-table">
      <thead><tr>{b.head.map((h, i) => <th key={i} className={`bg-gray-50 px-1.5 py-1.5 text-xs font-medium text-gray-600 ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
      <tbody>{b.rows.map((r, ri) => <tr key={ri} data-base={ri === b.base ? "1" : undefined} className={`border-t border-gray-100 ${ri === b.base ? "bg-primary-soft font-semibold" : ""} ${b.total && ri === b.rows.length - 1 ? "border-t-2 border-gray-300 bg-gray-50 font-semibold" : ""}`}>{r.map((c, i) => <td key={i} className={`px-1.5 py-1.5 ${i ? "text-right" : "text-left"} ${b.planned === i ? "bg-primary-soft" : ""}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
  if (b.kind === "photos") return <Photos photos={photos} signedIn={signedIn} />;
  if (b.kind === "map") return b.query ? <iframe title="Map" src={googleEmbedUrl(b.query)} className="h-56 w-full rounded border border-gray-200" loading="lazy" referrerPolicy="no-referrer-when-downgrade" data-testid="memo-map" /> : null;
  if (b.kind === "diagram") return (
    <div data-testid="memo-diagram">
      <div className="flex h-20 overflow-hidden rounded border border-gray-400">
        {b.units.map((u) => (
          <div key={u.id ?? u.name} data-status={u.status} title={`${u.name} · ${u.tenant || "Vacant"} · ${Math.round(u.sf).toLocaleString("en-US")} SF`} style={{ flex: Math.max(u.share, 0.03) }} className={`flex min-w-0 flex-col justify-between border-r border-gray-400 p-1 text-[10px] leading-3 last:border-r-0 ${DIAGRAM_BG[u.status]}`}>
            <b className="truncate">{u.name}</b><span className="truncate">{u.tenant || "Vacant"}<br />{Math.round(u.sf).toLocaleString("en-US")}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-gray-500">{DIAGRAM_KEY.map(([k, l]) => <span key={k}><span className={`mr-1 inline-block h-2.5 w-2.5 rounded-sm border border-gray-400 align-middle ${DIAGRAM_BG[k]}`} />{l}</span>)}</p>
    </div>
  );
  return null;
}

// The loan quotes received on a purchase.
function LoanQuotes({ quotes, cmp, canEdit, onChange }) {
  const [draft, setDraft] = useState(null);
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3" data-testid="loan-quotes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-base font-semibold">Enter loan quotes <span className={`ml-1 rounded-full px-2 py-px text-xs font-medium ${quotes.length ? "bg-gray-100 text-gray-800" : "bg-warn-soft text-warn"}`} data-testid="quotes-state">{quotes.length ? `${quotes.length} entered${quotes.some((q) => q.selected) ? ", 1 chosen" : ", none chosen"}` : "None entered"}</span></h3><p className="text-sm text-gray-700">Add each quote you receive for this purchase here. The memo runs each through the Underwriter, suggests one, and prints the comparison in its financing section.</p></div>
        {canEdit && !draft && <button type="button" className={primary} data-testid="quote-add" onClick={() => setDraft(makeQuote())}>Add quote</button>}
      </div>
      {cmp.rows.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {cmp.rows.map((x) => (
            <div key={x.quote.id} data-testid="quote-row" className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-sm ${cmp.suggested?.quote.id === x.quote.id ? "border-blue-300 bg-primary-soft" : "border-gray-200"}`}>
              <div className="min-w-0"><b>{x.quote.lender}</b> {cmp.suggested?.quote.id === x.quote.id && <span className="rounded-full bg-blue-600 px-2 text-xs font-medium text-white" data-testid="quote-suggested">Suggested</span>} {x.quote.selected && <span className="rounded-full bg-pos-soft px-2 text-xs font-medium text-pos">Chosen</span>}
                <span className="block text-xs text-gray-600">{usd(x.loan)} · {x.quote.rateType === "fixed" ? `${Number(x.quote.fixedRatePct).toFixed(2)}% fixed` : `SOFR + ${Number(x.quote.spreadPct).toFixed(2)}%`}{x.quote.termYears ? ` · ${x.quote.termYears} yr` : ""} · {QUOTE_RECOURSE.find(([k]) => k === x.quote.recourse)?.[1]}</span></div>
              <div className="flex items-center gap-2 text-xs"><span className="tabular-nums"><b>{pct(x.irr)}</b> IRR · {mult(x.multiple)}</span>
                {canEdit && <button type="button" className={btn} onClick={() => onChange(selectQuote(quotes, x.quote.id))}>{x.quote.selected ? "Unchoose" : "Choose"}</button>}
                {canEdit && <button type="button" className="text-xs text-red-700 hover:underline" aria-label={`Remove ${x.quote.lender}`} onClick={() => onChange(quotes.filter((q) => q.id !== x.quote.id))}>Remove</button>}</div>
            </div>
          ))}
          <p className="text-xs text-gray-700" data-testid="quote-reason">{cmp.reason}</p>
        </div>
      )}
      {!cmp.rows.length && !draft && <p className="mt-2 text-xs text-gray-500" data-testid="quotes-empty">No quotes yet.</p>}
      {draft && (
        <form className="mt-2 space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-2.5" data-testid="quote-form" onSubmit={(e) => { e.preventDefault(); if (!quoteReady(draft)) return; onChange([...quotes, draft]); setDraft(null); }}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="col-span-2 text-xs font-medium text-gray-700">Lender<input aria-label="Lender" required value={draft.lender} onChange={(e) => set("lender", e.target.value)} className={inp} /></label>
            <label className="text-xs font-medium text-gray-700">Loan to value %<input aria-label="Loan to value %" type="number" step="0.1" value={draft.ltvPct ?? ""} onChange={(e) => set("ltvPct", numOrNull(e.target.value))} className={inp} /></label>
            <label className="text-xs font-medium text-gray-700">or loan amount $<input aria-label="Loan amount" type="number" value={draft.amount ?? ""} onChange={(e) => set("amount", numOrNull(e.target.value))} className={inp} /></label>
            <label className="text-xs font-medium text-gray-700">Rate<select aria-label="Quote rate type" value={draft.rateType} onChange={(e) => set("rateType", e.target.value)} className={inp}><option value="floating">Floating</option><option value="fixed">Fixed</option></select></label>
            {draft.rateType === "fixed"
              ? <label className="text-xs font-medium text-gray-700">Fixed rate %<input aria-label="Fixed rate %" type="number" step="0.01" value={draft.fixedRatePct ?? ""} onChange={(e) => set("fixedRatePct", numOrNull(e.target.value))} className={inp} /></label>
              : <label className="text-xs font-medium text-gray-700">Spread over SOFR %<input aria-label="Spread %" type="number" step="0.01" value={draft.spreadPct ?? ""} onChange={(e) => set("spreadPct", numOrNull(e.target.value))} className={inp} /></label>}
            <label className="text-xs font-medium text-gray-700">Term (years)<input aria-label="Term years" type="number" value={draft.termYears ?? ""} onChange={(e) => set("termYears", numOrNull(e.target.value))} className={inp} /></label>
            <label className="text-xs font-medium text-gray-700">Interest-only (years)<input aria-label="Interest-only years" type="number" value={draft.ioYears ?? ""} onChange={(e) => set("ioYears", numOrNull(e.target.value))} className={inp} /></label>
            <label className="text-xs font-medium text-gray-700">Origination fee %<input aria-label="Origination fee %" type="number" step="0.01" value={draft.originationFeePct ?? ""} onChange={(e) => set("originationFeePct", numOrNull(e.target.value))} className={inp} /></label>
            <label className="text-xs font-medium text-gray-700">Recourse<select aria-label="Quote recourse" value={draft.recourse} onChange={(e) => set("recourse", e.target.value)} className={inp}>{QUOTE_RECOURSE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          <div className="flex flex-wrap items-center gap-2"><button type="submit" className={primary} data-testid="quote-save" disabled={!quoteReady(draft)}>Save quote</button><button type="button" className={btn} onClick={() => setDraft(null)}>Cancel</button>{!quoteReady(draft) && <span className="text-xs text-gray-600">A quote needs a lender, a loan (percent or amount) and a rate.</span>}</div>
        </form>
      )}
    </section>
  );
}

export default function IcMemoPage({ target, pipeline = [], deals = [], funds = {}, firmComps = [], fundDeals = [], curve, todayISO, canEdit = false, email = "", workspaceId = null, signedIn = false, onRow, onSale, onDealInputs, onBack, approvalsFor = null }) {
  const acq = target?.side === "acq";
  const row = acq ? pipeline.find((r) => r.id === target.rowId) ?? null : null;
  const cur = row ? currentUnderwriting(row, deals) : null;
  const uw = cur ? deals.find((d) => d.id === cur.dealId) ?? null : null;
  const asset = !acq ? deals.find((d) => d.id === target?.dealId) ?? null : null;
  const sale = asset ? (asset.inputs?.dispositions ?? []).find((s) => s.id === target.saleId) ?? null : null;
  const holder = acq ? row : sale;
  const fundName = acq ? cur?.fund ?? "" : asset?.inputs?.fundName ?? "";
  const mediaDeal = acq ? uw : asset; // where the pictures are kept
  const photos = useMemo(() => orderedPhotos(mediaOf(mediaDeal?.inputs)), [mediaDeal]);
  const [openId, setOpenId] = useState(target?.memoId ?? null); // 1.2.7: opened from a document list, the memo itself shows
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const memos = memosOf(holder);
  // 1.2.23 (user, 12/1: "Let's just jump into the memo"): the page opens on a memo, the newest draft, else the newest one. No list to click first.
  const memo = memos.find((m) => m.id === openId) ?? [...memos].reverse().find((m) => m.status !== "issued") ?? memos.at(-1) ?? null;

  const impact = useMemo(() => (acq && uw ? impactRows(uw, fundName, funds, fundDeals, { todayISO, curve }) : null), [acq, uw, fundName, funds, fundDeals, todayISO, curve]);
  // 1.2.40: a sale's memo has the comps near the asset too (its city and state, or its submarket).
  const comps = useMemo(() => { const at = row ?? (asset ? { state: asset.inputs?.state, city: asset.inputs?.city, market: asset.inputs?.submarket } : null); return at ? compsNear(at, firmComps) : []; }, [row, asset, firmComps]);
  const build = (type) => (acq
    ? buildAcquisitionMemo({ type, row, uw, fundName, impact, comps, photos: photos.length, today: todayISO })
    : buildDispositionMemo({ type, deal: asset, sale, fundDeals: fundDeals.filter((d) => d.inputs?.fundName === fundName), terms: funds[fundName] ? { ...DEFAULT_FUND_TERMS, ...funds[fundName], name: fundName } : null, fundName, comps, photos: photos.length, today: todayISO }));
  const built = useMemo(() => (memo && holder ? build(memo.type) : null), [memo?.type, holder, uw, asset, impact, comps, photos.length, todayISO]); // eslint-disable-line react-hooks/exhaustive-deps
  const view = memo && built ? memoView(memo, built) : null;
  const cmp = useMemo(() => (acq && uw?.quick ? compareQuotes(uw.quick, quotesOf(row)) : { rows: [], suggested: null, reason: "" }), [acq, uw, row]);

  if (!holder) return <section className="space-y-3"><button type="button" className={btn} onClick={onBack}>← Back</button><p className="text-sm text-gray-600" data-testid="memo-missing">That deal is no longer here.</p></section>;

  const name = acq ? row.name : asset.inputs?.propertyName ?? "Asset";
  const save = (fn) => (acq ? onRow(row.id, fn) : onSale(asset.id, sale.id, fn));
  const saveMemo = (m) => save((h) => upsertMemo(h, m));
  const create = (type) => { const m = makeMemo(type, { today: todayISO, by: email ?? "" }); saveMemo(m); setOpenId(m.id); };
  const issue = () => {
    if (!memo || !view) return;
    saveMemo(issueMemo(memo, { ...view, heading: view.heading, subheading: view.subheading, asOf: todayISO }, { today: todayISO, by: email ?? "" }));
    setNote("Issued. This memo is now a record: it stays as it reads today.");
  };
  // The committee's decision. A Final memo that is approved fills the Closing Calendar's IC approval date when it is blank.
  const decide = (d) => {
    const next = setDecision(memo, { ...d, by: email ?? "" });
    const fills = MEMO_TYPES[memo.type].stage === "final" && d.result !== "declined" && d.date;
    save((h) => {
      let out = upsertMemo(h, next);
      if (fills && acq && !out.icApproval) out = { ...out, icApproval: d.date };
      if (fills && !acq && !out.contract?.icApproval) out = { ...out, contract: { ...(out.contract ?? {}), icApproval: d.date } };
      return out;
    });
  };
  const fileName = () => `${safeFileName(name)}-${memo.type.replace("_", "-")}-ic-memo-v${versionOf(holder, memo)}`;
  const exportPdf = async () => {
    setBusy("pdf");
    try {
      const paths = photos.map((p) => p.path).filter((p) => signedIn || isSamplePath(p));
      let imgs = [];
      try { const links = paths.length ? await assetFileLinks(paths) : {}; imgs = await Promise.all(photos.map(async (p) => ({ caption: p.caption, img: links[p.path] ? await imageDataUrl(links[p.path]).catch(() => null) : null }))); } catch { imgs = []; }
      const { icMemoPdf } = await import("@/lib/icMemoPdf");
      downloadBlob(await icMemoPdf(view, memo, { version: versionOf(holder, memo), photos: imgs }), `${fileName()}.pdf`);
    } finally { setBusy(""); }
  };
  const exportWord = async () => { const { memoDocx } = await import("@/lib/icMemoDocx"); downloadBlob(memoDocx(view, memo, { version: versionOf(holder, memo) }), `${fileName()}.docx`); };
  const addPictures = async (files) => {
    if (!mediaDeal || !workspaceId) { setNote("Sign in to your firm's data to add pictures."); return; }
    setBusy("photos");
    try {
      const added = [];
      for (const f of files) { const bad = checkAssetFile(f); if (bad) { setNote(bad); continue; } added.push({ path: await uploadAssetFile(workspaceId, mediaDeal.id, "photos", f), name: f.name, caption: "" }); }
      if (added.length) onDealInputs(mediaDeal.id, (inputs) => ({ ...inputs, assetMedia: addPhotos(mediaOf(inputs), added, { date: todayISO }) }));
    } catch (e) { setNote(`The pictures couldn't be added: ${e.message}`); } finally { setBusy(""); }
  };

  return (
    <section className="space-y-4 text-gray-900" data-testid="ic-memo-page">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <button type="button" className="text-xs font-medium text-blue-700 hover:underline" onClick={onBack} data-testid="memo-back">← Back to {acq ? "Pipeline" : "Assets for Sale"}</button>
          <h2 className="text-[22px] leading-7 font-semibold">IC memos · {name}</h2>
          <p className="text-xs text-gray-600">{acq ? "A purchase" : "A sale"}{fundName ? ` in ${fundName}` : ""}. A memo is built from the deal as it stands; issuing it freezes it.</p>
        </div>
        {canEdit && <div className="flex flex-wrap gap-2">{memoTypesFor(acq ? "acq" : "disp").map((t) => <button key={t} type="button" className={primary} data-testid={`memo-new-${t}`} onClick={() => create(t)}>New {memoTitle(t).replace(" IC Memo", "")} memo</button>)}</div>}
      </div>
      {acq && !uw && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn" data-testid="memo-no-uw">This deal has not been underwritten yet. Underwrite it first (Pipeline, Underwrite): the memo&apos;s figures come from the Underwriter.</p>}
      {/* 1.2.23 (user, 12/1: "The top of the page is action oriented. Should focus the user on tasks that need to get done. The bottom is information in the memo."):
          everything to do is here, above the memo; the memo below is for reading. */}
      <section className="space-y-3 rounded-xl border-2 border-blue-700 bg-white p-3 sm:p-4" data-testid="memo-todo">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div><h3 className="text-base font-semibold">To do</h3><p className="text-sm text-gray-700">What this memo needs before it goes to the committee. The memo itself is below.</p></div>
          {memos.length > 0 && (
            <label className="flex min-w-0 max-w-full items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-600 max-sm:w-full">Memo
              <select data-view aria-label="Memo" value={memo?.id ?? ""} onChange={(e) => { setOpenId(e.target.value); setNote(""); }} className="h-9 min-w-0 max-w-full flex-1 rounded-md border border-gray-300 px-2 text-sm font-normal normal-case tracking-normal text-gray-900" data-testid="memo-pick">
                {memos.map((m) => <option key={m.id} value={m.id}>{memoTitle(m.type)} · version {versionOf(holder, m)} · {m.status === "issued" ? `Issued ${usDate(m.issuedAt)}` : `Draft, started ${usDate(m.createdAt)}`}{m.decision ? ` · ${decisionLabel(m.decision.result)}` : ""}</option>)}
              </select>
            </label>
          )}
        </div>
        {acq && uw && <LoanQuotes quotes={quotesOf(row)} cmp={cmp} canEdit={canEdit} onChange={(list) => onRow(row.id, (h) => ({ ...h, loanQuotes: list }))} />}
        {!memos.length && <p className="rounded-lg border border-dashed border-gray-300 p-4 text-center text-sm text-gray-700" data-testid="memo-none">No memo yet. {canEdit ? "Start one with a New memo button above." : ""}</p>}
        {memo && view && (
          <>
            {view.open.length > 0 && (
              <div className="mt-3 rounded-lg bg-warn-soft px-3 py-2" data-testid="memo-open">
                <p className="text-sm font-semibold text-warn">Finish these sections ({view.open.length} not finalized)</p>
                <ul className="mt-0.5 list-disc pl-4 text-xs text-amber-900">{view.open.map((s) => <li key={s.key}><button type="button" className="font-semibold underline" onClick={() => document.querySelector(`[data-testid="memo-section"][data-key="${s.key}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" })}>{s.title}</button>: {s.open}</li>)}</ul>
              </div>
            )}
            {/* 1.3.1: the approvals given on this deal's or sale's workflow, with name, date and note. */}
            {approvalsFor && holder ? approvalsFor({ kind: acq ? "deal" : "sale", id: holder.id }) : null}
            {memo.status === "issued" && (
              <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2.5" data-testid="memo-decision">
                <p className="text-sm font-semibold">{memo.decision ? "The committee&apos;s decision" : "Record the committee&apos;s decision"}{memo.decision ? `: ${decisionLabel(memo.decision.result)}${memo.decision.date ? `, ${usDate(memo.decision.date)}` : ""}` : ""}</p>
                {memo.decision?.conditions && <p className="text-sm text-gray-700">Conditions: {memo.decision.conditions}</p>}
                {canEdit && (
                  <form className="mt-1.5 grid gap-2 sm:grid-cols-[auto_auto_1fr_auto]" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); decide({ result: f.get("result"), date: f.get("date"), conditions: f.get("conditions") }); }}>
                    <select name="result" aria-label="Decision" defaultValue={memo.decision?.result ?? "approved"} className={inp}>{DECISIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                    <input name="date" type="date" aria-label="Decision date" defaultValue={memo.decision?.date ?? todayISO} className={inp} />
                    <input name="conditions" aria-label="Conditions" placeholder="Conditions, if any" defaultValue={memo.decision?.conditions ?? ""} className={inp} />
                    <button type="submit" className={primary} data-testid="memo-decide">Record</button>
                  </form>
                )}
              </div>
            )}
            {memo.status !== "issued" && view.open.length === 0 && <p className="rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-900" data-testid="memo-ready">Every section is finalized. This memo is ready to issue.</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" className={btn} onClick={exportPdf} disabled={busy === "pdf"} data-testid="memo-pdf">{busy === "pdf" ? "Making the PDF…" : "PDF"}</button>
              <button type="button" className={btn} onClick={exportWord} data-testid="memo-word">Word</button>
              {canEdit && memo.status !== "issued" && <button type="button" className={primary} onClick={issue} data-testid="memo-issue">Issue this memo</button>}
              {canEdit && memo.status !== "issued" && <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => { save((h) => removeMemo(h, memo.id)); setOpenId(null); }} data-testid="memo-delete">Delete draft</button>}
              {canEdit && mediaDeal && memo.status !== "issued" && <label className={`upload-btn ${btn} cursor-pointer`}>{busy === "photos" ? "Adding…" : "Upload pictures"}<input type="file" accept="image/*" multiple className="sr-only" aria-label="Add pictures" onChange={(e) => { addPictures([...e.target.files]); e.target.value = ""; }} /></label>}
            </div>
            {note && <p className="mt-2 rounded bg-gray-50 px-2 py-1.5 text-xs text-gray-900" data-testid="memo-note">{note}</p>}
          </>
        )}
      </section>

      {memo && view && (
        <article className="rounded-xl border border-gray-300 bg-white p-3 shadow-sm sm:p-6" data-testid="memo">
          <header className="border-b-2 border-ink pb-2">
            <h1 className="text-2xl font-bold leading-8 text-ink sm:text-[28px]" data-testid="memo-heading">{view.heading}</h1>
            <p className="text-base font-medium">{view.subheading}</p>
            <p className="text-xs text-gray-500">{memo.status === "issued" ? `Issued ${usDate(memo.issuedAt)}${memo.issuedBy ? ` by ${memo.issuedBy}` : ""}` : `Draft as of ${usDate(view.asOf)}`} · version {versionOf(holder, memo)}</p>
          </header>
          {memo.status !== "issued" && memo.off.length > 0 && <p className="mt-2 text-xs text-gray-600" data-testid="memo-off">Left out: {built.sections.filter((s) => memo.off.includes(s.key)).map((s) => <button key={s.key} type="button" className="mr-2 font-medium text-blue-700 underline" onClick={() => saveMemo(toggleSection(memo, s.key))}>{s.title} (put back)</button>)}</p>}
          {view.sections.map((s, i) => (
            <section key={s.key} className="mt-5" data-testid="memo-section" data-key={s.key} data-status={s.status}>
              <h2 className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-1 text-base font-semibold text-ink">
                {i + 1}. {s.title}
                {s.status === "open" && <span className="rounded-full bg-warn-soft px-2 text-xs font-medium text-warn" data-testid="memo-not-final">Not finalized</span>}
                {canEdit && memo.status !== "issued" && <button type="button" className="ml-auto text-xs font-normal text-gray-500 hover:underline" aria-label={`Leave out ${s.title}`} onClick={() => saveMemo(toggleSection(memo, s.key))}>Leave out</button>}
              </h2>
              <div className="mt-2 space-y-2">{s.blocks.map((b, bi) => <Block key={bi} b={b} memo={memo} sectionKey={s.key} canEdit={canEdit} photos={photos} signedIn={signedIn} onText={(k, v) => saveMemo(v == null ? { ...memo, text: Object.fromEntries(Object.entries(memo.text).filter(([x]) => x !== k)) } : setMemoText(memo, k, v))} />)}</div>
            </section>
          ))}
        </article>
      )}
    </section>
  );
}
