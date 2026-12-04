"use client";

// Phase M: Underwriter shows pipeline deals only, with a one-line summary
// of the fund with vs. without this deal (modeling only; 1.1.20).
import { useMemo } from "react";
import { DEFAULT_FUND_TERMS } from "@/lib/fundTerms";
import { fundOptionLabel } from "@/lib/fundTypes";
import { IMPACT_ROWS, fundImpact } from "@/lib/fundImpact";
import { stageLabel } from "@/lib/pipeline";
import { underwritingsOf } from "@/lib/pipelineUnderwritings";

import { usDate as usDateOf } from "@/lib/format";
const fmt = (v, u) => (v == null || !isFinite(v) ? "—" : u === "%" ? `${v.toFixed(2)}%` : u === "x" ? `${v.toFixed(2)}x` : `${v < 0 ? "−" : ""}$${(Math.abs(v) / 1e6).toFixed(2)}M`); // 1.3.3.5.2 (E58): the minus sign before the $ (it read "$-12.02M")
const fmtD = (v, u) => {
  if (v == null || !isFinite(v)) return "—";
  const s = v > 0 ? "+" : v < 0 ? "−" : "";
  const a = Math.abs(v);
  return u === "%" ? `${s}${a.toFixed(2)} pts` : u === "x" ? `${s}${a.toFixed(2)}x` : `${s}$${(a / 1e6).toFixed(2)}M`;
};
const tone = (v, good = 1) => (v == null || Math.abs(v) < 1e-9 ? "text-gray-500" : v * good > 0 ? "text-emerald-700" : "text-red-600");
const usDate = (iso) => usDateOf(iso); // lib/format.js (1.1.34)

// The notice for an owned asset, and the offer to update the Pipeline row
// when the screener's figures differ from it. (The deals to pick from are in
// the Pipeline Deal dropdown since 1.1.6: components/PipelineDealPicker.jsx.)
export function ScreenerPicker({ activeDeal, owned, pipelineRow = null, onSyncRow = null, activeRows = [], onPickRow = null }) {
  const q = activeDeal.quick ?? {};
  const diffs = pipelineRow ? [
    ["askingPrice", "price", q.purchasePrice],
    ["noi", "NOI", q.noiYear1],
    ["expectedClose", "close date", q.acquisitionDate],
  ].filter(([k, , v]) => v != null && v !== "" && String(pipelineRow[k] ?? "") !== String(v)) : [];
  if (!owned && !(diffs.length > 0 && onSyncRow)) return null;
  return (
    <div className="space-y-2" data-testid="screener-picker">
      {owned && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="screener-owned">
          <span className="font-semibold">{activeDeal.inputs.propertyName}</span> is an owned asset of {activeDeal.inputs.fundName} (acquired {usDate(activeDeal.inputs.acquisitionDate)}). Underwriter is for pipeline deals; owned assets are on the Asset Management tabs. Choose a Pipeline Deal above.
        </p>
      )}
      {/* 1.1.11 (UI review): no dead end: the active Pipeline deals to pick from. */}
      {owned && onPickRow && (
        activeRows.length ? (
          <div className="rounded-lg border border-gray-200 bg-white p-3" data-testid="screener-pick-list">
            <p className="mb-2 text-xs font-semibold text-gray-700">Screen a pipeline deal</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activeRows.map((r) => (
                <button key={r.id} type="button" onClick={() => onPickRow(r.id)} className="rounded-lg border border-gray-200 px-3 py-2 text-left text-xs hover:border-blue-300 hover:bg-blue-50">
                  <b className="block text-sm text-gray-900">{r.name}</b>
                  <span className="text-gray-600">{[r.stage ? stageLabel(r.stage) : "", r.askingPrice > 0 ? `$${(r.askingPrice / 1e6).toFixed(1)}M` : "", r.sf > 0 ? `${Math.round(r.sf).toLocaleString("en-US")} SF` : ""].filter(Boolean).join(" · ")}</span>
                </button>
              ))}
            </div>
          </div>
        ) : <p className="text-xs text-gray-600" data-testid="screener-pick-empty">No active deals on the Pipeline. Add one in Acquisitions → Pipeline, then screen it here.</p>
      )}
      {!owned && diffs.length > 0 && onSyncRow && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-300 bg-gray-100 px-3 py-1.5 text-xs text-gray-900" data-testid="screener-sync">
          The screener&apos;s {diffs.map(([, l]) => l).join(", ")} differ from the Pipeline row.
          <button type="button" onClick={() => onSyncRow(Object.fromEntries(diffs.map(([k, , v]) => [k, v])))} className="rounded border border-gray-300 bg-white px-2 py-0.5 font-medium">Update pipeline row</button>
        </p>
      )}
    </div>
  );
}

