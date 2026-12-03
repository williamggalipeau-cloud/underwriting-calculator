// 1.2.38, design step 3, seventh part (user, 12/3: "Ok to build as recommended"; built while 1.2.37 waited on GitHub):
// Market Data and Operator Economics open on the answer. The pages' order and where their figures come from are
// checked here; tests/e2e/answerfirst1238.e2e.cjs measures them on screen.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const md = read("components/MarketData.jsx"), gp = read("components/GpEconomics.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");

// Market Data
const mp = md.slice(md.indexOf("export default function MarketData"));
const ma = (t) => mp.indexOf(t);
const mo = ["Market Data</h2>", 'data-testid="market-answer"', 'data-testid="submarkets"', 'data-testid="market-summary"', 'testId="market-fold-quarters"', 'data-testid="market-row"', 'data-testid="market-assets"'];
check(mo.every((t) => ma(t) > 0) && mo.every((t, i) => i === 0 || ma(mo[i - 1]) < ma(t)), "Market Data, the order: title, the answer, the submarkets, the five figures, the quarterly fold, the assets");
check(/const tagged = deals\.filter\(\(d\) => d\.inputs\?\.submarketId && subIds\.has\(d\.inputs\.submarketId\)\)\.length, untagged = deals\.length - tagged;/.test(mp), "an asset counts as tagged only when its submarket still exists");
check(/const latestQ = market\.stats\.reduce\(\(a, x\) => \(x\.quarter && x\.quarter > a \? x\.quarter : a\), ""\);/.test(mp), "the statistics' date is the latest quarter held");
check(/const answerStatus = market\.submarkets\.length === 0 \|\| !latestQ \? "bad" : untagged > 0 \? "warn" : "good";/.test(mp) && /"Nothing to compare against yet"/.test(mp) && /"Every asset tagged"/.test(mp), "nothing held comes before untagged assets; Every asset tagged only when all are");
check(/data-testid="market-answer-count">\{market\.submarkets\.length\} submarket/.test(mp), "the answer is the number of submarkets held");
check(mp.split("\n").some((l) => l.includes('<Fold testId="market-fold-quarters"') && l.includes("defaultOpen={series.length === 0}>")) && (mp.match(/data-testid="market-row"/g) || []).length === 1, "the quarterly table is a fold, open when the submarket has no quarter yet; it appears once");
check(/import Fold from "@\/components\/Fold";/.test(md), "Market Data uses the shared fold");

// Operator Economics
const gpp = gp.slice(gp.indexOf("export default function GpEconomics"));
const ga = (t) => gpp.indexOf(t);
const go = ['data-testid="econ-note"', 'data-testid="op-answer"', 'data-testid="op-tiles"', 'data-testid="gp-totals"', 'role="tablist"'];
check(go.every((t) => ga(t) > 0) && go.every((t, i) => i === 0 || ga(go[i - 1]) < ga(t)), "Operator Economics, the order: the note, the answer, the four fees, then the views and the fee table");
check(/<div className="order-last grid gap-3 sm:grid-cols-3" data-testid="gp-totals">/.test(gpp), "the summary cards stay last on screen (1.2.2)");
const block = gpp.slice(ga("{!isGp && ("), ga('data-testid="gp-totals"'));
check(block.includes('data-testid="op-answer"') && block.includes('data-testid="op-tiles"'), "the answer and the four fees are on Operator Economics only (GP Economics already opens on its totals)");
check(/data-testid="op-answer-fees">\{fmtM\(t\.fees\)\}/.test(gpp) && /<Card testId="gp-fees" label="Fee revenue \(life of portfolios\)" value=\{fmtM\(t\.fees\)\}/.test(gpp), "the answer is the summary card's own figure");
check(/Revenue Yield \{pct\(t\.revenueYield\?\.pct, 2\)\}, \{pct\(t\.revenueYield\?\.perYearPct, 2\)\} a year/.test(gpp), "the line gives the Revenue Yield and its yearly rate");
check(/\{t\.thirdFees \? `\$\{fmtM\(t\.thirdFees\)\} outsourced, not counted` : "Nothing outsourced"\}/.test(block), "it says what is outsourced");
check(/\[\["Asset management", feeTotals\.mgmt\], \["Property management", feeTotals\.pm\], \["Construction management", feeTotals\.cm\], \["Acquisition and disposition", feeTotals\.acq\]\]/.test(block), "four fees: asset, property and construction management, acquisition and disposition, from the fee table's totals");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.38", undefined, { numeric: true }) >= 0, "version 1.2.38 or later");
check(/### 7\.109 /.test(man) && /### What's in 1\.2\.38/.test(man) && /\*\*New in 1\.2\.38\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.38 \|/.test(plan) && /version 1\.2\.38/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
