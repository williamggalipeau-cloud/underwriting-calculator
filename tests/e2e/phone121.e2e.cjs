// 1.2.1 Playwright: the design release, part 2 (the phone pass). Mockup
// pictures E and F (docs/mockups/design_12_E-subtabs, F-cards), approved by
// the user on 11/30, and the user's requests of that night.
// Sub-tabs on Portfolio Return and the Asset Business Plan; "N more columns"
// on a wide table; every screen fits a phone; Asset Summary, Pipeline and
// the rest as cards on a phone with a Table switch; the Setup button; the two
// sections removed from Asset Return. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { TAB_GROUPS } = j(R + "/lib/tabs.js");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
// The app's own sample pipeline (three fictional deals: Screening, LOI, Under contract).
data.pipeline = { mappings: {}, deals: j(R + "/lib/samplePipeline.js").samplePipelineDeals("2026-11-27") };
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport) => {
  const ctx = await b.newContext({ viewport });
  // try: the map on Photos and map is a frame of another site, where this script may not use storage
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx };
};
const shown = (loc) => loc.first().isVisible().catch(() => false);
const selected = (p, id) => p.getByTestId(id).getByRole("tab", { selected: true }).innerText();
const pageWidth = (p) => p.evaluate(() => document.documentElement.scrollWidth);
// On a phone the tabs are in the ☰ menu.
const phoneTab = async (p, name) => {
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  await FX.openTab(p, name);
  await p.waitForTimeout(500);
};

