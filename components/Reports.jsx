"use client";

// Phase L: Reports tab (Library). The Performance Report (the quarterly
// report until 1.2.9), for use inside the firm since 1.1.8 (1.2.10: no letter,
// every report is internal); issued versions keep their figures frozen. PDF and Excel.
// 1.2.9 (user, 12/1): one screen with no inner tabs. Choose the report
// (Performance Report, Risk Report, Custom Report), the portfolio or one
// asset, and the quarter; what is saved and issued is listed underneath.
// A report has four parts: Performance, Operations, Debt and risk, Activity
// (lib/reportParts.js); a part can be left out.
import HowThisWorks from "@/components/HowThisWorks";
import { moneyShort } from "@/lib/format";
import { useMemo, useState } from "react";
import { DEFAULT_FUND_TERMS, downloadBlob, safeFileName } from "@/lib/fundTerms";
import { fundOptionLabel, fundType } from "@/lib/fundTypes";
import { lastCompletedQuarterEnd, quarterLabel } from "@/lib/valuations";
import { reportQuarters } from "@/lib/portfolioAssets";
import { writeXlsx } from "@/lib/xlsx";
import { buildQuarterlyReport, issueReport, quarterSummary, reportXlsx, summaryChange, summaryValue } from "@/lib/quarterlyReport";
import { riskReport } from "@/lib/riskReport";
import { benchmarksOf, fundBenchmarkBase, reportBenchmarks } from "@/lib/benchmarks";
import { buildAssetReport } from "@/lib/assetReport";
import AssetReportPanel from "@/components/AssetReportPanel";
import { assetFileLinks, imageDataUrl, isSamplePath } from "@/lib/assetPhotos";
import FundTypeBadge from "@/components/FundTypeBadge";
import FundLimits from "@/components/FundLimits";
import RiskReport from "@/components/RiskReport";
import { todayLocalISO } from "@/lib/today";
import { withParts } from "@/lib/reportParts";
import { reportFiles } from "@/lib/reportFiles";
import ReportPartsView from "@/components/ReportPartsView";
import CustomReport from "@/components/CustomReport";

