"use client";
// 1.2.41: a rent roll uploaded as a PDF is read in the app (mockup docs/mockups/leaseread_1241_C.png, confirmed by
// the user on 12/3). The PDF is filed in the asset's documents as a Rent roll, read by the function that answers
// Chat (lib/loanRead.js readDocument, doc_type "rent_roll"), and set against the rent roll the asset holds with the
// Document Library's own comparison (lib/dealDocApply.js rentRollDiff). The person ticks the units to take; only
// those are changed or added (applyRentRollPicked). Nothing is removed, and nothing changes before Apply.
import { useEffect, useMemo, useRef, useState } from "react";
import { createDealDoc, saveDealAbstract, updateDealDoc } from "@/lib/dealDocs";
import { readDocument } from "@/lib/loanRead";
import { applyRentRollPicked, rentRollDiff } from "@/lib/dealDocApply";
import { showValue } from "@/lib/leaseApply";
import { VIEWER_LINE } from "@/lib/leaseRead";
import { usDate } from "@/lib/format";
import Fold from "@/components/Fold";

const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40";
const key = (name) => String(name).trim().toLowerCase();
const KIND = { squareFeet: "number", currentRentPSF: "money", annualEscalationPct: "pct" };
const shown = (x, v) => (x.field === "leaseStatus" ? (v === "occupied" ? "Occupied" : "Vacant") : v === "" || v == null ? "none" : x.field === "leaseEnd" ? usDate(v) : showValue(KIND[x.field] ?? "text", v));

