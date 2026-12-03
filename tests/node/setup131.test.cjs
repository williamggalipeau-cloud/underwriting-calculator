// 1.3.1 (the user, 12/3: "yes to all your 7 questions" on docs/mockups/setup_131_mockup.html): the four roles and
// what each can do, and the workflow engine: the defaults Baywise ships, a firm's own workflows, a workflow in
// use on a deal (steps done in order, approvals, checks Baywise does, reminders) and what Home lists for a person.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) { pass++; console.log("PASS", msg); } else { fail++; console.log("FAIL", msg); } };

const RO = j(R + "/lib/roles.js"), W = j(R + "/lib/workflows.js");

// ── A. Roles ──
check(RO.roleLabel("owner") === "Admin" && RO.roleLabel("editor") === "User" && RO.roleLabel("viewer") === "Read Only" && RO.roleLabel("developer") === "Developer", "the people a firm has today keep their access under the new words: owner is Admin, editor is User, viewer is Read Only");
check(RO.roleOf({ role: "owner", developer: true }) === "developer" && RO.roleOf({ role: "owner" }) === "owner" && RO.roleOf({ role: "editor", developer: true }) === "editor" && RO.roleOf(null) === "viewer", "a Developer is an Admin with the mark; the mark means nothing on any other role");
check(!RO.GIVABLE_ROLES.includes("developer") && RO.GIVABLE_ROLES.length === 3, "an Admin cannot give out the Developer role");
const want = { open: 4, export: 4, edit: 3, chat: 3, step: 3, approve: 3, portfolio: 2, people: 2, workflows: 2, firm: 2, diagnostics: 1 };
check(RO.PERMISSIONS.length === 11 && RO.PERMISSIONS.every((p) => p.roles.length === want[p.id]), "the Roles table: eleven rows, as on mockup picture B");
check(RO.can("viewer", "open") && RO.can("viewer", "export") && ["edit", "chat", "step", "approve", "portfolio", "people", "workflows", "firm", "diagnostics"].every((k) => !RO.can("viewer", k)), "Read Only opens and exports, nothing else");
check(RO.can("editor", "approve") && !RO.can("editor", "portfolio") && !RO.can("editor", "workflows") && RO.can("owner", "portfolio") && !RO.can("owner", "diagnostics") && RO.can("developer", "diagnostics"), "only an Admin sets up a portfolio or a workflow; only a Developer has the sample data");
const people = [{ email: "b@x.example", role: "owner" }, { email: "a@x.example", role: "owner" }, { email: "c@x.example", role: "editor" }];
check(RO.adminNames(people) === "a@x.example and b@x.example" && RO.adminNames([]) === "" && !RO.isLastAdmin(people, "a@x.example") && RO.isLastAdmin(people.slice(1), "A@x.example") && !RO.isLastAdmin(people.slice(1), "c@x.example"), "the firm's Admins are named beside a grey button, and the last Admin is recognised");

// ── B. The defaults Baywise ships ──
const list0 = W.listWorkflows(W.EMPTY_WORKFLOWS);
const by = (id, l = list0) => l.find((d) => d.id === id);
check(list0.length === 3 && by("acquisitions").stepCount === 26 && by("dispositions").stepCount === 25 && by("leasing").stepCount === 15 && list0.every((d) => d.builtIn && !d.edited && d.inUse === 0), "three defaults: Acquisitions 26 steps, Dispositions 25, Leasing 15");
check(by("acquisitions").approvalCount === 2 && by("dispositions").approvalCount === 3 && by("leasing").approvalCount === 1, "their approvals: the IC votes in Acquisitions and Dispositions, the effective rent in Leasing");
check(list0.every((d) => d.steps.every((s) => s.name && W.STEP_KINDS.some(([k]) => k === s.kind) && new Set(d.steps.map((x) => x.id)).size === d.steps.length)), "every default step has a name, one of the four kinds and its own id");
check(by("acquisitions").steps[9].kind === "check" && by("acquisitions").steps[9].check === "prelim_memo_issued" && by("dispositions").steps[24].check === "asset_locked", "the two checks Baywise does are steps 10 of Acquisitions and 25 of Dispositions");
const plan = read("docs/DEAL_DOCUMENTS_PLAN_ARCHIVE.md");
check(/26\. The final asset business plan/.test(plan) && /25\. The asset is added to the Dispositions Track Record/.test(plan) && /15\. Tenant move-in/.test(plan), "the step counts are the user's lists of 11/27 and 11/28 in the plan archive");

