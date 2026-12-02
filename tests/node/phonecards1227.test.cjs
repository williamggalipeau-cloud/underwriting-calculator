// 1.2.27, design step 2, first part (user, 12/2, on the mockup: "I confirm all of your suggestions."): the Rent Roll is
// a card per unit on a phone, and its summary tiles sit two across. The cards are the same table drawn another way
// (app/globals.css, table.card-list), so a figure cannot differ between the card and the grid.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const css = read("app/globals.css"), rr = read("components/UnitRoll.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");

check(/import CardSwitch from "@\/components\/CardSwitch";/.test(rr) && /const \[cards, setCards\] = useState\(true\);/.test(rr), "the Rent Roll has the Cards / Table switch, and cards are the default");
check(/<table className=\{`text-xs w-max min-w-full border-collapse \$\{cards \? "card-list" : ""\}`\}[^>]*data-testid="rr-table"/.test(rr), "the cards are the grid itself, drawn as cards: one table, one set of figures");
check(/data-testid="rr-card-bar"[^>]*|className="[^"]*sm:hidden"[^>]*data-testid="rr-card-bar"/.test(rr) && /className="flex items-center justify-between gap-2 sm:hidden" data-testid="rr-card-bar"/.test(rr), "the switch shows on a phone only");
const cardCells = [...rr.matchAll(/<td data-card="([^"]+)"/g)].map((m) => m[1]);
check(cardCells.join("|") === "actions|title|sub|SF|chip|Rent / SF|Lease ends|Annual rent", `a card shows the unit, the tenant, the status and the four figures confirmed: SF, rent / SF, lease end, annual rent (${cardCells.join(", ")})`);
check((rr.match(/data-card-wide=""/g) || []).length === 2 && /<td data-card="Lease ends" data-card-wide=""/.test(rr), "the lease end and the annual rent each take a full line, so a date is never cut");
check((rr.match(/data-card-row="plain"/g) || []).length === 2, "the lease details under a unit and the totals line are plain blocks, not cards with hidden cells");
check(/<span className="card-label hidden"> Lease details<\/span>/.test(rr), "the arrow says \"Lease details\" on a card, and stays a bare arrow in the grid");
check(/className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" data-testid="rr-stats"/.test(rr), "summary tiles: two across on a phone, in a row on a computer");

const from = css.indexOf("1.2.1 (the phone pass, mockup F)"), to = css.indexOf("1.2.25, design step 1: one heading scale");
const block = css.slice(css.indexOf("@media (max-width: 639px) {", from), to);
for (const [rule, why] of [
  ['table.card-list td[data-card="actions"] { order: 99; }', "a card's actions sit at its foot"],
  ["table.card-list .card-label { display: inline; }", "a card-only word shows on a card"],
  ["table.card-list td[data-card][data-card-wide] { grid-column: 1 / -1; }", "a wide cell takes the full line"],
  ['table.card-list td[data-card="title"] input:not([type="checkbox"]) { font-size: 15px; font-weight: 600;', "the unit's name is the bold first line"],
]) check(block.includes(rule), `phone only: ${why}`);
check(from > 0 && to > from && !css.slice(0, from).includes("card-label") && !css.slice(to).includes("card-label"), "none of it applies on a computer");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.27", undefined, { numeric: true }) >= 0, "version 1.2.27 or later");
check(/### 7\.98 /.test(man) && /### What's in 1\.2\.27/.test(man) && /\*\*New in 1\.2\.27\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.27 \|/.test(plan) && /version 1\.2\.27/.test(plan), "the plan has the release");
for (const f of ["step2_A-today.png", "step2_B-cards.png", "step2_C-tiles.png", "step2_Q-confirm.png", "step2_mockup.html"]) check(fs.existsSync(path.join(R, "docs/mockups", f)), `the mockup is kept: ${f}`);

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
