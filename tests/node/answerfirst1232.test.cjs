// 1.2.32, design step 3, first part (user, 12/3, on the mockup: "Ok to build as recommended"): Debt opens on the
// answer. The order of the page is checked here in the code; tests/e2e/answerfirst1232.e2e.cjs measures it on screen.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const debt = read("components/DebtSizing.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const at = (t) => debt.indexOf(t);

const order = ['>Debt</h2>', 'data-testid="debt-answer"', 'data-testid="debt-tiles"', "{top && <div", 'data-testid="debt-folds"', 'testId="debt-fold-figures"', 'testId="debt-fold-tests"', 'testId="debt-fold-cap"', 'testId="debt-fold-ti"'];
check(order.every((t) => at(t) > 0) && order.every((t, i) => i === 0 || at(order[i - 1]) < at(t)), "the page's order: title, the answer, four figures, Loan setup, then the folds (figures, tests, rate protection, TI reserve)");
check(/data-testid="debt-answer-loan">\{fmtM\(debt\.loanAmount\)\}/.test(debt) && /sized by \{binding\}/.test(debt), "the answer is the model's own loan amount and the test that sized it: no second figure");
check(/const worst = rank\[ds\.status\] >= rank\[ls\.status\] \? ds\.status : ls\.status;/.test(debt) && /worst === "good" \? "All tests pass"/.test(debt), "it says All tests pass only when both the DSCR and the LTV are good; otherwise it names the one that is not");
check(/worst === "bad" \? "bg-neg-soft text-neg" : worst === "warn" \? "bg-warn-soft text-amber-900" : "bg-pos-soft text-pos"/.test(debt), "green, amber and red there are status, which is what those colours are for");
check(/\["DSCR", `\$\{fmt\(dscr, 2\)\}x`, ds\.label\], \["LTV", fmtPct\(debt\.ltv, 1\), ls\.label\], \["Debt yield", fmtPct\(debt\.debtYield, 2\), [^\]]*\], \["Rate", fmtPct\(debt\.effectiveRate, 2\), "effective"\]/.test(debt), "the four figures are the model's DSCR, LTV, debt yield and effective rate");
check(/grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="debt-tiles"/.test(debt), "two across on a phone, four on a computer");
check(!/border-green-200 bg-green-50/.test(debt.slice(at("export default function"))) && !/Sized by \{binding\}\s*<\/span>/.test(debt), "the two green boxes and the floating \"Sized by\" pill are gone: the answer says both");
const foldSrc = read("components/Fold.jsx"); // 1.2.33: the fold has its own file, shared by the pages of step 3
check(/export default function Fold\(\{ title, summary, testId, children, defaultOpen = false \}\)/.test(foldSrc) && /<details open=\{defaultOpen \|\| undefined\} className="group[^"]*" data-testid=\{testId\}>/.test(foldSrc) && /import Fold from "@\/components\/Fold";/.test(debt) && !/defaultOpen/.test(debt), "a fold is closed until opened, and carries a one-line summary");
check(/group-open:hidden">Open ›<\/span><span className="hidden group-open:inline">Close<\/span>/.test(foldSrc), "it says Open, then Close");
const folded = debt.slice(at('testId="debt-fold-figures"'));
check(/label="Loan Amount"/.test(folded) && /label="Annual Debt Service"/.test(folded) && /<CovenantCompliance /.test(folded) && /<RateCapSchedule /.test(folded) && /<TIReserveSection /.test(folded), "nothing was removed: every loan figure, the tests by year, the rate cap and the TI reserve are inside the folds");
check((debt.match(/<CovenantCompliance /g) || []).length === 1 && (debt.match(/<TIReserveSection /g) || []).length === 1 && (debt.match(/<RateCapSchedule /g) || []).length === 1, "and each appears once");
const ls = read("components/LoanSetup.jsx");
check(/data-testid="loan-history">\s*<table className="card-list w-full text-xs">/.test(ls), "the loan under Loan setup is a card on a phone");
for (const f of ["step3_A-today.png", "step3_B-answer.png", "step3_C-picker.png", "step3_D-empty.png", "step3_Q-confirm.png", "step3_mockup.html"]) check(fs.existsSync(path.join(R, "docs/mockups", f)), `the mockup is kept: ${f}`);

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.32", undefined, { numeric: true }) >= 0, "version 1.2.32 or later");
check(/### 7\.103 /.test(man) && /### What's in 1\.2\.32/.test(man) && /\*\*New in 1\.2\.32\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.32 \|/.test(plan) && /version 1\.2\.32/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
