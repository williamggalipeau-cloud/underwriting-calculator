// 1.3.1 (user, 12/1: "architect workflow capability to allow the customer to define their own workflow";
// mockup docs/mockups/setup_131_mockup.html confirmed 12/3). One workflow engine, where a workflow is data:
// a named list of steps in order, each with who does it, who approves, when it is due, when to remind and
// who is told. Baywise ships default workflows (Acquisitions, Dispositions, Leasing); a firm edits them,
// copies them or writes its own. Kept fixed: the four kinds of step and the checks Baywise does from its
// own records. First cut: a plain list, no branches (a step that says "go back to step 3" is done by a person).
//
// Saved in the firm's data as `workflows`: { defs, runs }.
//   defs  the firm's own workflows, and its edited copies of the defaults (same id as the default).
//   runs  a workflow started on a deal, a sale, a lease, an asset or a portfolio. A run carries its own
//         copy of the steps, so editing a workflow never changes a run already under way.
// Pure functions, no database and no clock of their own: the caller passes the date and the person.

export const EMPTY_WORKFLOWS = Object.freeze({ defs: [], runs: [] });
export const workflowsOf = (w) => ({ defs: Array.isArray(w?.defs) ? w.defs : [], runs: Array.isArray(w?.runs) ? w.runs : [] });

export const STEP_KINDS = [
  ["task", "Task", "A person does it and ticks it done."],
  ["document", "Document", "A document is written, signed or received."],
  ["approval", "Approval", "The named approvers say yes or no."],
  ["check", "Baywise checks", "Done by itself, from Baywise's own records."],
];
export const kindLabel = (k) => STEP_KINDS.find(([v]) => v === k)?.[1] ?? "Task";

export const SUBJECTS = [["deal", "A deal"], ["sale", "A sale"], ["lease", "A lease"], ["asset", "An asset"], ["portfolio", "A portfolio"]];
export const subjectLabel = (k) => SUBJECTS.find(([v]) => v === k)?.[1] ?? "A deal";

// The checks Baywise can do by itself. `test` reads what the page passes for the run's subject:
// { memos: the subject's IC memos, locked: the asset is sold and locked }.
export const CHECKS = [
  { id: "prelim_memo_issued", label: "The preliminary IC memo is issued (locked)", test: (c) => (c.memos ?? []).some((m) => /^prelim/.test(m.type ?? "") && m.status === "issued") },
  { id: "final_memo_issued", label: "The final IC memo is issued (locked)", test: (c) => (c.memos ?? []).some((m) => /^final/.test(m.type ?? "") && m.status === "issued") },
  { id: "asset_locked", label: "The sold asset is locked", test: (c) => !!c.locked },
];
export const checkLabel = (id) => CHECKS.find((c) => c.id === id)?.label ?? "";
export const checkPasses = (id, ctx = {}) => !!CHECKS.find((c) => c.id === id)?.test(ctx ?? {});

export const IF_NOT = [["stop", "Stop the workflow"], ["stay", "Stay on this step"]];

let seq = 0;
const newId = (p) => `${p}-${Date.now().toString(36)}-${(++seq).toString(36)}`;
const clean = (s) => String(s ?? "").trim();
const lower = (s) => clean(s).toLowerCase();
const int = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.round(Number(v))));

export function makeStep(o = {}) {
  const kind = STEP_KINDS.some(([v]) => v === o.kind) ? o.kind : "task";
  return {
    id: o.id ?? newId("st"),
    name: clean(o.name),
    kind,
    assignee: lower(o.assignee), // an email; "" = anyone who can change data
    approvers: kind === "approval" ? [...new Set((o.approvers ?? []).map(lower).filter(Boolean))] : [],
    need: o.need === "any" ? "any" : "all",
    ifNot: o.ifNot === "stay" ? "stay" : "stop",
    check: kind === "check" && CHECKS.some((c) => c.id === o.check) ? o.check : kind === "check" ? CHECKS[0].id : null,
    dueDays: int(o.dueDays), // days after the step before it is done (after the start, for the first step)
    remindDays: int(o.remindDays), // days on this step before a reminder shows; then every day
    tell: [...new Set((o.tell ?? []).map(lower).filter(Boolean))],
  };
}

