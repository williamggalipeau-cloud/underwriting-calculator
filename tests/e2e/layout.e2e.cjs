// 11/23 layout release: Baywise header, grouped tabs, firm-wide strip, SOFR
// panel on Debt, fund NAV on Portfolio Return, Asset Return targets, fund type tag.
// Fictional fixture; Supabase mocked (JSON workspace path).
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const S = FX.outDir();
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let saved = null;
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  const errs = [];
  await ctx.addInitScript((v) => localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v), JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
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
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  const main = p.locator("main");
  const tab = (name) => ({ click: () => FX.openTab(p, name) });

  // Name and title
  check((await p.title()) === "Baywise · CRE Intelligence and Analytics", `browser tab title: ${await p.title()}`);
  // 1.3.2 (the user, 12/3): the version number moved from the bar to a footer on Home.
  check((await p.locator("header h1").innerText()).trim() === "Baywise" && (await p.locator("header").getByTestId("app-version").count()) === 0 && (await p.getByTestId("app-version").count()) === 1 && /^v\d+\.\d+(\.\d+){0,4}$/.test((await p.getByTestId("home-footer").getByTestId("app-version").innerText()).trim()) && /^Baywise\s+v\d+\.\d+/.test((await p.getByTestId("home-footer").innerText()).trim()), "header: Baywise; the version is in Home's footer (1.3.2; it was in the header, user 11/25)");
  check((await p.getByTestId("app-tagline").innerText()) === "CRE Intelligence and Analytics" && (await p.getByTestId("app-tagline").isVisible()) && (await p.locator("header").getByTestId("logo-mark").count()) === 1, "header: the logo and, under the name, the subtitle the user asked for (1.2.16)");

  // Function areas (11/24), in order; each opens its tabs, with the renamed tabs
  const areas = (await p.getByTestId("function-area").allInnerTexts()).map((t) => t.replace(/[▾▴\d\s]+$/u, "").trim());
  check(areas.join(" | ").toUpperCase() === "ACQUISITIONS | ASSET MANAGEMENT | PROPERTY MANAGEMENT | PORTFOLIO MANAGEMENT | DISPOSITIONS | FINANCE | LIBRARY", `function areas: ${areas.join(" | ")}`);
  check((await p.getByTestId("tab-group").count()) === 0, "on the landing page no area is open");
  let nav = "";
  for (const a of await p.getByTestId("function-area").all()) {
    await a.click();
    await p.waitForTimeout(150);
    nav += " " + (await p.getByTestId("tab-group").innerText()).replace(/\n/g, " ");
    check((await p.getByTestId("tab-group").count()) === 1, "one area's tabs at a time");
  }
  await p.getByTestId("function-area").last().click();
  // 1.3.2: one side menu. Home is its first line, above the list of functions and not one of them.
  check((await p.getByTestId("home-button").count()) === 1 && (await p.getByTestId("side-menu").getByTestId("home-button").count()) === 1 && (await p.locator("header").getByTestId("home-button").count()) === 0 && (await p.locator("nav").getByRole("button", { name: "Home", exact: true }).count()) === 0 && (await p.getByTestId("side-menu").locator("button").first().getAttribute("data-testid")) === "home-button", "Home is the first line of the side menu, not in Functions (1.3.2; it was in the header)");
  const order = ["Pipeline", "Underwriter", "Portfolio Impact", "Comps", "Asset Summary", "Asset Business Plan", "Rent Roll", "Current Leases", "Active Leasing", "Valuation", "Debt", "Cash Flow", "Asset Return", "Return Sensitivity", "Property Taxes", "Insurance", "Property Condition", "Service Contracts", "Portfolio Summary", "Portfolio Return", "Return Stress Testing", "Portfolio Debt", "Distribution Analysis", "Benchmarking", "Disposition Candidates", "Sell/Hold Analysis", "Assets for Sale", "Offers", "Track Record", "Disposition Documents", "GP Economics", "Documents", "Reports", "Market Data"]; // 1.2.0: the order of an asset's life; 1.2.14: Market Data in the Library
  // Each tab found after the previous one (names can contain earlier ones, e.g. "Disposition Documents").
  const pos = [];
  for (const t of order) pos.push(nav.indexOf(t, pos.length ? pos[pos.length - 1] + 1 : 0));
  check(pos.every((x) => x >= 0) && pos.every((x, i) => i === 0 || x > pos[i - 1]), "tabs in the agreed order with the new names");
  check(!/Fund Plan|Unit Roll|Sales Comps|Fund Return|Fund Summary|Fund Debt|Fund Impact|Valuations|Sell \/ Hold|Quick Underwrite/.test(nav), "no old tab names");

  // Backup buttons (11/23): no Reset; Download backup; owner-only Restore
  check((await p.getByRole("button", { name: /Reset workspace|Export workspace|Import workspace/ }).count()) === 0, "workspace buttons removed");
  await FX.openSetup(p);
  check((await p.getByTestId("setup-buttons").count()) === 1 && (await p.locator("main").getByTestId("setup-page").getByTestId("setup-buttons").count()) === 1, "no toolbar row: setup is its own page, opened by the gear (1.2.4)");
  // 1.2.4 (user, 11/30): the ⋯ button is gone; its three functions are on the Setup page, for administrators.
  check((await p.getByRole("button", { name: "More", exact: true }).count()) === 0 && (await p.locator("header").getByRole("button", { name: /backup/i }).count()) === 0, "no ⋯ button, and no backup button in the bar");
  await FX.setupTab(p, "firm"); // 1.3.1: Setup is in tabs
  const firm = p.getByTestId("setup-firm");
  const firmItems = await firm.getByRole("button").allInnerTexts();
  check((await firm.getByRole("button", { name: "Download backup" }).count()) === 1 && (await firm.getByRole("button", { name: /Restore from backup/ }).count()) === 1 && (await firm.getByRole("button", { name: /Database/ }).count()) === 1 && /Admins only/.test(await firm.innerText()), `Setup, Firm data and people (administrators only): Database and people, Download backup, Restore from backup (${firmItems.join(" | ")})`);
  check(firmItems.findIndex((x) => /Database/.test(x)) < firmItems.findIndex((x) => /Download backup/.test(x)) && firmItems.findIndex((x) => /Download backup/.test(x)) < firmItems.findIndex((x) => /Restore from backup/.test(x)) && (await firm.getByTestId("sample-data-menu").count()) === 1, "in that order, Restore with its warning; the Sample data menu is in the same section");

  // Sample data menu (11/23): one owner-only menu with a warning, not three loose buttons
  check((await p.getByRole("button", { name: /^(Load test scenario|Load Model Fund I|Clear test data)$/ }).count()) === 0, "sample-data buttons not loose in the header");
  const sm = p.getByTestId("sample-data-menu");
  await sm.getByRole("button", { name: /Sample data/ }).click();
  await p.waitForTimeout(300);
  const items = await sm.getByRole("menuitem").allInnerTexts();
  check(items.length === 14 && /Load Model Fund I/.test(items[0]) && /Add drawn photos/.test(items[1]) && /Add risk test data/.test(items[2]) && /Add sample documents/.test(items[3]) && /Add sample business plans/.test(items[4]) && /Add sample prospects/.test(items[5]) && /Add sample valuations and market data/.test(items[6]) && /Add sample GP partners/.test(items[7]) && /Add sample tenant credit and aged rent/.test(items[8]) && /Add sample comps/.test(items[9]) && /Add sample pipeline deals/.test(items[10]) && /Add construction test data/.test(items[11]) && /Load test scenario/.test(items[12]) && /Clear test data/.test(items[13]), `sample menu items: ${items.map((t) => t.split("\n")[0]).join(", ")}`);
  check(/for everyone/.test(await sm.innerText()) && /fictional/.test(await sm.innerText()), "sample menu warns it changes everyone's data");
  await sm.getByRole("button", { name: /Sample data/ }).click();
  check((await p.getByTestId("setup-page").getByTestId("sample-data-menu").count()) === 1, "1.1.11: Sample data lives in Setup & Maintenance (its own page since 1.2.4)");
  await p.getByRole("button", { name: "Home", exact: true }).click(); // back to Home for the firm strip
  await p.waitForTimeout(600);

  // Firm-wide strip
  const figs = p.getByTestId("firm-figure");
  check((await figs.count()) === 5, `firm strip: ${await figs.count()} figures`);
  const strip = (await figs.allInnerTexts()).join(" | ");
  check(/Assets under management/.test(strip) && /Square feet/.test(strip) && /Assets/.test(strip) && /across \d+ portfolios?/.test(strip) && /Tenants/.test(strip) && /Occupancy/.test(strip), `firm strip figures: ${strip.replace(/\s+/g, " ")}`);
  const titles = await figs.evaluateAll((els) => els.map((e) => e.getAttribute("title") || ""));
  check(titles.every((t) => t.length > 10), "each figure has a hover definition");
  check(!/Committed|IRR|DSCR/.test(strip), "no committed capital or per-asset metrics in the strip");

  // SOFR panel only on Debt
  check((await p.getByTestId("sofr-panel").count()) === 0, "SOFR panel not on other tabs");
  await tab("Debt").click();
  await p.waitForTimeout(800);
  const sofr = p.getByTestId("sofr-panel");
  check((await sofr.count()) === 1 && (await sofr.innerText()).includes("NY Fed live"), "SOFR panel at the top of Debt");
  const sofrY = (await sofr.boundingBox())?.y ?? 0;
  const firstHeading = await main.locator("h2, h3").first().boundingBox();
  check(firstHeading && sofrY <= firstHeading.y, "SOFR panel is above the Debt content");

  // Asset Return: DSCR and the below-target warnings
  await tab("Asset Return").click();
  await p.waitForTimeout(800);
  check((await main.getByText("DSCR (year 1)").count()) === 1, "Asset Return shows DSCR");
  const warn = main.getByTestId("kpi-below-target");
  const wt = await warn.evaluateAll((els) => els.map((e) => e.getAttribute("title")));
  check(wt.every((t) => /^Below target: .* under \d/.test(t)), `below-target warnings carry their threshold: ${JSON.stringify(wt)}`);
  await p.screenshot({ path: S + "/layout_returns.png" });

  // Fund NAV moved to Portfolio Return; link both ways
  await tab("Valuation").click();
  await p.waitForTimeout(1200);
  check((await main.getByText("Fund NAV ·").count()) === 0 && (await main.getByTestId("fund-nav-moved").count()) === 1, "Valuation: no fund NAV, a pointer to Portfolio Return");
  check((await main.getByRole("button", { name: "Export PDF" }).count()) === 1, "Valuation keeps the valuation PDF");
  await main.getByTestId("fund-nav-moved").getByRole("button", { name: /Portfolio Return/ }).click();
  await p.waitForTimeout(1500);
  const fn = main.getByTestId("fund-nav");
  check((await fn.count()) === 1 && /Fund NAV ·/.test(await fn.innerText()) && /Net LP/.test(await fn.innerText()) && /Net LP TVPI/.test(await fn.innerText()), "Portfolio Return: fund NAV, net LP interim returns and the quarter-by-quarter table");
  await fn.getByRole("button", { name: /Valuation PDF and marks/ }).click();
  await p.waitForTimeout(800);
  check((await main.getByTestId("fund-nav-moved").count()) === 1, "Portfolio Return links back to Valuation");

  // Fund type tag
  await tab("Portfolio Return").click();
  await p.waitForTimeout(1200);
  check((await main.getByTestId("fund-type-badge").first().innerText()) === "Fund", "existing fund reads as type Fund");
  await FX.openSub(p, "Capital"); // 1.2.22: setting up a portfolio is on the Capital sub-tab (it was on Returns)
  await main.getByRole("button", { name: "New Portfolio Setup", exact: true }).click();
  await p.waitForTimeout(500);
  const dlg = p.getByRole("dialog", { name: "New portfolio setup" });
  check((await dlg.getByTestId("type-chooser").count()) === 1 && (await dlg.getByTestId("setup-steps").count()) === 0, "New Portfolio Setup starts with the type: fund, joint venture or separate account");
  await dlg.getByTestId("type-sma").click();
  await dlg.getByLabel("Portfolio name").fill("Harbor SMA");
  await FX.setupStep(p, "review");
  const addCur = dlg.getByRole("checkbox", { name: /Add the current deal/ });
  if (await addCur.count()) await addCur.uncheck();
  await dlg.getByRole("button", { name: /^Create (fund|JV|SMA)$/ }).click();
  await p.waitForTimeout(1200);
  // 1.2.0: with two portfolios and All portfolios chosen, Portfolio Return asks which one (it used to list both, with a type filter).
  const ask = main.getByTestId("choose-portfolio");
  const askOpts = (await ask.getByTestId("choose-portfolio-option").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
  check((await ask.count()) === 1 && askOpts.some((t) => /^Harbor SMA Separate Account$/.test(t)) && askOpts.some((t) => /^Model Fund I Fund$/.test(t)), `new portfolio tagged Separate Account, in "Choose a portfolio": ${askOpts.join(" / ")}`);
  await ask.getByTestId("choose-portfolio-option").filter({ hasText: "Harbor SMA" }).click();
  await p.waitForTimeout(800);
  const badges = await main.getByTestId("fund-type-badge").allInnerTexts();
  const h3 = (await main.locator("h3").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
  check(badges.includes("Separate Account") && h3.some((t) => t.startsWith("Harbor SMA")) && !h3.some((t) => /^Model Fund I( Fund)?$/.test(t)) && (await main.getByLabel("Filter funds by type").count()) === 0, `choosing it shows only that portfolio, with its tag: ${h3.filter((t) => /Fund I|Harbor/.test(t)).join(" / ")}`);
  await p.screenshot({ path: S + "/layout_fund.png" });
  await p.waitForTimeout(22000);
  const sf = saved?.new_data?.funds?.["Harbor SMA"] ?? saved?.data?.funds?.["Harbor SMA"];
  check(sf?.type === "Separate Account", `saved: funds["Harbor SMA"].type = ${sf?.type}`);

  console.log("errors", errs);
  if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  await b.close(); process.exitCode = fails ? 1 : 0;
})();
