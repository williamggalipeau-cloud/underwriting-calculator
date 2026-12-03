// 1.2.16 (user, 12/1): the logo, the subtitle, and one header on every PDF Baywise makes.
//   "go with B"; "add a subtitle under Baywise in the upper left hand corner that reads: CRE Intelligence and Analysis";
//   "can we also include that logo in the header of the IC memos and reports we generate. Each report should also
//   have the date created in the header and what version the document is."
//   A. The logo is one drawing: the app, the browser-tab icon and the PDFs' pictures all come from lib/logo.js.
//   B. The header: on every page, the name, the date created and the version; white on a dark band.
//   C. Every PDF maker stamps the header just before it returns its file, with the version its document has.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const L = j(R + "/lib/logo.js"), LD = j(R + "/lib/logoData.js"), H = j(R + "/lib/pdfHeader.js");
const { jsPDF } = require(R + "/node_modules/jspdf");
const walk = (d) => fs.readdirSync(path.join(R, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(js|jsx)$/.test(e.name) ? [`${d}/${e.name}`] : []));

// ── A. One drawing ──
check(L.TAGLINE === "CRE Intelligence and Analytics", "the subtitle is the user's words (1.2.22: Analytics)");
check(LD.LOGO_FOR === L.logoSignature() && /^data:image\/png;base64,/.test(LD.LOGO_PNG_INK) && Object.keys(LD).filter((k) => /^LOGO_PNG/.test(k)).length === 1, "the PDFs' picture of the logo was written from the drawing as it is now, and there is only the one (no white version)");
const icon = read("app/icon.svg");
check(icon.trim() === L.logoSvg({ tile: "#FFFFFF", size: 64 }) && icon.includes(`stroke="${L.LOGO_INK}"`) && icon.includes(`stroke="${L.LOGO_BLUE}"`) && fs.existsSync(path.join(R, "app/apple-icon.png")), "the browser-tab icon is the same icon in the same two colours on a white tile, and a phone has its own copy");
{
  // app/favicon.ico holds PNG pictures of the same icon (written by a script from lib/logo.js): not the framework's stock icon.
  const ico = fs.readFileSync(path.join(R, "app/favicon.ico"));
  check(ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) === 2 && ico[6] === 32 && ico[22] === 48 && ico.slice(ico.readUInt32LE(18), ico.readUInt32LE(18) + 8).toString("latin1") === "\x89PNG\r\n\x1a\n", "the older favicon file holds the same icon at two sizes, so no browser shows a different one");
}
const mark = read("components/LogoMark.jsx"), page = read("app/page.jsx");
check(/LOGO_B_PATH/.test(mark) && /LOGO_SLATS\.map/.test(mark) && /<LogoMark /.test(page) && !/M19 21V5a2 2 0 00-2-2H7/.test(page), "the top bar draws that logo; the old building icon is gone");
check(/data-testid="app-tagline">\{TAGLINE\}<\/p>/.test(page) && !/sr-only">Industrial Real Estate Management/.test(page) && /title: "Baywise · CRE Intelligence and Analytics"/.test(read("app/layout.jsx")), "the subtitle shows under the name and in the browser tab's title");
check(/<path d="M14 9 V39 H27\.5 a8 8 0 0 0 0 -16 H14 M25\.5 23 a7 7 0 0 0 0 -14 H14"/.test(L.logoSvg()) && (L.logoSvg().match(/<line /g) ?? []).length === 4, "logo B: the letter B with two roll-up doors, two slats in each");

// ── B. The header ──
check(H.headerLine({ created: "2026-12-01" }) === "Created 12/1/2026" && H.headerLine({ created: "2026-12-01", version: "Final, issued, version 3" }) === "Created 12/1/2026 · Final, issued, version 3" && H.usDateOf("2026-03-09T10:00:00Z") === "3/9/2026", "the header's line: the date created, then the version when the document has one");
{
  // A three-page document: every page carries the name and the line; a dark band on page 1 turns them white.
  const texts = [];
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
  doc.addPage(); doc.addPage();
  const text0 = doc.text.bind(doc), img0 = doc.addImage.bind(doc), color0 = doc.setTextColor.bind(doc);
  let color = null; const images = [];
  doc.setTextColor = (...a) => { color = a; return color0(...a); };
  doc.text = (s, x, y, o) => { texts.push({ page: doc.internal.getCurrentPageInfo().pageNumber, s, x, y, align: o?.align, color }); return text0(s, x, y, o); };
  const tiles = []; const rr0 = doc.roundedRect.bind(doc);
  doc.roundedRect = (x, y, w, h, a, b2, st) => { tiles.push({ page: doc.internal.getCurrentPageInfo().pageNumber, x, y, w, h }); return rr0(x, y, w, h, a, b2, st); };
  doc.addImage = (d, f, x, y, w, h, alias, c) => { images.push({ page: doc.internal.getCurrentPageInfo().pageNumber, same: d === LD.LOGO_PNG_INK, x, y, w, h }); return img0(d, f, x, y, w, h, alias, c); };
  H.stampPdf(doc, { created: "2026-12-01", version: "Draft", band: 56 });
  const W = doc.internal.pageSize.getWidth();
  const byPage = (n) => texts.filter((t) => t.page === n);
  check([1, 2, 3].every((n) => byPage(n).length === 2 && byPage(n)[0].s === "Baywise" && byPage(n)[1].s === "Created 12/1/2026 · Draft" && byPage(n).every((t) => t.align === "right" && t.x === W - 36 && t.y < 40)), "every page: Baywise and, under it, the date created and the version, in the top right corner");
  check(images.length === 3 && images.every((i) => i.same && i.w === 16 && i.h === 16 && i.y === 12 && i.x < W - 36) && tiles.length === 1 && tiles[0].page === 1 && tiles[0].x === images[0].x - 2 && tiles[0].w === 20, "the same icon beside the name on every page; on the first page's dark band it sits on a white tile");
  check(String(byPage(1)[0].color) === "255,255,255" && String(byPage(2)[0].color) === "15,42,67", "the name is white on the band and the app's dark blue elsewhere");
  const bytes = Buffer.from(doc.output("arraybuffer"));
  check(bytes.length > 2000 && bytes.slice(0, 5).toString() === "%PDF-", "the stamped document is still a PDF");
  const none = new jsPDF({ unit: "pt", format: "letter" }); const t2 = []; const tx = none.text.bind(none); none.text = (s, ...a) => { t2.push(s); return tx(s, ...a); };
  H.stampPdf(none, { created: "2026-12-01" });
  check(t2.join("|") === "Baywise|Created 12/1/2026", "a one-off export has no version: the date created says which it is");
}

// ── C. Every PDF maker ──
{
  const makers = [...walk("lib"), ...walk("components"), ...walk("app")].filter((f) => /new jsPDF\(/.test(read(f)));
  check(makers.length === 23, `the PDF makers are found (${makers.length})`);
  let outputs = 0;
  for (const f of makers) {
    const s = read(f), lines = s.split("\n");
    const outs = lines.map((l, i) => (/doc\.output\("blob"\)/.test(l) ? i : -1)).filter((i) => i >= 0);
    outputs += outs.length;
    check(/import \{ stampPdf \} from "@\/lib\/pdfHeader";/.test(s) && outs.length > 0 && outs.every((i) => /^\s*stampPdf\(doc[,)]/.test(lines[i - 1])), `${f}: the header is stamped just before each file is returned (${outs.length})`);
    // A report with a dark band across the top of its first page says so, so the header is white there.
    const bands = [...s.matchAll(/\.rect\(0, 0, W, (\d+), "F"\)/g)].map((m) => m[1]);
    const said = [...s.matchAll(/stampPdf\(doc, \{ band: (\d+)/g)].map((m) => m[1]);
    check(bands.every((b) => said.includes(b)) && (said.length === 0 || bands.length > 0), `${f}: the band's height is passed where there is a band (${bands.join(", ") || "none"})`);
  }
  check(outputs === 28, `28 files are made by the 23 makers (${outputs})`);
  const ver = (f, re) => check(re.test(read(f)), `${f}: the header carries the document's own version`);
  ver("lib/icMemoPdf.js", /version: `\$\{\/\^Final\/\.test\(String\(view\.heading\)\) \? "Final" : "Preliminary"\}, \$\{memo\.status === "issued" \? "issued" : "draft"\}, version \$\{version\}`/);
  ver("lib/quarterlyReportPdf.js", /version: issued \? `Issued, version \$\{issued\.v\}` : "Draft"/);
  ver("lib/assetReportPdf.js", /version: issued \? `Issued, version \$\{issued\.v\}` : "Draft"/);
  ver("lib/riskReportPdf.js", /version: issued \? `Issued, version \$\{issued\.v\}` : "Draft"/);
  ver("lib/fundImpactPdf.js", /version: version \? `Version \$\{version\.v\}` : ""/);
  ver("lib/businessPlanPdf.js", /version: `Revision \$\{rev\.n\}`/);
  ver("lib/customReportPdf.js", /version: filed \? `Run version \$\{filed\.v\}` : "Not filed"/);
}
{
  const man = read("docs/USER_MANUAL.md");
  check(/What's in 1\.2\.16/.test(man) && man.includes("CRE Intelligence and Analysis") && /lib\/pdfHeader\.js/.test(man), "the manual has the release, the subtitle and the header");
  const ver = j(R + "/lib/version.js"), patch = Number(ver.APP_VERSION.split(".")[2]);
  check((/^1\.2\.\d+$/.test(ver.APP_VERSION) ? patch >= 16 : /^1\.([3-9]|\d\d)\.\d+(\.\d+)?$/.test(ver.APP_VERSION)) && JSON.parse(read("package.json")).version === ver.APP_VERSION, "the version is 1.2.16 or later, the same in both places");
}
console.log(`header1216: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
