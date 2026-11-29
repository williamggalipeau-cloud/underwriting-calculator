// 1.1.33 (finding H1): the one set of number and date formats (lib/format.js),
// and that no component defines its own short-money format any more.
const path = require("path"), fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const F = j(R + "/lib/format.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const eq = (a, b, msg) => check(a === b, `${msg}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);

eq(F.money(1500), "$1,500", "whole dollars");
eq(F.money(-1234.4), "($1,234)", "a negative is in parentheses, never $-1,234");
eq(F.money(null), "—", "blank"); eq(F.money(undefined), "—", "undefined"); eq(F.money(NaN), "—", "NaN"); eq(F.money(Infinity), "—", "Infinity"); eq(F.money(""), "—", "empty text");
eq(F.money(0), "$0", "zero is a figure, not a blank");
eq(F.money(-0.2), "$0", "a rounding of zero has no sign");
eq(F.moneyShort(1500), "$1,500", "$1,500 is $1,500 on every screen (not $2k, $1.5k or $0.00M)");
eq(F.moneyShort(999999), "$999,999", "under a million: whole dollars");
eq(F.moneyShort(1e6), "$1.00M", "a million up: $M");
eq(F.moneyShort(-2500000), "($2.50M)", "negative $M");
eq(F.moneyShort(-1500), "($1,500)", "negative dollars");
eq(F.moneyShort(132000, { wholeM: true }), "$0.13M", "a $M page keeps $M from $5,000");
eq(F.moneyShort(132, { wholeM: true }), "$132", "and whole dollars below it, not $0.00M");
eq(F.moneyShort(null), "—", "blank short money");
eq(F.pct(12.345), "12.3%", "percent"); eq(F.pct(12.345, 2), "12.35%", "percent, two decimals"); eq(F.pct(null), "—", "blank percent");
eq(F.multiple(1.8549), "1.85x", "multiple"); eq(F.multiple(undefined), "—", "blank multiple");
eq(F.number(1234.5), "1,235", "number"); eq(F.number(1234.5, 1), "1,234.5", "number, one decimal");
eq(F.usDate("2026-09-30"), "9/30/2026", "date"); eq(F.usDate(""), "—", "an empty date"); eq(F.usDate(null), "—", "a missing date (was undefined/undefined/0, or an error)"); eq(F.usDate("2026-09-30T12:00:00Z"), "9/30/2026", "a time stamp");

// No component keeps its own copy of the short-money format.
const own = fs.readdirSync(R + "/components").filter((f) => f.endsWith(".jsx")).filter((f) => {
  const defs = fs.readFileSync(`${R}/components/${f}`, "utf8").split("\n").filter((l) => /^(const fmtM\b|function fmtM\b)/.test(l));
  return defs.some((l) => !/^const fmtM = \(v\) => (moneyShort\(v(, \{ wholeM: true \})?\)|money\(v\));$/.test(l));
});
check(own.length === 0, `no component defines its own short-money format (${own.length}${own.length ? ": " + own.join(", ") : ""})`);

console.log(`format1133: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
