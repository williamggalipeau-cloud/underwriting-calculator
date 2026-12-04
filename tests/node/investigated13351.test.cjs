// 1.3.3.5.1: the figure faults the walk-through reviewers found on 1.3.3.4 (docs/OPEN_LIST.md), each traced to its
// cause and fixed. Every proof in tests/node/figures13351/ was seen to fail on the code before its fix; each works
// its expected figure by hand or by a second method on the app's own sample firm. A proof that fails means the fault is back.
const { spawnSync } = require("child_process");
const path = require("path"), fs = require("fs");
let pass = 0, fail = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const dir = path.join(__dirname, "figures13351");
const files = fs.readdirSync(dir).filter((f) => /^[A-Z]+\d*\.cjs$/.test(f)).sort();
check(files.length >= 13, `the proofs are there (${files.length})`);
let lines = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: "utf8" });
  const n = (r.stdout.match(/^PASS /gm) ?? []).length; lines += n;
  check(r.status === 0 && n > 0, `${f.replace(".cjs", "")}: fixed${r.status === 0 ? ` (${n} checks)` : `: ${(r.stdout.match(/^FAIL .*/m) ?? [r.stderr.split("\n")[0]])[0].slice(0, 200)}`}`);
}
check(lines >= 40, `the proofs make ${lines} checks between them`);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