// ── C. A firm's own workflows ──
const who = { by: "a@x.example", at: "2026-12-03" };
let w = W.copyWorkflow(W.EMPTY_WORKFLOWS, "acquisitions", who);
const copy = W.listWorkflows(w).find((d) => !d.builtIn);
check(W.listWorkflows(w).length === 4 && copy.name === "Acquisitions, copy" && copy.stepCount === 26 && copy.copiedFrom === "Acquisitions" && copy.steps.every((s, i) => s.id !== by("acquisitions").steps[i].id && s.name === by("acquisitions").steps[i].name), "Copy makes the firm's own workflow with the same steps under a new name");
w = W.copyWorkflow(w, "acquisitions", who);
check(W.listWorkflows(w).some((d) => d.name === "Acquisitions, copy 2"), "a second copy gets its own name");
let def = W.newWorkflow(w, { name: "Lease renewal", subject: "lease" });
check(def.steps.length === 0 && W.workflowProblems(def, w).join() === "Add at least one step." && W.workflowProblems({ ...def, name: "" }, w)[0] === "Give the workflow a name." && W.workflowProblems({ ...def, name: "acquisitions" }, w)[0] === "Another workflow already has that name.", "a new workflow needs a name of its own and a step before it is saved");
def = W.addStep(W.addStep(W.addStep(def, { name: "Notice sent" }), { name: "Terms agreed", kind: "approval", approvers: ["A@x.example", "b@x.example", "a@x.example"], need: "any", remindDays: 2 }), { name: "Amendment signed", kind: "document", dueDays: 10, remindDays: 3, tell: ["c@x.example"] });
check(def.steps.length === 3 && def.steps[1].approvers.join() === "a@x.example,b@x.example" && def.steps[0].approvers.length === 0 && def.steps[2].dueDays === 10, "steps are added in order; approvers are kept once each, in lower case, on an approval only");
const ids = def.steps.map((s) => s.id);
check(W.moveStep(def, ids[2], 0).steps.map((s) => s.id).join() === [ids[2], ids[0], ids[1]].join() && W.removeStep(def, ids[0]).steps.length === 2 && W.updateStep(def, ids[0], { name: "Notice received", kind: "check" }).steps[0].check === "prelim_memo_issued", "a step is moved, removed and changed");
check(W.stepSummary(def.steps[1], 1) === "a@x.example, b@x.example, any one · remind after 2 days" && W.stepSummary(def.steps[2], 2) === "Anyone · due 10 days after step 2 · remind after 3 days" && W.stepSummary(by("acquisitions").steps[8], 8) === "Any Admin · remind after 2 days", "the grey line under a step says who, when it is due and when to remind");
w = W.saveWorkflow(w, def, who);
check(W.getWorkflow(w, def.id).stepCount === 3 && W.canDelete(w, def.id) && !W.canDelete(w, "acquisitions"), "the firm's workflow is saved; a default is never deleted");
// Editing a default is the firm's own copy of it, and can be put back.
const edited = W.removeStep(by("acquisitions"), by("acquisitions").steps[5].id);
let w2 = W.saveWorkflow(w, edited, who);
check(W.getWorkflow(w2, "acquisitions").stepCount === 25 && W.getWorkflow(w2, "acquisitions").edited && W.getWorkflow(w2, "acquisitions").builtIn && W.listWorkflows(w2).length === W.listWorkflows(w).length, "editing a default changes it for the firm, still in its place in the list");
check(W.getWorkflow(W.resetDefault(w2, "acquisitions"), "acquisitions").stepCount === 26 && W.DEFAULT_WORKFLOWS[0].steps.length === 26, "Put back the Baywise default undoes it");

