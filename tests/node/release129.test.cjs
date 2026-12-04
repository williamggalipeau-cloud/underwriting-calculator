// 1.2.9: one Reports screen; the Performance Report's four parts (Performance, Operations, Debt and risk,
// Activity); the Custom Report; issued reports and custom report runs listed in the Library.
// Every figure in a part or in a custom report is checked against the function its own screen uses.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.5) => a != null && b != null && Math.abs(a - b) <= tol;
const sum = (xs) => xs.reduce((s, x) => s + (Number(x) || 0), 0);

const T = "2026-11-27", Q = "2026-09-30";
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const SP = j(R + "/lib/samplePortfolio.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const SFD = j(R + "/lib/sampleFundData.js");
const RP = j(R + "/lib/reportParts.js"), QR = j(R + "/lib/quarterlyReport.js"), AR = j(R + "/lib/assetReport.js"), CR = j(R + "/lib/customReport.js"), RF = j(R + "/lib/reportFiles.js");
const f = buildSampleFund({ todayISO: T });
const deals = f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));
const terms0 = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: SP.SAMPLE_FUND_NAME, targetEquity: SP.SAMPLE_FUND_COMMITMENTS, ...f.termsPatch, delinquency: f.credit.delinquency };
const terms = { ...terms0, ...SFD.sampleFundData(f.deals, terms0, { todayISO: T, valuations: f.valuations }) };
const pipeline = j(R + "/lib/samplePipeline.js").samplePipelineDeals(T);
const rep = QR.buildQuarterlyReport(deals, terms, f.valuations, { qEnd: Q, todayISO: T });
const held = deals.filter((d) => rep.portfolio.some((x) => x.id === d.id));
const watch = [{ name: rep.portfolio[0].name, score: 2, reasons: ["A reason", "Another"] }];
const full = RP.withParts(rep, deals, terms, { pipeline, valuations: f.valuations, watch });
const part = (r, k) => r.parts.find((p) => p.key === k);
const table = (r, p, k) => part(r, p)?.tables.find((t) => t.key === k);
const col = (t, label) => t.cols.findIndex(([l]) => l === label);

