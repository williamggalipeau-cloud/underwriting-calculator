// A fictional workspace for the browser tests, built from the app's own sample
// portfolio and default fund terms. Never a copy of a real workspace.
const path = require("path");
const os = require("os");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const sp = j(R + "/lib/samplePortfolio.js");
const { TEST_INPUTS, generateTestScenario } = j(R + "/lib/testScenario.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");

const FUND = sp.SAMPLE_FUND_NAME; // "Model Fund I"
const SAVED_IDS = ["test-fx-eastside", "test-fx-northgate", "test-fx-riverside"];

// workspace data in the shape the app saves:
// - "test-active": the Small Bay Industrial test deal with a 20-unit rent roll;
// - "deal-1": a second open deal without a rent roll;
// - sample-deal-1…9: the nine sample assets (rent rolls cleared, as a fresh
//   workspace has them before the app's sample migrations run);
// - one fund with default terms and no capital activity.
function workspaceData() {
  const testRoll = generateTestScenario().savedDeals[0].inputs.units.map((u, i) => ({ ...u, id: `fx-unit-${i + 1}` }));
  // Sample deals start without the drawn photos and plan (phase L tests add them).
  const sample = sp.buildSampleDeals(TEST_INPUTS).map((d) => ({ id: d.id, inputs: { ...d.inputs, units: [], fundName: FUND, assetMedia: undefined, salesComps: undefined, leasing: undefined } }));
  return {
    v: 1,
    savedAt: "2026-11-22T00:00:00.000Z",
    deals: [
      { id: "test-active", inputs: { ...TEST_INPUTS, fundName: FUND, units: testRoll } },
      { id: "deal-1", inputs: { ...TEST_INPUTS, propertyName: "Light Industrial (30k SF)", squareFootage: 30000, acquisitionDate: "2026-02-13", fundName: FUND, units: [] } },
      ...sample,
    ],
    // Three saved fund snapshots (Eastside, Northgate, Riverside), fixed ids.
    savedDeals: generateTestScenario().savedDeals.map((d, i) => ({ ...d, id: SAVED_IDS[i] })),
    funds: { [FUND]: { ...DEFAULT_FUND_TERMS, name: FUND, finalClose: "2025-12-31", targetEquity: sp.SAMPLE_FUND_COMMITMENTS, capitalActivity: [] } },
    baseCurve: undefined,
    anchorToLive: true,
    activeDealId: "sample-deal-1",
    comps: { comps: [], marketGrowthPct: 3, spreadBp: 25, filters: { sinceISO: "", minSF: "", maxSF: "", type: "" } },
    valuations: {},
    auditLog: [],
  };
}

// Where tests write screenshots and downloads.
const outDir = () => {
  const d = process.env.TEST_OUT || path.join(os.tmpdir(), "baywise-e2e");
  require("fs").mkdirSync(d, { recursive: true });
  return d;
};
const BASE_URL = process.env.BASE_URL || "http://localhost:8765/underwriting-calculator/";

module.exports = { workspaceData, outDir, BASE_URL, R, SAVED_IDS };

