"use client";

import Fold from "@/components/Fold";
import HowThisWorks from "@/components/HowThisWorks";
import MoneyInput from "@/components/MoneyInput";
import { usDate } from "@/lib/format";
import { assetSF, breakEvenOccupancy, underwriterBasis, underwriterBreakEven } from "@/lib/assetMetrics";
import { useMemo, useState } from "react";
import { capStrikeByYear, exitCapTable, quickUnderwrite, sofrForYear } from "@/lib/quickUnderwrite";
import { RELAY_NOTE, fetchSofrCurve } from "@/lib/sofr";
import { CURVE_INDICES, DEFAULT_CURVE } from "@/lib/forwardCurve";
import { curveFromFile, curveFromText, PENSFORD_URL } from "@/lib/pensfordImport";
import { todayLocalISO } from "@/lib/today";

// 1.2.0 (D6): a dollar field is typed and shown with commas.
import UnderwriterDetail from "@/components/UnderwriterDetail";
import { detailReady, withDetail } from "@/lib/underwriterDetail";
const MoneyOrNumber = ({ money, ...p }) => (money ? <MoneyInput {...p} /> : <input {...p} />);
function fmtISO(iso) {
  return usDate(iso); // 1.1.33: the shared format (a blank date no longer prints "undefined/undefined/0" or throws)
}


function usd(n) {
  if (!isFinite(n)) return "—";
  const s = Math.round(Math.abs(n)).toLocaleString();
  return n < 0 ? `−$${s}` : `$${s}`;
}
// Dollars in millions, for a narrow screen ($13.19M).
function usdM(n) {
  if (!isFinite(n)) return "—";
  return `${n < 0 ? "−" : ""}$${(Math.abs(n) / 1e6).toFixed(2)}M`;
}
function pct(n, d = 1) {
  return isFinite(n) ? `${n.toFixed(d)}%` : "—";
}
function mult(n) {
  return isFinite(n) ? `${n.toFixed(2)}x` : "—";
}

function NumField({ label, value, onChange, prefix, suffix, step = 1 }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500">{label}</label>
      <div className="flex items-center border border-gray-200 rounded-lg bg-white focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 overflow-hidden">
        {prefix && (
          <span className="px-2.5 py-1.5 bg-gray-50 border-r border-gray-200 text-gray-500 text-sm">{prefix}</span>
        )}
        <MoneyOrNumber money={prefix === "$"}
          type="number"
          aria-label={label}
          value={value}
          step={step}
          onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
          className="flex-1 min-w-0 px-2.5 py-1.5 text-sm text-gray-900 bg-transparent outline-none tabular-nums"
        />
        {suffix && (
          <span className="px-2.5 py-1.5 bg-gray-50 border-l border-gray-200 text-gray-500 text-sm">{suffix}</span>
        )}
      </div>
    </div>
  );
}

// 1.2.36: a group of inputs is a fold with its main figures on one line; it starts open on a deal with no price yet.
function Group({ title, summary, testId, open, children }) {
  return (
    <Fold title={title} summary={summary} testId={testId} defaultOpen={open}>
      <div className="grid grid-cols-2 gap-3">{children}</div>
    </Fold>
  );
}

