// 1.2.16 (user, 12/1: "can we also include that logo in the header of the IC
// memos and reports we generate. Each report should also have the date created
// in the header and what version the document is."): one header for every PDF
// Baywise makes. Each maker calls stampPdf once, just before it returns the
// file; the header is drawn in the top right corner of every page, where no
// report writes: the logo and the name, and under them the date the document
// was created and its version.
//
// One icon everywhere (user, 12/1: "I want the icon from the IC memo to be
// consistent throughout the app. I'm going to copyright it."): the dark blue B
// with its blue door slats. On a dark band it sits on a small white tile, as
// it does in the app's top bar; there is no white version of the logo.
//
// What "version" is, by document:
//   an IC memo            its stage and saved version ("Final, version 3")
//   a report that is issued or saved in versions (the quarterly and asset
//   reports, the Risk Report, a fund impact scenario, a business plan)
//                         that version, or "Draft" until it is issued
//   a one-off export      no version: the date created says which it is
import { LOGO_PNG_INK } from "@/lib/logoData";
import { todayLocalISO } from "@/lib/today";

export const usDateOf = (iso) => { const [y, m, d] = String(iso ?? "").slice(0, 10).split("-"); return y && m && d ? `${Number(m)}/${Number(d)}/${y}` : ""; };
// The header's second line.
export function headerLine({ created = todayLocalISO(), version = "" } = {}) {
  return `Created ${usDateOf(created)}${version ? ` · ${version}` : ""}`;
}
// doc: a jsPDF document, finished. band: the height of the dark band across the top of page 1, when the report has one (the header is then white on it).
export function stampPdf(doc, { created = todayLocalISO(), version = "", band = 0, margin = 36 } = {}) {
  const pages = doc.getNumberOfPages(), line = headerLine({ created, version });
  const ascii = (s) => String(s).replace(/[^\x20-\x7E·]/g, "?");
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    const W = doc.internal.pageSize.getWidth(), right = W - margin;
    const dark = i === 1 && band > 0;
    const size = 16, top = 12;
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...(dark ? [255, 255, 255] : [15, 42, 67]));
    const nameW = doc.getTextWidth("Baywise");
    const x = right - nameW - (dark ? 7 : 4) - size;
    if (dark) doc.setFillColor(255, 255, 255).roundedRect(x - 2, top - 2, size + 4, size + 4, 3, 3, "F"); // the white tile behind the logo on a dark band
    try { doc.addImage(LOGO_PNG_INK, "PNG", x, top, size, size, "bw-logo", "FAST"); } catch { /* the name alone */ }
    doc.text("Baywise", right, top + 12, { align: "right" });
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...(dark ? [226, 232, 240] : [102, 112, 133]));
    doc.text(ascii(line), right, top + (dark ? 27 : 23), { align: "right" }); // a little lower on a band, clear of the white tile
  }
  doc.setTextColor(0);
  return doc;
}