// ── D. A workflow in use ──
const members = [{ email: "a@x.example", role: "owner" }, { email: "b@x.example", role: "owner" }, { email: "c@x.example", role: "editor" }, { email: "d@x.example", role: "viewer" }];
const subject = { kind: "deal", id: "pl-1", name: "Alder Street Industrial", fund: "Fund I" };
let u = W.startRun(w, "acquisitions", subject, { by: "c@x.example", at: "2026-12-01" });
let run = W.runFor(u, subject);
check(run && run.status === "open" && W.currentIndex(run) === 0 && W.progress(run).of === 26 && W.startRun(u, "acquisitions", subject, who).runs.length === 1, "a workflow is started on a deal, once");
check(W.getWorkflow(u, "acquisitions").inUse === 1 && W.openRuns(u).length === 1, "the list counts it as in use");
check(W.canAct(run, { email: "c@x.example", role: "editor", members }).tick && !W.canAct(run, { email: "d@x.example", role: "viewer", members }).tick, "a User ticks a step given to anyone; Read Only never");
for (let i = 0; i < 8; i++) u = W.completeStep(u, run.id, { by: "c@x.example", at: `2026-12-0${Math.min(2, 1 + i)}` });
run = W.runFor(u, subject);
check(W.currentIndex(run) === 8 && W.currentStep(run).kind === "approval" && W.completeStep(u, run.id, who) !== undefined && W.currentIndex(W.runFor(W.completeStep(u, run.id, who), subject)) === 8, "steps are done in order, and an approval cannot be ticked");
check(W.approversOf(W.currentStep(run), members).join() === "a@x.example,b@x.example" && W.canAct(run, { email: "a@x.example", role: "owner", members }).approve && !W.canAct(run, { email: "c@x.example", role: "editor", members }).approve, "no approver named: the firm's Admins approve");
u = W.vote(u, run.id, { by: "a@x.example", at: "2026-12-02", ok: true, note: "Good basis", members });
run = W.runFor(u, subject);
check(W.currentIndex(run) === 8 && W.waitingOn(run, W.currentStep(run), members).join() === "b@x.example" && !W.canAct(run, { email: "a@x.example", role: "owner", members }).approve, "all of them: after one yes it waits for the other, and the first cannot vote twice");
const stopped = W.runFor(W.vote(u, run.id, { by: "b@x.example", at: "2026-12-03", ok: false, note: "Price too high", members }), subject);
check(stopped.status === "stopped" && stopped.stoppedNote === "Price too high" && W.currentIndex(stopped) === -1, "a no stops the workflow, with the note kept");
u = W.vote(u, run.id, { by: "b@x.example", at: "2026-12-03", ok: true, members });
run = W.runFor(u, subject);
check(W.currentIndex(run) === 9 && run.done[run.steps[8].id].at === "2026-12-03" && W.approvalsFor(u, subject).length === 2 && W.approvalsFor(u, subject)[0].note === "Good basis", "the second yes completes the step; both approvals are kept with name, date and note");
check(W.runChecks(u, () => ({ memos: [{ type: "prelim_acq", status: "draft" }] }), { at: "2026-12-03" }) === u, "a check waits while the memo is a draft (nothing changes)");
u = W.runChecks(u, () => ({ memos: [{ type: "prelim_acq", status: "issued" }] }), { at: "2026-12-04" });
run = W.runFor(u, subject);
check(W.currentIndex(run) === 10 && run.done[run.steps[9].id].by === "baywise", "once the preliminary memo is issued, Baywise ticks the check by itself");
check(W.currentIndex(W.runFor(W.reopenLast(u, run.id, who), subject)) === 9, "the last step done can be reopened for a correction");
// Editing the workflow does not change a run under way.
const u2 = W.saveWorkflow(u, W.removeStep(W.getWorkflow(u, "acquisitions"), W.getWorkflow(u, "acquisitions").steps[20].id), who);
check(W.runFor(u2, subject).steps.length === 26 && W.getWorkflow(u2, "acquisitions").stepCount === 25, "a run keeps the steps it started with when the workflow is edited");
// "any one of them", and staying on the step after a no.
let v = W.startRun(w, def.id, { kind: "lease", id: "u-1", name: "Unit 4" }, { by: "a@x.example", at: "2026-12-01" });
let r2 = W.runFor(v, { kind: "lease", id: "u-1" });
v = W.completeStep(v, r2.id, { by: "c@x.example", at: "2026-12-01" });
v = W.vote(v, r2.id, { by: "b@x.example", at: "2026-12-02", ok: true, members });
r2 = W.runFor(v, { kind: "lease", id: "u-1" });
check(W.currentIndex(r2) === 2 && W.dueOf(r2) === "2026-12-12", "any one of them: one yes is enough; the next step is due ten days after it");
v = W.completeStep(v, r2.id, { by: "c@x.example", at: "2026-12-05" });
check(W.runFor(v, { kind: "lease", id: "u-1" }).status === "done" && W.getWorkflow(v, def.id).inUse === 0 && W.canDelete(v, def.id), "the last step finishes the workflow, which is then no longer in use");
let dsp = W.startRun(w, "dispositions", { kind: "sale", id: "s-1", name: "Birch Road" }, { by: "a@x.example", at: "2026-12-01" });
let r3 = W.runFor(dsp, { kind: "sale", id: "s-1" });
for (let i = 0; i < 5; i++) dsp = W.completeStep(dsp, r3.id, { by: "a@x.example", at: "2026-12-01" });
dsp = W.vote(W.vote(dsp, r3.id, { by: "a@x.example", at: "2026-12-01", ok: true, members }), r3.id, { by: "b@x.example", at: "2026-12-01", ok: true, members });
for (let i = 0; i < 5; i++) dsp = W.completeStep(dsp, r3.id, { by: "a@x.example", at: "2026-12-01" });
dsp = W.vote(dsp, r3.id, { by: "a@x.example", at: "2026-12-02", ok: true, members });
dsp = W.vote(dsp, r3.id, { by: "b@x.example", at: "2026-12-02", ok: false, note: "Wait for best and final", members });
r3 = W.runFor(dsp, { kind: "sale", id: "s-1" });
check(r3.status === "open" && W.currentIndex(r3) === 11 && W.votesOf(r3, r3.steps[11].id).length === 0 && W.approvalsFor(dsp, { kind: "sale", id: "s-1" }).filter((x) => x.what === "Not approved").length === 1, "'Stay on this step': a no keeps the sale on the vote, with the votes cleared and the no kept in the record");

