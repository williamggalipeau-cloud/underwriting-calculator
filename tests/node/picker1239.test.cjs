// 1.2.39, the rest of design step 3 (user, 12/3: "Ok to build as recommended") and the user's notes of 12/3:
// one asset picker (All assets in the list at the top; no second switch on a page), a start block on empty pages,
// the SNDA list as cards on a phone, the labels Ask Baywise and "Working on:" (Portfolio Picker until 1.3.3), Home naming All portfolios,
// valuation starting on DCF (10yr), the market check's source, Portfolio Summary's mix at the bottom, and
// Portfolio Return leaving out pipeline underwritings. tests/e2e/picker1239.e2e.cjs checks them on screen.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const page = read("app/page.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const T = j(R + "/lib/tabs.js"), VM = j(R + "/lib/valuationMethods.js");

// One asset picker
const ALL = ["leases", "credit", "taxes", "insurance", "condition", "contracts", "research", "sellhold"];
check(ALL.every((t) => T.ALL_TABS.has(t)) && T.ALL_TABS.size === ALL.length && ALL.every((t) => T.DEAL_TABS.has(t)), "the pages that can show every asset are single-asset tabs, so the asset list is above them");
check(/const \[allHere, setAllHere\] = useState\(false\);/.test(page) && /ALL_TABS\.has\(activeTab\) \? \{ label: `All assets\$\{scope \? ` in \$\{scopeLabel\(scope, funds\)\}` : ""\}`, active: allHere, onPick: \(\) => setAllHere\(true\) \}/.test(page), "All assets is a choice of the asset list on those pages; they open on the asset chosen");
check(/onPick=\{\(id\) => \{ setActiveDealId\(id\); setLeasingAll\(false\); setAllHere\(false\); \}\}/.test(page), "choosing an asset leaves All assets");
for (const [f, c] of [["Leases", "Leases"], ["Leasing", "Leasing"], ["PropertyMgmt", "PropertyMgmt"], ["Research", "ThirdParty"], ["SellHold", "SellHold"], ["TenantCreditTab", "TenantCreditTab"]]) {
  const s = read(`components/${f}.jsx`);
  check(/const scope = all \? "fund" : "asset";/.test(s) && !/const \[scope, setScope\] = useState/.test(s) && /<ShowingLine all=\{scope === "fund"\}/.test(s), `${c}: no switch of its own; it says what it shows`);
}
for (const c of ["PropertyMgmt", "TenantCreditTab", "SellHold", "Leases", "Research"]) check(new RegExp(`<${c}\\n\\s+all=\\{allHere\\}\\n\\s+onAll=\\{setAllHere\\}`).test(page), `${c} takes All assets from the page`);
check(!/Whole fund\$\{|leasing-scope-|aria-label="Research view"/.test(["Leases", "Leasing", "PropertyMgmt", "Research", "SellHold", "TenantCreditTab"].map((f) => read(`components/${f}.jsx`)).join("\n")), "the old switches are gone");
const sl = read("components/ShowingLine.jsx");
check(/Choose All assets in the list above for the whole portfolio\./.test(sl) && /Choose an asset in the list above to work on one\./.test(sl), "the line says how to get to the other view");

// Empty pages
const es = read("components/EmptyStart.jsx");
check(/a\.upload \? "upload-btn /.test(es) && /data-testid=\{`\$\{testId\}-actions`\}/.test(es), "the start block: a title, a plain line and buttons; an upload keeps the upload look");
for (const [f, id] of [["Pipeline", "pipeline-empty"], ["SalesComps", "comps-empty"], ["Research", "research-empty"], ["Leasing", "prospects-empty"], ["Documents", "docs-empty"], ["Leases", "leases-empty"], ["MarketData", "market-empty"]]) {
  const s = read(`components/${f}.jsx`);
  check(new RegExp(`<EmptyStart testId="${id}"`).test(s) && /import EmptyStart from "@\/components\/EmptyStart";/.test(s), `${f}: its empty page has the start block (${id})`);
}
const labels = [...["Pipeline", "SalesComps", "Research", "Leasing", "Documents", "Leases", "MarketData"].map((f) => read(`components/${f}.jsx`)).join("\n").matchAll(/label: "([^"]+)", upload: true/g)].map((m) => m[1]);
check(labels.length >= 4 && labels.every((l) => /^Upload [a-z]/.test(l)), `an upload button says only Upload and the document's name (${labels.join(", ")})`);

// The SNDA list as cards
const sn = read("components/SndaView.jsx");
check(/<table className="card-list w-full tabular-nums" data-testid="snda-table">/.test(sn) && ["title", "sub", "SF", "Lease end", "SNDA", "Lender", "Requested", "Signed", "actions"].every((k) => sn.includes(`data-card="${k}"`)) && (sn.match(/<table/g) || []).length === 1, "the SNDA list is a card per lease on a phone; the terms panel is no longer a table inside it");

// Labels and Home
const chat = read("components/ChatPanel.jsx");
check(/export const CHAT_LABEL = "Ask Baywise";/.test(chat) && /export const CHAT_PROMPT = "Ask a question or say what you want to do";/.test(chat) && /data-testid="chat-label"/.test(chat), "the chat box is labelled Ask Baywise");
check(/data-testid="picker-label">Working on:<\/span>/.test(page) && /<select data-view aria-label="Working on" data-testid="working-on"/.test(page) && !/Portfolio Picker</.test(page) && /title="Select the portfolio you want to work on/.test(page) && !/max-sm:sr-only">Select Portfolio/.test(page), "the portfolio list is labelled \"Working on:\", on a phone too, with its hint");
check(/data-testid="home-scope"> · \{scopeName \|\| "All portfolios"\}/.test(read("components/Home.jsx")), "Home names All portfolios when that is chosen");

// The notes of 12/3
check(VM.DEFAULT_METHOD === "dcf10" && VM.methodDefaults({ planCapPct: 6, growthPct: 3, planCostPct: 10 }).method === "dcf10" && VM.methodSettings({ valueMethod: { method: "term" } }, { method: "dcf10" }).method === "term", "an asset with no method chosen starts on DCF (10yr); a method chosen stays");
const va = read("components/Valuations.jsx");
check(/"Asset", "Submarket", "Source", "Cap rate"/.test(va) && /data-testid="valuation-market-source">\{c\.submarket \? \(c\.source \? `\$\{c\.source\}\$\{c\.sourceDate \? ` · \$\{usDate\(c\.sourceDate\)\}` : ""\}` : "No source noted"\) : "—"\}/.test(va), "the Valuation market check names its source and date");
const fs2 = read("components/FundSummary.jsx");
check(fs2.indexOf('data-testid="fs-plan"') < fs2.indexOf('testId="fs-mix-box"') && fs2.indexOf('testId="fs-mix-box"') < fs2.indexOf('testId="fs-links"') && fs2.indexOf('testId="fs-terms"') < fs2.indexOf('testId="fs-mix-box"'), "Portfolio Summary: the office and industrial mix is at the bottom, after the plan and before the links");
check(/const pipelineUwIds = new Set\(\(pipeline\?\.deals \?\? \[\]\)\.flatMap\(\(r\) => underwritingsOf\(r\)\.map\(\(u\) => u\.dealId\)\)\);/.test(page) && /const ownedUnassigned = unassignedDeals\.filter\(\(d\) => !pipelineUwIds\.has\(d\.id\)\);/.test(page) && /unassigned=\{ownedUnassigned\.map/.test(page), "Portfolio Return's not-in-a-portfolio line leaves out pipeline underwritings");

check(/data-testid="dist-history-title">Distributions by quarter</.test(read("components/DistributionAnalysis.jsx")), "Distribution Analysis: the quarterly table has a title");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.39", undefined, { numeric: true }) >= 0, "version 1.2.39 or later");
check(/### 7\.110 /.test(man) && /### What's in 1\.2\.39/.test(man) && /\*\*New in 1\.2\.39\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.39 \|/.test(plan) && /version 1\.2\.39/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
