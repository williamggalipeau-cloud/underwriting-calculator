// 1.2.1: the design release, part 2 (the phone pass). Mockup pictures E and F
// (docs/mockups/design_12_E-subtabs, F-cards), approved by the user on 11/30,
// and the user's requests of that night.
//   E  sub-tabs: every section's sub-tab is one the screen offers and the
//      stylesheet knows; the count of columns off the screen;
//   F  cards: the lists that turn into cards, the figures on an asset's card,
//      the stage a pipeline deal moves to next;
//   the two sections removed from Asset Return; the Setup button; the version.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const P = j(R + "/lib/pipeline.js");
const H = j(R + "/lib/tableHints.js");
const V = j(R + "/lib/version.js");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

const page = read("app/page.jsx"), css = read("app/globals.css");
const fundA = read("components/FundAnalysis.jsx"), plan = read("components/BusinessPlan.jsx");

// ── E: sub-tabs ──
const tabsOf = (testId) => { const m = page.match(new RegExp(`testId="${testId}" tabs=\\{(\\[\\[.*?\\]\\])\\}`)); return m ? JSON.parse(m[1]) : []; };
const pr = tabsOf("pr-subtabs"), bp = tabsOf("plan-subtabs");
check(pr.map((t) => t[1]).join(" · ") === "NAV · Returns · Capital · Cash flows", `Portfolio Return's sub-tabs: ${pr.map((t) => t[1]).join(" · ")}`);
check(bp.map((t) => t[1]).join(" · ") === "Plan · Leasing · Capital · Photos and map", `Asset Business Plan's sub-tabs: ${bp.map((t) => t[1]).join(" · ")}`);
const cssKeys = new Set([...css.matchAll(/\[data-subtab="(\w+)"\] \[data-sub\]:not\(\[data-sub~="(\w+)"\]\)/g)].map((m) => (m[1] === m[2] ? m[1] : "MISMATCH")));
check(!cssKeys.has("MISMATCH") && [...pr, ...bp].every(([k]) => cssKeys.has(k)), `the stylesheet has a rule for every sub-tab (${[...cssKeys].join(", ")})`);
const used = (src) => [...src.matchAll(/(?:data-sub|\bsub)="([\w ]+)"/g)].flatMap((m) => m[1].split(" "));
const prKeys = new Set(pr.map((t) => t[0])), bpKeys = new Set(bp.map((t) => t[0]));
const prUsed = [...used(fundA), ...used(page.slice(page.indexOf('testId="pr-subtabs"'), page.indexOf("</SubTabs>", page.indexOf('testId="pr-subtabs"'))))];
check(prUsed.length >= 14 && prUsed.every((k) => prKeys.has(k)), `every section of Portfolio Return is on a sub-tab the screen offers (${prUsed.length} marks)`);
check([...prKeys].every((k) => prUsed.includes(k)), "and no sub-tab of Portfolio Return is empty");
const bpUsed = [...used(plan), ...used(page.slice(page.indexOf('testId="plan-subtabs"'), page.indexOf("</SubTabs>", page.indexOf('testId="plan-subtabs"'))))];
check(bpUsed.every((k) => bpKeys.has(k)) && [...bpKeys].every((k) => bpUsed.includes(k) || k === "plan"), `every section of the business plan is on a sub-tab the screen offers (${[...new Set(bpUsed)].join(", ")})`);
check(/function Section\(\{ title, children, right, sub = "plan" \}\)/.test(plan), "a plan section with no sub-tab named is on Plan");
check(!page.includes("PageIndex"), 'the "On this page" index is off Portfolio Return');

// columns off the screen
check(H.columnsOffScreen([100, 200, 300, 400, 500], 300) === 2, "two header cells end right of the box: 2 more columns");
check(H.columnsOffScreen([100, 200, 300], 300) === 0 && H.columnsOffScreen([100, 200, 303], 300) === 0, "a table that fits (to within a few pixels) has none");
check(H.columnsOffScreen([], 300) === 0, "an empty header has none");
check(/\[data-more-cols\]::after/.test(css) && css.includes('"Swipe for " attr(data-more-cols)') && css.includes('"Scroll for " attr(data-more-cols)'), 'the line reads "Swipe for N more columns" on a phone and "Scroll for…" on a computer');
check(/main \.grid > \* \{ min-width: 0; \}/.test(css), "a grid column never grows past a phone screen to fit a table");