// ── E. Home, Actions Needed ──
run = W.runFor(u, subject); // on step 11, a task for anyone, since 12/4
const mine = (email, role, todayISO = "2026-12-05") => W.runActions(u, { email, role: role === "owner" ? "owner" : role, members, todayISO });
check(mine("a@x.example", "owner").todo.length === 1 && mine("a@x.example", "owner").todo[0].stepNo === 11 && mine("c@x.example", "editor").todo.length === 0 && mine("d@x.example", "viewer").todo.length === 0, "a step given to no one waits on the Admins' Home, not on everyone's");
let t = W.startRun(w, def.id, { kind: "lease", id: "u-2", name: "Unit 7", fund: "Fund II" }, { by: "a@x.example", at: "2026-12-01" });
const r4 = W.runFor(t, { kind: "lease", id: "u-2" });
t = W.completeStep(t, r4.id, { by: "a@x.example", at: "2026-12-01" });
const ta = (todayISO, email = "b@x.example", fund = "") => W.runActions(t, { email, role: "owner", members, todayISO, fund });
check(ta("2026-12-02").todo.length === 1 && ta("2026-12-02").todo[0].kind === "approval" && !ta("2026-12-02").todo[0].remind && ta("2026-12-03").todo[0].remind, "an approval waits on its approver's Home, with a reminder after its two days");
check(ta("2026-12-02", "b@x.example", "Fund I").todo.length === 0 && ta("2026-12-02", "b@x.example", "Fund II").todo.length === 1, "with a portfolio chosen, Home lists that portfolio's steps only");
t = W.completeStep(W.vote(t, r4.id, { by: "a@x.example", at: "2026-12-02", ok: true, members }), r4.id, { by: "c@x.example", at: "2026-12-04" });
check(W.runActions(t, { email: "c@x.example", role: "editor", members, todayISO: "2026-12-05" }).told.length === 1 && W.runActions(t, { email: "c@x.example", role: "editor", members, todayISO: "2026-12-20" }).told.length === 0, "a person asked to be told sees the finished step for a week");
const late = W.startRun(w, def.id, { kind: "lease", id: "u-3", name: "Unit 9" }, { by: "a@x.example", at: "2026-11-01" });
const r5 = W.runFor(late, { kind: "lease", id: "u-3" });
let lt = W.completeStep(late, r5.id, { by: "a@x.example", at: "2026-11-01" });
lt = W.vote(lt, r5.id, { by: "a@x.example", at: "2026-11-02", ok: true, members });
check(W.runActions(lt, { email: "a@x.example", role: "owner", members, todayISO: "2026-12-05" }).todo[0].overdue && W.runActions(lt, { email: "a@x.example", role: "owner", members, todayISO: "2026-11-05" }).todo[0].overdue === false, "a step past its due date is marked overdue");

