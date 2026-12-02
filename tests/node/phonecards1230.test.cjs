// 1.2.30, design step 2, fourth part (user, 12/2: "I confirm all of your suggestions."; "Proceed"): Valuation,
// Disposition Candidates, Track Record and GP Partners on a phone. Each list is the table itself drawn as cards
// (app/globals.css, table.card-list), so a figure cannot differ between a card and its row.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const row = (s, anchor) => { const i = s.indexOf(anchor); return i < 0 ? "" : s.slice(i, s.indexOf("</tr>", i)); };
const cells = (seg) => [...seg.matchAll(/<td data-card="([^"]+)"/g)].map((m) => m[1]);

const val = read("components/Valuations.jsx");
check(/import CardSwitch/.test(val) && /\$\{cards \? "card-list" : ""\}`\} data-testid="val-assets-table"/.test(val), "Valuation: the Cards / Table switch, on the assets table itself");
check(cells(row(val, 'data-testid="val-asset-row"')).join("|") === "title|Fair value|Basis|Worked value|Last appraisal|Value / SF|Implied cap|Unrealized vs cost|Loan|Equity NAV|Interim IRR|TVPI|actions", `an asset's card (${cells(row(val, 'data-testid="val-asset-row"')).join(", ")})`);
check(/<tr className="bg-blue-50\/20" data-card-row="plain">/.test(val), "an asset's valuations open as a plain block under its card");

const cand = read("components/DispositionCandidates.jsx");
check(/import CardSwitch/.test(cand) && /\$\{cards \? "card-list" : ""\}`\} data-testid="candidate-table"/.test(cand), "Disposition Candidates: the switch, on the table itself");
check(cells(row(cand, 'data-testid="candidate-row"')).join("|") === "title|Portfolio|Acquired|Planned exit|Months left|Value / SF|Basis / SF|Break-even occ.|Plan recommendation|Decision|Sale|actions", "a candidate's card: all twelve columns fit, so nothing is left for Table only");

const disp = read("components/Dispositions.jsx");
check(/\$\{cardView \? "card-list" : ""\}`\} data-testid="sold-table"/.test(disp) && /data-testid="sold-card-bar"/.test(disp), "Track Record: closed sales follow the page's existing Cards / Table choice");
check(cells(row(disp, 'data-testid="sold-row"')).join("|") === "title|Bought|Purchase|Sold|Sale price|Net proceeds|Hold|IRR|Multiple|Profit|vs. last valuation|Documents", "a sale's card (the underwritten IRR and multiple are in Table only)");

const gpp = read("components/GpPartners.jsx");
check(/import CardSwitch/.test(gpp) && /\$\{cards \? "card-list card-1col" : ""\}`\} data-testid="gpp-partners-table"/.test(gpp), "GP Partners: the switch; one figure to a line, since its labels are long");
check(cells(row(gpp, 'data-testid="gpp-row">')).join("|") === "title|Portfolios / deals|Committed|Share of GP capital|Invested to date|Unfunded|Promote (projected)|Realized|Agreements", "a partner's card");
check(cells(row(gpp, 'data-testid="gpp-total">')).join("|") === "title|Portfolios / deals|Committed|Invested to date|Unfunded|Promote (projected)|Realized", "the total has a card of its own");
check([val, cand, disp, gpp].every((s) => /sm:hidden" data-testid="[a-z]+-card-bar"/.test(s)), "each switch shows on a phone only");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.30", undefined, { numeric: true }) >= 0, "version 1.2.30 or later");
check(/### 7\.101 /.test(man) && /### What's in 1\.2\.30/.test(man) && /\*\*New in 1\.2\.30\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.30 \|/.test(plan) && /version 1\.2\.30/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