// ── F: cards ──
const withCards = ["AssetSummary", "Pipeline", "Dispositions", "Documents"].filter((c) => { const s = read(`components/${c}.jsx`); return s.includes("card-list") && s.includes("<CardSwitch") && /data-card="title"|data-card="Buyer"/.test(s); });
check(withCards.length === 4, `Asset Summary, Pipeline, Offers and the Document Library are cards on a phone (${withCards.join(", ")})`);
const as = read("components/AssetSummary.jsx");
const figs = JSON.parse(as.match(/const CARD_FIGURES = (\{.*?\});/)[1].replace(/(\w+):/g, '"$1":'));
check(Object.values(figs).join(", ") === "Square feet, Occupancy, Price, Equity, IRR, Multiple, Fair value, NAV", `the eight figures on an asset's card: ${Object.values(figs).join(", ")}`);
const colKeys = [...as.slice(as.indexOf("const COLUMNS = ["), as.indexOf("];", as.indexOf("const COLUMNS = ["))).matchAll(/^\s*\[?\s*"(\w+)",\s*$|^\s*\["(\w+)", "/gm)].map((m) => m[1] || m[2]);
check(Object.keys(figs).every((k) => colKeys.includes(k)) && colKeys.includes("status"), "each is a column of the table, so the card and the table show the same figure");
check(/sm:hidden/.test(read("components/CardSwitch.jsx")) && /@media \(max-width: 639px\) \{\s*\.overflow-x-auto:has\(> table\.card-list\)/.test(css), "the switch and the card look are for a phone only; a computer keeps the table");

check(["watching", "screening", "loi", "psa"].map(P.nextStage).join(" > ") === "screening > loi > psa > closed", "a pipeline deal moves Watching > Screening > LOI > Under contract > Closed");
check(P.nextStage("closed") === null && P.nextStage("passed") === null && P.nextStage("") === null, "a closed or passed deal has no next stage");
check(read("components/Pipeline.jsx").includes("Move to {stageLabel(nextStage(d.stage))}"), 'the card\'s button reads "Move to" and the next stage');

// ── The user's requests of the night of 11/30 ──
const ret = read("components/ReturnsAnalysis.jsx");
check(!/<h4[^>]*>Annual Distributions/.test(ret) && !ret.includes("yearlyDist"), "Asset Return: the Annual Distributions table is gone");
check(!/<h3[^>]*>Projected fee revenue/.test(ret) && !ret.includes("feeRevenue") && !ret.includes('data-testid="fee-revenue"'), "Asset Return: Projected fee revenue is gone, with its export");
check(ret.includes("gpEconomics(wf).gpProfit") && ret.includes("WaterfallSection"), "the deal-level waterfall and GP profit / promote / ROE stay");
check(page.includes('data-testid="setup-word">Setup</span>') && /setup-area[\s\S]{0,900}text-xl/.test(page), "the Setup button carries the word Setup and a bigger gear");

// ── Version and paperwork ──
const manual = read("docs/USER_MANUAL.md"), planDoc = read("docs/DEAL_DOCUMENTS_PLAN.md");
check(V.APP_VERSION === JSON.parse(read("package.json")).version && V.APP_VERSION.localeCompare("1.2.1", undefined, { numeric: true }) >= 0, "version 1.2.1 or later, the same in lib/version.js and package.json");
check(/Version: \*\*1\.\d+\.\d+(\.\d+)*\*\*/.test(manual) && manual.includes("### What's in 1.2.1") && manual.includes("| **1.2.1** |"), "the manual: version line, What's in 1.2.1 and the roadmap row");
check(planDoc.includes("| 1.2.1 |") && planDoc.includes("version 1.2.1, the design release part 2") && planDoc.includes("Live (11/30, PR #144)"), "the plan: 1.2.1's entry and row, and 1.2.0 marked live");
check(["1.2.2", "1.2.3", "1.2.4", "1.2.5", "1.2.6", "1.2.7"].every((v) => planDoc.includes(`| ${v} |`) || planDoc.includes(`| ${v} (was `)) && planDoc.includes("title and survey objection deadline") && planDoc.includes("Operator Economics") && planDoc.includes("Total Economics") && /non-recourse/.test(planDoc) && /cross indemnified/.test(planDoc), "the plan records the rest of v1.2 (1.2.2 to 1.2.7), the calendar's milestones, the Finance tab names and the loan fields");

console.log(`${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
