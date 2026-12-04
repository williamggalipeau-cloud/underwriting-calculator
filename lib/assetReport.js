// Quarterly performance report for one asset (user, 11/24): a report for the
// portfolio (the fund, lib/quarterlyReport.js) or for any one asset in it,
// with the same freeze on issue. For the firm's own use, like every report
// (user, 12/1); the letter to investors was removed in 1.2.10.
//   The asset at quarter end (value, cost, basis, implied cap), the value
//   change over the quarter, returns to date at the mark (equity IRR and
//   multiple), occupancy and leasing, NOI actual vs. plan, the business plan's
//   KPIs and milestones, capital projects and debt; underwritten vs. actual
//   and the asset's budget variances; benchmarks are attached by the Reports tab.
import { loanInForce } from "@/lib/refinance";
import { addMonthsISO } from "@/lib/leases";
import { underwrite } from "@/lib/calculations";
import { acquisitionDate, addYears, quarterKey } from "@/lib/fundTimeline";
import { fundValuation, quarterLabel } from "@/lib/valuations";
import { kpiActuals, milestoneStatus, varianceReport, waltVsPlan } from "@/lib/businessPlan";
import { fundRows, rentRollOccupancy } from "@/lib/uwActual";
import { fundType } from "@/lib/fundTypes";
import { loanMaturityAt } from "@/lib/fundDebt";
import { propertyManagerLabel } from "@/lib/propertyManager";
import { factRows } from "@/lib/assetFacts";
import { unitsToday } from "@/lib/leaseHistory";
import { partsXlsx } from "@/lib/reportParts";

