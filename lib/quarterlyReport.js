// ─── Phase L: quarterly performance report ───────────────────────────────────
// Every report is for the firm's own use (user, 12/1: "As of this release all
// reports are internal only"; the shareable version was retired in 1.1.8, and
// the letter to investors was removed in 1.2.10). It holds the fund summary,
// net and gross returns since inception, the quarter's NAV movement, capital
// called and distributed, the portfolio, a page per asset, plan vs. actual
// (phase K), debt, underwritten vs. actual by asset (phase J), budget
// variances with comments (phase I) and notes.
// A report is built from the app's figures, then issued: the figures are
// frozen with who and when (terms.reports.issued) and never change. The app
// never sends anything. A report issued before 1.2.10 keeps the letter it was
// saved with, but no screen, PDF or Excel file shows a letter any more.

import { underwrite } from "@/lib/calculations";
import { acquisitionDate, addYears, quarterKey } from "@/lib/fundTimeline";
import { MIN_IRR_YEARS, fundValuation, quarterLabel } from "@/lib/valuations";
import { kpiActuals, milestoneStatus, varianceReport } from "@/lib/businessPlan";
import { fundRows, rentRollOccupancy } from "@/lib/uwActual";
import { fundProjection, planCompare } from "@/lib/fundPlan";
import { fundType } from "@/lib/fundTypes";
import { loanMaturityAt } from "@/lib/fundDebt";
import { checkLimits, limitInputs } from "@/lib/fundLimits";
import { partsXlsx } from "@/lib/reportParts";

const fin = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const sum = (xs) => xs.reduce((s, x) => s + (fin(x) ?? 0), 0);

