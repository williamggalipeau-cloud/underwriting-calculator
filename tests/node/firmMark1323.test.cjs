// 1.3.2.3: the letters on a firm's mark (lib/firmMark.js), and the mark's colours (no blue; not the Baywise mark).
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { firmInitials } = j(R + "/lib/firmMark.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

check(firmInitials("Test Capital Partners LLC") === "TCP", "Test Capital Partners LLC is TCP: the legal form is left out");
check(firmInitials("Model Fund I") === "MFI" && firmInitials("Baywise") === "B" && firmInitials("Smith & Jones, Inc.") === "SJ" && firmInitials("The Bank of Example Holdings Group LP") === "BEH", "up to three letters, without joining words");
check(firmInitials("") === "" && firmInitials(null) === "" && firmInitials("LLC") === "", "no name, no letters (the mark is not drawn)");
const src = fs.readFileSync(path.join(R, "components/FirmMark.jsx"), "utf8");
const logo = fs.readFileSync(path.join(R, "lib/logo.js"), "utf8");
const colours = [...src.matchAll(/"(#[0-9a-fA-F]{6})"/g)].map((m) => m[1].toLowerCase());
const blue = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return b > r && b > g; };
check(colours.length === 2 && !colours.some(blue) && !colours.some((c) => logo.toLowerCase().includes(c)) && /<circle/.test(src) && !/LOGO_/.test(src), `the mark is round, in two colours that are not blue and not Baywise's (${colours.join(", ")})`);

console.log(`firmMark1323: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
