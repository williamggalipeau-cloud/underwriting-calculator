"use client";
// 1.2.21 (user, 12/1: "There needs to be easier way to setup a loan"; mockup
// docs/mockups/loansetup_1221_*, "all confirmed"). Loan setup, on the Debt tab
// and on the Underwriter. Three ways in:
//   1. From a document: a term sheet or loan agreement is uploaded HERE, read
//      in the app, and each term is shown beside what is held, with the words
//      and page it was read from. Nothing changes until the person confirms.
//      The file is put in Documents by itself.
//   2. By hand: the loan's terms in one form (they are no longer in the
//      asset's general inputs).
//   3. A refinance: a new loan from a date. The first loan is kept; the payoff,
//      the prepayment cost, the closing costs and the net proceeds are shown.
// On the Underwriter (a deal being priced) only the first applies: the terms
// read go to the Underwriter's own loan fields.
import { useCallback, useEffect, useMemo, useState } from "react";
import { money, pct, usDate } from "@/lib/format";
import { underwrite } from "@/lib/calculations";
import { TYPE } from "@/lib/dealDocTypes";
import { applyDoc, compareDoc } from "@/lib/dealDocApply";
import { createDealDoc, listDealDocs, saveDealAbstract, updateDealDoc } from "@/lib/dealDocs";
import { READABLE, readLoanDocument, readWords } from "@/lib/loanRead";
import { applyQuickRows, evidenceOf, quickLoanRows, refinanceFromAbstract, refinanceSources } from "@/lib/loanTerms";
import { BLANK_REFINANCE, REFI_STATUSES, loanHistory, refinancePreview } from "@/lib/refinance";
import DealInputsPanel from "@/components/DealInputs";