// ── The parts ──
check(RP.REPORT_PARTS.map(([, l]) => l).join() === "Performance,Operations,Debt and risk,Activity" && RP.OPTIONAL_PARTS.join() === "operations,debt,activity", "the four parts, in the order chosen; Performance is never left out");
check(full.parts.map((p) => p.key).join() === "operations,debt,activity" && full.portfolio === rep.portfolio && full.returns === rep.returns && full.omit.length === 0, "a report gains the three added parts and keeps everything it held");
check(RP.quarterStart(Q) === "2026-07-01" && RP.quarterStart("2026-12-31") === "2026-10-01" && RP.quarterStart("2026-03-31") === "2026-01-01", "a quarter starts on its first day");
{
  // Operations: each table against its own screen's function.
  const av = j(R + "/lib/home.js").availableUnits(held, { todayISO: Q }), t = table(full, "operations", "available");
  check(t.rows.length === av.rows.length && t.rows.length > 0 && near(t.total[col(t, "SF")], av.sf) && near(sum(t.rows.map((r) => r[col(t, "SF")])), av.sf), `able to lease at the quarter end is Active Leasing's list (${t.rows.length} units, ${av.sf} SF)`);
  check(t.rows.every((r, i) => i === 0 || (t.rows[i - 1][col(t, "Days vacant")] ?? 0) >= (r[col(t, "Days vacant")] ?? 0)), "longest vacant first");
  const L = j(R + "/lib/leasing.js"), active = L.allProspects(held).filter((x) => L.ACTIVE_PROSPECT_STAGES.includes(x.p.stage)), tp = table(full, "operations", "prospects");
  check(tp.total[1] === active.length && sum(tp.rows.map((r) => r[1])) === active.length && active.length > 0, `prospects in process by stage add up to Active Leasing's (${active.length})`);
  const RD = j(R + "/lib/rentDelinquency.js"), dq = RD.delinquencyTab(terms.name, terms.delinquency, deals, { month: Q }), td = table(full, "operations", "delinquency");
  check(near(td.total[1], dq.totals.pastDue) && near(sum(td.rows.map((r) => r[1])), dq.totals.pastDue) && dq.totals.pastDue > 0, `rent past due by age adds up to Rent Delinquency's total ($${dq.totals.pastDue})`);
  check(/Each tenant is in the Risk Report/.test(td.note) && td.cols.length === 2, "the Performance Report gives rent past due by age only; each tenant is in the Risk Report");
  const CP = j(R + "/lib/capitalProjects.js"), all = held.flatMap((d) => CP.capitalRows(d.inputs, d.inputs.businessPlan?.revisions?.at(-1)?.plan, d.inputs.businessPlan)), tc = table(full, "operations", "capital");
  check(tc.rows.length === all.length && near(tc.total[col(tc, "Budget")], sum(all.map((x) => Number(x.budget)))) && near(tc.total[col(tc, "Spent")], sum(all.map((x) => x.spent))) && all.length > 0, `capital projects: every project, with Capital Projects' budget and spent (${all.length} projects)`);
  // A lease that starts in the quarter is listed.
  const d0 = held[0], u0 = d0.inputs.units[0];
  const withLease = held.map((d) => (d === d0 ? { ...d, inputs: { ...d.inputs, units: d.inputs.units.map((u) => (u === u0 ? { ...u, laterLeases: [{ id: "l1", kind: "renewal", tenantName: "Placeholder Tenant", start: "2026-08-01", end: "2029-07-31", rentPSF: 21.5 }, { id: "l2", kind: "new", tenantName: "Later Tenant", start: "2029-10-01", end: "2032-09-30", rentPSF: 25 }] } : u)) } } : d));
  const ts = RP.operationsPart(withLease, terms, { qEnd: Q }).tables.find((x) => x.key === "signed");
  // 1.3.3.5.2.1 (E44): the sample fund's own renewals in the quarter are Airport Flex Park 001 (7/31/2026) and Route 9
  // Small Bay 001 (9/17/2026). Here Airport Flex Park 001's leases are replaced by the two below.
  const tsT = (k) => ts.rows.filter((r) => r[col(ts, "Tenant")] === k);
  check(ts.rows.length === 2 && tsT("Placeholder Tenant").length === 1 && tsT("Placeholder Tenant")[0][col(ts, "Kind")] === "Renewal" && tsT("Placeholder Tenant")[0][col(ts, "Rent PSF")] === 21.5 && !tsT("Later Tenant").length && tsT("Pinnacle Electronics").length === 1 && /2 leases: 2 renewals, 0 new/.test(ts.note), "a renewal starting in the quarter is listed; one starting later is not");
  const sq = table(full, "operations", "signed");
  check(sq.rows.length === 2 && sq.rows.map((r) => `${r[col(sq, "Asset")]} ${r[col(sq, "Unit")]} ${r[col(sq, "Starts")]}`).join() === "Airport Flex Park 001 2026-07-31,Route 9 Small Bay 001 2026-09-17" && /2 leases: 2 renewals, 0 new\. 4,300 SF/.test(sq.note), "the sample fund's renewals in the quarter: Airport Flex Park 001 and Route 9 Small Bay 001 (2,000 + 2,300 = 4,300 SF)");
  const q2 = RP.operationsPart(held, terms, { qEnd: "2026-06-30" }).tables.find((x) => x.key === "signed");
  check(q2.rows.length === 0 && /No renewal or new lease/.test(q2.empty), "a table with nothing to show says so in words (the second quarter of 2026)");
}
{
  // Debt and risk: the short summary, pointing to the Risk Report.
  const t = table(full, "debt", "loans");
  check(near(t.total[col(t, "Loan")], rep.debt.total) && t.rows.length === rep.portfolio.filter((x) => x.loan > 0).length && t.note.includes(`${rep.debt.ltv.toFixed(1)}% of value`), `loans and maturities: the report's own loans and loan to value ($${Math.round(rep.debt.total)}, ${rep.debt.ltv.toFixed(1)}%)`);
  check(t.rows.every((r, i) => i === 0 || String(t.rows[i - 1][3]) <= String(r[3])), "earliest maturity first");
  const w = table(full, "debt", "watch");
  check(w.rows.length === 1 && w.rows[0][1] === 2 && w.rows[0][2] === "A reason; Another", "the watch list is the Risk Report's, as handed in");
  check(/The detail is in the Risk Report: recourse and crossed loans, the stress test, tenant credit and rent past due by tenant\./.test(part(full, "debt").pointer), "it points to the Risk Report for the detail");
  check(!RP.withParts(rep, deals, terms, { pipeline, watch: null }).parts.find((p) => p.key === "debt").tables.some((x) => x.key === "watch"), "a reader who may not see the Risk Report gets no watch list");
}
{
  // Activity.
  const FT = j(R + "/lib/fundTimeline.js"), bought = held.filter((d) => { const a = FT.acquisitionDate(d, terms); return a >= "2026-07-01" && a <= Q; }), t = table(full, "activity", "purchases");
  check(t.rows.length === bought.length && bought.length > 0 && near(t.total[col(t, "Price")], sum(bought.map((d) => d.inputs.purchasePrice))), `purchases closed in the quarter: ${bought.length}, at their purchase prices`);
  const tp = table(full, "activity", "pipeline");
  check(tp.rows.length === pipeline.filter((r) => ["loi", "psa"].includes(r.stage)).length && tp.rows.length > 0, "purchases in process: the Pipeline deals with an LOI or under contract");
  const D = j(R + "/lib/dispositions.js"), going = D.allSales(held).filter((x) => D.ACTIVE_SALE_STAGES.includes(x.sale.stage)), tsl = table(full, "activity", "selling");
  check(tsl.rows.length === going.length && going.length > 0, `sales in process: Assets for Sale's (${going.length})`);
  const CC = j(R + "/lib/closingCalendar.js"), until = CC.addDays(Q, RP.COMING_DAYS), tc = table(full, "activity", "coming");
  check(RP.COMING_DAYS === 90 && tc.rows.length > 0 && tc.rows.every((r) => r[0] > Q && r[0] <= until), `coming next: Closing Calendar dates in the 90 days after the quarter end only (${tc.rows.length})`);
  // A sale closed in the quarter shows with the Track Record's result.
  const d0 = held[0];
  const sold = held.map((d) => (d === d0 ? { ...d, inputs: D.closeSale({ ...d.inputs, dispositions: [{ ...D.makeSale(), id: "s1" }] }, "s1", { date: "2026-09-15", price: 9_000_000 }) } : d));
  const sameIrr = (cell, irr) => (irr == null ? cell == null || cell === "" : near(cell, irr, 1e-6));
  const tr = D.trackRecord(sold, f.valuations)[0], tsd = RP.activityPart(sold, terms, { qEnd: Q, valuations: f.valuations }).tables.find((x) => x.key === "sold");
  check(tsd.rows.length === 1 && tsd.rows[0][col(tsd, "Price")] === 9_000_000 && sameIrr(tsd.rows[0][col(tsd, "IRR")], tr.irr) && near(tsd.rows[0][col(tsd, "Multiple")], tr.multiple, 1e-9) && near(tsd.rows[0][col(tsd, "Net proceeds")], tr.netProceeds), "a sale closed in the quarter carries the Track Record's price, proceeds, multiple and IRR (none when held under a year)");
  // 1.3.3.5.2 (E61): this asset is sold under a year after its purchase, where Track Record gives no IRR ("n/m");
  // the report must then show none either. Sold a year later, both show the same IRR.
  const sold2 = held.map((d) => (d === d0 ? { ...d, inputs: D.closeSale({ ...d.inputs, dispositions: [{ ...D.makeSale(), id: "s1" }] }, "s1", { date: "2027-09-15", price: 9_000_000 }) } : d));
  const tr2 = D.trackRecord(sold2, f.valuations)[0], tsd2 = RP.activityPart(sold2, terms, { qEnd: "2027-09-30", valuations: f.valuations }).tables.find((x) => x.key === "sold");
  check(tr.underOneYear === true && tr.irr === null && tr2.irr != null && tsd2.rows.length === 1 && near(tsd2.rows[0][col(tsd2, "IRR")], tr2.irr, 1e-6), "held under a year: no IRR; held over a year: the report's IRR is Track Record's");
  // An IC memo made in the quarter.
  const withMemo = pipeline.map((r, i) => (i === 0 ? { ...r, icMemos: [{ id: "m1", type: "prelim_acq", status: "issued", createdAt: "2026-08-10T10:00:00Z", issuedAt: "2026-08-12T10:00:00Z", decision: { result: "approved", date: "2026-08-20" } }, { id: "m2", type: "final_acq", status: "draft", createdAt: "2026-11-02T10:00:00Z" }] } : r));
  const tm = RP.activityPart(held, terms, { qEnd: Q, pipeline: withMemo }).tables.find((x) => x.key === "memos");
  check(tm.rows.length === 1 && tm.rows[0][2] === "Issued" && tm.rows[0][4] === "Approved", "an IC memo issued in the quarter is listed with its decision; one made later is not");
}
{
  // Leaving parts out.
  const less = RP.withParts(rep, deals, terms, { pipeline, omit: ["activity", "performance", "nonsense"] });
  check(less.parts.map((p) => p.key).join() === "operations,debt" && less.omit.join() === "activity", "a part can be left out; Performance cannot");
  const x = QR.reportXlsx(full), xl = QR.reportXlsx(less), flat = (rows) => rows.map((r) => r[0]);
  check(flat(x).includes("OPERATIONS") && flat(x).includes("ACTIVITY") && flat(x).includes("Capital projects") && !flat(xl).includes("ACTIVITY") && flat(xl).includes("OPERATIONS"), "the Excel file holds the parts, less any left out");
  check(/Performance Report/.test(x[0][0]) && !/internal|quarterly/i.test(x[0][0]), "the Excel file is headed Performance Report");
  const bare = QR.reportXlsx(rep);
  check(!flat(bare).includes("OPERATIONS") && bare.length < x.length, "a report issued before 1.2.9 (no parts) prints as it always did");
}
{
  // One asset.
  const id = held[2].id, ar = AR.buildAssetReport(deals, terms, f.valuations, { assetId: id, qEnd: Q, todayISO: T }), fa = RP.withParts(ar, deals, terms, { pipeline, valuations: f.valuations });
  check(fa.parts.length === 3 && table(fa, "operations", "available").cols[0][0] === "Unit", "an asset's report has the same parts, without the Asset column");
  const LH = j(R + "/lib/leaseHistory.js"), units = LH.unitsToday(held[2].inputs, Q), rr = table(fa, "operations", "rentroll");
  check(rr.rows.length === units.length && near(rr.total[2], sum(units.map((u) => u.squareFeet))) && rr.rows.filter((r) => r[1] === "Vacant").length === ar.operations.vacantUnits, `the rent roll at the quarter end: every unit, vacant ones marked, as the report counts them (${units.length} units, ${ar.operations.vacantUnits} vacant)`);
  const td = table(fa, "operations", "delinquency");
  check(td.cols[0][0] === "Tenant" && td.rows.length === 1 && td.rows[0].at(-1) === 5282, "an asset's rent past due is by tenant");
  const rc = table(fa, "debt", "recourse"), LR = j(R + "/lib/loanRecourse.js").recourseOf(held[2], { deals, loanAmount: ar.debt.loan });
  check(rc.rows[0][0] === "Recourse" && rc.rows[0][1].startsWith(LR.label) && rc.rows.some((r) => r[0] === "Crossed with"), `its loan's recourse is the Debt tab's (${LR.label})`);
  check(table(fa, "debt", "credit").rows.every((r) => ["Weak", "Watch"].includes(r[2])) && !part(fa, "activity").tables.some((t) => ["purchases", "pipeline"].includes(t.key)), "tenant credit to watch; no Pipeline or purchases table on an asset");
  check(AR.assetReportXlsx(fa).some((r) => r[0] === "Rent roll at the quarter end") && /Performance Report/.test(AR.assetReportXlsx(fa)[0][0]), "the asset's Excel file holds the parts");
}
check(RP.partCell(1234.5, "$") === "$1,235" && RP.partCell(-5, "$") === "-$5" && RP.partCell(12.345, "psf") === "$12.35" && RP.partCell(7.26, "%") === "7.3%" && RP.partCell(1.234, "x") === "1.23x" && RP.partCell(-1.5, "pts") === "-1.50 pts" && RP.partCell("2026-09-30", "date") === "09/30/2026" && RP.partCell(null, "$") === "—" && RP.partCell("", "text") === "", "figures print in one way everywhere");