// ── The defaults Baywise ships (the user's steps of 11/27 and 11/28, docs/DEAL_DOCUMENTS_PLAN_ARCHIVE.md) ──
const T = (name, o = {}) => ({ name, kind: "task", ...o });
const D = (name, o = {}) => ({ name, kind: "document", ...o });
const A = (name, o = {}) => ({ name, kind: "approval", remindDays: 2, ...o });
const C = (name, check) => ({ name, kind: "check", check });
const ACQUISITIONS = [
  T("Asset identified and entered in the pipeline"),
  D("Confidentiality agreement signed, offering memorandum received"),
  T("Draft underwriting created; comps found and updated"),
  D("Lender term sheets obtained; draft underwriting updated"),
  T("Portfolio impact assessed"),
  T("Site tour"),
  T("Offer made (if rejected, go back to the underwriting)"),
  D("Preliminary IC memo drafted and the IC meeting scheduled"),
  A("The IC votes (with the partner or investor where required)"),
  C("Underwriting and preliminary IC memo locked", "prelim_memo_issued"),
  T("Buying entity set up and the asset's bank account opened"),
  T("Equity for the deposit arranged (capital call or credit line draw)"),
  T("Soft, refundable deposit made; due diligence period begins"),
  D("Due diligence: third-party reports ordered, leases abstracted, estoppels requested, insurance quoted"),
  D("Loan: lender selected and application signed"),
  A("Final IC memo and final approval"),
  T("If not approved or diligence finds a problem: renegotiate, or terminate and recover the deposit"),
  D("Purchase and Sale Agreement executed; hard deposit made"),
  T("Closing milestones: title work, insurance, loan closing, deal closing"),
  D("Loan commitment received, rate cap purchased, loan documents and SNDAs"),
  T("Equity for closing called or drawn"),
  T("Property manager engaged; tenant notification letters prepared"),
  D("Closing statement reviewed and approved"),
  T("The loan closes and the deal closes"),
  T("Onboarding: owned asset in Baywise, documents filed, rent roll and leases loaded, accounting set up"),
  D("Final asset business plan created from the final underwriting and closing statement"),
];
const DISPOSITIONS = [
  T("Asset enters the final year of its plan, or the portfolio owner decides to sell"),
  T("Sell / Hold analysis completed"),
  D("Broker opinions of value obtained from two or three brokers"),
  D("Preliminary IC Disposition memo created"),
  D("Partner's or investor's consent, or their right of first offer, where required"),
  A("The IC approves the disposition"),
  D("Broker selected, broker agreement signed and the listing created"),
  D("Data room prepared (offering memorandum, rent roll, T-12, leases, reports)"),
  T("The broker markets the asset"),
  T("Offers received; best-and-final round where used"),
  D("IC Disposition memo updated with the offers; IC meeting scheduled"),
  A("The IC votes to accept an offer", { ifNot: "stay" }),
  D("Offer letter signed, soft deposit received; payoff letter requested"),
  T("If the buyer withdraws: deposit returned and the asset goes back to marketing"),
  A("Final IC memo and final approval"),
  D("Purchase and Sale Agreement final; the buyer's hard deposit made"),
  T("Closing starts; closing agent and title insurer selected"),
  D("Tenant estoppels and SNDAs collected for the buyer"),
  D("Final closing statements available"),
  T("The deal funds; the loan is paid off or assumed; title finalized"),
  T("Operations hand-off: tenant letters, deposits, management agreement, contracts, insurance"),
  T("Proceeds distributed: waterfall and promote, notice sent, distribution made"),
  T("Post-closing true-up: prorations settled, holdback or escrow released"),
  T("The asset's bank account closed and its legal entities retired"),
  C("Asset added to the track record and locked", "asset_locked"),
];
const LEASING = [
  T("Tenant notification received"),
  T("Type of event recorded (planned roll, expiration, abandonment, surrender, dark, eviction)"),
  T("Unit inspection and security deposit review"),
  T("Unit vacated"),
  T("Demise and rebuild: start and complete"),
  T("Asking rent determined (per SF)"),
  T("Unit available for rent"),
  D("Listing agreement executed"),
  T("Unit listed"),
  T("Unit shown"),
  T("Offers received"),
  A("Effective rent approved"),
  D("Tenant screening: documents received, credit analysis performed"),
  D("Lease executed"),
  T("Tenant move-in"),
];
const builtIn = (id, name, subject, steps) => ({ id, name, subject, builtIn: true, steps: steps.map((s, i) => makeStep({ ...s, id: `${id}-${i + 1}` })) });
export const DEFAULT_WORKFLOWS = [
  builtIn("acquisitions", "Acquisitions", "deal", ACQUISITIONS),
  builtIn("dispositions", "Dispositions", "sale", DISPOSITIONS),
  builtIn("leasing", "Leasing: unit lease-up", "lease", LEASING),
];
const isDefaultId = (id) => DEFAULT_WORKFLOWS.some((d) => d.id === id);

