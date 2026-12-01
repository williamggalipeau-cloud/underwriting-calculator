// 1.2.9: the four parts of a report (user, 12/1, question card): Performance,
// Operations, Debt and risk, Activity. The Performance part is what the
// quarterly report already held (lib/quarterlyReport.js, lib/assetReport.js).
// This file adds the other three, for a portfolio and for one asset.
//
// Every figure comes from the function its own screen uses: nothing is worked
// out here a second time.
//   leases signed        lib/leaseHistory.js laterLeasesOf
//   able to lease now    lib/home.js availableUnits (Active Leasing)
//   prospects            lib/leasing.js allProspects, pipelineTotals
//   rent past due        lib/rentDelinquency.js delinquencyTab (Rent Delinquency)
//   capital projects     lib/capitalProjects.js capitalRows
//   recourse, crossed    lib/loanRecourse.js recourseOf
//   tenant credit        lib/creditReview.js creditRows
//   purchases            lib/fundTimeline.js acquisitionDate
//   sales                lib/dispositions.js allSales, trackRecord
//   IC memos             lib/icMemoFiles.js memoFiles
//   coming next          lib/closingCalendar.js calendarDeals, calendarEvents
//
// A part is a list of tables, so the screen, the PDF and the Excel file all
// print the same rows: { key, title, note, cols: [[label, unit]], rows, total,
// empty }. Units: "text", "date", "$", "psf", "%", "n", "sf".
import { acquisitionDate } from "@/lib/fundTimeline";
import { laterLeasesOf, unitsToday } from "@/lib/leaseHistory";
import { availableUnits } from "@/lib/home";
import { ACTIVE_PROSPECT_STAGES, allProspects, pipelineTotals, stageLabel as prospectStage } from "@/lib/leasing";
import { delinquencyTab } from "@/lib/rentDelinquency";
import { PAST_DUE, BUCKETS } from "@/lib/delinquency";
import { PROJECT_STATUS, capitalRows } from "@/lib/capitalProjects";
import { recourseOf } from "@/lib/loanRecourse";
import { STATUS_LABEL, creditRows } from "@/lib/creditReview";
import { ACTIVE_SALE_STAGES, allSales, stageLabel as saleStage, trackRecord } from "@/lib/dispositions";
import { stageLabel as pipelineStage } from "@/lib/pipeline";
import { memoFiles } from "@/lib/icMemoFiles";
import { decisionLabel } from "@/lib/icMemo";
import { addDays, calendarDeals, calendarEvents } from "@/lib/closingCalendar";

export const REPORT_PARTS = [
  ["performance", "Performance"],
  ["operations", "Operations"],
  ["debt", "Debt and risk"],
  ["activity", "Activity"],
];
export const partLabel = (k) => REPORT_PARTS.find(([v]) => v === k)?.[1] ?? k;
// Performance is the report itself and is never left out.
export const OPTIONAL_PARTS = ["operations", "debt", "activity"];
export const cleanOmit = (omit) => OPTIONAL_PARTS.filter((k) => (omit ?? []).includes(k));
export const COMING_DAYS = 90;

const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);
const sum = (xs) => xs.reduce((s, x) => s + (num(x) ?? 0), 0);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const us = (iso) => { const [y, m, d] = String(iso ?? "").slice(0, 10).split("-"); return y && m && d ? `${m}/${d}/${y}` : String(iso ?? ""); };
const bucketLabel = (k) => BUCKETS.find(([v]) => v === k)?.[1] ?? k;