// ── The Custom Report ──
check(CR.CUSTOM_MEASURES.length === 12 && CR.DEFAULT_MEASURES.every((k) => CR.measureOf(k)) && CR.measureOf("nope") === null, "twelve measures, each read from its own screen's function");
check(CR.periodQuarters(Q, 4).join() === "2025-12-31,2026-03-31,2026-06-30,2026-09-30" && CR.periodQuarters(Q, 1).join() === Q && CR.periodQuarters(Q, 99).length === CR.MAX_QUARTERS, "a period is whole quarters ending at the quarter chosen");
{
  const all = CR.CUSTOM_MEASURES.map((m) => m[0]);
  const r = CR.buildCustomReport(deals, terms, f.valuations, { quarters: 4, measures: all, chart: "value" }, { to: Q, todayISO: T });
  check(r.rows.length === rep.portfolio.length && r.periodLabel === "2025 Q4 to 2026 Q3" && r.allAssets, `one row per asset owned at the end of the period (${r.rows.length})`);
  check(r.rows.every((x) => { const p = rep.portfolio.find((y) => y.id === x.id); return p && near(x.values.value, p.value) && near(x.values.loan, p.loan) && near(x.values.occupancy, p.occupancy, 1e-6) && (x.values.noi == null ? p.noiActual == null : near(x.values.noi, p.noiActual)); }), "each asset's value, loan, occupancy and NOI are the Performance Report's");
  check(near(r.total.value, sum(rep.portfolio.map((x) => x.value))) && near(r.total.loan, rep.debt.total) && near(r.total.ltv, rep.debt.ltv, 1e-6) && near(r.total.occupancy, QR.occupancyOf(rep), 1e-6), `the total row ties to the Performance Report: value, loans, loan to value ${r.total.ltv.toFixed(1)}%, occupancy ${r.total.occupancy.toFixed(1)}%`);
  check(r.total.irr === null && r.total.multiple === null && r.total.vsUw === null, "a return has no total");
  const RD = j(R + "/lib/rentDelinquency.js").delinquencyTab(terms.name, terms.delinquency, deals, { month: Q });
  check(near(r.total.pastDue, RD.totals.pastDue), "rent past due adds up to Rent Delinquency's total");
  const V = j(R + "/lib/valuations.js").fundValuation(deals, f.valuations, terms, { todayISO: T }), a0 = V.assets.find((a) => a.id === r.rows[0].id), end = a0.byQuarter.get(Q), bef = a0.byQuarter.get("2025-09-30");
  check(near(r.rows[0].values.called, end.contrib - (bef?.contrib ?? 0)) && near(r.rows[0].values.distributions, end.dist - (bef?.dist ?? 0)) && near(r.rows[0].values.multiple, end.tvpi, 1e-9), "capital called and distributions are what moved during the period; the multiple is the valuation's");
  check(r.chart.key === "value" && r.chart.bars.length === r.rows.length && r.chart.bars.every((b, i) => b.value === r.rows[i].values.value), "the chart is one measure, a bar per asset, from the same figures");
  const two = CR.buildCustomReport(deals, terms, f.valuations, { assetIds: [r.rows[0].id, r.rows[1].id], quarters: 1, measures: ["value", "irr"], chart: "nope" }, { to: Q, todayISO: T });
  check(two.rows.length === 2 && !two.allAssets && two.periodLabel === "2026 Q3" && two.chart.key === "value" && near(two.total.value, two.rows[0].values.value + two.rows[1].values.value), "chosen assets only; one quarter; the chart falls back to the first measure");
  const t = CR.customTable(r), x = CR.customXlsx(r, "My report");
  check(t.cols.length === 13 && t.rows.length === r.rows.length && t.total[0] === `Total (${r.rows.length} assets)` && x[0][0].includes("My report") && x.some((row) => row[0] === "Measure"), "the table and the Excel file: a row per asset, the total, and what each measure is");
  // Saving, running again, filing.
  let rp = CR.saveCustom({ issued: [{ id: "keep" }] }, { quarters: 4, measures: ["value", "irr"], chart: "irr" }, { name: "  Returns  ", by: "a@example.com", at: "2026-11-27T10:00:00.000Z" });
  check(rp.custom.length === 1 && rp.custom[0].name === "Returns" && rp.custom[0].assetIds === null && rp.custom[0].quarters === 4 && rp.issued[0].id === "keep", "saving keeps the assets, the length of the period, the measures and the chart, and nothing else changes");
  check(CR.saveCustom(rp, {}, { name: "  " }) === rp && CR.saveCustom(rp, { quarters: 2, measures: ["value"] }, { name: "Returns" }).custom.length === 1 && CR.saveCustom(rp, { quarters: 2, measures: ["value"] }, { name: "Returns" }).custom[0].quarters === 2, "a report needs a name; saving under the same name replaces it");
  const saved = rp.custom[0], res = CR.buildCustomReport(deals, terms, f.valuations, saved, { to: Q, todayISO: T });
  rp = CR.fileCustomRun(rp, saved, res, { by: "a@example.com", at: "2026-11-27T10:05:00.000Z" });
  rp = CR.fileCustomRun(rp, saved, res, { by: "a@example.com", at: "2026-11-28T10:05:00.000Z" });
  check(rp.customRuns.length === 2 && rp.customRuns[1].v === 2 && rp.customRuns[0].result.total.value === res.total.value && rp.customRuns[0].result !== res, "each run is filed with who and when, as its own copy; a second run for the same quarter is version 2");
  const gone = CR.removeCustom(rp, saved.id);
  check(gone.custom.length === 0 && gone.customRuns.length === 2, "removing a saved report keeps the runs already filed");
  // The Library's list.
  const files = RF.reportFiles({ "Fund A": { reports: { ...rp, issued: [{ id: "rep-1", v: 1, quarter: "2026-Q3", kind: "internal", at: "2026-10-20T10:00:00Z", by: "b@example.com", report: { qEnd: Q, quarterLabel: "2026 Q3" } }, { id: "rep-2", v: 1, quarter: "2026-Q3", kind: "internal", assetId: "d1", assetName: "An Asset", at: "2026-10-21T10:00:00Z", report: { qEnd: Q, quarterLabel: "2026 Q3" } }], riskIssued: [{ id: "risk-1", v: 1, asOf: Q, at: "2026-10-22T10:00:00Z" }] } }, "Fund B": { reports: {} } });
  check(files.length === 5 && files[0].kind === "custom" && files.filter((x) => x.kind === "performance").length === 2 && files.find((x) => x.kind === "risk").title === "Risk Report" && files.find((x) => x.target.assetId === "d1").name === "An Asset", "the Library lists issued Performance and Risk Reports and filed custom runs, newest first");
  check(files.find((x) => x.kind === "custom").target.runId === rp.customRuns[1].id && files.every((x) => x.target.fund === "Fund A") && RF.reportFiles({ "Fund A": { reports: rp } }, { fund: "Fund B" }).length === 0, "each row opens on its portfolio, report, quarter and run");
}

