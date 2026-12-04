// ─── Phase K: fund plan vs. actual ───────────────────────────────────────────
// The fund's own plan, frozen from the fund model (usually at launch or final
// close), tracked against what the fund actually does.
//
//   fundProjection(deals, terms)   the fund model as it stands: LP capital
//                                  called and distributed by quarter, equity
//                                  deployed and assets bought by quarter, fund
//                                  NOI by calendar year, gross and net returns,
//                                  GP promote, and a summary per asset.
//                                  Always the pure model (capital activity
//                                  ignored), so a plan and a re-forecast are
//                                  comparable.
//   freezePlan(projection, meta)   a plan version: plain numbers, so later
//                                  edits to deals never change it. Versions are
//                                  kept in the fund's terms (terms.fundPlan);
//                                  v1 is the original plan, later ones are
//                                  re-forecasts.
//   planCompare(plan, current, actual, asOf)
//                                  since-inception plan vs. actual to date, and
//                                  projected returns: plan vs. current forecast
//                                  vs. the fund's targets.
//   planQuarters(plan, current, actualQuarters)
//                                  by quarter: called, distributed, deployed.
//   planAttribution(plan, current) the change in projected net profit split by
//                                  asset and by cause.
//
// LP figures throughout (the GP's commitment is shown separately as promote).

import { underwrite } from "@/lib/calculations";
import { acquisitionDate, addYears, assetQuarterlyEvents, computeDatedWaterfall, exitDate, fundDates, parseDate, quarterKey, xirr } from "@/lib/fundTimeline";
import { expenseDrawsOn, fundLpEvents } from "@/lib/fundFlows";
import { actualCapital, dryPowderOf } from "@/lib/capitalActivity";
import { addByCalendarYear, addByStartYear } from "@/lib/holdYears";

const sum = (xs) => xs.reduce((s, x) => s + x, 0);
const fin = (v) => (typeof v === "number" && isFinite(v) ? v : null);

import { incentiveWaterfall } from "@/lib/fundTypes";
export function waterfallConfig(terms) {
  const inc = incentiveWaterfall(terms);
  return {
    lpEquityPct: 100 - (terms.gpCommitPct ?? 5),
    preferredReturnPct: inc ? inc.preferredReturnPct : terms.prefPct,
    catchUpGpPct: inc ? inc.catchUpGpPct : terms.catchUpGpPct,
    tiers: inc ? inc.tiers : terms.tiers,
    tierMethod: terms.tierMethod === "cliff" ? "cliff" : "marginal", // 1.1.12: marginal unless the LPA says otherwise
    mgmtFeePct: 0, // fund expenses are in the events (lib/fundExpenses)
    incomeTreatment: terms.incomeTreatment ?? "prefThenROC",
    feeStartISO: terms.finalClose,
  };
}

export function distPolicy(terms) {
  return (terms.distributionPolicy ?? "reserve") === "payout"
    ? { mode: "payout", payoutPct: terms.incomePayoutPct ?? 100 }
    : { mode: "reserve", reserveYears: terms.reserveYears ?? 1 };
}

// GP promote = GP distributions less the GP's pro-rata share of all
// distributions (its upside above its share; the plan's definition, 11/23).
export function gpPromote(wf) {
  if (typeof wf?.gpCarry === "number") return wf.gpCarry; // 1.1.31: the waterfall's own carry, the figure GP Economics shows (one definition everywhere)
  const total = wf.lpTotalDistributions + wf.gpTotalDistributions;
  const eq = wf.lpEquity + wf.gpEquity;
  return eq > 0 ? wf.gpTotalDistributions - (wf.gpEquity / eq) * total : 0;
}

// 1.1.33 (user's decision, 11/28): ONE gross multiple, the model's own: what
// the assets pay back (cash flow, a negative year netted, plus sale proceeds)
// over the equity invested at purchase. (Before, a quarter with negative cash
// flow was counted as extra capital, which lowered the multiple.)
// gross: the dated asset flows of a scenario (Sell / Hold); without it, the
// assets' own model flows.
export function grossMultipleOf(deals, gross = null) {
  const ds = (deals ?? []).filter((d) => Array.isArray(d.irrFlows) && d.irrFlows.length >= 2);
  const equity = sum(ds.map((d) => -d.irrFlows[0]));
  const back = gross ? sum(gross.map((g) => g.amount)) + equity : sum(ds.map((d) => sum(d.irrFlows.slice(1))));
  return equity > 0 ? back / equity : null;
}

