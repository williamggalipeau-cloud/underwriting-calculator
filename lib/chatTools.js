// 1.2.10: Chat's tools, answered in the browser.
//
// Claude may ask for four things (the list lives with the Chat function,
// supabase/functions/chat/core.ts, where a browser cannot change it). Each is
// answered here, by the app's own functions, from the data the person signed
// in already has on their screen. So:
//   - Chat sees what the person asking can see, and nothing more: the
//     database's own rules decided what this browser was given.
//   - every figure Chat quotes is the figure its screen shows. Nothing is
//     worked out a second time for Chat.
//   - each answer names its screen, so Chat can say where a figure is from.
// Nothing here changes any data.
import { PHONE_SENTENCE, phoneAllowsTool, phoneChatNote } from "@/lib/phoneRule";
import { fundValuation, lastCompletedQuarterEnd } from "@/lib/valuations";
import { workedTable } from "@/lib/valuationMethods";
import { buildQuarterlyReport } from "@/lib/quarterlyReport";
import { activityPart, debtPart, operationsPart } from "@/lib/reportParts";
import { occupancyAt, unitsToday } from "@/lib/leaseHistory";
import { addMonthsISO } from "@/lib/leases";
import { availableUnits } from "@/lib/home";
import { ACTIVE_PROSPECT_STAGES, allProspects, stageLabel as prospectStage } from "@/lib/leasing";
import { delinquencyTab } from "@/lib/rentDelinquency";
import { PAST_DUE } from "@/lib/delinquency";
import { recourseOf } from "@/lib/loanRecourse";
import { riskReport } from "@/lib/riskReport";
import { fundRows } from "@/lib/uwActual";
import { ACTIVE_STAGES as PIPELINE_ACTIVE, stageLabel as pipelineStage } from "@/lib/pipeline";
import { ACTIVE_SALE_STAGES, allSales, stageLabel as saleStage, trackRecord } from "@/lib/dispositions";
import { memoFiles } from "@/lib/icMemoFiles";
import { decisionLabel } from "@/lib/icMemo";
import { addDays, calendarDeals, calendarEvents } from "@/lib/closingCalendar";
import { notSold } from "@/lib/assetStatus";
import { DEFAULT_FUND_TERMS } from "@/lib/fundTerms";
import { TABS } from "@/lib/tabs";

export const TOOL_NAMES = ["get_figures", "list_documents", "read_document", "propose_draft"];
// topic → the tab its figures are on
export const TOPIC_TAB = {
  portfolio_summary: "reports", assets: "reports", leases_expiring: "leases", rent_roll: "units", available_units: "leasing", leasing_prospects: "leasing",
  rent_past_due: "delinquency", capital_projects: "plan", loans: "funddebt", watch_list: "reports", underwriting_vs_actual: "assets",
  pipeline: "pipeline", sales: "forsale", ic_memos: "acqmemos", calendar: "calendar", performance_report: "reports",
};
export const tabLabel = (id) => TABS.find((t) => t.id === id)?.label ?? id;
// "[[Rent Roll]]" in an answer → the tab to open. Two tabs share some names (IC Memos, Closing Calendar); the first is opened.
// 1.3.2: a page that was renamed still opens from its old name (an answer saved before the change says "[[Leases]]").
const OLD_TAB_LABELS = { leases: "leases" };
export const tabOfLabel = (label) => { const l = String(label ?? "").trim().toLowerCase(); return TABS.find((t) => t.label.toLowerCase() === l)?.id ?? OLD_TAB_LABELS[l] ?? null; };
export const CALENDAR_DAYS = 90;
export const MAX_LIST = 60;

const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const r2 = (v) => (num(v) == null ? null : Math.round(v * 100) / 100);
const sum = (xs) => xs.reduce((s, x) => s + (num(x) ?? 0), 0);
const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
const table = (t) => ({ title: t.title, ...(t.note ? { note: t.note } : {}), columns: t.cols.map(([l]) => l), rows: t.rows, ...(t.total ? { total: t.total } : {}), ...(t.rows.length ? {} : { nothing: t.empty }) });

