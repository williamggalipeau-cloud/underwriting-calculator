"use client";

// 1.3.1 (mockup pictures D to G): Setup → Workflows, for Admins. The list of
// the workflows the firm uses (the defaults Baywise ships and the firm's own,
// each with Edit and Copy), "Set up a new workflow" from one of them or from
// blank, and the step list: a plain list in order, each step opened to change
// who does it, who approves, when it is due, when to remind and who is told.
// All the rules are in lib/workflows.js; this file only draws them.
import { useState } from "react";
import {
  CHECKS, IF_NOT, STEP_KINDS, SUBJECTS, addStep, canDelete, copyWorkflow, deleteWorkflow, kindLabel, listWorkflows, moveStep, newWorkflow,
  removeStep, resetDefault, saveWorkflow, stepSummary, subjectLabel, updateStep, workflowProblems,
} from "@/lib/workflows";

const card = "rounded-xl border border-gray-200 bg-white";
const btn = "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40";
const primary = "rounded-lg border border-blue-600 bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40";
const field = "mt-0.5 block w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900";
const label = "block text-xs text-gray-500";
const KIND_CHIP = { task: "bg-gray-100 text-gray-600", document: "bg-gray-100 text-gray-600", approval: "bg-amber-50 text-amber-800", check: "bg-emerald-50 text-emerald-700" };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// A list of people to tick (approvers, who is told). Emails that are no longer at the firm stay ticked and can be unticked.
function People({ value, onChange, members, testId }) {
  const all = [...new Set([...members.map((m) => String(m.email).toLowerCase()), ...value])];
  if (!all.length) return <p className="mt-0.5 text-xs text-gray-500">Sign in and add people under People to name them here.</p>;
  return (
    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1" data-testid={testId}>
      {all.map((e) => (
        <label key={e} className="flex items-center gap-1.5 text-sm text-gray-800">
          <input type="checkbox" checked={value.includes(e)} onChange={(ev) => onChange(ev.target.checked ? [...value, e] : value.filter((x) => x !== e))} />
          <span className="break-all">{e}</span>
        </label>
      ))}
    </div>
  );
}

