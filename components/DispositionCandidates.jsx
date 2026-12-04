"use client";
// Dispositions → Disposition Candidates (user, 11/25, 1.1.5): the screener of
// assets whose business plan exit falls in the next 12 months, or has passed
// while still owned (lib/dispositionCandidates.js).
import HowThisWorks from "@/components/HowThisWorks";
import { useMemo, useState } from "react";
import CardSwitch from "@/components/CardSwitch";
import { dispositionCandidates, WINDOW_MONTHS } from "@/lib/dispositionCandidates";
import { todayLocalISO } from "@/lib/today";

import { usDate as usDateOf } from "@/lib/format";
const TH = "px-2 py-1.5 text-left text-xs font-semibold text-gray-500";
const psf = (v) => (v == null || !Number.isFinite(v) ? "—" : `$${v.toFixed(0)}`);
const usDate = (iso) => usDateOf(iso, { blankAs: "" }); // lib/format.js (1.1.34)

export default function DispositionCandidates({ deals = [], funds = {}, valuations = {}, scopeName = "", todayISO = todayLocalISO(), onOpenSellHold = null, onOpenSale = null }) {
  const { rows, next } = useMemo(() => dispositionCandidates(deals, funds, { todayISO, valuations }), [deals, funds, todayISO, valuations]);
  const [cards, setCards] = useState(true); // 1.2.30 (design step 2): on a phone, a card per row (or the full table)
  return (
    <div className="space-y-3 text-gray-900" data-testid="disposition-candidates">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold">Disposition Candidates {rows.length > 0 && <span className="ml-1 rounded-full bg-blue-50 px-1.5 text-xs font-normal text-blue-700" data-testid="candidate-count">{rows.length}</span>}</h2>
        <p className="text-xs text-gray-500">Assets whose business plan exit falls in the next {WINDOW_MONTHS} months, or has passed while the asset is still owned (from the latest plan revision).{scopeName ? ` ${scopeName}` : ""} · as of {usDate(todayISO)}.</p>
        <HowThisWorks tab="dispcand" />
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-600" data-testid="no-candidates">
          <p>No disposition candidates: no asset&apos;s business plan exit falls in the next {WINDOW_MONTHS} months.</p>
          {next && <p className="mt-1 text-xs text-gray-500">Next planned exit: {next.asset}, {usDate(next.exit)} (business plan).</p>}
        </div>
      ) : (
        <>
        <div className="flex items-center justify-between gap-2 sm:hidden" data-testid="candidate-card-bar"><span className="text-xs text-gray-600">{rows.length} asset{rows.length === 1 ? "" : "s"}{cards ? " · every column in Table" : ""}</span><CardSwitch cards={cards} onChange={setCards} /></div>
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className={`w-full text-xs ${cards ? "card-list" : ""}`} data-testid="candidate-table">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className={TH}>Asset</th><th className={TH}>Portfolio</th><th className={TH}>Acquired</th><th className={TH}>Planned exit</th>
                <th className={`${TH} text-right`}>Months left</th><th className={`${TH} text-right`}>Value / SF</th><th className={`${TH} text-right`}>Basis / SF</th><th className={`${TH} text-right`}>Break-even occ.</th><th className={TH}>Plan recommendation</th><th className={TH}>Sell/Hold decision</th><th className={TH}>Sale</th><th className={TH} />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => (
                <tr key={r.dealId} data-testid="candidate-row" className="align-top">
                  <td data-card="title" className="px-2 py-1.5 font-medium">{r.asset}</td>
                  <td data-card="Portfolio" className="px-2 py-1.5">{r.fund}</td>
                  <td data-card="Acquired" className="px-2 py-1.5 tabular-nums">{usDate(r.acquired)}</td>
                  <td data-card="Planned exit" data-card-wide="" className="whitespace-nowrap px-2 py-1.5 tabular-nums">{usDate(r.exit)}<span className="ml-1 text-xs text-gray-500">plan rev {r.planRev}</span></td>
                  <td data-card="Months left" className={`px-2 py-1.5 text-right tabular-nums ${r.past ? "font-medium text-red-700" : ""}`} data-testid="cell-months-left">{r.past ? `${Math.abs(r.monthsLeft)} past plan` : r.monthsLeft}</td>
                  <td data-card="Value / SF" className="px-2 py-1.5 text-right tabular-nums" data-testid="cell-value-psf" title={r.value != null ? `Latest valuation $${Math.round(r.value).toLocaleString("en-US")} (${usDate(r.valueDate)}) over ${Math.round(r.sf).toLocaleString("en-US")} SF` : "No valuation yet"}>{psf(r.valuePSF)}</td>
                  <td data-card="Basis / SF" className={`px-2 py-1.5 text-right tabular-nums ${r.valuePSF != null && r.basisPSF != null && r.valuePSF < r.basisPSF ? "text-amber-700" : ""}`} data-testid="cell-basis-psf" title="All-in basis (price + closing costs + capital plan) per SF">{psf(r.basisPSF)}</td>
                  <td data-card="Break-even occ." className="px-2 py-1.5 text-right tabular-nums" data-testid="cell-break-even" title={r.breakEven ? `Occupancy ${r.breakEven.occupancyPct.toFixed(1)}%${r.breakEven.occupancyFrom === "rent roll" ? " (leased SF on the rent roll today)" : ""}, cushion ${r.breakEven.cushionPts.toFixed(1)} points (hold year ${r.breakEven.year})` : ""}>{r.breakEven ? <>{r.breakEven.breakEvenPct.toFixed(1)}%{r.breakEven.status !== "ok" && <span className={`ml-1 rounded px-1 text-xs font-semibold ${r.breakEven.status === "red" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{r.breakEven.label}</span>}</> : "—"}</td>
                  <td data-card="Plan recommendation" data-card-wide="" className="px-2 py-1.5">{r.recommendation || <span className="text-gray-500">—</span>}</td>
                  <td data-card="Decision" data-card-wide="" className="px-2 py-1.5" data-testid="cell-decision">
                    {r.heldLonger ? <span className="font-medium text-gray-900">Held past plan: {r.decision.text}</span>
                      : r.past ? <span className="font-medium text-red-700">Past plan exit, no Sell/Hold decision</span>
                      : r.decision ? r.decision.text : <span className="text-gray-500">—</span>}
                  </td>
                  <td data-card="Sale" data-card-wide="" className="px-2 py-1.5">{r.sale ? (onOpenSale ? <button type="button" onClick={() => onOpenSale(r.dealId)} className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-800 hover:bg-blue-100">{r.sale.label}</button> : <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-800">{r.sale.label}</span>) : <span className="text-amber-700">No sale started</span>}</td>
                  <td data-card="actions" className="whitespace-nowrap px-2 py-1.5 text-right">{onOpenSellHold && <button type="button" aria-label={`Sell/Hold analysis for ${r.asset}`} onClick={() => onOpenSellHold(r.dealId)} className="rounded border border-blue-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">Sell/Hold →</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      <p className="text-xs text-gray-500">Planned exit: the latest business plan revision&apos;s target exit date, or the acquisition date plus its hold years. Assets with no business plan aren&apos;t listed. The Sell/Hold decision is the one saved on the Sell/Hold Analysis tab. Value / SF: the latest mark over the asset&apos;s SF. Basis / SF: price, closing costs and the capital plan over the SF (amber when the value is below it). Break-even occupancy: (operating expenses + the current loan&apos;s debt service) ÷ potential gross income for the hold year in progress; flagged when occupancy is within 10 points of it.</p>
    </div>
  );
}