// ── The list on Setup → Workflows ──
export const openRuns = (w, workflowId = null) => workflowsOf(w).runs.filter((r) => r.status === "open" && (!workflowId || r.workflowId === workflowId));
export function listWorkflows(w) {
  const { defs } = workflowsOf(w);
  const row = (d, extra) => ({ ...d, ...extra, stepCount: d.steps.length, approvalCount: d.steps.filter((s) => s.kind === "approval").length, inUse: openRuns(w, d.id).length });
  return [
    ...DEFAULT_WORKFLOWS.map((d) => { const mine = defs.find((x) => x.id === d.id); return row(mine ?? d, { builtIn: true, edited: !!mine }); }),
    ...defs.filter((d) => !isDefaultId(d.id)).map((d) => row(d, { builtIn: false, edited: false })),
  ];
}
export const getWorkflow = (w, id) => listWorkflows(w).find((d) => d.id === id) ?? null;

// What stops a workflow from being saved, in plain words ([] = it can be saved).
export function workflowProblems(def, w = EMPTY_WORKFLOWS) {
  const out = [];
  if (!clean(def?.name)) out.push("Give the workflow a name.");
  else if (listWorkflows(w).some((d) => d.id !== def.id && lower(d.name) === lower(def.name))) out.push("Another workflow already has that name.");
  if (!(def?.steps ?? []).length) out.push("Add at least one step.");
  (def?.steps ?? []).forEach((s, i) => { if (!clean(s.name)) out.push(`Step ${i + 1} needs a name.`); });
  return out;
}

const stamp = (def, { by = "", at = "" } = {}) => ({ id: def.id, name: clean(def.name), subject: SUBJECTS.some(([v]) => v === def.subject) ? def.subject : "deal", steps: (def.steps ?? []).map(makeStep), copiedFrom: def.copiedFrom ?? null, updatedAt: at, updatedBy: by, createdAt: def.createdAt ?? at });

// Saves a workflow: a default is saved as the firm's edited copy of it; any other is added or replaced.
export function saveWorkflow(w, def, who = {}) {
  const cur = workflowsOf(w);
  const next = stamp(def, who);
  return { ...cur, defs: cur.defs.some((d) => d.id === next.id) ? cur.defs.map((d) => (d.id === next.id ? next : d)) : [...cur.defs, next] };
}
// A new workflow, not yet saved: from a workflow in the list (a copy of its steps) or blank.
export function newWorkflow(w, { name = "", subject = "deal", from = null } = {}) {
  const src = from ? getWorkflow(w, from) : null;
  return { id: newId("wf"), name: clean(name), subject: src && !subject ? src.subject : subject, copiedFrom: src ? src.name : null, steps: (src?.steps ?? []).map((s) => makeStep({ ...s, id: undefined })) };
}
export function copyName(w, name) {
  const names = new Set(listWorkflows(w).map((d) => lower(d.name)));
  let n = `${name}, copy`;
  for (let i = 2; names.has(lower(n)); i++) n = `${name}, copy ${i}`;
  return n;
}
export function copyWorkflow(w, id, who = {}) {
  const src = getWorkflow(w, id);
  if (!src) return workflowsOf(w);
  return saveWorkflow(w, { ...newWorkflow(w, { name: copyName(w, src.name), subject: src.subject, from: id }) }, who);
}
// A firm's own workflow is deleted unless it is in use; a default is never deleted.
export const canDelete = (w, id) => !isDefaultId(id) && openRuns(w, id).length === 0;
export function deleteWorkflow(w, id) {
  const cur = workflowsOf(w);
  return canDelete(w, id) ? { ...cur, defs: cur.defs.filter((d) => d.id !== id) } : cur;
}
// "Put back the Baywise default": drops the firm's edited copy of a default.
export function resetDefault(w, id) {
  const cur = workflowsOf(w);
  return isDefaultId(id) ? { ...cur, defs: cur.defs.filter((d) => d.id !== id) } : cur;
}

