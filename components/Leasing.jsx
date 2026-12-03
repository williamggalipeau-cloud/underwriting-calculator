"use client";

// Phase R: Leasing tab (Asset Management, after Leases). Leasing Pipeline
// and Rent Comps for one asset, with a whole-fund view of the pipeline.
// Data lives on each asset (inputs.leasing); onUpdate(dealId, fn) edits it.
import HowThisWorks from "@/components/HowThisWorks";
import EmptyStart from "@/components/EmptyStart";
import ShowingLine from "@/components/ShowingLine";
import { ServiceRentComps } from "@/components/ServiceComps";
import { Fragment, useEffect, useRef, useState } from "react";
import CardSwitch from "@/components/CardSwitch";
import VacantUnits from "@/components/VacantUnits";
import {
  ACTIVE_PROSPECT_STAGES, PROSPECT_SOURCES, PROSPECT_STAGES, RENT_COMP_FIELDS, allProspects, detectRentCompMapping, filterRentComps, importRentComps, leasingOf,
  leasingXlsx, makeProspect, makeRentComp, netEffective, pipelineTotals, rentCompStats, rentCompsFromFile, rentVsComps, vsPlan,
} from "@/lib/leasing";
import { downloadBlob } from "@/lib/fundTerms";
import { writeXlsx } from "@/lib/xlsx";
import { COMPS_DOC_TYPES, PROSPECT_DOC_TYPES, leasingDocs, leasingTypeLabel, uploadLeasingDoc } from "@/lib/leasingDocs";
import { dealFileLink, listDealDocs } from "@/lib/dealDocs";
import CreditForm from "@/components/CreditForm";
import { OWN_RATINGS, RESULTS, screeningComplete, signProspect } from "@/lib/creditReview";
import { inputsToday } from "@/lib/leaseHistory";
import { todayLocalISO } from "@/lib/today";

