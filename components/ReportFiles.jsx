"use client";
// 1.2.9: issued reports and custom report runs, listed in the Document Library
// (lib/reportFiles.js). Each is kept on its portfolio; Open goes to it on the
// Reports screen, where it is read and downloaded as PDF or Excel.
import { usDate } from "@/lib/format";

export default function ReportFiles({ rows = [], onOpen }) {
  return (
    <section className="mt-6 space-y-2 text-gray-900" data-testid="report-files">
      <div>
        <h3 className="text-sm font-semibold">Reports {rows.length > 0 && <span className="ml-1 rounded-full bg-blue-50 px-1.5 text-xs font-normal text-blue-700" data-testid="report-files-count">{rows.length}</span>}</h3>
        <p className="text-xs text-gray-500">Issued Performance and Risk Reports, and every filed run of a saved Custom Report. Each keeps the figures it was issued with. Open one to read it or download it.</p>
      </div>
      {rows.length === 0 ? <p className="text-xs text-gray-500">No report has been issued yet. Issue one from Library → Reports.</p> : (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white text-xs">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-testid="report-file" data-kind={r.kind}>
              <span className="min-w-0"><b className="block text-sm font-medium">{r.title}</b><span className="text-gray-500">{r.name}{r.name !== r.portfolio ? ` · ${r.portfolio}` : ""} · {r.period} · v{r.v} · {usDate(r.date)}{r.by ? ` by ${r.by}` : ""}</span></span>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">{r.kind === "custom" ? "Filed" : "Issued"}</span>
                <button type="button" onClick={() => onOpen(r.target)} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium text-blue-700 hover:bg-blue-50" data-testid="report-file-open">Open</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
