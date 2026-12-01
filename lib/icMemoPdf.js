// 1.2.6: an IC memo as a PDF (portrait, letter). The heading is the memo's type, large, at the top of page 1;
// the sections that are not finalized are listed in a box under it and marked on their own headings.
// photos: [{ img: a data URL, caption }] loaded by the caller (lib/businessPlanExtras.js loads the asset's).
import { stampPdf } from "@/lib/pdfHeader";
import { DIAGRAM_KEY, decisionLabel, usDate } from "@/lib/icMemo";

const t = (s) => String(s ?? "").replace(/[—–]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[→]/g, "->").replace(/−/g, "-").replace(/[^\x20-\xFF\n]/g, "");
const FILL = { soon: [254, 236, 235], mid: [255, 244, 229], later: [232, 245, 238], vacant: [238, 240, 243] };

export async function icMemoPdf(view, memo = {}, { version = 1, photos = [] } = {}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 54;
  let y = 64;
  const room = (h) => { if (y + h > H - 54) { doc.addPage(); y = 60; } };
  const text = (s, { size = 10, bold = false, color = [16, 24, 40], gap = 5, italic = false } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : italic ? "italic" : "normal").setFontSize(size).setTextColor(...color);
    for (const line of doc.splitTextToSize(t(s), W - 2 * M)) { room(size + 3); doc.text(line, M, y); y += size + 3; }
    y += gap;
  };
  const tableOf = (head, rows, { base = -1, total = false } = {}) => {
    room(40);
    autoTable(doc, { startY: y - 6, margin: { left: M, right: M }, theme: "grid", styles: { fontSize: 8.5, cellPadding: 3, textColor: [16, 24, 40] }, headStyles: { fillColor: [242, 244, 247], textColor: [71, 84, 103], fontStyle: "bold" },
      columnStyles: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, { halign: i ? "right" : "left" }])),
      head: head ? [head.map(t)] : undefined, body: rows.map((r) => r.map(t)),
      didParseCell: (c) => { if (c.section === "body" && (c.row.index === base || (total && c.row.index === rows.length - 1))) { c.cell.styles.fontStyle = "bold"; if (c.row.index === base) c.cell.styles.fillColor = [238, 244, 255]; } } });
    y = doc.lastAutoTable.finalY + 16;
  };

  // The heading.
  doc.setFont("helvetica", "bold").setFontSize(22).setTextColor(15, 42, 67).text(t(view.heading), M, y); y += 22;
  doc.setFont("helvetica", "normal").setFontSize(13).setTextColor(16, 24, 40).text(t(view.subheading), M, y); y += 16;
  doc.setFontSize(9).setTextColor(102, 112, 133).text(t(`${memo.status === "issued" ? `Issued ${usDate(memo.issuedAt)}${memo.issuedBy ? ` by ${memo.issuedBy}` : ""}` : `Draft as of ${usDate(view.asOf)}`} · version ${version} · Baywise`), M, y); y += 8;
  doc.setDrawColor(15, 42, 67).setLineWidth(1.5).line(M, y, W - M, y); y += 20;
  if (memo.decision) text(`Committee decision: ${decisionLabel(memo.decision.result)}${memo.decision.date ? `, ${usDate(memo.decision.date)}` : ""}${memo.decision.conditions ? `. Conditions: ${memo.decision.conditions}` : ""}`, { bold: true, gap: 8 });
  const open = view.sections.filter((s) => s.status === "open");
  if (open.length) {
    text("Not finalized", { bold: true, color: [181, 71, 8], gap: 2 });
    for (const s of open) text(`- ${s.title}: ${s.open}`, { size: 9, color: [122, 51, 6], gap: 1 });
    y += 10;
  }
  view.sections.forEach((s, i) => {
    room(46);
    doc.setFont("helvetica", "bold").setFontSize(12.5).setTextColor(15, 42, 67).text(t(`${i + 1}. ${s.title}`), M, y);
    if (s.status === "open") { const w = doc.getTextWidth(t(`${i + 1}. ${s.title}`)); doc.setFontSize(8.5).setTextColor(181, 71, 8).text("NOT FINALIZED", M + w + 8, y); }
    y += 5; doc.setDrawColor(228, 231, 236).setLineWidth(0.7).line(M, y, W - M, y); y += 15;
    for (const b of s.blocks) {
      if (b.kind === "draft" || b.kind === "text") for (const line of String(b.text ?? "").split("\n")) text(line, { gap: 4 });
      else if (b.kind === "note") text(b.text, { size: 8, color: [102, 112, 133], italic: true, gap: 6 });
      else if (b.kind === "kv") tableOf(null, b.rows);
      else if (b.kind === "table") tableOf(b.head, b.rows, { base: b.base ?? -1, total: !!b.total });
      else if (b.kind === "map" && b.query) { room(14); doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(29, 78, 216); doc.textWithLink("Open the map in Google Maps", M, y, { url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.query)}` }); y += 14; }
      else if (b.kind === "diagram") {
        room(74);
        let x = M; const full = W - 2 * M, h = 52;
        for (const u of b.units) {
          const w = Math.max(8, full * u.share);
          doc.setFillColor(...(FILL[u.status] ?? FILL.vacant)).setDrawColor(152, 162, 179).setLineWidth(0.6).rect(x, y - 8, w, h, "FD");
          doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(16, 24, 40);
          if (w > 22) { doc.text(t(u.name).slice(0, Math.floor(w / 4)), x + 3, y + 1); doc.setFont("helvetica", "normal"); doc.text(t(u.tenant || "Vacant").slice(0, Math.floor(w / 3.6)), x + 3, y + 30); doc.text(`${Math.round(u.sf).toLocaleString("en-US")}`, x + 3, y + 39); }
          x += w;
        }
        y += h + 4;
        text(DIAGRAM_KEY.map(([k, l]) => `${k === "soon" ? "Red" : k === "mid" ? "Amber" : k === "later" ? "Green" : "Grey"}: ${l}`).join(" · "), { size: 7.5, color: [102, 112, 133], gap: 6 });
      } else if (b.kind === "photos") {
        const shown = photos.filter((p) => p.img).slice(0, 6);
        const pw = (W - 2 * M - 16) / 3, ph = pw * 0.66;
        shown.forEach((p, k) => {
          if (k % 3 === 0) room(ph + 22);
          const x = M + (k % 3) * (pw + 8);
          try { doc.addImage(p.img, "JPEG", x, y - 6, pw, ph); } catch { /* an image the PDF writer can't read is left out */ }
          if (p.caption) { doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(71, 84, 103).text(t(p.caption).slice(0, 44), x, y + ph + 4); }
          if (k % 3 === 2 || k === shown.length - 1) y += ph + 18;
        });
      }
    }
    y += 6;
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(152, 162, 179).text(t(`${view.heading} · ${view.subheading} · page ${i} of ${pages}`), M, H - 28); }
  stampPdf(doc, { version: `${/^Final/.test(String(view.heading)) ? "Final" : "Preliminary"}, ${memo.status === "issued" ? "issued" : "draft"}, version ${version}` }); // 1.2.16: the logo, the date created and the version, on every page
  return doc.output("blob");
}
