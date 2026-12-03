"use client";

import HowThisWorks from "@/components/HowThisWorks";
import { ExitCapNote, ServiceMarketView } from "@/components/ServiceComps";
import { hasProjects } from "@/lib/capitalProjects";
import { mixLine, mixToday } from "@/lib/unitMix";
import UwVsActual from "@/components/UwVsActual";
import FundTypeBadge from "@/components/FundTypeBadge";
import { fundOptionLabel } from "@/lib/fundTypes";
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_FUND_TERMS, downloadBlob, safeFileName } from "@/lib/fundTerms";
import { assetSummary, assetSummaryXlsx } from "@/lib/assetSummary";
import { quarterLabel } from "@/lib/valuations";
import { listLeases } from "@/lib/leaseDocs";
import { leaseSummaryByDeal } from "@/lib/leaseViews";
import { IcVarianceTable } from "@/components/Documents";
import { todayLocalISO } from "@/lib/today";
import { moneyShort } from "@/lib/format";
import CardSwitch from "@/components/CardSwitch";
import ProfitSplit from "@/components/ProfitSplit";

const fmt = (v, d = 0) => (v == null || !isFinite(v) ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmtM = (v) => moneyShort(v);
const fmtPct = (v, d = 1) => (v == null || !isFinite(v) ? "—" : `${v.toFixed(d)}%`);
const fmtX = (v) => (v == null || !isFinite(v) ? "—" : `${v.toFixed(2)}x`);
const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${Number(m)}/${Number(d)}/${y.slice(2)}`;
};

const STATUS = {
  Owned: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Pipeline: "bg-blue-50 text-blue-700 border-blue-200",
  Sold: "bg-gray-100 text-gray-600 border-gray-200",
};
const FUNDING = {
  "Capital call": "text-gray-700",
  "Sub line": "text-gray-700",
  "Call + line": "text-gray-700",
  "Not tagged": "text-amber-700",
  "—": "text-gray-500",
};

// "3 of 4": leases abstracted of those on the Leases tab.
function LeasesCell({ info }) {
  if (!info) return <span className="text-gray-500" title="No lease documents on the Leases tab">—</span>;
  const plural = info.leases === 1 ? "" : "s";
  const risk = info.highRisks ? `; ${info.highRisks} high risk flag${info.highRisks === 1 ? "" : "s"}` : "";
  const title = `${info.leases} lease${plural} on the Leases tab: ${info.abstracted} abstracted, ${info.applied} applied to the rent roll${risk}`;
  const short = info.abstracted < info.leases;
  return <span title={title} className={short ? "text-amber-700" : ""}>{info.abstracted} of {info.leases}</span>;
}

// [key, header, render(row), sortValue(row), group]
// 1.2.1 (mockup F): the figures on an asset's card on a phone, and their labels there.
const CARD_FIGURES = { sf: "Square feet", occupancy: "Occupancy", price: "Price", equity: "Equity", irr: "IRR", em: "Multiple", fv: "Fair value", nav: "NAV" };
const cardOf = (key) => (key === "status" ? "chip" : CARD_FIGURES[key]);
const COLUMNS = [
  ["location", "Location", (r) => r.location || <span className="text-gray-500">—</span>, (r) => r.location || "~", "Asset"],
  ["pm", "Property manager", (r) => (r.propertyManager ? <span title={r.pmFeeMismatch || undefined} className={r.pmFeeMismatch ? "text-amber-700" : ""} data-testid="cell-property-manager">{r.propertyManager}{r.pmFeeMismatch ? " ⚠" : ""}</span> : <span className="text-gray-500">—</span>), (r) => r.propertyManager || "~", "Asset"],
  ["clear", "Clear height", (r) => (r.clearHeightFt != null ? `${r.clearHeightFt} ft` : "—"), (r) => r.clearHeightFt ?? -Infinity, "Asset"],
  ["dock", "SF / dock door", (r) => (r.facts?.sfPerDockDoor != null ? fmt(Math.round(r.facts.sfPerDockDoor)) : "—"), (r) => r.facts?.sfPerDockDoor ?? -Infinity, "Asset"],
  ["coverage", "Site coverage", (r) => (r.facts?.siteCoveragePct != null ? fmtPct(r.facts.siteCoveragePct, 0) : "—"), (r) => r.facts?.siteCoveragePct ?? -Infinity, "Asset"],
  ["roof", "Roof life left", (r) => (r.facts?.roof ? <span className={r.facts.roof.insideHold ? "text-amber-700" : ""} title={r.facts.roof.insideHold ? "Ends inside the hold" : undefined} data-testid="cell-roof-life">{r.facts.roof.remaining} yrs</span> : "—"), (r) => r.facts?.roof?.remaining ?? -Infinity, "Asset"],
  ["status", "Status", (r) => <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${STATUS[r.status]}`}>{r.status}</span>, (r) => r.status, "Asset"],
  ["acq", "Acquired", (r) => (r.acqAssumed ? <span className="text-amber-700" title="No acquisition date entered: the fund's final close is assumed">{fmtDate(r.acq)}*</span> : fmtDate(r.acq)), (r) => r.acq, "Asset"],
  ["exit", "Exit", (r) => fmtDate(r.exit), (r) => r.exit, "Asset"],
  ["sf", "SF", (r) => fmt(r.sf), (r) => r.sf, "Asset"],
  ["units", "Units", (r) => (r.units ? fmt(r.units) : "—"), (r) => r.units, "Asset"],
  ["occupancy", "Occupancy", (r) => (r.rentRoll ? fmtPct(r.occupancyPct, 0) : <span className="text-gray-500" title="No rent roll">—</span>), (r) => (r.rentRoll ? r.occupancyPct : -Infinity), "Asset"],
  ["vacancy", "Vacancy", (r) => (r.rentRoll ? fmtPct(r.vacancyPct, 0) : <span className="text-gray-500" title="No rent roll">—</span>), (r) => (r.rentRoll ? r.vacancyPct : -Infinity), "Asset"],
  ["leases", "Leases abstracted", (r) => <LeasesCell info={r.leaseInfo} />, (r) => (r.leaseInfo ? r.leaseInfo.abstracted : -Infinity), "Asset"],
  ["walt", "WALT", (r) => (isFinite(r.walt) ? `${r.walt.toFixed(1)} yrs` : <span className="text-gray-500" title="No rent roll">—</span>), (r) => (isFinite(r.walt) ? r.walt : -Infinity), "Asset"],
  ["price", "Price", (r) => fmtM(r.price), (r) => r.price, "Capital"],
  ["pricePSF", "$/SF", (r) => `$${fmt(r.pricePSF)}`, (r) => r.pricePSF, "Capital"],
  ["loan", "Loan", (r) => fmtM(r.loan), (r) => r.loan, "Capital"],
  ["ltv", "Loan / price", (r) => fmtPct(r.ltv, 0), (r) => r.ltv, "Capital"],
  ["sizedBy", "Sized by", (r) => <span title={`${r.sizing.tested} sizing test${r.sizing.tested === 1 ? "" : "s"} on (Debt tab)`}>{r.sizing.binding}</span>, (r) => r.sizing.binding, "Capital"],
  ["cushion", "Sizing cushion", (r) => (isFinite(r.sizing.cushionPct) ? <span className={r.sizing.cushionPct < 5 ? "text-amber-700" : ""} title={`Loan could grow ${fmtPct(r.sizing.cushionPct)} before ${r.sizing.next} binds`}>{fmtPct(r.sizing.cushionPct)}</span> : <span className="text-gray-500" title="Only one sizing test is on">—</span>), (r) => (isFinite(r.sizing.cushionPct) ? r.sizing.cushionPct : -Infinity), "Capital"],
  ["equity", "Equity", (r) => fmtM(r.equity), (r) => r.equity, "Capital"],
  ["funding", "Funding", (r) => <span className={FUNDING[r.funding.label] ?? ""}>{r.funding.label}</span>, (r) => r.funding.label, "Capital"],
  ["noi1", "Yr-1 NOI", (r) => fmtM(r.noi1), (r) => r.noi1, "Underwriting"],
  ["goingInCap", "Going-in cap", (r) => fmtPct(r.goingInCap, 2), (r) => r.goingInCap, "Underwriting"],
  ["exitCap", "Exit cap", (r) => fmtPct(r.exitCap, 2), (r) => r.exitCap, "Underwriting"],
  ["exitValue", "Exit value", (r) => fmtM(r.exitValue), (r) => r.exitValue, "Underwriting"],
  ["irr", "IRR", (r) => fmtPct(r.irr), (r) => r.irr, "Underwriting"],
  ["em", "Multiple", (r) => fmtX(r.em), (r) => r.em, "Underwriting"],
  ["coc1", "Yr-1 CoC", (r) => fmtPct(r.coc1), (r) => r.coc1, "Underwriting"],
  ["dscr1", "Yr-1 DSCR", (r) => (isFinite(r.dscr1) ? `${r.dscr1.toFixed(2)}x` : "—"), (r) => r.dscr1, "Underwriting"],
  ["fv", "Fair value", (r) => (r.valuation ? fmtM(r.valuation.value) : "—"), (r) => r.valuation?.value ?? -Infinity, "Valuation"],
  ["nav", "NAV", (r) => (r.valuation ? fmtM(r.valuation.nav) : "—"), (r) => r.valuation?.nav ?? -Infinity, "Valuation"],
  [
    "unrealized",
    "Unrealized",
    (r) =>
      r.valuation ? (
        <span className={r.valuation.unrealized > 0 ? "text-emerald-700" : r.valuation.unrealized < 0 ? "text-red-600" : ""}>{fmtM(r.valuation.unrealized)}</span>
      ) : (
        "—"
      ),
    (r) => r.valuation?.unrealized ?? -Infinity,
    "Valuation",
  ],
  ["tvpi", "TVPI", (r) => (r.valuation ? fmtX(r.valuation.tvpi) : "—"), (r) => r.valuation?.tvpi ?? -Infinity, "Valuation"],
];

