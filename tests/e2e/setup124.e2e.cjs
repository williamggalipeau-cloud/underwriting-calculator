// 1.2.4 Playwright (user, 11/30): Setup is its own page with three sections;
// the ⋯ button is gone; Database and people, the backup and the restore are
// for administrators only; Sign out is always in reach; the "owner" role
// reads "Administrator". Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport, role = "owner") => {
  const ctx = await b.newContext({ viewport });
  // try: the map on Photos and map is a frame of another site, where this script may not use storage
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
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
  const S = process.env.E2E_SHOTS || "/tmp";
  const pageWidthOf = (p) => p.evaluate(() => document.documentElement.scrollWidth);

  // ── An administrator, on a computer ──
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  await FX.openTab(p, "Change log");
  await p.waitForTimeout(500);
  check(await shown(main.getByRole("heading", { name: "Change Log" })), "on the Change log to start with");
  check((await p.getByRole("button", { name: "More", exact: true }).count()) === 0 && (await p.getByTestId("more-menu").count()) === 0, "the ⋯ button is gone from the bar");
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(400);
  const page = main.getByTestId("setup-page");
  check((await shown(page)) && !(await shown(main.getByRole("heading", { name: "Change Log" }))) && (await p.getByTestId("setup-area").getAttribute("aria-pressed")) === "true", "Setup opens as its own page: the Change log is no longer underneath it");
  const heads = await page.locator("h3").allInnerTexts();
  // 1.2.10: an administrator of a firm has a fourth card, Chat (tests/e2e/chat1210.e2e.cjs covers it).
  const tabNames = (await page.getByTestId("setup-tabs").getByRole("tab").allInnerTexts()).join(" | ");
  // 1.3.1: the page is in tabs. Setup holds the two sections everyone has; People, Workflows, Chat and Firm are an Admin's.
  check(heads.length === 2 && /^Assets and portfolios/.test(heads[0]) && /^Uploads and records/.test(heads[1]) && tabNames === "Setup | People | Roles | Workflows | Chat | Firm", `the Setup tab's two sections, and an Admin's six tabs (${tabNames}): ${heads.map((h) => h.replace(/\s+/g, " ")).join(" | ")}`);
  const a1 = page.getByTestId("setup-assets"), a2 = page.getByTestId("setup-records"), a3 = page.getByTestId("setup-firm");
  check((await a1.getByRole("button", { name: "New asset" }).count()) === 1 && (await a1.getByRole("button", { name: "New Portfolio Setup" }).count()) === 1 && (await a1.getByLabel("Edit asset").count()) === 1 && (await a1.getByLabel("Edit portfolio").count()) === 1, "Assets and portfolios: New asset, New Portfolio Setup, Edit asset, Edit portfolio");
  check((await a2.getByRole("button").allInnerTexts()).join(" | ") === "Upload rent roll | Upload Yardi actuals | Import valuations | Record capital activity | New report", "Uploads and records: the five that open their tab");
  await FX.setupTab(p, "firm");
  check(/Admins only/.test(await a3.innerText()) && (await a3.getByRole("button", { name: /Database/ }).count()) === 1 && (await a3.getByRole("button", { name: "Download backup" }).count()) === 1 && (await a3.getByRole("button", { name: /Restore from backup/ }).count()) === 1 && /Replaces all of your firm's data/.test(await a3.innerText()), "Firm data and people, marked Administrators only: Database and people, Download backup, Restore from backup with its warning");
  check((await p.getByTestId("top-bar").boundingBox()).height <= 52, "the bar is still one row");
  await FX.setupTab(p, "setup");
  await page.screenshot({ path: S + "/setup124_computer.png" });
  // The buttons work from the page.
  await a1.getByRole("button", { name: "New Portfolio Setup" }).click();
  await p.waitForTimeout(500);
  check((await p.getByRole("dialog", { name: "New portfolio setup" }).count()) === 1, "New Portfolio Setup opens the setup window");
  await p.getByRole("dialog", { name: "New portfolio setup" }).getByRole("button", { name: /Cancel|Close/ }).first().click();
  await p.waitForTimeout(300);
  await a2.getByRole("button", { name: "Upload rent roll" }).click();
  await p.waitForTimeout(600);
  check((await main.getByTestId("setup-page").count()) === 0 && /Rent Roll/.test(await main.innerText()), "Upload rent roll opens the Rent Roll tab");
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(300);
  await FX.setupTab(p, "firm");
  const dl = p.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await a3.getByRole("button", { name: "Download backup" }).click();
  const file = await dl;
  check(!!file && /\.json$/.test(file.suggestedFilename()), `Download backup downloads the firm's data (${file?.suggestedFilename()})`);
  // The role's name on screen.
  await a3.getByRole("button", { name: /Database/ }).click();
  await p.waitForTimeout(700);
  const panel = await p.locator("body").innerText();
  check(/you're an Admin/.test(panel) && !/you're owner/.test(panel) && /Admin \(manage access, backups\)/.test(await p.locator('select:has(option[value="owner"])').innerText()), "the database panel calls the role Administrator (\"you're an administrator\"), and offers Administrator when adding a person");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  // Sign out is on the screen for everyone, without opening anything.
  // 1.3.2 (the user, 12/3): the saved time and Sign out sit in the top bar, beside Setup (they were under it, beside the picker).
  const so = p.getByTestId("top-bar").getByTestId("bar-buttons").getByTestId("sign-out");
  const soBox = await so.boundingBox(), logBox = await p.getByTestId("bar-buttons").getByRole("button", { name: "Change log" }).boundingBox(), barBox = await p.getByTestId("top-bar").boundingBox(), gearBox = await p.getByTestId("top-bar").getByTestId("setup-area").boundingBox(), homeBox = await p.getByRole("button", { name: "Baywise: go to Home" }).boundingBox(), firmBox = await p.getByTestId("firm-name").boundingBox(), firmWeight = await p.getByTestId("firm-name").evaluate((e) => Number(getComputedStyle(e).fontWeight)); const firmSize = await p.getByTestId("firm-name").evaluate((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)));
  check((await shown(so)) && (await so.innerText()) === "Sign out" && (await p.getByTestId("sign-out").count()) === 1 && (await p.getByTestId("picker-row").getByTestId("sign-out").count()) === 0 && !!logBox && !!gearBox && Math.abs((soBox.y + soBox.height / 2) - (gearBox.y + gearBox.height / 2)) <= 3 && logBox.x < soBox.x && barBox.x + barBox.width - (soBox.x + soBox.width) <= 16 && gearBox.x >= homeBox.x + homeBox.width && gearBox.x - (homeBox.x + homeBox.width) <= 24 && (await p.getByTestId("bar-buttons").getByTestId("setup-area").count()) === 0 && (await p.getByTestId("top-bar").getByTestId("saved-at").count()) === 0, "Sign out is the last button in the bar, on one line with Setup; Setup sits right after the logo (1.3.2.3) and the saved time has left the bar");
  check(!!firmBox && Math.abs((firmBox.x + firmBox.width / 2) - (barBox.x + barBox.width / 2)) <= 2 && firmWeight >= 700 && firmSize === 18 && firmBox.x > gearBox.x + gearBox.width && firmBox.x + firmBox.width < logBox.x, `the firm's name is in bold in the middle of the bar, clear of Setup and the buttons on the right (1.3.2.3; centre ${Math.round(firmBox.x + firmBox.width / 2)} of ${Math.round(barBox.width)}, weight ${firmWeight}, ${firmSize}px)`);
  // 1.3.2.3 (the user, 12/3): the firm's mark, right of its name: round, green and gold, with the firm's initials; nothing like the Baywise mark, and no blue.
  const mark = p.getByTestId("firm-name").getByTestId("firm-mark"), markBox = await mark.boundingBox(), nameBox = await p.getByTestId("firm-name").locator("span").first().boundingBox();
  const markFills = await mark.evaluate((e) => [...e.querySelectorAll("[fill],[stroke]")].flatMap((x) => [x.getAttribute("fill"), x.getAttribute("stroke")]).filter((c) => c && c !== "none"));
  check(!!markBox && markBox.x >= nameBox.x + nameBox.width && Math.abs(markBox.width - markBox.height) <= 1 && (await mark.getAttribute("data-initials")) === "MFI" && (await mark.innerHTML()).includes("circle") && markFills.length >= 3 && markFills.every((c) => ["#14532d", "#fbbf24"].includes(c)) && (await p.getByTestId("top-bar").getByTestId("logo-mark").count()) === 1, `the firm's mark sits right of its name: a round seal in green and gold with the firm's initials (${await mark.getAttribute("data-initials")}; ${[...new Set(markFills)].join(", ")})`);
  // 1.3.2.3 (the user, 12/3): pointing at Setup opens a box that says how Setup works; it closes when the pointer leaves.
  const help = p.getByTestId("setup-help");
  const helpOff = !(await help.isVisible());
  await p.getByTestId("top-bar").getByTestId("setup-area").hover();
  await p.waitForTimeout(400);
  const helpText = (await help.innerText()).replace(/\s+/g, " "), helpBox = await help.boundingBox();
  check(helpOff && (await help.isVisible()) && /^Setup & Maintenance/.test(helpText) && /Assets and portfolios:/.test(helpText) && /Uploads and records:/.test(helpText) && /Roles:/.test(helpText) && /Admins only/.test(helpText) && /Click to open/.test(helpText) && helpBox.y >= gearBox.y + gearBox.height && helpBox.x >= 0 && helpBox.x + helpBox.width <= 1440 && (await p.getByTestId("top-bar").getByTestId("setup-area").getAttribute("title")) === null && (await p.getByTestId("top-bar").getByTestId("setup-area").getAttribute("aria-describedby")) === "setup-help", `pointing at Setup opens a box under it that says how Setup works, with the Admins' line for an Admin (${helpText.slice(0, 60)}…)`);
  await p.mouse.move(900, 600);
  await p.waitForTimeout(400);
  check(!(await help.isVisible()), "the box closes when the pointer leaves Setup");
  check(errs.length === 0, `administrator: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── An editor: no firm data section ──
  ({ p, errs, ctx } = await open(b, { width: 1440, height: 1000 }, "editor"));
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(400);
  const pe = p.locator("main").getByTestId("setup-page");
  check((await pe.locator("h3").count()) === 2 && (await pe.getByTestId("setup-firm").count()) === 0, "an editor sees two sections: no Firm data");
  check((await pe.getByTestId("setup-tabs").getByRole("tab").allInnerTexts()).join(" | ") === "Setup | Roles", "and two tabs: Setup and Roles");
  check((await p.getByRole("button", { name: /Database and people|Download backup|Restore from backup|Sample data/ }).count()) === 0, "and none of its buttons anywhere on the screen");
  check(await shown(pe.getByTestId("setup-not-admin")), "with a line saying the firm's administrators look after those");
  check((await pe.getByRole("button", { name: "New asset" }).isEnabled()) && (await shown(p.getByTestId("top-bar").getByTestId("sign-out"))), "an editor can still add an asset, and sign out");
  check(errs.length === 0, `editor: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── A viewer ──
  ({ p, errs, ctx } = await open(b, { width: 1440, height: 1000 }, "viewer"));
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(400);
  check((await p.locator("main").getByTestId("setup-firm").count()) === 0 && (await p.getByRole("button", { name: /Download backup|Restore from backup|Database and people/ }).count()) === 0 && (await shown(p.getByTestId("top-bar").getByTestId("sign-out"))), "a viewer has no firm data functions either, and can sign out");
  await ctx.close();

  // ── A phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  check((await shown(p.getByTestId("sign-out-menu"))) && !(await shown(p.getByTestId("sign-out"))), "phone: Sign out is in the menu");
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(500);
  const pp = p.locator("main").getByTestId("setup-page");
  check((await shown(pp)) && !(await shown(p.getByTestId("setup-area"))) && (await pageWidthOf(p)) <= 390, `phone: Setup opens as a page, the menu closes, and it fits the screen (${await pageWidthOf(p)})`);
  const small = await pp.getByRole("button").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.textContent));
  check(small.length === 0, `phone: every button is at least 40 pixels tall ${small.join(", ")}`);
  await pp.screenshot({ path: S + "/setup124_phone.png" });
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
