// 1.2.36, design step 3, fifth part (user, 12/3: "Ok to build as recommended"; "published", proceed):
// the Underwriter opens on the answer. The page's order and where its figures come from are checked here;
// tests/e2e/answerfirst1236.e2e.cjs measures it on screen and checks the figures against the model.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const qu = read("components/QuickUnderwrite.jsx"), pg = read("app/page.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const page = qu.slice(qu.indexOf("export default function QuickUnderwrite"));
const at = (t) => page.indexOf(t);

const order = ["Underwriter</h2>", 'data-testid="uw-answer"', 'data-testid="uw-tiles"', 'data-testid="uw-warnings"', "{mid}", "<UnderwriterDetail ", 'data-testid="uw-input-folds"', 'data-testid="uw-exit-caps"', 'data-testid="uw-folds"', 'testId="uw-fold-figures"', 'testId="uw-fold-flows"', 'testId="uw-fold-curve"'];
check(order.every((t) => at(t) > 0) && order.every((t, i) => i === 0 || at(order[i - 1]) < at(t)), "the page's order: heading, the answer, four figures, warnings, the page's cards, the build-up, the input folds, returns by exit cap, then the detail folds");
check(/data-testid="uw-answer-irr">\{pct\(r\.irr\)\}/.test(page) && /\{mult\(r\.equityMultiple\)\} multiple · \{usd\(r\.profit\)\} profit on \{usd\(r\.equity\)\} of equity/.test(page), "the answer is the model's own IRR, multiple, profit and equity: no second figure");
check(/const answerStatus = r\.irr < 0 \|\| r\.profit < 0 \? "bad" : r\.warnings\.length > 0 \? "warn" : "good";/.test(page) && /`\$\{r\.warnings\.length\} thing\$\{r\.warnings\.length === 1 \? "" : "s"\} to check`/.test(page), "the check counts the model's warnings, the ones listed under it");
const tiles = page.slice(at('data-testid="uw-tiles"'), at('data-testid="uw-warnings"'));
check(["Equity multiple", "Profit", "Going-in cap", "Yr 1 DSCR"].every((l) => tiles.includes(`<Stat label="${l}"`)) && (tiles.match(/<Stat /g) || []).length === 4, "four figures under the answer");
check(["Equity multiple", "Profit", "Going-in cap", "Yr 1 DSCR", "Equity", "Loan", "All-in rate"].every((l) => (page.match(new RegExp(`<Stat label="${l}"`, "g")) || []).length === 1) && (page.match(/data-stat="IRR"/g) || []).length === 1, "the eight headline figures are all still on the page, each once");
check(["Acquisition", "Operations & exit", "Loan", "Rate cap"].every((t) => new RegExp(`<Group title="${t}" testId="uw-fold-[a-z]+" open=\\{startOpen\\} summary=`).test(page)), "the four input groups are folds, each with a line of its figures");
check(/const \[startOpen\] = useState\(\(\) => !\(Number\(inputs\.purchasePrice\) > 0\)\);/.test(page), "the input folds start open only on a deal with no price yet, and that is fixed when the page opens (typing a price does not close them)");
check(/function Group\(\{ title, summary, testId, open, children \}\)[\s\S]{0,200}<Fold title=\{title\} summary=\{summary\} testId=\{testId\} defaultOpen=\{open\}>/.test(qu), "a group of inputs is the shared fold");
const caps = page.slice(at('data-testid="uw-exit-caps"'), at('data-testid="uw-folds"'));
check(!/<Fold /.test(caps), "returns by exit cap rate is not folded (the user asked for it on 11/30)");
check(/mid=\{<>[\s\S]*<LoanSetup[\s\S]*variant="underwriter"[\s\S]*<UnderwriterMarket[\s\S]*<\/>\}/.test(pg) && (pg.match(/variant="underwriter"/g) || []).length === 1 && (pg.match(/<UnderwriterMarket/g) || []).length === 1, "the page passes the term sheet card and the market card in under the answer, each once");
check(["uw-capex-from-detail", "uw-noi-from-detail", "cap-moved", "screener-metrics", "screener-break-even", "uw-exit-cap-base"].every((k) => qu.includes(`"${k}"`)), "nothing was removed");
check(/import Fold from "@\/components\/Fold";/.test(qu), "it uses the fold the other answer-first pages use");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.36", undefined, { numeric: true }) >= 0, "version 1.2.36 or later");
check(/### 7\.107 /.test(man) && /### What's in 1\.2\.36/.test(man) && /\*\*New in 1\.2\.36\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.36 \|/.test(plan) && /version 1\.2\.36/.test(plan) && [1, 2, 3, 4, 5, 6, 7, 8, 9].every((n) => new RegExp(`^\\| 1\\.3\\.${n} \\|`, "m").test(plan)) && /^\| After 1\.3\.9 \|/m.test(plan), "the plan has the release, and the Releases table carries 1.3.1 to 1.3.8 and the real-user testing step");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