// ── Editing the step list ──
export const addStep = (def, step = {}) => ({ ...def, steps: [...def.steps, makeStep({ name: "New step", ...step })] });
export const removeStep = (def, stepId) => ({ ...def, steps: def.steps.filter((s) => s.id !== stepId) });
export const updateStep = (def, stepId, patch) => ({ ...def, steps: def.steps.map((s) => (s.id === stepId ? makeStep({ ...s, ...patch }) : s)) });
export function moveStep(def, stepId, to) {
  const from = def.steps.findIndex((s) => s.id === stepId);
  if (from < 0) return def;
  const steps = def.steps.slice();
  const [s] = steps.splice(from, 1);
  steps.splice(Math.max(0, Math.min(steps.length, to)), 0, s);
  return { ...def, steps };
}

// "Dana and Marcus, both · remind after 2 days": the grey line under a step's name.
export function stepSummary(step, i = 0) {
  const bits = [];
  if (step.kind === "approval") bits.push(step.approvers.length ? `${step.approvers.join(", ")}${step.approvers.length > 1 ? (step.need === "any" ? ", any one" : ", all") : ""}` : "Any Admin");
  else if (step.kind === "check") bits.push("done by itself");
  else bits.push(step.assignee || "Anyone");
  if (step.dueDays != null) bits.push(`due ${step.dueDays} day${step.dueDays === 1 ? "" : "s"} after ${i ? `step ${i}` : "the start"}`);
  if (step.remindDays != null) bits.push(`remind after ${step.remindDays} day${step.remindDays === 1 ? "" : "s"}`);
  return bits.join(" · ");
}