const GROUPS = [
  ["Asset", "bg-gray-50"],
  ["Capital", "bg-slate-50"],
  ["Underwriting", "bg-gray-50"],
  ["Valuation", "bg-slate-50"],
];

const BASIS_LABEL = { appraisal: "Appraisal", internal: "Internal", rollforward: "Roll-forward", cost: "Cost" };
const TYPE_LABEL = { call: "Capital call", draw: "Sub line draw", repay: "Sub line repayment" };

function Fact({ label, value, sub }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-gray-100 py-1">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium text-gray-900 tabular-nums">
        {value}
        {sub && <span className="ml-1 font-normal text-gray-500">{sub}</span>}
      </span>
    </div>
  );
}

// Everything about one asset: terms, year-by-year cash flow, returns,
// valuation history and tagged capital activity.
function AssetDetail({ row, onOpenDeal, onOpenLeases, onClose, canEdit, email, onApplyDeal, market = null }) {
  const { inputs: inp, cashFlows: cfs, debt, returns, closingCosts, sellingCosts, irrFlows, valuationRows, activity } = row.detail;
  const hold = cfs.length;
  const direct = !!inp.noiOverrideEnabled;
  const capex = inp.capexBudget ?? 0;
  const capPremium = debt.capPremium ?? 0;
  const totalCost = row.price + closingCosts + capex + capPremium;
  const spread = inp.spreadPct ?? 0;
  const sofrStrike = inp.capStrikeRatePct > 0 ? inp.capStrikeRatePct - spread : null;
  const am = (inp.amFeeItems ?? []).find((x) => x.basis === "pctEquity");
  const finalBalance = cfs[hold - 1]?.loanBalance ?? 0;
  const cumulative = irrFlows.reduce((acc, f) => [...acc, (acc.at(-1) ?? 0) + f], []);
  const peakEquity = -Math.min(...cumulative);
  const profit = irrFlows.reduce((s, f) => s + f, 0);
  const any = (k) => cfs.some((c) => Math.abs(c[k] ?? 0) > 0.5);

  const neg = (v) => (v ? -v : 0);
  const lines = [
    direct && ["NOI before property mgmt", cfs.map((c) => c.noi + (c.managementFee ?? 0))],
    direct && ["Property management", cfs.map((c) => neg(c.managementFee))],
    !direct && ["Effective gross revenue", cfs.map((c) => c.effectiveGrossRevenue)],
    !direct && ["Operating expenses", cfs.map((c) => neg(c.operatingExpenses))],
    ["NOI", cfs.map((c) => c.noi), "bold"],
    any("tiAndLeasing") && ["TI & leasing", cfs.map((c) => neg((c.tiAndLeasing ?? 0) - (c.tiDrawApproved ?? 0)))],
    any("reserveBelowNOI") && ["Capital reserve", cfs.map((c) => neg(c.reserveBelowNOI))],
    ["Debt service", cfs.map((c) => neg(c.debtService))],
    any("belowLineAMFees") && ["Asset management fee", cfs.map((c) => neg(c.belowLineAMFees))],
    any("constructionMgmtFee") && ["Construction management", cfs.map((c) => neg(c.constructionMgmtFee))],
    any("capReplacement") && ["Replacement rate caps", cfs.map((c) => neg(c.capReplacement))],
    any("extensionFee") && ["Extension fees", cfs.map((c) => neg(c.extensionFee))],
    ["Cash flow from operations", cfs.map((c) => c.pretaxCashFlow), "bold"],
    ["Sale price", cfs.map((_, i) => (i === hold - 1 ? returns.exitValue : 0))],
    ["Sale costs", cfs.map((_, i) => (i === hold - 1 ? -returns.sellingCosts : 0))],
    ["Loan payoff", cfs.map((_, i) => (i === hold - 1 ? -finalBalance : 0))],
  ].filter(Boolean);
  const netCF = irrFlows; // year 0 … hold
  const ratios = [
    ["Interest rate", cfs.map((c) => fmtPct(c.interestRate, 2))],
    ["DSCR", cfs.map((c) => (c.debtService > 0 ? `${(c.noi / c.debtService).toFixed(2)}x` : "—"))],
    ["Debt yield", cfs.map((c) => (c.loanBalance > 0 ? fmtPct((c.noi / c.loanBalance) * 100) : "—"))],
    ["Cash-on-cash", cfs.map((c) => fmtPct((c.pretaxCashFlow / debt.equityRequired) * 100))],
    ["Loan balance (end of year)", cfs.map((c) => fmtM(c.loanBalance))],
  ];
  const cell = (v) => (Math.abs(v) < 0.5 ? <span className="text-gray-300">—</span> : <span className={v < 0 ? "text-red-600" : ""}>{fmtM(v)}</span>);

  return (
    <div id="asset-detail" className="rounded-xl border border-blue-200 bg-white p-4 space-y-4 text-gray-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-gray-900">{row.name}</h3>
          <p className="text-xs text-gray-500">
            {row.status} · acquired {fmtDate(row.acq)} · {hold}-year hold to {fmtDate(row.exit)} · {fmt(row.sf)} SF
            {row.units ? ` · ${fmt(row.units)} units` : ""}{row.rentRoll ? ` (${row.leased} leased, ${fmtPct(row.occupancyPct, 0)} occupied)` : ""}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          {row.live && onOpenDeal && (
            <button type="button" onClick={() => onOpenDeal(row.id)} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-100">
              Open in Underwriter
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50">Close</button>
        </div>
      </div>

      {/* Leases (from the Leases tab) */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs" data-testid="asset-leases">
        <span className="text-xs font-semibold text-gray-500">Leases</span>
        <span>WALT <span className="font-medium">{isFinite(row.walt) ? `${row.walt.toFixed(1)} yrs` : "—"}</span></span>
        {row.leaseInfo ? (
          <>
            <span><span className="font-medium">{row.leaseInfo.abstracted} of {row.leaseInfo.leases}</span> abstracted · {row.leaseInfo.applied} applied to the rent roll</span>
            <span>Next critical date: {row.leaseInfo.next ? <span className={`font-medium ${row.leaseInfo.next.status === "soon" ? "text-amber-700" : ""}`}>{fmtDate(row.leaseInfo.next.date)} · {row.leaseInfo.next.label} ({row.leaseInfo.next.tenant})</span> : "none"}</span>
            <span>Risk flags: <span className="font-medium">{row.leaseInfo.risks}</span>{row.leaseInfo.highRisks ? <span className="text-red-700"> ({row.leaseInfo.highRisks} high)</span> : ""}</span>
          </>
        ) : (
          <span className="text-gray-500">No lease documents yet.</span>
        )}
        {row.live && onOpenLeases && (
          <button type="button" onClick={() => onOpenLeases(row.id)} className="ml-auto rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-medium text-blue-700 hover:bg-blue-50">Open Leases tab</button>
        )}
      </div>

      {/* IC approval and actual basis / realized sale (Documents tab) */}
      {inp.icApproved && <IcVarianceTable ic={inp.icApproved} inputs={inp} />}
      <UwVsActual deal={{ id: row.id, inputs: inp }} canEdit={canEdit && row.live} email={email} onApplyDeal={onApplyDeal} />
      {(inp.actualBasis || inp.realizedSalePrice > 0) && (
        <p className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs" data-testid="actual-basis">
          {inp.actualBasis && <>Actual basis (closing statement): price {fmtM(inp.purchasePrice)} on {fmtDate(inp.acquisitionDate)}{inp.actualBasis.equityFunded ? ` · equity funded ${fmtM(inp.actualBasis.equityFunded)}` : ""}{inp.actualBasis.loanProceeds ? ` · loan ${fmtM(inp.actualBasis.loanProceeds)}` : ""}. </>}
          {inp.realizedSalePrice > 0 && <>Realized sale: {fmtM(inp.realizedSalePrice)}{inp.realizedSaleDate ? ` on ${fmtDate(inp.realizedSaleDate)}` : ""}{inp.realizedSellingCosts ? `, selling costs ${fmtM(inp.realizedSellingCosts)}` : ""}{inp.realizedNetProceeds ? `, net to equity ${fmtM(inp.realizedNetProceeds)}` : ""}.</>}
        </p>
      )}

      {/* 1.1.30: the office and industrial mix of the rent roll today */}
      {(() => { const line = mixLine(mixToday(inp, todayLocalISO())); return line ? <p className="text-xs" data-testid="as-mix"><span className="font-medium text-gray-500">Mix:</span> {line}</p> : null; })()}

      {/* 1.2.18: where the profit comes from */}
      <ProfitSplit inputs={inp} testId="as-profit-split" className="max-w-md" />
      {/* 1.2.20: the exit cap rate against the data service's market cap rate */}
      <ExitCapNote market={market} inputs={inp} testId="as-exit-cap" className="max-w-md" />

      {/* Terms */}
      <div className="grid gap-x-6 gap-y-3 text-xs md:grid-cols-2 xl:grid-cols-4">
        <div>
          <h4 className="mb-1 text-xs font-semibold text-gray-500">Acquisition</h4>
          <Fact label="Purchase price" value={fmtM(row.price)} sub={`$${fmt(row.pricePSF)}/SF`} />
          <Fact label="Closing costs" value={fmtM(closingCosts)} />
          <Fact label="Capex budget" value={fmtM(capex)} sub={capex ? `${inp.capexLenderFunded ? "lender-funded" : "equity-funded"}${hasProjects(inp) ? `; ${inp.capitalProjects.length} projects` : ""}` : ""} />
          <Fact label="Rate cap premium" value={fmtM(capPremium)} />
          <Fact label="Total capitalization" value={fmtM(totalCost)} />
          <Fact label="Year-1 NOI" value={fmtM(row.noi1)} sub={`${fmtPct(row.goingInCap, 2)} cap`} />
          {direct && <Fact label="NOI growth" value={fmtPct(inp.noiGrowthPct)} sub="per year" />}
        </div>
        <div>
          <h4 className="mb-1 text-xs font-semibold text-gray-500">Debt</h4>
          <Fact label="Loan" value={fmtM(debt.loanAmount)} sub={`${fmtPct(row.ltv, 0)} of price`} />
          <Fact label="Rate" value={inp.floatingRate ? `SOFR + ${fmtPct(spread, 2)}` : fmtPct(inp.interestRatePct, 2)} sub={`yr 1 ${fmtPct(debt.effectiveRate, 2)}`} />
          <Fact label="Payments" value={(inp.ioPeriodYears ?? 0) >= hold ? "Interest-only" : `${inp.ioPeriodYears ?? 0} yrs IO, ${inp.amortizationYears}-yr amort.`} />
          <Fact label="Term" value={`${inp.loanTermYears ?? "—"} yrs`} sub={inp.extensionCount ? `+ ${inp.extensionCount} × ${inp.extensionTermYears ?? 1} yr ext.` : ""} />
          <Fact label="Extension fee" value={inp.extensionFeeAmount ? fmtM(inp.extensionFeeAmount) : inp.extensionFeePct ? fmtPct(inp.extensionFeePct, 2) : "—"} />
          <Fact label="Rate cap strike" value={sofrStrike != null ? `${fmtPct(sofrStrike, 2)} SOFR` : "—"} sub={inp.capTermYears ? `${inp.capTermYears}-yr caps` : ""} />
          <Fact label="Year-1 DSCR" value={isFinite(row.dscr1) ? `${row.dscr1.toFixed(2)}x` : "—"} sub={`debt yield ${fmtPct(debt.debtYield)}`} />
          <h4 className="mb-1 mt-3 text-xs font-semibold text-gray-500">Loan sizing</h4>
          {row.sizing.tests.map((t) => (
            <Fact
              key={t.name}
              label={`${t.name} ${t.target}`}
              value={t.on && t.amount > 0 ? fmtM(t.amount) : "off"}
              sub={t.name === row.sizing.binding ? "sets the loan" : t.on && t.amount > 0 && debt.loanAmount > 0 ? `+${fmtPct((t.amount / (row.sizing.tests.find((x) => x.name === row.sizing.binding)?.amount || 1) - 1) * 100)} room` : ""}
            />
          ))}
        </div>
        <div>
          <h4 className="mb-1 text-xs font-semibold text-gray-500">Fees & exit</h4>
          <Fact label="Asset management" value={am ? `${fmtPct(am.value)} of equity` : "—"} />
          <Fact label="Property management" value={inp.pmFeePct ? `${fmtPct(inp.pmFeePct)} of ${inp.pmFeeBasis === "value" ? "value" : "NOI"}` : `${fmtPct(inp.managementFeePct)} of EGR`} />
          <Fact label="Construction management" value={inp.cmFeePct ? (inp.cmFeeBasis === "spend" ? `${fmtPct(inp.cmFeePct)} of construction spending` : `${fmtPct(inp.cmFeePct)} of price / yr`) : "—"} />
          <Fact label="Exit cap" value={fmtPct(row.exitCap, 2)} sub={`on yr-${hold} NOI ${fmtM(row.exitNOI)}`} />
          <Fact label="Exit value" value={fmtM(returns.exitValue)} sub={`$${fmt(row.exitPSF)}/SF`} />
          <Fact label="Sale costs" value={fmtM(sellingCosts)} sub={fmtPct(returns.sellingCostsPct)} />
          <Fact label="Net sale proceeds" value={fmtM(returns.equityReversion)} sub="after loan payoff" />
        </div>
        <div>
          <h4 className="mb-1 text-xs font-semibold text-gray-500">Returns (underwritten)</h4>
          <Fact label="Equity" value={fmtM(debt.equityRequired)} />
          <Fact label="Peak equity" value={fmtM(peakEquity)} />
          <Fact label="Profit" value={fmtM(profit)} />
          <Fact label="IRR" value={fmtPct(row.irr)} />
          <Fact label="Equity multiple" value={fmtX(row.em)} />
          <Fact label="Cash-on-cash" value={fmtPct(row.coc1)} sub={`yr 1 · avg ${fmtPct(returns.averageCashOnCash)}`} />
          <Fact label="Funding" value={row.funding.label} sub={row.funding.call || row.funding.draw ? `${fmtM(row.funding.call + row.funding.draw)} tagged` : ""} />
        </div>
      </div>

      {/* Cash flow by year */}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-xs tabular-nums">
          <thead className="bg-gray-50 text-gray-500">
            <tr>
              <th className="px-2.5 py-1.5 text-left font-medium">Cash flow</th>
              <th className="px-2.5 py-1.5 text-right font-medium">Year 0</th>
              {cfs.map((c) => (
                <th key={c.year} className="px-2.5 py-1.5 text-right font-medium">Year {c.year}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map(([label, vals, style]) => (
              <tr key={label} className={`border-t border-gray-100 ${style === "bold" ? "font-semibold text-gray-900" : "text-gray-700"}`}>
                <td className="px-2.5 py-1 text-left whitespace-nowrap">{label}</td>
                <td className="px-2.5 py-1 text-right"></td>
                {vals.map((v, i) => <td key={i} className="px-2.5 py-1 text-right">{cell(v)}</td>)}
              </tr>
            ))}
            <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold text-gray-900">
              <td className="px-2.5 py-1.5 text-left whitespace-nowrap">Net cash flow to equity</td>
              {netCF.map((v, i) => <td key={i} className="px-2.5 py-1.5 text-right">{cell(v)}</td>)}
            </tr>
            {ratios.map(([label, vals]) => (
              <tr key={label} className="border-t border-gray-100 text-gray-500">
                <td className="px-2.5 py-1 text-left whitespace-nowrap">{label}</td>
                <td className="px-2.5 py-1 text-right"></td>
                {vals.map((v, i) => <td key={i} className="px-2.5 py-1 text-right">{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Valuation history */}
        <div>
          <h4 className="mb-1 text-xs font-semibold text-gray-500">Valuation history</h4>
          {valuationRows.length ? (
            <table className="w-full text-xs tabular-nums">
              <thead className="text-gray-500">
                <tr className="border-b border-gray-200">
                  {["Quarter", "Fair value", "Basis", "Unrealized", "NAV", "TVPI"].map((h, i) => (
                    <th key={h} className={`px-2 py-1 font-medium ${i === 0 || i === 2 ? "text-left" : "text-right"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...valuationRows].reverse().map((v) => (
                  <tr key={v.quarterEnd} className="border-b border-gray-100">
                    <td className="px-2 py-1 text-left">{quarterLabel(v.quarterEnd)}</td>
                    <td className="px-2 py-1 text-right font-medium">{fmtM(v.value)}</td>
                    <td className={`px-2 py-1 text-left ${v.overdue ? "text-red-600" : "text-gray-500"}`}>{v.overdue ? "Appraisal overdue" : BASIS_LABEL[v.basis]}</td>
                    <td className={`px-2 py-1 text-right ${v.unrealized > 0 ? "text-emerald-700" : v.unrealized < 0 ? "text-red-600" : ""}`}>{fmtM(v.unrealized)}</td>
                    <td className="px-2 py-1 text-right">{fmtM(v.nav)}</td>
                    <td className="px-2 py-1 text-right">{fmtX(v.tvpi)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-gray-500">No completed quarter since acquisition yet. Valuations are entered on the Valuation tab.</p>
          )}
        </div>
        {/* Capital activity */}
        <div>
          <h4 className="mb-1 text-xs font-semibold text-gray-500">Capital activity tagged to this asset</h4>
          {activity.length ? (
            <table className="w-full text-xs tabular-nums">
              <thead className="text-gray-500">
                <tr className="border-b border-gray-200">
                  {["Date", "Type", "Amount", "Notes"].map((h, i) => (
                    <th key={h} className={`px-2 py-1 font-medium ${i === 2 ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activity.map((x) => (
                  <tr key={x.id} className="border-b border-gray-100">
                    <td className="px-2 py-1">{fmtDate(x.date)}</td>
                    <td className="px-2 py-1">{TYPE_LABEL[x.type] ?? x.type}</td>
                    <td className="px-2 py-1 text-right">{fmtM(Number(x.amount))}</td>
                    <td className="px-2 py-1 text-gray-500">{x.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-gray-500">None. Tag the call or line draw that funded this asset under Portfolio Return → Capital activity.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AssetSummary({ market = null, deals, funds = {}, marks = {}, curve, onOpenDeal, onOpenLeases, workspaceId, canEdit = false, email = null, onApplyDeal }) {
  // Lease documents for the Leases column and Details (signed in with a workspace).
  const [leases, setLeases] = useState([]);
  useEffect(() => {
    if (!workspaceId) return;
    let alive = true;
    listLeases(workspaceId).then((l) => alive && setLeases(l)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [workspaceId]);
  const leaseInfo = useMemo(() => (workspaceId ? leaseSummaryByDeal(leases) : new Map()), [leases, workspaceId]);
  const fundNames = useMemo(() => [...new Set(deals.map((d) => d.inputs.fundName?.trim()).filter(Boolean))], [deals]);
  const [fundPick, setFundPick] = useState(null);
  const fundName = fundNames.includes(fundPick) ? fundPick : fundNames[0];
  const fundDeals = useMemo(() => deals.filter((d) => d.inputs.fundName?.trim() === fundName), [deals, fundName]);
  const terms = useMemo(() => ({ ...DEFAULT_FUND_TERMS, ...(funds[fundName] ?? {}), name: fundName }), [funds, fundName]);
  const todayISO = todayLocalISO();
  const summary = useMemo(
    () => (fundName ? assetSummary(fundDeals, terms, { todayISO, marks, curve }) : null),
    [fundName, fundDeals, terms, todayISO, marks, curve]
  );
  const [sort, setSort] = useState({ key: "acq", dir: 1 });
  const [cards, setCards] = useState(true); // 1.2.1: on a phone, a card per asset (or the full table)
  const [detailId, setDetailId] = useState(null);
  const showDetail = (id) => {
    setDetailId((cur) => (cur === id ? null : id));
    setTimeout(() => document.getElementById("asset-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  if (!summary) {
    return (
      <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
        <p className="text-sm text-gray-600">No fund assets yet.</p>
        <p className="mt-1 text-xs text-gray-500">Put deals in a fund (Fund field, or Load Model Fund I) to see them here.</p>
      </div>
    );
  }

  const col = COLUMNS.find((c) => c[0] === sort.key);
  const rows = summary.rows.map((r) => ({ ...r, leaseInfo: leaseInfo.get(r.id) ?? null })).sort((a, b) => {
    if (sort.key === "name") return a.name.localeCompare(b.name) * sort.dir;
    const va = col[3](a), vb = col[3](b);
    if (va == null || (typeof va === "number" && !isFinite(va))) return 1;
    if (vb == null || (typeof vb === "number" && !isFinite(vb))) return -1;
    return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
  });
  const t = summary.totals;
  const clickSort = (key) => setSort((p) => ({ key, dir: p.key === key ? -p.dir : key === "name" || key === "acq" || key === "exit" ? 1 : -1 }));
  const arrow = (key) => (sort.key === key ? (sort.dir > 0 ? " ↑" : " ↓") : "");
  const groupSpans = GROUPS.map(([g, bg]) => [g, bg, COLUMNS.filter((c) => c[4] === g).length]);

  const totalCells = {
    status: <span className="text-xs text-gray-500">{t.owned} owned · {t.pipeline} pipeline{t.sold ? ` · ${t.sold} sold` : ""}</span>,
    location: "", acq: "", exit: "",
    leases: (() => {
      const xs = rows.map((r) => r.leaseInfo).filter(Boolean);
      return xs.length ? `${xs.reduce((a, x) => a + x.abstracted, 0)} of ${xs.reduce((a, x) => a + x.leases, 0)}` : "—";
    })(),
    sf: fmt(t.sf),
    units: fmt(t.units),
    occupancy: t.rentRolls ? <span title={`${t.rentRolls} assets with a rent roll`}>{fmtPct(t.occupancyPct, 0)}</span> : "—",
    vacancy: t.rentRolls ? <span title="Vacant SF ÷ rent roll SF, assets with a rent roll">{fmtPct(t.vacancyPct, 0)}</span> : "—",
    walt: isFinite(t.walt) ? `${t.walt.toFixed(1)} yrs` : "—",
    price: fmtM(t.price), pricePSF: `$${fmt(t.pricePSF)}`, loan: fmtM(t.loan), ltv: fmtPct(t.ltv, 0), sizedBy: "", cushion: "", equity: fmtM(t.equity), funding: "",
    noi1: fmtM(t.noi1), goingInCap: fmtPct(t.goingInCap, 2), exitCap: fmtPct(t.exitCap, 2), exitValue: fmtM(t.exitValue),
    irr: fmtPct(t.irr), em: fmtX(t.em), coc1: "", dscr1: "",
    fv: t.valuation ? fmtM(t.valuation.value) : "—", nav: t.valuation ? fmtM(t.valuation.nav) : "—",
    unrealized: t.valuation ? fmtM(t.valuation.unrealized) : "—", tvpi: t.valuation ? fmtX(t.valuation.tvpi) : "—",
  };

  return (
    <div className="space-y-4 text-gray-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[22px] leading-7 font-semibold text-gray-900">Asset Summary <FundTypeBadge type={funds[fundName]?.type} /></h2>
          <p className="text-xs text-gray-500">
            Every asset in {fundName}: status, capital, underwriting and latest valuation
            {summary.lastQ ? ` (${quarterLabel(summary.lastQ)})` : ""}. Click a column to sort, Details for an asset&apos;s full breakdown, or a name to open the deal.
          </p>
          <HowThisWorks tab="assets" ownLine />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {fundNames.length > 1 && (
            <select data-view value={fundName} onChange={(e) => setFundPick(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5">
              {fundNames.map((nm) => <option key={nm} value={nm}>{fundOptionLabel(nm, funds)}</option>)}
            </select>
          )}
          <button
            type="button"
            onClick={async () => downloadBlob(await assetSummaryXlsx(summary, fundName), `${safeFileName(fundName)}-asset-summary.xlsx`)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50"
          >
            Export Excel
          </button>
        </div>
      </div>

      {summary.rows.some((r) => r.acqAssumed) && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span className="font-semibold">Missing acquisition date:</span>{" "}
          {summary.rows.filter((r) => r.acqAssumed).map((r) => r.name).join(", ")}. Until a date is entered (Asset tab → Property, or Quick
          Underwrite for linked deals), the fund assumes these were bought at its final close; dates marked * are that assumption.
        </p>
      )}

      {summary.rows.some((r) => r.termIssues.length) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span className="font-semibold">Outside the fund terms:</span>
          <ul className="mt-0.5 list-disc pl-5">
            {summary.rows.filter((r) => r.termIssues.length).map((r) => (
              <li key={r.id}>{r.name}: {r.termIssues.join("; ")}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Headline */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Assets", `${t.count}`, `${t.owned} owned · ${t.pipeline} pipeline${t.sold ? ` · ${t.sold} sold` : ""}`],
          ["Square feet", fmt(t.sf), `${fmt(t.units)} units · ${fmtM(t.price)} at $${fmt(t.pricePSF)}/SF`],
          ["Equity", fmtM(t.equity), `${fmtM(t.loan)} debt · ${fmtPct(t.ltv, 0)} of price`],
          ["Going-in cap", fmtPct(t.goingInCap, 2), `${fmtM(t.noi1)} year-1 NOI`],
          ["Underwritten", `${fmtPct(t.irr)} · ${fmtX(t.em)}`, "Pooled IRR · multiple (gross)"],
          ["Latest NAV", t.valuation ? fmtM(t.valuation.nav) : "—", t.valuation ? `${fmtM(t.valuation.value)} fair value · TVPI ${fmtX(t.valuation.tvpi)}` : "No completed quarter yet"],
        ].map(([label, value, sub]) => (
          <div key={label} className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-base font-bold tabular-nums text-gray-900">{value}</p>
            <p className="text-xs text-gray-500">{sub}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 sm:hidden">
        <span className="text-xs text-gray-600" data-testid="card-count">{rows.length} asset{rows.length === 1 ? "" : "s"}{cards ? ` · ${COLUMNS.length - Object.keys(CARD_FIGURES).length - 1} more figures in Table` : ""}</span>
        <CardSwitch cards={cards} onChange={setCards} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className={`w-full text-xs tabular-nums text-gray-900 ${cards ? "card-list" : ""}`} data-testid="asset-table">
          <thead>
            <tr className="text-xs text-gray-500">
              <th className="sticky left-0 z-10 bg-white px-2.5 pt-2 text-left font-medium"></th>
              {groupSpans.map(([g, bg, span]) => (
                <th key={g} colSpan={span} className={`${bg} border-l border-gray-200 px-2.5 pt-2 text-center font-medium`}>{g}</th>
              ))}
            </tr>
            <tr className="text-gray-500">
              <th onClick={() => clickSort("name")} className="sticky left-0 z-10 cursor-pointer bg-white px-2.5 py-2 text-left font-medium whitespace-nowrap hover:text-gray-800">
                Asset{arrow("name")}
              </th>
              {COLUMNS.map(([key, label, , , g], i) => (
                <th
                  key={key}
                  onClick={() => clickSort(key)}
                  className={`${GROUPS.find((x) => x[0] === g)[1]} cursor-pointer px-2.5 py-2 text-right font-medium whitespace-nowrap hover:text-gray-800 ${i > 0 && COLUMNS[i - 1][4] !== g ? "border-l border-gray-200" : ""}`}
                >
                  {label}{arrow(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-gray-100 hover:bg-gray-50">
                <td data-card="title" className="sticky left-0 z-10 bg-white px-2.5 py-2 text-left whitespace-nowrap">
                  {r.live && onOpenDeal ? (
                    <button type="button" onClick={() => onOpenDeal(r.id)} className="font-medium text-blue-700 hover:underline" title="Open this deal">
                      {r.name}
                    </button>
                  ) : (
                    <span className="font-medium text-gray-800" title="Saved snapshot">{r.name}</span>
                  )}
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <button
                      type="button"
                      onClick={() => showDetail(r.id)}
                      className={`rounded border px-1.5 py-px font-medium ${detailId === r.id ? "border-blue-300 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500 hover:border-blue-300 hover:text-blue-700"}`}
                    >
                      {detailId === r.id ? "Hide details" : "Details"}
                    </button>
                    {r.holdYears}-yr hold{r.valuation?.overdue ? " · appraisal overdue" : ""}
                  </div>
                </td>
                {COLUMNS.map(([key, , render, , g], i) => (
                  <td key={key} data-card={cardOf(key)} className={`px-2.5 py-2 text-right whitespace-nowrap ${i > 0 && COLUMNS[i - 1][4] !== g ? "border-l border-gray-100" : ""}`}>
                    {render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold text-gray-900">
              <td data-card="title" className="sticky left-0 z-10 bg-gray-50 px-2.5 py-2 text-left whitespace-nowrap">Fund total</td>
              {COLUMNS.map(([key, , , , g], i) => (
                <td key={key} data-card={key === "status" ? undefined : cardOf(key)} className={`px-2.5 py-2 text-right whitespace-nowrap ${i > 0 && COLUMNS[i - 1][4] !== g ? "border-l border-gray-200" : ""}`}>
                  {totalCells[key]}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      {detailId && summary.rows.some((r) => r.id === detailId) && (
        <AssetDetail row={rows.find((r) => r.id === detailId)} onOpenDeal={onOpenDeal} onOpenLeases={onOpenLeases} onClose={() => setDetailId(null)} canEdit={canEdit} email={email} onApplyDeal={onApplyDeal} market={market} />
      )}

      {/* 1.2.17: what the firm's data service says about each asset's market, beside the asset's own cap rate and rent growth. */}
      <ServiceMarketView market={market} rows={deals.filter((d) => !(Number(d.inputs.realizedSalePrice) > 0)).map((d) => ({ id: d.id, name: d.inputs.propertyName, place: { submarketId: d.inputs.submarketId, zip: d.inputs.zip }, own: { exitCapPct: d.inputs.exitCapRatePct, rentGrowthPct: d.inputs.annualRentEscalationPct } }))} />

      <p className="text-xs leading-relaxed text-gray-500">
        <span className="font-medium text-gray-500">How totals work:</span>{" "}dollar figures and SF are summed. $/SF, loan / price (the loan includes lender-funded capex) and the going-in and
        exit caps are weighted (total ÷ total). IRR is pooled across every asset&apos;s dated equity cash flows; the multiple is total
        distributions ÷ total equity. Underwriting figures are each asset&apos;s current model (gross, before fund fees and promote). Fair
        value, NAV and TVPI are from the Valuation tab as of the last completed quarter. Funding comes from the fund&apos;s capital activity
        tags (Portfolio Return).
      </p>
    </div>
  );
}
