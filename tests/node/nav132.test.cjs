// 1.3.2, Navigation (the user, 12/3): the function home pages, Home's items grouped by asset, and the one rule for
// what a page asks for under "All portfolios". The lists are the app's own; these functions only filter and group.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) { pass++; console.log("PASS", msg); } else { fail++; console.log("FAIL", msg); } };

const N = j(R + "/lib/navHome.js"), T = j(R + "/lib/tabs.js");

// ── A. A page's function, and a function's home page ──
check(N.functionOfTab("pipeline") === "Acquisitions" && N.functionOfTab("units") === "Asset Management" && N.functionOfTab("home") === "" && N.functionOfTab("setup") === "", "every page knows its function; Home and Setup have none");
const ids = T.TAB_GROUPS.map((g) => N.functionHomeId(g.label));
check(new Set(ids).size === T.TAB_GROUPS.length && ids.every((id) => N.isFunctionHome(id)) && T.TAB_GROUPS.every((g) => N.functionOfHome(N.functionHomeId(g.label)) === g.label), `each function has its own home page (${ids.join(", ")})`);
check(!T.TABS.some((t) => N.isFunctionHome(t.id)) && N.functionOfPage("fn:asset-management") === "Asset Management" && N.functionOfPage("leases") === "Asset Management", "a home page is not one of the function's pages, and both know the function they are in");

// ── B. Home's groups ──
const items = [
  { tab: "debt", dealId: "d1", asset: "Alpha", days: 3 }, { tab: "taxes", dealId: "d1", asset: "Alpha", days: 5 }, { tab: "leases", dealId: "d1", asset: "Alpha", days: 9 },
  { tab: "forsale", dealId: "d2", asset: "Beta", days: -2 },
  { tab: "fundsummary", fund: "Fund One", asset: "Fund One", days: 1 }, { tab: "funddebt", asset: "2 loans", fund: "Fund One", days: 4 },
  { tab: "pipeline", dealId: "p1", asset: "Gamma", days: null },
];
const g = N.groupByAsset(items);
check(g.length === 4 && g.reduce((s, x) => s + x.count, 0) === items.length, "every item is in exactly one group");
check(g[0].name === "Beta" && g[0].pastDue === 1 && g[1].name === "Alpha" && g[1].count === 3, "a group with a past-due item is first, then the group with more items");
check(JSON.stringify(g[1].functions) === JSON.stringify([["Asset Management", 2], ["Property Management", 1]]), "a group counts its items by function, in the menu's order");
const pf = g.find((x) => x.portfolio);
check(pf && pf.name === "Fund One" && pf.count === 2 && pf.dealId === null, "items with no asset go in one group for their portfolio");
check(N.actionsOfFunction(items, "Acquisitions").length === 1 && N.actionsOfFunction(items, "Dispositions")[0].asset === "Beta" && N.actionsOfFunction(items, "Finance").length === 0, "a function's home page lists that function's items only");
check(N.groupByAsset([]).length === 0, "no items, no groups");

// ── C. Tie-out on the sample fund: a function's home page and Home read one list ──
{
  const SP = j(R + "/lib/samplePortfolio.js"), H = j(R + "/lib/home.js");
  const TODAY = "2026-12-01", fund = j(R + "/lib/sampleFund.js").buildSampleFund({ todayISO: TODAY });
  const ac = H.actionsAndCalendar(fund.deals, { [SP.SAMPLE_FUND_NAME]: fund.terms ?? fund.fundTerms ?? {} }, {}, { todayISO: TODAY });
  const per = T.TAB_GROUPS.map((x) => [x.label, N.actionsOfFunction(ac.actions, x.label)]);
  const inAFunction = ac.actions.filter((a) => N.functionOfTab(a.tab));
  check(ac.actions.length > 0 && per.reduce((n, [, l]) => n + l.length, 0) === inAFunction.length && per.every(([, l]) => l.every((a) => ac.actions.includes(a))), `the function home pages hold Home's own items, each once (${per.filter(([, l]) => l.length).map(([f, l]) => `${f} ${l.length}`).join(", ")}; Home ${ac.actions.length})`);
  check(inAFunction.length === ac.actions.length, "every item on Home belongs to a function, so none is missing from the home pages");
  const groups = N.groupByAsset(ac.actions);
  check(groups.reduce((n, x) => n + x.count, 0) === ac.actions.length && groups.every((x) => x.functions.reduce((n, [, c]) => n + c, 0) === x.count), `Home's groups add up to Home's list (${groups.length} groups, ${ac.actions.length} items)`);
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