// Functions bar (11/24): one button per function area; a tab shows once its
// area is open. openTab(p, "Debt") opens the area holding the tab (each area
// button's title lists its tabs), then clicks the tab.
// 1.3.2: the functions are one menu at the side. On a phone and a narrow window it is behind the ☰ button, so the
// helpers open it first. A function's name opens its home page; the arrow beside it (function-fold) only unfolds its
// pages, which is what a test on its way to a page wants.
async function showMenu(p) {
  const menu = p.getByTestId("side-menu");
  if (await menu.isVisible().catch(() => false)) return;
  const phone = p.getByTestId("phone-menu"), show = p.getByTestId("menu-show");
  if (await phone.isVisible().catch(() => false)) await phone.click();
  else if (await show.isVisible().catch(() => false)) await show.click();
  await p.waitForTimeout(150);
}
module.exports.showMenu = showMenu;
async function openArea(p, tabName) {
  const want = typeof tabName === "string" ? (t) => t === tabName : (t) => tabName.test(t);
  await showMenu(p);
  for (const b of await p.getByTestId("function-area").all()) {
    const title = (await b.getAttribute("title")) ?? "";
    const [, list = ""] = title.replace(/ \(you are here\)$/, "").split(": "); // the area you are in says so after its last tab
    if (list.split(", ").some(want)) {
      if ((await b.getAttribute("aria-expanded")) !== "true") { await b.locator("xpath=following-sibling::button[@data-testid='function-fold']").click(); await p.waitForTimeout(150); }
      return title.split(": ")[0];
    }
  }
  return null;
}
async function openTab(p, tabName, opts = {}) {
  const area = await openArea(p, tabName);
  const g = area ? p.getByRole("group", { name: area }) : p;
  const re = typeof tabName === "string" ? new RegExp(`^${tabName.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(\\s*\\d+)?$`) : tabName;
  await g.getByRole("button", { name: re }).first().click();
  // 1.2.0: a one-portfolio screen under "All portfolios" asks which portfolio
  // (in a firm with more than one). The suites written before that expect the
  // screen itself, so the fixture's fund is chosen for them. A suite that
  // tests the question passes { choose: false }.
  if (opts.choose === false) return;
  const ask = p.getByTestId("choose-portfolio");
  await p.waitForTimeout(250);
  if (await ask.count()) {
    const mine = ask.getByTestId("choose-portfolio-option").filter({ hasText: opts.portfolio ?? FUND });
    await ((await mine.count()) ? mine.first() : ask.getByTestId("choose-portfolio-option").first()).click();
    await p.waitForTimeout(400);
  }  // 1.3.2: a one-asset page opened from the menu asks which asset. The suites written before that expect the asset
  // that was open, so it is chosen for them ({ asset: "name" } picks another; { choose: false } leaves the question).
  const which = p.getByTestId("choose-asset");
  if (await which.count()) {
    const opt = which.getByTestId("choose-asset-option");
    const mine = opts.asset ? opt.filter({ hasText: opts.asset }) : which.locator('[data-testid="choose-asset-option"][data-current="true"]');
    await ((await mine.count()) ? mine.first() : opt.first()).click();
    await p.waitForTimeout(300);
  }
}
module.exports.openArea = openArea;
// 1.3.3.4: Return Stress Testing opens on the whole portfolio. The suites written before it test one asset's stress,
// so opening the tab puts the page on the asset chosen at the top of the app (where it opened until 1.3.3.4), as a
// person would with the page's picker. A suite that tests the whole portfolio passes { portfolio: true }.
const stressAsset = async (p) => {
  const pick = p.getByTestId("stress-picker");
  if (!(await pick.count())) return;
  const id = await pick.getAttribute("data-chosen-asset");
  if (id && (await pick.locator(`option[value="${id}"]`).count())) { await pick.selectOption(id); await p.waitForTimeout(400); }
};
module.exports.stressAsset = stressAsset;
module.exports.openTab = async (p, label, opts = {}) => {
  await openTab(p, label, opts);
  if (label === "Return Stress Testing" && !opts.portfolio) await stressAsset(p);
};
// 1.2.35: open every fold (components/Fold.jsx) that is closed inside one container, by pressing it as a person would.
async function openFolds(p, containerTestId) {
  const closed = p.locator(`[data-testid="${containerTestId}"] details:not([open]) > summary`);
  for (let n = await closed.count(); n > 0; n = await closed.count()) { await closed.first().click(); await p.waitForTimeout(100); }
}
module.exports.openFolds = openFolds;
// 1.2.37: open one fold by its test id, if it is closed.
module.exports.openFold = async (p, testId) => {
  const f = p.locator(`details[data-testid="${testId}"]:not([open]) > summary`);
  if (await f.count()) { await f.first().click(); await p.waitForTimeout(150); }
};
// The function areas in order (the old tab-group headers).
module.exports.areas = async (p) => (await p.getByTestId("function-area").evaluateAll((els) => els.map((e) => (e.getAttribute("title") ?? "").split(": ")[0])));

// The fixtures hold deals in an older format that the app upgrades on load,
// which counts as an unsaved change. Save it so the leave prompt (user, 11/24)
// doesn't stop the test's first tab change. Real workspaces are already saved
// in the current format.
module.exports.saveLoadUpgrade = async (p) => {
  const btn = p.getByTestId("save-button");
  if (await btn.isVisible().catch(() => false)) {
    // The app can save by itself between the look and the click, and the button then goes (GitHub, 12/3, on main:
    // setup131 waited 30 seconds for it). A button that has gone means the work is saved.
    await btn.click({ timeout: 3000 }).catch(() => {});
    await p.waitForTimeout(800);
  }
};