// ctx: { todayISO, scopeName ("" = all portfolios), funds: { name: terms }, deals: every portfolio asset as the
//        report functions take them (app/page.jsx firmFundDeals), valuations, pipeline: the Pipeline's rows, curve,
//        canSeeRisk, documents: the Document Library's rows the person can open (lib/docLibrary.js libraryRows) }
const fundNames = (ctx) => [...new Set((ctx.deals ?? []).map((d) => d.inputs?.fundName?.trim()).filter(Boolean))].sort();
const termsOf = (ctx, name) => ({ ...DEFAULT_FUND_TERMS, ...(ctx.funds?.[name] ?? {}), name });
const dealsOf = (ctx, name) => (ctx.deals ?? []).filter((d) => d.inputs?.fundName?.trim() === name);

// The portfolios an answer covers: the one named, else the one chosen at the top, else every one.
export function portfoliosFor(input, ctx) {
  const all = fundNames(ctx);
  const asked = String(input?.portfolio ?? "").trim();
  if (asked) { const hit = all.find((n) => same(n, asked)); return hit ? { names: [hit] } : { error: `There is no portfolio named "${asked}". The portfolios are: ${all.join(", ") || "none"}.` }; }
  if (ctx.scopeName && all.includes(ctx.scopeName)) return { names: [ctx.scopeName] };
  return all.length ? { names: all } : { error: "There is no portfolio with assets in Baywise yet." };
}
function assetOf(input, ctx, names) {
  const asked = String(input?.asset ?? "").trim();
  if (!asked) return { deal: null };
  const pool = (ctx.deals ?? []).filter((d) => names.includes(d.inputs?.fundName?.trim()));
  const hit = pool.find((d) => same(d.inputs.propertyName, asked)) ?? pool.find((d) => String(d.inputs.propertyName ?? "").toLowerCase().includes(asked.toLowerCase()));
  return hit ? { deal: hit } : { error: `There is no asset named "${asked}" in ${names.join(", ")}. The assets are: ${pool.map((d) => d.inputs.propertyName).join(", ") || "none"}.` };
}
const reportOf = (ctx, name) => buildQuarterlyReport(dealsOf(ctx, name), termsOf(ctx, name), ctx.valuations ?? {}, { qEnd: lastCompletedQuarterEnd(ctx.todayISO), todayISO: ctx.todayISO, curve: ctx.curve });

