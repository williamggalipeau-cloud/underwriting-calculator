"use client";

import { moneyShort } from "@/lib/format";
import { covenantsOf } from "@/lib/covenants";
import RateCapSchedule from "@/components/RateCapSchedule";

function fmt(n, decimals = 0) {
  if (n == null || !isFinite(n)) return "—"; // 1.1.33: a blank no longer throws
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtPct(n, decimals = 2) {
  if (!isFinite(n)) return "—";
  return `${fmt(n, decimals)}%`;
}

function fmtDollar(n, decimals = 0) {
  if (!isFinite(n)) return "—";
  return `$${fmt(n, decimals)}`;
}

const fmtM = (v) => moneyShort(v);

function StatusBadge({ status, label }) {
  const colors = {
    good: "bg-green-50 text-green-700 border-green-200",
    warn: "bg-yellow-50 text-yellow-700 border-yellow-200",
    bad: "bg-red-50 text-red-700 border-red-200",
    neutral: "bg-gray-50 text-gray-600 border-gray-200",
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${colors[status]}`}>
      {label}
    </span>
  );
}

// 1.2.32, design step 3 (the answer first): what sits under the answer is folded, each fold showing in one line
// what is inside it (docs/mockups/step3_B-answer.png).
function Fold({ title, summary, testId, children }) {
  return (
    <details className="group rounded-xl border border-gray-200 bg-white" data-testid={testId}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0"><span className="block text-sm font-semibold text-gray-900">{title}</span><span className="block text-xs text-gray-700" data-testid={`${testId}-summary`}>{summary}</span></span>
        <span className="shrink-0 text-[13px] font-semibold text-primary"><span className="group-open:hidden">Open ›</span><span className="hidden group-open:inline">Close</span></span>
      </summary>
      <div className="border-t border-gray-100 px-4 py-3">{children}</div>
    </details>
  );
}

function MetricRow({ label, value, sub, status, statusLabel, highlight }) {
  return (
    <div className={`flex items-center justify-between py-3 border-b border-gray-100 last:border-0 ${highlight ? "bg-blue-50 -mx-4 px-4 rounded" : ""}`}>
      <div>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        {status && statusLabel && <StatusBadge status={status} label={statusLabel} />}
        <span className={`text-sm font-semibold tabular-nums ${highlight ? "text-blue-700" : "text-gray-900"}`}>
          {value}
        </span>
      </div>
    </div>
  );
}

function dscrStatus(dscr) {
  if (dscr >= 1.35) return { status: "good", label: "Strong" };
  if (dscr >= 1.20) return { status: "good", label: "Acceptable" };
  if (dscr >= 1.10) return { status: "warn", label: "Tight" };
  return { status: "bad", label: "Below min" };
}

function ltvStatus(ltv) {
  if (ltv <= 60) return { status: "good", label: "Conservative" };
  if (ltv <= 70) return { status: "good", label: "Standard" };
  if (ltv <= 75) return { status: "warn", label: "Elevated" };
  return { status: "bad", label: "High" };
}


// ─── Covenant compliance ──────────────────────────────────────────────────────

function covenantStatus(value, threshold, isMax) {
  if (!isFinite(value)) return "—";
  const breach = isMax ? value > threshold : value < threshold;
  const margin = isMax
    ? (threshold - value) / threshold
    : (value - threshold) / threshold;
  if (breach)        return "breach";
  if (margin < 0.05) return "warn";
  return "pass";
}

const statusStyles = {
  pass:   { cell: "text-emerald-700 font-medium", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  warn:   { cell: "text-yellow-700 font-medium",  badge: "bg-yellow-50 text-yellow-700 border-yellow-200" },
  breach: { cell: "text-red-700 font-bold",        badge: "bg-red-50 text-red-700 border-red-200" },
  "—":    { cell: "text-gray-300",                 badge: "bg-gray-50 text-gray-500 border-gray-200" },
};

function CovenantCompliance({ cashFlows, inputs }) {
  // 1.1.33: the loan document's covenants first, then the tests switched on here (lib/covenants).
  const cv = covenantsOf(inputs);

  const covenants = [
    cv.minDscr != null         && { key: "dscr", label: "DSCR",       threshold: cv.minDscr,         isMax: false, fmtV: (v) => `${fmt(v, 2)}x`, from: cv.source.dscr },
    cv.minDebtYieldPct != null && { key: "dy",   label: "Debt Yield", threshold: cv.minDebtYieldPct, isMax: false, fmtV: (v) => fmtPct(v, 2),    from: cv.source.debtYield },
    cv.maxLtvPct != null       && { key: "ltv",  label: "LTV",        threshold: cv.maxLtvPct,       isMax: true,  fmtV: (v) => fmtPct(v, 1),    from: cv.source.ltv },
    cv.minOccupancyPct != null && { key: "occ",  label: "Occupancy",  threshold: cv.minOccupancyPct, isMax: false, fmtV: (v) => fmtPct(v, 1),    from: cv.source.occupancy },
  ].filter(Boolean);

  if (covenants.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 p-5 text-center">
        <p className="text-sm font-medium text-gray-500">No covenants configured</p>
        <p className="text-xs text-gray-300 mt-1">Enable covenants in Deal Inputs → Financing → Loan Covenants.</p>
      </div>
    );
  }

  const rows = cashFlows.map((cf) => {
    const dscr = cf.debtService > 0 ? cf.noi / cf.debtService : null;
    const dy   = cf.loanBalance  > 0 ? (cf.noi / cf.loanBalance) * 100 : null;
    const imp  = cf.noi > 0 && inputs.exitCapRatePct > 0 ? cf.noi / (inputs.exitCapRatePct / 100) : null;
    const ltv  = imp && cf.loanBalance > 0 ? (cf.loanBalance / imp) * 100 : null;
    const occ  = cf.grossRevenue > 0 ? ((cf.grossRevenue - cf.physicalVacancy) / cf.grossRevenue) * 100 : null;
    return { year: cf.year, dscr, dy, ltv, occ };
  });

  const breachYears = rows.filter((r) =>
    covenants.some(({ key, threshold, isMax }) => {
      const v = r[key]; return v != null && covenantStatus(v, threshold, isMax) === "breach";
    })
  );
  const warnYears = rows.filter((r) =>
    covenants.some(({ key, threshold, isMax }) => {
      const v = r[key]; return v != null && covenantStatus(v, threshold, isMax) === "warn";
    })
  );

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-700">Covenant Compliance</h3>

      <div className={`rounded-xl border px-4 py-3 text-sm ${
        breachYears.length > 0  ? "border-red-200 bg-red-50 text-red-800" :
        warnYears.length   > 0  ? "border-yellow-200 bg-yellow-50 text-yellow-800" :
                                   "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}>
        {breachYears.length > 0 ? (
          <><span className="font-semibold">Covenant breach</span> in {breachYears.length === 1 ? `Year ${breachYears[0].year}` : `${breachYears.length} years`}.{warnYears.length > 0 && ` Warning zone in ${warnYears.length} additional year${warnYears.length > 1 ? "s" : ""}.`}</>
        ) : warnYears.length > 0 ? (
          <><span className="font-semibold">Covenant warning</span> — within 5% of threshold in {warnYears.length} year{warnYears.length > 1 ? "s" : ""}. No outright breaches.</>
        ) : (
          <><span className="font-semibold">All covenants met</span> — full hold period compliance.</>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {covenants.map(({ key, label, threshold, isMax, fmtV }) => (
          <div key={key} className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs">
            <span className="text-gray-500">{label} </span>
            <span className="font-semibold text-gray-700">{isMax ? "≤" : "≥"} {fmtV(threshold)}</span>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="px-3 py-2 text-left font-semibold text-gray-500">Year</th>
              {covenants.map(({ key, label, threshold, isMax, fmtV }) => (
                <th key={key} className="px-3 py-2 text-right font-semibold text-gray-500 whitespace-nowrap">
                  {label}
                  <span className="ml-1 text-gray-300 font-normal normal-case">({isMax ? "≤" : "≥"}{fmtV(threshold)})</span>
                </th>
              ))}
              <th className="px-3 py-2 text-center font-semibold text-gray-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => {
              const ys = covenants.map(({ key, threshold, isMax }) => {
                const v = r[key]; return v != null ? covenantStatus(v, threshold, isMax) : "—";
              });
              const worst = ys.includes("breach") ? "breach" : ys.includes("warn") ? "warn" : ys.every((s) => s === "pass") ? "pass" : "—";
              const rowBg = worst === "breach" ? "bg-red-50" : worst === "warn" ? "bg-yellow-50/60" : "";
              return (
                <tr key={r.year} className={`transition-colors hover:brightness-95 ${rowBg}`}>
                  <td className="px-3 py-2 font-medium text-gray-700">Y{r.year}</td>
                  {covenants.map(({ key, fmtV }, ci) => {
                    const v = r[key]; const s = statusStyles[ys[ci]] ?? statusStyles["—"];
                    return <td key={key} className={`px-3 py-2 text-right tabular-nums ${s.cell}`}>{v != null ? fmtV(v) : "—"}</td>;
                  })}
                  <td className="px-3 py-2 text-center">
                    {worst === "breach" ? <span className="text-xs font-bold px-2 py-0.5 rounded-full border bg-red-50 text-red-700 border-red-200">Breach</span>
                     : worst === "warn" ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-yellow-50 text-yellow-700 border-yellow-200">Warning</span>
                     : worst === "pass" ? <span className="text-xs font-medium px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">Pass</span>
                     : <span className="text-xs text-gray-300">—</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">LTV estimated as loan balance ÷ (NOI ÷ exit cap rate). Occupancy = (scheduled − vacancy) ÷ scheduled.</p>
    </div>
  );
}

// ─── TI Reserve ──────────────────────────────────────────────────────────────

function TIReserveSection({ debt, cashFlows }) {
  if (!debt.tiReserveEnabled) return null;

  const totalShortfall = cashFlows.reduce((s, cf) => s + (cf.tiDrawShortfall ?? 0), 0);
  const utilizationPct = debt.tiReserveTotal > 0 ? (debt.totalTIDrawn / debt.tiReserveTotal) * 100 : 0;
  const anyShortfall = cashFlows.some((cf) => (cf.tiDrawShortfall ?? 0) > 0);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-gray-700">TI Reserve Analysis</h3>

      <div className={`rounded-xl border px-4 py-3 text-sm ${anyShortfall ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
        {anyShortfall ? (
          <><span className="font-semibold">Draw shortfall detected</span> — equity must fund {fmtM(totalShortfall)} in TI costs that failed the DSCR draw test.</>
        ) : (
          <><span className="font-semibold">All draws approved</span> — reserve fully covers projected TI costs over the hold period.</>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total Reserve",   value: fmtM(debt.tiReserveTotal),  sub: "Committed by lender" },
          { label: "Total Drawn",     value: fmtM(debt.totalTIDrawn),    sub: `${fmt(utilizationPct, 0)}% utilized` },
          { label: "Total Shortfall", value: fmtM(totalShortfall),       sub: anyShortfall ? "Equity-funded gap" : "None", warn: anyShortfall },
        ].map(({ label, value, sub, warn }) => (
          <div key={label} className={`rounded-xl border p-3 ${warn ? "bg-red-50 border-red-200" : "bg-gray-50 border-gray-200"}`}>
            <p className={`text-xs font-medium mb-1 ${warn ? "text-red-500" : "text-gray-500"}`}>{label}</p>
            <p className={`text-lg font-bold tabular-nums ${warn ? "text-red-700" : "text-gray-900"}`}>{value}</p>
            {sub && <p className={`text-xs mt-0.5 ${warn ? "text-red-500" : "text-gray-500"}`}>{sub}</p>}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              {["Year", "TI Needed", "DSCR", "Draw Approved", "Shortfall", "Reserve Remaining", "Status"].map((h) => (
                <th key={h} className="px-3 py-2 text-right first:text-left font-semibold text-gray-500 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {cashFlows.map((cf) => {
              const needed    = cf.tiDrawNeeded    ?? 0;
              const approved  = cf.tiDrawApproved  ?? 0;
              const shortfall = cf.tiDrawShortfall ?? 0;
              const remaining = cf.tiReserveRemaining ?? 0;
              const dscr      = cf.debtService > 0 ? cf.noi / cf.debtService : null;
              const hasShortfall = shortfall > 0;
              const hasActivity  = needed > 0;
              let statusLabel, statusColor;
              if (!hasActivity)       { statusLabel = "No TI";    statusColor = "text-gray-500"; }
              else if (hasShortfall)  { statusLabel = "Shortfall"; statusColor = "text-red-600 font-semibold"; }
              else                    { statusLabel = "Approved";  statusColor = "text-emerald-600 font-semibold"; }
              return (
                <tr key={cf.year} className={`transition-colors ${hasShortfall ? "bg-red-50 hover:bg-red-100" : "hover:bg-gray-50"}`}>
                  <td className="px-3 py-2 font-medium text-gray-700">Y{cf.year}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-gray-600">{needed > 0 ? fmtM(needed) : "—"}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${dscr != null && dscr < 1.10 ? "text-red-600" : "text-gray-600"}`}>
                    {dscr != null ? `${fmt(dscr, 2)}x` : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-700 font-medium">{approved > 0 ? fmtM(approved) : "—"}</td>
                  <td className={`px-3 py-2 text-right tabular-nums ${hasShortfall ? "text-red-600 font-semibold" : "text-gray-300"}`}>{hasShortfall ? fmtM(shortfall) : "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-gray-600">{fmtM(remaining)}</td>
                  <td className={`px-3 py-2 text-right ${statusColor}`}>{statusLabel}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function DebtSizingPanel({ debt, cashFlows, inputs, cap, onCapChange, top = null }) {
  const { dscr } = debt;
  const ds = dscrStatus(dscr);
  const ls = ltvStatus(debt.ltv);
  const binding = debt.bindingConstraint ?? "LTV";
  const rank = { good: 0, warn: 1, bad: 2 };
  const worst = rank[ds.status] >= rank[ls.status] ? ds.status : ls.status;

  return (
    <div className="space-y-8">
      <div>
      <div className="flex items-center justify-between mb-5">
        <div className="min-w-0">
          {/* 1.2.25, design step 1: the page's own name is the title; the asset is in the line under it (the page template). */}
          <h2 className="text-[22px] font-semibold leading-7 text-gray-900">Debt</h2>
          <p className="text-sm text-gray-700" title={inputs.propertyName || "Unnamed deal"}><span className="font-semibold text-gray-900">{inputs.propertyName || "Unnamed deal"}</span>: its loan, the tests that size it, and its rate protection.</p>
        </div>
      </div>

      {/* The answer: the loan, and whether it passes. */}
      <div className="mb-3 rounded-xl border border-gray-900 bg-white px-4 py-3" data-testid="debt-answer">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">Loan</p>
        <p className="text-[26px] font-bold leading-8 text-gray-900 tabular-nums" data-testid="debt-answer-loan">{fmtM(debt.loanAmount)}</p>
        <p className="mt-0.5 text-[13px] text-gray-700">{fmtPct(debt.ltv, 0)} of the price · sized by {binding} · <span data-testid="debt-answer-tests" data-status={worst} className={`inline-block rounded-full px-2 text-xs font-semibold ${worst === "bad" ? "bg-neg-soft text-neg" : worst === "warn" ? "bg-warn-soft text-amber-900" : "bg-pos-soft text-pos"}`}>{worst === "good" ? "All tests pass" : [ds.status !== "good" && `DSCR ${ds.label.toLowerCase()}`, ls.status !== "good" && `LTV ${ls.label.toLowerCase()}`].filter(Boolean).join(" · ")}</span></p>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="debt-tiles">
        {[["DSCR", `${fmt(dscr, 2)}x`, ds.label], ["LTV", fmtPct(debt.ltv, 1), ls.label], ["Debt yield", fmtPct(debt.debtYield, 2), "Year 1 NOI ÷ loan"], ["Rate", fmtPct(debt.effectiveRate, 2), "effective"]].map(([l, v, sub]) => (
          <div key={l} className="rounded-xl border border-gray-200 bg-white px-3 py-2">
            <p className="text-xs text-gray-600">{l}</p>
            <p className="text-lg font-bold text-gray-900 tabular-nums">{v}</p>
            <p className="text-xs text-gray-600">{sub}</p>
          </div>
        ))}
      </div>
      {top && <div className="mb-5">{top}</div>}

      <div className="space-y-2" data-testid="debt-folds">
      <Fold testId="debt-fold-figures" title="Loan figures" summary={`${fmtDollar(debt.annualDebtService)} a year in debt service · loan constant ${fmtPct(debt.loanConstant, 2)}`}>
      {/* Metrics table */}
      <div>
        {/* 1.1.32 (user, 11/28): the loan is made in the full amount; capex and TI dollars are held back inside it and drawn as the work is done. */}
        <MetricRow label="Loan Amount" sub="The full loan. The sizing tests are met by this amount; the holdbacks below are inside it." value={fmtDollar(debt.loanAmount)} highlight />
        {(debt.capexHoldback > 0 || debt.tiHoldback > 0) && (
          <div data-testid="loan-holdback">
            <MetricRow
              label="Funded at closing"
              sub="The loan less the holdbacks"
              value={fmtDollar(debt.initialFunding)}
            />
            {debt.capexHoldback > 0 && (
              <MetricRow
                label="Held back for capital projects"
                sub={`Drawn as the projects are built${(debt.capexDrawByYear ?? []).some((d) => d > 0) ? `: ${(debt.capexDrawByYear ?? []).map((d, i) => (d > 0 ? `year ${i + 1} ${fmtM(d)}` : null)).filter(Boolean).join(", ")}` : ""}. Interest runs ${debt.interestOnUndrawn ? "on the whole holdback from closing" : "only on what has been drawn"}.`}
                value={fmtDollar(debt.capexHoldback)}
              />
            )}
            {debt.tiHoldback > 0 && (
              <MetricRow
                label="Held back for tenant improvements"
                sub="Released as TI is spent, when the draw test is met"
                value={fmtDollar(debt.tiHoldback)}
              />
            )}
            <p className="pb-2 text-xs text-gray-500" data-testid="holdback-source">
              Holdback terms: {debt.holdbackSource === "loan document" ? "from the loan term sheet or agreement applied on Documents" : "base case (the lender-funded capital budget and the TI reserve). A term sheet or loan agreement applied on Documents replaces them"}.
              {inputs?.loanTerms?.holdbackConditions ? ` Release conditions: ${inputs.loanTerms.holdbackConditions}` : ""}
            </p>
          </div>
        )}
        <MetricRow
          label="Equity Required"
          sub="Price, closing costs and any capex the loan does not fund, less the loan funded at closing"
          value={fmtDollar(debt.equityRequired)}
        />
        <MetricRow label="Annual Debt Service" value={fmtDollar(debt.annualDebtService)} />
        <MetricRow label="Monthly Payment" value={fmtDollar(debt.monthlyPayment)} />
        <MetricRow
          label="Loan Constant"
          sub="Annual debt service ÷ loan amount"
          value={fmtPct(debt.loanConstant, 2)}
        />
        <MetricRow
          label="DSCR"
          sub="Year 1 NOI ÷ annual debt service"
          value={`${fmt(debt.dscr, 2)}x`}
          status={ds.status}
          statusLabel={ds.label}
        />
        <MetricRow
          label="Adjusted DSCR"
          sub="After TI & leasing commissions"
          value={`${fmt(debt.adjustedDscr, 2)}x`}
          status={dscrStatus(debt.adjustedDscr).status}
          statusLabel={dscrStatus(debt.adjustedDscr).label}
        />
        <MetricRow
          label="LTV"
          sub="Loan ÷ purchase price"
          value={fmtPct(debt.ltv, 1)}
          status={ls.status}
          statusLabel={ls.label}
        />
        <MetricRow
          label="LTC"
          sub="Loan ÷ (purchase price + closing costs)"
          value={fmtPct(debt.ltc, 1)}
        />
        <MetricRow
          label="Debt Yield"
          sub="Year 1 NOI ÷ loan amount"
          value={fmtPct(debt.debtYield, 2)}
        />
        <MetricRow
          label="Year 1 NOI"
          sub="Used for loan sizing constraints"
          value={fmtM(debt.year1NOI)}
        />
        <MetricRow
          label="Effective Interest Rate"
          sub={debt.capPremium > 0 ? `Incl. $${fmt(debt.capPremium)} cap premium at close` : undefined}
          value={fmtPct(debt.effectiveRate, 2)}
        />
        {debt.capPremium > 0 && (
          <MetricRow
            label="Rate Cap Premium"
            sub="Upfront cost added to equity at close"
            value={fmtDollar(debt.capPremium)}
          />
        )}
      </div>

      </Fold>

      <Fold testId="debt-fold-tests" title="Sizing tests" summary={`${binding} sets the loan${debt.constraintAmounts ? "; the other tests have room" : ""}`}>
      {/* Constraint comparison */}
      {debt.constraintAmounts && (
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Sizing Constraints — Implied Loan</h3>
          <div className="rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-3 py-2 text-left font-semibold text-gray-500">Constraint</th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-500">Max Loan</th>
                  <th className="px-3 py-2 text-center font-semibold text-gray-500 w-24">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[
                  { name: "LTV",        amount: debt.constraintAmounts.ltv,        enabled: true },
                  { name: "DSCR",       amount: debt.constraintAmounts.dscr,       enabled: debt.constraintAmounts.dscr != null },
                  { name: "LTC",        amount: debt.constraintAmounts.ltc,        enabled: debt.constraintAmounts.ltc != null },
                  { name: "Debt Yield", amount: debt.constraintAmounts.debtYield,  enabled: debt.constraintAmounts.debtYield != null },
                ].map(({ name, amount, enabled }) => {
                  const isBinding = name === binding;
                  return (
                    <tr key={name} className={isBinding ? "bg-blue-50" : "hover:bg-gray-50"}>
                      <td className={`px-3 py-2 font-medium ${isBinding ? "text-blue-700" : "text-gray-600"}`}>
                        {name}
                        {isBinding && <span className="ml-1.5 text-xs bg-blue-600 text-white px-1.5 py-0.5 rounded-full">binding</span>}
                      </td>
                      <td className={`px-3 py-2 text-right tabular-nums font-semibold ${isBinding ? "text-blue-700" : enabled ? "text-gray-700" : "text-gray-300"}`}>
                        {enabled && amount != null ? fmtM(amount) : "—"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {!enabled ? (
                          <span className="text-xs text-gray-300">off</span>
                        ) : isBinding ? (
                          <span className="text-xs font-semibold text-blue-600">binding</span>
                        ) : (
                          <span className="text-xs text-emerald-600">OK</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {cashFlows && inputs && <div className="mt-4"><CovenantCompliance cashFlows={cashFlows} inputs={inputs} /></div>}
      </Fold>

      {/* Rate cap: settings and the full schedule */}
      {inputs?.hedgingType === "cap" && (
        <Fold testId="debt-fold-cap" title="Rate protection" summary={`Rate cap${debt.capPremium > 0 ? ` · ${fmtDollar(debt.capPremium)} premium at closing` : ""}`}>
          <RateCapSchedule cap={cap} inputs={inputs} loanAmount={debt.loanAmount} onChange={onCapChange} />
        </Fold>
      )}
      {cashFlows && debt.tiReserveEnabled && (
        <Fold testId="debt-fold-ti" title="TI reserve" summary="The lender's reserve for tenant improvements, year by year">
          <TIReserveSection debt={debt} cashFlows={cashFlows} />
        </Fold>
      )}
      </div>
      </div>

      {/* Lender name */}
      {inputs?.lenderName && (
        <div className="rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
          <span className="text-xs font-medium text-gray-500">Lender</span>
          <span className="text-sm font-semibold text-gray-900">{inputs.lenderName}</span>
        </div>
      )}

    </div>
  );
}