// ── Sample data (version 27), made by the Custom Report's own functions ──
{
  const rp = terms.reports;
  check(SP.SAMPLE_DATA_VERSION >= 27 && rp.custom.length === 2 && rp.custom.map((x) => x.name).join("|") === SFD.SAMPLE_CUSTOM_REPORTS.join("|") && rp.customRuns.length === 1 && rp.issued.length >= 1, "sample data version 27: two saved custom reports and one filed run, beside the issued report the fund had");
  const run = rp.customRuns[0], again = CR.buildCustomReport(deals, terms, f.valuations, rp.custom[0], { to: run.result.to, todayISO: T });
  check(run.by === SFD.SAMPLE_FUND_DATA_BY && JSON.stringify(run.result.rows) === JSON.stringify(JSON.parse(JSON.stringify(again.rows))) && near(run.result.total.value, again.total.value), "the sample run is what the Custom Report gives for the fund as it is; no figure of its own");
  const twice = SFD.sampleFundData(f.deals, terms, { todayISO: T, valuations: f.valuations });
  check(!twice.reports, "a second load adds nothing");
  const own = SFD.sampleFundData(f.deals, { ...terms, reports: { ...terms.reports, custom: [{ id: "mine", name: "Mine", measures: ["value"], quarters: 1 }], customRuns: [] } }, { todayISO: T, valuations: f.valuations });
  check(!own.reports, "a fund with a saved custom report of its own is left alone");
}