// Capital called, the sub line balance and dry powder today: the figures of Portfolio Return -> Capital
// (components/FundAnalysis.jsx), in ONE place: Portfolio Return, Portfolio Summary, Home, the Pipeline report and
// Portfolio Impact all read this (1.3.3.5.2, E34: the last two worked dry powder their own way).
// Dry powder is lib/capitalActivity dryPowderOf: commitments less called, less the sub line balance, less purchases
// already made that no capital activity is entered for (the user, 12/4).
// With capital activity entered: the entries (and the automatic fund expense draws) to today. Without: the model's
// calls to date (purchases, later asset calls and fund expense calls; a purchase on the sub line is called when the
// line is repaid) and the model's line: the purchase draws AND the fund expenses the model drew on the same line
// (1.3.3.5.2, E35: they were left out, so entering the draws the model already assumes moved dry powder).
export function fundCapital(deals, terms, { todayISO, curve } = {}) {
  const fd = fundDates(terms);
  const ds = (deals ?? []).filter((d) => Array.isArray(d.irrFlows) && d.irrFlows.length >= 2);
  const waterfallEvents = ds.flatMap((d) => assetQuarterlyEvents(d, terms, distPolicy(terms)).events);
  const ctx = { todayISO, curve, investmentPeriodEnd: fd.investmentPeriodEnd };
  const modelFlows = fundLpEvents(waterfallEvents, { ...terms, capitalActivity: [] }, ctx);
  const flows = fundLpEvents(waterfallEvents, terms, ctx);
  const modelWf = computeDatedWaterfall(modelFlows.events, waterfallConfig(terms));
  return fundCapitalFrom({ waterfallEvents, modelFlows, flows, modelWf }, terms, { todayISO });
}

// The same figures from flows already worked (Portfolio Return has them on the page): no second set of rules.
// parts: { waterfallEvents, modelFlows (the fund with no capital activity), flows (the fund as it is), modelWf }.
export function fundCapitalFrom({ waterfallEvents, modelFlows, flows, modelWf }, terms, { todayISO } = {}) {
  const fd = fundDates(terms);
  const calls = modelWf.ledger.filter((r) => r.kind === "call" || r.kind === "fee").map((r) => ({ date: r.date, amount: -(r.lp + r.gp) })).filter((c) => c.amount > 0);
  const calledBy = (iso) => sum(calls.filter((c) => c.date <= iso).map((c) => c.amount));
  const commitments = Number(terms.targetEquity) || 0;
  const lineAt = (iso) => (modelFlows.lineStats ? modelFlows.lineStats.balanceAt(iso) : 0) + expenseDrawsOn(modelFlows.expenses, iso);
  const projectedCalls = sum(calls.map((c) => c.amount));
  const ipOpen = todayISO <= fd.investmentPeriodEnd;
  const model = {
    commitments,
    calledToDate: calledBy(todayISO),
    lineToday: lineAt(todayISO),
    dryPowderToday: dryPowderOf({ commitments, called: calledBy(todayISO), line: lineAt(todayISO), untagged: 0 }),
    projectedCalls,
    uncommitted: commitments - projectedCalls,
    dryPowderAtIPEnd: dryPowderOf({ commitments, called: calledBy(fd.investmentPeriodEnd), line: lineAt(fd.investmentPeriodEnd), untagged: 0 }),
    pctCalledToDate: commitments > 0 ? (calledBy(todayISO) / commitments) * 100 : NaN,
    untaggedAmount: 0,
    ipOpen,
    actual: false,
  };
  const modelNeeds = [
    ...waterfallEvents.filter((e) => e.kind === "call" && e.amount < 0).map((e) => ({ date: e.date, amount: -e.amount, dealId: e.dealId, purchase: e.purchase })),
    ...modelFlows.events.filter((e) => e.fundExpense && e.amount < 0).map((e) => ({ date: e.date, amount: -e.amount })),
  ];
  const manual = (terms.capitalActivity ?? []).filter((a) => !a.auto);
  // 1.3.3.5.1: only a call, draw or repayment that was entered switches to the ledger; a recorded distribution or
  // expense alone does not (1.1.31), and must not bring the automatic expense draws in to do it.
  const entered = manual.some((a) => a.type !== "distribution" && a.type !== "expense" && a.date && Number(a.amount) > 0); // a blank row just added is not an entry
  const actual = actualCapital(entered ? [...manual, ...(flows.autoActivity ?? [])] : manual, { todayISO, ipEndISO: fd.investmentPeriodEnd, commitments, modelCalls: modelNeeds });
  return actual.hasActuals ? { ...actual, commitments, ipOpen, actual: true, model } : { ...model, model };
}

