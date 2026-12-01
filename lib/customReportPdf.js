// 1.2.9: the Custom Report as a PDF: the chart of one measure, then the table.
// jsPDF loads on export.
import { stampPdf } from "@/lib/pdfHeader";
import { customTable } from "@/lib/customReport";
import { partCell } from "@/lib/reportParts";
const t = (s) => String(s ?? "").replace(/[—–]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/→/g, "->").replace(/−/g, "-").replace(/[^\x20-\xFF\n]/g, "");

export async function customReportPdf(result, { name = "Custom Report", filed = null } = {}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 40;
  doc.setFillColor(30, 64, 120).rect(0, 0, W, 78, "F");
  doc.setTextColor(255).setFont("helvetica", "bold").setFontSize(20).text(t(name), M, 40);
  doc.setFont("helvetica", "normal").setFontSize(11).text(t(`${result.fund} · ${result.periodLabel} · by asset${filed ? ` · run v${filed.v}, ${String(filed.at).slice(0, 10)}${filed.by ? ` by ${filed.by}` : ""}` : " · not filed"}`), M, 62);

  // The chart: one bar per asset, one measure.
  const c = result.chart, bars = c.bars.filter((b) => b.value != null);
  let y = 104;
  doc.setTextColor(30).setFont("helvetica", "bold").setFontSize(11).text(t(`${c.label} by asset`), M, y);
  y += 12;
  if (bars.length) {
    const lo = Math.min(0, ...bars.map((b) => b.value)), hi = Math.max(0, ...bars.map((b) => b.value)), span = hi - lo || 1;
    const x0 = M + 170, wMax = W - M - x0 - 80, zero = x0 + ((0 - lo) / span) * wMax, rowH = Math.min(18, (H - y - 60) / bars.length);
    doc.setFontSize(8).setFont("helvetica", "normal");
    for (const b of bars) {
      const w = (Math.abs(b.value) / span) * wMax, x = b.value >= 0 ? zero : zero - w;
      doc.setTextColor(60).text(t(doc.splitTextToSize(b.name, 160)[0]), M, y + rowH * 0.62);
      doc.setFillColor(30, 79, 216).rect(x, y + rowH * 0.2, Math.max(w, 0.5), rowH * 0.6, "F");
      doc.setTextColor(30).text(t(partCell(b.value, c.unit)), b.value >= 0 ? x + w + 4 : x - 4, y + rowH * 0.62, { align: b.value >= 0 ? "left" : "right" });
      y += rowH;
    }
    doc.setDrawColor(150).setLineWidth(0.5).line(zero, y - rowH * bars.length, zero, y);
  } else {
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90).text("No figure to chart for this measure.", M, y + 4);
    y += 16;
  }

  const tb = customTable(result);
  doc.addPage();
  doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(30).text(t(tb.title), M, 46);
  if (tb.rows.length) {
    const cell = (row) => row.map((v, i) => t(partCell(v, tb.cols[i][1])));
    autoTable(doc, {
      margin: { left: M, right: M }, theme: "grid", startY: 58, styles: { fontSize: 7.5, cellPadding: 2.5 }, headStyles: { fillColor: [30, 64, 120], textColor: 255, fontStyle: "bold" },
      head: [tb.cols.map(([l]) => t(l))], body: tb.rows.map(cell), ...(tb.total ? { foot: [cell(tb.total)], footStyles: { fillColor: [235, 238, 243], textColor: 30, fontStyle: "bold" }, showFoot: "lastPage" } : {}),
      columnStyles: Object.fromEntries(tb.cols.map(([, u], i) => [i, { halign: u === "text" ? "left" : "right" }])),
    });
    let ny = doc.lastAutoTable.finalY + 18;
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(90);
    for (const m of result.measures) { if (ny > H - 40) { doc.addPage(); ny = 50; } doc.text(t(`${m.label}: ${m.note}.`), M, ny); ny += 10; }
    doc.text("A return (IRR, multiple, IRR vs. underwriting) has no total: returns are not added up.", M, ny + 2);
  } else {
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90).text(t(tb.empty), M, 64);
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7).setTextColor(130).text(t(`Baywise · ${result.fund} · ${name} · ${result.periodLabel} · INTERNAL - not for distribution · page ${i} of ${n}`), M, H - 18); }
  doc.setProperties({ title: t(`${result.fund} ${name} ${result.periodLabel}`), creator: "Baywise" });
  stampPdf(doc, { band: 78, version: filed ? `Run version ${filed.v}` : "Not filed" }); // 1.2.16: the logo, the date created and the version, on every page
  return doc.output("blob");
}
