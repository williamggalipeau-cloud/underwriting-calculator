// 1.2.37, design step 3, sixth part (user, 12/3: "Ok to build as recommended"; "do it!"): Leases and the Document
// Library open on the answer. The pages' order and where their figures come from are checked here;
// tests/e2e/answerfirst1237.e2e.cjs measures them on screen.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const le = read("components/Leases.jsx"), lv = read("components/LeaseViews.jsx"), lib = read("lib/leaseViews.js"), dc = read("components/Documents.jsx"), fx = read("tests/e2e/fixture.cjs"), ag = read("AGENTS.md"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");

// Leases
const lp = le.slice(le.indexOf("export default function Leases"));
const la = (t) => lp.indexOf(t);
const lo = ["Leases</h2>", 'data-testid="leases-answer"', 'data-testid="leases-tiles"', 'role="tablist"', 'testId="leases-fold-add"', "<LeaseCard"];
check(lo.every((t) => la(t) > 0) && lo.every((t, i) => i === 0 || la(lo[i - 1]) < la(t)), "Leases, the order: title, the answer, four figures, the views, Add a lease, the leases");
check(/export const upcomingDates = \(all\) => all\.filter\(/.test(lib) && /const shown = show === "all" \? rows : upcomingDates\(rows\);/.test(lv) && /const dates = upcomingDates\(criticalDates\(shown, \{ assetName: dealName, asOf: today, credit: creditFor, docs: docsFor, milestones: milestonesFor \}\)\);/.test(lp), "the answer's dates are the rows the Critical dates view opens on: one function, the same inputs");
check(/flags: riskFlags\(shown, \{ assetName: dealName \}\)\.length/.test(lp) && /const all = useMemo\(\(\) => riskFlags\(leases, \{ assetName \}\)/.test(lv), "the risk flags figure is the Risk flags view's own list");
check(/const answerStatus = answer\.past > 0 \? "bad" : answer\.soon > 0 \? "warn" : "good";/.test(lp) && /"No dates within 90 days"/.test(lp), "a date past comes before a date coming up; it says No dates within 90 days only when there is neither");
check(/\["Abstracted", `\$\{answer\.abstracted\} of \$\{answer\.n\}`,[^\]]*\], \["Dates within 90 days", String\(answer\.soon\),[^\]]*\], \["Dates past", String\(answer\.past\),[^\]]*\], \["Risk flags", String\(answer\.flags\),/.test(lp), "four figures: abstracted, dates within 90 days, dates past, risk flags");
check(/<Fold testId="leases-fold-add"[^>]*defaultOpen=\{leases !== null && shown\.length === 0\}>/.test(lp) && (lp.match(/onSubmit=\{addLease\}/g) || []).length === 1, "Add a lease is a fold, open when there is no lease yet (and not while the leases are still loading)");

// Document Library
const dp = dc.slice(dc.indexOf("export default function Documents"));
const da = (t) => dp.indexOf(t);
const dord = ["Document Library</h2>", 'data-testid="docs-answer"', 'data-testid="docs-counts"', 'testId="docs-fold-upload"', 'testId="docs-fold-filters"', 'data-testid="doc-filters"', 'data-testid="doc-library"'];
check(dord.every((t) => da(t) > 0) && dord.every((t, i) => i === 0 || da(dord[i - 1]) < da(t)), "Document Library, the order: title, the answer, the counts, Upload, Filter and group, the list");
check(/data-testid="docs-answer-count">\{docs === null \? "…" : `\$\{counts\.all\} document/.test(dp) && /`\$\{counts\.portfolio\} at portfolio level, \$\{counts\.asset\} at asset level, \$\{counts\.leases\} lease/.test(dp) && /counts\.review > 0 \? `\$\{counts\.review\} awaiting review` : "Nothing awaiting review"/.test(dp), "the answer is the library's own counts, the ones on the buttons under it");
check(/const counts = libraryCounts\(scoped\);/.test(dp) && /const shown = filterRows\(scoped, filter\);/.test(dp), "the answer counts the portfolio chosen, not the filtered list");
check(/const filtersSet = \(filter\.asset \? 1 : 0\) \+ \(filter\.level \? 1 : 0\) \+ \(filter\.tab \? 1 : 0\) \+ \(filter\.type \? 1 : 0\) \+ \(filter\.status \? 1 : 0\) \+ \(filter\.q \? 1 : 0\);/.test(dp) && /`\$\{shown\.length\} of \$\{counts\.all\} shown · /.test(dp), "the filter fold's line: how many are shown, how many filters are on, and the grouping");
check((dp.match(/\{chip\("/g) || []).length === 5 && (dp.match(/data-testid="doc-upload"/g) || []).length === 1 && (dp.match(/data-testid="doc-filters"/g) || []).length === 1, "nothing was removed, and nothing appears twice");
check(/<Fold testId="docs-fold-upload"[^>]*defaultOpen=\{docs !== null && rows\.length === 0\}>/.test(dp) && !/testId="docs-fold-filters"[^>]*defaultOpen/.test(dp), "Upload is a fold, open when the library is empty; the filters start closed");
check(/import Fold from "@\/components\/Fold";/.test(le) && /import Fold from "@\/components\/Fold";/.test(dc) && /module\.exports\.openDocFilters = openDocFilters;/.test(fx), "both pages use the shared fold; older tests open the filter fold through one helper");
check(/While waiting on GitHub \(user, 12\/3: "You can proceed coding the next release every time you're waiting on github"\)/.test(ag), "the working rule for waiting on GitHub is written down");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.37", undefined, { numeric: true }) >= 0, "version 1.2.37 or later");
check(/### 7\.108 /.test(man) && /### What's in 1\.2\.37/.test(man) && /\*\*New in 1\.2\.37\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.37 \|/.test(plan) && /version 1\.2\.37/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
