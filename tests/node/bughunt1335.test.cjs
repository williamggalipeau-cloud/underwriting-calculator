// 1.3.3.5, the testing overhaul. The bug hunt on the calculation files (QA Bug Hunter, 12/4) proved sixteen defects,
// each with a small proof that fails while the defect is there (tests/node/bughunt1335/NN-*.cjs: the input, the
// figure expected from the manual or from plain arithmetic, the figure the app gave). Six are fixed in 1.3.3.5 and
// their proofs must pass from now on. Ten are open: each is named here with the release that closes it, its proof
// must still fail (so the list cannot go stale), and an entry only ever moves from OPEN to FIXED.
const { spawnSync } = require("child_process");
const path = require("path");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const FIXED = {
  "04-stress-unit-overrides": "Operating expenses and Construction / TI stress reach an asset with a rent roll",
  "05-stress-negative-vacancy": "a stress draw cannot take vacancy below 0% or renewals above 100%",
  "06-irr-nonfinite-1000pct": "a flow that is not a number has no IRR (a 0% exit cap showed 1,000%)",
  "10-investment-period-half-year": "an investment period of 2.5 years ends after 2.5 years, not 2",
  "11-distribution-blank-amount": "an empty distribution amount is $0, not $100",
  "13-monthly-payment-infinity": "the monthly payment of a loan with no amortization is its interest, not Infinity",
};
const FIXED_13351 = {
  "15-deal-waterfall-leap-days": "an asset waterfall's yearly flows are whole years apart (a leap day is not extra pref)",
  "14-stress-downtime-unused": "the manual no longer lists a downtime move for an asset without units (it has none); the proof holds the manual to it",
  "03-held-income-never-paid": "income held by the waterfall is paid out on the last date when no later capital event comes",
  "07-nav-lender-capex-after-year-one": "the debt in NAV follows the lender's capital draws after year 1 as well",
  "08-gp-loss-does-not-tie": "a loss on the GP's own capital is spread over the assets and years, so asset, portfolio and firm agree",
  "09-gp-promote-over-100": "promote shares that add to more than 100% are scaled back to 100%",
  "16-portfolio-stress-ignores-fund-terms": "the stress page works the portfolio IRR with the portfolio's own terms (its fees and final close)",
  "01-linecost-before-final-close": "sub line cost from before the final close is charged with the first month after it",
  "12-last-month-line-cost": "the sub line cost of the month the last asset is sold in is charged on the sale date",
  "02-split-sale-proceeds-quarter": "the split of sale proceeds counts the calls made in the two months before the sale's quarter",
};
Object.assign(FIXED, FIXED_13351);
const OPEN = {
};
const run = (name) => spawnSync(process.execPath, [path.join(__dirname, "bughunt1335", `${name}.cjs`)], { encoding: "utf8" });
for (const [name, what] of Object.entries(FIXED)) {
  const r = run(name);
  ok(r.status === 0 && /PASS /.test(r.stdout) && !/FAIL /.test(r.stdout), `fixed in 1.3.3.5: ${what}${r.status === 0 ? "" : `\n${(r.stdout + r.stderr).split("\n").filter((l) => /FAIL|Error/.test(l)).slice(0, 3).join("\n")}`}`);
}
for (const [name, [release, what]] of Object.entries(OPEN)) {
  const r = run(name);
  ok(r.status === 1 && /FAIL /.test(r.stdout), `open, closes in ${release}: ${what} (its proof still fails; when it is fixed, move it to FIXED)`);
}
const files = require("fs").readdirSync(path.join(__dirname, "bughunt1335")).filter((f) => /^\d\d-/.test(f)).map((f) => f.replace(/\.cjs$/, ""));
ok(files.every((f) => FIXED[f] || OPEN[f]) && files.length === Object.keys(FIXED).length + Object.keys(OPEN).length, `every proof of the bug hunt is listed as fixed or open (${files.length})`);
console.log(fail ? `\n${fail} FAILED` : "\nAll passed");
process.exit(fail ? 1 : 0);
