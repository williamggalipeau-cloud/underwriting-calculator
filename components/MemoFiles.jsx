"use client";
// 1.2.7: the IC memos listed with the other documents (lib/icMemoFiles.js).
// Opening one goes to the memo on its deal, where it is edited, issued and
// downloaded as PDF or Word.
import { usDate } from "@/lib/format";

export default function MemoFiles({ rows = [], onOpen, where = "" }) {
  return (
    <section className="mt-6 space-y-2 text-gray-900" data-testid="memo-files">
      <div>
        <h3 className="text-sm font-semibold">IC memos {rows.length > 0 && <span className="ml-1 rounded-full bg-blue-50 px-1.5 text-xs font-normal text-blue-700" data-testid="memo-files-count">{rows.length}</span>}</h3>
        <p className="text-xs text-gray-500">Investment committee memos made by the app{where ? ` (${where})` : ""}. Each is kept on its deal; open one to read it, edit it, issue it or download it as PDF or Word.</p>
      </div>
      {rows.length === 0 ? <p className="text-xs text-gray-500">No IC memos yet. Create one from a Pipeline deal or an asset for sale.</p> : (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white text-xs">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-testid="memo-file" data-side={r.side} data-status={r.status}>
              <span className="min-w-0"><b className="block text-sm font-medium">{r.title}</b><span className="text-gray-500">{r.name}{r.portfolio ? ` · ${r.portfolio}` : ""} · {r.status === "issued" ? "Issued" : "Draft"}{r.date ? ` ${usDate(r.date)}` : ""} · PDF and Word</span></span>
              <span className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 ${r.status === "issued" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{r.status === "issued" ? "Issued" : "Draft"}</span>
                <button type="button" onClick={() => onOpen(r.target)} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-50" data-testid="memo-file-open">Open</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
