"use client";

// 1.3.3, "Report a problem" (lib/problemReports.js). ReportProblemBox: what a person fills in, from the button in
// the footer of every page, on a computer and on a phone. ProblemReportsCard: the list an Admin sees in Setup.
import { useState } from "react";
import { REPORT_LABEL, REPORT_MAX, REPORT_SENT, canSend, contextLine, openReports, reportDay, sendReport } from "@/lib/problemReports";

const btn = "rounded-lg border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40";

export function ReportProblemBox({ workspaceId, context, onClose, onSent }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }
  async function send() {
    if (busy || !canSend(text)) return;
    setBusy(true); setMsg(null);
    const r = await sendReport(workspaceId, text, context);
    setBusy(false);
    setMsg({ ok: r.ok, text: r.ok ? REPORT_SENT : r.error });
    if (r.ok) { setText(""); onSent?.(); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/40 sm:items-center" onClick={onClose} data-testid="report-dim">
      <div role="dialog" aria-modal="true" aria-label={REPORT_LABEL} data-testid="report-box" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 text-left text-gray-900 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold">{REPORT_LABEL}</h2>
          <button type="button" onClick={onClose} aria-label="Close" data-testid="report-close" className="flex h-8 w-8 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100">✕</button>
        </div>
        {msg?.ok ? (
          <>
            <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900" role="status" data-testid="report-sent">{msg.text}</p>
            <div className="mt-3 flex justify-end"><button type="button" autoFocus onClick={onClose} className={`${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`} data-testid="report-done">Close</button></div>
          </>
        ) : (
          <>
            <p className="mt-1 text-[13px] leading-5 text-gray-600">Say what went wrong, in your own words. It goes to your firm&apos;s Admins.</p>
            <textarea autoFocus value={text} onChange={(e) => setText(e.target.value.slice(0, REPORT_MAX))} rows={5} aria-label="What went wrong" placeholder="What went wrong?" data-testid="report-text"
              className="mt-3 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900" />
            <p className="mt-2 text-xs text-gray-500" data-testid="report-context">Baywise adds: {contextLine(context)}.</p>
            {msg && !msg.ok && <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" role="alert" data-testid="report-error">{msg.text}</p>}
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={onClose} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`}>Cancel</button>
              <button type="button" onClick={send} disabled={busy || !canSend(text)} className={`${btn} border-blue-600 bg-blue-600 text-white hover:bg-blue-700`} data-testid="report-send">{busy ? "Sending…" : "Send"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// rows: the firm's reports (null: the database script has not been run). onMark(id, done).
export function ProblemReportsCard({ rows, onMark, onRefresh }) {
  const [showDone, setShowDone] = useState(false);
  const open = openReports(rows), done = (rows ?? []).filter((r) => r.doneAt);
  const list = showDone ? [...open, ...done] : open;
  return (
    <div className="px-4 py-3" data-testid="problem-reports">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm text-gray-700">Problems reported<span className="block text-xs text-gray-500" data-testid="problem-reports-summary">{rows === null ? "Not set up yet: run supabase/release_1_3_3.sql in Supabase." : `${open.length} open · ${done.length} done. Sent by your colleagues with the ${REPORT_LABEL} button at the bottom of every page.`}</span></p>
        {rows !== null && <button type="button" onClick={onRefresh} className={`${btn} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`} data-testid="problem-reports-refresh">Refresh</button>}
      </div>
      {rows !== null && (
        <>
          {list.length === 0 ? <p className="mt-2 text-xs text-gray-500" data-testid="problem-reports-none">No open reports.</p> : (
            <ul className="mt-2 space-y-2">
              {list.map((r) => (
                <li key={r.id} className={`rounded-lg border p-3 text-sm ${r.doneAt ? "border-gray-200 bg-gray-50 text-gray-600" : "border-gray-300 bg-white text-gray-900"}`} data-testid="problem-report" data-done={r.doneAt ? "yes" : "no"}>
                  <p className="whitespace-pre-wrap break-words" data-testid="problem-report-text">{r.text}</p>
                  <p className="mt-1 text-xs text-gray-500" data-testid="problem-report-meta">{r.by || "Someone in your firm"} · {reportDay(r.at)} · {contextLine(r.context)}{r.context?.sample ? " · sample" : ""}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {r.doneAt
                      ? <><span className="text-xs text-emerald-800">Done {reportDay(r.doneAt)}{r.doneBy ? ` by ${r.doneBy}` : ""}</span><button type="button" onClick={() => onMark(r.id, false)} className="text-xs font-semibold text-primary underline" data-testid="problem-report-reopen">Open again</button></>
                      : <button type="button" onClick={() => onMark(r.id, true)} className={`${btn} border-gray-300 bg-white py-1.5 text-xs text-gray-700 hover:bg-gray-50`} data-testid="problem-report-done">Mark done</button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {done.length > 0 && <button type="button" onClick={() => setShowDone((v) => !v)} className="mt-2 text-xs font-semibold text-primary underline" data-testid="problem-reports-toggle">{showDone ? "Hide done reports" : `Show ${done.length} done`}</button>}
        </>
      )}
    </div>
  );
}
