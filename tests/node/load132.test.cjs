// 1.3.2: the page must load. While the side menu was being built, app/page.jsx read `savedClock` a few lines above
// the line that defines it, and a new local `savedAt` hid the function of that name imported at the top of the file.
// The build passed and every Node suite passed; the browser showed "This page couldn't load". Two static checks over
// the app's own code (app, components, lib) catch that kind of slip without a browser:
// - nothing is read before the line that defines it, in the same block (ESLint's no-use-before-define);
// - no local name hides a name the file imports (ESLint's no-shadow, counted only where the hidden name is an import).
// The check is first tried on a copy of the slip itself, so it is known to fail when it should.
// The browser side is tests/e2e/firstopen132.e2e.cjs.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const { ESLint } = require(R + "/node_modules/eslint");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) { pass++; console.log("PASS", msg); } else { fail++; console.log("FAIL", msg); } };

const RULES = { "no-use-before-define": ["error", { functions: false, classes: true, variables: false }], "no-shadow": ["error", { builtinGlobals: false, hoist: "never" }] };
const eslint = new ESLint({ cwd: R, overrideConfig: [{ rules: RULES }], ruleFilter: ({ ruleId }) => ruleId in RULES });

// The lines of a file that are part of an import statement (1-based).
const importLines = (text) => {
  const set = new Set(); let inside = false;
  text.split("\n").forEach((line, i) => {
    if (!inside && /^\s*import[\s{*"']/.test(line)) inside = true;
    if (inside) { set.add(i + 1); if (/\bfrom\s+["'][^"']+["'];?\s*(\/\/.*)?$/.test(line) || /^\s*import\s+["'][^"']+["'];?\s*$/.test(line)) inside = false; }
  });
  return set;
};
// What the two rules find in one file's results: reads before the definition, and locals that hide an import.
const findings = (res, text) => {
  const imp = importLines(text);
  const early = res.messages.filter((m) => m.ruleId === "no-use-before-define").map((m) => `${m.line}: ${m.message}`);
  const hidden = res.messages.filter((m) => m.ruleId === "no-shadow").filter((m) => imp.has(Number(/on line (\d+)/.exec(m.message)?.[1]))).map((m) => `${m.line}: ${m.message}`);
  const broken = res.messages.filter((m) => m.fatal).map((m) => `${m.line}: ${m.message}`);
  return { early, hidden, broken };
};

(async () => {
  // ── A. The slip itself, in small: the check must find both parts of it ──
  const slip = [
    'import { savedAt } from "@/lib/pipeline";',
    "export default function Page({ session, lastSavedAt }) {",
    '  const savedText = !session ? "Not saved" : `Saved ${savedClock(lastSavedAt)}`;',
    "  const savedAt = <span>{savedText}</span>;",
    '  const savedClock = (t) => new Date(t).toLocaleTimeString("en-US");',
    "  return <div>{savedAt}</div>;",
    "}",
  ].join("\n");
  const [bad] = await eslint.lintText(slip, { filePath: path.join(R, "app", "slip-example.jsx") });
  const f0 = findings(bad, slip);
  check(f0.broken.length === 0 && f0.early.length === 1 && /savedClock/.test(f0.early[0]) && f0.hidden.length === 1 && /savedAt/.test(f0.hidden[0]), `the check finds the slip that stopped the page loading: savedClock read before its line, and a local savedAt hiding the import (${[...f0.early, ...f0.hidden].join(" | ")})`);
  const l = slip.split("\n"), fixed = [l[0], l[1], l[4], l[2], l[3].replace("savedAt", "savedNote"), l[5].replace("savedAt", "savedNote"), l[6]]; // as it was repaired: the definition first, the local under its own name
  const [good] = await eslint.lintText(fixed.join("\n"), { filePath: path.join(R, "app", "slip-example.jsx") });
  const f1 = findings(good, fixed.join("\n"));
  check(f1.broken.length === 0 && f1.early.length === 0 && f1.hidden.length === 0, "and passes the same lines once the definition comes first and the local has its own name");
  check(importLines('import a from "a";\nimport {\n  b,\n  c,\n} from "b";\nconst d = 1;').size === 5, "a name imported over several lines is still known as an import");

  // ── B. The app's own code ──
  const results = await eslint.lintFiles(["app/**/*.{js,jsx}", "components/**/*.{js,jsx}", "lib/**/*.{js,jsx}"]);
  const early = [], hidden = [], broken = [];
  for (const r of results) {
    const f = findings(r, fs.readFileSync(r.filePath, "utf8")), name = path.relative(R, r.filePath);
    early.push(...f.early.map((x) => `${name}:${x}`)); hidden.push(...f.hidden.map((x) => `${name}:${x}`)); broken.push(...f.broken.map((x) => `${name}:${x}`));
  }
  const page = results.find((r) => path.relative(R, r.filePath) === path.join("app", "page.jsx"));
  check(results.length > 200 && !!page, `every file of the app is read (${results.length} files in app, components and lib; app/page.jsx among them)`);
  check(broken.length === 0, `every file can be read as code (${broken.slice(0, 5).join(" | ") || "none broken"})`);
  check(early.length === 0, `nothing is read before the line that defines it (${early.slice(0, 8).join(" | ") || "none"})`);
  check(hidden.length === 0, `no local name hides a name the file imports (${hidden.slice(0, 8).join(" | ") || "none"})`);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL the check could not run:", e?.message ?? e); process.exit(1); });
