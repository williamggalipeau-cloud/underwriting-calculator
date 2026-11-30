"use client";

// 1.2.3 (user, 11/30): the detailed Underwriter, part 1. Quick | Detailed,
// and in Detailed five sub-tabs: Summary, Property, Rent roll, Leasing,
// Expenses. The NOI is built from the leases and expenses
// (lib/underwriterDetail.js) and written where the Underwriter's model reads
// it, so every figure below this card follows it. The property's description
// is the pipeline deal's own (entered in Pipeline); it is shown and edited
// here, not kept a second time. Mockup: docs/mockups/underwriter_detail_*.
import { useMemo, useState } from "react";
import MoneyInput from "@/components/MoneyInput";
import { PROPERTY_FACTS } from "@/lib/pipeline";
import { DEFAULT_TAX, DETAIL_TABS, LEASE_TYPES, blendedRoll, detailReady, detailSchedule, expenseForYear, makeExpense, makeUnit, newDetail, propertyStats, rolloverByYear, setDetailEnabled, withDetail } from "@/lib/underwriterDetail";
import { todayLocalISO } from "@/lib/today";

const usd = (v) => (v == null || !Number.isFinite(v) ? "—" : `${v < 0 ? "(" : ""}$${Math.abs(Math.round(v)).toLocaleString("en-US")}${v < 0 ? ")" : ""}`);
const neg = (v) => (v == null || !Number.isFinite(v) ? "—" : `($${Math.abs(Math.round(v)).toLocaleString("en-US")})`);
const int = (v) => (v == null || !Number.isFinite(v) ? "—" : Math.round(v).toLocaleString("en-US"));
const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}%`);
const psf = (v) => (v == null || !Number.isFinite(v) ? "—" : `$${v.toFixed(2)}`);
const numOf = (s) => (s === "" || s == null ? null : Number(s));
const inp = "w-full rounded border border-gray-300 px-1.5 py-1 text-sm disabled:bg-gray-50";
const GH = ({ children }) => <p className="border-t border-gray-100 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600">{children}</p>;
const Row = ({ label, sub, value, testId, strong }) => (
  <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-3 py-2 text-sm" data-testid={testId}>
    <span className={strong ? "font-semibold" : ""}>{label}{sub ? <span className="block text-xs font-normal text-gray-500">{sub}</span> : null}</span>
    <span className="shrink-0 font-semibold tabular-nums">{value}</span>
  </div>
);
const Num = ({ label, value, onChange, suffix, step = "any", disabled, money, w = "w-24" }) => (
  <label className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-1.5 text-sm">
    <span>{label}</span>
    <span className="flex shrink-0 items-center gap-1">
      {money ? <MoneyInput aria-label={label} type="number" value={value ?? ""} disabled={disabled} onChange={(e) => onChange(numOf(e.target.value))} className={`${inp} ${w} text-right`} />
        : <input aria-label={label} type="number" step={step} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(numOf(e.target.value))} className={`${inp} ${w} text-right`} />}
      {suffix ? <span className="w-12 text-xs text-gray-500">{suffix}</span> : null}
    </span>
  </label>
);

export default function UnderwriterDetail({ inputs, onChange, result, pipelineRow = null, onRowChange = null, canEdit = true }) {
  const d = inputs.detail;
  const on = !!d?.enabled;
  const [tab, setTab] = useState("summary");
  const today = todayLocalISO();
  const hold = Math.max(1, Math.round(Number(inputs.holdYears) || 1));
  const sched = useMemo(() => (on ? detailSchedule(d, { price: inputs.purchasePrice, acquisitionDate: inputs.acquisitionDate, years: hold }) : null), [on, d, inputs.purchasePrice, inputs.acquisitionDate, hold]);
  const stats = useMemo(() => propertyStats(d, { asOf: today, acquisitionDate: inputs.acquisitionDate }), [d, today, inputs.acquisitionDate]);
  const ready = detailReady(d);
  const setDetail = (fn) => onChange((prev) => withDetail({ ...prev, detail: fn(prev.detail ?? newDetail()) }));
  const setUnit = (id, patch) => setDetail((x) => ({ ...x, units: x.units.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
  const setLeasing = (patch) => setDetail((x) => ({ ...x, leasing: { ...x.leasing, ...patch } }));
  const setCol = (col, patch) => setDetail((x) => ({ ...x, leasing: { ...x.leasing, [col]: { ...x.leasing[col], ...patch } } }));
  const setExpense = (id, patch) => setDetail((x) => ({ ...x, expenses: x.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  const setTax = (patch) => setDetail((x) => ({ ...x, tax: { ...DEFAULT_TAX, ...(x.tax ?? {}), ...patch } }));
  // The property's description: the pipeline deal's own when the deal is in the pipeline, else kept with this underwriting.
  const facts = pipelineRow ?? d?.property ?? {};
  const setFact = (k, v) => (pipelineRow ? onRowChange?.({ [k]: v }) : setDetail((x) => ({ ...x, property: { ...(x.property ?? {}), [k]: v } })));
  const factsEditable = canEdit && (pipelineRow ? !!onRowChange : true);
  const sf = stats.fromRentRoll ? stats.sf : Number(facts.sf) || stats.sf || 0;
  const unitCount = stats.fromRentRoll ? stats.unitCount : facts.unitCount ?? null;
  const occupancy = stats.fromRentRoll ? stats.occupancyPct : facts.occupancyPct ?? null;

  const modeBtn = (k, label) => <button type="button" role="tab" aria-selected={on === (k === "detailed")} disabled={!canEdit} data-testid={`uw-mode-${k}`} onClick={() => onChange((prev) => setDetailEnabled(prev, k === "detailed"))} className={`rounded-md px-3 py-1.5 text-sm font-medium ${on === (k === "detailed") ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>{label}</button>;
  const y1 = sched?.years[0];
  const pm1 = result?.years?.[0]?.pmFee ?? 0;
  const noiNet = y1 ? y1.noi - pm1 : null;
  const seller = d?.sellerNoi ?? pipelineRow?.noi ?? null;

  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white" data-testid="uw-detail">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <div role="tablist" aria-label="Underwriting mode" className="flex gap-1.5">{modeBtn("quick", "Quick")}{modeBtn("detailed", "Detailed")}</div>
        <p className="text-xs text-gray-500" data-testid="uw-mode-note">{on ? (ready ? "The NOI is built from the rent roll, leasing and expenses below." : "Add the rent roll to build the NOI. Until then the NOI typed in Quick is used.") : "Quick: one NOI and a growth rate. Detailed builds the NOI from the leases and expenses."}</p>
      </div>
      {on && (
        <>
          <div role="tablist" aria-label="Detailed underwriting" className="flex flex-wrap gap-1.5 border-t border-gray-100 px-3 py-2" data-testid="uw-detail-tabs">
            {DETAIL_TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} data-testid="uw-detail-tab" onClick={() => setTab(k)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === k ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>{l}</button>)}
          </div>

          {tab === "summary" && (
            <div data-testid="uw-summary">
              <GH>Year 1 NOI, built up</GH>
              {!ready ? <p className="border-t border-gray-100 px-3 py-3 text-sm text-gray-600">No rent roll yet. Open Rent roll and add each unit; the NOI builds from there.</p> : (<>
                <Row testId="uw-base-rent" label="Base rent" sub={`${int(stats.leasedSF)} SF leased of ${int(stats.sf)} today (${pct(stats.occupancyPct, 0)})`} value={usd(y1.baseRent)} />
                {y1.freeRent > 0.5 && <Row testId="uw-free-rent" label="Free rent" sub="On leases that start in the year" value={neg(y1.freeRent)} />}
                <Row testId="uw-recoveries" label="Recoveries" sub="Expenses billed back to tenants" value={usd(y1.recoveries)} />
                {y1.generalVacancy > 0.5 && <Row testId="uw-gen-vacancy" label="General vacancy" sub={`${pct(Number(d.leasing?.generalVacancyPct), 1)} of potential income, less the vacancy already in the rent roll`} value={neg(y1.generalVacancy)} />}
                <Row testId="uw-opex" label="Operating expenses" sub={d.tax?.reassess && Number(d.tax?.ratePct) > 0 && (Number(d.tax?.startYear) || 1) <= 1 ? "After the property tax reassessment" : ""} value={neg(y1.opex)} />
                <Row testId="uw-noi-gross" label="NOI before property management" value={usd(y1.noi)} />
                <Row testId="uw-pm" label="Property management fee" sub="The Underwriter's fee setting, below" value={neg(pm1)} />
                <Row testId="uw-noi" strong label="Net operating income" value={usd(noiNet)} />
                {seller > 0 && (<>
                  <GH>Against what you were told</GH>
                  <Row testId="uw-seller-noi" label="The seller's NOI" sub="From the pipeline deal or the NOI typed in Quick" value={usd(seller)} />
                  <Row testId="uw-vs-seller" label="Your underwriting" sub={`${usd(Math.abs(seller - noiNet))} ${noiNet <= seller ? "lower" : "higher"} than the seller's`} value={usd(noiNet)} />
                </>)}
                <GH>By year</GH>
                <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums" data-testid="uw-years">
                  <thead className="bg-gray-50 text-xs text-gray-600"><tr>{["Year", "Base rent", "Recoveries", "Expenses", "NOI before PM", "Leasing costs", "Occupancy"].map((h, i) => <th key={h} className={`px-2 py-1.5 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                  <tbody>{sched.years.map((r) => <tr key={r.year} className="border-t border-gray-100" data-testid="uw-year-row"><td className="px-2 py-1.5">{r.year}</td><td className="px-2 py-1.5 text-right">{usd(r.baseRent - r.freeRent)}</td><td className="px-2 py-1.5 text-right">{usd(r.recoveries)}</td><td className="px-2 py-1.5 text-right">{neg(r.opex)}</td><td className="px-2 py-1.5 text-right font-semibold">{usd(r.noi - r.generalVacancy * 0)}</td><td className="px-2 py-1.5 text-right">{neg(r.leasingCosts)}</td><td className="px-2 py-1.5 text-right">{pct(r.occupancyPct, 0)}</td></tr>)}</tbody>
                </table></div>
                <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">Base rent is after free rent. Leasing costs are tenant improvements and commissions, taken from cash flow below NOI in the year a lease starts. These years feed the cash flow and returns below.</p>
              </>)}
            </div>
          )}

          {tab === "property" && (
            <div data-testid="uw-property">
              <GH>Size and units</GH>
              {stats.fromRentRoll
                ? <Row testId="uw-sf" label="Total square feet" sub="From the rent roll" value={int(stats.sf)} />
                : <Num label="Total square feet" value={facts.sf} onChange={(v) => setFact("sf", v)} disabled={!factsEditable} suffix="SF" />}
              {stats.fromRentRoll
                ? <Row testId="uw-units" label="Number of units" sub="From the rent roll" value={int(stats.unitCount)} />
                : <Num label="Number of units" value={facts.unitCount} onChange={(v) => setFact("unitCount", v)} disabled={!factsEditable} />}
              <Row testId="uw-unit-size" label="Unit size" sub={stats.fromRentRoll ? `Average ${int(stats.avgSF)} SF` : sf && unitCount ? "Average, from the two figures above" : "Shown once there is a rent roll"} value={stats.fromRentRoll ? `${int(stats.minSF)} to ${int(stats.maxSF)} SF` : sf && unitCount ? `${int(sf / unitCount)} SF` : "—"} />
              <GH>Occupancy</GH>
              {stats.fromRentRoll
                ? <Row testId="uw-occupancy" label="Occupancy today" sub={`${int(stats.leasedSF)} SF leased · ${int(stats.vacantSF)} SF vacant (${stats.vacantUnits} unit${stats.vacantUnits === 1 ? "" : "s"})`} value={pct(stats.occupancyPct)} />
                : <Num label="Occupancy today" value={facts.occupancyPct} onChange={(v) => setFact("occupancyPct", v)} disabled={!factsEditable} suffix="%" />}
              {ready && <Row testId="uw-occ-y1" label={`Average occupancy, year 1 to ${hold}`} sub="From the rent roll and the Leasing assumptions" value={`${pct(sched.years[0].occupancyPct, 0)} to ${pct(sched.years.at(-1).occupancyPct, 0)}`} />}
              {stats.waltYears != null && <Row testId="uw-walt" label="Average remaining lease term" sub="Weighted by rent, as of today" value={`${stats.waltYears.toFixed(1)} years`} />}
              <GH>Building and site</GH>
              {PROPERTY_FACTS.filter(([k]) => !["unitCount", "occupancyPct"].includes(k)).map(([k, label, unit]) => <Num key={k} label={label} value={facts[k]} onChange={(v) => setFact(k, v)} disabled={!factsEditable} suffix={unit} />)}
              <GH>What the price means</GH>
              <Row testId="uw-price" label="Price" value={usd(inputs.purchasePrice)} />
              <Row testId="uw-price-psf" label="Price per square foot" value={sf > 0 ? `$${(inputs.purchasePrice / sf).toFixed(0)}` : "—"} />
              <Row testId="uw-cap" label="Cap rate on your Year 1 NOI" sub={seller > 0 && inputs.purchasePrice > 0 ? `On the seller's NOI: ${pct((seller / inputs.purchasePrice) * 100, 2)}` : ""} value={result?.years?.[0] && inputs.purchasePrice > 0 ? pct((result.years[0].noi / inputs.purchasePrice) * 100, 2) : "—"} />
              <Row testId="uw-price-unit" label="Price per unit" value={unitCount > 0 ? usd(inputs.purchasePrice / unitCount) : "—"} />
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500" data-testid="uw-facts-source">{pipelineRow ? "These are the pipeline deal's details: a change here changes the deal in Pipeline, and the other way round." : "This deal is not in the pipeline, so its details are kept with this underwriting."} With a rent roll, size, units and occupancy come from it.</p>
            </div>
          )}

          {tab === "rentroll" && (
            <div data-testid="uw-rentroll">
              <div className="overflow-x-auto border-t border-gray-100"><table className="w-full text-sm tabular-nums" data-testid="uw-units-table">
                <thead className="bg-gray-50 text-xs text-gray-600"><tr>{["Unit", "Tenant", "SF", "Rent / SF", "Start", "Expiry", "Bump %", "Lease type", "Cap %", ""].map((h) => <th key={h} className="whitespace-nowrap px-1.5 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
                <tbody>{(d.units ?? []).map((u) => (
                  <tr key={u.id} className="border-t border-gray-100" data-testid="uw-unit-row">
                    <td className="px-1.5 py-1"><input aria-label="Unit" value={u.name ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { name: e.target.value })} className={`${inp} w-20`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Tenant" value={u.tenant ?? ""} placeholder="Vacant" disabled={!canEdit} onChange={(e) => setUnit(u.id, { tenant: e.target.value })} className={`${inp} w-40`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Unit SF" type="number" value={u.sf ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { sf: numOf(e.target.value) })} className={`${inp} w-20 text-right`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Rent per SF" type="number" step="0.01" value={u.rentPSF ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { rentPSF: numOf(e.target.value) })} className={`${inp} w-20 text-right`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Lease start" type="date" value={u.start ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { start: e.target.value })} className={`${inp} w-32`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Lease expiry" type="date" value={u.expiry ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { expiry: e.target.value })} className={`${inp} w-32`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Rent bump" type="number" step="0.25" value={u.bumpPct ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { bumpPct: numOf(e.target.value) })} className={`${inp} w-16 text-right`} /></td>
                    <td className="px-1.5 py-1"><select aria-label="Lease type" value={u.type ?? "nnn"} disabled={!canEdit} onChange={(e) => setUnit(u.id, { type: e.target.value })} className={`${inp} w-32`}>{LEASE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
                    <td className="px-1.5 py-1"><input aria-label="Recovery cap" type="number" step="0.5" placeholder="none" value={u.capPct ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { capPct: numOf(e.target.value) })} className={`${inp} w-16 text-right`} /></td>
                    <td className="px-1.5 py-1">{canEdit && <button type="button" aria-label={`Remove ${u.name || "unit"}`} onClick={() => setDetail((x) => ({ ...x, units: x.units.filter((z) => z.id !== u.id) }))} className="text-xs text-red-700 hover:underline">Remove</button>}</td>
                  </tr>
                ))}</tbody>
                {(d.units ?? []).length > 0 && <tfoot className="border-t-2 border-gray-200 font-semibold"><tr data-testid="uw-units-total"><td className="px-1.5 py-1.5" colSpan={2}>Total</td><td className="px-1.5 py-1.5 text-right">{int(stats.sf)}</td><td className="px-1.5 py-1.5 text-right">{psf(stats.avgRentPSF)}</td><td colSpan={6} className="px-1.5 py-1.5 text-xs font-normal text-gray-500">{usd(stats.baseRent)} a year in place · {pct(stats.occupancyPct)} leased</td></tr></tfoot>}
              </table></div>
              {canEdit && <div className="border-t border-gray-100 px-3 py-2"><button type="button" data-testid="uw-add-unit" onClick={() => setDetail((x) => ({ ...x, units: [...(x.units ?? []), makeUnit({ name: `Unit ${(x.units ?? []).length + 1}` })] }))} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700">Add unit</button> <span className="ml-2 text-xs text-gray-500">A unit with no tenant or no rent is vacant. Cap %: an optional limit on how fast that tenant&apos;s recoveries can grow.</span></div>}
              <GH>Rollover, year by year</GH>
              {rolloverByYear(d).length === 0 ? <p className="border-t border-gray-100 px-3 py-2 text-sm text-gray-600">No expiry dates yet.</p> : rolloverByYear(d).map((x) => <Row key={x.year} testId="uw-rollover" label={`${x.year}: ${x.units.join(", ")}`} sub={`${usd(x.rent)} of rent`} value={`${int(x.sf)} SF · ${pct(x.pct, 0)}`} />)}
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">At each expiry the space rolls on the Leasing assumptions: renew or re-let, downtime, free rent, tenant improvements and commission.</p>
            </div>
          )}

          {tab === "leasing" && (() => { const L = d.leasing ?? {}; const b = blendedRoll(L, Math.min(1, Math.max(0, (Number(L.renewalProbPct) || 0) / 100))); return (
            <div data-testid="uw-leasing">
              <GH>Market</GH>
              <Num label="Market rent" value={L.marketRentPSF} onChange={(v) => setLeasing({ marketRentPSF: v })} disabled={!canEdit} suffix="$ / SF" step="0.25" />
              <Num label="Market rent growth" value={L.marketGrowthPct} onChange={(v) => setLeasing({ marketGrowthPct: v })} disabled={!canEdit} suffix="% a year" step="0.25" />
              <Num label="General vacancy" value={L.generalVacancyPct} onChange={(v) => setLeasing({ generalVacancyPct: v })} disabled={!canEdit} suffix="%" step="0.5" />
              <Num label="Renewal probability" value={L.renewalProbPct} onChange={(v) => setLeasing({ renewalProbPct: v })} disabled={!canEdit} suffix="%" step="5" />
              <Num label="A vacant unit leases in month" value={L.vacantLeaseUpMonth} onChange={(v) => setLeasing({ vacantLeaseUpMonth: v })} disabled={!canEdit} suffix="after closing" step="1" />
              <label className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-1.5 text-sm"><span>New leases are</span><select aria-label="New lease type" value={L.newLeaseType ?? "nnn"} disabled={!canEdit} onChange={(e) => setLeasing({ newLeaseType: e.target.value })} className={`${inp} w-40`}>{LEASE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <GH>When a lease expires</GH>
              <div className="overflow-x-auto border-t border-gray-100"><table className="w-full text-sm tabular-nums" data-testid="uw-roll-table">
                <thead className="bg-gray-50 text-xs text-gray-600"><tr><th className="px-2 py-1.5 text-left font-medium" /><th className="px-2 py-1.5 text-right font-medium">Renewal</th><th className="px-2 py-1.5 text-right font-medium">New tenant</th><th className="px-2 py-1.5 text-right font-medium">Blended</th></tr></thead>
                <tbody>{[["downtimeMonths", "Downtime (months)", (v) => `${v}`, 1], ["freeRentMonths", "Free rent (months)", (v) => v.toFixed(1), 1], ["tiPSF", "Tenant improvements ($ / SF)", (v) => `$${v.toFixed(2)}`, 0.5], ["lcPct", "Commission (% of the lease's rent)", (v) => `${v.toFixed(1)}%`, 0.5], ["termYears", "Lease term (years)", () => `${(b.termMonths / 12).toFixed(1)}`, 1], ["bumpPct", "Rent bumps (% a year)", (v) => `${v.toFixed(1)}%`, 0.25]].map(([k, label, fmt, step]) => (
                  <tr key={k} className="border-t border-gray-100"><td className="px-2 py-1">{label}</td>
                    {["renew", "fresh"].map((col) => <td key={col} className="px-2 py-1 text-right"><input aria-label={`${label}: ${col === "renew" ? "renewal" : "new tenant"}`} type="number" step={step} value={L[col]?.[k] ?? ""} disabled={!canEdit} onChange={(e) => setCol(col, { [k]: numOf(e.target.value) })} className={`${inp} ml-auto w-20 text-right`} /></td>)}
                    <td className="px-2 py-1 text-right text-gray-600" data-testid={`uw-blend-${k}`}>{fmt(k === "termYears" ? b.termMonths / 12 : b[k])}</td></tr>
                ))}</tbody>
              </table></div>
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">Each expiring lease rolls on the Blended column: the renewal and new-tenant figures weighted by the renewal probability. The new rent is the market rent of that month. A vacant unit leases on the New tenant column.</p>
            </div>
          ); })()}

          {tab === "expenses" && (() => { const lines = d.expenses ?? []; const amt = lines.map((x) => expenseForYear(x, 1, { price: inputs.purchasePrice, tax: d.tax })); const total = amt.reduce((s, a) => s + a, 0); const tx = { ...DEFAULT_TAX, ...(d.tax ?? {}) }; const taxLine = lines.find((x) => x.kind === "tax"); const newTax = (Number(inputs.purchasePrice) || 0) * ((Number(tx.ratePct) || 0) / 100); return (
            <div data-testid="uw-expenses">
              <div className="overflow-x-auto border-t border-gray-100"><table className="w-full text-sm tabular-nums" data-testid="uw-expense-table">
                <thead className="bg-gray-50 text-xs text-gray-600"><tr>{["Expense", "Today, a year", "Year 1", "/ SF", "Growth %", "Billed back", ""].map((h, i) => <th key={h} className={`whitespace-nowrap px-1.5 py-1.5 font-medium ${i && i < 5 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                <tbody>{lines.map((x, i) => (
                  <tr key={x.id} className="border-t border-gray-100" data-testid="uw-expense-row">
                    <td className="px-1.5 py-1"><input aria-label="Expense name" value={x.name ?? ""} disabled={!canEdit || x.kind === "tax"} onChange={(e) => setExpense(x.id, { name: e.target.value })} className={`${inp} w-40`} /></td>
                    <td className="px-1.5 py-1 text-right"><MoneyInput aria-label={`${x.name || "Expense"}: today`} type="number" value={x.annual ?? ""} disabled={!canEdit} onChange={(e) => setExpense(x.id, { annual: numOf(e.target.value) })} className={`${inp} ml-auto w-28 text-right`} /></td>
                    <td className="px-1.5 py-1 text-right font-semibold">{usd(amt[i])}</td>
                    <td className="px-1.5 py-1 text-right">{sf > 0 ? psf(amt[i] / sf) : "—"}</td>
                    <td className="px-1.5 py-1 text-right"><input aria-label={`${x.name || "Expense"}: growth`} type="number" step="0.25" value={x.growthPct ?? ""} disabled={!canEdit} onChange={(e) => setExpense(x.id, { growthPct: numOf(e.target.value) })} className={`${inp} ml-auto w-16 text-right`} /></td>
                    <td className="px-1.5 py-1"><input aria-label={`${x.name || "Expense"}: billed back to tenants`} type="checkbox" checked={!!x.recoverable} disabled={!canEdit} onChange={(e) => setExpense(x.id, { recoverable: e.target.checked })} /></td>
                    <td className="px-1.5 py-1">{canEdit && x.kind !== "tax" && <button type="button" onClick={() => setDetail((z) => ({ ...z, expenses: z.expenses.filter((e) => e.id !== x.id) }))} className="text-xs text-red-700 hover:underline">Remove</button>}</td>
                  </tr>
                ))}</tbody>
                <tfoot className="border-t-2 border-gray-200 font-semibold"><tr data-testid="uw-expense-total"><td className="px-1.5 py-1.5" colSpan={2}>Total</td><td className="px-1.5 py-1.5 text-right">{usd(total)}</td><td className="px-1.5 py-1.5 text-right">{sf > 0 ? psf(total / sf) : "—"}</td><td colSpan={3} /></tr></tfoot>
              </table></div>
              {canEdit && <div className="border-t border-gray-100 px-3 py-2"><button type="button" data-testid="uw-add-expense" onClick={() => setDetail((x) => ({ ...x, expenses: [...(x.expenses ?? []), makeExpense({ name: "New expense" })] }))} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700">Add expense</button> <span className="ml-2 text-xs text-gray-500">The property management fee is set with the Underwriter&apos;s fees below, and is not billed back.</span></div>}
              <GH>Property tax reassessment</GH>
              <label className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-1.5 text-sm"><span>Reassess on the purchase price</span><input aria-label="Reassess property taxes on the purchase price" type="checkbox" checked={!!tx.reassess} disabled={!canEdit} onChange={(e) => setTax({ reassess: e.target.checked })} /></label>
              <Num label="Tax rate" value={tx.ratePct} onChange={(v) => setTax({ ratePct: v })} disabled={!canEdit || !tx.reassess} suffix="% of price" step="0.05" />
              <Num label="From year" value={tx.startYear} onChange={(v) => setTax({ startYear: v })} disabled={!canEdit || !tx.reassess} suffix="" step="1" />
              <Num label="Growth after that" value={tx.growthPct} onChange={(v) => setTax({ growthPct: v })} disabled={!canEdit || !tx.reassess} suffix="% a year" step="0.25" />
              <Row testId="uw-tax-now" label="Taxes today" sub="The seller's bill" value={usd(Number(taxLine?.annual) || 0)} />
              {tx.reassess && Number(tx.ratePct) > 0 && (<>
                <Row testId="uw-tax-new" label="Reassessed on your price" sub={`${usd(inputs.purchasePrice)} × ${Number(tx.ratePct).toFixed(2)}%, from year ${Math.max(1, Math.round(Number(tx.startYear) || 1))}`} value={usd(newTax)} />
                <Row testId="uw-tax-increase" label="Increase" sub={stats.sf > 0 && taxLine?.recoverable ? `About ${usd((newTax - (Number(taxLine?.annual) || 0)) * (stats.leasedSF / stats.sf))} is billed back to today's tenants; the rest falls on vacant space` : ""} value={usd(newTax - (Number(taxLine?.annual) || 0))} />
              </>)}
              <GH>Recoveries</GH>
              <Row testId="uw-rec-y1" label="Recovered from tenants, year 1" sub="NNN: the tenant's share of what is billed back. Modified gross: its share of the increase over its base year. Gross: none." value={usd(y1?.recoveries ?? 0)} />
            </div>
          ); })()}
        </>
      )}
    </section>
  );
}