function Stat({ label, value, tone = "default" }) {
  const color = tone === "bad" ? "text-red-600" : tone === "good" ? "text-emerald-700" : "text-gray-900";
  return (
    <div className="border border-gray-200 rounded-xl px-4 py-3 bg-gray-50" data-testid="uw-stat" data-stat={label}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-lg font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

// Import a Pensford export (Excel / CSV / pasted table) and apply it to all deals.
function PensfordImport({ onImport, onClose }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState(null);

  async function run(getCurve) {
    setStatus({ busy: true });
    try {
      const curve = await getCurve();
      onImport(curve);
      setStatus({
        ok: `Imported ${curve.points.length} monthly resets (${fmtISO(curve.points[0][0])}–${fmtISO(curve.points[curve.points.length - 1][0])}), as of ${fmtISO(curve.asOf)}. Applied to every deal on the Pensford curve.`,
      });
    } catch (e) {
      setStatus({ error: e.message || "Couldn't read that file." });
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3 text-xs text-gray-700">
      <div className="flex items-start justify-between gap-3">
        <ol className="list-decimal ml-4 space-y-1">
          <li>
            Open{" "}
            <a href={PENSFORD_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-700 underline">
              Pensford&apos;s forward curve
            </a>{" "}
            and switch to <span className="font-medium">Table</span> (keep 1-Month Term SOFR and 30D Average SOFR ticked).
          </li>
          <li>
            Choose <span className="font-medium">Download &amp; Share → Excel → Download Vertically</span>.
          </li>
          <li>Select the downloaded file below, or paste the copied table.</li>
        </ol>
        <button type="button" onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Close">
          ✕
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="upload-btn inline-flex items-center gap-2 font-medium text-blue-700 border border-blue-200 bg-white rounded-lg px-3 py-1.5 cursor-pointer hover:border-blue-300">
          Upload forward curve
          <input
            type="file"
            accept=".xlsx,.csv,.txt"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) run(() => curveFromFile(f));
              e.target.value = "";
            }}
          />
        </label>
        <span className="text-gray-500">or</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste the table (Reset Date, 1M Term SOFR, 30D Average SOFR)"
          rows={2}
          className="flex-1 min-w-[240px] border border-gray-200 rounded-lg px-2 py-1.5 bg-white font-mono"
        />
        <button
          type="button"
          disabled={!text.trim()}
          onClick={() => run(async () => curveFromText(text, todayLocalISO()))}
          className="font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-1.5 disabled:opacity-40"
        >
          Import pasted
        </button>
      </div>
      {status?.busy && <p className="text-gray-500">Reading…</p>}
      {status?.ok && <p className="text-emerald-700">{status.ok}</p>}
      {status?.error && <p className="text-red-600">{status.error}</p>}
      <p className="text-gray-500">The file is read in your browser and isn&apos;t uploaded anywhere. Imported curves last until the page reloads.</p>
    </div>
  );
}

function ForwardCurve({ inputs, onChange, onCurveImport }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const curveData = inputs.forwardCurve ?? DEFAULT_CURVE;
  const hold = Math.max(1, Math.round(inputs.holdYears));
  const pensford = inputs.sofrCurveSource === "pensford";
  const curve = inputs.sofrCurve ?? [];
  const hasCurve = pensford || curve.length > 0;
  const acq = inputs.acquisitionDate || curveData.asOf;
  const acqYear = Number(acq.slice(0, 4));

  // Editing a year switches to a manual curve seeded with the current values.
  function setYear(idx, val) {
    onChange((prev) => {
      const next = Array.from({ length: hold }, (_, i) => sofrForYear(prev, i + 1));
      next[idx] = val;
      return { ...prev, sofrCurveSource: "manual", sofrCurve: next };
    });
  }

  async function handleFetch() {
    setLoading(true);
    setError(null);
    const rates = await fetchSofrCurve(hold);
    if (rates.every((r) => r == null)) {
      setError("Could not fetch the CME curve. Enter rates manually.");
      setLoading(false);
      return;
    }
    // Forward-fill gaps (far-dated contracts) from the last known rate.
    onChange((prev) => {
      let last = prev.sofrPct;
      const filled = rates.map((r) => (r != null ? (last = r) : last));
      return { ...prev, sofrCurveSource: "manual", sofrCurve: filled };
    });
    if (rates.viaRelay) setError(RELAY_NOTE);
    setLoading(false);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">SOFR forward curve</h3>
          <p className="text-xs text-gray-500">
            {pensford
              ? `${curveData.source} ${CURVE_INDICES[inputs.sofrIndex ?? "avgSofr30D"].label} forward curve (as of ${fmtISO(curveData.asOf)}), averaged over each hold year from the ${fmtISO(acq)} acquisition. All-in = min(SOFR, cap strike) + spread.`
              : hasCurve
              ? "Manual per-year SOFR. All-in rate = min(SOFR, cap strike) + spread."
              : `Flat at ${inputs.sofrPct.toFixed(2)}%. Edit a year, use the Pensford curve, or fetch CME futures.`}
          </p>
          {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
        </div>
        <div className="flex flex-wrap gap-2">{/* 1.2.3: wraps on a phone (the row was 445 pixels wide) */}
          <select
            aria-label="SOFR index"
            value={inputs.sofrIndex ?? "avgSofr30D"}
            onChange={(e) => onChange((prev) => ({ ...prev, sofrIndex: e.target.value, sofrCurveSource: "pensford" }))}
            className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700"
          >
            {Object.entries(CURVE_INDICES).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          {!pensford && (
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, sofrCurveSource: "pensford" }))}
              className="text-xs font-medium text-blue-600 border border-blue-200 hover:border-blue-300 rounded-lg px-3 py-1.5 bg-white"
            >
              Use {curveData.source} curve ({fmtISO(curveData.asOf)})
            </button>
          )}
          {onCurveImport && (
            <button
              type="button"
              onClick={() => setShowImport((v) => !v)}
              className="text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-1.5"
            >
              Update from Pensford
            </button>
          )}
          <button
            type="button"
            onClick={handleFetch}
            disabled={loading}
            className="text-xs font-medium text-blue-600 border border-blue-200 hover:border-blue-300 rounded-lg px-3 py-1.5 bg-white disabled:opacity-50"
          >
            {loading ? "Fetching…" : "Fetch CME SOFR futures"}
          </button>
          {hasCurve && (
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, sofrCurveSource: "manual", sofrCurve: [] }))}
              className="text-xs text-gray-500 hover:text-red-500 border border-gray-200 rounded-lg px-3 py-1.5 bg-white"
            >
              Reset to flat
            </button>
          )}
        </div>
      </div>
      {showImport && onCurveImport && (
        <PensfordImport onImport={onCurveImport} onClose={() => setShowImport(false)} />
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3 mt-3">
        {Array.from({ length: hold }, (_, i) => {
          const sofr = sofrForYear(inputs, i + 1);
          const strike = capStrikeByYear(inputs)[i] ?? 0;
          const capped = strike > 0 && sofr > strike;
          const allIn = (capped ? strike : sofr) + inputs.spreadPct;
          return (
            <div key={i} className="flex flex-col gap-1">
              <NumField
                label={`Yr ${i + 1} (${acqYear + i}–${String(acqYear + i + 1).slice(2)})`}
                suffix="%"
                step={0.05}
                value={+sofr.toFixed(4)}
                onChange={(v) => setYear(i, v)}
              />
              <span className={`text-xs tabular-nums ${capped ? "text-blue-700 font-medium" : "text-gray-500"}`}>
                All-in {allIn.toFixed(2)}%{capped ? " (capped)" : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function QuickUnderwrite({ inputs, onChange: onChangeRaw, linked = false, onLinkChange, onCurveImport, asset = null, pipelineRow = null, onRowChange = null, canEdit = true, mid = null, noiGrowthStart = null, exitCapStart = null }) {
  // 1.2.3: with Detailed on, every change re-runs the build-up (the price moves the reassessed tax; the hold and the date move the years).
  const onChange = (u) => onChangeRaw((prev) => { const next = typeof u === "function" ? u(prev) : u; return next?.detail?.enabled ? withDetail(next) : next; });
  const detailed = !!inputs.detail?.enabled && detailReady(inputs.detail);
  const set = (field) => (v) => onChange((prev) => ({ ...prev, [field]: v }));
  const r = useMemo(() => quickUnderwrite(inputs), [inputs]);
  const capRows = useMemo(() => exitCapTable(inputs), [inputs]); // 1.2.4 (user, 11/30): one table by exit cap
  // 1.2.36: the answer's check, the rate as text, and whether the input folds start open (a deal with no price yet).
  const answerStatus = r.irr < 0 || r.profit < 0 ? "bad" : r.warnings.length > 0 ? "warn" : "good";
  const rateText = r.rateMin === r.rateMax ? pct(r.rate * 100, 2) : `${(r.rateMin * 100).toFixed(2)}–${pct(r.rateMax * 100, 2)}`;
  const [startOpen] = useState(() => !(Number(inputs.purchasePrice) > 0));
  const hasPlan = !!inputs.detail?.enabled && (inputs.detail.capital?.projects ?? []).some((p) => Number(p.budget) > 0);

  const rows = [
    { label: "NOI before property mgmt", key: "noiGross" },
    { label: "Property mgmt fee", key: "pmFee", neg: true },
    { label: "NOI", key: "noi" },
    ...(Array.isArray(inputs.leasingCostsByYear) ? [{ label: "Leasing costs (TI and commissions)", key: "leasingCosts", neg: true }] : []),
    ...(r.years.some((y) => y.reserve > 0) ? [{ label: "Capital reserve", key: "reserve", neg: true }] : []),
    { label: "Debt service", key: "debtService", neg: true },
    { label: "Asset mgmt fee", key: "amFee", neg: true },
    { label: "Construction mgmt fee", key: "cmFee", neg: true },
    { label: "Rate cap", key: "capCost", neg: true },
    { label: "Extension fee", key: "extFee", neg: true },
    { label: "Sale price", key: "salePrice" },
    { label: "Sale costs", key: "saleCosts", neg: true },
    { label: "Loan payoff", key: "loanPayoff", neg: true },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold text-gray-900">Underwriter</h2>
        <p className="text-xs text-gray-500 mt-0.5">
          NOI-driven model: forward 12-month NOI, annual growth, floating-rate loan with rate caps, sale at
          the NOI of the year after the sale ÷ exit cap (as Detailed does). Independent of the rent-roll inputs on the left.
        </p>
        <HowThisWorks tab="quick" />
      </div>

      {onLinkChange && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            linked ? "bg-blue-50 border-blue-200 text-blue-800" : "bg-gray-50 border-gray-200 text-gray-600"
          }`}
        >
          <span>
            {linked
              ? "Linked: Debt, Return Stress Testing, Return Sensitivity, Asset Return and Portfolio Return all use this deal (direct NOI)."
              : "Not linked: the other tabs use this deal's rent-roll inputs from the left panel."}
          </span>
          <button
            type="button"
            onClick={() => onLinkChange(!linked)}
            className="font-medium text-blue-700 border border-blue-200 bg-white hover:border-blue-300 rounded-md px-2.5 py-1"
          >
            {linked ? "Unlink" : "Use this deal on all tabs"}
          </button>
        </div>
      )}

      {/* ── 1.2.36 (design step 3): the answer first ── */}
      <div className="rounded-xl border border-gray-900 bg-white px-4 py-3" data-testid="uw-answer">
        <div data-testid="uw-stat" data-stat="IRR">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-600">IRR · {inputs.holdYears}-year hold</div>
          <div className={`mt-0.5 text-[26px] font-bold leading-tight tabular-nums ${r.irr < 0 ? "text-neg" : "text-gray-900"}`} data-testid="uw-answer-irr">{pct(r.irr)}</div>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-gray-700">
          <span data-testid="uw-answer-line">{mult(r.equityMultiple)} multiple · {usd(r.profit)} profit on {usd(r.equity)} of equity</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${answerStatus === "good" ? "bg-pos-soft text-pos" : answerStatus === "warn" ? "bg-warn-soft text-amber-900" : "bg-neg-soft text-neg"}`} data-testid="uw-answer-check" data-status={answerStatus}>
            {answerStatus === "bad" ? "Loses money" : answerStatus === "warn" ? `${r.warnings.length} thing${r.warnings.length === 1 ? "" : "s"} to check` : "Nothing to check"}
          </span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="uw-tiles">
        <Stat label="Equity multiple" value={mult(r.equityMultiple)} tone={r.equityMultiple < 1 ? "bad" : "default"} />
        <Stat label="Profit" value={usd(r.profit)} tone={r.profit < 0 ? "bad" : "default"} />
        <Stat label="Going-in cap" value={pct(r.goingInCap, 2)} />
        <Stat label="Yr 1 DSCR" value={mult(r.years[0].dscr)} tone={r.years[0].dscr < 1.25 ? "bad" : "default"} />
      </div>

      {r.warnings.length > 0 && (
        <ul className="space-y-1.5" data-testid="uw-warnings">
          {r.warnings.map((w) => (
            <li key={w} className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {w}
            </li>
          ))}
        </ul>
      )}

      {mid}

      <UnderwriterDetail inputs={inputs} onChange={onChange} result={r} pipelineRow={pipelineRow} onRowChange={onRowChange} canEdit={canEdit} />

      {/* Inputs */}
      <div className="grid items-start gap-2 md:grid-cols-2 xl:grid-cols-4" data-testid="uw-input-folds">
        <Group title="Acquisition" testId="uw-fold-acq" open={startOpen} summary={`${usd(inputs.purchasePrice ?? 0)} price · ${usd(inputs.closingCosts ?? 0)} closing costs`}>
          <NumField label="Purchase price" prefix="$" step={100000} value={inputs.purchasePrice} onChange={set("purchasePrice")} />
          <NumField label="Closing costs" prefix="$" step={10000} value={inputs.closingCosts} onChange={set("closingCosts")} />
          <div className="flex flex-col gap-1 col-span-2">
            <label className="text-xs font-medium text-gray-500">Acquisition date</label>
            <input
              type="date"
              value={inputs.acquisitionDate ?? ""}
              onChange={(e) => e.target.value && set("acquisitionDate")(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm text-gray-900 bg-white"
            />
          </div>
          {hasPlan
            ? <div className="col-span-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-900" data-testid="uw-capex-from-detail">Capital plan <b>{usd(r.capex)}</b>, of which the loan funds <b>{usd(r.capexHoldback)}</b>: from the projects on the Detailed card&apos;s Capital sub-tab.</div>
            : <NumField label="Capex" prefix="$" step={10000} value={inputs.capex} onChange={set("capex")} />}
          {/* 1.3.3.5.1 (the user, 12/4): "Capex funded by" changed no figure since 1.1.32 (the capex is held back inside the loan either way) and is gone. */}
        </Group>

        <Group title="Operations & exit" testId="uw-fold-ops" open={startOpen} summary={`Yr 1 NOI after the management fee ${usd(r.years[0]?.noi ?? 0)} · ${inputs.holdYears}-yr hold · exit cap ${Number(inputs.exitCapPct ?? 0).toFixed(2)}%`}>
          {detailed ? (
            <div className="col-span-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-900" data-testid="uw-noi-from-detail">Yr 1 NOI before the property management fee <b>{usd(inputs.noiYear1)}</b> ({usd(r.years[0]?.noi ?? 0)} after it), then by year from the Detailed build-up above (about {pct(inputs.noiGrowthPct, 1)} a year). Switch to Quick to type one NOI and a growth rate.</div>
          ) : (<>
            <NumField label="Yr 1 NOI before mgmt fee (fwd 12m)" prefix="$" step={10000} value={inputs.noiYear1} onChange={set("noiYear1")} />
            <NumField label="NOI growth yr 2+" suffix="%" step={1} value={inputs.noiGrowthPct} onChange={set("noiGrowthPct")} />
            {/* 1.3.3.5.1: where the starting figure came from, while it is still the starting figure. */}
            {noiGrowthStart && Number(inputs.noiGrowthPct) === noiGrowthStart.pct && <p className="col-span-2 text-xs text-gray-500" data-testid="noi-growth-source">NOI growth: {noiGrowthStart.note}</p>}
            {exitCapStart && Number(inputs.exitCapPct) === exitCapStart.pct && <p className="col-span-2 text-xs text-gray-500" data-testid="exit-cap-source">Exit cap rate: {exitCapStart.note}</p>}
          </>)}
          <NumField label="Hold" suffix="yrs" step={1} value={inputs.holdYears} onChange={set("holdYears")} />
          <NumField label="Exit cap" suffix="%" step={0.25} value={inputs.exitCapPct} onChange={set("exitCapPct")} />
          <NumField label="Sale costs" suffix="%" step={0.5} value={inputs.saleCostPct} onChange={set("saleCostPct")} />
          <NumField label="AM fee (on equity)" suffix="%" step={0.25} value={inputs.amFeePct} onChange={set("amFeePct")} />
          <NumField label="Property mgmt" suffix="%/yr" step={0.25} value={inputs.pmFeePct ?? 0} onChange={set("pmFeePct")} />
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">PM fee basis</label>
            <select
              value={inputs.pmFeeBasis ?? "noi"}
              onChange={(e) => set("pmFeeBasis")(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="value">Asset value</option>
              <option value="noi">NOI</option>
            </select>
          </div>
          <NumField label="Construction mgmt" suffix={inputs.cmFeeBasis === "spend" ? "% spend" : "% value/yr"} step={0.25} value={inputs.cmFeePct ?? 0} onChange={set("cmFeePct")} />
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">
            Construction mgmt fee on
            <select aria-label="Construction management fee basis" value={inputs.cmFeeBasis ?? "value"} onChange={(e) => set("cmFeeBasis")(e.target.value)} className="rounded border border-gray-200 bg-white px-2 py-1 text-sm text-gray-900">
              <option value="value">Asset value, each year</option>
              <option value="spend">Construction spending</option>
            </select>
          </label>
        </Group>

        <Group title="Loan" testId="uw-fold-loan" open={startOpen} summary={`${inputs.ltvPct}% LTV · ${usd(r.loan)} · ${rateText}`}>
          <NumField label="LTV (of price)" suffix="%" step={1} value={inputs.ltvPct} onChange={set("ltvPct")} />
          <NumField label="Amortization" suffix="yrs" step={5} value={inputs.amortYears} onChange={set("amortYears")} />
          {/* 1.3.3.5.1: the flat SOFR is read only when no forward curve is in use, so it is shown only then. */}
          {inputs.sofrCurveSource !== "pensford" && <NumField label="SOFR (flat, for years the curve below leaves blank)" suffix="%" step={0.05} value={inputs.sofrPct} onChange={set("sofrPct")} />}
          <NumField label="Spread" suffix="%" step={0.05} value={inputs.spreadPct} onChange={set("spreadPct")} />
          <NumField label="Initial term" suffix="yrs" step={1} value={inputs.initialTermYears} onChange={set("initialTermYears")} />
          <NumField label="Extensions (count)" step={1} value={inputs.extensionCount} onChange={set("extensionCount")} />
          <NumField label="Extension term" suffix="yrs" step={1} value={inputs.extensionTermYears} onChange={set("extensionTermYears")} />
          <NumField label="Extension fee" prefix="$" step={10000} value={inputs.extensionFee} onChange={set("extensionFee")} />
        </Group>

        <Group title="Rate cap" testId="uw-fold-cap" open={startOpen} summary={r.caps.initialStrike > 0 ? `Strike ${r.caps.initialStrike.toFixed(2)}% · total cost ${usd(r.totalCapCost)}` : "No cap"}>
          <div className="col-span-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-600" data-testid="cap-moved">
            {r.caps.initialStrike > 0
              ? <>Strike {r.caps.initialStrike.toFixed(2)}% SOFR, {inputs.capTermYears}-yr caps, total cost {usd(r.totalCapCost)}. </>
              : <>No cap. </>}
            Set the cap and see the full schedule on the <span className="font-semibold">Debt</span> tab.
          </div>
        </Group>
      </div>
      <p className="text-xs text-gray-500 -mt-3" data-testid="uw-input-note">
        Amortization 0 = interest-only. Rate caps are set on the Debt tab and held every year of the hold, so SOFR above the strike is capped.
      </p>

      {/* Sensitivity. 1.2.4 (user, 11/30): "All I really need to see is the performance impact that different cap rates have";
          "from 4 to 7%"; "clearly highlight the base case at exit". One row a cap rate; the NOI growth rows are gone. */}
      <div data-testid="uw-exit-caps">
        <h3 className="text-sm font-semibold text-gray-900 mb-1">Returns by exit cap rate</h3>
        <p className="text-xs text-gray-500 mb-2">The same deal sold at each cap rate from 4.0% to 7.0%. Everything else is as above. The highlighted row is this deal&apos;s own exit cap, the base case.</p>
        {/* Five columns that fit a phone with no sideways scroll: IRR and multiple first; dollars in millions on a narrow screen. */}
        <div>
          <table className="w-full max-w-2xl text-xs tabular-nums sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs text-gray-500">
                <th className="py-1.5 pl-2 pr-1 text-left font-medium">Exit cap</th>
                <th className="py-1.5 px-1 text-right font-medium sm:px-3">IRR</th>
                <th className="py-1.5 px-1 text-right font-medium sm:px-3">Multiple</th>
                <th className="py-1.5 px-1 text-right font-medium sm:px-3">Sale price</th>
                <th className="py-1.5 pl-1 pr-2 text-right font-medium sm:pl-3">Profit</th>
              </tr>
            </thead>
            <tbody>
              {capRows.map((x) => (
                <tr key={x.cap} data-testid={x.isBase ? "uw-exit-cap-base" : "uw-exit-cap-row"} className={x.isBase ? "border-y-2 border-blue-600 bg-blue-50 font-semibold text-blue-950" : "border-b border-gray-100"}>
                  <td className="py-1.5 pl-2 pr-1">{x.cap.toFixed(2)}%{x.isBase && <span className="mt-0.5 block w-fit whitespace-nowrap rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-semibold leading-4 text-white sm:ml-2 sm:mt-0 sm:inline-block">Base case</span>}</td>
                  <td className={`py-1.5 px-1 text-right sm:px-3 ${x.irr < 0 ? "text-neg" : ""}`}>{pct(x.irr)}</td>
                  <td className="py-1.5 px-1 text-right sm:px-3">{mult(x.equityMultiple)}</td>
                  <td className="py-1.5 px-1 text-right sm:px-3"><span className="sm:hidden">{usdM(x.salePrice)}</span><span className="max-sm:hidden">{usd(x.salePrice)}</span></td>
                  <td className={`py-1.5 pl-1 pr-2 text-right sm:pl-3 ${x.profit < 0 ? "text-neg" : ""}`}><span className="sm:hidden">{usdM(x.profit)}</span><span className="max-sm:hidden">{usd(x.profit)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2" data-testid="uw-folds">
        <Fold title="Loan and equity figures" summary={`Equity ${usd(r.equity)} · loan ${usd(r.loan)} · all-in rate ${rateText}`} testId="uw-fold-figures">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Equity" value={usd(r.equity)} />
              <Stat label="Loan" value={usd(r.loan)} />
              <Stat label="All-in rate" value={rateText} />
            </div>
      {/* 1.1.16: price per SF and break-even occupancy (the SF and the rent roll are the asset's) */}
      {asset && (() => {
        const sf = assetSF(asset);
        const basis = underwriterBasis(inputs, r); // 1.3.3.5.2 (E56): the capex the model uses (the capital plan when there is one), not the Quick Capex box
        const be = underwriterBreakEven(inputs, r) ?? breakEvenOccupancy(asset, { year: 1 }); // 1.3.3.5.2 (E60): in Detailed, the Exit sub-tab's own figure
        const psf = (v) => (sf > 0 ? `$${(v / sf).toFixed(0)} / SF` : "—");
        return (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="screener-metrics">
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3" data-testid="screener-price-psf"><div className="text-xs text-gray-500">Purchase price per SF</div><div className="text-lg font-bold tabular-nums">{psf(inputs.purchasePrice ?? 0)}</div><div className="text-xs text-gray-500">{sf > 0 ? `${usd(inputs.purchasePrice)} over ${Math.round(sf).toLocaleString("en-US")} SF` : "Enter the asset's SF in asset setup"}</div></div>
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3" data-testid="screener-basis-psf"><div className="text-xs text-gray-500">All-in basis per SF</div><div className="text-lg font-bold tabular-nums">{psf(basis)}</div><div className="text-xs text-gray-500">{usd(basis)}: price + closing costs + {hasPlan ? `the capital plan (${usd(r.capex)})` : `capex (${usd(r.capex)})`}</div></div>
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3" data-testid="screener-break-even"><div className="text-xs text-gray-500">Break-even occupancy</div><div className="text-lg font-bold tabular-nums">{be ? `${be.breakEvenPct.toFixed(1)}%` : "—"}</div><div className="text-xs text-gray-500">{be?.detailed ? "(operating expenses + management fee + debt service) ÷ full income, year 1, from the Detailed rent roll" : be ? "(operating expenses + debt service) ÷ potential gross income, year 1" : "Needs a rent roll: switch to Detailed and add the units"}</div></div>
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3" data-testid="screener-cushion"><div className="text-xs text-gray-500">Occupancy cushion</div><div className={`text-lg font-bold tabular-nums ${be?.status === "red" ? "text-red-600" : be?.status === "amber" ? "text-amber-700" : "text-gray-900"}`}>{be ? `${be.cushionPts.toFixed(1)} pts` : "—"}</div><div className="text-xs text-gray-500">{be ? `${be.detailed ? "Year 1 occupancy by income" : "Occupancy"} ${be.occupancyPct.toFixed(1)}% · ${be.label}` : ""}</div></div>
          </div>
        );
      })()}
          </div>
        </Fold>
        <Fold title="Equity cash flows" summary={`Year 0 to year ${r.years.length} · net ${usd(r.flows.reduce((a, f) => a + f, 0))}`} testId="uw-fold-flows">
      {/* Cash flows */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-xs text-gray-500 border-b border-gray-200">
              <th className="text-left font-medium py-2 pr-4">Equity cash flows</th>
              <th className="text-right font-medium py-2 px-3">Year 0</th>
              {r.years.map((y) => (
                <th key={y.year} className="text-right font-medium py-2 px-3">Year {y.year}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-gray-100">
                <td className="py-1.5 pr-4 text-gray-600">{row.label}</td>
                <td className="py-1.5 px-3 text-right text-gray-300">—</td>
                {r.years.map((y) => (
                  <td key={y.year} className="py-1.5 px-3 text-right text-gray-800">
                    {y[row.key] ? usd(row.neg ? -y[row.key] : y[row.key]) : <span className="text-gray-300">—</span>}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-b border-gray-100">
              <td className="py-1.5 pr-4 text-gray-600">Equity invested</td>
              <td className="py-1.5 px-3 text-right text-gray-800">{usd(-r.equity)}</td>
              {r.years.map((y) => (
                <td key={y.year} className="py-1.5 px-3 text-right text-gray-300">—</td>
              ))}
            </tr>
            <tr className="font-semibold">
              <td className="py-2 pr-4 text-gray-900">Net cash flow</td>
              {r.flows.map((f, i) => (
                <td key={i} className={`py-2 px-3 text-right ${f < 0 ? "text-red-600" : "text-gray-900"}`}>{usd(f)}</td>
              ))}
            </tr>
            <tr className="text-xs text-gray-500">
              <td className="py-1 pr-4">SOFR / all-in rate</td>
              <td />
              {r.years.map((y) => (
                <td key={y.year} className="py-1 px-3 text-right">
                  {pct(y.sofr, 2)} / {pct(y.rate * 100, 2)}
                </td>
              ))}
            </tr>
            <tr className="text-xs text-gray-500">
              <td className="py-1 pr-4">DSCR / debt yield</td>
              <td />
              {r.years.map((y) => (
                <td key={y.year} className="py-1 px-3 text-right">
                  {mult(y.dscr)} / {pct(y.debtYield)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
        </Fold>
        <Fold title="SOFR forward curve" summary={inputs.sofrCurveSource === "pensford" ? "The forward curve, averaged over each year of the hold" : (inputs.sofrCurve ?? []).length > 0 ? "SOFR typed for each year" : `Flat at ${Number(inputs.sofrPct ?? 0).toFixed(2)}%`} testId="uw-fold-curve">
      <ForwardCurve inputs={inputs} onChange={onChange} onCurveImport={onCurveImport} />
        </Fold>
      </div>
    </div>
  );
}
