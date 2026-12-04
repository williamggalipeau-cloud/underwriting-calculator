// W2. The third review of 1.3.3.5.1: four fixes of the second review had no check that fails when the fix is taken
// out. Each is checked here against something worked beside the function (a day-by-day scan, a hand-built case).
process.env.TZ = "America/Los_Angeles"; // the owner's time: an evening there is the next day in UTC
const { lib, ok, done, firm, TODAY } = require("./_e.cjs");
const { prCapital } = require("./_cap.cjs");
const F = firm();

// 1. Tenant credit at a past date (lib/creditReview.js creditRows).
const CR = lib("creditReview");
const d0 = F.raw.find((d) => d.inputs.fundName === F.MF && d.inputs.acquisitionDate <= "2026-09-30");
const u0 = d0.inputs.units.find((u) => u.leaseStatus === "occupied" && u.tenantName);
const withCredit = (credit) => [{ ...d0, inputs: { ...d0.inputs, units: d0.inputs.units.map((u) => (u.id === u0.id ? { ...u, credit } : u)) } }];
const row = (deals, asOf, extra = {}) => CR.creditRows(deals, { asOf, ...extra }).find((x) => x.unitId === u0.id);
const rec = CR.recordFrom({ source: "own", rating: "weak", basis: "talked to the tenant" }, { kind: "report", by: "me", at: "2026-11-28T01:30:00.000Z", tenant: u0.tenantName });
ok(rec.date === "2026-11-27", `an assessment saved at 5:30 pm Pacific on 11/27 is dated 11/27, not the UTC day (${rec.date})`);
ok(row(withCredit({ records: [rec], flags: [] }), "2026-11-27")?.records.length === 1, "and it shows on Tenant Credit that same day");
const good = { id: "r0", kind: "report", tenant: u0.tenantName, source: "own", rating: "strong", date: "2026-01-01", at: "2026-01-01T00:00:00Z" };
const flag = { id: "f1", date: "2026-08-15", reason: "missed rent", by: "me", at: "2026-08-15T12:00:00Z", status: "cleared", clearedAt: "2026-11-21T12:00:00Z", clearedBy: "me", clearNote: "paid" };
const r2 = row(withCredit({ records: [good], flags: [flag] }), "2026-09-30");
ok(r2.status === "weak" && r2.flags.length === 1, `a flag raised 8/15 and cleared 11/21 was open at 9/30: the 9/30 report reads "${r2.status}"`);
const r3 = row(withCredit({ records: [good], flags: [{ ...flag, date: "2026-11-21", at: "2026-11-21T12:00:00Z", status: "open", clearedAt: "" }] }), "2026-09-30");
ok(r3.status === "ok" && r3.flags.length === 0, "a flag raised 11/21 is not in the 9/30 report");
const lease = { id: "L1", deal_id: d0.id, unit_ids: [u0.id], tenant: u0.tenantName, abstract: {} };
const doc = { id: "D1", lease_id: "L1", kind: "credit_report", source: "D&B", figures: { score: 20, scoreType: "paydex", rating: "" }, report_date: "2026-11-21", date: "2026-11-21", created_at: "2026-11-21T00:00:00Z" };
const r4 = row(withCredit({ records: [], flags: [] }), "2026-09-30", { leases: [lease], creditDocs: [doc] });
const r4b = row(withCredit({ records: [], flags: [] }), "2026-11-27", { leases: [lease], creditDocs: [doc] });
ok(r4.latest == null && r4b.latest != null, "a credit report dated 11/21 is left out at 9/30 and counted at 11/27");

// 2. The line's peak (lib/fundPlan.js linePeakOf) against a scan of every day.
const FP = lib("fundPlan");
const add = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const { line, flows, capital } = prCapital(F.of(F.MF), F.funds[F.MF], TODAY);
const L = (flows.expenses?.allLedger ?? []).filter((a) => a.type === "draw" || a.type === "repay");
const days = [...L.map((a) => a.date), ...(flows.events ?? []).map((e) => e.date)].sort();
let best = { v: 0, d: "" };
for (let d = days[0]; d <= days.at(-1); d = add(d, 1)) {
  let run = 0;
  for (const a of L.filter((x) => x.date <= d).sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : (y.type === "draw") - (x.type === "draw")))) run = Math.max(0, run + (a.type === "draw" ? 1 : -1) * a.amount);
  const v = flows.lineAt(d) + run;
  if (v > best.v) best = { v, d };
}
const peak = FP.linePeakOf(line, capital, flows);
const quarterEnd = /-(03-31|06-30|09-30|12-31)$/.test(best.d);
ok(!quarterEnd, `control: the sample fund's line is highest on a day that is not a quarter end (${best.d})`);
ok(Math.abs(peak - best.v) < 1, `the peak shown ($${Math.round(peak).toLocaleString()}) is the highest day of a day-by-day scan ($${Math.round(best.v).toLocaleString()} on ${best.d})`);
// By hand: $200,000 of fund expenses drawn on 4/1; a $5,000,000 purchase drawn on 5/10 and repaid on 6/15. The line
// stands at 200,000 + 5,000,000 = 5,200,000 from 5/10 to 6/15, and at 200,000 on the quarter end.
const hand = { lineAt: (d) => (d >= "2026-05-10" && d < "2026-06-15" ? 5_000_000 : 0), events: [], expenses: { periods: [{ quarter: "2026-04-01", bridgeEnd: 200_000 }], allLedger: [{ type: "draw", date: "2026-04-01", amount: 200_000 }] } };
const handPeak = FP.linePeakOf({ peak: 5_000_000, drawDates: ["2026-05-10"] }, { lineToday: 0 }, hand);
ok(handPeak === 5_200_000, `a purchase drawn and repaid inside a quarter, on top of $200,000 of expenses: peak $${handPeak.toLocaleString()} (by hand $5,200,000)`);