// The fund model as it stands. deals: fund deals (snapshots with irrFlows).
export function fundProjection(deals, terms, { todayISO, curve } = {}) {
  const fd = fundDates(terms);
  const policy = distPolicy(terms);
  const events = [];
  const gross = [];
  const assets = [];
  const noiByYear = {};
  for (const d of deals) {
    if (!Array.isArray(d.irrFlows) || d.irrFlows.length < 2) continue;
    const q = assetQuarterlyEvents(d, terms, policy);
    events.push(...q.events);
    gross.push(...q.gross);
    const acq = acquisitionDate(d, terms);
    const n = d.irrFlows.length - 1;
    const equity = -d.irrFlows[0];
    const back = sum(d.irrFlows.slice(1));
    assets.push({
      id: d.id,
      name: d.inputs?.propertyName || d.id,
      acq,
      exit: exitDate(d, terms),
      holdYears: n,
      price: Number(d.inputs?.purchasePrice) || 0,
      equity,
      profit: back - equity,
      irr: fin(xirr(q.gross)) != null ? xirr(q.gross) * 100 : null,
      multiple: equity > 0 ? back / equity : null,
    });
    // Fund NOI by calendar year. 1.3.3.5.2 (open list E49): each hold year's NOI is shared between the calendar
    // years it crosses, by days (lib/holdYears.js); it used to go whole in the year the hold year starts. The
    // asset keeps its NOI by hold year, so a frozen plan can always be read by calendar year.
    try {
      const r = underwrite({ ...d.inputs, holdPeriodYears: n });
      const noi = r.annualCashFlows.slice(0, n).map((cf) => cf.noi ?? 0);
      assets[assets.length - 1].noi = noi;
      addByCalendarYear(noiByYear, acq, noi, exitDate(d, terms));
    } catch {
      /* a deal the engine can't run adds no NOI */
    }
  }
  const model = { ...terms, capitalActivity: [] };
  const flows = fundLpEvents(events, model, { todayISO, curve, investmentPeriodEnd: fd.investmentPeriodEnd });
  const wf = computeDatedWaterfall(flows.events, { ...waterfallConfig(terms), feeAfterISO: flows.feeAfterISO });

  const quarters = {};
  const row = (k) => (quarters[k] ??= { quarter: k, called: 0, distributed: 0, incomeDistributed: 0, deployed: 0, acquired: 0 });
  // Operating (income) distributions, for cash yield: sale proceeds excluded.
  for (const l of wf.ledger ?? []) if (l.kind === "income" && l.lp > 0) row(quarterKey(l.date)).incomeDistributed += l.lp;
  for (const f of wf.lpFlows) {
    if (!f.amount) continue;
    const r = row(quarterKey(f.date));
    if (f.amount < 0) r.called += -f.amount;
    else r.distributed += f.amount;
  }
  for (const a of assets) {
    const r = row(quarterKey(a.acq));
    r.deployed += a.equity;
    r.acquired += 1;
  }
  const qList = Object.values(quarters).sort((a, b) => (a.quarter < b.quarter ? -1 : 1));

  // Cash yield by year: LP operating distributions in the year (sale proceeds
  // excluded) ÷ LP capital called by the year's end.
  const years = {};
  let cum = 0;
  for (const q of qList) {
    const y = q.quarter.slice(0, 4);
    cum += q.called;
    years[y] ??= { year: y, distributed: 0, incomeDistributed: 0, calledToDate: 0, noi: 0 };
    years[y].distributed += q.distributed;
    years[y].incomeDistributed += q.incomeDistributed;
    years[y].calledToDate = cum;
  }
  for (const [y, noi] of Object.entries(noiByYear)) (years[y] ??= { year: y, distributed: 0, incomeDistributed: 0, calledToDate: cum, noi: 0 }).noi = noi;
  const yearList = Object.values(years)
    .sort((a, b) => (a.year < b.year ? -1 : 1))
    .map((y) => ({ ...y, cashYield: y.calledToDate > 0 ? (y.incomeDistributed / y.calledToDate) * 100 : null }));

  const grossIn = -sum(gross.filter((g) => g.amount < 0).map((g) => g.amount));
  const grossOut = sum(gross.filter((g) => g.amount > 0).map((g) => g.amount));
  const netIn = wf.lpEquity + wf.gpEquity;
  const netOut = wf.lpTotalDistributions + wf.gpTotalDistributions;
  return {
    quarters: qList,
    years: yearList,
    noiBasis: "calendar", // 1.3.3.5.2: years[].noi is by calendar year (a plan frozen earlier has no mark: see planNoiYears)
    assets,
    returns: {
      grossIrr: fin(xirr(gross) * 100),
      grossMultiple: grossMultipleOf(deals, gross),
      grossProfit: grossOut - grossIn,
      netLpIrr: fin(wf.lpIRR),
      netLpTvpi: wf.lpEquity > 0 ? wf.lpTotalDistributions / wf.lpEquity : null,
      lpCalled: wf.lpEquity,
      lpDistributions: wf.lpTotalDistributions,
      gpDistributions: wf.gpTotalDistributions,
      gpPromote: gpPromote(wf),
      netProfit: netOut - netIn,
      // 1.1.29: the average year's cash yield (the years with capital called), for the cash yield target.
      avgCashYield: (() => { const ys = yearList.filter((y) => y.cashYield != null && y.calledToDate > 0); return ys.length ? sum(ys.map((y) => y.cashYield)) / ys.length : null; })(),
    },
    dates: { finalClose: terms.finalClose, investmentPeriodEnd: fd.investmentPeriodEnd, fundEnd: fd.fundEnd, extendedEnd: fd.extendedEnd },
    commitments: terms.targetEquity ?? 0,
  };
}

