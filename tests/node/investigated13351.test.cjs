// 1.3.3.5.1: the figure faults the walk-through reviewers found on 1.3.3.4 (docs/OPEN_LIST.md), each traced to its
// cause and fixed. Every proof in tests/node/figures13351/ was seen to fail on the code before its fix; each works
// its expected figure by hand or by a second method on the app's own sample firm. A proof that fails means the fault is back.
const { spawnSync } = require("child_process");
const path = require("path"), fs = require("fs");
let pass = 0, fail = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const dir = path.join(__dirname, "figures13351");
// The exact proofs and the exact number of checks each makes (PASS and FAIL lines), pinned: a proof that goes missing,
// or one that quietly stops making a check, fails here. A new proof or check changes its line below in the same commit.
const CHECKS = { A8: 4, A9: 2, B17: 15, B2: 6, BD: 16, C10: 24, C3: 8, C6: 5, C8: 4, D15: 14, D20: 5, E10: 6, E11: 13, E16: 11, E17: 4, E18: 5, E2: 8, E3: 6, E5: 11, E6: 8, E7: 13, H2: 5, H4: 6, H7: 4, H8: 5, H9: 3, W1: 9, W2: 17 };
const files = fs.readdirSync(dir).filter((f) => /^[A-Z]+\d*\.cjs$/.test(f)).sort();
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
check(lines === total && total === 237, `the proofs make ${total} checks between them (they made ${lines})`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