// One topic for one portfolio. Returns plain data; the figures are the screens' own.
function figuresFor(topic, name, input, ctx, only) {
  const T = ctx.todayISO, terms = termsOf(ctx, name), all = dealsOf(ctx, name);
  const held = notSold(all, T).filter((d) => !only || d.id === only.id);
  const mine = (rows, key = "asset") => (only ? rows.filter((r) => same(r[key], only.inputs.propertyName)) : rows);
  switch (topic) {
    case "portfolio_summary": {
      const r = reportOf(ctx, name);
      return { as_of: `${r.quarterLabel} (quarter end ${r.qEnd})`, portfolio_type: r.fund.type, assets: r.fund.assets, square_feet: r.fund.sf, commitments: r.capital.commitments,
        returns_since_inception: { net_lp_irr_pct: r2(r.returns.netIrr), tvpi_x: r2(r.returns.tvpi), dpi_x: r2(r.returns.dpi), rvpi_x: r2(r.returns.rvpi), gross_irr_pct: r2(r.returns.grossIrr), ...(r.returns.note ? { note: `Net returns are not yet meaningful: ${r.returns.note}` } : {}) },
        lp_nav: { start_of_quarter: r.nav.start, contributions: r.nav.contributions, distributions: r.nav.distributions, change_in_value: r.nav.valueChange, end_of_quarter: r.nav.end },
        capital: { lp_called: r.capital.called, lp_distributed: r.capital.distributed, pct_of_commitments_called: r2(r.capital.pctCalled) },
        gross_asset_value: r.nav.gav, property_debt: r.debt.total, loan_to_value_pct: r2(r.debt.ltv) };
    }
    case "assets": {
      const r = reportOf(ctx, name);
      // 1.2.11: each asset's worked value by its own method, the Valuation screen's own figure (lib/valuationMethods.js).
      const worked = new Map();
      try { for (const t of workedTable(dealsOf(ctx, name), fundValuation(dealsOf(ctx, name), ctx.valuations ?? {}, termsOf(ctx, name), { todayISO: ctx.todayISO, curve: ctx.curve }), r.qEnd)) worked.set(t.id, t); } catch { /* no worked values */ }
      const rows = (only ? r.portfolio.filter((x) => x.id === only.id) : r.portfolio).map((x) => { const t = worked.get(x.id); return { asset: x.name, city: x.city, square_feet: x.sf, acquired: x.acq, cost: x.cost, value: x.value, occupancy_pct: r2(x.occupancy), noi_annualized_actual: x.noiActual, noi_plan_year_1: x.noiPlan, loan: x.loan, lender: x.lender, loan_maturity: x.maturity, ...(t && isFinite(t.value) ? { worked_value: Math.round(t.value), worked_value_method: t.methodLabel, worked_value_rates: t.rates } : {}) }; });
      return { as_of: `${r.quarterLabel} (quarter end ${r.qEnd})`, assets: rows, total_value: sum(rows.map((x) => x.value)), ...(worked.size ? { about_worked_value: "value is the value the asset carries (appraisal, cost or roll-forward). worked_value is the app's own working by the method named, shown beside it on the Valuation screen; it is not the value carried." } : {}), ...(only && !rows.length ? { note: "This asset was not owned at that quarter end." } : {}) };
    }
    case "leases_expiring": {
      const months = Math.max(1, Math.min(120, Math.round(Number(input?.months)) || 12)), until = addMonthsISO(T, months);
      const rows = []; let leasedSF = 0;
      for (const d of held) for (const u of unitsToday(d.inputs, T)) {
        if (u.leaseStatus !== "occupied") continue;
        leasedSF += Number(u.squareFeet) || 0;
        if (u.leaseEnd && u.leaseEnd > T && u.leaseEnd <= until) rows.push({ asset: d.inputs.propertyName, unit: u.name, tenant: u.tenantName || "", square_feet: Number(u.squareFeet) || 0, rent_psf: r2(Number(u.currentRentPSF)), lease_ends: u.leaseEnd });
      }
      rows.sort((a, b) => (a.lease_ends < b.lease_ends ? -1 : 1));
      const sf = sum(rows.map((x) => x.square_feet));
      return { as_of: T, within_months: months, through: until, leases: rows.length, square_feet: sf, pct_of_leased_square_feet: leasedSF > 0 ? r2((sf / leasedSF) * 100) : null, rows: rows.slice(0, MAX_LIST), ...(rows.length > MAX_LIST ? { more_not_listed: rows.length - MAX_LIST } : {}) };
    }
    case "rent_roll": {
      if (!only) return { error: "Say which asset: rent_roll is for one asset. Its name goes in `asset`." };
      const units = unitsToday(only.inputs, T), occ = occupancyAt(only.inputs, T);
      return { as_of: T, asset: only.inputs.propertyName, units: occ.units, leased_units: occ.leased, vacant_units: occ.vacant, square_feet: occ.sf, leased_square_feet: occ.leasedSF, occupancy_pct: r2(occ.occupancyPct),
        rows: units.map((u) => (u.leaseStatus === "occupied" ? { unit: u.name, tenant: u.tenantName || "", square_feet: Number(u.squareFeet) || 0, rent_psf: r2(Number(u.currentRentPSF)), lease_ends: u.leaseEnd || "" } : { unit: u.name, tenant: "Vacant", square_feet: Number(u.squareFeet) || 0 })) };
    }
    case "available_units": {
      const av = availableUnits(held, { todayISO: T });
      return { as_of: T, units: av.rows.length, square_feet: av.sf, vacant_with_a_signed_lease_not_started_left_out: av.signed, rows: av.rows.slice(0, MAX_LIST).map((x) => ({ asset: x.asset, unit: x.unit, square_feet: x.sf, vacant_since: x.vacantSince || "", days_vacant: x.daysVacant, asking_rent_psf: r2(x.askingRentPSF), prospects: x.prospects ?? 0 })) };
    }
    case "leasing_prospects": {
      const rows = allProspects(held).filter((x) => ACTIVE_PROSPECT_STAGES.includes(x.p.stage));
      return { as_of: T, prospects: rows.length, rows: rows.slice(0, MAX_LIST).map(({ asset, inputs, p }) => ({ asset, unit: (inputs.units ?? []).find((u) => u.id === p.unitId)?.name ?? "", tenant: p.tenant, kind: p.kind === "renewal" ? "Renewal" : "New lease", stage: prospectStage(p.stage), square_feet: num(Number(p.sf)), proposed_rent_psf: r2(Number(p.proposedRentPSF)), asking_rent_psf: r2(Number(p.askingRentPSF)), expected_start: p.expectedStart || "", next_step: p.nextStep || "", next_date: p.nextDate || "" })) };
    }
    case "rent_past_due": {
      let dq = null;
      try { dq = delinquencyTab(name, terms.delinquency, all); } catch { dq = null; }
      if (!dq) return { nothing: "No aged receivables report has been uploaded for this portfolio." };
      const rows = mine(dq.tenants.filter((t) => sum(PAST_DUE.map((b) => t.buckets?.[b])) > 0)).map((t) => ({ tenant: t.tenant, asset: t.asset, unit: t.unitName || "", past_due: sum(PAST_DUE.map((b) => t.buckets?.[b])), days_1_30: t.buckets.d30, days_31_60: t.buckets.d60, days_61_90: t.buckets.d90, days_91_180: t.buckets.d180, over_180_days: t.buckets.over180, deposit_held: t.deposit, status: t.work?.status || "", next_step: t.work?.nextStep || "" }));
      return { as_of: `aged receivables report of ${dq.asOf}`, tenants_past_due: rows.length, total_past_due: sum(rows.map((x) => x.past_due)), ...(only ? {} : { portfolio_total_past_due: dq.totals.pastDue, over_60_days: dq.totals.late60 }), rows: rows.slice(0, MAX_LIST) };
    }
    case "capital_projects":
      return { as_of: T, ...table(operationsPart(all, terms, { qEnd: T, assetId: only?.id ?? null }).tables.find((t) => t.key === "capital")) };
    case "loans": {
      const r = reportOf(ctx, name);
      const rows = r.portfolio.filter((x) => (x.loan ?? 0) > 0 && (!only || x.id === only.id)).map((x) => {
        const deal = all.find((d) => d.id === x.id);
        let rc = null; try { rc = recourseOf(deal, { deals: all, loanAmount: x.loan }); } catch { rc = null; }
        return { asset: x.name, lender: x.lender, balance: x.loan, value: x.value, loan_to_value_pct: x.value ? r2((x.loan / x.value) * 100) : null, spread_pct: r2(x.spreadPct), maturity: x.maturity,
          recourse: rc ? [rc.label, rc.detail].filter(Boolean).join(": ") : "", ...(rc && !rc.entered ? { recourse_note: "Recourse terms have not been entered for this loan." } : {}),
          bad_boy_guarantee_by: rc?.badBoyLabel ? [rc.badBoyLabel, ...(rc.guarantors ?? [])].join(", ") : "", other_guarantees: (rc?.guarantees ?? []).filter((g) => g.given).map((g) => `${g.name}${g.by ? ` (${g.by})` : ""}`),
          crossed_with: (rc?.crossed ?? []).map((c) => `${c.name} (${c.typeLabel})`) };
      });
      return { as_of: `${r.quarterLabel} (quarter end ${r.qEnd})`, loans: rows.length, total_balance: sum(rows.map((x) => x.balance)), ...(only ? {} : { portfolio_loan_to_value_pct: r2(r.debt.ltv) }), rows };
    }
    case "watch_list": {
      if (!ctx.canSeeRisk) return { error: "The Risk Report is for Admins and Users. This person does not have it." };
      const r = reportOf(ctx, name);
      let watch = [];
      try { watch = riskReport(all.filter((d) => r.portfolio.some((x) => x.id === d.id)), terms, { asOf: r.qEnd, values: Object.fromEntries(r.portfolio.map((x) => [x.id, x.value])), curve: ctx.curve, lineBalance: r.nav.lineBalance }).watch ?? []; } catch { watch = []; }
      const rows = mine(watch.map((w) => ({ asset: w.name, score: w.score, reasons: w.reasons })));
      return { as_of: `${r.quarterLabel} (quarter end ${r.qEnd})`, flagged_assets: rows.length, rows, where_the_detail_is: "Reports, Risk Report" };
    }
    case "underwriting_vs_actual": {
      const rows = fundRows(held.map((d) => ({ id: d.id, inputs: d.inputs })), T).map((x) => ({ asset: x.name, underwritten_irr_pct: r2(x.uwIrr), irr_actual_and_projected_pct: r2(x.irr), gap_points: r2(x.gap), underwritten_multiple_x: r2(x.uwEm), multiple_actual_and_projected_x: r2(x.em), hold_year: x.year ?? null, status: x.status ?? "" }));
      return { as_of: T, assets_with_a_frozen_underwriting: rows.length, rows, ...(rows.length ? {} : { nothing: "No asset here has a frozen underwriting to compare with." }) };
    }
    case "sales": {
      const going = allSales(held).filter((x) => ACTIVE_SALE_STAGES.includes(x.sale.stage)).map((x) => ({ asset: x.asset, part_of_the_asset_only: x.sale.scope === "partial", stage: saleStage(x.sale.stage), price: num(Number(x.sale.contract?.price)) ?? num(Number((x.sale.offers ?? []).find((o) => o.selected)?.price)) ?? num(Number(x.sale.targetPrice)), offers: (x.sale.offers ?? []).length, target_close: x.sale.contract?.closingDate || x.sale.targetClose || "" }));
      const closed = trackRecord(only ? all.filter((d) => d.id === only.id) : all, ctx.valuations ?? {}).map((x) => ({ asset: x.asset, part_of_the_asset_only: !!x.partial, sold: x.saleDate, price: x.salePrice, net_proceeds: x.netProceeds, hold_years: r2(x.holdYears), irr_pct: r2(x.irr), multiple_x: r2(x.multiple), underwritten_irr_pct: r2(x.uw?.irr) }));
      return { as_of: T, in_process: going, closed: { screen: tabLabel("trackrecord"), rows: closed } };
    }
    case "performance_report": {
      const r = reportOf(ctx, name), heldThen = all.filter((d) => r.portfolio.some((x) => x.id === d.id));
      const o = { qEnd: r.qEnd, pipeline: ctx.pipeline ?? [], valuations: ctx.valuations ?? {}, portfolio: r.portfolio, ltv: r.debt.ltv, watch: null };
      return { quarter: r.quarter, quarter_label: r.quarterLabel, quarter_end: r.qEnd, ...figuresFor("portfolio_summary", name, input, ctx, only),
        asset_rows: figuresFor("assets", name, input, ctx, only).assets,
        operations: operationsPart(heldThen, terms, o).tables.map(table), debt: debtPart(heldThen, terms, o).tables.map(table), activity: activityPart(heldThen, terms, o).tables.map(table),
        notes: terms.reports?.drafts?.[r.quarter]?.notes ?? "" };
    }
    default: return null;
  }
}