const money = (v) => (v > 0 ? `$${Math.round(v).toLocaleString("en-US")}` : "—");
const histDate = (row) => row.stageDate || (row.stage === "closed" ? row.expectedClose : "") || "";

// The Pipeline row's figures (what a model is built from).
function RowFigures({ row, dim = false }) {
  const f = [["Asking price", money(row.askingPrice)], ["NOI", money(row.noi)], ["Size", row.sf > 0 ? `${Math.round(row.sf).toLocaleString("en-US")} SF` : "—"], ["Expected close", usDate(row.expectedClose)]];
  return (
    <div className={`mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4 ${dim ? "opacity-60" : ""}`} data-testid="row-figures">
      {f.map(([k, v]) => <div key={k} className="rounded-md bg-white/70 px-2 py-1 text-xs text-gray-500">{k}<b className="block text-sm text-gray-900">{v}</b></div>)}
    </div>
  );
}

const linkBtn = "rounded-md border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50";

// Underwriter (user, 11/25, 1.1.6): what the picked Pipeline row shows
// above the screener (lib/screenerPicker.js screenerState).
export function ScreenerRowCard({ row, state, justScreened = false, canEdit = false, onImpact = null, onComps = null, onOpenAsset = null, onOpenPipeline = null }) {
  const kind = state?.kind;
  const uwFund = underwritingsOf(row).find((u) => u.dealId === state?.model?.id)?.fund ?? ""; // 1.1.35: the portfolio this underwriting models the deal in
  if (kind === "closed") {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900" data-testid="screener-closed">
        <span className="font-semibold">{row.name}</span> · Closed{histDate(row) ? ` ${usDate(histDate(row))}` : ""}{" "}
        {state.asset ? (
          <>→ now an asset of {state.asset.inputs.fundName}. {onOpenAsset && <button type="button" onClick={onOpenAsset} className={`${linkBtn} ml-1`}>Open asset →</button>}
            <span className="mt-1 block text-xs">Opens on its Asset Business Plan, like every owned asset; its screening is kept with the asset.</span></>
        ) : (
          <>, not converted to an asset yet. {onOpenPipeline && <button type="button" onClick={onOpenPipeline} className={`${linkBtn} ml-1`}>Convert it on the Pipeline →</button>}</>
        )}
      </div>
    );
  }
  if (kind === "passed") {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700" data-testid="screener-passed">
        <span className="font-semibold">{row.name}</span> · Passed / lost{histDate(row) ? ` ${usDate(histDate(row))}` : ""}
        <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs font-bold text-gray-600">READ-ONLY</span>
        {row.passReason && <span className="mt-1 block">Reason: &ldquo;{row.passReason}&rdquo;</span>}
        <span className="mt-1 block text-xs">
          {state.model ? "The screening as it stood is shown below, greyed. " : "It was never screened; the Pipeline figures are below. "}
          To change it, move the deal back to an active stage on the Pipeline.
          {onOpenPipeline && <button type="button" onClick={onOpenPipeline} className={`${linkBtn} ml-2`}>Open Pipeline →</button>}
        </span>
        {!state.model && <RowFigures row={row} dim />}
      </div>
    );
  }
  if (kind === "new") {
    return (
      <div className="rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-xs text-gray-900" data-testid="screener-new">
        <span className="font-semibold">{row.name}</span> · not screened yet. {canEdit ? "Pick it again to build its model from these Pipeline figures." : "An editor's pick builds its model from these Pipeline figures."}
        <RowFigures row={row} />
      </div>
    );
  }
  // Screened: the next steps for this deal.
  return (
    <div className="space-y-2">
      {justScreened && (
        <div className="rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-xs text-gray-900" data-testid="screener-just-screened">
          <span className="font-semibold">{row.name}</span> was screened from its Pipeline row just now (logged). Built from:
          <RowFigures row={row} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900" data-testid="screener-next">
        <span>Next for this deal:</span>
        {onImpact && <button type="button" onClick={onImpact} className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700">Portfolio Impact{uwFund ? ` in ${uwFund}` : ""} →</button>}
        {onComps && <button type="button" onClick={onComps} className={linkBtn}>Comps →</button>}
        <span className="text-xs text-emerald-800">{uwFund ? `Modelled in ${uwFund}. ` : "Not in a portfolio yet: choose one under Model in. "}Both tabs open on this deal.</span>
      </div>
    </div>
  );
}

// 1.1.20 (user, 11/27): the full "Model in fund" panel duplicated the
// Portfolio Impact tab, so the screener keeps one summary line: the fund the
// deal would be held in (its target fund on the Pipeline row, else the first
// portfolio), the net LP IRR with and without it, the equity it needs, the
// dry powder left and any limit it would newly breach. Choosing another
// fund, the comparison base, the full table and the Excel are on Portfolio
// Impact, one click away.
// portfolioDeals (1.3.3.5.2, A11): the firm's portfolio assets by the one rule (lib/portfolioAssets.js: open deals and saved snapshots).
export default function ScreenerFundImpact({ activeDeal, deals, portfolioDeals = null, funds, todayISO, curve, defaultFund = "", onOpenImpact = null, requireFund = false }) {
  const names = Object.keys(funds);
  const fund = names.includes(defaultFund) ? defaultFund : names[0];
  const terms = useMemo(() => (fund ? { ...DEFAULT_FUND_TERMS, ...(funds[fund] ?? {}), name: fund } : null), [funds, fund]);
  const fundDeals = useMemo(() => (portfolioDeals ?? deals).filter((d) => d.inputs.fundName?.trim() === fund && d.id !== activeDeal.id), [deals, portfolioDeals, fund, activeDeal.id]);
  const r = useMemo(() => {
    if (!terms) return null;
    try { return fundImpact(fundDeals, terms, [activeDeal], { todayISO, curve, base: "all" }); } catch { return null; }
  }, [fundDeals, terms, activeDeal, todayISO, curve]);
  if (!names.length) return null;
  // 1.1.35: a pipeline deal's underwriting that is in no portfolio yet has no portfolio to test it in.
  if (requireFund && !names.includes(defaultFund)) return <section className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="screener-impact-none">Choose a portfolio under <b>Model in</b> to see what this deal does to it.</section>;
  const irr = IMPACT_ROWS.find(([k]) => k === "netLpIrr") ?? IMPACT_ROWS[0];
  return (
    <section className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-gray-300 bg-gray-100/40 px-3 py-2 text-xs text-gray-800" data-testid="screener-impact">
      <span className="font-semibold text-gray-900">In {fundOptionLabel(fund, funds)}</span>
      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-700">Scenario — not actual</span>
      {!r ? <span className="text-gray-500">Couldn&apos;t run the fund with this deal.</span> : (
        <>
          <span data-testid="impact-line-irr">{irr[1]} <span className="tabular-nums">{fmt(r.without.returns[irr[0]], irr[2])} → <b>{fmt(r.with.returns[irr[0]], irr[2])}</b></span> <span className={`tabular-nums ${tone(r.change[irr[0]])}`}>({fmtD(r.change[irr[0]], irr[2])})</span></span>
          <span data-testid="impact-line-equity">Equity needed <b className="tabular-nums">{fmt(r.change.equity, "$")}</b></span>
          <span data-testid="impact-line-powder" className={r.overCommitted ? "font-semibold text-red-700" : ""}>Dry powder after <b className="tabular-nums">{fmt(r.with.dryPowder, "$")}</b>{r.overCommitted ? ` (over-committed: the deal needs ${fmt(-r.with.dryPowder, "$")} more than the portfolio has left)` : ""}</span>
          <span data-testid="impact-limits">
            {r.limits.length === 0 ? <span className="text-gray-500">No fund limits set</span>
              : r.newBreaches.length ? <span className="font-semibold text-red-700">Would breach: {r.newBreaches.map((l) => l.label).join("; ")}</span>
              : <span className="text-emerald-700">No new limit breaches</span>}
          </span>
        </>
      )}
      {onOpenImpact && <button type="button" onClick={() => onOpenImpact(fund)} className="ml-auto rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700" data-testid="impact-open">Full comparison in Portfolio Impact →</button>}
    </section>
  );
}