export default function RentRollRead({ file, workspaceId, dealId, email = "", units = [], inputs = {}, newUnit, viewer = false, onApply, onClose }) {
  const [step, setStep] = useState(viewer ? "viewer" : "filing"); // filing | reading | review | done | error | viewer
  const [note, setNote] = useState("");
  const [doc, setDoc] = useState(null);
  const [abs, setAbs] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const started = useRef(false);
  const make = useMemo(() => (name, sf) => newUnit(name, sf, inputs), [newUnit, inputs]);
  const diff = useMemo(() => (abs ? rentRollDiff(abs, units, inputs, make) : null), [abs, units, inputs, make]);

  useEffect(() => {
    if (viewer || started.current) return;
    started.current = true;
    (async () => {
      try {
        if (!workspaceId) throw { message: "Sign in to your firm to have a PDF rent roll read. An Excel or CSV rent roll can be uploaded without it." };
        const d = await createDealDoc(workspaceId, { dealId, fundName: inputs.fundName ?? "", docType: "rent_roll", title: file.name.replace(/\.pdf$/i, ""), files: [file] }, email);
        setDoc(d); setStep("reading");
        const out = await readDocument(workspaceId, d, "rent_roll");
        try { await saveDealAbstract(d.id, out.abstract); } catch { /* the reading is still shown; the document is filed without it */ }
        const df = rentRollDiff(out.abstract, units, inputs, make);
        setPicked(new Set([...df.changed.map((c) => key(c.unit.name)), ...df.added.map((u) => key(u.name))]));
        setAbs(out.abstract); setStep("review");
      } catch (e) {
        setNote(e?.message || "The rent roll could not be read just now. Try again."); setStep("error");
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (name) => setPicked((p) => { const n = new Set(p); if (n.has(key(name))) n.delete(key(name)); else n.add(key(name)); return n; });
  const apply = async () => {
    const r = applyRentRollPicked(abs, units, inputs, make, picked);
    onApply(r.units, r.entries);
    setStep("done"); setNote(`${picked.size} change${picked.size === 1 ? "" : "s"} applied to the rent roll.`);
    if (doc) { try { const now = new Date().toISOString(); await updateDealDoc(doc.id, { status: "applied", applied_at: now, applied_by_email: email || null, applied_fields: { units: { at: now, by: email || null } } }); } catch { /* the rent roll is changed; the document keeps its earlier status */ } }
  };
  const Tick = ({ name }) => <input type="checkbox" checked={picked.has(key(name))} onChange={() => toggle(name)} aria-label={`Take unit ${name}`} className="h-4 w-4 rounded border-gray-300 text-blue-600" />;

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 text-xs" data-testid="rr-read" data-step={step}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-gray-800" data-testid="rr-read-title">{step === "review" && abs ? `Rent roll read: ${(abs.units ?? []).length} unit${(abs.units ?? []).length === 1 ? "" : "s"}` : `Rent roll PDF: ${file.name}`}</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="text-base leading-none text-gray-400 hover:text-gray-700">×</button>
      </div>
      {step === "viewer" && <p className="mt-1 text-gray-600" data-testid="rr-read-viewer">{VIEWER_LINE}</p>}
      {(step === "filing" || step === "reading") && (
        <div className="mt-2" role="status" data-testid="rr-read-progress">
          <div className="h-1.5 overflow-hidden rounded-full bg-gray-200"><div className="h-1.5 rounded-full bg-primary transition-all" style={{ width: step === "filing" ? "15%" : "60%" }} /></div>
          <p className="mt-1 text-gray-600">{step === "filing" ? "Filing the PDF in this asset's documents…" : "Reading the rent roll… about a minute. Nothing changes until you choose."}</p>
        </div>
      )}
      {step === "error" && <p className="mt-1.5 rounded bg-amber-50 px-2 py-1 text-amber-900" role="alert" data-testid="rr-read-note">{note}{doc ? " The PDF is filed in this asset's documents." : ""}</p>}
      {step === "done" && <p className="mt-1.5 rounded bg-pos-soft px-2 py-1 text-pos" data-testid="rr-read-done">{note} The PDF is filed in this asset&apos;s documents.</p>}
      {step === "review" && diff && (
        <div className="mt-1 space-y-2">
          <p className="text-gray-600" data-testid="rr-read-counts">{diff.unchanged} match · {diff.changed.length} changed · {diff.added.length} new{diff.removed.length ? ` · ${diff.removed.length} here but not in the PDF` : ""}. Tick what to apply.</p>
          {diff.changed.map((c) => (
            <label key={c.unit.id} className="block cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-2" data-testid="rr-read-changed">
              <span className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Tick name={c.unit.name} />Unit {c.unit.name}</span><span className="rounded-full bg-warn-soft px-2 font-semibold text-amber-900">Changed</span></span>
              <span className="mt-1 block text-gray-700">{c.diffs.map((x, i) => <span key={x.field}>{i > 0 && " · "}{x.label} <s className="text-gray-400">{shown(x, x.from)}</s> → <b>{shown(x, x.to)}</b></span>)}</span>
            </label>
          ))}
          {diff.added.map((u) => (
            <label key={u.name} className="block cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-2" data-testid="rr-read-added">
              <span className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Tick name={u.name} />Unit {u.name}</span><span className="rounded-full bg-blue-50 px-2 font-semibold text-blue-700">New</span></span>
              <span className="mt-1 block text-gray-700">{[u.tenantName || "Vacant", `${Number(u.squareFeet || 0).toLocaleString("en-US")} SF`, u.leaseStatus === "occupied" && u.currentRentPSF ? `${showValue("money", u.currentRentPSF)} / SF` : "", u.leaseEnd ? `to ${usDate(u.leaseEnd)}` : ""].filter(Boolean).join(" · ")}</span>
            </label>
          ))}
          {diff.removed.length > 0 && <p className="text-amber-800" data-testid="rr-read-removed">Here but not in the PDF (left as they are): {diff.removed.map((u) => u.name).join(", ")}</p>}
          {diff.unchanged > 0 && <Fold testId="rr-read-same" title={`${diff.unchanged} unit${diff.unchanged === 1 ? "" : "s"} that match`} summary="Nothing to change"><p className="text-xs text-gray-600">The unit, tenant, size, rent and lease end in the PDF agree with the rent roll.</p></Fold>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!picked.size} onClick={apply} data-testid="rr-read-apply" className={`${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`}>Apply {picked.size} change{picked.size === 1 ? "" : "s"}</button>
            <button type="button" onClick={onClose} className={`${btn} border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