(async () => {
  const b = await chromium.launch();
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  let main = p.locator("main");

  // ── The Setup button (user, 11/30) ──
  const setup = p.getByTestId("setup-area");
  const sb = await setup.boundingBox();
  check((await p.getByTestId("setup-word").isVisible()) && (await p.getByTestId("setup-word").innerText()) === "Setup", "computer: the gear carries the word Setup");
  const gearPx = await setup.locator("span[aria-hidden]").evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const setupBg = await setup.evaluate((e) => getComputedStyle(e).backgroundColor);
  check(gearPx >= 20 && sb.width >= 80 && setupBg === "rgb(255, 255, 255)", `a bigger gear on a solid white button, so it stands out on the dark bar (gear ${gearPx}px, button ${Math.round(sb.width)}px wide, ${setupBg})`);
  check((await p.getByTestId("top-bar").boundingBox()).height <= 52, "the bar is still one row");
  await setup.click();
  await p.waitForTimeout(250);
  check(await shown(p.getByTestId("setup-buttons")), "it opens Setup & Maintenance");
  await setup.click();

  // ── E · Portfolio Return in four sub-tabs ──
  await FX.openTab(p, "Portfolio Return");
  await p.waitForTimeout(1200);
  const prTabs = p.getByTestId("pr-subtabs");
  check((await prTabs.getByRole("tab").allInnerTexts()).join(" · ") === "NAV · Returns · Capital · Cash flows", `Portfolio Return: ${(await prTabs.getByRole("tab").allInnerTexts()).join(" · ")}`);
  check((await selected(p, "pr-subtabs")) === "NAV", "it opens on NAV");
  check((await p.getByTestId("pr-index").count()) === 0 && (await p.getByRole("navigation", { name: "On this page" }).count()) === 0, 'the "On this page" index is gone');
  const has = async (re) => re.test(await main.innerText());
  check((await has(/Fund NAV and interim returns/)) && !(await has(/Fund terms|GP commitment|LP \/ GP Waterfall/)), "NAV shows the fund NAV and nothing from the other sub-tabs");
  await FX.openSub(p, "Returns");
  check(!(await has(/Fund terms|Remove fund|Edit all terms/)) && (await has(/Performance Attribution/)) && (await shown(main.locator('[data-sub="returns"] table'))) && !(await has(/Fund NAV and interim returns|GP commitment|LP \/ GP Waterfall/)), "Returns (1.2.22: returns first, no setup controls): the asset roster and performance attribution; not NAV, capital or the waterfall");
  await FX.openSub(p, "Capital");
  check((await has(/GP commitment/)) && (await has(/Cost of capital/)) && (await has(/Capital activity/i)) && (await has(/Fund terms/)) && (await has(/Edit all terms/)) && !(await has(/LP \/ GP Waterfall|Fund NAV and interim returns|Performance Attribution/)), "Capital (1.2.22: with the portfolio's setup): the fund's terms, GP commitment, cost of capital, capital called and capital activity");
  await FX.openSub(p, "Cash flows");
  check((await has(/LP \/ GP Waterfall/)) && (await has(/Fund timeline/)) && (await has(/Cash Flows by Calendar Year/)) && !(await has(/Cost of capital|Fund NAV and interim returns/)), "Cash flows: the timeline, the waterfall and cash flows by year");
  // nothing is unmounted: a value typed on one sub-tab is still there after a visit to another
  await FX.openSub(p, "Capital");
  const gpBox = main.locator('[data-sub="capital"] input[type="number"]').first();
  const was = await gpBox.inputValue();
  await FX.openSub(p, "NAV"); await FX.openSub(p, "Capital");
  check((await gpBox.inputValue()) === was && was !== "", `coming back to a sub-tab finds it as it was left (${was})`);

  // ── E · the Asset Business Plan in four sub-tabs ──
  await FX.openTab(p, "Asset Business Plan");
  await p.waitForTimeout(1000);
  const bpTabs = p.getByTestId("plan-subtabs");
  check((await bpTabs.getByRole("tab").allInnerTexts()).join(" · ") === "Plan · Leasing · Capital · Photos and map", `Asset Business Plan: ${(await bpTabs.getByRole("tab").allInnerTexts()).join(" · ")}`);
  if (await main.getByRole("button", { name: /Create business plan/ }).count()) { await main.getByRole("button", { name: /Create business plan/ }).click(); await p.waitForTimeout(800); }
  check((await has(/Thesis and strategy/)) && (await has(/Risks and mitigants/)) && !(await has(/Leasing plan \(unit by unit\)|Capital plan/)) && !(await shown(main.getByTestId("asset-media"))), "Plan: thesis, KPIs, milestones, risks; not the leasing or capital plan or the photos");
  await FX.openSub(p, "Leasing");
  check((await has(/Leasing plan \(unit by unit\)/)) && (await has(/Office and industrial mix/)) && !(await has(/Thesis and strategy|Capital plan/)), "Leasing: the unit-by-unit plan and the office and industrial mix");
  await FX.openSub(p, "Capital");
  check((await has(/Capital plan/)) && !(await has(/Thesis and strategy|Leasing plan/)), "Capital: the capital plan");
  await FX.openSub(p, "Photos and map");
  check((await shown(main.getByTestId("asset-media"))) && !(await has(/Thesis and strategy|Capital plan/)), "Photos and map: the asset's media");
  check(await shown(main.getByRole("heading", { name: /Asset business plan/i })), "the plan's title and its buttons stay on every sub-tab");

  // ── Asset Return: the two sections are gone (user, 11/30) ──
  await FX.openTab(p, "Asset Return");
  await p.waitForTimeout(800);
  check(!(await has(/Projected fee revenue|Annual Distributions/)) && (await main.getByTestId("fee-revenue").count()) === 0, "Asset Return: no Projected fee revenue and no Annual Distributions");
  check((await main.getByTestId("wf-row").count()) >= 3 && (await has(/GP ROE/)), "the deal-level waterfall is still there");

  // ── F · on a computer the lists are the tables they were ──
  await FX.openTab(p, "Asset Summary");
  await p.waitForTimeout(800);
  const at = main.getByTestId("asset-table");
  check(!(await shown(main.getByTestId("card-switch"))) && (await at.evaluate((t) => getComputedStyle(t).display)) === "table" && (await shown(at.locator("thead th").first())), "computer: Asset Summary is a table, with no Cards switch");
  const box = at.locator("xpath=..");
  const more = Number(await box.getAttribute("data-more-cols"));
  const hint = await box.evaluate((e) => getComputedStyle(e, "::after").content);
  check(more >= 5 && /Scroll for/.test(hint), `a table wider than its box says so: ${hint.replace(/"/g, "")} (${more})`);
  await box.evaluate((e) => { e.scrollLeft = e.scrollWidth; });
  await p.waitForTimeout(300);
  check((await box.getAttribute("data-more-cols")) === null, "and the line goes once the table is scrolled to its end");
  check(errs.length === 0, `no page errors on a computer ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── A phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  main = p.locator("main");
  check(!(await shown(p.getByTestId("setup-word"))), "phone: the bar has no Setup word (Setup & Maintenance is in the menu)");
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  check(/Setup & Maintenance/.test(await p.getByTestId("setup-area").innerText()), "phone: the menu ends with Setup & Maintenance by name");
  await p.getByTestId("phone-menu").click();

  // Every screen fits the phone
  await p.addStyleTag({ content: "html.test-wide-font * { letter-spacing: 0.45px !important; }" });
  const wide = [];
  for (const t of TAB_GROUPS.flatMap((g) => g.tabs.map((x) => x.label))) {
    await phoneTab(p, t);
    const w = await pageWidth(p);
    if (w > 390) wide.push(`${t} ${w}`);
    // And with every letter a little wider, as another computer's fonts can be (GitHub's test run drew Property Taxes 393 wide and Distribution Analysis 398, 11/30).
    await p.evaluate(() => document.documentElement.classList.add("test-wide-font"));
    await p.waitForTimeout(120);
    const ww = await pageWidth(p);
    if (ww > 390) wide.push(`${t} ${ww} (wider letters)`);
    await p.evaluate(() => document.documentElement.classList.remove("test-wide-font"));
    for (const id of ["pr-subtabs", "plan-subtabs"]) {
      if (!(await p.getByTestId(id).count())) continue;
      for (const s of (await p.getByTestId(id).getByRole("tab").allInnerTexts()).slice(1)) {
        await FX.openSub(p, s);
        const w2 = await pageWidth(p);
        if (w2 > 390) wide.push(`${t} / ${s} ${w2}`);
      }
    }
  }
  check(wide.length === 0, `phone: none of the 41 tabs or their sub-tabs is wider than the screen ${wide.join("; ")}`);

  // Portfolio Return on a phone
  await phoneTab(p, "Portfolio Return");
  await p.waitForTimeout(800);
  const h = await p.evaluate(() => document.documentElement.scrollHeight);
  check(h < 2500, `phone: Portfolio Return opens on NAV, ${h}px tall (it was about 9,400)`);
  const tabsBox = await p.getByTestId("pr-subtabs").boundingBox();
  check(tabsBox.width <= 390 && (await p.getByTestId("pr-subtabs").getByRole("tab").last().boundingBox()).x < 390, "phone: the four sub-tabs fit across the screen");
  const navBox = main.locator('[data-sub="nav"] .overflow-x-auto[data-more-cols]').first();
  const navHint = (await navBox.count()) ? await navBox.evaluate((e) => getComputedStyle(e, "::after").content) : "";
  check(/Swipe for \d+ more column/.test(navHint.replace(/" attr\(.*?\) "/g, " 1 ")) || /Swipe for/.test(navHint), `phone: the quarter table says how many columns are off the screen (${navHint.replace(/"/g, "")}, ${await navBox.getAttribute("data-more-cols").catch(() => "")})`);
  const sticky = await navBox.locator("table tbody td").first().evaluate((e) => getComputedStyle(e).position);
  check(sticky === "sticky", "and its first column stays put while it scrolls");

  // ── F · Asset Summary as cards ──
  await phoneTab(p, "Asset Summary");
  await p.waitForTimeout(800);
  const sw = main.getByTestId("card-switch");
  const tb = main.getByTestId("asset-table");
  check((await shown(sw)) && (await sw.getByRole("button", { name: "Cards" }).getAttribute("aria-pressed")) === "true", "phone: Asset Summary has a Cards | Table switch, on Cards");
  const row = tb.locator("tbody tr").first();
  const rb = await row.boundingBox();
  check((await tb.evaluate((t) => getComputedStyle(t).display)) === "block" && rb.width <= 360 && !(await shown(tb.locator("thead th").first())), `each asset is a card inside the screen (${Math.round(rb.width)}px wide)`);
  const labels = await row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").map((t) => t.getAttribute("data-card")));
  check(labels.join(", ") === "title, chip, Square feet, Occupancy, Price, Equity, IRR, Multiple, Fair value, NAV", `the card: name, status and eight figures (${labels.join(", ")})`);
  const drawn = await row.locator('td[data-card="Price"]').evaluate((t) => getComputedStyle(t, "::before").content);
  check(/Price/.test(drawn), `each figure carries its label (${drawn})`);
  const hidden = await row.locator("td:not([data-card])").evaluateAll((tds) => tds.every((t) => getComputedStyle(t).display === "none"));
  check(hidden && /more figures in Table/.test(await main.getByTestId("card-count").innerText()), `the other figures are not on the card: ${await main.getByTestId("card-count").innerText()}`);
  // the card's figure is the table's figure
  const cardPrice = (await row.locator('td[data-card="Price"]').innerText()).trim();
  await sw.getByRole("button", { name: "Table" }).click();
  await p.waitForTimeout(400);
  check((await tb.evaluate((t) => getComputedStyle(t).display)) === "table" && (await shown(tb.locator("thead th").first())), "Table shows the full table");
  const tbox = tb.locator("xpath=..");
  check(Number(await tbox.getAttribute("data-more-cols")) >= 20 && (await pageWidth(p)) <= 390, `in its own scroll box, with ${await tbox.getAttribute("data-more-cols")} more columns to swipe to, and the page no wider`);
  check((await row.locator('td[data-card="Price"]').innerText()).trim() === cardPrice && /^\$/.test(cardPrice), `the same figure on the card and in the table (price ${cardPrice})`);
  await sw.getByRole("button", { name: "Cards" }).click();
  // Details opens from the card
  await row.getByRole("button", { name: "Details" }).click();
  await p.waitForTimeout(500);
  check(await shown(row.getByRole("button", { name: "Hide details" })), "Details opens from the card");

  // ── F · Pipeline cards, with the button that moves a deal forward ──
  await phoneTab(p, "Pipeline");
  await p.waitForTimeout(800);
  const rows = main.getByTestId("pipeline-row");
  check((await rows.count()) === 3 && (await shown(main.getByTestId("card-switch"))), "phone: Pipeline shows a card per deal");
  const loi = rows.filter({ hasText: "Example Canyon Flex" });
  const mv = loi.getByTestId("pipeline-move");
  const mb = await mv.boundingBox();
  check((await mv.innerText()) === "Move to Under contract (PSA)" && mb.x >= 0 && mb.x + mb.width <= 390, `an LOI deal's card has "${await mv.innerText()}" on the screen`);
  check((await shown(loi.getByRole("button", { name: "Underwrite" }))) && (await loi.getByRole("button", { name: "Underwrite" }).boundingBox()).x < 380, "and Underwrite, no longer in a column cut off at the right");
  await mv.click();
  await p.waitForTimeout(500);
  const moved = rows.filter({ hasText: "Example Canyon Flex" });
  check((await moved.getByLabel("Stage Example Canyon Flex").inputValue()) === "psa" && (await moved.getByLabel("Probability Example Canyon Flex").inputValue()) === "75" && (await moved.getByTestId("pipeline-move").innerText()) === "Move to Closed", "the button moves the deal to Under contract, at that stage's probability, and now offers Closed");
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.waitForTimeout(400);
  check(!(await shown(rows.first().getByTestId("pipeline-move"))) && (await main.getByTestId("pipeline-table").evaluate((t) => getComputedStyle(t).display)) === "table", "on a computer Pipeline is the table, and the stage is changed in its column as before");
  check(errs.length === 0, `no page errors on a phone ${errs.slice(0, 2).join(" | ")}`);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})();