// Topics that are the firm's, not one portfolio's.
function firmFigures(topic, input, ctx) {
  const T = ctx.todayISO;
  switch (topic) {
    case "pipeline": {
      const rows = (ctx.pipeline ?? []).filter((r) => PIPELINE_ACTIVE.includes(r.stage));
      return { as_of: T, note: "Pipeline deals belong to no portfolio until they close.", deals: rows.length, rows: rows.slice(0, MAX_LIST).map((r) => ({ deal: r.name, city: [r.city, r.state].filter(Boolean).join(", "), stage: pipelineStage(r.stage), asking_price: num(Number(r.askingPrice)), square_feet: num(Number(r.sf)), cap_rate_pct: r2(Number(r.capRatePct)), expected_close: r.expectedClose || "", for_portfolio: r.targetFund || "", next_step: r.nextStep || "" })) };
    }
    case "ic_memos": {
      const rows = memoFiles(ctx.pipeline ?? [], ctx.deals ?? []);
      return { as_of: T, memos: rows.length, rows: rows.slice(0, MAX_LIST).map((m) => ({ memo: m.title, for: m.name, portfolio: m.portfolio || "", status: m.status === "issued" ? "Issued" : "Draft", date: String(m.date).slice(0, 10), decision: decisionLabel(m.decision) || "" })) };
    }
    case "calendar": {
      const until = addDays(T, CALENDAR_DAYS);
      let ev = []; try { ev = calendarEvents(calendarDeals({ pipeline: ctx.pipeline ?? [], deals: ctx.deals ?? [], today: T })).filter((e) => e.date >= T && e.date <= until); } catch { ev = []; }
      return { as_of: T, through: until, dates: ev.length, rows: ev.slice(0, MAX_LIST).map((e) => ({ date: e.date, deal: e.deal, what: e.label, purchase_or_sale: e.kind === "sale" ? "Sale" : "Purchase", done: !!e.done })) };
    }
    default: return null;
  }
}