import { usDate as usDateOf } from "@/lib/format";
const fmtM = (v) => moneyShort(v);
const pct = (v) => (v == null || !isFinite(v) ? "—" : `${v.toFixed(1)}%`);
const x2 = (v) => (v == null || !isFinite(v) ? "—" : `${v.toFixed(2)}x`);
const usDate = (iso) => usDateOf(iso); // lib/format.js (1.1.34)
const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium";
const prevQ = (q) => { const d = new Date(`${q}T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 0)).toISOString().slice(0, 10); };

async function coverImages(r, signedIn) {
  const items = r.portfolio.filter((x) => x.cover && (signedIn || isSamplePath(x.cover)));
  if (!items.length) return {};
  let links = {};
  try { links = await assetFileLinks(items.map((x) => x.cover)); } catch { return {}; }
  const out = {};
  for (const x of items) {
    if (!links[x.cover]) continue;
    try { out[x.id] = await imageDataUrl(links[x.cover], { maxW: 900 }); } catch { /* left out */ }
  }
  return out;
}

const bpct = (v) => (v == null || !isFinite(v) ? "—" : `${v.toFixed(1)}%`);
const QSHORT = { 1: "Top quartile", 2: "2nd quartile", 3: "3rd quartile", 4: "Bottom quartile" };
const QCLS = { 1: "bg-emerald-50 text-emerald-800", 2: "bg-emerald-50/50 text-emerald-700", 3: "bg-amber-50 text-amber-800", 4: "bg-red-50 text-red-700" };
// The report's benchmark section (phase Y): fund TWR vs. the NCREIF indexes,
// vintage quartiles and the PME; loaded on the Benchmarking tab.
function BenchmarkSection({ bm }) {
  if (!bm) return <p className="rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-500" data-testid="report-benchmarks-none">Benchmarks: none loaded. Upload NCREIF, Preqin / Cambridge or REIT returns on Portfolio Management → Benchmarking to add a benchmark section to the report.</p>;
  return (
    <div className="space-y-2 rounded-xl border border-gray-200 p-3 text-xs" data-testid="report-benchmarks">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-800">Benchmarks <span className="font-normal text-gray-500">· as of {bm.endQ}</span></h3>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="overflow-x-auto rounded-lg border border-gray-100">
          <table className="w-full tabular-nums" data-testid="report-bench-returns">
            <thead className="bg-gray-50 text-gray-500"><tr><th className="px-2 py-1.5 text-left font-medium">Time-weighted return</th><th className="px-2 py-1.5 text-right font-medium">Fund</th>{bm.indexKeys.map((kk) => <th key={kk} className="px-2 py-1.5 text-right font-medium">{bm.indexLabels[kk].replace("NCREIF ", "")}</th>)}</tr></thead>
            <tbody>{bm.returns.map((x) => (
              <tr key={x.period} className="border-t border-gray-100"><td className="px-2 py-1.5">{x.label}</td><td className="px-2 py-1.5 text-right font-semibold">{bpct(x.fund)}</td>{bm.indexKeys.map((kk) => <td key={kk} className={`px-2 py-1.5 text-right ${x.index[kk] != null && x.fund >= x.index[kk] ? "text-emerald-700" : "text-gray-700"}`}>{bpct(x.index[kk])}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
        <div className="rounded-lg border border-gray-100 p-2" data-testid="report-bench-vintage">
          <p className="mb-1 font-semibold text-gray-700">Vintage {bm.vintage} peers</p>
          {bm.vintageRanks.length === 0 ? <p className="text-gray-500">No vintage quartiles loaded.</p> : bm.vintageRanks.map((v) => (
            <div key={v.source} className="mb-1">
              <p className="text-gray-600">{v.label}{v.strategy ? ` · ${v.strategy}` : ""}</p>
              <div className="flex flex-wrap gap-1">{["irr", "tvpi", "dpi"].map((m) => <span key={m} className={`rounded px-1.5 py-0.5 text-xs font-semibold ${bm.netNm ? "bg-gray-100 text-gray-500" : QCLS[v.metrics[m].quartile] ?? "bg-gray-100 text-gray-500"}`}>{m === "irr" ? "Net IRR" : m.toUpperCase()}: {bm.netNm ? "n/m" : QSHORT[v.metrics[m].quartile] ?? "—"}</span>)}</div>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-gray-100 p-2" data-testid="report-bench-pme">
          <p className="mb-1 font-semibold text-gray-700">Public market equivalent · since inception</p>
          {bm.pme.length === 0 ? <p className="text-gray-500">No REIT returns loaded.</p> : (
            <div className="overflow-auto"><table className="w-full tabular-nums"><tbody>{bm.pme.map((x) => <tr key={x.key}><td className="py-0.5 pr-2 text-gray-600">{x.label.replace(" (main)", "")}</td><td className={`py-0.5 text-right font-semibold ${x.ks >= 1 ? "text-emerald-700" : "text-red-700"}`}>{x.ks != null ? `${x.ks.toFixed(2)}x` : "—"}</td><td className="py-0.5 pl-2 text-right text-gray-500">{x.spread != null ? `${x.spread >= 0 ? "+" : ""}${x.spread.toFixed(1)} pts` : ""}</td></tr>)}</tbody></table></div>
          )}
        </div>
      </div>
      <p className="text-xs text-gray-500">Fund returns are property-level, time-weighted (NCREIF method), gross of fund fees. KS-PME above 1.00x: the fund beat the index. Sources: {bm.sources.map((x) => `${x.label}${x.source ? ` (${x.source})` : ""}`).join("; ")}. Frozen with the report when issued.</p>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-lg border border-gray-200 px-3 py-2">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-sm font-semibold tabular-nums text-gray-900">{value}</div>
    </div>
  );
}

// pipelineRows: the firm's Pipeline deals, for the Activity part. initial: where a listed report opens ({ fund, kind, qEnd, assetId, runId }).
export default function Reports({ deals, funds = {}, marks = {}, curve, canEdit, email, onFundTermsChange, onApplyDeal, pipeline = [], pipelineRows = [], workspaceId = null, comps = null, initial = null }) {
  const [view, setView] = useState(["risk", "custom"].includes(initial?.kind) ? initial.kind : "performance");
  const fundNames = useMemo(() => [...new Set(deals.map((d) => d.inputs.fundName?.trim()).filter(Boolean))], [deals]);
  const [fundPick, setFundPick] = useState(initial?.fund ?? null);
  const fundName = fundNames.includes(fundPick) ? fundPick : fundNames[0];
  const fundDeals = useMemo(() => deals.filter((d) => d.inputs.fundName?.trim() === fundName), [deals, fundName]);
  const terms = useMemo(() => ({ ...DEFAULT_FUND_TERMS, ...(funds[fundName] ?? {}), name: fundName }), [funds, fundName]);
  // 1.2.18: every portfolio, for the risk report's "Value at sale" section.
  const allPortfolios = useMemo(() => fundNames.map((n) => ({ name: n, deals: deals.filter((d) => d.inputs.fundName?.trim() === n), terms: { ...DEFAULT_FUND_TERMS, ...(funds[n] ?? {}), name: n } })), [fundNames, deals, funds]);
  const t0 = todayLocalISO();
  const lastQ = lastCompletedQuarterEnd(t0);
  // 1.3.3.5.2 (E48): only the quarters the portfolio has owned an asset in (lib/portfolioAssets.js reportQuarters).
  // The list was the last six quarters whatever the portfolio's age, and a quarter before the first purchase showed
  // the latest quarter's figures under its name. A portfolio with nothing bought by the last quarter end keeps that one.
  const qs = useMemo(() => { const o = reportQuarters(fundDeals, terms, t0); return o.length ? o : [lastQ]; }, [fundDeals, terms, t0, lastQ]);
  const [qPick, setQPick] = useState(initial?.qEnd ?? null);
  const qEnd = qs.includes(qPick) ? qPick : lastQ;
  // Internal only (user, 11/25, 1.1.8): Baywise is used inside the firm and
  // doesn't produce official client documents, so the "Shareable" version is
  // gone; everyone with access (viewers too) sees the Internal version.
  const k = "internal";
  const prevQEnd = prevQ(qEnd);
  const prevReport = useMemo(() => (fundName ? buildQuarterlyReport(fundDeals, terms, marks, { qEnd: prevQEnd, todayISO: t0, curve, kind: "internal" }) : null), [fundName, fundDeals, terms, marks, prevQEnd, t0, curve]);
  const baseReport = useMemo(() => (fundName ? buildQuarterlyReport(fundDeals, terms, marks, { qEnd, todayISO: t0, curve, kind: k }) : null), [fundName, fundDeals, terms, marks, qEnd, t0, curve, k]);
  // Benchmarks (phase Y feeding the report), as of the report quarter end.
  const bmb = useMemo(() => benchmarksOf(comps), [comps]);
  const bmStore = terms.reports ?? {};
  const bench = useMemo(() => {
    if (!fundName || !baseReport) return null;
    try {
      const dayAfter = new Date(Date.parse(`${baseReport.qEnd}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
      const base = fundBenchmarkBase(fundName, fundDeals, terms, marks, { todayISO: dayAfter, curve });
      return reportBenchmarks(base, bmb, { strategy: bmStore.benchmarkStrategy ?? "" });
    } catch { return null; }
  }, [fundName, baseReport, fundDeals, terms, marks, curve, bmb, bmStore.benchmarkStrategy]);
  const benchIn = !!bench;
  const report = useMemo(() => (baseReport && benchIn ? { ...baseReport, benchmarks: bench } : baseReport), [baseReport, bench, benchIn]);
  // Report on the portfolio (the fund) or one asset in it (user, 11/24).
  const [assetPick, setAssetPick] = useState(initial?.assetId ?? "");
  const [runPick, setRunPick] = useState(initial?.runId ?? "");
  const assetId = baseReport?.portfolio.some((x) => x.id === assetPick) ? assetPick : "";
  const assetReport = useMemo(() => {
    if (!assetId) return null;
    try {
      const ar = buildAssetReport(fundDeals, terms, marks, { assetId, qEnd, todayISO: t0, curve, kind: k });
      const ab = benchIn ? bench?.assets?.find((x) => x.id === assetId) ?? null : null;
      return ar ? { ...ar, ...(ab ? { benchmark: ab } : {}) } : null;
    } catch { return null; }
  }, [assetId, fundDeals, terms, marks, qEnd, t0, curve, k, bench, benchIn]);
  // The risk watch list for the summary (owners and editors only; internal).
  const watch = useMemo(() => {
    if (!canEdit || !report) return null;
    try {
      return riskReport(fundDeals.filter((d) => report.portfolio.some((x) => x.id === d.id)), terms, { asOf: report.qEnd, values: Object.fromEntries(report.portfolio.map((x) => [x.id, x.value])), curve, lineBalance: report.nav.lineBalance }).watch;
    } catch { return null; }
  }, [canEdit, report, fundDeals, terms, curve]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  // 1.2.9: the Operations, Debt and risk, and Activity parts, less any left out.
  const drafts = terms.reports?.drafts ?? {};
  const omitKey = (drafts[baseReport?.quarter ?? ""]?.omit ?? []).join();
  const assetOmitKey = (drafts[`${baseReport?.quarter ?? ""}:${assetId}`]?.omit ?? []).join();
  const full = useMemo(() => withParts(report, fundDeals, terms, { pipeline: pipelineRows, valuations: marks, watch: canEdit ? watch ?? [] : null, omit: omitKey ? omitKey.split(",") : [] }), [report, fundDeals, terms, pipelineRows, marks, watch, canEdit, omitKey]);
  const assetFull = useMemo(() => withParts(assetReport, fundDeals, terms, { pipeline: pipelineRows, valuations: marks, omit: assetOmitKey ? assetOmitKey.split(",") : [] }), [assetReport, fundDeals, terms, pipelineRows, marks, assetOmitKey]);
  const shelf = useMemo(() => reportFiles({ [fundName]: terms }), [fundName, terms]);

  if (!fundName || !report) return <p className="text-sm text-gray-500">Put deals in a fund (Fund field) to report on it here.</p>;

  const store = terms.reports ?? {};
  const dk = report.quarter;
  const draft = store.drafts?.[dk] ?? {};
  const notes = draft.notes ?? "";
  const omit = draft.omit ?? [];
  const saveDraft = (patch) => canEdit && onFundTermsChange(fundName, { reports: { ...store, drafts: { ...(store.drafts ?? {}), [dk]: { ...draft, notes, omit, ...patch } } } });
  const r = full;
  // Every issued report, for viewers too; shareable copies issued before 1.1.8 stay as history, marked retired.
  const issued = (store.issued ?? []).filter((x) => x.quarter === dk && !x.assetId);
  const base = `${safeFileName(fundName)}-${dk}-${k}-report`;
  const prevOk = prevReport && prevReport.qEnd === prevQEnd && prevReport.portfolio.length > 0 ? prevReport : null;
  const summary = quarterSummary(report, prevOk, { issued, watch });

  async function pdf(r, opts, name) {
    setBusy(true);
    try {
      const covers = await coverImages(r, !!email);
      const { quarterlyReportPdf } = await import("@/lib/quarterlyReportPdf");
      downloadBlob(await quarterlyReportPdf(r, { ...opts, covers }), name);
    } catch (e) {
      setMsg({ ok: false, text: `Couldn't make the PDF: ${e.message}` });
    } finally {
      setBusy(false);
    }
  }
  const issue = () => {
    if (!canEdit) return;
    if (!window.confirm(`Issue the ${report.quarterLabel} Performance Report? Its figures are frozen as they are now (with you and today's date); later changes don't alter it. Nothing is sent.`)) return;
    onFundTermsChange(fundName, { reports: issueReport(store, r, { notes, by: email ?? "", summary }) });
    setMsg({ ok: true, text: `Issued the ${report.quarterLabel} Performance Report.` });
  };

  return (
    <section className="space-y-4" data-testid="reports">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[22px] leading-7 font-semibold text-gray-900">
            Reports <span className="text-sm font-normal text-gray-500">· {fundName}</span>
            <FundTypeBadge type={funds[fundName]?.type} />
          </h2>
          <p className="text-xs text-gray-500">Choose the report, the portfolio or one asset, and the quarter. Every figure is the app&apos;s own. Issue a report to freeze its figures; the app never sends anything.</p>
          <HowThisWorks tab="reports" />
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1 text-gray-600">Report
            <select data-view aria-label="Report" data-testid="report-kind" value={view === "risk" && !canEdit ? "performance" : view} onChange={(e) => { setView(e.target.value); setRunPick(""); }} className="rounded-lg border border-gray-300 px-2 py-1.5 font-medium text-gray-900">
              <option value="performance">Performance Report</option>
              {canEdit && <option value="risk">Risk Report</option>}
              <option value="custom">Custom Report</option>
            </select>
          </label>
          {/* Portfolio (user, 11/24): the fund, joint venture or separate account reported on. */}
          <label className="flex items-center gap-1 text-gray-600">Portfolio
            <select data-view aria-label="Portfolio" value={fundName} onChange={(e) => { setFundPick(e.target.value); setAssetPick(""); }} className="rounded-lg border border-gray-300 px-2 py-1.5 text-gray-900">
              {["Fund", "Joint Venture", "Separate Account"].map((ty) => {
                const ns = fundNames.filter((n) => fundType(funds[n]?.type) === ty).sort();
                return ns.length ? <optgroup key={ty} label={ty === "Fund" ? "Funds" : `${ty}s`}>{ns.map((n) => <option key={n} value={n}>{fundOptionLabel(n, funds)}</option>)}</optgroup> : null;
              })}
            </select>
          </label>
          {view === "performance" && <select data-view aria-label="Report on" value={assetId} onChange={(e) => setAssetPick(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5" title="The portfolio (the whole fund) or one asset in it">
            <option value="">Whole portfolio</option>
            <optgroup label="Asset">{report.portfolio.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
          </select>}
          <select data-view aria-label="Quarter" value={qEnd} onChange={(e) => setQPick(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1.5">
            {qs.map((q) => <option key={q} value={q}>{quarterLabel(q)}</option>)}
          </select>
          {view === "performance" && !assetId && <button type="button" disabled={busy} className={`${btn} border-gray-300 bg-white text-gray-700`} onClick={() => pdf(r, { notes, summary }, `${base}-draft.pdf`)}>{busy ? "Making PDF…" : "PDF (draft)"}</button>}
          {view === "performance" && !assetId && <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} onClick={() => downloadBlob(writeXlsx(reportXlsx(r, { notes, summary }), { sheetName: "Performance Report", title: `Baywise · ${fundName} ${r.quarterLabel} report` }), `${base}.xlsx`)}>Export Excel</button>}
          {canEdit && view === "performance" && !assetId && <button type="button" onClick={issue} className={`${btn} border-blue-600 bg-blue-600 text-white`}>Issue report</button>}
        </div>
      </div>

      {view === "risk" && canEdit ? (
        <RiskReport
          fundName={fundName}
          terms={terms}
          deals={fundDeals.filter((d) => report.portfolio.some((x) => x.id === d.id))}
          portfolios={allPortfolios}
          marks={marks}
          market={comps?.market ?? null}
          values={Object.fromEntries(report.portfolio.map((x) => [x.id, x.value]))}
          asOf={report.qEnd}
          lineBalance={report.nav.lineBalance}
          curve={curve}
          planGap={report.plan ? { plan: report.plan.projected.find((x) => x.key === "netLpIrr")?.plan ?? null, current: report.plan.projected.find((x) => x.key === "netLpIrr")?.current ?? null } : null}
          email={email}
          canEdit={canEdit}
          onFundTermsChange={onFundTermsChange}
          onApplyDeal={onApplyDeal}
          workspaceId={workspaceId}
          prev={prevReport && prevReport.qEnd === prevQEnd ? { asOf: prevQEnd, deals: fundDeals.filter((d) => prevReport.portfolio.some((x) => x.id === d.id)), values: Object.fromEntries(prevReport.portfolio.map((x) => [x.id, x.value])), lineBalance: prevReport.nav.lineBalance } : null}
        />
      ) : view === "custom" ? (
        <CustomReport fundName={fundName} terms={terms} deals={fundDeals} marks={marks} curve={curve} qEnd={qEnd} canEdit={canEdit} email={email} onFundTermsChange={onFundTermsChange} key={runPick || "builder"} openRunId={runPick} />
      ) : assetId ? (
        assetFull ? <AssetReportPanel r={assetFull} fundName={fundName} store={store} canEdit={canEdit} email={email} onFundTermsChange={onFundTermsChange} />
          : <p className="text-xs text-gray-500">No figures for this asset at the {report.quarterLabel} quarter end (acquired later).</p>
      ) : (
      <>
      {msg && <p className={`rounded-lg border px-3 py-2 text-xs ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} data-testid="report-msg">{msg.text}</p>}

      {/* Summary on top (user, 11/24): watch list, change vs. last quarter, issued reports. */}
      <div className="grid gap-2 sm:grid-cols-3" data-testid="report-summary">
        {canEdit && (
          <div className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs" data-testid="report-summary-watch">
            <p className="text-xs text-gray-500">Watch list</p>
            <p className="text-sm font-semibold">{watch ? `${watch.length} asset${watch.length === 1 ? "" : "s"} flagged` : "—"}</p>
            <p className="text-gray-600">{watch?.slice(0, 3).map((w) => `${w.name} (${w.score})`).join(", ") || "Nothing flagged"}</p>
          </div>
        )}
        <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs" data-testid="report-summary-change">
          <p className="text-xs text-gray-500">Change vs. last quarter{summary.prevLabel ? ` (${summary.prevLabel})` : ""}</p>
          {!summary.change ? <p className="text-gray-500">No prior quarter to compare with.</p> : (
            <>
              <p className="text-sm font-semibold">{summary.moved.length ? `${summary.moved.length} measure${summary.moved.length === 1 ? "" : "s"} moved` : "No change"}</p>
              <p className="text-gray-600">{summary.moved.slice(0, 4).map((c) => `${c.label} ${summaryChange(c)}`).join(" · ")}</p>
            </>
          )}
        </div>
        <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs" data-testid="report-summary-issued">
          <p className="text-xs text-gray-500">Issued reports · {r.quarterLabel}</p>
          <p className="text-sm font-semibold">{summary.issued.latest ? `${summary.issued.count} issued · latest v${summary.issued.latest.v} (${summary.issued.latest.kind})` : "Draft (not issued)"}</p>
          <p className="text-gray-600">{summary.issued.latest ? `${usDate(String(summary.issued.latest.at).slice(0, 10))}${summary.issued.latest.by ? ` by ${summary.issued.latest.by}` : ""}` : "Issue it to freeze its figures."}</p>
        </div>
      </div>
      {summary.change && (
        <details className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs" data-testid="report-change-table">
          <summary className="cursor-pointer font-medium text-gray-700">Change vs. last quarter: all measures</summary>
          <div className="overflow-auto"><table className="mt-2 w-full tabular-nums">
            <thead className="text-gray-500"><tr><th className="text-left font-medium">Measure</th><th className="text-right font-medium">Now</th><th className="text-right font-medium">Last quarter</th><th className="text-right font-medium">Change</th></tr></thead>
            <tbody>{summary.change.map((c) => <tr key={c.label} className="border-t border-gray-100"><td className="py-1">{c.label}</td><td className="text-right">{summaryValue(c.now, c.unit)}</td><td className="text-right">{summaryValue(c.prev, c.unit)}</td><td className={`text-right ${c.change == null || Math.abs(c.change) < 1e-9 ? "text-gray-500" : ""}`}>{summaryChange(c)}</td></tr>)}</tbody>
          </table></div>
        </details>
      )}

      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="report-stats">
        <Stat label="Net LP IRR" value={r.returns.note ? "n/m" : pct(r.returns.netIrr)} />
        <Stat label="TVPI" value={x2(r.returns.tvpi)} />
        <Stat label="DPI" value={x2(r.returns.dpi)} />
        <Stat label="LP NAV" value={r.returns.note && !(Math.abs(r.nav.end) > 0.005) ? "n/m" : fmtM(r.nav.end)} />
        <Stat label="LP called" value={`${fmtM(r.capital.called)} (${pct(r.capital.pctCalled)})`} />
        <Stat label="Gross IRR" value={r.returns.irrNote && r.returns.grossIrr == null ? "n/m" : pct(r.returns.grossIrr)} />
      </div>
      {r.returns.note && <p className="text-xs text-amber-800">Net returns not yet meaningful: {r.returns.note}.</p>}

      <BenchmarkSection bm={bench} />

      {/* 1.2.10 (user, 12/1): no letter. Every report is internal, so the portfolio table and the notes take the full width. */}
      <div>
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border border-gray-200" data-testid="report-portfolio">
            <table className="w-full text-xs tabular-nums">
              <thead className="bg-gray-50 text-gray-500"><tr>{["Asset", "Value", "Occupancy", "NOI actual", "NOI plan"].map((h, i) => <th key={h} className={`px-2.5 py-2 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
              <tbody>
                {r.portfolio.map((x) => (
                  <tr key={x.id} className="border-t border-gray-100"><td className="px-2.5 py-1.5">{x.name}</td><td className="px-2.5 py-1.5 text-right">{fmtM(x.value)}</td><td className="px-2.5 py-1.5 text-right">{pct(x.occupancy)}</td><td className="px-2.5 py-1.5 text-right">{x.noiActual != null ? fmtM(x.noiActual) : "—"}</td><td className="px-2.5 py-1.5 text-right">{fmtM(x.noiPlan)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {k === "internal" && (
            <label className="block text-xs">
              <span className="font-semibold text-gray-700">Notes</span>
              <textarea aria-label="Notes" disabled={!canEdit} value={notes} onChange={(e) => saveDraft({ notes: e.target.value })} rows={4} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-xs" />
            </label>
          )}
          {k === "internal" && r.internal && (
            <p className="text-xs text-gray-600" data-testid="internal-summary">{r.internal.uw.length} asset{r.internal.uw.length === 1 ? "" : "s"} with an underwriting baseline · {r.internal.budget.length} flagged budget variance{r.internal.budget.length === 1 ? "" : "s"}</p>
          )}
        </div>
      </div>

      <ReportPartsView parts={r.parts ?? []} omit={omit} onOmit={canEdit ? (list) => saveDraft({ omit: list }) : null} />

      {canEdit && (
        <FundLimits
          fundName={fundName}
          terms={terms}
          deals={fundDeals.filter((d) => r.portfolio.some((x) => x.id === d.id))}
          values={Object.fromEntries(r.portfolio.map((x) => [x.id, x.value]))}
          lineBalance={r.nav.lineBalance}
          todayISO={r.qEnd /* 1.3.3.5.2 (E50): the limits on the report's quarter end, as its debt section, not on today */}
          pipeline={pipeline}
          canEdit={canEdit}
          onFundTermsChange={onFundTermsChange}
        />
      )}

      <div className="rounded-xl border border-gray-200 p-3 text-xs" data-testid="report-issued">
        <h3 className="mb-2 text-sm font-semibold text-gray-800">Issued · {r.quarterLabel}</h3>
        {issued.length === 0 ? (
          <p className="text-gray-500">Nothing issued for this quarter yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {issued.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-100 px-2 py-1.5" data-testid="issued-report">
                <span><span className="font-semibold">v{x.v} · {x.kind === "shareable" ? "Shareable (retired)" : "Performance Report"}</span> <span className="text-gray-500">· issued {usDate(String(x.at).slice(0, 10))}{x.by ? ` by ${x.by}` : ""} · LP NAV {x.report.returns?.note && !(Math.abs(x.report.nav.end) > 0.005) ? "n/m" : fmtM(x.report.nav.end)}</span></span>
                <button type="button" disabled={busy} className={`${btn} border-gray-300 bg-white text-gray-700`} onClick={() => pdf(x.report, { notes: x.notes, issued: x, summary: x.summary ?? null }, `${safeFileName(fundName)}-${x.quarter}-${x.kind}-report-v${x.v}.pdf`)}>Export PDF</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      </>
      )}

      {/* 1.2.9: everything issued for this portfolio, and every run of a saved custom report. */}
      <div className="rounded-xl border border-gray-200 p-3 text-xs" data-testid="report-shelf">
        <h3 className="mb-2 text-sm font-semibold text-gray-800">Issued reports and custom report runs · {fundName}</h3>
        {shelf.length === 0 ? <p className="text-gray-500">Nothing issued yet. These are also listed in the Document Library.</p> : (
          <ul className="space-y-1.5">
            {shelf.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-gray-100 px-2 py-1.5" data-testid="shelf-row" data-kind={x.kind}>
                <span><span className="font-semibold">{x.title}</span> · {x.name} · {x.period} <span className="text-gray-500">· v{x.v} · {usDate(x.date)}{x.by ? ` by ${x.by}` : ""}</span></span>
                <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="shelf-open" onClick={() => { setView(x.target.kind === "risk" && !canEdit ? "performance" : x.target.kind); if (x.target.qEnd) setQPick(x.target.qEnd); setAssetPick(x.target.assetId || ""); setRunPick(x.target.runId || ""); window.scrollTo?.({ top: 0 }); }}>Open</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
