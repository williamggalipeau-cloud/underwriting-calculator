// 1.2.31, design step 2, last part (user, 12/2: "I confirm all of your suggestions."; 12/3: "Published. Proceed"): the
// remaining lists on a phone. These are always cards on a phone, with every column on the card, so nothing needs a
// second view. A year or quarter grid stays a table.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const css = read("app/globals.css"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const row = (s, anchor) => { const i = s.indexOf(anchor); return i < 0 ? "" : s.slice(i, s.indexOf("</tr>", i)); };
const cells = (seg) => [...seg.matchAll(/<td data-card="([^"]+)"/g)].map((m) => m[1]);
const all = (seg) => (seg.match(/<td[ >]/g) || []).length;

const LISTS = [
  ["AcquisitionDocs.jsx", 'data-testid="acq-doc-row">', "title|chip|Stage|Document|File|Read in|Uploaded", "Acquisition Documents"],
  ["FundSummary.jsx", 'data-testid="entity-row">', "title|Role|State|Formed|EIN (last 4)|Registered agent|Annual report due|Owned by|actions", "Portfolio Summary's legal entities"],
  ["Research.jsx", 'data-testid="research-row"', "Asset|Type|title|Provider|Date|Supports|sub|Source|actions", "third-party reports on Comps"],
  ["SellHold.jsx", "<tr key={o.key} className={`border-t border-gray-100 ${best", "title|Sale date|Sale value|Net proceeds|Cash-out|Forward IRR|Forward multiple|Spread to hurdle|NPV vs selling|Total IRR|Total multiple|Breakeven exit cap", "the options on Sell/Hold Analysis"],
  ["TiSpend.jsx", 'data-testid="ti-row">', "title|sub|Plan|Planned TI|Job budget|Committed|Spent|Remaining|Over / (under)|chip", "TI spend by unit"],
  ["TiSpend.jsx", '<tr key={j.code} className="border-t border-gray-100">', "title|sub|Budget|Committed|Invoiced|Paid|Retainage|chip|Linked to", "TI jobs"],
  ["PropertyMgmt.jsx", "<tr key={d.id + r.key}", "Asset|title|Units|chip|The lease requires|Proof on file|Expires|Shortfall|Proof requested|Proof received|Notes", "tenant insurance"],
  ["RentDelinquency.jsx", '<tr key={r.fund} className="border-t border-gray-100">', "title|As of|Past due|61+ days|Net of deposits|Tenants", "Rent Delinquency by portfolio"],
  ["UwVsActual.jsx", 'data-testid="fund-uw-row">', "title|IRR underwritten|IRR actual + proj.|Gap|Multiple uw. → act.|Current year NOI uw. → act.|NOI var.|Months of actuals", "underwriting against actual"],
  ["ChangeLog.jsx", "<tr key={e.id} className={`border-t border-gray-100 align-top", "When|Who|Area|title|Field|From|To|actions", "the Change log"],
  ["CapitalProjects.jsx", 'data-testid="cp-row">', "title|Type|Scope|Budget|Start month|Months|Expected return|actions", "capital projects"],
  ["LeaseViews.jsx", "<tr key={i} className={`border-t border-gray-100 align-top ${ROW_STYLE", "Date|chip|Asset|Tenant|title|Notice|Action|Clause", "critical dates across leases"],
  ["FundLimits.jsx", 'data-testid="limit-row">', "title|Source|Limit|Actual|Largest|Headroom|Status|With the deal", "investment limits"],
];
for (const [f, anchor, want, name] of LISTS) {
  const s = read("components/" + f), seg = row(s, anchor);
  check(cells(seg).join("|") === want, `${name}: a card per row (${cells(seg).join(", ")})`);
  check(seg && cells(seg).length === all(seg), `${name}: every column is on the card, so nothing is left for a second view`);
}
const tagged = fs.readdirSync(path.join(R, "components")).filter((f) => f.endsWith(".jsx")).reduce((n, f) => n + (read("components/" + f).match(/<table className=(?:"card-list |\{`card-list |\{`[^`]*\$\{card(?:s|View) \? "card-list)/g) || []).length, 0);
check(tagged >= 27, `step 2 as a whole: at least 27 lists are drawn as cards on a phone (${tagged})`);
check(/table\.card-list td\[data-card\]::before \{ content: attr\(data-card\); flex: 0 1 auto; min-width: 0;/.test(css), "a card's label gives way before its figure does: it wraps, and the figure stays inside the card");
const e2e = read("tests/e2e/phonecards1231.e2e.cjs");
check(/TAB_GROUPS\.flatMap/.test(e2e) && /no card is empty/.test(e2e) && /no figure runs past its card/.test(e2e) && /no tab is wider than the screen/.test(e2e), "a browser test opens every tab on a phone and fails on an empty card, a figure past its card or a page wider than the screen");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.31", undefined, { numeric: true }) >= 0, "version 1.2.31 or later");
check(/### 7\.102 /.test(man) && /### What's in 1\.2\.31/.test(man) && /\*\*New in 1\.2\.31\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.31 \|/.test(plan) && /version 1\.2\.31/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
