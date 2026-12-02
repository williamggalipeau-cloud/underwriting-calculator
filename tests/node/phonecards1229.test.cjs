// 1.2.29, design step 2, third part (user, 12/2: "I confirm all of your suggestions."; "Merge and continue"): the
// money pages on a phone. Each list is the table itself drawn as cards (app/globals.css, table.card-list), so a
// figure cannot differ between a card and its row.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const row = (s, anchor) => { const i = s.indexOf(anchor); return i < 0 ? "" : s.slice(i, s.indexOf("</tr>", i)); };
const cells = (seg) => [...seg.matchAll(/<td data-card="([^"]+)"/g)].map((m) => m[1]);

const debt = read("components/FundDebt.jsx");
check(/import CardSwitch/.test(debt) && /const \[cards, setCards\] = useState\(true\);/.test(debt) && (debt.match(/<CardSwitch /g) || []).length === 1, "Portfolio Debt: one Cards / Table switch for the page, cards by default");
check(["debt-loans-table", "debt-recourse-table", "debt-snda-table"].every((id) => new RegExp('\\$\\{cards \\? "card-list" : ""\\}`\\} data-testid="' + id + '"').test(debt)), "its three lists (loans, recourse, SNDAs) follow that one switch");
check(cells(row(debt, 'data-testid="debt-loan-row">')).join("|") === "title|Lender|Balance|Rate|Maturity|DSCR|Break-even occ.|LTV|Next extension test", `a loan's card (${cells(row(debt, 'data-testid="debt-loan-row">')).join(", ")})`);
check(cells(row(debt, 'data-testid="debt-recourse-row">')).join("|") === "title|Loan|Recourse|Guarantor answers for|Bad boy guarantee|Min. net worth|Min. liquidity|Crossed with", "a loan's recourse card");
check(cells(row(debt, 'data-testid="debt-snda-row">')).join("|") === "title|Lender|Loan|Loan requires|Required|Signed|Rent covered|SF covered|chip", "a loan's SNDA card, its status at the top right");
check(/className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="debt-summary"/.test(debt), "the summary tiles sit two across on a phone");

const dist = read("components/DistributionAnalysis.jsx");
check(/import CardSwitch/.test(dist) && /\$\{cards \? "card-list" : ""\}`\} data-testid="dist-assets-table"/.test(dist), "Distribution Analysis: the switch, on the assets table itself");
check(cells(row(dist, 'data-testid="dist-asset-row">')).join("|") === "title|Cash at quarter end|Source|Lender reserves|Committed TI / capex|Working capital|Distributable", "an asset's card: cash, source, reserves, committed, working capital, distributable");
check(cells(row(dist, 'data-testid="dist-asset-total">')).join("|") === "title|Cash at quarter end|sub|Distributable", "the total has a card of its own");

const cap = read("components/CapitalActivity.jsx");
check(/import CardSwitch/.test(cap) && /\$\{cards \? "card-list" : ""\}`\} data-testid="capital-table"/.test(cap), "Capital activity: the switch, on the table itself");
const autoRow = row(cap, '<tr key={a.id} data-testid="capital-row" className="border-b border-gray-100 bg-gray-100/40'), typed = row(cap, '<tr key={a.id} data-testid="capital-row" className={`border-b');
check(cells(autoRow).join("|") === "Date|title|Amount ($)|Purpose|chip|Called to date|actions" && cells(typed).join("|") === "Date|title|Amount ($)|Purpose|chip|Called to date|actions", "an entry's card, automatic or typed: type, date, amount, purpose, source, called to date, its button");
check(/runCell\(a\.run\.line, a\.run\.line < 0, "Line balance"\)/.test(cap) && /runCell\(a\.run\.dryPowder, a\.run\.dryPowder < 0, "Dry powder"\)/.test(cap), "with the line balance and dry powder after it");
check(/<tr data-card-row="plain" className="border-t-2/.test(cap), "the totals line is a plain block");
check([debt, dist, cap].every((s) => /sm:hidden" data-testid="[a-z]+-card-bar"/.test(s)), "each switch shows on a phone only");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.29", undefined, { numeric: true }) >= 0, "version 1.2.29 or later");
check(/### 7\.100 /.test(man) && /### What's in 1\.2\.29/.test(man) && /\*\*New in 1\.2\.29\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.29 \|/.test(plan) && /version 1\.2\.29/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
