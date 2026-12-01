// 1.2.6: an IC memo as an editable Word file (.docx), written here without a library: a stored zip (the
// same container lib/xlsx.js writes) holding the document's XML. Headings, paragraphs and tables only, so it
// opens in Word, Pages and Google Docs and every line can be edited. Pictures and the unit diagram are in the
// PDF; the Word file names them.
import { zipStore } from "@/lib/xlsx";
import { DIAGRAM_KEY, decisionLabel, usDate } from "@/lib/icMemo";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
const run = (text, { bold = false, size = 21, color = "", italic = false } = {}) => `<w:r><w:rPr>${bold ? "<w:b/>" : ""}${italic ? "<w:i/>" : ""}${color ? `<w:color w:val="${color}"/>` : ""}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const p = (text, o = {}) => `<w:p><w:pPr><w:spacing w:after="${o.after ?? 100}"/>${o.right ? '<w:jc w:val="right"/>' : ""}</w:pPr>${run(text, o)}</w:p>`;
const cell = (text, { w, bold = false, fill = "", right = false }) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}</w:tcPr><w:p><w:pPr><w:spacing w:after="0"/>${right ? '<w:jc w:val="right"/>' : ""}</w:pPr>${run(text, { bold, size: 18 })}</w:p></w:tc>`;
const BORDERS = '<w:tblBorders>' + ["top", "left", "bottom", "right", "insideH", "insideV"].map((k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="C8CDD5"/>`).join("") + "</w:tblBorders>";
const WIDTH = 9360; // a letter page between one-inch margins, in twentieths of a point
function tbl(head, rows, { base = -1, total = false } = {}) {
  const cols = Math.max(head?.length ?? 0, ...rows.map((r) => r.length));
  const first = cols > 2 ? Math.round(WIDTH * 0.34) : Math.round(WIDTH * 0.45);
  const rest = cols > 1 ? Math.floor((WIDTH - first) / (cols - 1)) : 0;
  const w = (i) => (i === 0 ? first : rest);
  const tr = (r, o = {}) => `<w:tr>${Array.from({ length: cols }, (_, i) => cell(r[i] ?? "", { w: w(i), right: i > 0, ...o })).join("")}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${WIDTH}" w:type="dxa"/>${BORDERS}</w:tblPr>${head ? tr(head, { bold: true, fill: "F2F4F7" }) : ""}${rows.map((r, i) => tr(r, { bold: i === base || (total && i === rows.length - 1), fill: i === base ? "EEF4FF" : "" })).join("")}</w:tbl>${p("", { after: 60 })}`;
}

// view: lib/icMemo.js memoView(...). memo: the record (its status, dates and decision). Returns the document's XML.
export function memoDocumentXml(view, memo = {}, { version = 1 } = {}) {
  const out = [];
  out.push(p(view.heading, { bold: true, size: 36, color: "0F2A43", after: 40 }));
  out.push(p(view.subheading, { size: 24, after: 40 }));
  out.push(p(`${memo.status === "issued" ? `Issued ${usDate(memo.issuedAt)}${memo.issuedBy ? ` by ${memo.issuedBy}` : ""}` : `Draft as of ${usDate(view.asOf)}`} · version ${version}`, { color: "667085", size: 18, after: 160 }));
  if (memo.decision) out.push(p(`Committee decision: ${decisionLabel(memo.decision.result)}${memo.decision.date ? `, ${usDate(memo.decision.date)}` : ""}${memo.decision.conditions ? `. Conditions: ${memo.decision.conditions}` : ""}`, { bold: true, after: 160 }));
  const open = view.sections.filter((s) => s.status === "open");
  if (open.length) {
    out.push(p("Not finalized", { bold: true, color: "B54708" }));
    for (const s of open) out.push(p(`• ${s.title}: ${s.open}`, { color: "7A3306", size: 19, after: 40 }));
    out.push(p("", { after: 100 }));
  }
  view.sections.forEach((s, i) => {
    out.push(p(`${i + 1}. ${s.title}${s.status === "open" ? "  (not finalized)" : ""}`, { bold: true, size: 26, color: "0F2A43", after: 80 }));
    for (const b of s.blocks) {
      if (b.kind === "draft" || b.kind === "text") for (const line of String(b.text ?? "").split("\n")) out.push(p(line));
      else if (b.kind === "note") out.push(p(b.text, { color: "667085", size: 17, italic: true }));
      else if (b.kind === "kv") out.push(tbl(null, b.rows));
      else if (b.kind === "table") out.push(tbl(b.head, b.rows, { base: b.base ?? -1, total: !!b.total }));
      else if (b.kind === "diagram") out.push(tbl(["Unit", "Tenant", "SF", "Lease"], b.units.map((u) => [u.name, u.tenant || "Vacant", Math.round(u.sf).toLocaleString("en-US"), DIAGRAM_KEY.find(([k]) => k === u.status)?.[1] ?? ""])));
      else if (b.kind === "photos") out.push(p("The pictures are in the PDF of this memo.", { color: "667085", size: 17, italic: true }));
      else if (b.kind === "map" && b.query) out.push(p(`Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.query)}`, { color: "1D4ED8", size: 18 }));
    }
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${out.join("")}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

export function memoDocx(view, memo = {}, opts = {}) {
  return zipStore([
    ["[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ["_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ["word/document.xml", memoDocumentXml(view, memo, opts)],
  ], "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
}
