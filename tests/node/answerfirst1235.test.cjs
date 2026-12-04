// 1.2.35, design step 3, fourth part (user, 12/3: "Ok to build as recommended"; "published", proceed):
// Return Stress Testing opens on the answer. The page's order and where its figures come from are checked here;
// tests/e2e/answerfirst1235.e2e.cjs measures it on screen and checks the figures against each other.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const st = read("components/StressTest.jsx"), man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md"), fx = read("tests/e2e/fixture.cjs");
const page = st.slice(st.indexOf("Return Stress Testing</h2>"));
const at = (t) => page.indexOf(t);

const order = ['data-testid="stress-answer"', 'data-testid="stress-tiles"', 'data-testid="stress-replay"', 'data-testid="stress-reset"', 'data-testid="stress-folds"', 'testId="stress-fold-odds"', 'data-testid="stress-sigma"', 'testId="stress-fold-risk"', 'data-testid="stress-risk-adjusted"', 'testId="stress-fold-portfolio"'];
check(order.every((t) => at(t) > 0) && order.every((t, i) => i === 0 || at(order[i - 1]) < at(t)), "the page's order: the answer, four figures, the replay, the factors, then the folds for the odds, the risk-adjusted return and the portfolio");
check(/data-testid="stress-answer-irr">\{fmtPct\(answerIrr\)\}/.test(page) && /const answerIrr = isPortfolio \? [^;]+ : stressedSelectedResults\.returns\.irr;/.test(st), "the answer is the stressed IRR the tab already works out: no second figure");
check(/const answerBase = isPortfolio \? basePortfolioIRR : selectedBaseResults\.returns\.irr;/.test(st) && /const answerDelta = answerIrr - answerBase;/.test(st) && /fmtPct\(answerBase\)\} in the plan/.test(page), "the line under it is the plan's IRR and the difference between the two");
check(/const answerSim = isPortfolio \? [^;]+ : simNow;/.test(st) && /const answerBand = !isBaseCase && answerSim && !answerSim\.error(?: && !noOdds)? \? bandOfProb\(answerSim\.probWorse\) : null;/.test(st) && /`\$\{answerBand\.label\}: \$\{oddsText\(answerSim\.probWorse, \{ draws: answerSim\.paths \}\)\}`/.test(page), "the odds beside it are the simulation's, in the words the odds card uses");
check(/isBaseCase \? "Base case"/.test(page) && /data-status=\{isBaseCase \? "base" : answerBand \? answerBand\.id : "working"\}/.test(page), "with no factor moved it says Base case, and it says so while the odds are being worked out");
const tiles = page.slice(at('data-testid="stress-tiles"'), at('data-testid="stress-replay"'));
check(["Eq. Multiple", "CoC Year 1", "DSCR", "Portfolio IRR"].every((l) => tiles.includes(`label: "${l}"`)) && !/label: "IRR"/.test(tiles), "four figures: equity multiple, cash on cash, DSCR and the portfolio IRR (the IRR is the answer, so it is not repeated)");
check(/stressed: hasPortfolio \? \(isBaseCase \? basePortfolioIRR : stressedPortfolioIRR\) : NaN/.test(tiles), "the portfolio figure is the page's own portfolio IRR, base or stressed");
const replay = page.slice(at('data-testid="stress-replay"'), at('data-testid="stress-folds"'));
check(!/<Fold /.test(replay), "the replay and the factors are not folded: they are what you do on this tab");
check((page.match(/<Fold /g) || []).length === 3 && !/<Fold [^>]*defaultOpen/.test(page), "three folds, all closed to start");
check(/summary=\{isBaseCase \? "Base case: no factor is moved" : isPortfolio \? [^\n]*? : combined != null \? `All shocks together: \$\{combined\.toFixed\(1\)\}σ from the base case`/.test(page), "the odds fold's line is the combined figure inside it");
check(/`Expected IRR \$\{fmtPct\(ra\.mean\)\} · Sharpe /.test(page) && /portfolio IRR \$\{fmtPct\(basePortfolioIRR\)\}/.test(page), "the other two folds' lines are figures inside them");
check(["scenario-odds", "odds-return", "odds-joint", "vol-row", "held-up", "sim-headline", "ra-histogram", "replay-result", "stress-reset-all", "combined-sigma"].every((k) => st.includes(`data-testid="${k}"`)) && ["ra-mean", "ra-sharpe", "ra-sortino"].every((k) => st.includes(`["${k}", `)) && (page.match(/data-testid="stress-sigma"/g) || []).length === 1, "nothing was removed, and nothing appears twice");
check(/import Fold from "@\/components\/Fold";/.test(st) && /module\.exports\.openFolds = openFolds;/.test(fx), "it uses the fold Debt, Valuation and Distribution Analysis use; older tests open folds with one shared helper");

const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.35", undefined, { numeric: true }) >= 0, "version 1.2.35 or later");
check(/### 7\.106 /.test(man) && /### What's in 1\.2\.35/.test(man) && /\*\*New in 1\.2\.35\.\*\*/.test(man), "the manual has the release");
check(/\| 1\.2\.35 \|/.test(plan) && /version 1\.2\.35/.test(plan) && /1\.3\.2 Navigation/.test(plan) && /History \/ Undo/.test(plan), "the plan has the release, and the v1.3 roadmap of 12/3 with the saving decisions");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
