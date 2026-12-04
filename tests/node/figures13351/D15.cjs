// 01. Calendar "IC approval" is marked done on the first "yes" in the workflow's log, whatever became of the approval.
// lib/closingCalendar.js:103 icApproved = approvalsFor(...).some((e) => e.what === "Approved"): it reads log lines, not
// the state of the approval step. lib/workflows.js vote() writes an "Approved" line for every single yes vote.
// Built with the app's own workflow functions (startRun, vote, reopenLast), on a sample pipeline deal whose IC date passed.
const { lib, ok, done } = require("./_e.cjs");
const CC = lib("closingCalendar"), W = lib("workflows");
const today = "2026-11-27";
const d0 = lib("samplePipeline").samplePipelineDeals(today).find((x) => CC.CALENDAR_PURCHASE_STAGES.includes(x.stage));
const deal = { ...d0, icApproval: "2026-11-15" };
const ic = (w) => CC.calendarDeals({ pipeline: [deal], today, workflows: w })[0].milestones.find((m) => m.key === "icApproval");
const def = (ifNot) => ({ id: "wf-ic", name: "Purchase approval", subject: "deal", steps: [W.makeStep({ id: "s1", name: "IC vote", kind: "approval", approvers: ["a@example.com", "b@example.com"], need: "all", ifNot })] });
const start = (ifNot) => { const w = W.startRun({ defs: [def(ifNot)], runs: [] }, "wf-ic", { kind: "deal", id: deal.id, name: deal.name }, { by: "a@example.com", at: "2026-11-10" }); return { w, id: w.runs[0].id }; };

// Control: the run is real, and with no vote the passed date is late.
const s = start("stop");
ok(s.w.runs.length === 1 && W.currentStep(s.w.runs[0])?.name === "IC vote", "control: a workflow with one approval step (two approvers, all needed) is open on the deal");
ok(ic(s.w).open && !ic(s.w).done, "control: before any vote the passed IC approval date is late");

// (a) One of the two approvers says yes. The step is not done: the committee has not approved.
const a = W.vote(s.w, s.id, { by: "a@example.com", at: "2026-11-14", ok: true });
ok(!a.runs[0].done.s1 && a.runs[0].status === "open" && W.waitingOn(a.runs[0], a.runs[0].steps[0]).includes("b@example.com"), "control (a): after one yes of two the approval step is still open, waiting on the second approver");
console.log(`(a) one yes of two: calendar IC approval done=${ic(a).done}, late=${ic(a).open}`);
ok(!ic(a).done && ic(a).open, "(a) one yes of two needed does not mark the calendar's IC approval done");

// (b) The second approver then says no: the workflow is stopped. Nothing was approved.
const b = W.vote(a, s.id, { by: "b@example.com", at: "2026-11-15", ok: false });
ok(b.runs[0].status === "stopped" && !b.runs[0].done.s1, "control (b): a 'no' from the second approver stops the workflow, approval step not done");
console.log(`(b) yes then no (workflow stopped): calendar IC approval done=${ic(b).done}, late=${ic(b).open}`);
ok(!ic(b).done, "(b) a workflow stopped by a 'Not approved' vote does not mark IC approval done");

// (c) Both approve, then the approval is undone ("Reopen", a correction).
let c = W.vote(a, s.id, { by: "b@example.com", at: "2026-11-15", ok: true });
ok(!!c.runs[0].done.s1, "control (c): two yes votes complete the step");
ok(ic(c).done, "control (c): a completed approval marks the calendar's IC approval done");
c = W.reopenLast(c, s.id, { by: "a@example.com", at: "2026-11-16" });
ok(!c.runs[0].done.s1 && c.runs[0].status === "open", "control (c): reopening undoes the approval step (votes cleared)");
console.log(`(c) approved, then reopened: calendar IC approval done=${ic(c).done}, late=${ic(c).open}`);
ok(!ic(c).done, "(c) an approval that was reopened does not leave IC approval marked done");
// Walk-through D: a deal with no IC approval date typed showed "No date yet" after the committee approved.
const und = (w) => CC.calendarDeals({ pipeline: [{ ...d0, icApproval: "" }], today, workflows: w })[0].milestones.find((m) => m.key === "icApproval");
const full = W.vote(a, s.id, { by: "b@example.com", at: "2026-11-15", ok: true });
ok(und(full).approved === true && und(a).approved === false, "with no date typed, the line is marked approved once the approval step is complete, and not after one yes of two");
// Walk-through A: Home said "Due now" for an IC approval the calendar showed done. Home reads the same record.
const H = lib("home");
// The deal is still in screening here (not yet on the calendar): Home reads the workflow itself, so it shows too.
const early = { ...deal, stage: "screening" };
const homeIc = (w, d = deal) => H.actionsAndCalendar([], {}, {}, { todayISO: today, pipeline: [d], workflows: w }).calendar.find((x) => /IC approval/.test(x.text));
ok(!!homeIc(full) && !!homeIc(full).done && homeIc(full).state === "done", `Home shows the approved IC approval as done (state ${homeIc(full)?.state})`);
ok(!!homeIc(a) && !homeIc(a).done, "and not done after one yes of two");
ok(!!homeIc(full, early)?.done?.workflow && !homeIc(a, early)?.done, "a deal still in screening, not yet on the calendar, shows its approval on Home too");
done();