// Document Library (user, 11/24): open the first row matching text (if its
// card isn't open yet) and return the card; filter the library by asset or
// portfolio ("" for all).
module.exports.docCard = async (main, text) => {
  const card = main.getByTestId("doc-card").filter({ hasText: text }).first();
  if (await card.count()) return card;
  await main.getByTestId("doc-row").filter({ hasText: text }).first().getByTestId("doc-open").click();
  await card.waitFor();
  return card;
};
// 1.2.37: the Document Library's filters are in a fold; open it before using one.
const openDocFilters = async (main) => {
  const f = main.locator('[data-testid="docs-fold-filters"]:not([open]) > summary');
  if (await f.count()) { await f.first().click(); await main.page().waitForTimeout(150); }
};
// 1.2.39: one asset picker. All assets is the first choice of the asset list at the top; a page has no switch of its own.
const allAssets = async (p) => { await p.locator("#asset-picker").selectOption("all"); await p.waitForTimeout(400); };
// Back from All assets to the asset the page was on.
const oneAsset = async (p) => { const sel = p.locator("#asset-picker"); const id = await sel.getAttribute("data-active-id"); if ((await sel.inputValue()) === "all" && id) await sel.selectOption(id); await p.waitForTimeout(400); };
module.exports.allAssets = allAssets;
module.exports.oneAsset = oneAsset;
module.exports.openDocFilters = openDocFilters;
module.exports.docAsset = async (main, name) => {
  await openDocFilters(main);
  await main.getByLabel("Filter asset").selectOption(name ? { label: name } : "");
  await main.page().waitForTimeout(300);
};
module.exports.docPortfolio = async (main, name) => {
  await openDocFilters(main);
  await main.getByLabel("Filter portfolio").selectOption(name || "");
  await main.page().waitForTimeout(300);
};
// Setup & Maintenance (1.1.1): the last Functions area; open it to reach the
// setup actions (New asset, Edit asset / fund, uploads, …).
// Portfolio setup (1.1.29): open a step of the setup window.
module.exports.setupStep = async (p, id) => { await p.getByTestId(`step-${id}`).click(); await p.waitForTimeout(200); };
module.exports.openSetup = async (p) => {
  const b = p.getByTestId("setup-area");
  if ((await b.getAttribute("aria-expanded")) !== "true") { await b.click(); await p.waitForTimeout(150); }
  // 1.3.1: Setup is in tabs; its buttons are on the first one, so a suite that was on another tab comes back to it.
  const first = p.getByTestId("setup-tab-setup");
  if ((await first.count()) && !(await p.getByTestId("setup-buttons").count())) { await first.first().click(); await p.waitForTimeout(150); }
  return p.getByTestId("setup-buttons");
};
// 1.3.1: Setup is in tabs (Setup, People, Roles, Workflows, Chat, Firm). Opens one; nothing happens if it is not there.
module.exports.setupTab = async (p, id) => {
  const t = p.getByTestId(`setup-tab-${id}`);
  if (!(await t.count())) { // Setup is closed: open it first
    const area = p.getByTestId("setup-area");
    if ((await area.count()) && (await area.getAttribute("aria-expanded")) !== "true") { await area.click(); await p.waitForTimeout(200); }
  }
  if (await t.count()) { await t.first().click(); await p.waitForTimeout(200); }
};

// 1.2.0: Actions Needed is two lists (Past due, Due now), ten rows each. The
// text of both, every row shown, for the suites that look for an item wherever
// it is. Leaves the Due now tab open (or Past due when nothing is due now).
module.exports.attentionText = async (p) => {
  const att = p.getByTestId("attention");
  let out = (await att.locator("h3").first().innerText().catch(() => "")) + " ";
  for (const k of ["past", "due"]) {
    const t = att.getByTestId(`attention-tab-${k}`);
    if (!(await t.count()) || (await t.isDisabled())) continue;
    await t.click();
    await p.waitForTimeout(120);
    const more = att.getByRole("button", { name: /^Show all \d+/ });
    if (await more.count()) { await more.first().click(); await p.waitForTimeout(120); }
    out += (await att.getByTestId("actions-table").innerText().catch(() => "")) + " ";
  }
  if (!(await att.getByTestId("attention-tabs").count())) out += await att.innerText();
  return out;
};

// Open one of Actions Needed's two lists ("past" or "due") with every row shown.
module.exports.openActions = async (p, k = "due") => {
  const att = p.getByTestId("attention");
  const t = att.getByTestId(`attention-tab-${k}`);
  if ((await t.count()) && !(await t.isDisabled())) { await t.click(); await p.waitForTimeout(120); }
  const more = att.getByRole("button", { name: /^Show all \d+/ });
  if (await more.count()) { await more.first().click(); await p.waitForTimeout(120); }
  return att;
};

// 1.2.1: Portfolio Return and the Asset Business Plan are in sub-tabs. Open
// one by its name ("Returns", "Capital", "Cash flows", "Leasing", …).
module.exports.openSub = async (p, name) => {
  await p.getByRole("tab", { name, exact: true }).first().click();
  await p.waitForTimeout(250);
};

// 1.3.3, the phone rule: a phone views and does not edit. A test that needs something entered before it looks at a
// page at phone width enters it as a person would, on a computer, and comes back to the phone: the window is made
// wide for `fn` and put back after. (The app follows the window's width live.)
module.exports.onComputer = async (p, fn) => {
  const was = p.viewportSize();
  await p.setViewportSize({ width: 1280, height: was?.height ?? 900 });
  await p.waitForTimeout(250);
  try { return await fn(); } finally { await p.setViewportSize(was); await p.waitForTimeout(250); }
};