// get_figures → { screen, portfolio(s), …figures } or { error }.
export function getFigures(input, ctx) {
  const topic = String(input?.topic ?? "");
  const tab = TOPIC_TAB[topic];
  if (!tab) return { error: `Unknown topic "${topic}". Topics: ${Object.keys(TOPIC_TAB).join(", ")}.` };
  const screen = tabLabel(tab);
  try {
    const firm = firmFigures(topic, input, ctx);
    if (firm) return { screen, ...firm };
    const p = portfoliosFor(input, ctx);
    if (p.error) return { error: p.error };
    const a = assetOf(input, ctx, p.names);
    if (a.error) return { error: a.error };
    const names = a.deal ? [a.deal.inputs.fundName.trim()] : p.names;
    if (names.length === 1) return { screen, portfolio: names[0], ...(a.deal ? { asset: a.deal.inputs.propertyName } : {}), ...figuresFor(topic, names[0], input, ctx, a.deal) };
    if (topic === "performance_report") return { error: `Say which portfolio: a Performance Report is for one portfolio. The portfolios are: ${names.join(", ")}.` };
    return { screen, portfolios: names.map((n) => ({ portfolio: n, ...figuresFor(topic, n, input, ctx, null) })) };
  } catch (e) {
    return { error: `Baywise could not work that out (${String(e?.message ?? e).slice(0, 120)}).` };
  }
}