// A plan's years with its NOI by calendar year (1.3.3.5.2, open list E49). A plan frozen since holds them so. A
// plan frozen before holds each hold year's NOI in the calendar year it starts: when its assets are the ones the
// model has now with the same NOI (its own figures are reproduced from them to the dollar), the same NOI is
// re-dated by calendar year; when they are not, its figures are returned as they are with startYearBasis: true,
// so the page can say how they are dated. Nothing stored changes.
export function planNoiYears(plan, current) {
  const years = plan?.years ?? [];
  if (!plan || plan.noiBasis === "calendar") return { years, startYearBasis: false };
  const cur = new Map((current?.assets ?? []).map((a) => [a.id, a]));
  const mine = plan.assets ?? [];
  const same = mine.length > 0 && mine.length === cur.size && mine.every((a) => { const c = cur.get(a.id); return c && c.acq === a.acq && c.holdYears === a.holdYears && Array.isArray(c.noi); });
  if (same) {
    const old = {}, cal = {};
    for (const a of mine) { addByStartYear(old, a.acq, cur.get(a.id).noi); addByCalendarYear(cal, a.acq, cur.get(a.id).noi, cur.get(a.id).exit); }
    const reproduced = years.every((y) => Math.abs((y.noi ?? 0) - (old[y.year] ?? 0)) <= 1) && Object.keys(old).every((y) => years.some((r) => String(r.year) === y) || Math.abs(old[y]) <= 1);
    if (reproduced) {
      const all = [...new Set([...years.map((y) => String(y.year)), ...Object.keys(cal)])].sort();
      return { years: all.map((y) => ({ ...(years.find((r) => String(r.year) === y) ?? { year: y, distributed: 0, incomeDistributed: 0, calledToDate: null, cashYield: null }), noi: cal[y] ?? 0 })), startYearBasis: false };
    }
  }
  return { years, startYearBasis: true };
}

