// 1.2.33, design step 3, second part (user, 12/3: "Ok to build as recommended"; "Ok to merge then proceed as
// planned"): Valuation opens on the answer. The page's order and where its figures come from are checked here;
// tests/e2e/answerfirst1233.e2e.cjs measures it on screen and adds the rows up.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const val = read("components/Valuations.jsx"), fold = read("components/Fold.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const page = val.slice(val.lastIndexOf("export default function"));
const at = (t) => page.indexOf(t);

const order = ['>Valuation <FundTypeBadge', 'data-testid="val-answer"', 'data-testid="val-tiles"', 'testId="val-fold-schedule"', 'data-testid="val-assets-table"'];
check(order.every((t) => at(t) > 0) && order.every((t, i) => i === 0 || at(order[i - 1]) < at(t)), "the page's order: title, the answer, four figures, the appraisal schedule, then the assets");
check(/const tot = heldAssets\.reduce\(\(t, a\) => \{ const r = a\.byQuarter\.get\(asOf\); return \{ value: t\.value \+ r\.value, cost: t\.cost \+ r\.cost, unrealized: t\.unrealized \+ r\.unrealized, debt: t\.debt \+ r\.debt, nav: t\.nav \+ r\.nav \}; \}/.test(page), "the answer's figures are the sums of the asset rows shown below, at the same quarter: no second source");
check(/data-testid="val-answer-value">\{fmtM\(tot\.value\)\}/.test(page) && /Portfolio value · \{quarterLabel\(asOf\)\}/.test(page), "the answer is the portfolio's value at the quarter chosen in As of");
check(/tot\.unrealized < 0 \? "font-semibold text-neg" : tot\.unrealized > 0 \? "font-semibold text-pos" : ""/.test(page), "a gain against cost is green and a loss red; no change is plain");
check(/const apprStatus = overdue\.length \? "bad" : due\.length \? "warn" : "good";/.test(page) && /"Appraisals up to date"/.test(page), "it says Appraisals up to date only when none is overdue or due");
check(/\["Cost", fmtM\(tot\.cost\),[^\]]*\], \["Loans", fmtM\(tot\.debt\),[^\]]*\], \["Equity NAV", fmtM\(tot\.nav\),[^\]]*\], \["Appraisals", `\$\{doneCount\} done`/.test(page), "four figures: cost, loans, equity NAV and appraisals done");
check(/grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="val-tiles"/.test(page), "two across on a phone, four on a computer");
check(/<Fold testId="val-fold-schedule" title="Appraisal schedule \(Q2 & Q4\)" defaultOpen=\{overdue\.length > 0 \|\| due\.length > 0\}/.test(page), "the schedule is a fold, open when there is an appraisal to do (something to do stays in view)");
const inFold = page.slice(at('testId="val-fold-schedule"'), at("</Fold>"));
check(/\{overdue\.length\} overdue/.test(inFold) && /An appraisal is due at each Q2 and Q4/.test(inFold) && /setOpen\(s\.assetId\)/.test(inFold), "nothing was removed from it: the counts, the assets to do with their buttons, and the rule");
check(/defaultOpen = false/.test(fold) && /import Fold from "@\/components\/Fold";/.test(val) && /import Fold from "@\/components\/Fold";/.test(read("components/DebtSizing.jsx")), "Debt and Valuation use the same fold");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.33", undefined, { numeric: true }) >= 0, "version 1.2.33 or later");
check(/### 7\.104 /.test(man) && /### What's in 1\.2\.33/.test(man) && /\*\*New in 1\.2\.33\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.33 \|/.test(plan) && /version 1\.2\.33/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