// ── Documents ──
const pdfFiles = (row) => (row.files ?? []).filter((f) => /\.pdf$/i.test(String(f.path ?? "")));
const docId = (row) => (row.kind === "lease" ? `lease-${row.id}` : `doc-${row.id}`);
function visibleDocs(ctx) {
  const names = ctx.scopeName ? [ctx.scopeName] : null;
  return (ctx.documents ?? []).filter((r) => pdfFiles(r).length && (!names || !r.portfolio || names.includes(r.portfolio)));
}
export function listDocuments(input, ctx) {
  if (ctx.documents == null) return { error: "The Document Library could not be read just now." };
  const asset = String(input?.asset ?? "").trim().toLowerCase(), q = String(input?.search ?? "").trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  let rows = visibleDocs(ctx).filter((r) => !asset || String(r.assetName ?? "").toLowerCase().includes(asset));
  const hay = (r) => `${r.name} ${r.typeLabel} ${r.assetName} ${r.portfolio}`.toLowerCase();
  if (words.length) rows = rows.filter((r) => words.every((w) => hay(r).includes(w)));
  return { screen: tabLabel("documents"), documents: rows.length, rows: rows.slice(0, MAX_LIST).map((r) => ({ id: docId(r), title: r.name, kind: r.typeLabel, asset: r.assetName || "", portfolio: r.portfolio || "", files: pdfFiles(r).length })), ...(rows.length > MAX_LIST ? { more_not_listed: rows.length - MAX_LIST, tip: "Narrow it with asset or search." } : {}), ...(rows.length ? {} : { nothing: "No document in the Library matches. Only PDFs can be read." }) };
}
// read_document → the tool's answer and the document placeholders the Chat function swaps for the PDFs.
export function readDocument(input, ctx) {
  const row = visibleDocs(ctx).find((r) => docId(r) === String(input?.id ?? ""));
  if (!row) return { result: { error: "There is no document with that id. Call list_documents for the ids." }, blocks: [] };
  const files = pdfFiles(row).slice(0, 3), title = `${row.name}${row.assetName ? `, ${row.assetName}` : ""}`;
  const blocks = files.map((f, i) => ({ type: "baywise_document", source: "storage", bucket: row.kind === "lease" ? "leases" : "deal-docs", path: f.path, title: files.length > 1 ? `${title} (file ${i + 1} of ${files.length})` : title }));
  return { result: { screen: tabLabel("documents"), title, kind: row.typeLabel, asset: row.assetName || "", files: files.length, note: "The document follows this result." }, blocks, title };
}

