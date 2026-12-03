"use client";
// Vacant Units (user, 11/25; on Active Leasing from 1.1.3): every vacant unit
// on the rent rolls with its days vacant, leasing manager, asking rent, plan
// target, the asset's rent comps, its active prospects (1.1.4) and the
// leasing activity on it: what's
// leasable now. One asset (no Asset column; + Prospect starts a prospect on
// the unit) or all assets (with the Asset column; Open asset → switches to
// that asset's view).
import { useMemo, useState } from "react";
import CardSwitch from "@/components/CardSwitch";
import { vacantUnits, availableUnits } from "@/lib/home";
import { stageLabel } from "@/lib/leasing";
import { todayLocalISO } from "@/lib/today";

import { usDate as usDateOf } from "@/lib/format";
const TH = "px-2 py-1.5 text-left text-xs font-semibold text-gray-500";
const usDate = (iso) => usDateOf(iso, { blankAs: "" }); // lib/format.js (1.1.34)

export default function VacantUnits({ deals = [], todayISO = todayLocalISO(), showAsset = false, onAddProspect = null, onOpenAsset = null, available = false }) {
  // 1.2.7: on Active Leasing the list is what can be leased now, longest vacant first.
  const avail = useMemo(() => (available ? availableUnits(deals, { todayISO }) : null), [available, deals, todayISO]);
  const vacant = useMemo(() => (available ? null : vacantUnits(deals, { todayISO })), [available, deals, todayISO]);
  const rows = avail ? avail.rows : vacant;
  const [all, setAll] = useState(false);
  const [cards, setCards] = useState(true); // 1.2.28 (design step 2): on a phone, a card per unit (or the full table)
  const sf = rows.reduce((s, v) => s + v.sf, 0);
  const lead = showAsset ? 2 : 1;
  return (
    <section className="space-y-2" data-testid="vacant-units">
      <div>
        <h3 className="text-sm font-semibold">{available ? "Available Units" : "Vacant Units"} {rows.length > 0 && <span className="ml-1 rounded-full bg-blue-50 px-1.5 text-xs font-normal text-blue-700" data-testid="vacant-count">{rows.length} unit{rows.length === 1 ? "" : "s"} · {sf.toLocaleString("en-US")} SF</span>}</h3>
        <p className="text-xs text-gray-500">{available ? "Able to lease now, longest vacant first: vacant today on the rent roll, in an asset still held. " : ""}{avail?.signed > 0 && <span data-testid="vacant-signed">{avail.signed} more vacant unit{avail.signed === 1 ? " has" : "s have"} a signed lease that has not started and {avail.signed === 1 ? "is" : "are"} left out. </span>}What&apos;s leasable now, from the rent roll, with the leasing activity on each unit. Asking rent is the asset&apos;s market rent; plan target is the business plan&apos;s lease-up rent; rent comps are the average of the asset&apos;s rent comps (below).</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-gray-500">No vacant units on the rent roll.</p>
      ) : (
        <>
          <div className="mb-2 flex items-center justify-end sm:hidden" data-testid="vacant-card-bar"><CardSwitch cards={cards} onChange={setCards} /></div>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className={`w-full text-xs ${cards ? "card-list" : ""}`} data-testid="vacant-table">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  {showAsset && <th className={TH}>Asset</th>}
                  <th className={TH}>Unit</th>
                  <th className={`${TH} text-right`}>Days vacant</th>
                  <th className={TH}>Leasing manager</th>
                  <th className={`${TH} text-right`}>SF</th>
                  <th className={`${TH} text-right`}>Asking rent</th>
                  <th className={`${TH} text-right`}>Plan target</th>
                  <th className={`${TH} text-right`}>Rent comps</th>
                  <th className={`${TH} text-right`}>Prospects</th>
                  <th className={TH}>Best prospect</th>
                  <th className={TH}>Next step</th>
                  <th className={TH} />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(all ? rows : rows.slice(0, 10)).map((v) => (
                  <tr key={`${v.dealId}-${v.unitId}`} data-testid="vacant-unit" className="align-top">
                    {showAsset && <td data-card="title" className="px-2 py-1.5 font-medium" data-testid="cell-asset">{v.asset}</td>}
                    <td data-card={showAsset ? "Unit" : "title"} className="px-2 py-1.5">{showAsset ? null : <span className="card-label hidden">Unit </span>}{v.unit || "—"}</td>
                    <td data-card="Days vacant" data-card-wide="" className={`whitespace-nowrap px-2 py-1.5 text-right tabular-nums ${v.daysVacant > 180 ? "font-medium text-red-700" : ""}`} data-testid="cell-days-vacant">{v.daysVacant.toLocaleString("en-US")} d<span className="card-inline block text-xs font-normal text-gray-500">{v.vacantBasis === "acquisition" ? "since acquisition" : `since ${usDate(v.vacantSince)}`}</span></td>
                    <td data-card="Leasing manager" data-card-wide="" className="whitespace-nowrap px-2 py-1.5" data-testid="cell-leasing-manager">{v.leasingManager || <span className="text-amber-700">Unassigned</span>}</td>
                    <td data-card="SF" className="px-2 py-1.5 text-right tabular-nums">{v.sf.toLocaleString("en-US")}</td>
                    <td data-card="Asking rent" className="px-2 py-1.5 text-right tabular-nums">{v.askingRentPSF != null ? `$${v.askingRentPSF.toFixed(2)}` : "—"}</td>
                    <td data-card="Plan target" className="px-2 py-1.5 text-right tabular-nums">{v.planTargetPSF != null ? `$${v.planTargetPSF.toFixed(2)}` : <span className="text-gray-500">—</span>}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums" data-testid="vacant-comps">{v.compAvgPSF != null ? <>${v.compAvgPSF.toFixed(2)}<span className="block text-xs text-gray-500">avg of {v.comps}</span></> : <span className="text-gray-500">—</span>}</td>
                    <td className={`px-2 py-1.5 text-right tabular-nums ${v.prospects ? "" : "font-medium text-amber-700"}`} data-testid="cell-prospects">{v.prospects}</td>
                    <td data-card="Best prospect" data-card-wide="" className="px-2 py-1.5">{v.best ? <><span className="mr-1 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-blue-800">{stageLabel(v.best.stage)}</span>{v.best.tenant || "Prospect"}</> : <span className="text-amber-700" data-testid="no-prospects">No prospects</span>}</td>
                    <td data-card={v.next ? "Next step" : undefined} data-card-wide="" className="px-2 py-1.5">{v.next ? <>{v.next.text}<span className={`block text-xs ${v.next.days < 0 ? "text-red-700" : "text-gray-500"}`}>{usDate(v.next.date)} · {v.next.days < 0 ? `${-v.next.days} d overdue` : `${v.next.days} d`}</span></> : <span className="text-gray-500">—</span>}</td>
                    <td data-card="actions" className="whitespace-nowrap px-2 py-1.5 text-right">
                      {showAsset
                        ? onOpenAsset && <button type="button" aria-label={`Open ${v.asset}`} onClick={() => onOpenAsset(v.dealId)} className="rounded border border-blue-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">Open asset →</button>
                        : onAddProspect && <button type="button" aria-label={`Add a prospect for unit ${v.unit}`} onClick={() => onAddProspect(v.dealId, v.unitId, v.sf)} className="rounded border border-blue-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">Add prospect</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-gray-200">
                <tr className="font-semibold" data-card-row="plain">
                  <td className="px-2 py-1.5" colSpan={lead}>Total{showAsset ? ` · ${rows.length} units` : ""}</td>
                  <td className="px-2 py-1.5 text-right font-normal text-gray-600 tabular-nums" title="Average days vacant, weighted by SF"><span className="card-label hidden">Days vacant </span>{sf ? `${Math.round(rows.reduce((s, v) => s + v.daysVacant * v.sf, 0) / sf)} d avg` : ""}</td>
                  <td />
                  <td className="px-2 py-1.5 text-right tabular-nums"><span className="card-label hidden font-normal text-gray-600">Total SF </span>{sf.toLocaleString("en-US")}</td>
                  <td colSpan={3} />
                  <td className="px-2 py-1.5 text-right tabular-nums" title="Active prospects on the vacant units"><span className="card-label hidden font-normal text-gray-600">Active prospects </span>{rows.reduce((s, v) => s + v.prospects, 0)}</td>
                  <td colSpan={3} className="px-2 py-1.5 font-normal text-gray-600" data-testid="vacant-summary">{rows.filter((v) => v.prospects > 0).length} with active prospects · {rows.filter((v) => !v.prospects).length} with none</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {rows.length > 10 && <button type="button" onClick={() => setAll(!all)} className="text-xs text-blue-700 hover:underline">{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
        </>
      )}
    </section>
  );
}
