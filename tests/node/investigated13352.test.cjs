// 1.3.3.5.2: the faults the reviewers of 1.3.3.5.1 found (docs/OPEN_LIST.md E30 to E63, S1, S7, S8 and the items moved
// from 1.3.3.5.1), each traced to its cause and fixed by one of five fix agents (docs/review-1.3.3.5.2/). Every proof
// in tests/node/figures13352/ works its expected figure by hand or by a second method on the app's own sample firm.
// A proof that fails means the fault is back.
const { spawnSync } = require("child_process");
const path = require("path"), fs = require("fs");
let pass = 0, fail = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const dir = path.join(__dirname, "figures13352");
// The exact proofs and the exact number of checks each makes (PASS and FAIL lines), pinned: a proof that goes missing,
// or one that quietly stops making a check, fails here. A new proof or check changes its line below in the same commit.
const CHECKS = { A10: 6, A15: 23, B3b: 12, D16: 4, D26b: 18, E21: 13, E2b: 19, E30: 6, E31: 12, E32: 6, E33: 16, E34: 25, E35: 8, E36: 5, E38: 28, E39: 14, E40: 55, E41: 21, E43: 31, E45: 33, E46: 9, E47: 10, E48: 9, E49: 17, E50: 8, E51: 3, E53: 20, E55: 56, E55b: 12, E55c: 10, E56: 7, E57: 12, E58: 19, E59: 13, E60: 13, E63: 13, R1: 35, S1: 23, S7: 13, S8: 19 };
const files = fs.readdirSync(dir).filter((f) => /^[A-Z]+\d+[a-z]?\.cjs$/.test(f)).sort();
const names = files.map((f) => f.replace(".cjs", ""));
check(JSON.stringify(names) === JSON.stringify(Object.keys(CHECKS).sort()), `the proofs are exactly the ${Object.keys(CHECKS).length} listed (found ${names.join(", ")})`);
let lines = 0;
for (const f of files) {
  const name = f.replace(".cjs", "");
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: "utf8" });
  const n = (r.stdout.match(/^PASS /gm) ?? []).length, made = n + (r.stdout.match(/^FAIL /gm) ?? []).length; lines += made;
  check(r.status === 0 && n > 0, `${name}: fixed${r.status === 0 ? ` (${n} checks)` : `: ${(r.stdout.match(/^FAIL .*/m) ?? [r.stderr.split("\n")[0]])[0].slice(0, 200)}`}`);
  check(made === CHECKS[name], `${name} makes ${CHECKS[name]} checks (it made ${made})`);
}
const total = Object.values(CHECKS).reduce((s, x) => s + x, 0);
check(lines === total && total === 676, `the proofs make ${total} checks between them (they made ${lines})`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
