// 1.2.28, design step 2, second part (user, 12/2: "I confirm all of your suggestions."; "Published. Proceed"): the
// Leasing pages on a phone. Each list is the table itself drawn as cards (app/globals.css, table.card-list), so a
// figure cannot differ between a card and its row.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const css = read("app/globals.css"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const cells = (s) => [...s.matchAll(/data-card=(?:"([^"]+)"|\{[^}]*?"([^"]+)"[^}]*\})/g)].map((m) => m[1] || m[2]);

const credit = read("components/TenantCreditTab.jsx");
check(/import CardSwitch/.test(credit) && /const \[cards, setCards\] = useState\(true\);/.test(credit) && /\$\{cards \? "card-list" : ""\}`\} data-testid="credit-table"/.test(credit), "Tenant Credit: the Cards / Table switch, cards by default, on the table itself");
check(["title", "Credit record", "Score", "chip", "Annual rent", "Lease ends", "Review due", "actions"].every((k) => cells(credit).includes(k)), `a tenant's card: the tenant, status, credit record, score, annual rent, lease end, review due, the button (${cells(credit).join(", ")})`);
check(/data-card=\{r\.late60 > 0 \? "Rent 60\+ late" : undefined\}/.test(credit) && /data-card=\{r\.reasons\.length \? "sub" : undefined\}/.test(credit), "late rent and flags show on a card only when there are any");
check(/<tr data-testid="credit-detail" data-card-row="plain">/.test(credit), "the credit history opens as a plain block under the card");

const vac = read("components/VacantUnits.jsx");
check(/import CardSwitch/.test(vac) && /\$\{cards \? "card-list" : ""\}`\} data-testid="vacant-table"/.test(vac), "Available Units: the switch, on the table itself");
check(["title", "Days vacant", "Leasing manager", "SF", "Asking rent", "Plan target", "Best prospect", "actions"].every((k) => cells(vac).includes(k)), `a vacant unit's card (${cells(vac).join(", ")})`);
check(/data-card=\{showAsset \? "Unit" : "title"\}/.test(vac), "the first line is the asset when the list covers several assets, the unit when it covers one");

const leasing = read("components/Leasing.jsx");
check(/import CardSwitch/.test(leasing) && /\$\{cards \? "card-list" : ""\}`\} data-testid="prospect-table"/.test(leasing), "Leasing Pipeline: the switch, on the table itself");
check(["title", "chip", "Unit", "Net effective", "vs. plan rent", "Next step", "Credit"].every((k) => cells(leasing).includes(k)) && /data-card=\{\{ sf: "SF", proposedRentPSF: "Proposed \/ SF", termMonths: "Term \(mo\)" \}\[k\]\}/.test(leasing), `a prospect's card (${cells(leasing).join(", ")})`);
check(/<tr data-testid="prospect-screening-row" data-card-row="plain">/.test(leasing), "the credit screening form opens as a plain block under the card");
check(!/leasing-scope-/.test(leasing) && /<ShowingLine all=\{scope === "fund"\}/.test(leasing) && !/bg-white font-semibold shadow-sm/.test(leasing), "1.2.39: the This asset / All assets switch is gone; the page says what it shows (the asset list at the top chooses)");

const leases = read("components/Leases.jsx");
check(/<table className="card-list w-full tabular-nums" data-testid="lease-rent-table">/.test(leases) && /<table className="card-list card-1col w-full" data-testid="lease-dates-table">/.test(leases), "Leases: an abstract's rent schedule and critical dates are cards on a phone (short lists, no switch)");
check(["From", "To", "$/SF/yr", "Monthly", "Annual", "Date"].every((k) => cells(leases).includes(k)), "with each rent step's dates and amounts, and each date's event");

const from = css.indexOf("1.2.1 (the phone pass, mockup F)"), to = css.indexOf("1.2.25, design step 1: one heading scale");
check(css.slice(from, to).includes('table.card-list td[data-card="title"] { order: -1; }'), "phone only: a card's title is its first line wherever its column sits in the table");
const fourPages = [credit, vac, leasing].every((s) => /className="[^"]*sm:hidden[^"]*" data-testid="[a-z]+-card-bar"/.test(s));
check(fourPages, "each switch shows on a phone only");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.28", undefined, { numeric: true }) >= 0, "version 1.2.28 or later");
check(/### 7\.99 /.test(man) && /### What's in 1\.2\.28/.test(man) && /\*\*New in 1\.2\.28\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.28 \|/.test(plan) && /version 1\.2\.28/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
