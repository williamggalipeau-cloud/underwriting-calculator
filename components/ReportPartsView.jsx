"use client";

// 1.2.9: the Operations, Debt and risk, and Activity parts of a report
// (lib/reportParts.js), as tables. Each part can be left out of the report
// (user, 12/1: "3 ok"); Performance is the report itself and always stays.
import { OPTIONAL_PARTS, partCell, partLabel } from "@/lib/reportParts";

const right = (u) => u !== "text" && u !== "date";

export function PartTable({ t }) {
  return (
    <div className="space-y-1" data-testid={`part-table-${t.key}`}>
      <h4 className="text-sm font-semibold text-gray-800">{t.title}</h4>
      {t.note && <p className="text-xs text-gray-500">{t.note}</p>}
      {t.rows.length === 0 ? (
        <p className="rounded-lg border border-gray-200 px-3 py-2 text-xs text-gray-500" data-testid={`part-empty-${t.key}`}>{t.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-xs tabular-nums">
            <thead className="bg-gray-50 text-gray-500">
              <tr>{t.cols.map(([l, u]) => <th key={l} className={`px-2.5 py-2 font-medium ${right(u) ? "text-right" : "text-left"}`}>{l}</th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((row, i) => (
                <tr key={i} className="border-t border-gray-100">
                  {row.map((v, k) => <td key={k} className={`px-2.5 py-1.5 ${right(t.cols[k][1]) ? "text-right" : ""}`}>{partCell(v, t.cols[k][1])}</td>)}
                </tr>
              ))}
            </tbody>
            {t.total && (
              <tfoot>
                <tr className="border-t border-gray-300 bg-gray-50 font-semibold" data-testid={`part-total-${t.key}`}>
                  {t.total.map((v, k) => <td key={k} className={`px-2.5 py-1.5 ${right(t.cols[k][1]) ? "text-right" : ""}`}>{v == null ? "" : partCell(v, t.cols[k][1])}</td>)}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
}

// parts: what the report holds. omit: the parts left out. onOmit(list) saves the choice.
export default function ReportPartsView({ parts = [], omit = [], onOmit = null }) {
  return (
    <div className="space-y-4" data-testid="report-parts">
      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs" data-testid="report-part-picker">
        <p className="font-semibold text-gray-700">Parts of this report</p>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          <label className="flex items-center gap-1.5 text-gray-500"><input type="checkbox" checked disabled readOnly /> {partLabel("performance")}</label>
          {OPTIONAL_PARTS.map((k) => (
            <label key={k} className="flex items-center gap-1.5 text-gray-800">
              <input type="checkbox" data-testid={`part-on-${k}`} checked={!omit.includes(k)} disabled={!onOmit} onChange={(e) => onOmit?.(e.target.checked ? omit.filter((x) => x !== k) : [...omit, k])} />
              {partLabel(k)}
            </label>
          ))}
        </div>
        <p className="mt-1 text-gray-500">Untick a part to leave it out of this report, its PDF and its Excel file.</p>
      </div>
      {parts.map((p) => (
        <section key={p.key} className="space-y-3 rounded-xl border border-gray-200 bg-white p-3" data-testid={`report-part-${p.key}`}>
          <h3 className="text-base font-semibold text-gray-900">{p.label}</h3>
          {p.tables.map((t) => <PartTable key={t.key} t={t} />)}
          {p.pointer && <p className="text-xs italic text-gray-500" data-testid={`part-pointer-${p.key}`}>{p.pointer}</p>}
        </section>
      ))}
    </div>
  );
}
