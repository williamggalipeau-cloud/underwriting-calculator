// 1.2.0 Playwright: the design release, part 1 (the frame). Mockup
// docs/mockups/design_12_*, marked up by the user on 11/30.
// One dark bar; the areas in the order of an asset's life; Asset Management
// in three groups; Market Data in Acquisitions; the firm figures, "Executive
// Dashboard" and the Chat placeholder on Home; "Choose a portfolio"; the
// manual in the app; commas in dollar boxes; an empty new asset; the unsaved
// box; and the same on a phone. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
const FUND = "Model Fund I", FUND2 = "Model Venture II";
// A second portfolio (a joint venture) holding one asset, so "All portfolios" has to ask.
data.funds[FUND2] = { ...data.funds[FUND], name: FUND2, type: "Joint Venture" };
data.deals = data.deals.map((d) => (d.id === "deal-1" ? { ...d, inputs: { ...d.inputs, fundName: FUND2 } } : d));
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let saved = null, saves = 0;
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport) => {
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; saves++; } });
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
  await p.waitForTimeout(3500);
  return { p, errs, ctx };
};
(async () => {
  const b = await chromium.launch();
  let { p, errs } = await open(b, { width: 1600, height: 1000 });
  const main = p.locator("main");
  const bar = p.getByTestId("top-bar");

  // ── A · one dark bar ──
  check((await p.locator("header").count()) === 1 && (await bar.count()) === 1, "one bar at the top");
  const ink = await bar.evaluate((e) => getComputedStyle(e).backgroundColor);
  check(ink === "rgb(15, 42, 67)", `the bar is the dark ink colour (${ink})`);
  // 1.3.2: Home and the functions are the side menu; the bar keeps the gear, User manual and Change log, and the saved time and Sign out sit in it beside Setup.
  const menu = p.getByTestId("side-menu"), barBtns = bar.getByTestId("bar-buttons");
  check((await p.getByTestId("home-button").count()) === 1 && (await menu.getByTestId("home-button").count()) === 1 && (await bar.getByTestId("setup-area").count()) === 1 && (await bar.getByTestId("manual-button").count()) === 1 && (await bar.getByRole("button", { name: "Change log" }).count()) === 1 && (await bar.getByRole("button", { name: "More", exact: true }).count()) === 0 && (await barBtns.getByTestId("sign-out").count()) === 1 && (await barBtns.getByTestId("saved-at").count()) === 0 && (await p.getByTestId("page-footer").getByTestId("saved-at").count()) === 1 && (await p.getByTestId("sign-out").count()) === 1 && (await p.getByTestId("picker-row").getByTestId("sign-out").count()) === 0, "Home is in the side menu (1.3.2); the gear, User manual and Change log are in the bar; the ⋯ button is gone (1.2.4) and Sign out sits in the bar; the saved time is in the page's footer (1.3.2.3)");
  const areas = await FX.areas(p);
  check(areas.join(" | ") === "Acquisitions | Asset Management | Property Management | Portfolio Management | Dispositions | Finance | Library", `the areas in the order of an asset's life: ${areas.join(" | ")}`);
  check((await menu.getByTestId("function-area").count()) === 7 && (await bar.getByTestId("function-area").count()) === 0 && (await menu.isVisible()), "the seven areas are in the side menu, open on a computer (1.3.2; Research is gone)");
  check((await bar.getByTestId("firm-figure").count()) === 0 && (await p.getByTestId("picker-row").getByTestId("firm-figure").count()) === 0, "no firm figures at the top of the screen");
  check((await p.getByTestId("picker-row").getByTestId("working-on").count()) === 1 && (await p.getByTestId("working-on").count()) === 1, "one \"Working on:\" list, under the bar");
  const barBox = await bar.boundingBox();
  check(barBox.height <= 52, `on a computer the bar is one row with no area open (${Math.round(barBox.height)}px)`);

  // ── C · Home ──
  const home = p.getByTestId("home");
  check(/^Executive Dashboard · /.test((await home.getByTestId("home-lede").innerText()).trim()), `Home's line reads "Executive Dashboard" and what is chosen (${await home.getByTestId("home-lede").innerText()})`);
  check(!/what needs doing now, what's coming up/.test(await home.innerText()), "the old line is gone");
  const figs = home.getByTestId("firm-figure");
  const strip = (await figs.allInnerTexts()).join(" | ").replace(/\s+/g, " ");
  check((await figs.count()) === 5 && /Assets under management/.test(strip) && /Square feet/.test(strip) && /Tenants/.test(strip) && /Occupancy/.test(strip) && /across 2 portfolios/.test(strip), `the five firm figures are on Home: ${strip}`);
  const chat = p.getByTestId("chat-placeholder");
  const chatBox = await chat.boundingBox(), pickBox = await p.getByTestId("picker-row").boundingBox(), homeBox = await home.boundingBox();
  // 1.2.10: the box opens Chat (it was a placeholder marked "Coming later in 1.2"); tests/e2e/chat1210.e2e.cjs covers Chat itself.
  check((await chat.count()) === 1 && /Ask Baywise/.test(await chat.innerText()) && /Ask a question or say what you want to do/.test(await chat.innerText()) && !/Coming later/.test(await chat.innerText()) && (await chat.getByTestId("chat-open").count()) === 1, "the Chat box is on Home: one box that opens Chat");
  check(chatBox.y + chatBox.height <= pickBox.y + 1 && pickBox.y < homeBox.y, "1.2.23 (user: \"I want chat first.\"): it sits right under the bar, above the picker and the page");
  const tabs = home.getByTestId("attention-tabs");
  if (await tabs.count()) {
    const past = Number(/Past due (\d+)/.exec(await tabs.innerText())?.[1] ?? 0), due = Number(/Due now (\d+)/.exec(await tabs.innerText())?.[1] ?? 0);
    check(/Past due \d+/.test(await tabs.innerText()) && /Due now \d+/.test(await tabs.innerText()) && /Upcoming \d+/.test(await tabs.innerText()), `Actions Needed has three tabs: ${(await tabs.innerText()).replace(/\s+/g, " ")}`);
    const rowsOn = async () => home.getByTestId("action-row").count();
    // 1.3.2: each list opens grouped by asset (five groups at most, then "Show more"); the groups' counts add up to
    // the list's number, and "Show all N" under them is the whole list, every row with its status.
    const groupSum = async () => (await home.getByTestId("action-group-count").allInnerTexts()).reduce((n, t) => n + Number(/(\d+) items?/.exec(t)?.[1] ?? 0), 0);
    const allGroups = async () => { const more = home.getByTestId("action-groups-more"); if ((await more.count()) && /^Show \d+ more/.test(await more.innerText())) { await more.click(); await p.waitForTimeout(150); } };
    const fullList = async (on) => { const b = home.getByTestId("actions-all"); if (/^Show all/.test(await b.innerText()) === on) { await b.click(); await p.waitForTimeout(150); } };
    for (const [k, n, re, what] of [["past", past, /Past Due/i, "past due"], ["due", due, /Due now/i, "due now"]]) {
      if (!n) continue;
      await fullList(false);
      await home.getByTestId(`attention-tab-${k}`).click(); await p.waitForTimeout(150);
      const first = await home.getByTestId("action-group").count(), rows0 = await rowsOn();
      await allGroups();
      const sum = await groupSum();
      await fullList(true);
      const st = await home.getByTestId("attention").getByTestId("status").allInnerTexts();
      check(first >= 1 && first <= 5 && rows0 === 0 && sum === n && (await rowsOn()) === n && st.length === n && st.every((x) => re.test(x)), `${k === "past" ? "Past due" : "Due now"} opens as groups by asset (${first} shown, five at most) whose counts add up to its ${n} (${sum}); Show all ${n} lists every one, all ${what}`);
    }
    // The whole Due now list stays open for the two checks of its look below.
    const dueChip = home.getByTestId("attention").getByTestId("status").first();
    if (due) check((await dueChip.evaluate((e) => getComputedStyle(e).backgroundColor)) !== "rgb(16, 24, 40)", '"Due now" is no longer solid black');
  } else check(false, "Actions Needed has its tabs");
  const kinds = await home.getByTestId("kind").evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).backgroundColor))]);
  check(kinds.length === 1, `action types are one plain grey, not six colours (${kinds.join(", ")})`);

  // ── B · the menu: groups, Market Data ──
  await FX.openArea(p, "Asset Summary");
  const grp = p.getByRole("group", { name: "Asset Management" });
  check((await grp.getByTestId("tab-subgroup").allTextContents()).join(" | ") === "Overview | Leasing | Financials", "Asset Management's tabs are under Overview, Leasing and Financials");
  check((await menu.getByRole("group", { name: "Asset Management" }).count()) === 1 && (await bar.getByRole("group", { name: "Asset Management" }).count()) === 0, "an area's pages are listed under it in the side menu (1.3.2; they were a row of the bar)");
  await FX.openArea(p, "Market Data");
  check((await p.getByRole("group", { name: "Library" }).getByRole("button", { name: "Market Data" }).count()) === 1 && (await p.getByRole("group", { name: "Acquisitions" }).count()) === 0, "Market Data is in the Library (1.2.14)");
  await FX.openTab(p, "Market Data");
  await p.waitForTimeout(500);
  check(/Market Data/.test(await main.locator("h2").first().innerText()), "and opens the Market Data screen");
  check((await p.getByTestId("chat-placeholder").count()) === 1, "the Chat placeholder is on every tab (1.2.2; it was on Home only)");

  // ── D · "Choose a portfolio" ──
  check((await p.getByTestId("working-on").inputValue()) === "", "All portfolios is chosen");
  for (const t of ["Portfolio Return", "Asset Summary", "Reports", "Benchmarking"]) {
    await FX.openTab(p, t, { choose: false });
    await p.waitForTimeout(500);
    const ch = main.getByTestId("choose-portfolio");
    check((await ch.count()) === 1 && /Choose a portfolio/.test(await ch.innerText()) && !/\$\d/.test(await main.innerText()), `${t} under All portfolios: "Choose a portfolio", no figures`);
  }
  const opts = await main.getByTestId("choose-portfolio-option").allInnerTexts();
  check(opts.length === 2 && /Model Fund I\s+Fund/.test(opts[0]) && /Model Venture II\s+Joint Venture/.test(opts[1]), `a button per portfolio, with its type: ${opts.map((o) => o.replace(/\s+/g, " ")).join(" | ")}`);
  await FX.openTab(p, "Pipeline");
  await p.waitForTimeout(400);
  check((await main.getByTestId("choose-portfolio").count()) === 0, "Pipeline works with All portfolios");
  await FX.openTab(p, "Portfolio Return", { choose: false });
  await p.waitForTimeout(400);
  await main.getByTestId("choose-portfolio-option").first().click();
  await p.waitForTimeout(1200);
  check((await p.getByTestId("working-on").inputValue()) === FUND && (await main.getByTestId("choose-portfolio").count()) === 0 && /\$\d/.test(await main.innerText()), "choosing one sets Select Portfolio and shows the screen");
  await FX.openTab(p, "Asset Summary");
  await p.waitForTimeout(500);
  check((await main.getByTestId("choose-portfolio").count()) === 0, "and the other one-portfolio screens follow it");

  // ── D17 · the manual opens in the app ──
  check((await bar.locator('a[href*="github.com"]').count()) === 0, "the bar has no link to GitHub");
  await bar.getByTestId("manual-button").click();
  await p.waitForTimeout(1500);
  const man = main.getByTestId("manual");
  const secs = await man.getByTestId("manual-contents").getByRole("button").allInnerTexts();
  check((await man.count()) === 1 && secs.length === 14 && /^1\. What the app is/.test(secs[1]) && /^13\. Roadmap/.test(secs[13]), `the manual opens inside the app with its 13 sections (${secs.length - 1})`);
  await man.getByTestId("manual-contents").getByRole("button", { name: /^13\. Roadmap/ }).click();
  await p.waitForTimeout(400);
  check(/What's in 1\.2\.0/.test(await man.getByTestId("manual-section").innerText()) && (await man.getByTestId("manual-section").locator("table").count()) > 0, "a section shows its text and tables (the Roadmap names 1.2.0)");
  await man.getByLabel("Search the manual").fill("catch-up");
  await p.waitForTimeout(300);
  const hits = await man.getByTestId("manual-contents").getByRole("button").count();
  check(hits > 0 && hits < 14 && /Found in \d+ section/.test(await man.getByTestId("manual-hits").innerText()), `searching lists only the sections with the word (${hits})`);

  // ── G · dollar boxes, an empty new asset, the unsaved box ──
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(500);
  await main.getByRole("button", { name: "Edit inputs" }).click();
  await p.waitForTimeout(400);
  const panel = p.getByRole("dialog", { name: "Asset inputs" });
  const price = panel.locator('input[data-money="true"]').first();
  const before = await price.inputValue();
  check(/^\d{1,3}(,\d{3})+$/.test(before), `a saved dollar amount is shown with commas (${before})`);
  await price.click();
  await price.fill("");
  await price.pressSequentially("7200000");
  check((await price.inputValue()) === "7,200,000", `commas appear as you type (${await price.inputValue()})`);
  await price.fill("$7.25M");
  check((await price.inputValue()) === "7,250,000", `"$7.25M" is read (${await price.inputValue()})`);
  await price.fill(before);
  check((await panel.locator('input[type="number"]').count()) > 0, "percent and per-SF boxes are still number boxes");
  await panel.getByRole("button", { name: "Done" }).click();
  await p.waitForTimeout(300);

  // The Sample data menu opens on the screen (found by the user on 11/30: it opened off the left edge).
  await FX.openSetup(p);
  await FX.setupTab(p, "firm"); // 1.3.1: Setup is in tabs
  const smenu = p.getByTestId("sample-data-menu");
  await smenu.getByRole("button", { name: /Sample data/ }).click();
  await p.waitForTimeout(300);
  const sbox = await smenu.getByRole("menuitem").first().boundingBox();
  const hit = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role="menuitem"]')?.textContent ?? "", [sbox.x + 20, sbox.y + 10]);
  check(sbox.x >= 0 && sbox.x + sbox.width <= 1600 && /Load Model Fund I/.test(hit), `the Sample data menu opens on the screen and its first item can be clicked (x ${Math.round(sbox.x)})`);
  await smenu.getByRole("button", { name: /Sample data/ }).click();
  await FX.openSetup(p);
  await p.getByTestId("setup-buttons").getByRole("button", { name: "New asset" }).click();
  await p.waitForTimeout(600);
  const np = p.getByRole("dialog", { name: "Asset inputs" });
  const money = await np.locator('input[data-money="true"]').evaluateAll((els) => els.map((e) => e.value));
  check(money.length > 3 && money[0] === "0" && money.every((v) => Number(v.replace(/,/g, "")) < 1000), `a new asset has no made-up dollar amounts: price 0, nothing in the thousands (${[...new Set(money)].join(", ")})`);
  check(!/9,000,000|60,000|60000/.test(await np.evaluate((e) => [...e.querySelectorAll("input")].map((i) => i.value).join(" | "))), "no $9,000,000 or 60,000 SF");
  await np.getByRole("button", { name: "Done" }).click();
  await p.waitForTimeout(400);
  for (const t of ["Rent Roll", "Cash Flow", "Asset Return", "Debt"]) {
    await FX.openTab(p, t);
    await p.waitForTimeout(600);
    const dlg = p.getByTestId("leave-dialog");
    if (await dlg.count()) { await dlg.getByRole("button", { name: "Save and leave" }).click(); await p.waitForTimeout(1500); }
    const txt = await main.innerText();
    check(!/NaN|Infinity|undefined/.test(txt), `${t} on the empty asset shows no NaN or Infinity`);
  }
  // The unsaved box: three buttons, the main action first.
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(400);
  const dl0 = p.getByTestId("leave-dialog");
  if (await dl0.count()) { await dl0.getByRole("button", { name: "Save and leave" }).click(); await p.waitForTimeout(1500); }
  await main.getByRole("button", { name: "Edit inputs" }).click();
  await p.waitForTimeout(300);
  const p2 = p.getByRole("dialog", { name: "Asset inputs" });
  const s0 = saves; // 1.2.1: counted from before the amount is typed; the autosave can land just before Save and leave is clicked
  await p2.locator('input[data-money="true"]').first().fill("1,500,000");
  await p2.getByRole("button", { name: "Done" }).click();
  await p.waitForTimeout(300);
  const sb = bar.getByTestId("save-bar");
  check((await sb.count()) === 1 && /Unsaved changes/.test(await sb.innerText()) && (await sb.getByTestId("save-button").count()) === 1, "Unsaved changes and Save changes show in the bar, not over the page");
  await FX.openTab(p, "Current Leases");
  await p.waitForTimeout(500);
  const dlg = p.getByTestId("leave-dialog");
  check((await dlg.count()) === 1 && (await dlg.getByRole("button").allInnerTexts()).join(" | ") === "Save and leave | Leave without saving | Stay on this screen", `the app's own box, main action first: ${(await dlg.getByRole("button").allInnerTexts()).join(" | ")}`);
  await dlg.getByRole("button", { name: "Save and leave" }).click();
  await p.waitForTimeout(2500);
  const savedDeal = (saved?.new_data?.deals ?? ws.data.deals ?? []).find((d) => d.inputs.propertyName === "");
  check(saves > s0 && !!savedDeal && /:1500000[,}]/.test(JSON.stringify(savedDeal.inputs)) && !/1,500,000/.test(JSON.stringify(savedDeal.inputs)), `Save and leave saves the typed amount as a plain number (1500000) [saves ${saves - s0}, deal ${savedDeal ? "found" : "not found"}, price ${savedDeal?.inputs?.purchasePrice}]`);
  check(/Saved \d/.test(await p.getByTestId("page-footer").getByTestId("saved-at").innerText()), `when it was saved shows in the page's footer (1.3.2.3; it was in the bar) (${await p.getByTestId("saved-at").innerText()})`);
  // ── 1.3.2: an item on a function's home page opens on its asset ──
  // A function's home page lists every portfolio whatever is chosen. An item that names an asset opens its page on that
  // asset: under "All portfolios" (where the page would ask for a portfolio) and with another portfolio chosen, the
  // "Working on:" moves to the asset's own portfolio and nothing is asked.
  const fundAssets = data.deals.filter((d) => /^sample-deal-/.test(d.id) && d.inputs.fundName === FUND).map((d) => d.inputs.propertyName).filter(Boolean);
  for (const from of ["", FUND2]) {
    await FX.saveLoadUpgrade(p);
    await p.getByTestId("working-on").selectOption(from); await p.waitForTimeout(600);
    await FX.showMenu(p);
    await p.getByTestId("function-area").filter({ hasText: "Asset Management" }).first().click(); await p.waitForTimeout(800);
    const fh = p.getByTestId("function-home"), moreActs = fh.getByTestId("function-actions-all");
    const scopeLine = (await fh.getByTestId("function-home-scope").innerText().catch(() => "")).trim();
    if ((await moreActs.count()) && /^Show all/.test(await moreActs.innerText())) { await moreActs.click(); await p.waitForTimeout(200); }
    const acts = fh.getByTestId("function-action"), texts = await acts.allInnerTexts();
    const i = texts.findIndex((t) => fundAssets.some((nm) => t.includes(nm))), asset = i < 0 ? "" : fundAssets.find((nm) => texts[i].includes(nm));
    if (i >= 0) { await acts.nth(i).click(); await p.waitForTimeout(1000); }
    const asked = (await main.getByTestId("choose-portfolio").count()) + (await main.getByTestId("choose-asset").count());
    check(/all portfolios/.test(scopeLine) && (await p.getByTestId("working-on").locator("option").count()) === 3 && i >= 0 && asked === 0 && (await p.getByTestId("function-home").count()) === 0 && (await p.getByTestId("function-back").count()) === 1 && (await p.getByTestId("working-on").inputValue()) === FUND && (await main.innerText()).includes(asset),
      `with ${from || "All portfolios"} chosen, an item about ${asset || "an asset"} on Asset Management's home page opens its page on that asset, asking nothing; the picker is on its portfolio (${await p.getByTestId("working-on").inputValue()}) [${i < 0 ? "no item names an asset" : texts[i].replace(/\s+/g, " ").slice(0, 60)}]`);
  }
  check(errs.length === 0, `no page errors on a computer ${errs.slice(0, 2).join(" | ")}`);
  await p.context().close();

  // ── On a phone ──
  ({ p, errs } = await open(b, { width: 390, height: 844 }));
  const pbar = p.getByTestId("top-bar");
  const pb = await pbar.boundingBox();
  const barShows = await pbar.locator("button, [data-testid='firm-name']").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.getAttribute("data-testid") ?? e.getAttribute("aria-label") ?? ""));
  check(pb.height <= 50 && (await p.getByTestId("phone-menu").isVisible()) && !(await p.getByTestId("function-area").first().isVisible()) && barShows.join(" | ") === "Baywise: go to Home | firm-name | phone-menu", `phone: the bar is ${Math.round(pb.height)}px with Baywise, the firm's name (1.3.2) and ☰ only (${barShows.join(" | ")})`);
  const titleTop = await p.locator("main h2").first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
  check(titleTop < 320, `phone: Home's title starts ${titleTop}px down (it was 665)`);
  check((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "phone: Home is no wider than the screen");
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  // 1.3.2: the menu is the side menu, sliding in from the left: the saved time and Sign out on its first line, then
  // Home, the functions (each with an arrow that unfolds its pages), and Setup, the manual and the change log.
  // 1.3.3: and, on a phone, "What you can do on a phone" as its last line.
  const pmenu = p.getByTestId("side-menu");
  const items = (await pmenu.locator("[data-testid='menu-top'] button, [data-testid='home-button'], [data-testid='function-area'], [data-testid='menu-utilities'] button").allInnerTexts()).map((t) => t.replace(/^⌂\s*/u, "").replace(/[\d\s]+$/u, "").trim()).filter(Boolean);
  const menuBox = await pmenu.boundingBox();
  check(/^Sign out \| Home \| Acquisitions \| Asset Management \| Property Management \| Portfolio Management \| Dispositions \| Finance \| Library \| ⚙\s*Setup & Maintenance \| User manual \| Change log \| What you can do on a phone$/.test(items.join(" | ")) && (await pmenu.getByTestId("menu-top").getByTestId("saved-at").count()) === 0 && (await pmenu.getByTestId("function-fold").count()) === 7 && menuBox.x === 0 && menuBox.width <= 390 * 0.86 + 1, `phone menu, from the left: ${items.join(" | ")}`);
  await p.getByTestId("function-fold").nth(1).click(); // the arrow unfolds the pages; the name itself opens the function's home page
  await p.waitForTimeout(200);
  const g2 = p.getByRole("group", { name: "Asset Management" });
  check((await g2.getByRole("button").count()) === 11 && (await g2.getByTestId("tab-subgroup").count()) === 3, "phone menu: Asset Management opens to its 11 tabs in three groups");
  const tall = await g2.getByRole("button").evaluateAll((els) => els.every((e) => e.getBoundingClientRect().height >= 40));
  check(tall, "phone menu: every row is tall enough to tap (40px)");
  await g2.getByRole("button", { name: /^Current Leases/ }).click();
  await p.waitForTimeout(700);
  check(!(await p.getByTestId("function-area").first().isVisible()) && /Leases/.test(await p.locator("main").innerText()), "picking a tab closes the menu and opens the screen");
  check((await p.getByTestId("tab-group").count()) === 0 || !(await p.getByTestId("tab-group").first().isVisible()), "no tab buttons are left on the page");
  const t2 = await p.locator("main h2, main h3").first().evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
  check(t2 < 420, `phone: the Leases screen starts ${t2}px down (it was 1,186)`);
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  // 1.3.2: a function's name opens its home page and closes the menu.
  await p.getByTestId("function-area").nth(3).click();
  await p.waitForTimeout(600);
  check(!(await pmenu.isVisible()) && (await p.getByTestId("function-home").getAttribute("data-function")) === "Portfolio Management" && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "phone: a function's name opens its home page, closes the menu, and the page fits the screen");
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  if ((await p.getByRole("group", { name: "Portfolio Management" }).count()) === 0) await p.getByTestId("function-fold").nth(3).click();
  await p.getByRole("group", { name: "Portfolio Management" }).getByRole("button", { name: /^Portfolio Return/ }).click();
  await p.waitForTimeout(600);
  const ch = p.getByTestId("choose-portfolio");
  check((await ch.count()) === 1 && (await ch.getByTestId("choose-portfolio-option").evaluateAll((els) => els.every((e) => e.getBoundingClientRect().height >= 40))), "phone: Choose a portfolio, with full-size buttons");
  check((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "phone: it fits the screen");
  await p.getByTestId("phone-menu").click();
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(300);
  // 1.3.3, the phone rule: Setup is for a computer, so its Sample data menu is not shown on a phone.
  await p.waitForTimeout(400);
  const setupOnPhone = [await p.getByTestId("phone-only").first().isVisible().catch(() => false), await p.getByTestId("sample-data-menu").first().isVisible().catch(() => false), await p.evaluate(() => document.documentElement.scrollWidth)];
  check(setupOnPhone[0] && !setupOnPhone[1] && setupOnPhone[2] <= 390, `phone: Setup says it is for a computer, without the Sample data menu, and fits the screen (${setupOnPhone.join(", ")})`);
  check(errs.length === 0, `no page errors on a phone ${errs.slice(0, 2).join(" | ")}`);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})();
