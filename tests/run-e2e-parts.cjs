// Runs every browser suite here in parts at once (1.3.3.5.2.1; AGENTS.md: "The browser tests run here in parts at
// once"): the same suites as `node tests/run-e2e.cjs`, split as GitHub splits them (E2E_SHARD), each part with its own
// port and output folder. 118 suites took about 75 minutes one after another and 40 minutes in three parts (12/4).
// Usage: node tests/run-e2e-parts.cjs [parts]   (default 3; build first: npm run build)
// Prints each part's last lines and exits 1 if any part fails.
const { spawn } = require("child_process");
const os = require("os");
const path = require("path");
const fs = require("fs");

const parts = Number(process.argv[2] || process.env.E2E_PARTS || 3);
if (!(parts >= 1 && parts <= 8)) { console.error(`parts must be 1 to 8, not "${process.argv[2]}"`); process.exit(1); }
const base = Number(process.env.E2E_PORT || 8770);
const outRoot = process.env.TEST_OUT || path.join(os.tmpdir(), "baywise-e2e-parts");

const run = (k) => new Promise((resolve) => {
  const out = path.join(outRoot, `part${k}`);
  fs.mkdirSync(out, { recursive: true });
  const env = { ...process.env, E2E_SHARD: `${k}/${parts}`, E2E_PORT: String(base + k), TEST_OUT: out };
  const child = spawn(process.execPath, [path.join(__dirname, "run-e2e.cjs")], { env, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  const keep = (d) => { log += d; for (const line of String(d).split("\n")) if (/^[✓✗]/.test(line)) console.log(`[${k}/${parts}] ${line}`); };
  child.stdout.on("data", keep);
  child.stderr.on("data", (d) => { log += d; });
  child.on("close", (code) => { fs.writeFileSync(path.join(out, "run.log"), log); resolve({ k, code, tail: log.trim().split("\n").slice(-3).join("\n") }); });
});

(async () => {
  const t0 = Date.now();
  const done = await Promise.all(Array.from({ length: parts }, (_, i) => run(i + 1)));
  for (const d of done) console.log(`\n── part ${d.k} of ${parts} (exit ${d.code}) ──\n${d.tail}`);
  const failed = done.filter((d) => d.code !== 0);
  console.log(`\n${failed.length ? `${failed.length} part(s) failed` : `All ${parts} parts passed`} in ${Math.round((Date.now() - t0) / 60000)} minutes. Logs: ${outRoot}/part*/run.log`);
  process.exit(failed.length ? 1 : 0);
})();
