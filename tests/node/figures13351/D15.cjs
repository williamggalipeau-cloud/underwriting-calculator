// D15. A purchase's "IC approval" date had passed: Home and the calendar said it was late, while the deal's own
// workflow said "Approved". The user, 12/4: an approval on the deal's or the sale's workflow marks it done.
// Checked on a sample purchase whose IC approval date is put in the past, with and without an approval on record.
const { lib, ok, done } = require("../bughunt1335/_h.cjs");
const CC = lib("closingCalendar"), W = lib("workflows");
const today = "2026-11-27";
const d = lib("samplePipeline").samplePipelineDeals(today).find((x) => CC.CALENDAR_PURCHASE_STAGES.includes(x.stage));
const deal = { ...d, icApproval: "2026-11-15" };
const ic = (rows) => rows[0].milestones.find((m) => m.key === "icApproval");
const run = (what) => ({ runs: [{ id: "r1", name: "Purchase approval", status: "open", subject: { kind: "deal", id: deal.id }, steps: [], done: {}, log: [{ at: "2026-11-14", by: "a@example.com", step: "IC vote", what }] }] });
const none = CC.calendarDeals({ pipeline: [deal], today });
const yes = CC.calendarDeals({ pipeline: [deal], today, workflows: run("Approved") });
const no = CC.calendarDeals({ pipeline: [deal], today, workflows: run("Not approved") });
const other = CC.calendarDeals({ pipeline: [deal], today, workflows: { runs: [{ ...run("Approved").runs[0], subject: { kind: "deal", id: "someone-else" } }] } });
ok(W.approvalsFor(run("Approved"), { kind: "deal", id: deal.id }).length === 1, "the made-up workflow is read as one approval on this deal");
ok(ic(none).open && !ic(none).done, "with no approval on record the passed date is late");
ok(ic(yes).done && !ic(yes).open && yes[0].pastDue === none[0].pastDue - 1, "an approval on the deal's workflow marks it done, and one fewer date is late");
ok(ic(no).open, "a vote of 'Not approved' does not");
ok(ic(other).open, "an approval on another deal's workflow does not");
done();