const fin = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const priorQuarterEnd = (qEnd) => { const d = new Date(`${qEnd}T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 0)).toISOString().slice(0, 10); };
const addMonths = (iso, k) => addMonthsISO(iso, k); // 1.1.33: clamped to the month end (January 31 plus a month was March 3)

// deals: the fund's deals (snapshots); assetId: the asset to report on.
export function buildAssetReport(deals, terms, marks, { assetId, qEnd, todayISO, curve, kind = "internal" } = {}) {
  const deal = deals.find((d) => d.id === assetId);
  if (!deal) return null;
  const val = fundValuation(deals, marks ?? {}, terms, { todayISO, curve });
  const a = val.assets.find((x) => x.id === assetId);
  if (!a) return null;
  const qe = a.byQuarter.has(qEnd) ? qEnd : [...a.byQuarter.keys()].filter((q) => q <= (qEnd ?? "9999")).at(-1) ?? qEnd;
  const row = a.byQuarter.get(qe);
  if (!row) return null;
  const prev = a.byQuarter.get(priorQuarterEnd(qe)) ?? null;
  const inp = deal.inputs;
  const r = underwrite(inp);
  const acq = acquisitionDate(deal, terms);
  const k = kpiActuals(inp, qe);
  const bp = inp.businessPlan;
  const rev = bp?.revisions?.at(-1) ?? null;
  const plan = rev?.plan ?? null;
  const target = (key) => fin(Number((plan?.kpis ?? []).find((x) => x.key === key)?.target));
  const units = unitsToday(inp, qe); // 1.1.25: each unit on its lease in effect at the quarter end
  const sfOf = (u) => u.squareFeet || 0;
  const horizon = addMonths(qe, 12);
  const expiring = units.filter((u) => u.leaseStatus === "occupied" && u.leaseEnd && u.leaseEnd > qe && u.leaseEnd <= horizon)
    .map((u) => ({ unit: u.name, tenant: u.tenantName || "", sf: sfOf(u), leaseEnd: u.leaseEnd })).sort((x, y) => (x.leaseEnd < y.leaseEnd ? -1 : 1));
  const vacant = units.filter((u) => u.leaseStatus !== "occupied");
  const prospects = (inp.leasing?.prospects ?? []).filter((p) => !["lost", "signed"].includes(String(p.stage ?? "").toLowerCase()));
  let noiYtd = null;
  try {
    const v = bp?.revisions?.length ? varianceReport(bp, { kind: "ytd", end: qe.slice(0, 7), sf: inp.squareFootage }) : null;
    const n = v?.rows.find((x) => x.key === "noi");
    if (n?.actual != null) noiYtd = { actual: n.actual, plan: n.plan, budget: n.current, months: v.months.length, vsPlanPct: n.plan ? ((n.actual - n.plan) / Math.abs(n.plan)) * 100 : null };
  } catch { /* no plan */ }
  const report = {
    kind,
    scope: "asset",
    assetId,
    quarter: quarterKey(qe),
    quarterLabel: quarterLabel(qe),
    qEnd: qe,
    fund: { name: terms.name, type: fundType(terms.type) },
    asset: {
      id: assetId, name: inp.propertyName || assetId, address: inp.address || "", city: [inp.city, inp.state].filter(Boolean).join(", "),
      sf: a.sf, units: units.length || inp.unitCount || null, acq, purchasePrice: inp.purchasePrice ?? null,
      propertyManager: propertyManagerLabel(inp), // 1.1.13: set in asset setup
      facts: factRows(inp, { todayISO: qe }), // 1.1.17: building and site characteristics
      cover: (inp.assetMedia?.photos ?? []).find((x) => x.cover)?.path ?? (inp.assetMedia?.photos ?? [])[0]?.path ?? null,
    },
    value: {
      end: row.value, start: prev?.value ?? null, change: prev ? row.value - prev.value : null, changePct: prev?.value ? ((row.value - prev.value) / prev.value) * 100 : null,
      cost: row.cost, unrealized: row.unrealized, // 1.1.33: the valuation row's own cost (price plus capex spent by the quarter end)
      basis: row.basis, impliedCap: fin(row.impliedCap), psf: fin(row.psf),
      lastAppraisal: row.lastAppraisal ? { quarterEnd: row.lastAppraisal.quarterEnd, value: row.lastAppraisal.value } : null,
    },
    returns: { irr: row.heldAtCost ? null : fin(row.irr), tvpi: fin(row.tvpi), dpi: fin(row.dpi), contributed: fin(row.contrib), distributed: fin(row.dist), equityNav: fin(row.nav), note: row.heldAtCost ? "held at cost in its first months; returns at the valuation start after the cost hold" : "" },
    operations: {
      occupancy: fin(rentRollOccupancy(inp, qe)), occupancyTarget: target("occupancy"),
      rentPSF: fin(k.rentPSF), rentTarget: target("rentPSF"), walt: fin(k.walt), waltTarget: fin(waltVsPlan(inp, qe)?.expected), waltAtClosing: target("walt"), // 1.3.3.5.2 (E38): the plan's WALT at closing less the time since closing, on the report's date
      noiAnnualized: fin(k.noi), noiMonths: k.noiMonths, noiPlan: fin(r.annualCashFlows[0]?.noi), noiYtd,
      vacantSF: vacant.reduce((s, u) => s + sfOf(u), 0), vacantUnits: vacant.length,
      expiring, expiringSF: expiring.reduce((s, x) => s + x.sf, 0), prospects: prospects.length,
    },
    plan: plan ? {
      revision: rev.n, recommendation: plan.recommendation || "", thesis: plan.thesis || "",
      milestones: (plan.milestones ?? []).map((m) => ({ label: m.label, due: m.due, owner: m.owner || "", status: milestoneStatus(m, qe) })),
      capital: (plan.capital ?? []).map((c) => ({ project: c.project, budget: fin(Number(c.budget)), spent: fin(Number(c.spent)), end: c.end || "" })),
    } : null,
    debt: { loan: isFinite(row.debt) ? row.debt : r.debt?.loanAmount ?? 0, ...(({ loan: l }) => ({ lender: l.lender, spreadPct: fin(l.spreadPct), floating: l.floatingRate, rate: fin(l.interestRatePct) }))(loanInForce(inp, qe)), /* 1.2.21: the loan in force at the quarter end */ maturity: loanMaturityAt(inp, acq, qe).currentMaturity, ltv: row.value > 0 ? ((isFinite(row.debt) ? row.debt : r.debt?.loanAmount ?? 0) / row.value) * 100 : null },
  };
  if (kind === "internal") {
    const uw = fundRows([{ id: deal.id, inputs: inp }], qe)[0] ?? null;
    let budget = [];
    try {
      if (bp?.revisions?.length && Object.keys(bp.actuals ?? {}).length) {
        const rep = varianceReport(bp, { kind: "ytd", end: qe.slice(0, 7), sf: inp.squareFootage });
        budget = rep.rows.filter((x) => x.flag).map((x) => ({ line: x.label, current: x.current, actual: x.actual, variance: x.variance, variancePct: x.variancePct, flag: x.flag, comment: x.comment ?? "" }));
      }
    } catch { /* no plan */ }
    report.internal = { uw, budget };
  }
  return report;
}

export function assetReportXlsx(r, { notes = "" } = {}) {
  const o = r.operations, v = r.value;
  const rows = [
    [`${r.asset.name} (${r.fund.name}): Performance Report, ${r.quarterLabel}`],
    ...(r.asset.propertyManager ? [["Property manager", r.asset.propertyManager]] : []), [],
    ...((r.asset.facts ?? []).length ? [["Building and site", "Characteristic", "Value"], ...r.asset.facts.map(([sec, label, text]) => [sec, label, text]), []] : []),
    ["Value", "Amount"], ["Value at quarter end", v.end], ["Value at start of quarter", v.start], ["Change", v.change], ["Cost (price + capex)", v.cost], ["Unrealized gain", v.unrealized], ["Basis", v.basis], ["Implied cap rate (%)", v.impliedCap], [],
    ["Returns to date (at the valuation)", "Value"], ["Equity IRR (%)", r.returns.irr], ["Equity multiple (x)", r.returns.tvpi], ["Distributions / equity (x)", r.returns.dpi], [],
    ["Operations", "Actual", "Plan target"], ["Occupancy (%)", o.occupancy, o.occupancyTarget], ["Average rent ($/SF)", o.rentPSF, o.rentTarget], ["WALT (years; plan = target at closing less time since)", o.walt, o.waltTarget], ["NOI year to date", o.noiYtd?.actual ?? null, o.noiYtd?.plan ?? null], ["NOI (annualized actual / year-1 plan)", o.noiAnnualized, o.noiPlan], [],
    ["Leases expiring in 12 months", "Tenant", "SF", "Expires"], ...o.expiring.map((x) => [x.unit, x.tenant, x.sf, x.leaseEnd]), [],
    ["Debt", "Value"], ["Loan", r.debt.loan], ["Lender", r.debt.lender], ["Maturity", r.debt.maturity], ["LTV (%)", r.debt.ltv],
  ];
  if (r.plan) rows.push([], ["Milestone", "Due", "Owner", "Status"], ...r.plan.milestones.map((m) => [m.label, m.due, m.owner, m.status]), [], ["Capital project", "Budget", "Spent", "End"], ...r.plan.capital.map((c) => [c.project, c.budget, c.spent, c.end]));
  if (r.internal) {
    if (r.internal.uw) rows.push([], ["Underwritten vs. actual", "IRR underwritten", "IRR now", "Gap (pts)"], [r.asset.name, r.internal.uw.uwIrr, r.internal.uw.irr, r.internal.uw.gap]);
    rows.push([], ["Budget variances", "Budget", "Actual", "Variance", "Comment"], ...r.internal.budget.map((x) => [x.line, x.current, x.actual, x.variance, x.comment]));
    if (notes) rows.push([], ["Notes"], [notes]);
  }
  rows.push(...partsXlsx(r.parts)); // 1.2.9
  return rows;
}
