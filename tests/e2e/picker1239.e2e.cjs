// 1.2.39, the last part of design step 3 and the user's notes of 12/3: one asset picker (All assets in the list at the
// top, no second switch), a start block on empty pages, the SNDA list as cards on a phone, the labels Ask Baywise and
// "Working on:" (Portfolio Picker until 1.3.3), Home naming All portfolios, the market check's source, and the mix at the bottom of Portfolio Summary.
// Supabase is mocked; the firm holds the fictional market export in docs/sample-market.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const fs = require("fs"), path = require("path"), R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const M = j(R + "/lib/market.js"), { parseCSV } = j(R + "/lib/fundTerms.js");
// The firm holds the fictional market export in docs/sample-market, with one asset tagged to its first submarket.
const firmData = () => {
  const data = FX.workspaceData();
  const grid = parseCSV(fs.readFileSync(R + "/docs/sample-market/submarket-stats-sample.csv", "utf8"));
  const market = M.importMarket(M.EMPTY_MARKET, grid, M.detectMarketMapping(grid), { source: "sample.csv", sourceDate: "2026-10-15" }).market;
  data.comps = { ...data.comps, market };
  data.deals = data.deals.map((d) => (d.id === "sample-deal-2" ? { ...d, inputs: { ...d.inputs, submarketId: market.submarkets[0].id } } : d));
  return data;
};
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const session = (user) => ({ access_token: `${b64({ alg: "HS256" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user });
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const PHONE = { width: 390, height: 844 }, WIDE = { width: 1280, height: 900 };

// user: null (signed out) or the signed-in person; member: whether their email is in the firm.
const open = async (b, { viewport = PHONE, user = null, member = true, url = FX.BASE_URL } = {}) => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: firmData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  const seen = { authorize: [], logout: 0 };
  if (user) await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); sessionStorage.setItem("seeded", "1"); } window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(session(user)));
  const DB = require("./mockFirm.cjs").mockFirm(ws);
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    if (u.includes("/auth/v1/authorize")) { seen.authorize.push(u); return r.fulfill({ status: 200, contentType: "text/html", body: "<html><body><h1 id='provider'>The provider's own sign-in page</h1></body></html>" }); }
    if (u.includes("/auth/v1/logout")) { seen.logout++; return r.fulfill({ status: 204, body: "" }); }
    if (u.includes("/auth/v1/user")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user ?? {}) });
    if (u.includes("/workspace_members") && !member) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (!member && u.includes("/rest/v1/workspaces")) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: user?.email ?? "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(4000);
  return { p, errs, ctx, seen };
};
const phoneTab = async (p, name) => { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300); await FX.openTab(p, name); };
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  const user = { id: "u1", email: "t@example.com", app_metadata: { provider: "email", providers: ["email"] }, identities: [{ provider: "email" }] };
  for (const [vp, name] of [[PHONE, "a phone"], [WIDE, "a computer"]]) {
    const { p, errs, ctx } = await open(b, { viewport: vp, user });
    await FX.saveLoadUpgrade(p);
    const tab = async (t) => { if (vp === PHONE) await phoneTab(p, t); else await FX.openTab(p, t); await p.waitForTimeout(1500); };
    const main = p.locator("main");
    const picker = p.locator("#asset-picker");

    // ── Labels and Home ──
    check((await p.getByTestId("chat-label").innerText()).trim() === "Ask Baywise" && await p.getByTestId("chat-label").isVisible() && (await p.getByTestId("chat-prompt").innerText()).trim() === "Ask a question or say what you want to do", `${name}: the chat box is labelled Ask Baywise, with its hint`);
    check((await p.getByTestId("picker-label").innerText()).trim() === "Working on:" && await p.getByTestId("picker-label").isVisible() && (await p.getByLabel("Working on", { exact: true }).count()) === 1, `${name}: the portfolio list is labelled "Working on:", in view`);
    if (vp === PHONE) check(await noSideScroll(p), "the two labels fit a phone: nothing runs off the side");
    await p.getByTestId("working-on").selectOption(""); await p.waitForTimeout(800);
    const lede = (await p.getByTestId("home-lede").innerText()).trim();
    check(lede === "Executive Dashboard · All portfolios", `${name}: Home says All portfolios when that is chosen ("${lede}")`);
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/labels1239-${vp === PHONE ? "phone" : "wide"}.png` });

    // ── One asset picker: Leases ──
    await tab("Current Leases");
    const first = await picker.locator("option").first();
    check((await first.getAttribute("value")) === "all" && /^All assets/.test(await first.innerText()) && (await picker.inputValue()) !== "all", `${name}, Leases: All assets is the first choice of the asset list, and the page opens on an asset ("${(await first.innerText()).trim()}")`);
    const assetName = (await picker.locator("option:checked").innerText()).trim();
    const sl = main.getByTestId("leases-showing");
    check((await sl.getAttribute("data-all")) === "false" && (await sl.innerText()).includes(assetName) && /Choose All assets in the list above/.test(await sl.innerText()) && (await main.getByRole("button", { name: /Whole fund/ }).count()) === 0, `${name}, Leases: no second switch; the page says it shows ${assetName}`);
    const oneCount = (await main.getByTestId("leases-answer-count").innerText()).trim();
    await FX.allAssets(p);
    const allCount = (await main.getByTestId("leases-answer-count").innerText()).trim();
    check((await sl.getAttribute("data-all")) === "true" && /^Showing all \d+ assets?\./.test((await sl.innerText()).trim()) && parseInt(allCount, 10) >= parseInt(oneCount, 10), `${name}, Leases: All assets shows the whole portfolio (${oneCount} then ${allCount}; "${(await sl.innerText()).trim().slice(0, 40)}")`);
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/picker1239-${vp === PHONE ? "phone" : "wide"}.png` });
    // The choice carries to the next page that has it, and choosing an asset leaves it.
    await tab("Tenant Credit");
    check((await picker.inputValue()) === "all" && (await main.getByTestId("credit-showing").getAttribute("data-all")) === "true" && (await main.getByRole("button", { name: "All assets", exact: true }).count()) === 0, `${name}, Tenant Credit: still on All assets, with no switch of its own`);
    await FX.oneAsset(p);
    check((await picker.inputValue()) !== "all" && (await main.getByTestId("credit-showing").getAttribute("data-all")) === "false", `${name}, Tenant Credit: choosing an asset leaves All assets`);
    await tab("Property Taxes");
    check((await main.getByTestId("pm-showing").getAttribute("data-all")) === "false" && (await picker.locator("option").first().getAttribute("value")) === "all", `${name}, Property Taxes: the same list and line`);
    await tab("Active Leasing");
    check((await picker.locator("option").first().getAttribute("value")) === "all" && (await main.getByTestId("leasing-showing").count()) === 1 && (await p.getByTestId("leasing-scope-asset").count()) === 0, `${name}, Active Leasing: the same list and line, with no second switch`);
    await tab("Debt");
    check((await picker.locator('option[value="all"]').count()) === 0, `${name}, Debt: a page for one asset has no All assets choice`);

    // ── The SNDA list ──
    await tab("Current Leases");
    await main.getByRole("tab", { name: "SNDAs" }).click(); await p.waitForTimeout(600);
    const row = main.getByTestId("snda-row").first();
    if (await row.count()) {
      const disp = await main.getByTestId("snda-table").locator("thead").evaluate((el) => getComputedStyle(el).display);
      const titleSize = await row.locator('td[data-card="title"]').evaluate((el) => getComputedStyle(el).fontSize);
      check(vp === PHONE ? disp === "none" && titleSize === "15px" && await noSideScroll(p) : disp !== "none", `${name}, SNDAs: ${vp === PHONE ? "a card per lease, the tenant as its title, nothing off the side" : "the table as before"}`);
      if (vp === PHONE) { await row.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/snda1239-phone.png` }); }
    } else check(false, `${name}, SNDAs: no row to check`);

    // ── Valuation: the market check's source ──
    await tab("Valuation");
    const src = main.getByTestId("valuation-market-source");
    const texts = (await src.allInnerTexts()).map((x) => x.trim());
    check(texts.length > 0 && texts.some((x) => /^sample\.csv · 10\/15\/2026$/.test(x)) && texts.every((x) => x === "—" || x === "No source noted" || /·/.test(x)), `${name}, Valuation: the market check names its source and date (${texts.slice(0, 3).join(" | ")})`);

    // ── Portfolio Summary: the mix at the bottom ──
    await p.getByTestId("working-on").selectOption({ index: 1 }); await p.waitForTimeout(800);
    await tab("Portfolio Summary");
    const y = async (id) => (await main.getByTestId(id).first().boundingBox())?.y ?? null;
    const [yt, ym, yl] = [await y("fs-terms"), await y("fs-mix-box"), await y("fs-links")];
    check(ym != null && yt < ym && ym < yl, `${name}, Portfolio Summary: the office and industrial mix is below the key terms, just above the links`);
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── Empty pages: a firm with nothing in the pipeline or the library ──
  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);
    const main = p.locator("main");
    await phoneTab(p, "Market Data");
    // 1.3.3: starting work is for a computer; a phone shows the empty page without its buttons.
    await FX.onComputer(p, async () => { await main.getByRole("button", { name: "Add submarket" }).click(); await p.waitForTimeout(500); });
    const me = main.getByTestId("market-empty");
    check((await me.count()) === 1 && (await main.getByTestId("market-empty-title").innerText()).trim() === "No statistics yet" && !(await me.getByRole("button", { name: "Add quarter" }).first().isVisible().catch(() => false)), "Market Data, a submarket with no quarter: a title and a plain line (Add quarter is for a computer, 1.3.3)");
    check(!(await me.getByRole("button", { name: "Add quarter" }).isVisible()), "on a phone the empty page keeps its title and line; its button is for a computer (1.3.3)");
    await FX.onComputer(p, async () => { await me.getByRole("button", { name: "Add quarter" }).click(); await p.waitForTimeout(500); });
    check((await main.getByTestId("market-row").count()) === 1 && (await main.getByTestId("market-empty").count()) === 0, "Add quarter starts the work on that page");
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/empty1239-phone.png` });
    check(errs.length === 0, `empty pages: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