// ── A workflow in use ──
const day = (iso) => String(iso ?? "").slice(0, 10);
export const addDays = (iso, n) => { const d = new Date(`${day(iso)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(`${day(b)}T00:00:00Z`) - new Date(`${day(a)}T00:00:00Z`)) / 86400000);

export const runFor = (w, subject) => workflowsOf(w).runs.filter((r) => r.subject?.kind === subject?.kind && r.subject?.id === subject?.id).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))[0] ?? null;

export function startRun(w, workflowId, subject, { by = "", at = "" } = {}) {
  const cur = workflowsOf(w);
  const def = getWorkflow(w, workflowId);
  if (!def || !subject?.id) return cur;
  if (cur.runs.some((r) => r.status === "open" && r.subject?.kind === subject.kind && r.subject?.id === subject.id)) return cur; // one open workflow per subject
  const run = { id: newId("run"), workflowId: def.id, name: def.name, subject: { kind: subject.kind, id: subject.id, name: clean(subject.name), fund: clean(subject.fund) }, steps: def.steps.map((s) => ({ ...s })), done: {}, votes: {}, log: [], status: "open", startedAt: at, startedBy: lower(by) };
  return { ...cur, runs: [...cur.runs, run] };
}

export const currentIndex = (run) => (run?.status === "open" ? run.steps.findIndex((s) => !run.done[s.id]) : -1);
export const currentStep = (run) => run?.steps[currentIndex(run)] ?? null;
// When the current step became the current one: the day the step before it was done, or the start.
export function sinceOf(run, i = currentIndex(run)) {
  return i <= 0 ? day(run.startedAt) : day(run.done[run.steps[i - 1].id]?.at ?? run.startedAt);
}
export const dueOf = (run, i = currentIndex(run)) => (i < 0 || run.steps[i].dueDays == null ? null : addDays(sinceOf(run, i), run.steps[i].dueDays));
export const progress = (run) => ({ done: run.steps.filter((s) => run.done[s.id]).length, of: run.steps.length });

// Who approves a step: the named people, or any Admin when none is named.
export function approversOf(step, members = []) {
  return step.approvers.length ? step.approvers : members.filter((m) => m.role === "owner").map((m) => lower(m.email));
}
export const votesOf = (run, stepId) => run.votes?.[stepId] ?? [];
export function waitingOn(run, step, members = []) {
  const yes = new Set(votesOf(run, step.id).filter((v) => v.ok).map((v) => v.by));
  return approversOf(step, members).filter((e) => !yes.has(e));
}

// What a person may do on the current step. role = the app role (lib/roles.js).
export function canAct(run, { email = "", role = "viewer", members = [] } = {}) {
  const step = currentStep(run);
  const me = lower(email);
  if (!step || role === "viewer") return { tick: false, approve: false };
  if (step.kind === "approval") {
    const named = approversOf(step, members);
    const mine = named.length ? named.includes(me) : role === "owner" || role === "developer"; // signed out, or no people yet: an Admin
    return { tick: false, approve: mine && !votesOf(run, step.id).some((v) => v.by === me && v.ok) };
  }
  if (step.kind === "check") return { tick: false, approve: false };
  return { tick: !step.assignee || step.assignee === me || role === "owner" || role === "developer", approve: false };
}

const withRun = (w, runId, fn) => { const cur = workflowsOf(w); return { ...cur, runs: cur.runs.map((r) => (r.id === runId ? fn(r) : r)) }; };
const finish = (run, at) => (run.steps.every((s) => run.done[s.id]) ? { ...run, status: "done", finishedAt: at } : run);
const logged = (run, e) => ({ ...run, log: [...(run.log ?? []), e] });

// Ticks the current step done (a task or a document).
export function completeStep(w, runId, { by = "", at = "", note = "" } = {}) {
  return withRun(w, runId, (run) => {
    const step = currentStep(run);
    if (!step || step.kind === "approval" || step.kind === "check") return run;
    return finish(logged({ ...run, done: { ...run.done, [step.id]: { at, by: lower(by), note: clean(note) } } }, { at, by: lower(by), step: step.name, what: "Done", note: clean(note) }), at);
  });
}
// Undoes the last step done (a correction), while the workflow is open or just finished.
export function reopenLast(w, runId, { by = "", at = "" } = {}) {
  return withRun(w, runId, (run) => {
    const doneSteps = run.steps.filter((s) => run.done[s.id]);
    const last = doneSteps[doneSteps.length - 1];
    if (!last || run.status === "stopped") return run;
    const done = { ...run.done }; delete done[last.id];
    const votes = { ...run.votes }; delete votes[last.id];
    return logged({ ...run, done, votes, status: "open", finishedAt: undefined }, { at, by: lower(by), step: last.name, what: "Reopened", note: "" });
  });
}
// An approver says yes or no on the current step. Yes from everyone needed (or any one) completes it.
// No stops the workflow, or keeps it on the step with the votes cleared, as the step says.
export function vote(w, runId, { by = "", at = "", ok = true, note = "", members = [] } = {}) {
  return withRun(w, runId, (run) => {
    const step = currentStep(run);
    const me = lower(by);
    if (!step || step.kind !== "approval") return run;
    const votes = [...votesOf(run, step.id).filter((v) => v.by !== me), { by: me, at, ok: !!ok, note: clean(note) }];
    let next = logged({ ...run, votes: { ...run.votes, [step.id]: votes } }, { at, by: me, step: step.name, what: ok ? "Approved" : "Not approved", note: clean(note) });
    if (!ok) {
      if (step.ifNot === "stay") return { ...next, votes: { ...next.votes, [step.id]: [] } };
      return { ...next, status: "stopped", stoppedAt: at, stoppedBy: me, stoppedNote: clean(note) };
    }
    const named = approversOf(step, members);
    const yes = new Set(votes.filter((v) => v.ok).map((v) => v.by));
    const enough = !named.length || (step.need === "any" ? named.some((e) => yes.has(e)) : named.every((e) => yes.has(e)));
    if (enough) next = finish({ ...next, done: { ...next.done, [step.id]: { at, by: me, note: "Approved" } } }, at);
    return next;
  });
}
// The checks Baywise does: every open run whose current step is a check that now passes moves on.
// ctxOf(run) returns what the check reads for that run's subject. Returns the same object when nothing moved.
export function runChecks(w, ctxOf, { at = "" } = {}) {
  const cur = workflowsOf(w);
  let moved = false;
  const runs = cur.runs.map((r0) => {
    let run = r0;
    for (let step = currentStep(run); step && step.kind === "check" && checkPasses(step.check, ctxOf(run)); step = currentStep(run)) {
      run = finish(logged({ ...run, done: { ...run.done, [step.id]: { at, by: "baywise", note: checkLabel(step.check) } } }, { at, by: "baywise", step: step.name, what: "Checked", note: checkLabel(step.check) }), at);
      moved = true;
    }
    return run;
  });
  return moved ? { ...cur, runs } : w;
}
export const stopRun = (w, runId, { by = "", at = "", note = "" } = {}) => withRun(w, runId, (run) => (run.status !== "open" ? run : logged({ ...run, status: "stopped", stoppedAt: at, stoppedBy: lower(by), stoppedNote: clean(note) }, { at, by: lower(by), step: "", what: "Stopped", note: clean(note) })));

// Every approval given on a subject's workflow, newest last: shown on the IC memo and the deal.
export function approvalsFor(w, subject) {
  const out = [];
  for (const run of workflowsOf(w).runs.filter((r) => r.subject?.kind === subject?.kind && r.subject?.id === subject?.id)) {
    for (const e of run.log ?? []) if (e.what === "Approved" || e.what === "Not approved") out.push({ ...e, workflow: run.name });
  }
  return out.sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

// ── Home, Actions Needed ──
// What waits for this person today: a step given to them (or to anyone, for an Admin) and an approval
// they are named on. `remind` is true once the step has waited its reminder days; `overdue` once past due.
// `told` lists the steps done in the last `toldDays` days that this person asked to be told about.
export function runActions(w, { email = "", role = "viewer", members = [], todayISO = "", fund = "", toldDays = 7 } = {}) {
  const me = lower(email);
  const todo = [], told = [];
  for (const run of workflowsOf(w).runs) {
    if (fund && run.subject?.fund && run.subject.fund !== fund) continue;
    for (const s of run.steps) {
      const d = run.done[s.id];
      if (d && s.tell.includes(me) && daysBetween(d.at, todayISO) <= toldDays && daysBetween(d.at, todayISO) >= 0) told.push({ runId: run.id, subject: run.subject, workflow: run.name, step: s.name, at: day(d.at), by: d.by });
    }
    const i = currentIndex(run);
    if (i < 0) continue;
    const step = run.steps[i];
    const may = canAct(run, { email, role, members });
    const mine = step.kind === "approval" ? may.approve : step.kind !== "check" && (step.assignee === me || (!step.assignee && (role === "owner" || role === "developer")));
    if (!mine) continue;
    const since = sinceOf(run, i), due = dueOf(run, i);
    const waited = todayISO ? daysBetween(since, todayISO) : 0;
    todo.push({ runId: run.id, subject: run.subject, workflow: run.name, stepNo: i + 1, of: run.steps.length, step: step.name, kind: step.kind, due, overdue: !!(due && todayISO && due < day(todayISO)), remind: step.remindDays != null && waited >= step.remindDays, waited });
  }
  todo.sort((a, b) => (b.overdue - a.overdue) || String(a.due ?? "9999").localeCompare(String(b.due ?? "9999")) || a.subject.name.localeCompare(b.subject.name));
  return { todo, told };
}

// The same list as items for Home's Actions Needed table (lib/home.js actionsAndCalendar `extra`).
const SUBJECT_TAB = { deal: "pipeline", sale: "forsale", lease: "leasing", asset: "assets", portfolio: "fundsummary" };
export function homeItems(w, who = {}) {
  return runActions(w, who).todo.map((t) => ({
    kind: "workflow", tab: SUBJECT_TAB[t.subject.kind] ?? "pipeline", asset: t.subject.name, fund: t.subject.fund || undefined, owner: lower(who.email), date: t.due ?? undefined,
    text: `${t.kind === "approval" ? "Approve" : "Workflow step"}: ${t.step} (${t.subject.name}, step ${t.stepNo} of ${t.of})${t.remind ? " · reminder" : ""}`,
  }));
}
