"use client";

// 1.3.1 (mockup picture H): a workflow in use, on the deal, sale or lease it
// was started on. It shows the step before, the current step and the step
// after; the person given the step ticks it done, and an approver gets
// Approve and Do not approve with a note. Every approval is kept with the
// name, the date and the note. The rules are in lib/workflows.js.
import { useState } from "react";
import {
  approvalsFor, canAct, completeStep, currentIndex, dueOf, kindLabel, listWorkflows, progress, reopenLast, runFor, startRun, stopRun, vote, waitingOn,
} from "@/lib/workflows";

const btn = "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40";
const primary = "rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40";
const us = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso ?? "")) ? `${+iso.slice(5, 7)}/${+iso.slice(8, 10)}` : "");

// who = { email, role, members, todayISO } (the page's wfWho). subject = { kind, id, name, fund }.
export default function WorkflowCard({ workflows, onChange, subject, who = {}, compact = false }) {
  const [note, setNote] = useState("");
  const [pick, setPick] = useState("");
  const [showAll, setShowAll] = useState(false);
  const run = runFor(workflows, subject);
  // 1.3.3, the phone rule (lib/phoneRule.js): on a phone a person completes a step given to them, or approves or
  // sends back with a short note. Starting, reopening and stopping a workflow are done on a computer.
  const canEdit = who.role && who.role !== "viewer" && !who.phone;
  const stamp = { by: who.email ?? "", at: who.todayISO ?? "" };
  const wrap = `rounded-lg border border-gray-200 bg-white p-3 text-xs ${compact ? "mt-1 max-w-[22rem]" : ""}`;

  if (!run || run.status !== "open") {
    const choices = listWorkflows(workflows).filter((d) => d.subject === subject.kind);
    const chosen = pick || choices[0]?.id || "";
    return (
      <div className={wrap} data-testid="workflow-card" data-state={run ? run.status : "none"}>
        <p className="text-sm font-semibold text-gray-900">Workflow</p>
        {run?.status === "done" && <p className="mt-0.5 text-emerald-700" data-testid="workflow-finished">{run.name}: finished {us(run.finishedAt)}, all {run.steps.length} steps done.</p>}
        {run?.status === "stopped" && <p className="mt-0.5 text-red-700" data-testid="workflow-stopped">{run.name}: stopped {us(run.stoppedAt)} by {run.stoppedBy || "an approver"}{run.stoppedNote ? ` ("${run.stoppedNote}")` : ""}.</p>}
        {!run && <p className="mt-0.5 text-gray-500">No workflow has been started on {subject.name || "this"}.</p>}
        {canEdit && choices.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select aria-label="Workflow to start" value={chosen} onChange={(e) => setPick(e.target.value)} className="max-w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-900" data-testid="workflow-pick">{choices.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.stepCount} steps)</option>)}</select>
            <button type="button" onClick={() => onChange(startRun(workflows, chosen, subject, stamp), `Workflow started: ${choices.find((d) => d.id === chosen)?.name} on ${subject.name}`)} className={primary} data-testid="workflow-start">Start</button>
          </div>
        )}
        {run && <Record workflows={workflows} subject={subject} />}
      </div>
    );
  }

  const i = currentIndex(run), step = run.steps[i], p = progress(run), may = canAct(run, who), due = dueOf(run, i);
  const waiting = step.kind === "approval" ? waitingOn(run, step, who.members ?? []) : [];
  const shown = showAll ? run.steps.map((s, k) => k) : [i - 1, i, i + 1].filter((k) => k >= 0 && k < run.steps.length);
  const overdue = due && who.todayISO && due < who.todayISO;
  return (
    <div className={wrap} data-testid="workflow-card" data-state="open" data-step={i + 1}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">{run.name} workflow</p>
        <span className="rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700" data-testid="workflow-progress">Step {i + 1} of {p.of}</span>
      </div>
      <ol className="mt-2 space-y-1.5">
        {shown.map((k) => {
          const s = run.steps[k], d = run.done[s.id], cur = k === i;
          return (
            <li key={s.id} className={`flex items-start gap-2 rounded-lg border p-2 ${cur ? "border-blue-500" : "border-gray-200"}`} data-testid="workflow-card-step" data-current={cur ? "yes" : "no"}>
              <span className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-semibold ${d ? "bg-emerald-50 text-emerald-700" : cur ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600"}`}>{d ? "✓" : k + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900">{s.name}</p>
                <p className="text-gray-500">
                  {d ? `${d.by === "baywise" ? "Baywise checked" : d.by || "Done"} · ${us(d.at)}${d.note && d.note !== "Approved" ? ` · ${d.note}` : ""}`
                    : cur && s.kind === "approval" ? `${(run.votes?.[s.id] ?? []).filter((v) => v.ok).map((v) => `${v.by} approved ${us(v.at)}`).concat(waiting.length ? [`waiting for ${waiting.join(", ")}`] : []).join(" · ")}`
                    : cur && s.kind === "check" ? "Baywise ticks this by itself"
                    : `${kindLabel(s.kind)}${s.assignee ? ` · ${s.assignee}` : ""}`}
                  {cur && due ? <span className={overdue ? "font-semibold text-red-700" : ""}> · due {us(due)}</span> : null}
                </p>
                {cur && (may.approve || may.tick) && (
                  <div className="mt-1.5 space-y-1.5">
                    <input data-view value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" aria-label="Note" maxLength={280} className="block w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs text-gray-900" data-testid="workflow-note" />
                    <div className="flex flex-wrap gap-2">
                      {may.approve && <button type="button" onClick={() => { onChange(vote(workflows, run.id, { ...stamp, ok: true, note, members: who.members ?? [] }), `Approved: ${s.name} (${subject.name})`); setNote(""); }} className={primary} data-testid="workflow-approve">Approve</button>}
                      {may.approve && <button type="button" onClick={() => { onChange(vote(workflows, run.id, { ...stamp, ok: false, note, members: who.members ?? [] }), `Not approved: ${s.name} (${subject.name})`); setNote(""); }} className={btn} data-testid="workflow-decline">Do not approve</button>}
                      {may.tick && <button type="button" onClick={() => { onChange(completeStep(workflows, run.id, { ...stamp, note }), `Workflow step done: ${s.name} (${subject.name})`); setNote(""); }} className={primary} data-testid="workflow-tick">Mark done</button>}
                    </div>
                  </div>
                )}
                {cur && !may.approve && !may.tick && s.kind !== "check" && <p className="mt-1 text-gray-500" data-testid="workflow-not-yours">{who.role === "viewer" ? "Read Only: you can follow the workflow, not act on it." : s.kind === "approval" ? "This approval is for the people named." : `This step is for ${s.assignee}.`}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => setShowAll(!showAll)} className={btn} data-testid="workflow-all">{showAll ? "Show fewer steps" : `Show all ${p.of} steps`}</button>
        {canEdit && p.done > 0 && <button type="button" onClick={() => onChange(reopenLast(workflows, run.id, stamp), `Workflow step reopened (${subject.name})`)} className={btn} data-testid="workflow-reopen">Reopen the last step</button>}
        {(who.role === "owner" || who.role === "developer") && !who.phone && <button type="button" onClick={() => { if (confirm(`Stop the ${run.name} workflow on ${subject.name}?`)) onChange(stopRun(workflows, run.id, { ...stamp, note }), `Workflow stopped (${subject.name})`); }} className={btn} data-testid="workflow-stop">Stop</button>}
      </div>
      <Record workflows={workflows} subject={subject} />
    </div>
  );
}

// Every approval given so far, with the name, the date and the note.
export function Record({ workflows, subject }) {
  const list = approvalsFor(workflows, subject);
  if (!list.length) return null;
  return (
    <ul className="mt-2 space-y-0.5 border-t border-gray-100 pt-2 text-gray-600" data-testid="workflow-approvals">
      {list.map((a, k) => <li key={k}><span className={a.what === "Approved" ? "font-semibold text-emerald-700" : "font-semibold text-red-700"}>{a.what}</span> · {a.step} · {a.by} · {us(a.at)}{a.note ? ` · "${a.note}"` : ""}</li>)}
    </ul>
  );
}
