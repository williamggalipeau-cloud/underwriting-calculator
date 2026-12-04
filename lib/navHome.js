// 1.3.2, Navigation (the user, 12/3): what the function home pages and Home's grouped lists read. Pure functions:
// no figure is made here; each list is the app's own (lib/home.js), filtered or grouped.
import { TAB_GROUPS } from "@/lib/tabs";

// The function a page belongs to ("Acquisitions" for "pipeline"); "" for a page outside the functions (Home, Setup).
export const functionOfTab = (tabId) => TAB_GROUPS.find((g) => g.tabs.some((t) => t.id === tabId))?.label ?? "";

// A function's home page has its own page id: "fn:" and the function's name in lower case with dashes.
export const functionHomeId = (label) => `fn:${String(label).toLowerCase().replace(/[^a-z]+/g, "-")}`;
export const isFunctionHome = (tabId) => String(tabId ?? "").startsWith("fn:");
export const functionOfHome = (tabId) => TAB_GROUPS.find((g) => functionHomeId(g.label) === tabId)?.label ?? "";
// The function a page is in, its home page included.
export const functionOfPage = (tabId) => (isFunctionHome(tabId) ? functionOfHome(tabId) : functionOfTab(tabId));

// The actions (or events) of one function: those whose page is one of the function's pages.
export const actionsOfFunction = (items = [], label) => items.filter((a) => functionOfTab(a.tab) === label);

// Home (the user, 12/3: "group the items by asset ... This should simply the executive dashboard"): one group per
// asset, with its number of items and how many belong to each function. An item with no asset goes in a group for
// its portfolio (the user: "Most Portfolio Management related tasks will be by portfolio"). Groups with a past-due
// item come first, then the group with more items, then by name.
export function groupByAsset(items = []) {
  const groups = new Map();
  for (const a of items) {
    // 1.3.3.5.2 (A14): an item of a pipeline deal (no asset yet, kind "acquisition") is the deal's, not a portfolio's.
    const pipelineDeal = !a.dealId && a.kind === "acquisition";
    const portfolio = !a.dealId && !pipelineDeal;
    const name = (portfolio ? a.fund || a.asset : a.asset) || "No asset";
    const key = pipelineDeal ? `d:${name}` : portfolio ? `p:${name}` : `a:${a.dealId}`;
    if (!groups.has(key)) groups.set(key, { key, name, portfolio, pipelineDeal, dealId: a.dealId ?? null, items: [], pastDue: 0 });
    const g = groups.get(key);
    g.items.push(a);
    if (a.days != null && a.days < 0) g.pastDue += 1;
  }
  const order = TAB_GROUPS.map((g) => g.label);
  return [...groups.values()].map((g) => {
    const n = new Map();
    for (const a of g.items) { const f = functionOfTab(a.tab) || "Other"; n.set(f, (n.get(f) ?? 0) + 1); }
    const functions = [...n.entries()].sort((x, y) => (order.indexOf(x[0]) + 99 * (order.indexOf(x[0]) < 0)) - (order.indexOf(y[0]) + 99 * (order.indexOf(y[0]) < 0)));
    return { ...g, count: g.items.length, functions };
  }).sort((x, y) => (y.pastDue > 0) - (x.pastDue > 0) || y.count - x.count || x.name.localeCompare(y.name));
}
