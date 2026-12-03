// 1.2.26, design step 1, second half (user, 12/1: "Yes on the 3 step process."; on upload buttons, "funny word ...
// 'Upload the offer letter to read.' what does that mean?"): one upload button, one toggle, and colour that only
// means what was agreed (blue = something you can press, or where you are; green and red = gains, losses, status).
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const css = read("app/globals.css");
const comps = fs.readdirSync(path.join(R, "components")).filter((f) => f.endsWith(".jsx")).map((f) => [f, read("components/" + f)]);
const all = comps.map(([, s]) => s).join("\n");

// One upload button.
check(/\.upload-btn \{[^}]*border: 1\.5px dashed #1D4ED8;[^}]*background-color: #EEF4FF; color: #1D4ED8;/.test(css) && /\.upload-btn::before \{ content: "\\2B06"/.test(css), "the upload button: a dashed blue outline on a blue tint, with an up arrow");
check(css.indexOf(".upload-btn {") > css.indexOf("@theme") && !/@layer[^{]*\{[^}]*\.upload-btn/.test(css), "written outside Tailwind's layers, so it wins over the look a screen gave it");
const uploads = comps.flatMap(([f, s]) => s.split("\n").filter((l) => /className=[^>]*\bupload-btn\b/.test(l)).map((l) => [f, l]));
check(uploads.length >= 29, `at least 29 controls carry it (${uploads.length})`);
check(new Set(uploads.map(([f]) => f)).size >= 24, `across at least 24 screens (${new Set(uploads.map(([f]) => f)).size})`);
const wording = [...all.replace(/<h[234][^>]*>[^<]*<\/h[234]>/g, "").matchAll(/"(Upload [^"]{2,40})"|>\s*(Upload [^<{]{2,40})</g)].map((m) => (m[1] || m[2]).trim());
check(wording.length >= 20 && wording.every((w) => !/ to read| the | your | a /i.test(w)), `an upload control says "Upload" and what it takes, nothing more (${wording.filter((w) => / to read| the | your | a /i.test(w)).join("; ") || "all plain"})`);
check(!/Upload the offer letter to read/.test(all), "the wording you asked about is gone");

// One toggle.
check(/\.tog \{[^}]*border: 1px solid #D0D5DD;[^}]*background-color: #FFFFFF; color: #344054;/.test(css) && /\.tog\[data-on="true"\] \{ border-color: #1D4ED8; background-color: #EEF4FF; color: #1D4ED8; font-weight: 600; \}/.test(css), "the toggle: white with a grey outline when off, a blue outline on a blue tint when on");
check(/\.tog-group \{ display: inline-flex; flex-wrap: wrap;/.test(css), "a row of choices wraps on a narrow screen");
const togs = comps.flatMap(([f, s]) => s.split("\n").filter((l) => /className="tog[ "]/.test(l)).map((l) => [f, l]));
check(togs.length >= 19 && togs.every(([, l]) => /data-on=\{/.test(l)), `at least 19 toggles carry it, each saying whether it is on (${togs.length}; 21 before 1.2.39 took the second asset switch off Active Leasing and Tenant Credit)`);
check(new Set(togs.map(([f]) => f)).size >= 17, `across at least 17 screens (${new Set(togs.map(([f]) => f)).size})`);
const cal = read("components/ClosingCalendar.jsx");
check(!/bg-ink text-white/.test(cal) && (cal.match(/className="tog"/g) || []).length === 2 && (cal.match(/className="tog-group"/g) || []).length === 2, "Closing Calendar: its two rows of choices look the same (they were a navy pill and a blue block)");
check(!/sm:hidden[^"`]*tog-group|tog-group[^"`]*sm:hidden/.test(all), "the phone-only Cards / Table switch keeps its own row class, so the rule cannot show it on a computer");

// Colour that only means what was agreed.
const stray = comps.flatMap(([f, s]) => [...s.matchAll(/\b(?:text|bg|border|ring)-(?:violet|indigo|sky|purple|teal|cyan|pink|fuchsia)-\d+/g)].map((m) => `${f} ${m[0]}`));
check(stray.length === 0, `no screen uses purple, indigo, sky, teal or cyan as decoration (${stray.slice(0, 5).join(", ") || "none"})`);
const banners = comps.flatMap(([f, s]) => s.split("\n").filter((l) => /<(p|div)\b[^>]*className="[^"]*bg-blue-50[^"]*text-blue-(800|900)/.test(l)).map(() => f));
check(banners.length === 0, `a note that cannot be pressed is not blue (${[...new Set(banners)].join(", ") || "none"})`);
const fe = read("components/FirmEconomics.jsx"), fa = read("components/FundAnalysis.jsx");
check(/text-xl font-bold tabular-nums text-gray-900/.test(fe) && !/tabular-nums font-(bold|semibold) text-blue-700/.test(fa), "a figure is navy, not blue: Total Economics' total and Distribution Analysis' LP totals");
const pctOf = (s) => /const pct = [^\n]*toLocaleString\("en-US", \{ minimumFractionDigits: d, maximumFractionDigits: d \}\)/.test(s);
check(pctOf(fe) && pctOf(read("components/GpEconomics.jsx")), "a large percentage reads the same on Operator Economics and Total Economics (2,302%, with the comma)");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
