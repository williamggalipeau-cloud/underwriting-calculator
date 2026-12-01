// 1.1.37: Property Management → Rent Delinquency (user, 11/30). The tab's
// figures against the screens that already show them, the charges, the
// responsible property manager, status and notes, the three accounting
// systems' sample reports, and the sample records the load adds.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
let pass = 0, fail = 0;
const check = (ok, name) => { if (ok) pass++; else { fail++; console.log("FAIL " + name); } };
const near = (a, b, tol = 0.011) => Math.abs(a - b) <= tol;
const src = (f) => fs.readFileSync(`${R}/${f}`, "utf8");

const D = j(R + "/lib/delinquency.js");
const RD = j(R + "/lib/rentDelinquency.js");
const AR = j(R + "/lib/agedRent.js");
const SDQ = j(R + "/lib/sampleDelinquency.js");
const { parseCSV } = j(R + "/lib/fundTerms.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { TAB_GROUPS, DEAL_TABS } = j(R + "/lib/tabs.js");
const { SAMPLE_DATA_VERSION, SAMPLE_FUND_NAME } = j(R + "/lib/samplePortfolio.js");
const T = "2026-11-27";
const f = buildSampleFund({ todayISO: T });
const deals = f.deals;

// ── The tab is first in Property Management, and is a portfolio screen ──
{
  const pm = TAB_GROUPS.find((g) => g.label === "Property Management");
  check(pm.tabs[0].id === "delinquency" && pm.tabs[0].label === "Rent Delinquency" && pm.tabs.length === 5, "Rent Delinquency is the first of Property Management's five tabs");
  check(!DEAL_TABS.has("delinquency"), "it follows the portfolio picker, not one asset");
}

// ── Charges: everything a tenant owes ──
{
  const ct = D.chargeType;
  const want = { rent: ["rent", "RNT", "base rent", "4000 - Rent Income", ""], cam: ["cam", "CAM", "Common Area Maintenance", "opex recovery", "4100 - CAM Reimbursement"], tax: ["tax", "RE Tax", "rtx"], ins: ["ins", "Insurance"], util: ["util", "Water/Sewer", "Electric", "trash"], late: ["late", "Late Fee", "LF", "NSF fee", "interest"], repair: ["repair", "Tenant billback", "damages", "Maintenance chargeback", "work order"], other: ["misc", "ZZ9", "signage"] };
  const off = Object.entries(want).flatMap(([k, codes]) => codes.filter((c) => ct(c) !== k).map((c) => `${c}→${ct(c)} (want ${k})`));
  check(off.length === 0, `each charge code sorts to its type${off.length ? ": " + off.join("; ") : ""}`);
  check(Object.keys(D.CHARGE_TYPES).join() === "rent,cam,tax,ins,util,late,repair,other" && D.CHARGE_TYPES.util === "Utilities" && D.CHARGE_TYPES.late === "Late fees" && D.CHARGE_TYPES.repair === "Repairs billed back", "utilities, late fees and repairs billed back join the list; Other is last");
}

// ── One made-up report, every charge type: the tab's tables ──
const grid = [["Aged Receivables Report as of 10/31/2026"], [],
  ["Property", "Property Name", "Tenant Code", "Tenant", "Unit", "Charge Code", "Current", "0-30", "31-60", "61-90", "91-180", "Over 180", "Prepayments", "Total"],
];
const d1 = deals[0], d2 = deals[1];
const occ = (d) => d.inputs.units.filter((u) => u.leaseStatus === "occupied" && u.tenantName);
const u1 = occ(d1)[0], u1b = occ(d1)[1], u2 = occ(d2)[0];
const row = (p, d, code, u, charge, b) => { const v = [0, b.d30 ?? 0, b.d60 ?? 0, b.d90 ?? 0, b.d180 ?? 0, b.over180 ?? 0, 0]; return [p, d.inputs.propertyName, code, u.tenantName, u.name, charge, ...v, v.reduce((a, x) => a + x, 0)]; };
grid.push(row("P1", d1, "A", u1, "rent", { d30: 1000, d60: 1000, d90: 1000 }), row("P1", d1, "A", u1, "cam", { d30: 150, d90: 150 }), row("P1", d1, "A", u1, "Late Fee", { d30: 50 }), row("P1", d1, "A", u1, "SIGN", { d30: 75 }),
  row("P1", d1, "B", u1b, "Water/Sewer", { d30: 200 }), row("P1", d1, "B", u1b, "RE Tax", { d60: 300 }), row("P1", d1, "B", u1b, "ins", { d30: 40 }),
  row("P2", d2, "C", u2, "rent", { d180: 2000, over180: 500 }), row("P2", d2, "C", u2, "billback", { d30: 250 }));
const parsed = D.parseAgedReport(grid);
const mapping = D.suggestMapping(parsed.rows, deals.map((d) => ({ id: d.id, inputs: d.inputs })), { properties: { P1: d1.id, P2: d2.id } });
const month = (rows, extra = {}) => ({ rows, file: "test.csv", uploadedAt: "2026-11-03T10:00:00.000Z", by: "pat@example.com", ...extra });
const prevRows = D.parseAgedReport([grid[0].map((x) => x.replace("10/31", "9/30")), [], grid[2], row("P1", d1, "A", u1, "rent", { d30: 1000, d60: 1000 }), row("P2", d2, "C", u2, "rent", { d180: 2500 })]);
const delinq = { mapping, months: { [prevRows.asOf]: month(prevRows.rows), [parsed.asOf]: month(parsed.rows, { system: "yardi" }) }, notes: { B: "Old free-text note" } };
const tab = RD.delinquencyTab("Fund X", delinq, deals);
{
  check(parsed.asOf === "2026-10-31" && tab.asOf === "2026-10-31" && tab.prevAsOf === "2026-09-30" && tab.systemLabel === "Yardi Voyager" && tab.by === "pat@example.com" && tab.file === "test.csv", "the tab names the report: its date, system, file and who uploaded it");
  const total = 3000 + 300 + 50 + 75 + 200 + 300 + 40 + 2500 + 250;
  check(near(tab.totals.pastDue, total) && tab.totals.tenants === 3, `past due is every charge of every tenant (${tab.totals.pastDue})`);
  const by = Object.fromEntries(tab.byCharge.map((c) => [c.key, c]));
  check(near(by.rent.pastDue, 5500) && near(by.cam.pastDue, 300) && near(by.tax.pastDue, 300) && near(by.ins.pastDue, 40) && near(by.util.pastDue, 200) && near(by.late.pastDue, 50) && near(by.repair.pastDue, 250) && near(by.other.pastDue, 75), "by charge: each type's past due");
  check(by.other.codes.join() === "SIGN", "a code Baywise does not recognise is Other, shown with its code");
  check(near(tab.byCharge.reduce((s, c) => s + c.pastDue, 0), tab.totals.pastDue) && near(tab.byCharge.reduce((s, c) => s + c.late60, 0), tab.totals.late60), "the charges add up to the totals (past due and 61+ days)");
  check(near(tab.totals.late60, 1000 + 150 + 2500) && tab.totals.late60Tenants === 2 && near(by.cam.late60, 150), "61+ days: the 61–90, 91–180 and over-180 buckets");
  check(near(tab.totals.change, total - 4500), "the change is against the report before it");
  const a = tab.tenants.find((t) => t.tenantCode === "A"), b = tab.tenants.find((t) => t.tenantCode === "B");
  check(near(a.chargeBuckets.rent.d90, 1000) && near(a.chargeBuckets.cam.d30, 150) && near(a.byCharge.late, 50) && near(a.change, 1425) && !a.isNew && b.isNew, "an opened tenant shows each charge by age; a tenant not in the last report is new this month");
  check(near(PASTDUE(a), a.delinquent), "a tenant's buckets add to its past due");
}
function PASTDUE(t) { return D.PAST_DUE.reduce((s, k) => s + t.buckets[k], 0); }

// ── The responsible property manager (user, 11/30) ──
{
  const named = deals.map((d, i) => ({ id: d.id, inputs: { ...d.inputs, propertyManager: i === 0 ? "Jamie Rivera" : "", propertyManagementFirm: i === 0 ? { type: "third", name: "Keystone PM" } : undefined } }));
  const t = RD.delinquencyTab("Fund X", delinq, named);
  check(t.tenants.find((x) => x.tenantCode === "A").manager === "Jamie Rivera, Keystone PM" && t.tenants.find((x) => x.tenantCode === "C").manager === RD.NOT_ASSIGNED, "each tenant carries its asset's property manager and firm; none entered reads Not assigned");
  check(t.byManager.map((m) => m.manager).join("|") === "Jamie Rivera, Keystone PM|Not assigned" && t.byManager[0].tenants === 2 && t.byManager[0].assets === 1, "by manager: Not assigned is last");
  check(near(t.byManager.reduce((s, m) => s + m.pastDue, 0), t.totals.pastDue) && near(t.byManager.reduce((s, m) => s + m.late60, 0), t.totals.late60) && near(t.byManager.reduce((s, m) => s + m.net, 0), t.totals.net), "the managers' subtotals add up to the totals");
  check(RD.filterTenants(t.tenants, { manager: RD.NOT_ASSIGNED }).length === 1 && RD.filterTenants(t.tenants, { charge: "util" }).map((x) => x.tenantCode).join() === "B" && RD.filterTenants(t.tenants, { age: "late60" }).length === 2 && RD.filterTenants(t.tenants, { asset: d2.id }).length === 1 && RD.filterTenants(t.tenants, { status: "" }).length === 3 && RD.filterTenants(t.tenants, { status: "legal" }).length === 0, "the list filters by manager, charge, age, asset and status");
}

// ── Status, next step and dated notes ──
{
  let dq = RD.setStatus(delinq, "A", "contacted", { at: "2026-11-04T09:00:00.000Z", by: "pat@example.com", text: "Called." });
  dq = RD.setStatus(dq, "A", "notice", { at: "2026-11-10T09:00:00.000Z", by: "sam@example.com" });
  dq = RD.addNote(dq, "A", "  Tenant asked for a week.  ", { at: "2026-11-12T09:00:00.000Z", by: "pat@example.com" });
  dq = RD.setNextBy(dq, "A", "2026-12-15");
  const w = RD.workOf(dq, "A");
  check(w.status === "notice" && w.nextBy === "2026-12-15" && w.history.length === 3 && w.history[0].text === "Tenant asked for a week." && w.history[0].by === "pat@example.com", "status, next step and notes are kept, newest note first, each with the day and the person");
  check(RD.entryStatusText(w.history[1]) === "status Contacted → Default notice sent" && RD.entryStatusText(w.history[2]) === "status → Contacted" && RD.entryStatusText(w.history[0]) === "", "a status change reads from → to; a plain note has none");
  check(RD.setStatus(dq, "A", "notice", { at: "x" }) === dq && RD.addNote(dq, "A", "  ", { at: "x" }) === dq && RD.setNextBy(dq, "A", "2026-12-15") === dq, "no change, nothing written");
  check(delinq.work === undefined && dq.months === delinq.months && dq.notes === delinq.notes, "the report and the earlier notes are not touched");
  const old = RD.workOf(dq, "B");
  check(old.history.length === 1 && old.history[0].earlier && old.history[0].text === "Old free-text note" && old.status === "", "the one free-text note a tenant had before 1.1.37 reads as an earlier note");
  check(RD.STATUSES.map((s) => s[1]).join("|") === "No status yet|Contacted|Payment plan|Default notice sent|Legal|Write-off proposed", "the six statuses (the user's answer 1)");
  const dates = RD.delinquencyDates({ "Fund X": { delinquency: dq } }, () => deals);
  check(dates.length === 1 && dates[0].date === "2026-12-15" && dates[0].tab === "delinquency" && dates[0].dealId === d1.id && /next step: .*default notice sent/.test(dates[0].text), "Home's calendar gets each next-step date (the user's answer 2)");
  const gone = { ...dq, months: { ...dq.months, "2026-11-30": month([]) } };
  check(RD.delinquencyDates({ "Fund X": { delinquency: gone } }, () => deals).length === 0 && RD.workOf(gone, "A").history.length === 3, "a tenant no longer past due drops off the calendar and the list; its history is kept");
}

// ── Several portfolios ──
{
  const older = { mapping, months: { "2026-09-30": delinq.months["2026-09-30"] } };
  const r = RD.rollUp([tab, RD.delinquencyTab("Fund Y", older, deals), null]);
  check(r.rows.length === 2 && r.rows[1].stale && !r.rows[0].stale && r.newest === "2026-10-31", "the roll-up lists each portfolio's latest report and marks an older one");
  check(near(r.totals.pastDue, r.rows.reduce((s, x) => s + x.pastDue, 0)) && near(r.totals.late60, r.rows.reduce((s, x) => s + x.late60, 0)) && r.totals.tenants === r.rows.reduce((s, x) => s + x.tenants, 0) && r.tenants.every((t) => t.fund), "its total is the portfolios added up; every tenant names its portfolio");
  check(RD.rollUp([null]).rows.length === 0 && RD.delinquencyTab("Z", {}, deals) === null, "a portfolio with no report has no tab");
}

// ── The three accounting systems' sample reports give the same figures ──
{
  const bare = buildSampleFund({ todayISO: T, docTerms: false }).deals.map((d) => ({ id: d.id, inputs: d.inputs }));
  const read = (file) => { const p = D.parseAgedReport(parseCSV(src(`docs/${file}`))); const m = D.suggestMapping(p.rows, bare, {}); return { p, tab: RD.delinquencyTab("F", { mapping: m, months: { [p.asOf]: { rows: p.rows } } }, bare) }; };
  const y = read("sample-yardi/aged-receivables-2026-10.csv"), m = read("sample-mri/aged-delinquency-2026-10.csv"), a = read("sample-appfolio/aged-receivables-2026-10.csv");
  check(y.p.asOf === "2026-10-31" && m.p.asOf === "2026-10-31" && a.p.asOf === "2026-10-31", "each report's date is read");
  check([y, m, a].every((x) => x.tab.unmapped.length === 0 && x.tab.tenants.every((t) => t.unitId)), "every row finds its asset and unit by itself (codes, or names where the report has no codes)");
  check(near(y.tab.totals.pastDue, m.tab.totals.pastDue) && near(y.tab.totals.pastDue, a.tab.totals.pastDue) && y.tab.totals.pastDue > 40000, `the same past due from Yardi, MRI and AppFolio (${y.tab.totals.pastDue}, ${m.tab.totals.pastDue}, ${a.tab.totals.pastDue})`);
  check(near(y.tab.totals.late60, m.tab.totals.late60) && near(y.tab.totals.late60, a.tab.totals.late60) && near(y.tab.totals.net, a.tab.totals.net) && y.tab.totals.tenants === m.tab.totals.tenants && m.tab.totals.tenants === a.tab.totals.tenants, "and the same 61+ days, net of deposits and tenant count");
  check(["rent", "cam"].every((k) => near(y.tab.byCharge.find((c) => c.key === k).pastDue, a.tab.byCharge.find((c) => c.key === k).pastDue) && near(y.tab.byCharge.find((c) => c.key === k).pastDue, m.tab.byCharge.find((c) => c.key === k).pastDue)), "and the same split between rent and CAM");
  check(m.p.warnings.some((w) => /Over 90 column only/.test(w)) && near(m.tab.totals.buckets.d180, y.tab.totals.buckets.d180 + y.tab.totals.buckets.over180), "a report that stops at 91+ / 120+ days is shown as 91–180, with a warning");
  check(a.p.rows.every((r) => r.tenantCode.includes(" · ")) && a.p.rows.length === 6, "AppFolio's report has no tenant code: the property, unit and tenant stand in; its Total row is skipped");
  check(D.systemLabel("mri") === "MRI" && D.systemLabel(undefined) === "Yardi Voyager" && Object.keys(D.SYSTEMS).join() === "yardi,mri,appfolio,other", "the four accounting systems; an upload from before 1.1.37 reads as Yardi");
}

// ── Other: a layout Baywise does not know, matched by hand ──
{
  const g = [["Receivables"], ["as of 10/31/2026"], ["Bldg", "Who", "Space", "What", "Under 30", "Month 2", "Month 3", "Older", "Sum"], ["North", "Acme Co", "A1", "rent", 100, 50, 25, 10, 185], ["Grand Total", "", "", "", 100, 50, 25, 10, 185]];
  let threw = false; try { D.parseAgedReport(g); } catch { threw = true; }
  check(threw && D.likelyHeader(g) === 2, "an unknown layout is not guessed at; its header row is found for matching");
  const p = D.parseAgedReport(g, { headerIndex: 2, columnMap: { property: "Bldg", tenant: "Who", unit: "Space", charge: "What", d30: "Under 30", d60: "Month 2", d90: "Month 3", over90: "Older", total: "Sum" } });
  check(p.rows.length === 1 && p.rows[0].d30 === 100 && p.rows[0].d60 === 50 && p.rows[0].d90 === 25 && p.rows[0].d180 === 10 && p.rows[0].tenantCode === "North · A1 · Acme Co" && p.asOf === "2026-10-31", "with the columns matched it reads; the total row is skipped");
  check(D.REPORT_FIELDS.map((x) => x[0]).includes("over90") && D.REPORT_FIELDS.length === 15, "the matching form offers every field");
}

// ── The Rent Roll's line and the other screens: one data set ──
{
  const terms = { delinquency: f.credit.delinquency };
  const t = RD.delinquencyTab(SAMPLE_FUND_NAME, terms.delinquency, deals);
  const aged = AR.agedRent(terms.delinquency, deals);
  const agg = D.aggregate(terms.delinquency.months[t.asOf], terms.delinquency.mapping, deals);
  check(near(t.totals.pastDue, aged.fund.pastDue) && near(t.totals.net, aged.fund.net) && near(t.totals.late60, aged.late60.amount) && t.totals.late60Tenants === aged.late60.tenants && near(t.totals.change, aged.fund.change), `the tab ties to the Risk Report's Aged Rent: past due ${t.totals.pastDue}, net, 61+ days and the change`);
  check(near(t.totals.pastDue, agg.fund.delinquent) && t.totals.tenants === agg.fund.tenantsDelinquent && near(t.totals.net, agg.fund.netOfDeposits), "and to the Portfolio Return card (the same aggregate)");
  check(D.PAST_DUE.every((k) => near(t.totals.buckets[k], agg.fund.buckets[k])), "bucket by bucket");
  const lines = deals.map((d) => RD.assetLine(terms.delinquency, deals, d.id));
  check(near(lines.reduce((s, l) => s + l.pastDue, 0), t.totals.pastDue) && lines.reduce((s, l) => s + l.tenants, 0) === t.totals.tenants && near(lines.reduce((s, l) => s + l.late60, 0), t.totals.late60), "the Rent Roll's lines, asset by asset, add up to the tab");
  check(RD.assetLine({}, deals, deals[0].id) === null, "no report, no line");
  const by = Object.fromEntries(t.byCharge.map((c) => [c.key, c.pastDue]));
  check(by.cam > 0 && by.late > 0 && near(by.rent + by.cam + by.late, t.totals.pastDue), `the sample fund has CAM and a late fee past due as well as rent (${by.rent}, ${by.cam}, ${by.late})`);
  const rows = RD.delinquencyRows(t);
  check(rows.some((r) => r[0] === "Past due, all charges" && near(r[1], t.totals.pastDue)) && rows.filter((r) => r[0] === SAMPLE_FUND_NAME).length === t.tenants.length && rows.some((r) => r.includes("Property manager")), "the Excel export carries the totals, the manager and every tenant");
}

// ── The sample records the load adds (version 20) ──
{
  const terms = { delinquency: f.credit.delinquency };
  const next = SDQ.withSampleDelinquencyWork(SAMPLE_FUND_NAME, terms, deals, { todayISO: T });
  const t = RD.delinquencyTab(SAMPLE_FUND_NAME, next.delinquency, deals);
  check(SAMPLE_DATA_VERSION === 28, "sample data version 28 (1.2.11 raised it)");
  check(t.tenants.length >= 3 && t.tenants.every((x) => x.work.status && /^\d{4}-\d{2}-\d{2}$/.test(x.work.nextBy) && x.work.nextBy > T && x.work.history.length >= 1 && x.work.history.every((e) => e.by === SDQ.SAMPLE_DELINQUENCY_BY && e.at.slice(0, 10) <= T)), "every tenant past due gets a status, a next step ahead of today and dated notes marked sample");
  check(t.tenants.every((x) => x.work.status === SDQ.sampleStatusFor(x)) && new Set(t.tenants.map((x) => x.work.status)).size >= 2, "the status follows how old the balance is");
  check(t.tenants.every((x) => x.work.history.some((e) => e.text.includes(`$${Math.round(x.delinquent).toLocaleString("en-US")}`) || e.text.includes(`$${Math.round(x.netOfDeposit).toLocaleString("en-US")}`))), "a sample note's amount is the tenant's own past due (no figure of its own)");
  check(next.delinquency.months === terms.delinquency.months && next.delinquency.mapping === terms.delinquency.mapping, "only the work is added: the reports and the mapping are untouched");
  check(SDQ.withSampleDelinquencyWork(SAMPLE_FUND_NAME, next, deals, { todayISO: T }) === next, "run again, nothing changes");
  const code = t.tenants[0].tenantCode;
  const mine = { delinquency: RD.addNote(terms.delinquency, code, "My own note", { at: "2026-11-20T10:00:00.000Z", by: "pat@example.com" }) };
  const kept = SDQ.withSampleDelinquencyWork(SAMPLE_FUND_NAME, mine, deals, { todayISO: T });
  check(RD.workOf(kept.delinquency, code).history.length === 1 && RD.workOf(kept.delinquency, code).status === "", "a tenant someone has already worked is left alone");
  check(SDQ.withSampleDelinquencyWork("X", { delinquency: {} }, deals, { todayISO: T }).delinquency.work === undefined, "a portfolio with no report gets nothing");
  const page = src("app/page.jsx");
  check(/if \(fromVersion < 20\) \{[\s\S]{0,400}withSampleDelinquencyWork\(SAMPLE_FUND_NAME, mf,/.test(page) && /venRecords\[n\] = withSampleDelinquencyWork\(n, venRecords\[n\]/.test(page), "the load adds it by itself, once, to Model Fund I and the two other sample portfolios");
}

// ── Wiring ──
{
  const page = src("app/page.jsx"), roll = src("components/Delinquency.jsx"), tabc = src("components/RentDelinquency.jsx"), home = src("lib/home.js");
  check(/activeTab === "delinquency" && \(\s*<RentDelinquency/.test(page) && /funds=\{viewFunds\}/.test(page), "the tab shows the portfolios in view");
  check(/onOpen=\{\(\) => goTab\("delinquency"\)\}/.test(page) && /data-testid="delinquency-line"/.test(roll) && /<DelinquencyUpload/.test(roll) && /<DelinquencyUpload/.test(tabc), "the Rent Roll keeps a summary line, a link and the same upload (the user's answers 2 and 5)");
  check(!/Default and cure|delinquency-tenants|delinquency-assets/.test(roll), "the Rent Roll no longer carries the tenant and asset tables");
  check(/path: \["funds", fundName, "delinquency", "work", \.\.\.\(log\.key \?\? \[\]\)\]/.test(page) && /key: \[t\.tenantCode, log\.field\]/.test(tabc) && /area: "Rent delinquency"/.test(page), "a status, next step or note is logged as its own change-log line");
  check(/const waiting = auditSource\.current\?\.label === "Rent Delinquency" \? auditSource\.current\.entries : \[\];/.test(page) && /entries: \[\.\.\.waiting, entry\]/.test(page), "edits made one after another are each logged (the lines not yet written are added to, not replaced)");
  check(/tabs: \["delinquency", "taxes", "insurance", "condition", "contracts"\]/.test(home) && /"Rent past due"/.test(home) && /delinquencyDates\(funds/.test(home), "Home's Property Management card leads with it and the calendar reads the next steps");
  check(/data-testid="dq-manager"/.test(tabc) && /data-testid="dq-bymanager"/.test(tabc) && /data-testid="dq-filter-manager"/.test(tabc) && /data-testid="dq-detail-manager"/.test(tabc), "the property manager is on every row, in the opened tenant, in a filter and in a subtotal");
  check(!/canEdit=\{[^}]*role/.test(page.slice(page.indexOf("<RentDelinquency"), page.indexOf("<RentDelinquency") + 600)), "no access rule of its own: today's edit rights apply (the user's answer 6: defined in a later release)");
}

console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
