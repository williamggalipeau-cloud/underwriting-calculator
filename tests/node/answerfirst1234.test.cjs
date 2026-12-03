// 1.2.34, design step 3, third part (user, 12/3: "Ok to build as recommended"; "Ok to merge then proceed"):
// Distribution Analysis opens on the answer. The page's order and where its figures come from are checked here;
// tests/e2e/answerfirst1234.e2e.cjs measures it on screen and checks the arithmetic.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const da = read("components/DistributionAnalysis.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const page = da.slice(da.indexOf('data-testid="distribution-analysis"'));
const at = (t) => page.indexOf(t);

const order = ["Distribution Analysis <span", 'data-testid="dist-answer"', 'data-testid="dist-tiles"', 'data-testid="dist-total"', 'data-testid="dist-history"', 'data-testid="dist-proposals"', 'testId="dist-fold-assets"', 'data-testid="dist-assets-table"', 'testId="dist-fold-fund"', 'data-testid="dist-fund"'];
check(order.every((t) => at(t) > 0) && order.every((t, i) => i === 0 || at(order[i - 1]) < at(t)), "the page's order: title, the answer, four figures, the proposal box, history and proposals, then the asset cash fold and the fund cash fold");
check(/data-testid="dist-answer-total">\{fmtM\(calc\.total\)\}/.test(page) && /Proposed \{fmtM\(pick\.amount\)\}: \{fmtM\(pick\.lp\)\} to LPs, \{fmtM\(pick\.gp\)\} to the GP/.test(page), "the answer is the page's own total and the split of the amount proposed: no second figure");
check(/data-status=\{calc\.split\.projectedCount > 0 \? "warn" : "good"\}/.test(page) && /"All cash balances entered"/.test(page), "it says All cash balances entered only when none is projected");
check(/\["From the assets", fmtM\(calc\.assetsTotal\),[^\]]*\], \["Fund cash available", fmtM\(calc\.fund\.excess\),[^\]]*\], \["Sub line repayment", fmtM\(-calc\.subLine\.repay\),[^\]]*\], \["Yield to LPs", fmtP\(y\.onContributed\),/.test(page), "four figures: the three parts that make the total, and the yield to LPs");
check(/<Fold testId="dist-fold-assets" title="Asset cash and reserves" defaultOpen=\{calc\.split\.projectedCount > 0\}/.test(page), "the asset cash boxes are a fold, open while a balance is still projected (something to do stays in view)");
check(/<Fold testId="dist-fold-fund" title="Fund cash and sub line"\s+summary=/.test(page) && !/testId="dist-fold-fund"[^>]*defaultOpen/.test(page), "the fund cash and sub line boxes are a fold that starts closed");
check(/>Propose a distribution<\/h3>/.test(page) && /of \{fmtM\(calc\.total\)\} distributable/.test(page) && !/Distributable cash · \{quarterLabel\(qEnd\)\}<\/h3>/.test(page), "the box under the answer is named for what you do in it, and no longer repeats the heading");
check(["dist-card-bar", "dist-asset-row", "dist-asset-total", "dist-projected-note", "dist-amount", "dist-held-note", "dist-yield", "dist-proposal", "yardi-cash-file"].every((k) => da.includes(`data-testid="${k}"`)) && (page.match(/data-testid="dist-fund"/g) || []).length === 1 && (page.match(/data-testid="dist-total"/g) || []).length === 1, "nothing was removed, and nothing appears twice");
check(/<table className="card-list w-full text-xs tabular-nums" data-testid="dist-history-table">/.test(page) && (page.match(/<td data-card="Distributed" /g) || []).length === 3, "the distribution history is cards on a phone");
check(/import Fold from "@\/components\/Fold";/.test(da), "it uses the fold Debt and Valuation use");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.34", undefined, { numeric: true }) >= 0, "version 1.2.34 or later");
check(/### 7\.105 /.test(man) && /### What's in 1\.2\.34/.test(man) && /\*\*New in 1\.2\.34\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.34 \|/.test(plan) && /version 1\.2\.34/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