// What the person sees while Chat works: one line per thing it looked at.
export function stepLabel(name, input, result) {
  if (name === "get_figures") return result?.error ? "Could not read the figures" : `Looked at ${result?.screen ?? "Baywise"}${result?.asset ? ` · ${result.asset}` : result?.portfolio ? ` · ${result.portfolio}` : ""}`;
  if (name === "list_documents") return "Looked in the Document Library";
  if (name === "read_document") return result?.error ? "Could not find the document" : `Read ${result?.title ?? "a document"}`;
  if (name === "propose_draft") return "Wrote a draft";
  return "Worked on it";
}

// One tool call → { result (sent back as JSON), blocks (documents to attach) }.
// A tool name is matched without regard to case: Claude sometimes varies it.
export function runTool(name, input, ctx) {
  const n = TOOL_NAMES.find((t) => t === String(name ?? "").toLowerCase()) ?? "";
  // 1.3.3, the phone rule: on a phone a tool runs only if the rule's list allows what it does (lib/phoneRule.js), so
  // Ask Baywise cannot be a way around the rule. The answer is the user's own sentence.
  if (n && ctx?.phone && !phoneAllowsTool(n)) return { result: { error: `${PHONE_SENTENCE}.`, note: "Tell the person exactly that sentence. Nothing was done." }, blocks: [], isError: true };
  if (n === "get_figures") return { result: getFigures(input, ctx), blocks: [] };
  if (n === "list_documents") return { result: listDocuments(input, ctx), blocks: [] };
  if (n === "read_document") return readDocument(input, ctx);
  if (n === "propose_draft") return { result: { shown: true, note: "The draft is on the person's screen. Nothing was changed in Baywise." }, blocks: [] };
  return { result: { error: `There is no tool named "${name}". The tools are: ${TOOL_NAMES.join(", ")}.` }, blocks: [], isError: true };
}

// The first thing Chat is told in a conversation: the day, who is asking and what they are looking at.
// It is written once, when the chat starts, and never changed afterwards.
export function contextNote(ctx) {
  const names = fundNames(ctx);
  return `<baywise_context>\nToday is ${ctx.todayISO}.\nThe person asking: ${ctx.email || "signed in"}${ctx.roleWord ? ` (${ctx.roleWord})` : ""}.\nPortfolio chosen at the top of the screen: ${ctx.scopeName || "All portfolios"}.\nPortfolios in this firm's Baywise: ${names.map((n) => `${n} (${dealsOf(ctx, n).length} assets)`).join("; ") || "none"}.${ctx.phone ? `\n${phoneChatNote()}` : ""}\n</baywise_context>`;
}
export const isContextNote = (text) => /^<baywise_context>/.test(String(text ?? ""));

// Questions to try, for the portfolio on screen (user, 12/1: Chat should show well on the sample portfolios).
export function suggestedQuestions(ctx) {
  const name = ctx.scopeName || fundNames(ctx)[0] || "";
  const held = name ? notSold(dealsOf(ctx, name), ctx.todayISO) : [];
  const withLoan = held.find((d) => String(d.inputs.lenderName ?? "").trim());
  return [
    "Which leases expire in the next 12 months?",
    "Which assets are behind their underwriting, and why?",
    "What rent is past due, and who owes it?",
    withLoan ? `What does the ${withLoan.inputs.propertyName} loan say about recourse?` : "Which loans mature first?",
    "Summarize the latest Performance Report in a few paragraphs",
  ];
}