function priorQuarterEnd(qEnd) {
  const d = new Date(`${qEnd}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 0)).toISOString().slice(0, 10);
}

// deals: the fund's deals (snapshots with irrFlows and inputs).
export function buildQuarterlyReport(deals, terms, marks, { qEnd, todayISO, curve, kind = "internal" } = {}) {
  const val = fundValuation(deals, marks ?? {}, terms, { todayISO, curve });
  const q = val.quarters.find((x) => x.quarterEnd === qEnd) ?? val.quarters.at(-1) ?? null;
  const qe = q?.quarterEnd ?? qEnd;
  const p = val.quarters.find((x) => x.quarterEnd === priorQuarterEnd(qe)) ?? null;
  const net = q?.net ?? {};
  const lpContrib = fin(net.contrib) ?? 0, lpDist = fin(net.dist) ?? 0;
  const pContrib = fin(p?.net?.contrib) ?? 0, pDist = fin(p?.net?.dist) ?? 0;
  const navStart = fin(p?.net?.lpNav) ?? 0, navEnd = fin(net.lpNav) ?? 0;
  const contributions = lpContrib - pContrib, distributions = lpDist - pDist;
  const valueChange = navEnd - navStart - contributions + distributions;
  const commitments = terms.targetEquity ?? 0;

  const portfolio = [];
  for (const a of val.assets) {
    const deal = deals.find((d) => d.id === a.id);
    const row = a.byQuarter.get(qe);
    if (!deal || !row) continue;
    const inp = deal.inputs;
    const k = kpiActuals(inp, qe);
    const r = underwrite(inp);
    const acq = acquisitionDate(deal, terms);
    const rev = inp.businessPlan?.revisions?.at(-1) ?? null;
    const late = (rev?.plan?.milestones ?? []).filter((m) => milestoneStatus(m, qe) === "late").length;
    portfolio.push({
      id: a.id,
      name: a.name,
      city: [inp.city, inp.state].filter(Boolean).join(", "),
      sf: a.sf,
      acq,
      cost: row.cost, // 1.1.33: the valuation row's own cost and gain
      value: row.value,
      basis: row.basis,
      unrealized: row.unrealized,
      occupancy: fin(rentRollOccupancy(inp, qe)), // 1.1.33: on the leases in effect at the quarter end
      noiActual: fin(k.noi),
      noiMonths: k.noiMonths,
      noiPlan: fin(r.annualCashFlows[0]?.noi),
      impliedCap: fin(row.impliedCap),
      planRev: rev ? rev.n : null,
      recommendation: rev?.plan?.recommendation ?? "",
      lateMilestones: late,
      loan: isFinite(row.debt) ? row.debt : r.debt?.loanAmount ?? 0, // 1.1.31: the balance at the quarter end (the figure in the NAV), not the original loan
      lender: inp.lenderName || "",
      spreadPct: fin(inp.spreadPct),
      maturity: loanMaturityAt(inp, acq, qe).currentMaturity, // 1.1.31: with the extensions used by the quarter end, as Portfolio Debt shows it
      cover: (inp.assetMedia?.photos ?? []).find((x) => x.cover)?.path ?? (inp.assetMedia?.photos ?? [])[0]?.path ?? null,
    });
  }

  const totalValue = sum(portfolio.map((x) => x.value));
  const totalLoan = sum(portfolio.map((x) => x.loan));
  let plan = null;
  const v1 = terms.fundPlan?.versions?.[0];
  if (v1) {
    const current = fundProjection(deals, terms, { todayISO, curve });
    const cmp = planCompare(v1, current, { called: lpContrib, distributed: lpDist, nav: navEnd, deployed: sum(current.assets.filter((x) => x.acq <= qe).map((x) => x.equity)), acquired: current.assets.filter((x) => x.acq <= qe).length }, qe, { netIrr: terms.fundPlanTargets?.netIrrPct ?? null, tvpi: terms.fundPlanTargets?.netMultiple ?? null, grossIrr: terms.fundPlanTargets?.grossIrrPct ?? null });
    plan = { label: v1.label, at: v1.at, toDate: cmp.toDate, projected: cmp.projected };
  }

  const irrTooEarly = !!q && q.yearsSinceFirstCall < MIN_IRR_YEARS;
  const report = {
    kind,
    quarter: quarterKey(qe),
    quarterLabel: quarterLabel(qe),
    qEnd: qe,
    fund: {
      name: terms.name,
      type: fundType(terms.type),
      finalClose: terms.finalClose,
      termYears: terms.termYears,
      commitments,
      assets: portfolio.length,
      sf: sum(portfolio.map((x) => x.sf)),
    },
    returns: {
      // 1.3.3.5.2 (E50): no IRR until a year has passed since the first investment, the rule NAV shows
      // (lib/valuations MIN_IRR_YEARS): the report printed "-97.0%" and "-24.1%" for a quarter NAV calls n/m.
      netIrr: net.nm || irrTooEarly ? null : fin(net.irr),
      tvpi: net.nm ? null : fin(net.tvpi),
      dpi: net.nm ? null : fin(net.dpi),
      rvpi: net.nm ? null : fin(net.rvpi),
      grossIrr: irrTooEarly ? null : fin(q?.gross?.irr),
      grossTvpi: fin(q?.gross?.tvpi),
      note: net.nm ?? "",
      irrNote: irrTooEarly ? "under 1 year since the first investment" : "",
    },
    nav: { start: navStart, contributions, distributions, valueChange, end: navEnd, gav: fin(q?.gav) ?? 0, debt: fin(q?.debt) ?? 0, lineBalance: fin(q?.lineBalance) ?? 0 },
    capital: { commitments, called: lpContrib, distributed: lpDist, pctCalled: commitments > 0 ? (lpContrib / commitments) * 100 : null },
    portfolio,
    plan,
    debt: { total: totalLoan, ltv: totalValue > 0 ? (totalLoan / totalValue) * 100 : null },
  };
  if (kind === "internal") {
    const values = Object.fromEntries(portfolio.map((x) => [x.id, x.value]));
    report.internal = {
      limits: checkLimits(terms, limitInputs(deals.filter((d) => values[d.id] != null), { values, lineBalance: report.nav.lineBalance, todayISO: qe })),
      uw: fundRows(deals.map((d) => ({ id: d.id, inputs: d.inputs })), qe),
      budget: deals.flatMap((d) => {
        const bp = d.inputs.businessPlan;
        if (!bp?.revisions?.length || !Object.keys(bp.actuals ?? {}).length) return [];
        try {
          const rep = varianceReport(bp, { kind: "ytd", end: qe.slice(0, 7), sf: d.inputs.squareFootage });
          return rep.rows.filter((r) => r.flag).map((r) => ({ asset: d.inputs.propertyName, line: r.label, current: r.current, actual: r.actual, variance: r.variance, variancePct: r.variancePct, flag: r.flag, comment: r.comment ?? "" }));
        } catch {
          return [];
        }
      }),
    };
  }
  return report;
}

const m = (v) => {
  if (v == null || !isFinite(v)) return "n/a";
  const a = Math.abs(v);
  return `${v < 0 ? "-" : ""}$${a >= 1e6 ? `${(a / 1e6).toFixed(1)} million` : Math.round(a).toLocaleString("en-US")}`;
};

// Summary on top of the quarterly report (user, 11/24, like the risk
// report): change vs. last quarter, the reports issued for the quarter and,
// in the internal version only, the risk watch list (never shareable).
// prev: the previous quarter's report (or null); issued: this quarter's
// issued versions; watch: riskReport().watch (or null).
export function occupancyOf(r) {
  const leased = (r?.portfolio ?? []).filter((x) => x.occupancy != null && x.sf > 0);
  const sf = sum(leased.map((x) => x.sf));
  return sf > 0 ? (sum(leased.map((x) => (x.occupancy * x.sf) / 100)) / sf) * 100 : null;
}
const SUMMARY_METRICS = [
  ["LP NAV", "$", (r) => r.nav?.end],
  ["Net LP IRR", "%", (r) => (r.returns?.note ? null : r.returns?.netIrr)],
  ["TVPI", "x", (r) => r.returns?.tvpi],
  ["DPI", "x", (r) => r.returns?.dpi],
  ["LP capital called", "%", (r) => r.capital?.pctCalled],
  ["Occupancy", "%", (r) => occupancyOf(r)],
  ["Loan to value", "%", (r) => r.debt?.ltv],
  ["Assets", "n", (r) => r.fund?.assets],
];
export function quarterSummary(r, prev = null, { issued = [], watch = null } = {}) {
  const change = prev ? SUMMARY_METRICS.map(([label, unit, get]) => {
    const now = fin(get(r)), was = fin(get(prev));
    return { label, unit, now, prev: was, change: now != null && was != null ? now - was : null };
  }) : null;
  const moved = change ? change.filter((c) => c.change != null && Math.abs(c.change) > 1e-9) : [];
  const latest = issued.length ? issued.at(-1) : null;
  return {
    change,
    moved,
    prevLabel: prev?.quarterLabel ?? null,
    issued: { count: issued.length, latest: latest ? { v: latest.v, kind: latest.kind, at: latest.at, by: latest.by } : null },
    watch: r.kind === "internal" && watch ? watch.map((w) => ({ name: w.name, score: w.score, reasons: w.reasons })) : null,
  };
}
export function summaryValue(v, unit) {
  if (v == null) return "n/a";
  if (unit === "$") return m(v);
  if (unit === "%") return `${v.toFixed(1)}%`;
  if (unit === "x") return `${v.toFixed(2)}x`;
  return String(Math.round(v));
}
export function summaryChange(c) {
  if (c.change == null) return "n/a";
  const s = c.change > 0 ? "+" : c.change < 0 ? "-" : "";
  const a = Math.abs(c.change);
  if (c.unit === "$") return `${s}${m(a)}`;
  if (c.unit === "%") return `${s}${a.toFixed(1)} pts`;
  if (c.unit === "x") return `${s}${a.toFixed(2)}x`;
  return `${s}${Math.round(a)}`;
}

// Issued versions on the fund: terms.reports = { issued: [...], drafts: {...} }
export function issueReport(reports, report, { notes = "", by = "", at = new Date().toISOString(), summary = null } = {}) {
  const issued = [...(reports?.issued ?? [])];
  // An asset report (lib/assetReport.js) is versioned on its own.
  const aid = report.assetId ?? null;
  const same = issued.filter((x) => x.quarter === report.quarter && x.kind === report.kind && (x.assetId ?? null) === aid).length;
  issued.push(JSON.parse(JSON.stringify({ id: `rep-${report.quarter}-${report.kind}${aid ? `-${aid}` : ""}-${same + 1}`, v: same + 1, quarter: report.quarter, kind: report.kind, ...(aid ? { assetId: aid, assetName: report.asset?.name ?? "" } : {}), notes: report.kind === "internal" ? notes : "", by, at, report, ...(summary ? { summary: { ...summary, issued: { count: issued.filter((x) => x.quarter === report.quarter).length + 1, latest: { v: same + 1, kind: report.kind, at, by } } } } : {}) })));
  return { ...(reports ?? {}), issued };
}

function summaryRows(sm) {
  if (!sm) return [];
  const out = [["Summary"]];
  if (sm.watch) out.push(["Watch list", sm.watch.length, sm.watch.slice(0, 3).map((w) => `${w.name} (${w.score})`).join(", ")]);
  out.push(["Issued reports", sm.issued.count, sm.issued.latest ? `latest v${sm.issued.latest.v} (${sm.issued.latest.kind}) ${String(sm.issued.latest.at).slice(0, 10)}${sm.issued.latest.by ? ` by ${sm.issued.latest.by}` : ""}` : "draft (not issued)"]);
  if (sm.change) out.push([], [`Change vs. last quarter (${sm.prevLabel})`, "Now", "Last quarter", "Change"], ...sm.change.map((c) => [c.label, c.now, c.prev, c.change]));
  else out.push(["Change vs. last quarter", "", "no prior quarter"]);
  if (sm.watch?.length) out.push([], ["Watch list", "Score", "Reasons"], ...sm.watch.map((w) => [w.name, w.score, w.reasons.join("; ")]));
  out.push([]);
  return out;
}

// Benchmarks (phase Y feeding the report): returns vs. the indexes, vintage
// quartiles and the PME, with each benchmark's source.
export const QUARTILE_SHORT = { 1: "Top quartile", 2: "2nd quartile", 3: "3rd quartile", 4: "Bottom quartile" };
export function benchmarkRows(bm) {
  if (!bm) return [];
  const keys = bm.indexKeys;
  const out = [[], [`Benchmarks (as of ${bm.endQ})`], ["Time-weighted return (annualized; under a year cumulative)", "Fund", ...keys.map((k) => bm.indexLabels[k])]];
  for (const x of bm.returns) out.push([x.label, x.fund, ...keys.map((k) => x.index[k])]);
  if (bm.vintageRanks.length) {
    out.push([], [`Vintage ${bm.vintage} quartile`, "Net IRR", "TVPI", "DPI"]);
    for (const v of bm.vintageRanks) out.push([`${v.label}${v.strategy ? ` (${v.strategy})` : ""}`, ...["irr", "tvpi", "dpi"].map((m) => (bm.netNm ? "n/m" : QUARTILE_SHORT[v.metrics[m].quartile] ?? "-"))]);
  }
  if (bm.pme.length) {
    out.push([], ["Public market equivalent (since inception)", "KS-PME", "Fund IRR (%)", "Index-equivalent IRR (%)", "Spread (pts)"]);
    for (const x of bm.pme) out.push([x.label, x.ks, x.fundIrr, x.indexIrr, x.spread]);
  }
  out.push([], ["Benchmark sources", "Source note", "Loaded"], ...bm.sources.map((x) => [x.label, x.source, x.at]));
  return out;
}

// An IRR of the report as its exports print it: "n/m" where the report carries none and says why (net returns not
// yet meaningful, or under a year since the first investment), as NAV shows it.
export const irrCell = (r, key) => (r?.returns?.[key] == null && (r?.returns?.irrNote || (key === "netIrr" && r?.returns?.note)) ? "n/m" : r?.returns?.[key]);

export function reportXlsx(r, { notes = "", summary = null } = {}) {
  const rows = [
    [`${r.fund.name}: Performance Report, ${r.quarterLabel}`],
    [],
    ...summaryRows(summary),
    ["Returns since inception", "Value"],
    ["Net LP IRR (%)", irrCell(r, "netIrr")], ["TVPI (x)", r.returns.tvpi], ["DPI (x)", r.returns.dpi], ["RVPI (x)", r.returns.rvpi], ["Gross IRR (%)", irrCell(r, "grossIrr")],
    [],
    ["LP NAV movement", "Amount"],
    ["Start of quarter", r.nav.start], ["Contributions", r.nav.contributions], ["Distributions", -r.nav.distributions], ["Change in value", r.nav.valueChange], ["End of quarter", r.nav.end],
    [],
    ["Capital", "Amount"],
    ["Commitments", r.capital.commitments], ["LP capital called", r.capital.called], ["LP distributions", r.capital.distributed],
    [],
    ["Asset", "City", "SF", "Acquired", "Cost (price + capex)", "Value", "Basis", "Occupancy (%)", "NOI actual (annualized)", "NOI plan (year 1)", "Loan", "Lender", "Maturity"],
    ...r.portfolio.map((x) => [x.name, x.city, x.sf, x.acq, x.cost, x.value, x.basis, x.occupancy, x.noiActual, x.noiPlan, x.loan, x.lender, x.maturity]),
  ];
  if (r.plan) rows.push([], ["Plan vs. actual", "Plan", "Actual"], ...r.plan.toDate.map((x) => [x.label, x.plan, x.actual]));
  rows.push(...benchmarkRows(r.benchmarks));
  if (r.internal) {
    rows.push([], ["Underwritten vs. actual", "IRR underwritten", "IRR now", "Gap (pts)"], ...r.internal.uw.map((x) => [x.name, x.uwIrr, x.irr, x.gap]));
    rows.push([], ["Budget variances", "Line", "Budget", "Actual", "Variance", "Comment"], ...r.internal.budget.map((x) => [x.asset, x.line, x.current, x.actual, x.variance, x.comment]));
    if (notes) rows.push([], ["Notes"], [notes]);
  }
  rows.push(...partsXlsx(r.parts)); // 1.2.9
  return rows;
}