// A plan version. meta: { label, by, at, note }
export function freezePlan(projection, { label = "", by = "", at = new Date().toISOString(), note = "" } = {}) {
  return JSON.parse(JSON.stringify({ label, by, at, note, ...projection }));
}

// Versions on the fund's terms: { versions: [plan, ...] }; the first is the
// original plan, later ones re-forecasts.
export function addPlanVersion(fundPlan, plan) {
  const versions = [...(fundPlan?.versions ?? [])];
  const v = versions.length + 1;
  versions.push({ ...plan, v, label: plan.label || (v === 1 ? "Original plan" : `Re-forecast ${v - 1}`) });
  return { versions };
}

// Plan cumulative figures up to a date.
export function planToDate(plan, asOf) {
  const k = quarterKey(asOf);
  const qs = (plan?.quarters ?? []).filter((q) => q.quarter <= k);
  const called = sum(qs.map((q) => q.called));
  const distributed = sum(qs.map((q) => q.distributed));
  return {
    called,
    distributed,
    deployed: sum(qs.map((q) => q.deployed)),
    acquired: sum(qs.map((q) => q.acquired)),
    dpi: called > 0 ? distributed / called : null,
  };
}

// actual: { called, distributed, nav, deployed, acquired, asOf } (LP figures
// from the Valuation tab's latest completed quarter; deployment from the
// assets bought by then). targets: { netIrr, tvpi, grossIrr } from the terms.
export function planCompare(plan, current, actual, asOf, targets = {}) {
  const p = planToDate(plan, asOf);
  const a = actual ?? {};
  const dpiA = a.called > 0 ? a.distributed / a.called : null;
  const tvpiA = a.called > 0 ? (a.distributed + (a.nav ?? 0)) / a.called : null;
  const toDate = [
    { key: "called", label: "LP capital called", unit: "$", plan: p.called, actual: a.called },
    { key: "deployed", label: "Equity deployed in assets", unit: "$", plan: p.deployed, actual: a.deployed },
    { key: "acquired", label: "Assets acquired", unit: "#", plan: p.acquired, actual: a.acquired },
    { key: "distributed", label: "LP distributions", unit: "$", plan: p.distributed, actual: a.distributed },
    { key: "dpi", label: "DPI", unit: "x", plan: p.dpi, actual: dpiA },
    { key: "nav", label: "LP NAV", unit: "$", plan: null, actual: a.nav },
    { key: "tvpi", label: "TVPI (interim)", unit: "x", plan: null, actual: tvpiA },
  ].map((r) => ({ ...r, variance: r.plan != null && r.actual != null ? r.actual - r.plan : null }));
  const pr = plan?.returns ?? {};
  const cr = current?.returns ?? {};
  const projected = [
    { key: "netLpIrr", label: "Net LP IRR", unit: "%", target: targets.netIrr ?? null },
    { key: "netLpTvpi", label: "Net LP multiple (TVPI at the end)", unit: "x", target: targets.tvpi ?? null },
    { key: "avgCashYield", label: "Cash yield (average year)", unit: "%", target: targets.cashYield ?? null },
    { key: "grossIrr", label: "Gross IRR", unit: "%", target: targets.grossIrr ?? null },
    { key: "grossMultiple", label: "Gross multiple", unit: "x", target: null },
    { key: "lpDistributions", label: "LP distributions (life of fund)", unit: "$", target: null },
    { key: "gpPromote", label: "GP promote", unit: "$", target: null },
    { key: "netProfit", label: "Net profit to LPs and GP", unit: "$", target: null },
  ].map((r) => ({ ...r, plan: fin(pr[r.key]), current: fin(cr[r.key]), variance: fin(pr[r.key]) != null && fin(cr[r.key]) != null ? cr[r.key] - pr[r.key] : null }));
  return { toDate, projected };
}

