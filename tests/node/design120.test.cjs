// 1.2.0: the design release, part 1 (the frame). Mockup docs/mockups/design_12_*,
// marked up by the user on 11/30.
//   the areas follow the life of an asset; Research is gone and Market Data is
//     in Acquisitions; Asset Management is in three groups;
//   the screens that show one portfolio are listed in one place;
//   D6  dollar amounts are typed and shown with commas;
//   D15 a new asset starts empty and the model still runs on it;
//   D17 the manual opens in the app: its reader understands the manual's own text.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const T = j(R + "/lib/tabs.js");
const M = j(R + "/lib/moneyInput.js");
const MD = j(R + "/lib/miniMarkdown.js");
const { DEFAULT_INPUTS, NEW_ASSET_BLANK } = j(R + "/lib/defaultInputs.js");
const { underwrite } = j(R + "/lib/calculations.js");
const F = j(R + "/lib/format.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

// ── The menu ──
const areas = T.TAB_GROUPS.map((g) => g.label);
check(areas.join(" | ") === "Acquisitions | Asset Management | Property Management | Portfolio Management | Dispositions | Finance | Library", `areas in the order of an asset's life: ${areas.join(" | ")}`);
const acq = T.TAB_GROUPS[0].tabs.map((t) => t.label);
// 1.2.14 (user, 12/1): Market Data moved to the Library, since more than Acquisitions uses it.
check(!acq.includes("Market Data") && T.TAB_GROUPS.at(-1).label === "Library" && T.TAB_GROUPS.at(-1).tabs.map((t) => t.label).join(" | ") === "Documents | Reports | Market Data", "Market Data sits in the Library, after Documents and Reports");
const am = T.TAB_GROUPS.find((g) => g.label === "Asset Management").tabs;
const groups = [...new Set(am.map((t) => t.group))];
check(groups.join(" | ") === "Overview | Leasing | Financials" && am.every((t) => t.group), "Asset Management's tabs are in three groups, none left out");
check(am.filter((t) => t.group === "Overview").length === 2 && am.filter((t) => t.group === "Leasing").length === 4 && am.filter((t) => t.group === "Financials").length === 5, "2 + 4 + 5 tabs in the groups");
check(am.every((t, i) => !i || groups.indexOf(t.group) >= groups.indexOf(am[i - 1].group)), "each group's tabs are together");
check(T.TABS.length === 44 && new Set(T.TABS.map((t) => t.id)).size === 44, `44 tabs, each once (${T.TABS.length})`);
check([...T.ONE_PORTFOLIO_TABS].every((id) => T.TABS.some((t) => t.id === id)), "every one-portfolio screen is a real tab");
check(["home", "pipeline", "delinquency", "documents"].every((id) => !T.ONE_PORTFOLIO_TABS.has(id)), "Home, Pipeline, Rent Delinquency and Documents still work with All portfolios");
check([...T.DEAL_TABS].every((id) => !T.ONE_PORTFOLIO_TABS.has(id)), "a screen that shows one asset never asks for a portfolio");

// ── Dollar amounts (D6) ──
check(M.plainAmount("7,200,000") === "7200000" && M.plainAmount("$7,200,000") === "7200000", "commas and a $ sign are read");
check(M.plainAmount("7.2M") === "7200000" && M.plainAmount("$7.2m") === "7200000" && M.plainAmount("450k") === "450000" && M.plainAmount("1.5B") === "1500000000", "7.2M, 450k and 1.5B are read");
check(M.plainAmount("(1,250)") === "-1250" && M.plainAmount("-1250") === "-1250" && M.plainAmount("(1,250)", { allowNegative: false }) === "1250", "brackets and a minus sign are negative, where a negative is allowed");
check(M.plainAmount("") === "" && M.plainAmount("abc") === "" && M.plainAmount("1.2.3") === "1.23", "nothing typed is nothing; a second decimal point is dropped");
check(M.withCommas("7200000") === "7,200,000" && M.withCommas("1234.") === "1,234." && M.withCommas("1234.50") === "1,234.50" && M.withCommas("-1250") === "-1,250" && M.withCommas("007") === "7", "commas go in as you type, and what is being typed is kept");
check(M.shownAmount(7200000) === "7,200,000" && M.shownAmount("") === "" && M.shownAmount(null) === "" && M.shownAmount(0) === "0" && M.shownAmount(14.25) === "14.25", "a saved amount is shown with commas; an empty one stays empty");
for (const n of [0, 5, 999, 1000, 27858, 462176, 7200000, 86400000, 1234567.89]) check(Number(M.plainAmount(M.shownAmount(n))) === n, `what is shown reads back as the same number: ${n}`);
check(M.caretAfter("7,200,000", 2) === 3 && M.caretAfter("7,200,000", 7) === 9 && M.caretAfter("1,234", 0) === 0, "the cursor stays after the digit just typed");
check(F.money(-1250) === "($1,250)" && F.moneyShort(-1250000) === "($1.25M)", "negatives are written in brackets (the user's answer 8)");

// ── A new asset starts empty (D15) ──
const blank = { ...DEFAULT_INPUTS, ...NEW_ASSET_BLANK };
check(blank.purchasePrice === 0 && blank.squareFootage === 0 && blank.unitCount === 0 && blank.propertyName === "", "no made-up price, size, unit count or name");
check(Object.values(blank.closingCosts).every((v) => v === 0) && Object.keys(blank.closingCosts).length === Object.keys(DEFAULT_INPUTS.closingCosts).length, "no made-up closing costs");
check(DEFAULT_INPUTS.purchasePrice === 9000000 && DEFAULT_INPUTS.squareFootage === 60000, "the default deal itself (the manual's worked example) is unchanged");
let r = null;
try { r = underwrite(blank); } catch (e) { check(false, `the model runs on an empty asset: ${e.message}`); }
check(r && !Number.isFinite(r.returns.irr) && !Number.isFinite(r.returns.equityMultiple) && !Number.isFinite(r.returns.goingInCapRate) && r.debt.loanAmount === 0, "an empty asset has no IRR, multiple, cap rate or loan");
check(r && F.pct(r.returns.irr) === "—" && F.multiple(r.returns.equityMultiple) === "—", 'its results read "—"');

// ── The manual's reader (D17) ──
const blocks = MD.parseMarkdown("# Title\n\nA line\nthat wraps.\n\n## 1. First\n\n- one\n- two\n  continued\n  - nested\n1. numbered\n\n| A | B |\n|---|---|\n| 1 | x \\| y |\n\n```\ncode | here\n```\n\n> a quote\n\n---\n\n### Sub\ntext");
check(blocks.map((b) => b.type).join(",") === "heading,para,heading,list,table,code,quote,rule,heading,para", `block kinds: ${blocks.map((b) => b.type).join(",")}`);
check(blocks[1].text === "A line that wraps." && blocks[3].items.length === 4 && blocks[3].items[1].text === "two continued" && blocks[3].items[2].depth === 1 && blocks[3].items[3].ordered, "paragraphs join; list items, wrapped lines, nesting and numbers");
check(blocks[4].head.join() === "A,B" && blocks[4].rows[0][1] === "x | y" && blocks[5].text === "code | here", "a table's cells (with an escaped bar) and a code block");
const inl = MD.splitInline("See `lib/x.js`, **bold**, *it* and [§13 Roadmap](#13-roadmap)<br>or [plan](DEAL_DOCUMENTS_PLAN.md).");
check(inl.filter((x) => x.t !== "text").map((x) => x.t).join(",") === "code,bold,italic,link,br,link" && inl.find((x) => x.t === "link").href === "#13-roadmap", "code, bold, italic, links and line breaks inside a line");
check(MD.slug("13. Roadmap") === "13-roadmap" && MD.slug("7. Calculation logic and assumptions") === "7-calculation-logic-and-assumptions", "heading links");
const manual = fs.readFileSync(R + "/docs/USER_MANUAL.md", "utf8");
const parts = MD.sections(MD.parseMarkdown(manual));
check(parts.length === 14 && parts[0].id === "start" && /^1\. /.test(parts[1].title) && /^13\. /.test(parts[13].title), `the real manual: a start and its 13 sections (${parts.length})`);
check(parts.every((p) => p.blocks.length > 0) && parts.reduce((n, p) => n + p.blocks.filter((b) => b.type === "table").length, 0) > 50, "every section has content; the tables are read as tables");
const anchors = new Set(MD.parseMarkdown(manual).filter((b) => b.type === "heading").map((b) => b.id));
const links = [...manual.matchAll(/\]\(#([^)\s]+)\)/g)].map((m) => m[1]);
const dead = [...new Set(links.filter((l) => !anchors.has(l)))];
check(links.length > 0 && dead.length === 0, `every link inside the manual leads to one of its headings (${dead.slice(0, 5).join(", ")})`);
check(MD.plainText(parts[1].blocks).length > 500, "a section's words, for the search box");
check(JSON.parse(fs.readFileSync(R + "/package.json", "utf8")).scripts.prebuild === "node scripts/copy-manual.cjs", "the manual is copied into the site before each build");

console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
