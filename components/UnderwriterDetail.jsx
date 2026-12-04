"use client";

// 1.2.3 (user, 11/30): the detailed Underwriter, part 1. Quick | Detailed,
// and in Detailed five sub-tabs: Summary, Property, Rent roll, Leasing,
// Expenses. 1.2.4, part 2: Capital (projects by year and a reserve), Debt
// (structure and sizing tests) and Exit (the sale and the break-evens). The NOI is built from the leases and expenses
// (lib/underwriterDetail.js) and written where the Underwriter's model reads
// it, so every figure below this card follows it. The property's description
// is the pipeline deal's own (entered in Pipeline); it is shown and edited
// here, not kept a second time. Mockup: docs/mockups/underwriter_detail_*.
import { sicLabel } from "@/lib/sicCodes";
import { useMemo, useState } from "react";
import MoneyInput from "@/components/MoneyInput";
import { PROPERTY_FACTS } from "@/lib/pipeline";
import { underwriterBreakEven } from "@/lib/assetMetrics";
import { DEFAULT_CAPITAL, DEFAULT_DEBT, DEFAULT_EXIT, DEFAULT_TAX, DETAIL_TABS, LEASE_TYPES, blendedRoll, detailReady, detailSchedule, detailTerms, expenseForYear, makeExpense, makeProject, makeUnit, newDetail, propertyStats, rolloverByYear, setDetailEnabled, withDetail } from "@/lib/underwriterDetail";
import { exitCapForIrr } from "@/lib/quickUnderwrite";
import { PROJECT_TYPES } from "@/lib/capitalProjects";
import { todayLocalISO } from "@/lib/today";