const btn = "h-10 rounded-lg border px-3 text-xs font-medium disabled:opacity-50";
const primary = `${btn} border-blue-600 bg-blue-600 text-white`;
const plain = `${btn} border-gray-300 bg-white text-gray-800`;
const input = "h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm";
const show = (kind, v) => {
  if (v == null || v === "" || (typeof v === "number" && !isFinite(v))) return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (kind === "money") return `$${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (kind === "pct") return `${Number(v).toFixed(2)}%`;
  if (typeof v === "object") return JSON.stringify(v).slice(0, 60);
  return String(v);
};
const Num = ({ label, value, onChange, testid, step = "any", disabled }) => (
  <label className="block text-xs font-medium text-gray-600">{label}
    <input type="number" inputMode="decimal" step={step} className={`${input} mt-1`} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} data-testid={testid} />
  </label>
);

// The terms read from a document, beside what is held, with a tick box each.
function ReadRows({ rows, ticked, toggle, nowLabel }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white" data-testid="loan-read-rows">
      <table className="w-full text-xs">
        <thead className="bg-gray-50 text-gray-500"><tr><th className="w-8" /><th className="px-2 py-1.5 text-left font-medium">Term</th><th className="px-2 py-1.5 text-left font-medium">{nowLabel}</th><th className="px-2 py-1.5 text-left font-medium">Document</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`border-t border-gray-100 align-top ${r.differs ? "" : "text-gray-500"}`} data-testid={`loan-read-row-${r.docKey}`}>
              <td className="px-2 py-1.5 text-center"><input type="checkbox" className="h-4 w-4" checked={ticked.has(r.key)} disabled={!r.differs} onChange={() => toggle(r.key)} aria-label={`Use ${r.label}`} /></td>
              <td className="px-2 py-1.5 font-medium">{r.label}</td>
              <td className="px-2 py-1.5">{show(r.kind, r.appValue)}</td>
              <td className="px-2 py-1.5">
                {show(r.kind, r.docValue)}{!r.differs && <span className="ml-1">same</span>}
                {r.note && <p className="text-gray-500">{r.note}</p>}
                {r.quote && <p className="mt-0.5 text-gray-500" data-testid={`loan-read-quote-${r.docKey}`}>&ldquo;{r.quote.length > 140 ? `${r.quote.slice(0, 140)}…` : r.quote}&rdquo;{r.page ? ` (page ${r.page})` : ""}</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function LoanSetup({ variant = "asset", inputs, results = null, quick = null, onQuickChange = null, workspaceId = null, dealId = null, email = null, canEdit = false, phone = null, gate = null, onChange = null, onApplyDeal = null, fundNames = [], fundTerms = null, todayISO = "", onOpenDocuments = null }) {
  const asset = variant === "asset";
  const [mode, setMode] = useState(null); // null | "doc" | "hand" | "refi"
  const [docs, setDocs] = useState([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [docType, setDocType] = useState("loan_term_sheet");
  const [target, setTarget] = useState("loan"); // "loan" | "refi": what the document is for
  const [reading, setReading] = useState(null); // { doc, problems }
  const [ticked, setTicked] = useState(new Set());
  const [draft, setDraft] = useState(null); // the refinance form
  const [sources, setSources] = useState([]);
  const [unlocked, setUnlocked] = useState(false);

  const canRead = !!workspaceId && !!dealId && (!gate || gate.allowed);
  const whyNot = !workspaceId ? "Sign in to your firm to have a document read here. You can still type the terms in." : gate && !gate.allowed ? readWords(gate.reason) || "Reading documents in the app is not available to you. You can still type the terms in." : "";
  const refresh = useCallback(async () => {
    if (!workspaceId || !dealId) { setDocs([]); return; }
    try { setDocs((await listDealDocs(workspaceId)).filter((d) => d.deal_id === dealId && READABLE.includes(d.doc_type))); } catch { setDocs([]); }
  }, [workspaceId, dealId]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { setMode(null); setReading(null); setDraft(null); setError(""); setDone(""); }, [dealId]);

  const history = useMemo(() => (asset ? loanHistory(inputs, results, todayISO) : []), [asset, inputs, results, todayISO]);
  const saved = inputs?.refinance ?? null;
  const rows = useMemo(() => {
    if (!reading) return [];
    if (!asset) return quickLoanRows(reading.doc.abstract, reading.doc.doc_type, quick ?? {});
    return compareDoc(reading.doc, { inputs: inputs ?? {} }).map((r) => ({ ...r, ...(evidenceOf(reading.doc.abstract, r.docKey) ?? { quote: "", page: null }) }));
  }, [reading, asset, inputs, quick]);
  const toggle = (k) => setTicked((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  // What a read document leads to: the terms to tick (the asset's loan, or the Underwriter's), or the new loan's form.
  const present = (doc, problems = []) => {
    if (asset && target === "refi") {
      setDraft(refinanceFromAbstract(doc.abstract, doc.doc_type, doc.id));
      setSources(refinanceSources(doc.abstract, doc.doc_type));
      setReading(null); setMode("refi"); setUnlocked(true);
      return;
    }
    const all = asset ? compareDoc(doc, { inputs: inputs ?? {} }) : quickLoanRows(doc.abstract, doc.doc_type, quick ?? {});
    setTicked(new Set(all.filter((r) => r.differs).map((r) => r.key)));
    setReading({ doc, problems });
  };
  const readDoc = async (doc) => {
    setError(""); setDone(""); setBusy(`Reading ${doc.title || "the document"}… this can take a minute.`);
    try {
      const res = await readLoanDocument(workspaceId, doc);
      await saveDealAbstract(doc.id, res.abstract);
      present({ ...doc, abstract: res.abstract, status: doc.status === "applied" ? "applied" : "abstracted" }, res.problems);
      refresh();
    } catch (e) { setError(e?.message || "The document could not be read just now. Try again."); }
    finally { setBusy(""); }
  };
  const upload = async (file) => {
    if (!file) return;
    setError(""); setDone(""); setBusy("Putting the file in Documents…");
    let doc = null;
    try { doc = await createDealDoc(workspaceId, { dealId, fundName: inputs?.fundName ?? "", docType, title: file.name.replace(/\.pdf$/i, ""), files: [file] }, email); }
    catch (e) { setError(e?.message || "The file could not be uploaded."); setBusy(""); return; }
    await refresh();
    await readDoc(doc);
  };
  const useTicked = async () => {
    const keys = [...ticked].filter((k) => rows.find((r) => r.key === k)?.differs);
    if (!keys.length || !reading) return;
    setError(""); setBusy("Saving…");
    try {
      const doc = reading.doc;
      if (asset) {
        const res = applyDoc(doc, keys, { inputs: inputs ?? {} });
        if (!onApplyDeal?.(dealId, () => res.inputs, res.entries, `Loan setup, from ${TYPE[doc.doc_type]?.label ?? "document"}${doc.title ? ` (${doc.title})` : ""}`)) throw new Error("The loan could not be changed: unlock the asset and try again.");
        const now = new Date().toISOString(), applied = { ...(doc.applied_fields ?? {}) };
        for (const k of keys) applied[k] = { at: now, by: email ?? null };
        await updateDealDoc(doc.id, { status: "applied", applied_at: now, applied_by_email: email ?? null, applied_fields: applied });
      } else onQuickChange?.(applyQuickRows(quick ?? {}, rows, keys));
      setDone(`${keys.length} term${keys.length === 1 ? "" : "s"} taken from ${doc.title || "the document"}. The file is in Documents.`);
      setReading(null); setMode(null); refresh();
    } catch (e) { setError(e?.message || String(e)); }
    finally { setBusy(""); }
  };

  // ── The refinance ──
  const openRefi = () => { setDraft(saved ? { ...BLANK_REFINANCE, ...saved } : { ...BLANK_REFINANCE }); setSources([]); setUnlocked(!saved || saved.status !== "closed"); setMode("refi"); setError(""); setDone(""); };
  const preview = useMemo(() => (mode === "refi" && draft && inputs ? refinancePreview(inputs, draft, underwrite) : null), [mode, draft, inputs]);
  const setD = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const writeRefi = (next, what) => {
    const entries = [{ key: "refinance", field: "Refinance (a new loan)", from: saved ? `${money(saved.loanAmount)} ${saved.status}` : undefined, to: next ? `${money(next.loanAmount)} ${next.status}` : "removed" }];
    const ok = onApplyDeal ? onApplyDeal(dealId, (inp) => ({ ...inp, refinance: next }), entries, "Loan setup") : (onChange?.({ ...inputs, refinance: next }), true);
    if (!ok) { setError("The loan could not be changed: unlock the asset and try again."); return; }
    setDone(what); setMode(null); setDraft(null);
  };
  const locked = !canEdit;
  const refiFixed = !!draft && draft.status === "closed" && !unlocked;

  return (
    <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4" data-testid="loan-setup">
      <h3 className="text-sm font-semibold text-gray-900">{asset ? "New Loan Setup" : "Set up the loan from a term sheet"}</h3>
      {asset ? (
        <p className="mt-0.5 text-xs text-gray-600" data-testid="loan-setup-now">{Number(results?.debt?.loanAmount) > 0 ? "This asset's loan, and any refinance. Everything on this tab, the cash flow and the returns are worked out from the loan in force on each date." : "This asset has no loan yet. Set one up here: everything on this tab is worked out from it."}</p>
      ) : (
        <p className="mt-0.5 text-xs text-gray-600" data-testid="loan-setup-now">Upload the lender&apos;s term sheet: Baywise reads it, shows each term beside the Underwriter&apos;s, and files it in Documents. Or type the terms under Debt below.</p>
      )}

      {asset && (
        <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white" data-testid="loan-history">
          <table className="card-list w-full text-xs">
            <thead className="bg-gray-50 text-gray-500"><tr>{["Loan", "Lender", "From", "Amount", "Rate", "Term", "Status"].map((h) => <th key={h} className="px-2 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {history.map((l) => (
                <tr key={l.which} className="border-t border-gray-100 align-top" data-testid={`loan-history-${l.which}`}>
                  <td data-card="title" className="px-2 py-1.5 font-medium">{l.label}</td><td data-card="Lender" className="px-2 py-1.5">{l.lender || "—"}</td><td data-card="From" className="px-2 py-1.5">{l.start ? usDate(l.start) : l.year ? `End of year ${l.year}` : "—"}</td>
                  <td data-card="Amount" className="px-2 py-1.5">{money(l.loanAmount)}</td><td data-card="Rate" className="px-2 py-1.5">{l.rateText}</td><td data-card="Term" className="px-2 py-1.5">{l.termYears ? `${l.termYears} yrs` : "—"}</td><td data-card="chip" className="px-2 py-1.5">{l.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {history[1] && (
            <p className="border-t border-gray-100 px-2 py-1.5 text-xs text-gray-700" data-testid="loan-history-proceeds">
              At the refinance: new loan {money(history[1].loanAmount)}, less the first loan paid off {money(history[1].payoff)}, prepayment cost {money(history[1].prepayCost)} and closing costs {money(history[1].closingCosts)} = <span className="font-semibold">{history[1].netProceeds >= 0 ? "net proceeds to equity" : "cash to pay in"} {money(Math.abs(history[1].netProceeds))}</span>.
            </p>
          )}
          {saved && !history[1] && <p className="border-t border-gray-100 px-2 py-1.5 text-xs text-amber-800" data-testid="loan-history-outside">A refinance is recorded, but it falls at or after the sale (end of year {inputs?.holdPeriodYears}), so the model does not use it.</p>}
        </div>
      )}

      {phone}
      <div data-edit className={`mt-3 grid gap-2 ${asset ? "sm:grid-cols-3" : ""}`}>
        <button type="button" className={mode === "doc" ? primary : plain} onClick={() => { setMode(mode === "doc" ? null : "doc"); setError(""); setDone(""); }} data-testid="loan-setup-doc">From a term sheet or loan agreement</button>
        {asset && <button type="button" className={mode === "hand" ? primary : plain} disabled={locked} onClick={() => { setMode(mode === "hand" ? null : "hand"); setReading(null); setError(""); setDone(""); }} data-testid="loan-setup-enter">Type the terms</button>}
        {asset && <button type="button" className={mode === "refi" ? primary : plain} disabled={locked && !saved} onClick={() => (mode === "refi" ? setMode(null) : openRefi())} data-testid="loan-setup-refi">{saved ? "The refinance" : "Refinance: a new loan"}</button>}
      </div>
      {busy && <p className="mt-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900" role="status" data-testid="loan-setup-busy">{busy}</p>}
      {error && <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert" data-testid="loan-setup-error">{error}</p>}
      {done && <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800" data-testid="loan-setup-done">{done}</p>}

      {mode === "doc" && (
        <div className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-white p-3" data-testid="loan-doc-panel">
          {whyNot ? <p className="text-xs text-amber-800" data-testid="loan-doc-why-not">{whyNot}{onOpenDocuments && workspaceId ? " A document can also be abstracted outside the app and pasted in on Documents." : ""}</p> : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs font-medium text-gray-600">What is it?
                  <select className={`${input} mt-1`} value={docType} onChange={(e) => setDocType(e.target.value)} data-testid="loan-doc-type">
                    <option value="loan_term_sheet">A term sheet or commitment</option><option value="loan">A signed loan agreement</option>
                  </select>
                </label>
                {asset && (
                  <label className="block text-xs font-medium text-gray-600">Which loan is it for?
                    <select className={`${input} mt-1`} value={target} onChange={(e) => setTarget(e.target.value)} data-testid="loan-doc-target">
                      <option value="loan">This asset&apos;s loan</option><option value="refi">A refinance (a new loan)</option>
                    </select>
                  </label>
                )}
              </div>
              {/* 1.2.22 (user, 12/1: "I had no idea that was file upload function"): a button that says what it does, not the browser's bare file box. */}
              <label className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 border-dashed px-3 py-2 text-sm font-semibold ${busy || locked ? "cursor-not-allowed border-gray-300 bg-gray-50 text-gray-400" : "cursor-pointer border-blue-400 bg-blue-50 text-blue-700 hover:bg-blue-100"}`} data-testid="loan-doc-upload">
                <span aria-hidden="true">⬆</span> Upload loan document
                <input type="file" accept="application/pdf" disabled={!!busy || locked} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; upload(f); }} data-testid="loan-doc-file" />
              </label>
              <p className="text-xs text-gray-500">Baywise reads it here and shows you each term before anything changes. The file is put in Documents by itself. Reading costs your firm a little each time and counts under the Chat spending limit.</p>
              {docs.length > 0 && (
                <div data-testid="loan-doc-held">
                  <p className="text-xs font-medium text-gray-600">Already in Documents for this {asset ? "asset" : "deal"}</p>
                  <ul className="mt-1 space-y-1">
                    {docs.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 px-2 py-1.5 text-xs">
                        <span>{d.title || TYPE[d.doc_type]?.label} <span className="text-gray-500">({TYPE[d.doc_type]?.label}{d.abstract ? ", read" : ", not read yet"})</span></span>
                        {d.abstract
                          ? <button type="button" className={plain} disabled={!!busy} onClick={() => { setError(""); setDone(""); present(d); }} data-testid={`loan-doc-review-${d.id}`}>Show its terms</button>
                          : <button type="button" className={plain} disabled={!!busy || locked} onClick={() => readDoc(d)} data-testid={`loan-doc-read-${d.id}`}>Read it</button>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          {reading && (
            <div className="space-y-2" data-testid="loan-read">
              <p className="text-xs font-semibold text-gray-900">{reading.doc.title || "The document"}: what it says, beside what {asset ? "this asset holds" : "the Underwriter holds"}</p>
              {reading.doc.abstract?.summary && <p className="text-xs text-gray-600">{reading.doc.abstract.summary}</p>}
              {reading.problems?.length > 0 && <p className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-800" data-testid="loan-read-problems">Check these against the document before using them: {reading.problems.slice(0, 4).join("; ")}{reading.problems.length > 4 ? `; and ${reading.problems.length - 4} more` : ""}.</p>}
              {rows.length ? <ReadRows rows={rows} ticked={ticked} toggle={toggle} nowLabel={asset ? "Held now" : "Underwriter now"} /> : <p className="text-xs text-gray-600" data-testid="loan-read-none">No loan terms were found in this document.</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={primary} disabled={!!busy || locked || ![...ticked].some((k) => rows.find((r) => r.key === k)?.differs)} onClick={useTicked} data-testid="loan-read-use">Use the {[...ticked].filter((k) => rows.find((r) => r.key === k)?.differs).length} ticked</button>
                <button type="button" className={plain} onClick={() => setReading(null)} data-testid="loan-read-cancel">Change nothing</button>
              </div>
              <p className="text-xs text-gray-500">Nothing has changed yet. Terms you leave unticked stay as they are.</p>
            </div>
          )}
        </div>
      )}

      {asset && mode === "hand" && (
        <div className="mt-3 rounded-xl border border-gray-200 bg-white p-3" data-testid="loan-hand-panel">
          <p className="mb-3 text-xs text-gray-600">The loan&apos;s terms, in a term sheet&apos;s order. Each change is saved as you make it and the tab below follows.</p>
          <fieldset disabled={locked} className="min-w-0"><DealInputsPanel inputs={inputs} onChange={onChange ?? (() => {})} fundNames={fundNames} fundTerms={fundTerms} section="financing" /></fieldset>
          <button type="button" className={`${plain} mt-3`} onClick={() => setMode(null)} data-testid="loan-hand-done">Done</button>
        </div>
      )}

      {asset && mode === "refi" && draft && (
        <div className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-white p-3" data-testid="loan-refi-panel">
          <p className="text-xs text-gray-600">A refinance is a new loan from a date. The first loan stays as it is and is paid off on that date. The model works in years, so the new loan takes over at the end of the hold year closest to the date.</p>
          {sources.length > 0 && (
            <ul className="space-y-0.5 rounded-lg border border-emerald-200 bg-emerald-50/50 px-2 py-1.5 text-xs text-gray-700" data-testid="loan-refi-sources">
              <li className="font-medium">Read from the document (check each, then save):</li>
              {sources.map((s) => <li key={s.field}>{s.label}: {s.value}{s.quote ? <span className="text-gray-500"> &ldquo;{s.quote.slice(0, 100)}&rdquo;{s.page ? ` (page ${s.page})` : ""}</span> : null}</li>)}
            </ul>
          )}
          {refiFixed && <p className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-xs text-gray-700" data-testid="loan-refi-closed">This refinance has closed, so it is the record. <button type="button" className="font-medium text-blue-700 underline" disabled={locked} onClick={() => setUnlocked(true)} data-testid="loan-refi-correct">Correct it</button></p>}
          <fieldset disabled={locked || refiFixed} className="grid min-w-0 gap-2 sm:grid-cols-3">
            <label className="block text-xs font-medium text-gray-600">Status
              <select className={`${input} mt-1`} value={draft.status} onChange={(e) => setD("status", e.target.value)} data-testid="refi-status">{REFI_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            {inputs?.acquisitionDate ? (
              <label className="block text-xs font-medium text-gray-600">Closing date
                <input type="date" className={`${input} mt-1`} value={draft.date ?? ""} onChange={(e) => setD("date", e.target.value)} data-testid="refi-date" />
              </label>
            ) : <Num label="Closes at the end of hold year" value={draft.year} onChange={(v) => setD("year", v)} testid="refi-year" step="1" />}
            <label className="block text-xs font-medium text-gray-600">Lender
              <input type="text" className={`${input} mt-1`} value={draft.lender ?? ""} onChange={(e) => setD("lender", e.target.value)} data-testid="refi-lender" />
            </label>
            <Num label="New loan amount ($)" value={draft.loanAmount} onChange={(v) => setD("loanAmount", v)} testid="refi-amount" />
            <label className="block text-xs font-medium text-gray-600">Rate
              <select className={`${input} mt-1`} value={draft.floatingRate ? "floating" : "fixed"} onChange={(e) => setD("floatingRate", e.target.value === "floating")} data-testid="refi-rate-type"><option value="fixed">Fixed</option><option value="floating">Floating (SOFR + spread)</option></select>
            </label>
            {draft.floatingRate ? <Num label="Spread over SOFR (%)" value={draft.spreadPct} onChange={(v) => setD("spreadPct", v)} testid="refi-spread" /> : <Num label="Fixed rate (%)" value={draft.interestRatePct} onChange={(v) => setD("interestRatePct", v)} testid="refi-rate" />}
            <Num label="Term (years)" value={draft.termYears} onChange={(v) => setD("termYears", v)} testid="refi-term" />
            <Num label="Interest-only years" value={draft.ioYears} onChange={(v) => setD("ioYears", v)} testid="refi-io" />
            <Num label="Amortization (years; 0 is interest only)" value={draft.amortizationYears} onChange={(v) => setD("amortizationYears", v)} testid="refi-amort" />
            <Num label="Prepayment cost on the first loan ($)" value={draft.prepayCost} onChange={(v) => setD("prepayCost", v)} testid="refi-prepay" />
            <Num label="Closing costs of the new loan ($)" value={draft.closingCosts} onChange={(v) => setD("closingCosts", v)} testid="refi-costs" />
            <label className="block text-xs font-medium text-gray-600 sm:col-span-3">Note
              <input type="text" className={`${input} mt-1`} value={draft.note ?? ""} onChange={(e) => setD("note", e.target.value)} data-testid="refi-note" />
            </label>
          </fieldset>
          {preview && (preview.ok ? (
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-800" data-testid="refi-preview">
              <p>At the end of year {preview.year}: new loan <span data-testid="refi-preview-new">{money(preview.newLoan)}</span>, less the first loan paid off <span data-testid="refi-preview-payoff">{money(preview.payoff)}</span>, prepayment cost {money(preview.prepayCost)} and closing costs {money(preview.closingCosts)}.</p>
              <p className="mt-0.5 font-semibold" data-testid="refi-preview-net">{preview.netProceeds >= 0 ? "Net proceeds to equity" : "Cash to pay in"}: {money(Math.abs(preview.netProceeds))}</p>
              <p className="mt-0.5">IRR {pct(preview.irrBefore, 1)} without it, <span data-testid="refi-preview-irr">{pct(preview.irrAfter, 1)}</span> with it. Loan payments the year after: {money(preview.dsBefore)} without it, {money(preview.dsAfter)} with it.</p>
            </div>
          ) : <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800" data-testid="refi-preview-why">{preview.why}</p>)}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} disabled={locked || refiFixed || !preview?.ok} onClick={() => writeRefi({ ...draft }, draft.status === "closed" ? "The refinance is recorded as closed. The Debt tab, the cash flow and the returns now follow it." : "The planned refinance is saved. The Debt tab, the cash flow and the returns now follow it.")} data-testid="refi-save">{saved ? "Save the changes" : "Save the refinance"}</button>
            {saved && <button type="button" className={`${btn} border-red-300 bg-white text-red-700`} disabled={locked || refiFixed} onClick={() => writeRefi(null, "The refinance has been removed. The first loan runs to the sale again.")} data-testid="refi-remove">Remove it</button>}
            <button type="button" className={plain} onClick={() => { setMode(null); setDraft(null); }} data-testid="refi-cancel">Change nothing</button>
          </div>
        </div>
      )}
      {asset && <p className="mt-2 text-xs text-gray-500" data-testid="loan-setup-note">An asset holds one loan at a time. A second loan alongside the first (mezzanine) is not modelled yet.</p>}
    </section>
  );
}
