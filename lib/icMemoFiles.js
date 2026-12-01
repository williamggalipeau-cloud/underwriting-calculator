// 1.2.7 (user, 12/1: "all documents should be stored in the library"): the
// IC memos as a list, for the Document Library, Acquisition Documents and
// Disposition Documents. A memo is kept on its Pipeline deal or on its sale
// (lib/icMemo.js); this only lists them and says where each one opens.
import { memoTitle, MEMO_TYPES } from "./icMemo.js";

const row = (m, name, portfolio, target) => ({
  id: m.id, type: m.type, title: memoTitle(m.type), side: MEMO_TYPES[m.type]?.side ?? target.side, name, portfolio,
  status: m.status === "issued" ? "issued" : "draft", date: m.status === "issued" ? m.issuedAt || m.createdAt || "" : m.createdAt || "",
  decision: m.decision?.result ?? "", target: { ...target, memoId: m.id },
});

// side: "acq", "disp" or "" for both. Newest first.
export function memoFiles(pipeline = [], deals = [], { side = "" } = {}) {
  const rows = [];
  if (side !== "disp") for (const r of pipeline ?? []) for (const m of r.icMemos ?? []) rows.push(row(m, r.name || "Pipeline deal", r.fund || "", { side: "acq", rowId: r.id }));
  if (side !== "acq") for (const d of deals ?? []) for (const s of d.inputs?.dispositions ?? []) for (const m of s.icMemos ?? []) {
    rows.push(row(m, `${d.inputs.propertyName || "Asset"}${s.scope === "partial" ? " (part)" : ""}`, d.inputs.fundName || "", { side: "disp", dealId: d.id, saleId: s.id }));
  }
  return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
}