// ── F. The sample workflows, made from the sample fund as it is ──
{
  const SW = j(R + "/lib/sampleWorkflows.js"), SP = j(R + "/lib/samplePipeline.js"), DSP = j(R + "/lib/dispositions.js");
  const { buildSampleFund } = j(R + "/lib/sampleFund.js");
  const T = "2026-12-03", sf = buildSampleFund({ todayISO: T }), rows = SP.samplePipelineDeals(T);
  const own = { id: "pl-mine", name: "My own deal", stage: "loi" };
  const sw = SW.withSampleWorkflows(W.EMPTY_WORKFLOWS, { pipelineDeals: [...rows, own], deals: sf.deals, todayISO: T });
  const sales = DSP.allSales(sf.deals).filter((x) => SW.SALE_STEPS_DONE[x.sale.stage] != null);
  check(sw.runs.length === rows.length + sales.length && !sw.runs.some((r) => r.subject.id === "pl-mine") && sw.runs.every((r) => SW.isSampleRun(r) && r.status === "open"), "one for each sample pipeline deal and each sample sale in progress; none on a deal of the firm's own");
  check(rows.every((r) => { const run = W.runFor(sw, { kind: "deal", id: r.id }); return run.subject.name === r.name && W.progress(run).done === SW.DEAL_STEPS_DONE[r.stage]; }) && sales.every((x) => { const run = W.runFor(sw, { kind: "sale", id: x.sale.id }); return run.subject.name === x.asset && run.subject.fund === x.fund && W.progress(run).done === SW.SALE_STEPS_DONE[x.sale.stage]; }), "each is as far along as its deal's or sale's own stage, under the deal's or the asset's own name");
  check(SW.withSampleWorkflows(sw, { pipelineDeals: rows, deals: sf.deals, todayISO: T }) === sw, "run again, it adds nothing (only where there is none)");
  const stopped = W.stopRun(sw, sw.runs[0].id, { by: "a@x.example", at: T });
  check(SW.withSampleWorkflows(stopped, { pipelineDeals: rows, deals: sf.deals, todayISO: T }) === stopped, "a sample workflow a person stopped does not come back");
  const page = read("app/page.jsx");
  check(j(R + "/lib/samplePortfolio.js").SAMPLE_DATA_VERSION === 33 && /if \(fromVersion < 33\) setWorkflows\(\(w\) => withSampleWorkflows\(w, /.test(page) && /setWorkflows\(\(w\) => withSampleWorkflows\(w, \{ pipelineDeals: plRows, deals: built, todayISO \}\)\);/.test(page), "sample data version 33: the load step, and the same step when the sample portfolio is first loaded");
  const home = W.homeItems(sw, { email: "a@x.example", role: "owner", members: [{ email: "a@x.example", role: "owner" }], todayISO: T });
  check(home.length >= 2 && home.every((x) => x.kind === "workflow" && x.text && x.asset) && home.some((x) => /^Approve: /.test(x.text) && x.tab === "pipeline") && home.some((x) => x.tab === "forsale"), "an Admin's Home lists the sample steps that wait for them, each opening its own page");
}

// ── G. The pieces are where the mockup put them ──
{
  const pg = read("app/page.jsx"), sp = read("components/SetupPage.jsx"), sql = read("supabase/release_1_3_1.sql"), setup = read("supabase/setup.sql");
  check(/tabs = \[\s*\{ id: "setup", label: "Setup" \},[\s\S]*"people"[\s\S]*"roles"[\s\S]*"workflows"[\s\S]*"chat"[\s\S]*"firm"/.test(sp), "Setup is in tabs: Setup, People, Roles, Workflows, Chat, Firm");
  check(/disabled: locked \|\| !canNewPortfolio, reason: canNewPortfolio \? null : adminOnlyReason\("set up a portfolio"\)/.test(pg) && /newFundReason=\{canNewPortfolio \? null : adminOnlyReason\("set up a portfolio"\)\}/.test(pg), "New Portfolio Setup is grey for anyone but an Admin, in both places, with the reason");
  check(/\{can\(appRole, "diagnostics"\) && \(\s*<div className="relative ml-auto" data-testid="sample-data-menu">/.test(pg), "the sample data menu is the Developer's");
  check(/add column if not exists developer boolean not null default false/.test(sql) && /add column if not exists developer boolean not null default false/.test(setup) && !/grant (update|insert|all)[^;]*workspace_members/i.test(setup + sql), "the Developer mark is a column no signed-in account can write");
  check([sql, setup].every((t) => /member_role <> 'owner'[\s\S]{0,400}raise exception 'a workspace needs at least one owner'/.test(t) && /set developer = false where workspace_id = ws and user_id = uid and role <> 'owner'/.test(t)), "the database refuses to change the last Admin's role, and the mark goes with the Admin role only");
  check(!/service_role/.test(sql), "the script does not use the service key");
  check(["Pipeline", "Dispositions"].every((c) => /workflowFor/.test(read(`components/${c}.jsx`))) && /approvalsFor/.test(read("components/IcMemoPage.jsx")) && /extra: workflowItems/.test(read("components/Home.jsx")), "the workflow card is on a pipeline deal and a sale, its approvals on the IC memo, its waiting steps on Home");
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
// "a User", not "an User" (found by the browser test, 12/3): the article follows the sound.
{ const RR = require(require("path").resolve(__dirname, "..", "..") + "/node_modules/jiti")(__filename, { alias: { "@": require("path").resolve(__dirname, "..", "..") } })(require("path").resolve(__dirname, "..", "..") + "/lib/roles.js");
  const got = ["developer", "owner", "editor", "viewer"].map((r) => `${RR.roleArticle(r)} ${RR.roleLabel(r)}`).join(", ");
  const ok = got === "a Developer, an Admin, a User, a Read Only";
  console.log((ok ? "PASS " : "FAIL ") + `the article before each role's name (${got})`); if (!ok) process.exitCode = 1; }