// By quarter. actualQuarters: [{ quarter: "2026-Q1", called, distributed }]
// (cumulative LP figures from the Valuation tab, turned into per-quarter).
export function planQuarters(plan, current, actualQuarters = []) {
  const keys = new Set([...(plan?.quarters ?? []).map((q) => q.quarter), ...(current?.quarters ?? []).map((q) => q.quarter)]);
  const by = (list) => new Map((list ?? []).map((q) => [q.quarter, q]));
  const P = by(plan?.quarters), C = by(current?.quarters), A = by(actualQuarters);
  let cp = 0, ca = 0, dp = 0, da = 0;
  return [...keys].sort().map((k) => {
    const p = P.get(k), c = C.get(k), a = A.get(k);
    cp += p?.called ?? 0;
    dp += p?.distributed ?? 0;
    if (a) { ca += a.called; da += a.distributed; }
    return {
      quarter: k,
      planCalled: p?.called ?? 0,
      actualCalled: a ? a.called : null,
      forecastCalled: c?.called ?? 0,
      planDistributed: p?.distributed ?? 0,
      actualDistributed: a ? a.distributed : null,
      forecastDistributed: c?.distributed ?? 0,
      planDeployed: p?.deployed ?? 0,
      forecastDeployed: c?.deployed ?? 0,
      cumPlanCalled: cp,
      cumActualCalled: a ? ca : null,
      cumPlanDistributed: dp,
      cumActualDistributed: a ? da : null,
    };
  });
}

// Cumulative LP figures by quarter end → per quarter.
export function actualQuartersFromValuation(valQuarters = []) {
  let pc = 0, pd = 0;
  return valQuarters
    .filter((q) => q.net && !q.net.nm)
    .map((q) => {
      const r = { quarter: quarterKey(q.quarterEnd), called: q.net.contrib - pc, distributed: q.net.dist - pd, nav: q.net.lpNav };
      pc = q.net.contrib;
      pd = q.net.dist;
      return r;
    });
}

// Gap in projected net profit (current forecast − plan), by asset and by cause.
// Causes: deployment (assets added or dropped), pricing (purchase price paid
// vs. plan on plan assets), operations and exits (the rest of each plan
// asset's change), and fees, fund expenses and the sub line (the change in
// net profit not explained by the assets' gross profit).
export function planAttribution(plan, current) {
  const P = new Map((plan?.assets ?? []).map((a) => [a.id, a]));
  const C = new Map((current?.assets ?? []).map((a) => [a.id, a]));
  const ids = [...new Set([...P.keys(), ...C.keys()])];
  const byAsset = ids.map((id) => {
    const p = P.get(id), c = C.get(id);
    const status = p && c ? "in plan" : c ? "added" : "dropped";
    return {
      id,
      name: (c ?? p).name,
      status,
      planProfit: p?.profit ?? 0,
      currentProfit: c?.profit ?? 0,
      delta: (c?.profit ?? 0) - (p?.profit ?? 0),
      planIrr: p?.irr ?? null,
      currentIrr: c?.irr ?? null,
      priceDelta: p && c ? c.price - p.price : 0,
      acqShiftDays: p && c ? Math.round((parseDate(c.acq) - parseDate(p.acq)) / 86_400_000) : 0,
    };
  }).sort((a, b) => a.delta - b.delta);
  const deployment = sum(byAsset.filter((r) => r.status !== "in plan").map((r) => r.delta));
  const kept = byAsset.filter((r) => r.status === "in plan");
  // A higher price costs about the extra price (the extra equity and loan
  // both come back only through the asset's own cash flows).
  const pricing = sum(kept.map((r) => -r.priceDelta)) ;
  const operations = sum(kept.map((r) => r.delta)) - pricing;
  const grossDelta = sum(byAsset.map((r) => r.delta));
  const netDelta = (current?.returns?.netProfit ?? 0) - (plan?.returns?.netProfit ?? 0);
  const fund = netDelta - grossDelta;
  return {
    byAsset,
    causes: [
      { key: "deployment", label: "Deployment (assets added or dropped)", delta: deployment },
      { key: "pricing", label: "Pricing (purchase prices vs. plan)", delta: pricing },
      { key: "operations", label: "Operations, financing and exits (plan assets)", delta: operations },
      { key: "fund", label: "Fees, fund expenses and sub line", delta: fund },
    ],
    total: netDelta,
  };
}