// The first day of the quarter that ends on qEnd.
export function quarterStart(qEnd) {
  const d = new Date(`${qEnd}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 1)).toISOString().slice(0, 10);
}
const inQuarter = (iso, qEnd) => !!iso && iso >= quarterStart(qEnd) && iso <= qEnd;

// The latest delinquency upload on or before the quarter end.
function delinquencyAt(fundName, terms, deals, qEnd) {
  const months = Object.keys(terms?.delinquency?.months ?? {}).filter((m) => m <= qEnd).sort();
  if (!months.length) return null;
  try { return delinquencyTab(fundName, terms.delinquency, deals, { month: months.at(-1) }); } catch { return null; }
}

// ── Operations ──
export function operationsPart(deals, terms, { qEnd, assetId = null } = {}) {
  const ds = assetId ? deals.filter((d) => d.id === assetId) : deals;
  const one = !!assetId;
  const out = [];

  // Leases signed in the quarter (renewals and new leases since the purchase).
  const signed = [];
  for (const d of ds) for (const u of d.inputs.units ?? []) for (const l of laterLeasesOf(u)) {
    if (inQuarter(l.start, qEnd)) signed.push({ asset: d.inputs.propertyName, unit: u.name, tenant: l.tenantName || "", kind: l.kind === "renewal" ? "Renewal" : "New lease", start: l.start, end: l.end, rentPSF: num(l.rentPSF), sf: num(u.squareFeet) ?? 0 });
  }
  signed.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.asset.localeCompare(b.asset)));
  const renewals = signed.filter((x) => x.kind === "Renewal").length;
  out.push({
    key: "signed", title: "Leases starting in the quarter",
    note: signed.length ? `${plural(signed.length, "lease")}: ${renewals} renewal${renewals === 1 ? "" : "s"}, ${signed.length - renewals} new. ${Math.round(sum(signed.map((x) => x.sf))).toLocaleString("en-US")} SF.` : "",
    cols: [...(one ? [] : [["Asset", "text"]]), ["Unit", "text"], ["Tenant", "text"], ["Kind", "text"], ["Starts", "date"], ["Ends", "date"], ["Rent PSF", "psf"], ["SF", "sf"]],
    rows: signed.map((x) => [...(one ? [] : [x.asset]), x.unit, x.tenant, x.kind, x.start, x.end, x.rentPSF, x.sf]),
    empty: "No renewal or new lease started in the quarter.",
  });

  // Able to lease now, at the quarter end (Active Leasing's list).
  const av = availableUnits(ds, { todayISO: qEnd });
  out.push({
    key: "available", title: "Able to lease at the quarter end",
    note: av.rows.length ? `${plural(av.rows.length, "unit")}, ${Math.round(av.sf).toLocaleString("en-US")} SF, longest vacant first.${av.signed ? ` ${plural(av.signed, "vacant unit")} with a signed lease that has not started ${av.signed === 1 ? "is" : "are"} left out.` : ""}` : "",
    cols: [...(one ? [] : [["Asset", "text"]]), ["Unit", "text"], ["SF", "sf"], ["Vacant since", "date"], ["Days vacant", "n"], ["Asking rent PSF", "psf"], ["Prospects", "n"]],
    rows: av.rows.map((x) => [...(one ? [] : [x.asset]), x.unit, x.sf, x.vacantSince || "", num(x.daysVacant), num(x.askingRentPSF), x.prospects ?? 0]),
    total: av.rows.length > 1 ? [...(one ? [] : ["Total"]), one ? "Total" : "", av.sf, "", null, null, sum(av.rows.map((x) => x.prospects ?? 0))] : null,
    empty: "No unit is vacant and able to lease.",
  });

  // Prospects in process, by stage.
  const active = allProspects(ds).filter((x) => ACTIVE_PROSPECT_STAGES.includes(x.p.stage));
  const byStage = pipelineTotals(active);
  out.push({
    key: "prospects", title: "Leasing prospects in process",
    note: active.length ? "As recorded in Active Leasing when this report was made." : "",
    cols: [["Stage", "text"], ["Prospects", "n"], ["SF", "sf"]],
    rows: ACTIVE_PROSPECT_STAGES.filter((s) => byStage[s]?.count).map((s) => [prospectStage(s), byStage[s].count, byStage[s].sf]),
    total: active.length ? ["Total", active.length, sum(ACTIVE_PROSPECT_STAGES.map((s) => byStage[s]?.sf))] : null,
    empty: "No prospect is in process.",
  });

  // Rent past due, from the latest aged receivables report by the quarter end.
  const dq = delinquencyAt(terms?.name, terms, deals, qEnd);
  const dqTenants = dq ? dq.tenants.filter((t) => (!assetId || t.dealId === assetId) && sum(PAST_DUE.map((b) => t.buckets?.[b])) > 0) : [];
  if (one) {
    out.push({
      key: "delinquency", title: "Rent past due",
      note: dq ? `From the aged receivables report of ${us(dq.asOf)}.` : "",
      cols: [["Tenant", "text"], ["Unit", "text"], ...PAST_DUE.map((b) => [bucketLabel(b), "$"]), ["Past due", "$"]],
      rows: dqTenants.map((t) => [t.tenant, t.unitName || "", ...PAST_DUE.map((b) => num(t.buckets?.[b]) ?? 0), sum(PAST_DUE.map((b) => t.buckets?.[b]))]),
      total: dqTenants.length > 1 ? ["Total", "", ...PAST_DUE.map((b) => sum(dqTenants.map((t) => t.buckets?.[b]))), sum(dqTenants.flatMap((t) => PAST_DUE.map((b) => t.buckets?.[b])))] : null,
      empty: dq ? "No tenant of this asset is past due." : "No aged receivables report has been uploaded for this portfolio by the quarter end.",
    });
  } else {
    out.push({
      key: "delinquency", title: "Rent past due, by age",
      note: dq ? `From the aged receivables report of ${us(dq.asOf)}: ${plural(dq.totals.tenants, "tenant")} past due${dq.totals.late60 ? `, ${plural(dq.totals.late60Tenants, "tenant")} over 60 days` : ""}. Each tenant is in the Risk Report.` : "",
      cols: [["Age (days)", "text"], ["Past due", "$"]],
      rows: dq && dq.totals.pastDue > 0 ? PAST_DUE.map((b) => [bucketLabel(b), num(dq.totals.buckets?.[b]) ?? 0]) : [],
      total: dq && dq.totals.pastDue > 0 ? ["Total past due", dq.totals.pastDue] : null,
      empty: dq ? "Nothing is past due." : "No aged receivables report has been uploaded for this portfolio by the quarter end.",
    });
  }

  // Capital projects: budget, spent to date and status.
  const projects = [];
  for (const d of ds) {
    const bp = d.inputs.businessPlan;
    let rows = [];
    try { rows = capitalRows(d.inputs, bp?.revisions?.at(-1)?.plan, bp); } catch { rows = []; }
    for (const r of rows) projects.push({ asset: d.inputs.propertyName, project: r.project || "", budget: num(Number(r.budget)) ?? 0, spent: num(r.spent) ?? 0, remaining: num(r.remaining) ?? 0, status: PROJECT_STATUS[r.status] ?? "", end: r.end || "" });
  }
  out.push({
    key: "capital", title: "Capital projects",
    note: projects.length ? `${plural(projects.length, "project")}: ${projects.filter((x) => x.status === PROJECT_STATUS.underway).length} under way, ${projects.filter((x) => x.status === PROJECT_STATUS.complete).length} complete. Spent is to date, from the invoices.` : "",
    cols: [...(one ? [] : [["Asset", "text"]]), ["Project", "text"], ["Budget", "$"], ["Spent", "$"], ["Remaining", "$"], ["Status", "text"], ["Planned end", "date"]],
    rows: projects.map((x) => [...(one ? [] : [x.asset]), x.project, x.budget, x.spent, x.remaining, x.status, x.end]),
    total: projects.length > 1 ? [...(one ? [] : ["Total"]), one ? "Total" : "", sum(projects.map((x) => x.budget)), sum(projects.map((x) => x.spent)), sum(projects.map((x) => x.remaining)), "", ""] : null,
    empty: "No capital project is planned.",
  });

  // One asset: the rent roll at the quarter end.
  if (one && ds[0]) {
    const units = unitsToday(ds[0].inputs, qEnd);
    out.push({
      key: "rentroll", title: "Rent roll at the quarter end",
      note: units.length ? `${plural(units.length, "unit")}; each on the lease in effect on ${us(qEnd)}.` : "",
      cols: [["Unit", "text"], ["Tenant", "text"], ["SF", "sf"], ["Rent PSF", "psf"], ["Lease ends", "date"]],
      rows: units.map((u) => { const occ = u.leaseStatus === "occupied"; return [u.name, occ ? u.tenantName || "" : "Vacant", num(u.squareFeet) ?? 0, occ ? num(u.currentRentPSF) : null, occ ? u.leaseEnd || "" : ""]; }),
      total: units.length > 1 ? ["Total", "", sum(units.map((u) => u.squareFeet)), null, ""] : null,
      empty: "This asset has no rent roll.",
    });
  }
  return { key: "operations", label: partLabel("operations"), tables: out };
}

// ── Debt and risk ──
// portfolio: the report's own rows (asset, lender, loan, maturity, value).
// watch: the Risk Report's watch list, or null when the reader may not see it.
export function debtPart(deals, terms, { qEnd, assetId = null, portfolio = [], ltv = null, watch = null, creditDocs = null } = {}) {
  const out = [];
  const rows = (assetId ? portfolio.filter((x) => x.id === assetId) : portfolio).filter((x) => (num(x.loan) ?? 0) > 0);
  if (!assetId) {
    out.push({
      key: "loans", title: "Loans and maturities",
      note: rows.length ? `${plural(rows.length, "loan")}${ltv != null ? `, ${ltv.toFixed(1)}% of value` : ""}. Balances at the quarter end; maturities with the extensions used by then.` : "",
      cols: [["Asset", "text"], ["Lender", "text"], ["Loan", "$"], ["Maturity", "date"]],
      rows: [...rows].sort((a, b) => String(a.maturity || "9999").localeCompare(String(b.maturity || "9999"))).map((x) => [x.name, x.lender || "", x.loan, x.maturity || ""]),
      total: rows.length > 1 ? ["Total", "", sum(rows.map((x) => x.loan)), ""] : null,
      empty: "No asset has a loan.",
    });
    if (watch) out.push({
      key: "watch", title: "Watch list",
      note: watch.length ? "Assets the Risk Report flags, highest score first." : "",
      cols: [["Asset", "text"], ["Score", "n"], ["Why", "text"]],
      rows: watch.map((w) => [w.name, w.score, (w.reasons ?? []).join("; ")]),
      empty: "The Risk Report flags no asset.",
    });
    return { key: "debt", label: partLabel("debt"), tables: out, pointer: "The detail is in the Risk Report: recourse and crossed loans, the stress test, tenant credit and rent past due by tenant." };
  }
  // One asset: its loan's recourse and guarantees, and its tenants to watch.
  const deal = deals.find((d) => d.id === assetId);
  const loan = rows[0] ?? null;
  let rc = null;
  try { rc = deal && loan ? recourseOf(deal, { deals, loanAmount: loan.loan }) : null; } catch { rc = null; }
  out.push({
    key: "recourse", title: "Recourse and guarantees",
    note: rc && !rc.entered ? "Recourse terms have not been entered for this loan (Debt tab)." : "",
    cols: [["Item", "text"], ["Detail", "text"]],
    rows: rc ? [
      ["Recourse", [rc.label, rc.detail].filter(Boolean).join(": ")],
      ...(rc.badBoyLabel ? [["Bad boy guarantee by", [rc.badBoyLabel, ...(rc.guarantors ?? [])].filter(Boolean).join(", ")]] : []),
      ...(rc.guarantees ?? []).filter((g) => g.given).map((g) => [g.name, g.by || "Given"]),
      ...(rc.crossed?.length ? [["Crossed with", rc.crossed.map((c) => `${c.name} (${c.typeLabel})`).join("; ")]] : [["Crossed with", "No other loan"]]),
    ] : [],
    empty: "This asset has no loan.",
  });
  let credit = [];
  try { credit = creditRows(deals.filter((d) => d.id === assetId), { creditDocs: creditDocs ?? [], leases: [], aged: null, funds: { [terms?.name]: terms }, asOf: qEnd }).filter((x) => x.status === "weak" || x.status === "watch"); } catch { credit = []; }
  out.push({
    key: "credit", title: "Tenant credit to watch",
    cols: [["Tenant", "text"], ["Unit", "text"], ["Status", "text"], ["Why", "text"], ["Lease ends", "date"]],
    rows: credit.map((x) => [x.tenant, x.unit || "", STATUS_LABEL[x.status] ?? x.status, (x.reasons ?? []).map((r) => r.text).join("; "), x.leaseEnd || ""]),
    empty: "No tenant of this asset is rated weak or on watch.",
  });
  return { key: "debt", label: partLabel("debt"), tables: out, pointer: "The portfolio's Risk Report has the stress test and the fund's limits." };
}

// ── Activity ──
// pipeline: the firm's Pipeline deals (they belong to no portfolio until they
// close). valuations: the firm's marks, for the track record's last mark.
export function activityPart(deals, terms, { qEnd, assetId = null, pipeline = [], valuations = {} } = {}) {
  const ds = assetId ? deals.filter((d) => d.id === assetId) : deals;
  const one = !!assetId;
  const out = [];
  const names = new Set(ds.map((d) => d.inputs.propertyName));

  if (!one) {
    const bought = ds.map((d) => ({ name: d.inputs.propertyName, date: acquisitionDate(d, terms), price: num(Number(d.inputs.purchasePrice)), sf: num(Number(d.inputs.squareFootage)) })).filter((x) => inQuarter(x.date, qEnd))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    out.push({
      key: "purchases", title: "Purchases closed in the quarter",
      cols: [["Asset", "text"], ["Closed", "date"], ["Price", "$"], ["SF", "sf"]],
      rows: bought.map((x) => [x.name, x.date, x.price, x.sf]),
      total: bought.length > 1 ? ["Total", "", sum(bought.map((x) => x.price)), sum(bought.map((x) => x.sf))] : null,
      empty: "No purchase closed in the quarter.",
    });
    const going = (pipeline ?? []).filter((r) => ["loi", "psa"].includes(r.stage) && (!r.targetFund || r.targetFund === terms?.name));
    out.push({
      key: "pipeline", title: "Purchases in process",
      note: going.length ? "From the Pipeline when this report was made: deals with an LOI or under contract, for this portfolio or for none yet." : "",
      cols: [["Deal", "text"], ["Stage", "text"], ["Price", "$"], ["Expected close", "date"]],
      rows: going.map((r) => [r.name || "", pipelineStage(r.stage), num(Number(r.askingPrice)), r.expectedClose || ""]),
      empty: "No Pipeline deal has an LOI or is under contract.",
    });
  }

  const track = trackRecord(ds, valuations).filter((x) => inQuarter(x.saleDate, qEnd));
  out.push({
    key: "sold", title: "Sales closed in the quarter",
    cols: [...(one ? [] : [["Asset", "text"]]), ["Closed", "date"], ["Price", "$"], ["Net proceeds", "$"], ["IRR", "%"], ["Multiple", "x"], ["Underwritten IRR", "%"]],
    rows: track.map((x) => [...(one ? [] : [`${x.asset}${x.partial ? " (part)" : ""}`]), x.saleDate, num(x.salePrice), num(x.netProceeds), num(x.irr), num(x.multiple), num(x.uw?.irr)]),
    empty: "No sale closed in the quarter.",
  });
  const selling = allSales(ds).filter((x) => ACTIVE_SALE_STAGES.includes(x.sale.stage));
  out.push({
    key: "selling", title: "Sales in process",
    note: selling.length ? "From Assets for Sale when this report was made." : "",
    cols: [...(one ? [] : [["Asset", "text"]]), ["Stage", "text"], ["Price", "$"], ["Target close", "date"]],
    rows: selling.map((x) => [...(one ? [] : [x.asset]), saleStage(x.sale.stage), num(Number(x.sale.contract?.price)) ?? num(Number((x.sale.offers ?? []).find((o) => o.selected)?.price)) ?? num(Number(x.sale.targetPrice)), x.sale.contract?.closingDate || x.sale.targetClose || ""]),
    empty: "No sale is in process.",
  });

  // IC memos made or decided in the quarter.
  const memos = memoFiles(one ? [] : pipeline, ds).filter((m) => (m.side === "disp" ? [...names].some((n) => m.name === n || m.name === `${n} (part)`) : !m.portfolio || m.portfolio === terms?.name) && inQuarter(String(m.date).slice(0, 10), qEnd));
  out.push({
    key: "memos", title: "IC memos in the quarter",
    cols: [["Memo", "text"], ["For", "text"], ["Status", "text"], ["Date", "date"], ["Decision", "text"]],
    rows: memos.map((m) => [m.title, m.name, m.status === "issued" ? "Issued" : "Draft", String(m.date).slice(0, 10), decisionLabel(m.decision) || (m.status === "issued" ? "Awaiting decision" : "")]),
    empty: "No IC memo was made in the quarter.",
  });

  // The Closing Calendar's next 90 days after the quarter end.
  const until = addDays(qEnd, COMING_DAYS);
  let events = [];
  try { events = calendarEvents(calendarDeals({ pipeline: one ? [] : pipeline, deals: ds, today: qEnd })).filter((e) => e.date > qEnd && e.date <= until && (e.kind === "sale" ? names.has(e.deal) || [...names].some((n) => String(e.deal).startsWith(n)) : true)); } catch { events = []; }
  out.push({
    key: "coming", title: `Coming in the next ${COMING_DAYS} days`,
    note: events.length ? `Closing Calendar dates from ${us(addDays(qEnd, 1))} to ${us(until)}.` : "",
    cols: [["Date", "date"], ["Deal", "text"], ["What", "text"], ["Purchase or sale", "text"]],
    rows: events.map((e) => [e.date, e.deal, e.label, e.kind === "sale" ? "Sale" : "Purchase"]),
    empty: `The Closing Calendar has no date in the ${COMING_DAYS} days after the quarter end.`,
  });
  return { key: "activity", label: partLabel("activity"), tables: out };
}

// The three added parts of a report, in order. `omit` leaves parts out.
export function reportParts(deals, terms, opts = {}) {
  const omit = new Set(cleanOmit(opts.omit));
  const parts = [];
  if (!omit.has("operations")) parts.push(operationsPart(deals, terms, opts));
  if (!omit.has("debt")) parts.push(debtPart(deals, terms, opts));
  if (!omit.has("activity")) parts.push(activityPart(deals, terms, opts));
  return parts;
}

// One value as the report prints it.
export function partCell(v, unit) {
  if (v == null || v === "") return unit === "text" || unit === "date" ? "" : "—";
  if (unit === "$") return `${v < 0 ? "-" : ""}$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
  if (unit === "psf") return `$${Number(v).toFixed(2)}`;
  if (unit === "%") return `${Number(v).toFixed(1)}%`;
  if (unit === "x") return `${Number(v).toFixed(2)}x`;
  if (unit === "pts") return `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)} pts`;
  if (unit === "n" || unit === "sf") return Math.round(Number(v)).toLocaleString("en-US");
  if (unit === "date") { const [y, m, d] = String(v).slice(0, 10).split("-"); return y && m && d ? `${m}/${d}/${y}` : String(v); }
  return String(v);
}

// The parts as rows of a spreadsheet (raw values, so Excel can add them up).
export function partsXlsx(parts) {
  const rows = [];
  for (const p of parts ?? []) {
    rows.push([], [p.label.toUpperCase()]);
    for (const t of p.tables) {
      rows.push([], [t.title]);
      if (t.note) rows.push([t.note]);
      if (!t.rows.length) { rows.push([t.empty]); continue; }
      rows.push(t.cols.map(([l]) => l), ...t.rows);
      if (t.total) rows.push(t.total);
    }
    if (p.pointer) rows.push([], [p.pointer]);
  }
  return rows;
}

// A report with its three added parts. The report keeps them when it is
// issued, so an issued report prints what it held that day. A report issued
// before 1.2.9 has no parts and prints as it always did.
export function withParts(report, deals, terms, { pipeline = [], valuations = {}, watch = null, omit = [], creditDocs = null } = {}) {
  if (!report) return report;
  const assetId = report.scope === "asset" ? report.assetId : null;
  const held = assetId ? deals : deals.filter((d) => (report.portfolio ?? []).some((x) => x.id === d.id));
  const portfolio = assetId ? [{ id: assetId, name: report.asset?.name, lender: report.debt?.lender, loan: report.debt?.loan, maturity: report.debt?.maturity }] : report.portfolio;
  const parts = reportParts(held, terms, { qEnd: report.qEnd, assetId, pipeline, valuations, portfolio, ltv: report.debt?.ltv ?? null, watch, creditDocs, omit });
  return { ...report, parts, omit: cleanOmit(omit) };
}

// The parts in a PDF: one page (or more) per part. doc and autoTable are
// jsPDF's; clean() strips what the PDF font cannot print.
export function partsPdf(doc, autoTable, parts, { M = 40, grid = {}, clean = (x) => String(x ?? "") } = {}) {
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (const p of parts ?? []) {
    doc.addPage();
    doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(30).text(clean(p.label), M, 46);
    let y = 70;
    for (const tb of p.tables) {
      if (y > H - 100) { doc.addPage(); y = 50; }
      doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(30).text(clean(tb.title), M, y);
      y += 12;
      if (tb.note) {
        const lines = doc.splitTextToSize(clean(tb.note), W - 2 * M);
        doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(90).text(lines, M, y);
        y += lines.length * 10;
      }
      if (!tb.rows.length) {
        doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90).text(clean(tb.empty), M, y + 2);
        y += 24;
        continue;
      }
      const cell = (row) => row.map((v, i) => clean(partCell(v, tb.cols[i][1])));
      autoTable(doc, {
        ...grid, startY: y, styles: { fontSize: 7.5, cellPadding: 2.5 },
        head: [tb.cols.map(([l]) => clean(l))], body: tb.rows.map(cell), ...(tb.total ? { foot: [cell(tb.total)], footStyles: { fillColor: [235, 238, 243], textColor: 30, fontStyle: "bold" }, showFoot: "lastPage" } : {}),
        columnStyles: Object.fromEntries(tb.cols.map(([, u], i) => [i, { halign: u === "text" || u === "date" ? "left" : "right" }])),
      });
      y = doc.lastAutoTable.finalY + 22;
    }
    if (p.pointer) {
      if (y > H - 50) { doc.addPage(); y = 50; }
      doc.setFont("helvetica", "italic").setFontSize(8.5).setTextColor(90).text(doc.splitTextToSize(clean(p.pointer), W - 2 * M), M, y);
    }
  }
  doc.setFont("helvetica", "normal").setTextColor(30);
}