const usd = (v) => (v == null || !Number.isFinite(v) ? "—" : `${v < 0 ? "(" : ""}$${Math.abs(Math.round(v)).toLocaleString("en-US")}${v < 0 ? ")" : ""}`);
const neg = (v) => (v == null || !Number.isFinite(v) ? "—" : `($${Math.abs(Math.round(v)).toLocaleString("en-US")})`);
const int = (v) => (v == null || !Number.isFinite(v) ? "—" : Math.round(v).toLocaleString("en-US"));
const pct = (v, d = 1) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}%`);
const psf = (v) => (v == null || !Number.isFinite(v) ? "—" : `$${v.toFixed(2)}`);
const numOf = (s) => (s === "" || s == null ? null : Number(s));
const inp = "w-full rounded border border-gray-300 px-1.5 py-1 text-sm disabled:bg-gray-50";
const box = "shrink-0 rounded border border-gray-300 px-1.5 py-1 text-sm disabled:bg-gray-50"; // a number box of a fixed width (1.2.4: w-full was squeezing its label on a phone)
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
      {money ? <MoneyInput aria-label={label} type="number" value={value ?? ""} disabled={disabled} onChange={(e) => onChange(numOf(e.target.value))} className={`${box} ${w} text-right`} />
        : <input aria-label={label} type="number" step={step} value={value ?? ""} disabled={disabled} onChange={(e) => onChange(numOf(e.target.value))} className={`${box} ${w} text-right`} />}
      {suffix ? <span className="w-14 text-xs leading-tight text-gray-500">{suffix}</span> : null}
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
  // 1.2.4: capital, debt and exit. A deal detailed in 1.2.3 has none of the three until one is edited.
  const setCapital = (patch) => setDetail((x) => ({ ...x, capital: { ...DEFAULT_CAPITAL, ...(x.capital ?? {}), ...patch } }));
  const setProject = (id, patch) => setDetail((x) => ({ ...x, capital: { ...DEFAULT_CAPITAL, ...(x.capital ?? {}), projects: (x.capital?.projects ?? []).map((p) => (p.id === id ? { ...p, ...patch } : p)) } }));
  const setDebt = (patch) => setDetail((x) => ({ ...x, debt: { ...DEFAULT_DEBT, ...(x.debt ?? {}), ...patch } }));
  const setExit = (patch) => setDetail((x) => ({ ...x, exit: { ...DEFAULT_EXIT, forwardNoi: !!x.exit?.forwardNoi, ...(x.exit ?? {}), ...patch } }));
  const setQ = (k) => (v) => onChange((prev) => ({ ...prev, [k]: v ?? 0 }));
  const X = useMemo(() => detailTerms(inputs), [inputs]);
  // The property's description: the pipeline deal's own when the deal is in the pipeline, else kept with this underwriting.
  const facts = pipelineRow ?? d?.property ?? {};
  const setFact = (k, v) => (pipelineRow ? onRowChange?.({ [k]: v }) : setDetail((x) => ({ ...x, property: { ...(x.property ?? {}), [k]: v } })));
  const factsEditable = canEdit && (pipelineRow ? !!onRowChange : true);
  const sf = stats.fromRentRoll ? stats.sf : Number(facts.sf) || stats.sf || 0;
  const unitCount = stats.fromRentRoll ? stats.unitCount : facts.unitCount ?? null;
  const occupancy = stats.fromRentRoll ? stats.occupancyPct : facts.occupancyPct ?? null;

  const modeBtn = (k, label) => <button type="button" role="tab" aria-selected={on === (k === "detailed")} disabled={!canEdit} data-testid={`uw-mode-${k}`} onClick={() => onChange((prev) => setDetailEnabled(prev, k === "detailed"))} data-on={on === (k === "detailed")} className="tog">{label}</button>;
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
            {DETAIL_TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} data-testid="uw-detail-tab" onClick={() => setTab(k)} data-on={tab === k} className="tog">{l}</button>)}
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
                  <thead className="bg-gray-50 text-xs text-gray-600"><tr>{["Year", "Base rent", "Recoveries", "General vacancy", "Expenses", "NOI before PM", "Leasing costs", "Occupancy"].map((h, i) => <th key={h} className={`px-2 py-1.5 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                  <tbody>{sched.years.map((r) => <tr key={r.year} className="border-t border-gray-100" data-testid="uw-year-row"><td className="px-2 py-1.5">{r.year}</td><td className="px-2 py-1.5 text-right">{usd(r.baseRent - r.freeRent)}</td><td className="px-2 py-1.5 text-right">{usd(r.recoveries)}</td><td className="px-2 py-1.5 text-right" data-testid="uw-year-vacancy">{neg(r.generalVacancy)}</td><td className="px-2 py-1.5 text-right">{neg(r.opex)}</td><td className="px-2 py-1.5 text-right font-semibold">{usd(r.noi)}</td><td className="px-2 py-1.5 text-right">{neg(r.leasingCosts)}</td><td className="px-2 py-1.5 text-right">{pct(r.occupancyPct, 0)}</td></tr>)}</tbody>
                </table></div>
                <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">Base rent is after free rent. General vacancy is the allowance on full income, less the empty space already in the rent roll. Each year: base rent + recoveries − general vacancy − expenses = NOI before the property management fee. Leasing costs are tenant improvements and commissions, taken from cash flow below NOI in the year a lease starts. These years feed the cash flow and returns below.</p>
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
                <thead className="bg-gray-50 text-xs text-gray-600"><tr>{["Unit", "Tenant", "SIC", "SF", "Rent / SF", "Start", "Expiry", "Bump %", "Lease type", "Cap %", ""].map((h) => <th key={h} className="whitespace-nowrap px-1.5 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
                <tbody>{(d.units ?? []).map((u) => (
                  <tr key={u.id} className="border-t border-gray-100" data-testid="uw-unit-row">
                    <td className="px-1.5 py-1"><input aria-label="Unit" value={u.name ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { name: e.target.value })} className={`${inp} w-20`} /></td>
                    <td className="px-1.5 py-1"><input aria-label="Tenant" value={u.tenant ?? ""} placeholder="Vacant" disabled={!canEdit} onChange={(e) => setUnit(u.id, { tenant: e.target.value })} className={`${inp} w-40`} /></td>
                    {/* 1.2.6: the tenant's SIC code (the IC memo's tenant roster shows it) */}
                    <td className="px-1.5 py-1"><input aria-label="SIC code" inputMode="numeric" maxLength={4} placeholder="SIC" title={sicLabel(u.sicCode) || "The tenant's four-digit SIC code"} value={u.sicCode ?? ""} disabled={!canEdit} onChange={(e) => setUnit(u.id, { sicCode: e.target.value.replace(/[^0-9]/g, "").slice(0, 4) })} className={`${inp} w-16`} /></td>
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

          {tab === "capital" && (() => { const projects = d.capital?.projects ?? []; const total = projects.reduce((t, p) => t + (Number(p.budget) || 0), 0); const lender = projects.reduce((t, p) => t + (p.lenderFunded !== false ? Number(p.budget) || 0 : 0), 0); return (
            <div data-testid="uw-capital">
              <div className="overflow-x-auto border-t border-gray-100"><table className="w-full text-sm tabular-nums" data-testid="uw-project-table">
                <thead className="bg-gray-50 text-xs text-gray-600"><tr>{["Project", "Type", "Year", "Budget", "Paid by", "Notes", ""].map((h) => <th key={h} className="whitespace-nowrap px-1.5 py-1.5 text-left font-medium">{h}</th>)}</tr></thead>
                <tbody>{projects.map((p) => (
                  <tr key={p.id} className="border-t border-gray-100" data-testid="uw-project-row">
                    <td className="px-1.5 py-1"><input aria-label="Project name" value={p.project ?? ""} disabled={!canEdit} onChange={(e) => setProject(p.id, { project: e.target.value })} className={`${inp} w-44`} /></td>
                    <td className="px-1.5 py-1"><select aria-label="Project type" value={p.type ?? "Other"} disabled={!canEdit} onChange={(e) => setProject(p.id, { type: e.target.value })} className={`${inp} w-36`}>{PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></td>
                    <td className="px-1.5 py-1"><input aria-label="Project year" type="number" min="1" step="1" value={p.year ?? ""} disabled={!canEdit} onChange={(e) => setProject(p.id, { year: numOf(e.target.value) })} className={`${inp} w-14 text-right`} /></td>
                    <td className="px-1.5 py-1"><MoneyInput aria-label="Project budget" type="number" value={p.budget ?? ""} disabled={!canEdit} onChange={(e) => setProject(p.id, { budget: numOf(e.target.value) })} className={`${inp} w-28 text-right`} /></td>
                    <td className="px-1.5 py-1"><select aria-label="Project paid by" value={p.lenderFunded !== false ? "lender" : "equity"} disabled={!canEdit} onChange={(e) => setProject(p.id, { lenderFunded: e.target.value === "lender" })} className={`${inp} w-24`}><option value="lender">Loan</option><option value="equity">Equity</option></select></td>
                    <td className="px-1.5 py-1"><input aria-label="Project notes" value={p.notes ?? ""} disabled={!canEdit} onChange={(e) => setProject(p.id, { notes: e.target.value })} className={`${inp} w-48`} /></td>
                    <td className="px-1.5 py-1">{canEdit && <button type="button" aria-label={`Remove ${p.project || "project"}`} onClick={() => setCapital({ projects: projects.filter((z) => z.id !== p.id) })} className="text-xs text-red-700 hover:underline">Remove</button>}</td>
                  </tr>
                ))}</tbody>
                {projects.length > 0 && <tfoot className="border-t-2 border-gray-200 font-semibold"><tr data-testid="uw-project-total"><td className="px-1.5 py-1.5" colSpan={3}>Total</td><td className="px-1.5 py-1.5 text-right">{usd(total)}</td><td colSpan={3} className="px-1.5 py-1.5 text-xs font-normal text-gray-500">{usd(lender)} from the loan · {usd(total - lender)} from equity</td></tr></tfoot>}
              </table></div>
              {canEdit && <div className="border-t border-gray-100 px-3 py-2"><button type="button" data-testid="uw-add-project" onClick={() => setCapital({ projects: [...projects, makeProject()] })} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700">Add project</button> <span className="ml-2 text-xs text-gray-500">{projects.length ? "This list is the capital budget the model uses." : `No projects yet: the model uses the single Capex figure below (${usd(inputs.capex ?? 0)}).`}</span></div>}
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">A project paid by the loan is held back inside the loan at closing and drawn evenly through its year, with interest from each draw. Equity for the whole plan is counted at closing. At closing the list becomes the asset&apos;s capital plan in the Asset Business Plan.</p>
              <GH>Reserves</GH>
              <Num label="Capital reserve" value={d.capital?.reservePSF} onChange={(v) => setCapital({ reservePSF: v })} disabled={!canEdit} suffix="$ / SF a year" step="0.05" />
              <Row testId="uw-reserve" label="Reserve a year" sub={X?.reserveSF > 0 ? `${int(X.reserveSF)} SF, taken from cash flow below NOI` : "Add the rent roll (or the square feet) to work it out"} value={usd(X?.reserveAnnual ?? 0)} />
              <Row testId="uw-leasing-costs" label="Leasing costs (TI and commissions)" sub="From the Leasing sub-tab, charged in the year each lease starts" value={sched ? usd(sched.years.slice(0, hold).reduce((t, r) => t + r.leasingCosts, 0)) : "—"} />
            </div>
          ); })()}

          {tab === "debt" && (() => { const dbt = { ...DEFAULT_DEBT, ...(d.debt ?? {}) }; const fixed = dbt.rateType === "fixed"; const sz = result?.sizing; const y1r = result?.years?.[0]; const lim = (k) => sz?.tests.find((t) => t.key === k)?.amount; return (
            <div data-testid="uw-debt">
              <GH>Loan</GH>
              <label className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-1.5 text-sm"><span>Rate type</span><select aria-label="Rate type" value={dbt.rateType} disabled={!canEdit} onChange={(e) => setDebt({ rateType: e.target.value })} className={`${inp} w-40`}><option value="floating">Floating (SOFR + spread)</option><option value="fixed">Fixed</option></select></label>
              {fixed
                ? <Num label="Fixed rate" value={dbt.fixedRatePct} onChange={(v) => setDebt({ fixedRatePct: v })} disabled={!canEdit} suffix="%" step="0.05" />
                : <Num label="Spread over SOFR" value={inputs.spreadPct} onChange={setQ("spreadPct")} disabled={!canEdit} suffix="%" step="0.05" />}
              {fixed && !(Number(dbt.fixedRatePct) > 0) && <p className="border-t border-gray-100 px-3 py-2 text-xs text-amber-800">Type the fixed rate. Until then the loan is floating.</p>}
              <Row testId="uw-rate" label="Rate in year 1" sub={X?.rateType === "fixed" ? "Fixed for the whole loan; no rate cap is bought" : "SOFR from the curve below, limited by the rate cap, plus the spread"} value={y1r ? pct(y1r.rate * 100, 2) : "—"} />
              <Num label="Amortization" value={inputs.amortYears} onChange={setQ("amortYears")} disabled={!canEdit} suffix="years" step="5" />
              <Num label="Interest-only" value={dbt.ioYears} onChange={(v) => setDebt({ ioYears: v })} disabled={!canEdit || !(Number(inputs.amortYears) > 0)} suffix="years" step="1" />
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">{Number(inputs.amortYears) > 0 ? `Interest-only for ${Math.max(0, Math.round(Number(dbt.ioYears) || 0))} year${Math.round(Number(dbt.ioYears) || 0) === 1 ? "" : "s"}, then a ${inputs.amortYears}-year amortization.` : "Amortization 0: the loan is interest-only for the whole hold."}</p>
              <Num label="Origination fee" value={dbt.originationFeePct} onChange={(v) => setDebt({ originationFeePct: v })} disabled={!canEdit} suffix="% of loan" step="0.25" />
              <Row testId="uw-orig-fee" label="Origination fee, at closing" value={usd(result?.originationFee ?? 0)} />
              <Row testId="uw-holdback" label="Held back for capital projects" sub="The projects marked Loan on the Capital sub-tab, drawn as the work is done" value={usd(result?.capexHoldback ?? 0)} />
              <GH>Sizing tests</GH>
              <Num label="Loan to value, limit" value={inputs.ltvPct} onChange={setQ("ltvPct")} disabled={!canEdit} suffix="% of price" step="1" />
              <Num label="Debt service coverage, minimum" value={dbt.minDscr} onChange={(v) => setDebt({ minDscr: v })} disabled={!canEdit} suffix="x" step="0.05" />
              <Num label="Debt yield, minimum" value={dbt.minDebtYieldPct} onChange={(v) => setDebt({ minDebtYieldPct: v })} disabled={!canEdit} suffix="%" step="0.25" />
              <div data-testid="uw-sizing-table">
                <Row testId="uw-test-ltv" label={<>Loan to value{sz?.binding === "ltv" && <span className="ml-2 whitespace-nowrap rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">Sets the loan</span>}</>} sub={`Limit ${pct(Number(inputs.ltvPct), 1)}: allows a loan of ${usd(lim("ltv"))}`} value={result && inputs.purchasePrice > 0 ? pct((result.loan / inputs.purchasePrice) * 100, 1) : "—"} />
                <Row testId="uw-test-dscr" label={<>Debt service coverage{sz?.binding === "dscr" && <span className="ml-2 whitespace-nowrap rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">Sets the loan</span>}</>} sub={Number(dbt.minDscr) > 0 ? `Minimum ${Number(dbt.minDscr).toFixed(2)}x: allows a loan of ${usd(lim("dscr"))}` : "No minimum typed"} value={y1r && Number.isFinite(y1r.dscr) ? `${y1r.dscr.toFixed(2)}x` : "—"} />
                <Row testId="uw-test-dy" label={<>Debt yield{sz?.binding === "dy" && <span className="ml-2 whitespace-nowrap rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">Sets the loan</span>}</>} sub={Number(dbt.minDebtYieldPct) > 0 ? `Minimum ${pct(Number(dbt.minDebtYieldPct), 2)}: allows a loan of ${usd(lim("dy"))}` : "No minimum typed"} value={y1r && Number.isFinite(y1r.debtYield) ? pct(y1r.debtYield, 1) : "—"} />
              </div>
              <Row testId="uw-loan" strong label="Loan amount" sub={sz ? `The smallest the tests allow: set by ${sz.bindingName.toLowerCase()}` : ""} value={usd(result?.loan)} />
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">The tests use the Year 1 NOI after the management fee and the year 1 rate (interest only when the loan has an interest-only period or no amortization). The figure on the right of each test is this loan&apos;s own, in year 1. The rate cap, the loan term and its extensions are with the Underwriter&apos;s loan settings below.</p>
            </div>
          ); })()}

          {tab === "exit" && (() => { const ex = { ...DEFAULT_EXIT, forwardNoi: !!d.exit?.forwardNoi, ...(d.exit ?? {}) }; const last = result?.years?.at(-1); const be = underwriterBreakEven(inputs, result)?.breakEvenPct ?? null; /* 1.3.3.5.2 (E60): the one function, also behind the "Loan and equity figures" fold */ const target = Number(ex.targetIrrPct) || 10; const beCap = result ? exitCapForIrr(inputs, target) : null; return (
            <div data-testid="uw-exit">
              <GH>Sale</GH>
              <Num label="Hold" value={inputs.holdYears} onChange={(v) => onChange((prev) => ({ ...prev, holdYears: Math.max(1, Math.round(v || 1)) }))} disabled={!canEdit} suffix="years" step="1" />
              <Num label="Exit cap rate" value={inputs.exitCapPct} onChange={setQ("exitCapPct")} disabled={!canEdit} suffix="%" step="0.25" />
              <label className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-1.5 text-sm"><span>Applied to the NOI of</span><select aria-label="Exit NOI" value={ex.forwardNoi ? "forward" : "final"} disabled={!canEdit} onChange={(e) => setExit({ forwardNoi: e.target.value === "forward" })} className={`${inp} w-56`}><option value="forward">The year after the sale (year {hold + 1})</option><option value="final">The final year of the hold (year {hold})</option></select></label>
              <Num label="Sale costs" value={inputs.saleCostPct} onChange={setQ("saleCostPct")} disabled={!canEdit} suffix="%" step="0.25" />
              <Row testId="uw-exit-noi" label={`NOI the sale is priced on (year ${ex.forwardNoi ? hold + 1 : hold})`} sub="After the property management fee" value={usd(last?.exitNoi)} />
              <Row testId="uw-sale-price" strong label="Sale price" sub={sf > 0 && last ? `$${(last.salePrice / sf).toFixed(0)} per square foot` : ""} value={usd(last?.salePrice)} />
              <Row testId="uw-sale-net" label="After sale costs and the loan payoff" value={last ? usd(last.salePrice - last.saleCosts - last.loanPayoff) : "—"} />
              <GH>Break-evens</GH>
              <Row testId="uw-be-occ" label="Break-even occupancy, year 1" sub="The share of full income needed to cover expenses, the management fee and debt service" value={be != null ? pct(be, 0) : "—"} />
              <Num label="Target IRR" value={ex.targetIrrPct} onChange={(v) => setExit({ targetIrrPct: v })} disabled={!canEdit} suffix="%" step="1" />
              <Row testId="uw-be-cap" label={`Exit cap where the IRR is ${target}%`} sub={beCap != null ? `${beCap >= Number(inputs.exitCapPct) ? `${((beCap - Number(inputs.exitCapPct)) * 100).toFixed(0)} basis points of room over your ${Number(inputs.exitCapPct).toFixed(2)}%` : `Your ${Number(inputs.exitCapPct).toFixed(2)}% exit cap already misses it`}` : "No exit cap gives that return"} value={beCap != null ? pct(beCap, 2) : "—"} />
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">The table of returns at each exit cap rate from 4.0% to 7.0% is at the foot of this page.</p>
            </div>
          ); })()}
        </>
      )}
    </section>
  );
}