// ── The screen and the wiring ──
{
  const rs = read("components/Reports.jsx"), pg = read("app/page.jsx"), cp = read("components/CloudPanel.jsx");
  check(!/role="tablist"/.test(rs) && /data-testid="report-kind"/.test(rs) && /<option value="performance">Performance Report<\/option>/.test(rs) && /<option value="risk">Risk Report<\/option>/.test(rs) && /<option value="custom">Custom Report<\/option>/.test(rs), "one Reports screen with no inner tabs: choose Performance Report, Risk Report or Custom Report");
  check(!/Risk report \(internal\)|Quarterly report"/.test(rs) && /risk-pointer/.test(read("components/RiskReport.jsx")), "no “(internal)” in a report's name; the Risk Report points back to the Performance Report");
  check(/report-shelf/.test(rs) && /<ReportFiles rows=\{reportFiles\(viewFunds\)\} onOpen=\{openReport\}/.test(pg) && /pipelineRows=\{pipeline\?\.deals \?\? \[\]\}/.test(pg), "issued reports and custom runs are listed under the report and in the Document Library");
  check(/partsPdf\(doc, autoTable, r\.parts/.test(read("lib/quarterlyReportPdf.js")) && /partsPdf\(doc, autoTable, r\.parts/.test(read("lib/assetReportPdf.js")), "both PDFs print the parts");
  check(!/go\("signup"\)/.test(cp) && /Need an account\? Ask your firm&apos;s Admin\./.test(cp), "the sign-in form no longer offers Create an account (new sign-ups are off)");
  const v = j(R + "/lib/version.js").APP_VERSION;
  check(v === require(R + "/package.json").version && v.localeCompare("1.2.9", undefined, { numeric: true }) >= 0, "version 1.2.9 or later, the same in lib/version.js and package.json");
}

console.log(`release129: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