function StepForm({ step, no, members, onPatch, onRemove, onClose }) {
  const num = (v) => (v === "" ? null : v);
  return (
    <div className="mt-2 space-y-2 border-t border-gray-100 pt-2" data-testid="step-form">
      <label className={label}>Name<input value={step.name} onChange={(e) => onPatch({ name: e.target.value })} className={field} data-testid="step-name" /></label>
      <label className={label}>Kind of step
        <select value={step.kind} onChange={(e) => onPatch({ kind: e.target.value })} className={field} data-testid="step-kind">{STEP_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <span className="mt-0.5 block">{STEP_KINDS.find(([v]) => v === step.kind)?.[2]}</span>
      </label>
      {step.kind === "approval" && (
        <>
          <div className={label}>Approvers<People value={step.approvers} onChange={(v) => onPatch({ approvers: v })} members={members.filter((m) => m.role !== "viewer")} testId="step-approvers" />{!step.approvers.length && <span className="mt-0.5 block">No one ticked: any Admin approves.</span>}</div>
          {step.approvers.length > 1 && <label className={label}>Needs<select value={step.need} onChange={(e) => onPatch({ need: e.target.value })} className={field} data-testid="step-need"><option value="all">All of them</option><option value="any">Any one of them</option></select></label>}
          <label className={label}>If not approved<select value={step.ifNot} onChange={(e) => onPatch({ ifNot: e.target.value })} className={field} data-testid="step-ifnot">{IF_NOT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </>
      )}
      {step.kind === "check" && <label className={label}>What Baywise checks<select value={step.check ?? ""} onChange={(e) => onPatch({ check: e.target.value })} className={field} data-testid="step-check">{CHECKS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>}
      {(step.kind === "task" || step.kind === "document") && (
        <label className={label}>Who does it
          <select value={step.assignee} onChange={(e) => onPatch({ assignee: e.target.value })} className={field} data-testid="step-assignee">
            <option value="">Anyone who can change data</option>
            {[...new Set([...members.filter((m) => m.role !== "viewer").map((m) => String(m.email).toLowerCase()), ...(step.assignee ? [step.assignee] : [])])].map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className={label}>Due, days after {no > 1 ? `step ${no - 1}` : "the start"}<input type="number" min="0" inputMode="numeric" value={step.dueDays ?? ""} onChange={(e) => onPatch({ dueDays: num(e.target.value) })} placeholder="No due date" className={field} data-testid="step-due" /></label>
        {step.kind !== "check" && <label className={label}>Remind after, days<input type="number" min="0" inputMode="numeric" value={step.remindDays ?? ""} onChange={(e) => onPatch({ remindDays: num(e.target.value) })} placeholder="No reminder" className={field} data-testid="step-remind" /></label>}
      </div>
      <div className={label}>Tell when done<People value={step.tell} onChange={(v) => onPatch({ tell: v })} members={members} testId="step-tell" /></div>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={onClose} className={primary} data-testid="step-done">Done</button>
        <button type="button" onClick={onRemove} className={btn} data-testid="step-remove">Remove this step</button>
      </div>
    </div>
  );
}

function Editor({ start, workflows, members, onSave, onCancel, onReset }) {
  const [def, setDef] = useState(start);
  const [open, setOpen] = useState(null);
  const [drag, setDrag] = useState(null);
  const problems = workflowProblems(def, workflows);
  return (
    <section className={card} data-testid="workflow-editor">
      <div className="border-b border-gray-100 px-4 py-2.5">
        <p className="text-xs text-gray-500">Setup · Workflows</p>
        <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900">{def.name || "New workflow"} <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600" data-testid="workflow-editor-count">{plural(def.steps.length, "step")}</span></h3>
      </div>
      <div className="space-y-3 px-4 py-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={label}>Name<input value={def.name} onChange={(e) => setDef({ ...def, name: e.target.value })} className={field} data-testid="workflow-name" /></label>
          <label className={label}>Used for<select value={def.subject} onChange={(e) => setDef({ ...def, subject: e.target.value })} className={field} data-testid="workflow-subject">{SUBJECTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <p className="text-xs text-gray-500">A plain list, in order. Use the arrows (or drag on a computer) to reorder, and tap a step to change it. There are no branches: a step that says &quot;go back&quot; is done by a person.</p>
        <ol className="space-y-1.5" data-testid="workflow-steps">
          {def.steps.map((s, i) => (
            <li key={s.id} data-testid="workflow-step" data-kind={s.kind} draggable={open !== s.id} onDragStart={() => setDrag(s.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag && drag !== s.id) setDef(moveStep(def, drag, i)); setDrag(null); }}
              className={`rounded-lg border bg-white p-2 ${open === s.id ? "border-blue-500" : "border-gray-200"}`}>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600">{i + 1}</span>
                <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id} className="min-w-0 flex-1 text-left" data-testid="step-open">
                  <span className="block text-sm font-semibold text-gray-900">{s.name || "(no name)"}</span>
                  <span className="text-xs text-gray-500"><span className={`mr-1.5 rounded-full px-2 py-0.5 font-semibold ${KIND_CHIP[s.kind]}`}>{kindLabel(s.kind)}</span>{stepSummary(s, i)}</span>
                </button>
                <span className="flex flex-none gap-1">
                  <button type="button" disabled={i === 0} onClick={() => setDef(moveStep(def, s.id, i - 1))} aria-label={`Move step ${i + 1} up`} className={`${btn} px-2`} data-testid="step-up">↑</button>
                  <button type="button" disabled={i === def.steps.length - 1} onClick={() => setDef(moveStep(def, s.id, i + 1))} aria-label={`Move step ${i + 1} down`} className={`${btn} px-2`} data-testid="step-down">↓</button>
                </span>
              </div>
              {open === s.id && <StepForm step={s} no={i + 1} members={members} onPatch={(p) => setDef(updateStep(def, s.id, p))} onRemove={() => { setDef(removeStep(def, s.id)); setOpen(null); }} onClose={() => setOpen(null)} />}
            </li>
          ))}
        </ol>
        {problems.length > 0 && <ul className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="workflow-problems">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { const next = addStep(def); setDef(next); setOpen(next.steps[next.steps.length - 1].id); }} className={btn} data-testid="step-add">Add a step</button>
          <button type="button" disabled={problems.length > 0} onClick={() => onSave(def)} className={primary} data-testid="workflow-save">Save</button>
          <button type="button" onClick={onCancel} className={btn} data-testid="workflow-cancel">Cancel</button>
          {onReset && <button type="button" onClick={onReset} className={btn} data-testid="workflow-reset">Put back the Baywise default</button>}
        </div>
        <p className="text-xs text-gray-500">Four kinds of step, fixed by Baywise: Task, Document, Approval, and a check Baywise does from its own records. A workflow already started on a deal keeps the steps it started with.</p>
      </div>
    </section>
  );
}

export default function SetupWorkflows({ workflows, onChange, members = [], email = "", todayISO = "" }) {
  const [view, setView] = useState({ mode: "list" }); // list | new | edit
  const [form, setForm] = useState({ name: "", subject: "deal", from: "" });
  const list = listWorkflows(workflows);
  const who = { by: email, at: todayISO };

  if (view.mode === "edit") {
    return <Editor key={view.def.id} start={view.def} workflows={workflows} members={members}
      onSave={(def) => { onChange(saveWorkflow(workflows, def, who), `Workflow saved: ${def.name}`); setView({ mode: "list" }); }}
      onCancel={() => setView({ mode: "list" })}
      onReset={view.def.builtIn && view.def.edited ? () => { onChange(resetDefault(workflows, view.def.id), `Workflow put back to the Baywise default: ${view.def.name}`); setView({ mode: "list" }); } : null} />;
  }
  if (view.mode === "new") {
    const blankName = !form.name.trim();
    return (
      <section className={card} data-testid="workflow-new">
        <h3 className="border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Set up a new workflow</h3>
        <div className="space-y-3 px-4 py-3">
          <label className={label}>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} data-testid="workflow-new-name" /></label>
          <label className={label}>Used for<select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={field} data-testid="workflow-new-subject">{SUBJECTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className={label}>Start from
            <div className="mt-1 space-y-1.5" role="radiogroup" aria-label="Start from">
              {[...list.map((d) => ({ id: d.id, name: d.name, sub: plural(d.stepCount, "step") })), { id: "", name: "Blank", sub: "no steps yet" }].map((o) => (
                <button key={o.id || "blank"} type="button" role="radio" aria-checked={form.from === o.id} onClick={() => setForm({ ...form, from: o.id })} data-testid={`workflow-from-${o.id || "blank"}`}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${form.from === o.id ? "border-blue-500 bg-blue-50" : "border-gray-200 bg-white"}`}>
                  <span className="font-semibold text-gray-900">{o.name}</span><span className="text-xs text-gray-500">{o.sub}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={blankName} onClick={() => setView({ mode: "edit", def: newWorkflow(workflows, { name: form.name, subject: form.subject, from: form.from || null }) })} className={primary} data-testid="workflow-new-continue">Continue</button>
            <button type="button" onClick={() => setView({ mode: "list" })} className={btn}>Cancel</button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={card} data-testid="setup-workflows">
      <h3 className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-900">Workflows <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Admins only</span></h3>
      <p className="px-4 pt-3 text-xs text-gray-500">Every workflow your firm uses: the ones Baywise ships and your own. A workflow is started on a deal, a sale or a lease from its own page.</p>
      <ul className="divide-y divide-gray-100">
        {list.map((d) => (
          <li key={d.id} className="px-4 py-3" data-testid="workflow-row" data-id={d.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">{d.name}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${d.builtIn ? "bg-gray-100 text-gray-600" : "bg-blue-50 text-blue-700"}`}>{d.builtIn ? (d.edited ? "Baywise default, edited" : "Baywise default") : "Your firm's"}</span>
            </div>
            <p className="text-xs text-gray-500" data-testid="workflow-row-sub">{plural(d.stepCount, "step")} · {plural(d.approvalCount, "approval")} · for {subjectLabel(d.subject).toLowerCase()}{d.copiedFrom ? ` · copied from ${d.copiedFrom}` : ""} · {d.inUse ? `in use on ${d.inUse}` : "not in use"}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => setView({ mode: "edit", def: d })} className={btn} data-testid="workflow-edit">Edit</button>
              <button type="button" onClick={() => onChange(copyWorkflow(workflows, d.id, who), `Workflow copied: ${d.name}`)} className={btn} data-testid="workflow-copy">Copy</button>
              {!d.builtIn && <button type="button" disabled={!canDelete(workflows, d.id)} title={canDelete(workflows, d.id) ? undefined : "A workflow in use cannot be deleted."} onClick={() => { if (confirm(`Delete the workflow "${d.name}"?`)) onChange(deleteWorkflow(workflows, d.id), `Workflow deleted: ${d.name}`); }} className={btn} data-testid="workflow-delete">Delete</button>}
            </div>
          </li>
        ))}
      </ul>
      <div className="border-t border-gray-100 px-4 py-3">
        <button type="button" onClick={() => { setForm({ name: "", subject: "deal", from: "" }); setView({ mode: "new" }); }} className={primary} data-testid="workflow-new-open">Set up a new workflow</button>
      </div>
    </section>
  );
}