// Excel rows (lib/xlsx writeXlsx).
export function fundPlanXlsx(fundName, plan, cmp, quarters, attr) {
  const rows = [
    [`${fundName}: fund plan vs. actual`],
    [`Plan: ${plan.label} (v${plan.v}), frozen ${String(plan.at).slice(0, 10)}${plan.by ? ` by ${plan.by}` : ""}`],
    [],
    ["Since inception", "Plan", "Actual", "Variance"],
    ...cmp.toDate.map((r) => [r.label, r.plan, r.actual, r.variance]),
    [],
    ["Projected returns", "Plan", "Current forecast", "Variance", "Target"],
    ...cmp.projected.map((r) => [r.label, r.plan, r.current, r.variance, r.target]),
    [],
    ["Quarter", "Plan called", "Actual called", "Forecast called", "Plan distributed", "Actual distributed", "Forecast distributed", "Plan deployed", "Forecast deployed"],
    ...quarters.map((q) => [q.quarter, q.planCalled, q.actualCalled, q.forecastCalled, q.planDistributed, q.actualDistributed, q.forecastDistributed, q.planDeployed, q.forecastDeployed]),
    [],
    ["Change in projected net profit by asset", "Status", "Plan profit", "Current profit", "Change"],
    ...attr.byAsset.map((r) => [r.name, r.status, r.planProfit, r.currentProfit, r.delta]),
    [],
    ["By cause", "Change"],
    ...attr.causes.map((c) => [c.label, c.delta]),
    ["Total", attr.total],
  ];
  return rows;
}

// The sub line's highest balance over its life, with the fund expense draws on it (the same facility), never below
// today's. Looked at on every quarter end AND on the day of every expense draw: a fee drawn on the first day of a
// quarter, before a purchase draw is repaid later in it, is a peak no quarter end shows (1.3.3.5.1: $356,250 on
// the sample fund, 1/1/2027). The expense balance on a draw's day is the draws less repayments to that day, draws
// first; a repayment also pays interest, so after one the sum can only be low, and the quarter ends cover it.
export function linePeakOf(line, capital, flows) {
  if (!line) return 0;
  const quarterEndOf = (iso) => new Date(Date.UTC(Number(iso.slice(0, 4)), Math.floor((Number(iso.slice(5, 7)) - 1) / 3) * 3 + 3, 0)).toISOString().slice(0, 10);
  const atQuarterEnds = (flows.expenses?.periods ?? []).map((q) => flows.lineAt(quarterEndOf(q.quarter)) + (q.bridgeEnd ?? 0));
  const moves = (flows.expenses?.allLedger ?? []).filter((a) => a.type === "draw" || a.type === "repay").map((a) => ({ date: a.date, d: (a.type === "draw" ? 1 : -1) * (Number(a.amount) || 0) })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.d - a.d));
  // The balance is looked at on every day something moves: an expense draw or repayment, a purchase or any other
  // line event, and each quarter end (the second review of 1.3.3.5.1: a purchase inside a quarter was missed).
  const days = [...new Set([...moves.map((m) => m.date), ...(flows.events ?? []).map((e) => e.date), ...(line.drawDates ?? [])].filter(Boolean))].sort();
  let run = 0, k = 0; const onDays = [];
  for (const day of days) { while (k < moves.length && moves[k].date <= day) run = Math.max(0, run + moves[k++].d); onDays.push(flows.lineAt(day) + run); }
  return Math.max(line.peak, capital?.lineToday ?? 0, ...atQuarterEnds, ...onDays);
}