// 3. Pipeline report: a deal underwritten in no portfolio counts in each portfolio's totals; one underwritten only
// in another portfolio does not, and the report says so.
const PR = lib("pipelineReport"), FT = lib("fundTerms"), SP = lib("samplePortfolio");
const s = F.raw;
const model = (d, id) => ({ ...d, id, inputs: { ...d.inputs, fundName: "" } });
const pd = [model(s[0], "uw-c"), model(s[1], "uw-d")].map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) }));
const prow = (id, extra) => ({ id, name: "Deal " + id, stage: "screening", city: "Madeup", state: "CA", sf: 50000, ...extra });
const rows = [
  prow("A", { askingPrice: 10_000_000, probabilityPct: 50, expectedClose: "2027-02-15" }),
  prow("C", { askingPrice: 9_000_000, probabilityPct: 80, expectedClose: "2027-02-20", dealId: "uw-c" }),
  prow("D", { askingPrice: 12_000_000, probabilityPct: 40, expectedClose: "2027-02-25", dealId: "uw-d", underwritings: [{ fund: "Fund X", dealId: "uw-d", at: "2026-11-02" }] }),
];
const rep = (name) => PR.pipelineReport({ deals: rows }, pd, { ...FT.DEFAULT_FUND_TERMS, name, targetEquity: 5e7 }, { todayISO: TODAY });
const x = rep("Fund X"), o = rep("Other Fund");
ok(x.totals.count === 3, `Fund X counts all three deals (${x.totals.count})`);
ok(o.totals.count === 2 && [...o.top, ...o.rest].find((r) => r.id === "C")?.mine === true, `another portfolio counts the deal underwritten in no portfolio, and not the one underwritten only in Fund X (${o.totals.count} deals)`);
ok(Math.abs(x.totals.price - o.totals.price - [...x.top, ...x.rest].find((r) => r.id === "D").price) < 1, "the two totals differ by exactly the deal underwritten only in Fund X");
ok(!!PR.elsewhereNote(o) && !PR.elsewhereNote(x) && PR.pipelineReportXlsx(o).some((r) => String(r[0]) === PR.elsewhereNote(o)), `the report that leaves a deal out says so, on the page and in Excel ("${PR.elsewhereNote(o)}")`);

// 4. An IC approval given on the workflow: the Closing Calendar and Home read the same record.
const C = lib("closingCalendar"), H = lib("home");
const wf = { runs: [
  { id: "r1", subject: { kind: "deal", id: "p1" }, status: "active", steps: [{ id: "s1", kind: "approval" }], done: { s1: { at: "2026-11-19T10:00:00Z", by: "a@x.com" } } },
  { id: "r2", subject: { kind: "deal", id: "p2" }, status: "stopped", steps: [{ id: "s1", kind: "approval" }], done: { s1: { at: "2026-11-19T10:00:00Z", by: "a@x.com" } } },
] };
ok(C.icApprovalOf(wf, "deal", "p1")?.by === "a@x.com" && C.icApprovalOf(wf, "deal", "p2") == null && C.icApprovalOf(wf, "sale", "p1") == null, "control: an approval is read from the deal's own workflow; a stopped workflow approved nothing");
const pipeline = ["p1", "p2"].map((id) => ({ id, name: "Deal " + id, stage: "loi", icApproval: "2026-11-20", loiDate: "2026-11-01" }));
const cal = C.calendarDeals({ pipeline, deals: [], today: TODAY, workflows: wf });
const ic = (id) => cal.find((r) => r.pipelineId === id).milestones.find((m) => m.key === "icApproval");
ok(ic("p1").approved === true && ic("p1").done === true && ic("p2").approved === false && ic("p2").done === false, "the calendar marks the approved deal's IC approval done and approved, and not the stopped one's");
ok(cal.find((r) => r.pipelineId === "p1").milestones.find((m) => m.key === "loiDate").approved === false, "no other date of the deal is marked approved");
const ac = H.actionsAndCalendar([], F.funds, F.valuations, { todayISO: TODAY, pipeline, done: {}, workflows: wf });
const home = (id) => [...ac.calendar, ...ac.actions].filter((a) => a.text === `Purchase: ${ic(id).label} (Deal ${id})`);
ok(home("p1").length > 0 && home("p1").every((a) => a.done?.workflow === true) && home("p2").every((a) => !a.done), `Home shows the same: the approved one completed on the workflow, the other still open (${home("p1").length} and ${home("p2").length} lines)`);
ok(!ac.actions.some((a) => a.text === `Purchase: ${ic("p1").label} (Deal p1)` && !a.done) && ac.actions.some((a) => a.text === `Purchase: ${ic("p2").label} (Deal p2)`), "the approved date is not in Actions Needed as past due; the other is");
done();