// Upload area for a prospect or the rent comps (signed in to the firm).
function Docs({ docs, types, ctx, compact = false }) {
  const ref = useRef(null);
  const [type, setType] = useState(types[0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  if (!ctx) return null;
  const open = async (d) => { const f = d.doc.files?.[0]; if (f) window.open(await dealFileLink(f.path), "_blank", "noopener"); };
  return (
    <div className={compact ? "min-w-[9rem]" : "flex flex-wrap items-center gap-2"} data-testid="leasing-docs">
      {docs.map((d) => <button key={d.id} type="button" onClick={() => open(d)} className="block text-left text-xs text-blue-700 hover:underline">{d.typeLabel}: {d.name}</button>)}
      {ctx.canEdit && (
        <span className="flex items-center gap-1">
          <select aria-label="Leasing document type" value={type} onChange={(e) => setType(e.target.value)} className="rounded border border-gray-200 px-1 py-0.5 text-xs">{types.map((k) => <option key={k} value={k}>{leasingTypeLabel(k)}</option>)}</select>
          <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-40">{busy ? "…" : "Upload"}</button>
          <input ref={ref} type="file" accept="application/pdf" className="hidden" data-testid="leasing-file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setBusy(true); setMsg(null); try { await ctx.upload(type, f); } catch (err) { setMsg(err.message); } finally { setBusy(false); } }} />
        </span>
      )}
      {msg && <span className="text-xs text-red-700">{msg}</span>}
    </div>
  );
}

const inp = "rounded border border-gray-200 px-1.5 py-0.5 text-xs disabled:bg-transparent disabled:border-transparent";
const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium";
const num = (v) => (v === "" || v == null ? null : Number(v));
const psf = (v) => (v == null || !Number.isFinite(v) ? "—" : `$${v.toFixed(2)}`);
const pct = (v) => (v == null || !Number.isFinite(v) ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`);
const STAGE_CLS = { inquiry: "bg-gray-100 text-gray-700", tour: "bg-gray-100 text-gray-700", proposal: "bg-gray-100 text-gray-700", loi: "bg-gray-100 text-gray-700", leaseout: "bg-amber-50 text-amber-800", signed: "bg-emerald-50 text-emerald-800", lost: "bg-red-50 text-red-700" };

export default function Leasing({ market = null, deal, deals = [], canEdit = false, onUpdate, onOpenDeal = null, todayISO = todayLocalISO(), scopeName = "", workspaceId = null, email = null, all = true, onAll = null }) {
  // 1.2.7: the page holds All or one asset (the asset list above has an "All" choice).
  const scope = all ? "fund" : "asset";
  const setScope = (k) => onAll?.(k === "fund");
  const [showDone, setShowDone] = useState(false);
  const [cards, setCards] = useState(true); // 1.2.28 (design step 2): on a phone, a card per prospect (or the full table)
  const [f, setF] = useState({ since: "", minSF: "", maxSF: "", submarket: "", leaseType: "" });
  const [msg, setMsg] = useState(null);
  const [pending, setPending] = useState(null); // { grid, det } awaiting column confirmation
  const [screenFor, setScreenFor] = useState(null); // prospect id whose credit screening is open (1.1.8)
  const [creditMsg, setCreditMsg] = useState(null); // { kind: "ok" | "err", text }
  const [allDocs, setAllDocs] = useState([]);
  const reload = () => (workspaceId ? listDealDocs(workspaceId).then(setAllDocs).catch(() => {}) : Promise.resolve());
  useEffect(() => { reload(); }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!deal) return <p className="text-xs text-gray-500">Choose an asset.</p>;
  const inputs = deal.inputs;
  const L = leasingOf(inputs);
  const units = inputs.units ?? [];
  const edit = (fn) => onUpdate(deal.id, (cur) => ({ ...cur, leasing: fn(leasingOf(cur)) }));
  const setP = (id, patch) => edit((l) => ({ ...l, prospects: l.prospects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
  const setC = (id, patch) => edit((l) => ({ ...l, comps: l.comps.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const rows = scope === "fund" ? allProspects(deals) : allProspects([deal]);
  const shown = rows.filter((x) => showDone || ACTIVE_PROSPECT_STAGES.includes(x.p.stage));
  const totals = pipelineTotals(rows);
  const comps = filterRentComps(L.comps, f);
  const stats = rentCompStats(comps);
  const vs = rentVsComps(inputsToday(inputs, todayISO), stats); // 1.1.25: in-place rent on today's leases
  const lDocs = leasingDocs(allDocs);
  const ctxFor = (dealId, target) => (workspaceId ? { canEdit, upload: async (type, file) => { await uploadLeasingDoc(workspaceId, { dealId, target, type, file }, email); await reload(); } } : null);
  async function exportPdf() {
    const { leasingPdf } = await import("@/lib/leasingPdf");
    const cs = (scope === "fund" ? deals : [deal]).flatMap((d) => leasingOf(d.inputs).comps.map((c) => ({ ...c, asset: d.inputs.propertyName })));
    downloadBlob(await leasingPdf({ title: scope === "fund" ? scopeName || "All assets" : inputs.propertyName, rows, comps: cs, todayISO }), `leasing-${todayISO}.pdf`);
  }

  async function exportX() {
    downloadBlob(await writeXlsx(leasingXlsx(rows, (scope === "fund" ? deals : [deal]).flatMap((d) => leasingOf(d.inputs).comps.map((c) => ({ ...c, asset: d.inputs.propertyName }))), { todayISO }), { sheetName: "Leasing" }), `leasing-${todayISO}.xlsx`);
  }
  async function upload(file) {
    setMsg(null);
    try {
      const grid = await rentCompsFromFile(file);
      const det = detectRentCompMapping(grid, L.compMapping);
      if (!det.ok) { setMsg("Couldn't find the rent and address (or tenant) columns. Check the header row."); return; }
      setPending({ grid, det, name: file.name });
    } catch (e) { setMsg(e.message); }
  }
  function confirmImport() {
    const { grid, det, name } = pending;
    const r = importRentComps(L.comps, grid, det, { source: name });
    edit((l) => ({ ...l, comps: r.comps, compMapping: det.names }));
    setMsg(`Imported ${name}: ${r.added} added, ${r.updated} updated${r.skipped ? `, ${r.skipped} skipped (no rent or address)` : ""}.`);
    setPending(null);
  }

  return (
    <div className="space-y-5 text-gray-900" data-testid="leasing">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="text-[22px] leading-7 font-semibold">Active Leasing</h2><p className="text-xs text-gray-500">Leasing prospects and renewals by unit against the business plan, and rent comps for {inputs.propertyName}.</p><HowThisWorks tab="leasing" /></div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <ShowingLine all={scope === "fund"} name={inputs.propertyName} count={deals.length} testId="leasing-showing" className="basis-full" />
          <button type="button" onClick={exportPdf} className={`${btn} border-gray-300 bg-white`}>Export PDF</button>
          <button type="button" onClick={exportX} className={`${btn} border-gray-300 bg-white`}>Export Excel</button>
        </div>
      </div>

      {/* ── Vacant Units (1.1.3, moved from the Dashboard) ── */}
      <VacantUnits
        available
        deals={scope === "fund" ? deals : [deal]}
        todayISO={todayISO}
        showAsset={scope === "fund"}
        onAddProspect={canEdit ? (dealId, unitId, sf) => edit((l) => ({ ...l, prospects: [...l.prospects, makeProspect({ unitId, sf: sf || null })] })) : null}
        onOpenAsset={onOpenDeal ? (id) => { onOpenDeal(id); setScope("asset"); } : null}
      />

      {/* ── Leasing Pipeline ── */}
      <section className="space-y-2" data-testid="leasing-pipeline">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Leasing Pipeline</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {PROSPECT_STAGES.map(([k, l]) => <span key={k} className={`rounded px-1.5 py-0.5 ${STAGE_CLS[k]}`}>{l} {totals[k].count}</span>)}
            <label className="text-gray-600"><input data-view type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show signed and lost</label>
            {canEdit && scope === "asset" && <button type="button" onClick={() => edit((l) => ({ ...l, prospects: [...l.prospects, makeProspect({ unitId: units.find((u) => u.leaseStatus !== "occupied")?.id ?? units[0]?.id ?? "" })] }))} className={`${btn} border-blue-600 bg-blue-600 text-white`}>Add prospect</button>}
            {canEdit && scope === "asset" && <button type="button" onClick={() => { const u = units.filter((z) => z.leaseStatus === "occupied" && z.leaseEnd).sort((a, b) => (a.leaseEnd < b.leaseEnd ? -1 : 1))[0]; edit((l) => ({ ...l, prospects: [...l.prospects, makeProspect({ kind: "renewal", unitId: u?.id ?? "", tenant: u?.tenantName ?? "", sf: u?.squareFeet ?? null, source: "Existing tenant" })] })); }} className={`${btn} border-gray-300 bg-white`}>Add renewal</button>}
          </div>
        </div>
        {creditMsg && <p role="status" data-testid="credit-msg" className={`rounded-lg border px-3 py-1.5 text-xs ${creditMsg.kind === "err" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{creditMsg.text}</p>}
        {shown.length === 0 ? (
          <EmptyStart testId="prospects-empty" title={`No prospects${showDone ? "" : " in progress"}`} actions={canEdit && scope === "asset" ? [{ label: "Add prospect", primary: true, onClick: () => edit((l) => ({ ...l, prospects: [...l.prospects, makeProspect({ unitId: units.find((u) => u.leaseStatus !== "occupied")?.id ?? units[0]?.id ?? "" })] })) }] : []}>
            {scope === "asset" ? "Add a prospect for a vacant unit, or a renewal for a lease that is ending." : "Choose an asset in the list above to add a prospect or a renewal."}
          </EmptyStart>
        ) : (
          <>
          <div className="flex items-center justify-between gap-2 sm:hidden" data-testid="prospect-card-bar">
            <span className="text-xs text-gray-600" data-testid="prospect-card-count">{shown.length} prospect{shown.length === 1 ? "" : "s"}{cards ? " · every column in Table" : ""}</span>
            <CardSwitch cards={cards} onChange={setCards} />
          </div>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className={`w-full text-xs tabular-nums ${cards ? "card-list" : ""}`} data-testid="prospect-table">
              <thead className="bg-gray-50 text-gray-500"><tr>{[...(scope === "fund" ? ["Asset"] : []), "Unit", "Prospect / tenant", "Kind", "Source / broker", "Stage", "SF", "Asking", "Proposed", "Term (mo)", "Free (mo)", "TI/SF", "Net effective", "Start", "vs. plan rent", "Downtime vs. plan", "Next step", "Credit", ...(workspaceId ? ["Documents"] : [])].map((h) => <th key={h} className="px-1.5 py-1.5 text-left font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{shown.map((x) => {
                const p = x.p, ed = canEdit && scope === "asset";
                const set = (patch) => (scope === "asset" ? setP(p.id, patch) : onUpdate(x.dealId, (cur) => ({ ...cur, leasing: { ...leasingOf(cur), prospects: leasingOf(cur).prospects.map((z) => (z.id === p.id ? { ...z, ...patch } : z)) } })));
                const v = vsPlan(x.inputs, p, todayISO);
                const ner = netEffective(p);
                return (
                  <Fragment key={p.id}>
                  <tr className="border-t border-gray-100 align-top" data-testid="prospect-row">
                    {scope === "fund" && <td data-card="Asset" data-card-wide="" className="px-1.5 py-1">{x.asset}</td>}
                    <td data-card="Unit" data-card-wide="" className="px-1.5 py-1"><select aria-label="Unit" value={p.unitId} disabled={!ed} onChange={(e) => set({ unitId: e.target.value })} className={inp}><option value="">—</option>{(x.inputs.units ?? []).map((u) => <option key={u.id} value={u.id}>{u.name || u.id}{u.leaseStatus !== "occupied" ? " (vacant)" : ""}</option>)}</select></td>
                    <td data-card="title" className="px-1.5 py-1"><input aria-label="Prospect" placeholder="Prospect or tenant" value={p.tenant} disabled={!ed} onChange={(e) => set({ tenant: e.target.value })} className={`${inp} w-32`} /></td>
                    <td data-card="Kind" className="px-1.5 py-1">{p.kind === "renewal" ? "Renewal" : "New"}</td>
                    <td className="px-1.5 py-1"><select aria-label="Source" value={p.source} disabled={!ed} onChange={(e) => set({ source: e.target.value })} className={inp}>{PROSPECT_SOURCES.map((s) => <option key={s}>{s}</option>)}</select><input aria-label="Broker" placeholder="Broker" value={p.broker} disabled={!ed} onChange={(e) => set({ broker: e.target.value })} className={`${inp} mt-0.5 block w-28`} /></td>
                    <td data-card="chip" className="px-1.5 py-1"><select aria-label="Prospect stage" value={p.stage} disabled={!canEdit} onChange={(e) => {
                      // Signed (1.1.8): the credit screening is required, then copied to the unit.
                      if (e.target.value !== "signed") return set({ stage: e.target.value });
                      if (!screeningComplete(p.screening)) { setCreditMsg({ kind: "err", text: `Record the credit screening for ${p.tenant || "this prospect"} before marking it signed (Credit → Add screening).` }); setScreenFor(p.id); return; }
                      { const res = signProspect(x.inputs, p.id, { by: email ?? "" }); setCreditMsg(res.error ? { kind: "err", text: res.error } : res.lease ? { kind: "ok", text: `${p.tenant || "The prospect"} is signed. Its lease (${res.lease.start} to ${res.lease.end}) was added to the unit on the Rent Roll, and the model now uses it.` } : { kind: "err", text: `${p.tenant || "The prospect"} is signed, but its lease was not added to the Rent Roll: ${res.leaseError}` }); }
                      onUpdate(x.dealId, (cur) => { const res = signProspect(cur, p.id, { by: email ?? "" }); return res.inputs ?? cur; });
                    }} className={`${inp} ${STAGE_CLS[p.stage]}`}>{PROSPECT_STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>{p.stage === "lost" && <input aria-label="Lost reason" placeholder="Why lost" value={p.lostReason} disabled={!canEdit} onChange={(e) => set({ lostReason: e.target.value })} className={`${inp} mt-0.5 block w-28`} />}</td>
                    {[["sf", "SF", "w-16"], ["askingRentPSF", "Asking rent", "w-16"], ["proposedRentPSF", "Proposed rent", "w-16"], ["termMonths", "Term", "w-12"], ["freeMonths", "Free months", "w-12"], ["tiPSF", "TI per SF", "w-14"]].map(([k, l, w]) => (
                      <td key={k} data-card={{ sf: "SF", proposedRentPSF: "Proposed / SF", termMonths: "Term (mo)" }[k]} className="px-1.5 py-1"><input aria-label={l} type="number" step="any" value={p[k] ?? ""} disabled={!ed} onChange={(e) => set({ [k]: num(e.target.value) })} className={`${inp} ${w}`} /></td>
                    ))}
                    <td data-card="Net effective" className="px-1.5 py-1 font-semibold" data-testid="prospect-ner">{psf(ner)}</td>
                    <td className="px-1.5 py-1"><input aria-label="Expected start" type="date" value={p.expectedStart} disabled={!ed} onChange={(e) => set({ expectedStart: e.target.value })} className={inp} /></td>
                    <td data-card="vs. plan rent" className="px-1.5 py-1" data-testid="prospect-vs-plan">{v ? <span className={v.rentVsPct != null && v.rentVsPct < 0 ? "text-red-700" : "text-emerald-700"}>{pct(v.rentVsPct)}<span className="block text-xs text-gray-500">plan {psf(v.targetRentPSF)}</span></span> : <span className="text-gray-500">no plan</span>}</td>
                    <td className="px-1.5 py-1">{v?.downtime != null ? <span className={v.downtimeVs > 0 ? "text-red-700" : "text-emerald-700"}>{v.downtime} mo{v.targetDowntime != null ? <span className="block text-xs text-gray-500">plan {v.targetDowntime} mo</span> : null}</span> : "—"}</td>
                    <td data-card="Next step" data-card-wide="" className="px-1.5 py-1"><input aria-label="Next step" value={p.nextStep} disabled={!ed} onChange={(e) => set({ nextStep: e.target.value })} className={`${inp} w-28`} /><input aria-label="Next date" type="date" value={p.nextDate} disabled={!ed} onChange={(e) => set({ nextDate: e.target.value })} className={`${inp} mt-0.5 block`} /></td>
                    <td data-card="Credit" data-card-wide="" className="px-1.5 py-1" data-testid="prospect-credit">
                      {screeningComplete(p.screening) ? (
                        <button type="button" onClick={() => setScreenFor(screenFor === p.id ? null : p.id)} className="text-left">
                          <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${p.screening.source === "own" ? (p.screening.rating === "weak" ? "bg-red-100 text-red-800" : "bg-emerald-50 text-emerald-800") : p.screening.result === "declined" ? "bg-red-100 text-red-800" : p.screening.result === "conditions" ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>{p.screening.source === "own" ? `Own: ${OWN_RATINGS.find(([k]) => k === p.screening.rating)?.[1]}` : RESULTS.find(([k]) => k === p.screening.result)?.[1]}</span>
                          <span className="block text-xs text-gray-500">{p.screening.source === "own" ? "Own assessment" : `${p.screening.provider} · ${p.screening.reportDate}`}{p.screening.score != null && p.screening.score !== "" ? ` · ${p.screening.score}` : ""}</span>
                        </button>
                      ) : canEdit && scope === "asset" ? <button type="button" onClick={() => setScreenFor(screenFor === p.id ? null : p.id)} className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800">Add screening</button> : <span className="text-amber-700">None yet</span>}
                    </td>
                    {workspaceId && <td className="px-1.5 py-1"><Docs compact docs={lDocs.filter((d) => d.target === p.id)} types={PROSPECT_DOC_TYPES} ctx={ctxFor(x.dealId, p.id)} /></td>}
                  </tr>
                  {screenFor === p.id && (
                    <tr data-testid="prospect-screening-row" data-card-row="plain"><td colSpan={30} className="px-1.5 pb-2">
                      <p className="mb-1 text-xs font-semibold text-gray-700">Credit screening: {p.tenant || "prospect"} <span className="font-normal text-gray-500">(required before Signed; copied to the tenant when the lease is signed)</span></p>
                      <CreditForm value={p.screening ?? null} canEdit={canEdit && p.stage !== "signed"} onCancel={() => setScreenFor(null)} onSave={(sc) => { set({ screening: { ...sc, by: email ?? "", at: new Date().toISOString() } }); setScreenFor(null); setCreditMsg({ kind: "ok", text: `Credit screening saved for ${p.tenant || "the prospect"}.` }); }} />
                    </td></tr>
                  )}
                  </Fragment>
                );
              })}</tbody>
            </table>
          </div>
          </>
        )}
        <p className="text-xs text-gray-500">Net effective rent = rent over the term (with escalations) less free rent and TI, per year. Plan = the latest business plan revision&apos;s leasing row for the unit; downtime runs from the lease end (or today, when vacant) to the expected start.{scope === "fund" ? " Edit prospects on each asset's own view." : ""}</p>
      </section>

      {/* 1.2.17: the data service's rent comps for this asset's market, read-only, beside the asset's own. */}
      {scope === "asset" && deal && (
        <ServiceRentComps market={market} place={{ submarketId: inputs.submarketId, zip: inputs.zip }} todayISO={todayISO}
          own={{ marketRentPSF: Number(inputs.rentPerSF) || 0, termMonths: (Number(inputs.avgLeaseTerm) || 0) * 12, tiPSF: Number(inputs.tiPerSFNew) || 0, freeMonths: Number(inputs.freeRentMonthsNew) || 0 }} />
      )}

      {/* ── Rent Comps ── */}
      {scope === "asset" && (
        <section className="space-y-2" data-testid="rent-comps">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Rent Comps</h3>
            {canEdit && (
              <div className="flex items-center gap-2 text-xs">
                <button type="button" onClick={() => edit((l) => ({ ...l, comps: [...l.comps, makeRentComp()] }))} className={`${btn} border-gray-300 bg-white`}>Add comp</button>
                <label className={`upload-btn ${btn} cursor-pointer border-gray-300 bg-white`}>Upload rent comps<input type="file" accept=".xlsx,.xls,.csv" className="hidden" data-testid="rent-comp-file" onChange={(e) => { const fl = e.target.files?.[0]; e.target.value = ""; if (fl) upload(fl); }} /></label>
              </div>
            )}
          </div>
          {pending && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-2 text-xs" data-testid="rent-comp-mapping">
              <p className="mb-1 font-semibold">Columns found in {pending.name} (remembered for next time):</p>
              <p className="text-gray-700">{RENT_COMP_FIELDS.filter((x) => pending.det.names[x.key]).map((x) => `${x.label} ← "${pending.det.names[x.key]}"`).join(" · ")}</p>
              <div className="mt-1.5 flex gap-2"><button type="button" onClick={confirmImport} className={`${btn} border-blue-600 bg-blue-600 text-white`}>Import</button><button type="button" onClick={() => setPending(null)} className="text-gray-600 hover:underline">Cancel</button></div>
            </div>
          )}
          {msg && <p role="status" className="text-xs text-gray-600" data-testid="leasing-msg">{msg}</p>}
          {workspaceId && <Docs docs={lDocs.filter((d) => d.target === "comps" && d.dealId === deal.id)} types={COMPS_DOC_TYPES} ctx={ctxFor(deal.id, "comps")} />}
          <div className="flex flex-wrap items-end gap-2 text-xs">
            <label className="flex flex-col"><span className="text-xs text-gray-500">Signed on or after</span><input aria-label="Comps since" type="date" value={f.since} onChange={(e) => setF({ ...f, since: e.target.value })} className={inp} /></label>
            <label className="flex flex-col"><span className="text-xs text-gray-500">Min SF</span><input aria-label="Min SF" type="number" value={f.minSF} onChange={(e) => setF({ ...f, minSF: e.target.value })} className={`${inp} w-20`} /></label>
            <label className="flex flex-col"><span className="text-xs text-gray-500">Max SF</span><input aria-label="Max SF" type="number" value={f.maxSF} onChange={(e) => setF({ ...f, maxSF: e.target.value })} className={`${inp} w-20`} /></label>
            <label className="flex flex-col"><span className="text-xs text-gray-500">Submarket</span><input aria-label="Submarket filter" value={f.submarket} onChange={(e) => setF({ ...f, submarket: e.target.value })} className={`${inp} w-28`} /></label>
            <label className="flex flex-col"><span className="text-xs text-gray-500">Lease type</span><input aria-label="Lease type filter" value={f.leaseType} onChange={(e) => setF({ ...f, leaseType: e.target.value })} className={`${inp} w-24`} /></label>
            <span className="ml-auto text-gray-500">{comps.length} of {L.comps.length} comps</span>
          </div>
          {stats && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs" data-testid="rent-comp-stats">
              <span>Comps ({stats.count}): avg <b>{psf(stats.avg)}</b> (SF-weighted) · median {psf(stats.median)} · {psf(stats.low)}–{psf(stats.high)}{stats.netEffectiveAvg != null ? ` · net effective ${psf(stats.netEffectiveAvg)}` : ""}</span>
              {vs && <span className="text-gray-600">In place {psf(vs.inPlace)} ({pct(vs.inPlaceVsPct)}) · model market rent {psf(vs.market)} ({pct(vs.marketVsPct)})</span>}
              {canEdit && <button type="button" onClick={() => { const v = Math.round(stats.avg * 100) / 100; if (window.confirm(`Set ${inputs.propertyName}'s market rent (model) from ${psf(vs?.market)} to the comps' average ${psf(v)}/SF? The model and returns update.`)) onUpdate(deal.id, (cur) => ({ ...cur, rentPerSF: v })); }} className={`${btn} border-blue-300 bg-white text-blue-700`}>Set market rent from comps</button>}
            </div>
          )}
          {L.comps.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full text-xs tabular-nums">
                <thead className="bg-gray-50 text-gray-500"><tr><th className="px-1.5 py-1.5 text-left font-medium">Use</th>{RENT_COMP_FIELDS.map((x) => <th key={x.key} className="px-1.5 py-1.5 text-left font-medium whitespace-nowrap">{x.label}</th>)}<th className="px-1.5 py-1.5 text-left font-medium">Net effective</th></tr></thead>
                <tbody>{comps.map((c) => (
                  <tr key={c.id} className="border-t border-gray-100" data-testid="rent-comp-row">
                    <td className="px-1.5 py-1"><input aria-label="Use comp" type="checkbox" checked={c.include !== false} disabled={!canEdit} onChange={(e) => setC(c.id, { include: e.target.checked })} /></td>
                    {RENT_COMP_FIELDS.map((x) => {
                      const numeric = ["sf", "rentPSF", "termMonths", "freeMonths", "tiPSF"].includes(x.key);
                      return <td key={x.key} className="px-1.5 py-1"><input aria-label={`Comp ${x.label}`} type={x.key === "signDate" ? "date" : numeric ? "number" : "text"} step="any" value={c[x.key] ?? ""} disabled={!canEdit} onChange={(e) => setC(c.id, { [x.key]: numeric ? num(e.target.value) : e.target.value })} className={`${inp} ${numeric ? "w-16" : x.key === "address" ? "w-40" : "w-24"}`} /></td>;
                    })}
                    <td className="px-1.5 py-1">{psf(netEffective({ askingRentPSF: c.rentPSF, termMonths: c.termMonths, freeMonths: c.freeMonths, tiPSF: c.tiPSF }))}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
