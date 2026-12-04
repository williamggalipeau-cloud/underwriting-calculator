// Shared loader for the repros (same convention as tests/node/*.test.cjs). Read-only on the project.
const R = require("path").resolve(__dirname, "..", "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const lib = (name) => j(R + "/lib/" + name + ".js");
let fail = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const done = () => { console.log(fail ? `\n${fail} assertion(s) FAILED: the bug is present.` : "\nAll passed: the bug is not present."); process.exit(fail ? 1 : 0); };
const sum = (a) => a.reduce((s, x) => s + x, 0);
const fmt = (n) => (typeof n === "number" && isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : String(n));
// The nine sample assets of the app (fictional), as the app builds them.
const sampleDeals = () => lib("samplePortfolio").buildSampleDeals(lib("defaultInputs").DEFAULT_INPUTS, { todayISO: "2026-12-04" });
const sampleTerms = () => { const SP = lib("samplePortfolio"); return { ...lib("fundTerms").DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, targetEquity: SP.SAMPLE_FUND_COMMITMENTS }; };
module.exports = { lib, ok, done, sum, fmt, sampleDeals, sampleTerms };
