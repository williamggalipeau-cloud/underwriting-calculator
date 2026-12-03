// Phase Z Playwright: the Home page (the app opens on it): attention list
// opening the right tab, fund cards, workflow lanes, quick actions, recent
// activity, and the Working on picker. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const S = FX.outDir();
const data = FX.workspaceData();
const JV = "Example JV II";
const plus = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
data.funds[JV] = { ...data.funds["Model Fund I"], name: JV, type: "Joint Venture", capitalActivity: [] };
data.deals = data.deals.map((d) => {
  if (d.id === "sample-deal-1") return { ...d, inputs: { ...d.inputs, units: [{ id: "u1", name: "Suite A", tenantName: "Example Tenant Co", leaseStatus: "occupied", squareFeet: 10000, baseRentPerSF: 10, leaseStart: "2021-01-01", leaseEnd: plus(30) }],
    // 1.2.23: Upcoming Events holds executive-level dates only; three construction jobs give it dates in three months.
    construction: { jobs: [{ id: "j1", name: "Roof replacement", code: "R-1", status: "Open", scheduledCompletion: plus(20) }, { id: "j2", name: "Dock doors", code: "D-1", status: "Open", scheduledCompletion: plus(50) }, { id: "j3", name: "Paving", code: "P-1", status: "Open", scheduledCompletion: plus(80) }, { id: "j4", name: "Sprinklers", code: "S-1", status: "Open", scheduledCompletion: plus(200) }] } } };
  if (d.id === "sample-deal-3") return { ...d, inputs: { ...d.inputs, fundName: JV } };
  return d;
});
data.auditLog = [{ id: "a1", at: new Date(Date.now() - 3600000).toISOString(), user: "colleague@example.com", area: "Fund terms", item: "Model Fund I", field: "Preferred return (%)", path: ["funds", "Model Fund I", "prefPct"], from: 8, to: 9 }];
data.activeDealId = "sample-deal-2";
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com", user_metadata: {} } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0;
let saves = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1200 } });
  const errs = [];
  await ctx.addInitScript((v) => localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v), JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saves++; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url(); const acc = req.headers()["accept"] || "";
    const m = DB.handle(req); // the firm's records (tests/e2e/mockFirm.cjs)
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  const home = p.getByTestId("home");

  check((await home.count()) === 1, "the app opens on Home");
  // 1.3.2: Home is the first line of the side menu (it was in the header), still not one of the functions.
  check((await p.getByTestId("home-button").count()) === 1 && (await p.getByTestId("side-menu").getByTestId("home-button").count()) === 1 && (await p.getByTestId("home-button").getAttribute("aria-current")) === "page" && (await p.locator("nav").getByRole("button", { name: "Home", exact: true }).count()) === 0 && /^Home/.test(await p.getByTestId("home").locator("h2").innerText()), "Home is the first line of the side menu (not in Functions), marked as the page that is open; the landing page is Home (1.1.11: one name)");

  // ── Actions Needed (urgent) and Calendar (upcoming), user 11/24 ──
  const att = p.getByTestId("attention");
  const at = await FX.attentionText(p); // 1.2.0: both lists, every row; the Due now list is left open
  const leaseRow = att.getByTestId("action-row").filter({ hasText: "Example Tenant Co expires" });
  check((await leaseRow.count()) === 1 && (await leaseRow.getByTestId("cell-asset").innerText()) === "Airport Flex Park" && /30 d/.test(await leaseRow.innerText()), "Actions Needed: the lease expiring in 30 days, its asset in the first column");
  // Columns (user, 11/24): Asset name, Due date, Action type, Owner, Status
  const heads = (await att.locator("thead th").allInnerTexts()).map((t) => t.trim().toUpperCase()).filter(Boolean);
  check(heads.join("|") === "ASSET NAME|DUE DATE|ACTION TYPE|OWNER|STATUS|DETAILS", `Actions Needed headers: ${heads.join(", ")}`);
  const calHeads = (await p.getByTestId("calendar").locator("thead th").allInnerTexts()).map((t) => t.trim().toUpperCase()).filter(Boolean);
  check(calHeads.join("|") === "ASSET NAME|DUE DATE|ACTION TYPE|OWNER|STATUS|DETAILS", "Upcoming Events: the same headers");
  {
    // 1.3.2 (the user, 12/3): Upcoming Events opens on the next month; "Next 3 months" is the second choice.
    const tabsText = (await p.getByTestId("calendar-tabs").innerText()).replace(/\s+/g, " ").trim();
    const nOf = (label) => Number(new RegExp(`${label} \\((\\d+)\\)`).exec(tabsText)?.[1] ?? NaN);
    const monthDays = await p.getByTestId("calendar-item").evaluateAll((els) => els.map((e) => Number(e.dataset.days)));
    check(/^Next month \(\d+\) Next 3 months \(\d+\) A year out \(\d+\) Past 12 months \(\d+\)$/.test(tabsText) && (await p.getByTestId("calendar-tab-month").getAttribute("aria-selected")) === "true" && monthDays.length === nOf("Next month") && monthDays.length > 0 && monthDays.every((d) => d >= 0 && d <= 31) && nOf("Next month") < nOf("Next 3 months") && nOf("Next 3 months") < nOf("A year out"), `Upcoming Events opens on the next month: ${monthDays.length} events within 31 days, fewer than the three months' and the year's (${tabsText})`);
  }
  check((await leaseRow.getByTestId("status").inputValue()) === "Due now" && (await leaseRow.getByTestId("cell-owner").innerText()).trim().length > 0, `the lease row: Due now, owner ${await leaseRow.getByTestId("cell-owner").innerText()}`);
  // 1.2.0: one list per status. Due now holds only Due now; Past due only Past Due.
  const statsOf = async () => new Set(await att.getByTestId("status").evaluateAll((els) => els.map((e) => e.value ?? e.textContent)));
  const dueStats = await statsOf();
  await FX.openActions(p, "past");
  const pastStats = await statsOf();
  check([...dueStats].join() === "Due now" && [...pastStats].join() === "Past Due", `Actions Needed statuses: Due now list ${[...dueStats].join(", ")}; Past due list ${[...pastStats].join(", ")}`);
  await FX.openActions(p, "due");
  check(/without a \d{4}-\d{2}-\d{2} valuation/.test(at) && !/Rate cap expires/.test(at), "Actions Needed: missing marks (overdue); rate caps months away are not urgent");
  const color = async (re, list) => { await FX.openActions(p, list); return att.getByTestId("action-row").filter({ hasText: re }).locator("[data-overdue]").evaluate((e) => [e.dataset.overdue, e.className]); };
  const [soon, soonCls] = await color(/Example Tenant Co expires/, "due");
  const [od, odCls] = await color(/without a \d{4}-\d{2}-\d{2} valuation/, "past"); // the Past due list stays open for the checks below
  check(od === "yes" && !/red/.test(odCls) && soon === "no" && /text-gray-900/.test(soonCls) && !/red/.test(soonCls), "1.1.11: red only on the status chip (overdue marked by its Past Due chip), not the text");
  // Done: the overdue item leaves Actions Needed and shows done on the Calendar
  const nAct = await att.getByTestId("action-row").count();
  const total = async () => Number((await att.locator("h3").first().innerText()).match(/Actions Needed\s*(\d+)/)?.[1] ?? NaN); // the count beside the heading (the table may show only the first rows)
  const nTotal = await total();
  check((await att.getByRole("button", { name: /^Done/ }).count()) === 0, "no Done button: Status marks it");
  await att.getByRole("combobox", { name: /^Status: .*without a \d{4}-\d{2}-\d{2} valuation/ }).selectOption("Completed");
  await p.waitForTimeout(500);
  check((await total()) === nTotal - 1 && nAct >= 1 && !/without a \d{4}-\d{2}-\d{2} valuation/.test(await FX.attentionText(p)), "Status set to Completed: it leaves Actions Needed");
  await p.getByTestId("calendar-tab-past").click(); // 1.2.41: the choices are under the header
  await p.waitForTimeout(300);
  const doneRow = p.getByTestId("calendar-item").filter({ hasText: /without a \d{4}-\d{2}-\d{2} valuation/ });
  check((await doneRow.getAttribute("data-state")) === "done" && (await doneRow.getByTestId("status").inputValue()) === "Completed" && /✓ done \d+\/\d+\/\d{4} by t@example\.com/.test(await doneRow.innerText()), "and shows done (who and when) in Upcoming Events' past 12 months");
  await doneRow.getByRole("combobox", { name: /^Status: / }).selectOption("Past Due");
  await p.waitForTimeout(400);
  check(/without a \d{4}-\d{2}-\d{2} valuation/.test(await FX.attentionText(p)), "setting Status back to Past Due puts it back");
  await p.getByTestId("calendar-tab-next").click();
  await p.waitForTimeout(300);
  const cal = p.getByTestId("calendar");
  // 1.1.34: the first month is open; each later month is a heading, a count and a button.
  const monthsOpen = await p.getByTestId("calendar-month").evaluateAll((els) => els.map((e) => ({ open: e.dataset.open === "true", rows: e.querySelectorAll('[data-testid="calendar-item"]').length, head: e.querySelector("td").textContent })));
  check(monthsOpen.length >= 2 && monthsOpen[0].open && monthsOpen[0].rows > 0 && monthsOpen.slice(1).every((m) => !m.open && m.rows === 0 && /· \d+ events?$/.test(m.head)), `Upcoming Events: the first month open, the next ${monthsOpen.length - 1} closed with their counts (${monthsOpen.map((m) => m.head).join(" | ")})`);
  const toggles = cal.getByTestId("calendar-month-toggle");
  check((await toggles.count()) === monthsOpen.length - 1 && /^Show \w+ \d{4} \(\d+\)$/.test(await toggles.first().innerText()), "a button under each closed month");
  const listedBefore = await p.getByTestId("calendar-item").count();
  await toggles.first().click();
  await p.waitForTimeout(200);
  const second = await p.getByTestId("calendar-month").nth(1).evaluate((e) => ({ open: e.dataset.open, rows: e.querySelectorAll('[data-testid="calendar-item"]').length, head: e.querySelector("td").textContent }));
  check(second.open === "true" && second.rows === Number(second.head.match(/· (\d+) event/)[1]) && (await p.getByTestId("calendar-item").count()) === listedBefore + second.rows && /^Hide /.test(await toggles.first().innerText()), `the button opens that month only (${second.rows} events)`);
  for (let i = 1; i < (await toggles.count()); i++) await toggles.nth(i).click();
  await p.waitForTimeout(200);
  const ct = await cal.innerText();
  check(/^Upcoming Events/.test(ct) && /Job completion: Roof replacement/.test(ct) && (await p.getByTestId("calendar-month").count()) >= 2, "Calendar: upcoming dates by month, incl. construction completion");
  check(/Job completion: Dock doors/.test(ct) && /Job completion: Paving/.test(ct), "Calendar: each construction completion in its month");
  const calDays = await p.getByTestId("calendar-item").evaluateAll((els) => els.map((e) => Number(e.dataset.days)));
  const calStats = new Set(await cal.getByTestId("status").evaluateAll((els) => els.map((e) => e.value || e.textContent)));
  check([...calStats].every((x) => ["Due now", "Past Due", "Upcoming", "Completed"].includes(x)) && calStats.has("Upcoming"), `Upcoming Events statuses: ${[...calStats].join(", ")}`);
  check(calDays.length > 0 && calDays.every((d) => d >= 0 && d <= 92), `Upcoming Events (Next 3 months, the second choice since 1.3.2): the next three months (${Math.min(...calDays)}–${Math.max(...calDays)} d)`);
  await p.getByTestId("calendar-tab-year").click();
  await p.waitForTimeout(300);
  const allDays = await p.getByTestId("calendar-item").evaluateAll((els) => els.map((e) => Number(e.dataset.days)));
  check(allDays.length > calDays.length && Math.max(...allDays) > 92 && allDays.every((d) => d >= 0 && d <= 366), `Show all: a year out (${allDays.length} items, to ${Math.max(...allDays)} d)`);
  // 1.2.23 (user, 12/1): executive-level dates only. The year's list has no rate cap, covenant test, appraisal, lender report or small lease.
  const yearText = await cal.innerText();
  check(!/Rate cap expires|covenant test|Appraisal due|Quarterly statements|Example Tenant Co expires/i.test(yearText), "Upcoming Events (a year out): no rate cap, covenant test, appraisal, lender reporting or small lease expiration");
  check(/Example Tenant Co expires/.test(await FX.attentionText(p)), "the small lease expiring in 30 days is still in Actions Needed");
  await p.getByTestId("calendar-tab-next").click();
  await p.waitForTimeout(200);

  // ── Removed (user 11/24): Funds, Workflows, Recent activity ──
  check((await p.getByTestId("fund-card").count()) === 0 && (await p.getByTestId("lanes").count()) === 0 && (await p.getByTestId("recent-activity").count()) === 0, "no Funds, Workflows or Recent activity sections");
  check((await p.getByTestId("side-menu").getByRole("navigation", { name: "Functions" }).count()) === 1 && (await p.getByRole("navigation", { name: "Functions" }).count()) === 1 && (await p.locator("header").getByRole("navigation").count()) === 0 && (await p.getByTestId("side-menu").isVisible()), "the areas are in the side menu, open on a computer (1.3.2; they were in the top bar, 1.2.0)");

  // ── Order: Functions (Setup & Maintenance is its last area, 1.1.1); then Actions Needed, Upcoming Events, Asset Watch List ──
  // 1.3.2: the functions end with the Library in the side menu; Setup is the gear in the top bar on a computer, set apart from them.
  const an = await p.getByTestId("function-areas").getByTestId("function-area").evaluateAll((els) => els.map((e) => e.textContent.replace(/[▾▴\d]/g, "").trim()));
  const gear = p.getByTestId("top-bar").getByTestId("setup-area");
  check(an.at(-1) === "Library" && !an.some((t) => /Setup/.test(t)) && (await gear.count()) === 1 && (await p.getByTestId("setup-area").count()) === 1 && /Setup/.test(await gear.innerText()) && /^Setup & Maintenance/.test((await gear.getAttribute("aria-label")) ?? "") && (await gear.getAttribute("aria-expanded")) === "false" && (await p.getByTestId("setup-maintenance").count()) === 0, `Setup & Maintenance is the gear in the bar, not one of the functions (which end with the Library), closed by default (${an.join(" | ")})`);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  const ys = [];
  for (const id of ["top-bar", "attention", "assets-watch", "calendar"]) ys.push((await p.getByTestId(id).boundingBox())?.y ?? -1);
  check(ys.every((y, i) => y >= 0 && (i === 0 || y > ys[i - 1])), `order (1.2.20): the bar, Actions Needed, Asset Watch List, Upcoming Events (${ys.map(Math.round).join(", ")})`);
  check((await p.getByTestId("home").getByTestId("setup-maintenance").count()) === 0 && /^Actions Needed/.test(await p.getByTestId("attention").locator("h3").innerText()), "Actions Needed; Setup & Maintenance is not inside the dashboard");
  // 1.2.4: the gear opens Setup as its own page (it used to open a row above the dashboard).
  await FX.openSetup(p);
  check((await p.getByTestId("home").count()) === 0 && (await p.locator("main").getByTestId("setup-maintenance").getByRole("button", { name: "New asset" }).count()) === 1, "the gear opens the Setup page, which holds the quick actions");
  await p.getByRole("button", { name: "Home", exact: true }).click();
  await p.waitForTimeout(800);
  const aw = await p.getByTestId("assets-watch").innerText();
  check(/^Asset Watch List/.test(aw) && /business plan/.test(aw) && !/risk report/i.test(aw) && ((await p.getByTestId("watch-asset").count()) > 0 || /No assets under plan/.test(aw)), `Asset Watch List: plan performance only: ${aw.replace(/\s+/g, " ").slice(0, 140)}`);

  // ── The lease opens its asset on Leases ──
  await FX.openActions(p, "due");
  await att.getByTestId("action-row").filter({ hasText: "Example Tenant Co" }).getByRole("button", { name: /^Open / }).click();
  await p.waitForTimeout(1000);
  const main = await p.locator("main").innerText();
  check((await p.getByTestId("home").count()) === 0 && /Airport Flex Park/.test(main), "an attention item opens its tab on that asset");
  // 1.3.2: the page is one that asks for a portfolio first, and All portfolios was chosen. The item names its asset, so
  // nothing is asked: the Portfolio Picker moves to the asset's own portfolio.
  check((await p.getByTestId("choose-portfolio").count()) === 0 && (await p.getByTestId("choose-asset").count()) === 0 && (await p.getByTestId("working-on").inputValue()) === "Model Fund I" && (await p.locator("#asset-picker").getAttribute("data-active-id")) === "sample-deal-1", `it opens without asking for a portfolio or an asset: the picker is on the asset's own portfolio (${await p.getByTestId("working-on").inputValue()})`);

  // ── Home returns to the dashboard; quick action ──
  await p.getByRole("button", { name: "Home", exact: true }).click();
  await p.waitForTimeout(800);
  await FX.openSetup(p);
  await p.getByTestId("quick-actions").getByRole("button", { name: "New Portfolio Setup" }).click();
  await p.waitForTimeout(600);
  check((await p.getByRole("dialog", { name: "New portfolio setup" }).count()) === 1, "quick action: New Portfolio Setup opens the setup window");
  await p.getByRole("dialog", { name: "New portfolio setup" }).getByRole("button", { name: /Cancel|Close/ }).first().click();
  await p.waitForTimeout(400);
  await FX.openSetup(p);
  const qa = await p.getByTestId("quick-actions").innerText();
  check(["New asset", "New Portfolio Setup", "Upload rent roll", "Upload Yardi actuals", "Import valuations", "Record capital activity", "New report"].every((x) => qa.includes(x)), "all seven quick actions");
  await p.getByRole("button", { name: "Home", exact: true }).click(); // 1.2.4: Setup is its own page, so back to Home for what follows
  await p.waitForTimeout(800);

  // ── Working on: the JV only ──
  await p.getByTestId("working-on").selectOption(JV);
  await p.waitForTimeout(1000);
  check(!/Model Fund I/.test(await p.getByTestId("assets-watch").innerText()), "Home follows the Working on picker: the JV's watch list only");
  check(!/Example Tenant Co/.test(await FX.attentionText(p)), "and only the JV's attention items");
  check(/Example JV II \(Joint Venture\)/.test(await p.getByTestId("home").locator("p").first().innerText()), "the page says which portfolio it shows");
  // Save bar and leave prompt (user, 11/24): a Save button appears with each
  // change; leaving with unsaved changes asks first (OK saves, Cancel stays).
  check((await p.locator("header").getByText(/Save now/).count()) === 0, "no save button in the header");
  // 1.1.36: under automation a change saves itself after 1 second. These
  // checks need it still unsaved while they act, so they set the old 20-second
  // window (read by the app each time a save is scheduled).
  await p.waitForTimeout(1500); // anything still waiting from the checks above is saved first
  await p.evaluate(() => { window.__baywiseSaveSeconds = 20; });
  let before = saves;
  await p.getByTestId("attention").getByRole("combobox", { name: /^Status: / }).first().selectOption("Completed");
  await p.waitForTimeout(900);
  check(/Unsaved changes/.test(await p.getByTestId("save-bar").innerText().catch(() => "")) && (await p.getByTestId("save-button").count()) === 1, "an edit shows the Save changes button");
  await p.getByTestId("save-button").click();
  await p.waitForTimeout(800);
  check(saves === before + 1 && /Saved/.test(await p.getByTestId("save-bar").innerText().catch(() => "")), "Save changes saves; the bar says Saved");
  await p.waitForTimeout(3300);
  check((await p.getByTestId("save-bar").count()) === 0, "then the bar goes away");
  // Leaving with unsaved changes: Cancel stays, OK saves and leaves.
  // The edit: reopen the action just completed (its row in Upcoming Events).
  before = saves;
  const cal2 = p.getByTestId("calendar");
  await p.getByTestId("calendar-tab-past").click();
  await p.waitForTimeout(300);
  const reopen = cal2.locator('[data-state="done"]').getByRole("combobox").first();
  await reopen.selectOption({ index: 0 });
  await p.waitForTimeout(900);
  check(/Unsaved changes/.test(await p.getByTestId("save-bar").innerText().catch(() => "")), "reopening it is an unsaved change");
  const prompts = [];
  p.removeAllListeners("dialog");
  p.on("dialog", (d) => { prompts.push(d.message()); return prompts.length === 1 ? d.dismiss() : d.accept(); });
  await FX.openTab(p, /^Pipeline/);
  await p.waitForTimeout(500);
  check(prompts.length === 1 && /unsaved changes/i.test(prompts[0]) && (await p.getByTestId("home").count()) === 1 && saves === before, "leaving with unsaved changes asks; Cancel stays on the page");
  await FX.openTab(p, /^Pipeline/);
  await p.waitForTimeout(1200);
  check(prompts.length === 2 && saves === before + 1 && (await p.getByTestId("home").count()) === 0, "OK saves, then leaves");
  p.removeAllListeners("dialog");
  p.on("dialog", (d) => d.accept());
  await p.getByTestId("home-button").click();
  await p.waitForTimeout(800);
  check((await p.getByTestId("home").count()) === 1, "nothing unsaved: Home goes straight back");
  // The Baywise logo returns to the landing page too
  await FX.openTab(p, /^Pipeline/);
  await p.waitForTimeout(400);
  await p.getByRole("button", { name: "Baywise: go to Home" }).click();
  await p.waitForTimeout(600);
  check((await p.getByTestId("home").count()) === 1, "the Baywise logo returns to Home");
  await p.screenshot({ path: `${S}/home.png`, fullPage: true });
  check(errs.length === 0, `no page errors${errs.length ? ": " + errs.slice(0, 2).join(" / ") : ""}`);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exitCode = fails ? 1 : 0;
})();
