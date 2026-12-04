// 1.2.14 Playwright (user, 12/1): upload from a data service, on Market Data, which now sits in the Library. Files in
// the layout of Green Street's downloads (made-up figures, written here each run) are chosen together; the app says what
// each holds, pairs the firm's submarkets with the service's markets, keeps the matched markets' figures with the firm,
// and the Return Stress Testing table and the source data export use them. Checked against the app's own functions and on what
// is saved. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const fs = require("fs");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const S = j(FX.R + "/lib/stressSigma.js"), DS = j(FX.R + "/lib/dataService.js"), SD = j(FX.R + "/lib/sampleDataService.js"), SMK = j(FX.R + "/lib/sampleMarket.js"), X = j(FX.R + "/lib/xlsx.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const TODAY = require("./clock.cjs").TODAY;

// The firm: the fixture's assets with the sample submarkets (no data service yet, unless `held`).
const firm = (held) => {
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  const mk = SMK.sampleMarket(data.deals, { todayISO: TODAY });
  let market = { submarkets: mk.submarkets, stats: mk.stats, mapping: null };
  if (held) market = SD.withSampleService(market, { todayISO: TODAY });
  data.comps = { ...data.comps, market };
  data.deals = data.deals.map((d) => (mk.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: mk.tags[d.id] } } : d));
  return data;
};
const open = async (b, { role = "owner", viewport = { width: 1280, height: 900 }, held = false } = {}) => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: firm(held), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, acceptDownloads: true });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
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
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ws };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, " ").trim();
const xlsx = async (sheets) => Buffer.from(await (await X.writeXlsxBook(sheets)).arrayBuffer());
const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

(async () => {
  const b = await chromium.launch();
  try {
    // ── 1. Three files chosen together: a history download, a sales comps download, and a file that is neither ──
    const { p, errs, ws } = await open(b);
    const market0 = ws.data.comps.market, parsed = SD.sampleServiceParsed(market0, { todayISO: TODAY });
    const sales = [{ name: "Sales Comps Transactions", rows: [["Sales Comps"], ["Date Download: November 20, 2026"], ["Property Name", "Street Address", "City", "State", "Market", "Submarket", "Size", "Sale Date", "Sale Price"],
      ["Made-up One", "1 A St", "Las Vegas", "NV", "Las Vegas", "North", 40000, 46000, 5.1], ["Made-up Two", "2 B St", "Kent", "WA", "Kent", "", 52000, 46001, 6.2], ["Made-up Three", "3 C St", "Nowhere", "ZZ", "Elsewhere", "", 30000, 46002, 7.3]] }];
    await tab(p, "Market Data");
    check((await p.getByRole("group", { name: "Library" }).getByRole("button", { name: "Market Data" }).count()) === 1, "Market Data is opened from the Library");
    const card = p.getByTestId("data-service");
    await card.scrollIntoViewIfNeeded();
    check((await card.getByTestId("service-held").count()) === 0 && (await card.getByTestId("service-panel").count()) === 0, "before any upload: the card, with nothing held");
    await card.getByTestId("service-file").setInputFiles([
      { name: SD.SAMPLE_SERVICE_FILE, mimeType: mime, buffer: await xlsx(SD.sampleServiceWorkbook(parsed)) },
      { name: "GreenStreet-Data-2026-11-20-USA.xlsx", mimeType: mime, buffer: await xlsx(sales) },
      { name: "something-else.xlsx", mimeType: mime, buffer: await xlsx([{ name: "Sheet1", rows: [["A", "B"], [1, 2]] }]) },
    ]);
    const panel = card.getByTestId("service-panel");
    await panel.waitFor({ timeout: 15000 });
    check((await txt(panel.getByTestId("service-what"))) === `${SD.SAMPLE_SERVICE} · as of 9/30/2026` && /2 more files waiting/.test(await txt(panel)), "the first file is recognised: its service and its \"as of\" date, with two more waiting");
    const items = await panel.getByTestId("service-item").allInnerTexts();
    check(items.length === 6 && /NOI growth[\s\S]*9 markets · yearly/.test(items[4]) && /Cap rates[\s\S]*9 markets · every quarter, 2005 to 2026 · and 4 forecast quarters, kept apart[\s\S]*22 years/.test(items[0]) && /Market grades[\s\S]*9 rows/.test(items[5]), "what it holds is listed (with the NOI growth series the sample file carries since 1.3.3.5.2): each series with its years and its forecasts kept apart, and the grades");
    const picks = await panel.getByTestId("service-match").locator("select").evaluateAll((els) => els.map((e) => e.value));
    check(picks.length === 9 && picks.every(Boolean) && picks[0] === "Las Vegas" && /9 of 9 matched to a market in this file/.test(await txt(panel.getByTestId("service-matched"))), "all nine sample submarkets are paired with the service's market by name");
    await panel.getByLabel("Market for Everett Small Bay (fictional)").selectOption("");
    check(/8 of 9 matched to a market in this file/.test(await txt(panel.getByTestId("service-matched"))), "the person can change a pairing: one set to Not matched");
    await panel.getByTestId("service-item").nth(5).locator("input").uncheck();
    await panel.getByTestId("service-import").click();
    await p.waitForTimeout(600);
    check(/Green Street · as of 11\/20\/2026/.test(await txt(panel.getByTestId("service-what"))) && /Sales comps[\s\S]*3 rows/.test(await txt(panel.getByTestId("service-item").first())) && /1 more file waiting/.test(await txt(panel)), "the second file opens by itself: a Green Street sales comps download, three rows");
    check((await panel.getByTestId("service-kept-match").count()) === 6 && /2 of 9 matched to a market in this file/.test(await txt(panel.getByTestId("service-matched"))), "the six submarkets whose market is not in the sales file keep their match, and the screen says so");
    await panel.getByTestId("service-import").click();
    await p.waitForTimeout(800);
    check((await card.getByTestId("service-panel").count()) === 0 && /"something-else\.xlsx" is not a file Baywise recognises/.test(await txt(card.getByTestId("service-msg"))), "the third file is not recognised, and the screen says so instead of guessing");
    const held = await card.getByTestId("service-held-file").allInnerTexts();
    const what = await txt(card.getByTestId("service-held-what"));
    check(held.length === 2 && held[0].includes(SD.SAMPLE_SERVICE_FILE) && /brought in .* by t@example\.com/.test(held[0].replace(/\s+/g, " ")) && /Cap rates \(8 markets\)/.test(what) && /Sales comps \(2 of 3 rows\)/.test(what) && !/Market grades/.test(what),
      "held from data services: both files with who brought them in; eight markets' series; two of the three sales (the matched markets'); the unticked grades left out");

    // ── 2. Saved with the firm, and nowhere else ──
    await p.waitForTimeout(22000);
    const sv = ws.data.comps?.market?.services ?? {};
    const expect = DS.importServiceFile(market0, await DS.readServiceFile((await xlsx(SD.sampleServiceWorkbook(parsed))).buffer, SD.SAMPLE_SERVICE_FILE, { today: TODAY }), { ...DS.suggestMatches(market0.submarkets, parsed.markets), "sample-sm-everett": "" }, { pick: new Set(DS.describeFile(parsed).slice(0, 5).map((i) => i.id)) });
    check((sv.files ?? []).length === 2 && JSON.stringify(sv.series) === JSON.stringify(DS.servicesOf(expect).series) && Object.values(sv.mapping).filter(Boolean).length === 8 && sv.tables?.sales?.rows.length === 2 && !sv.tables?.marketGrades,
      "what is saved with the firm's Market Data is what the import function gives: the series for the eight matched markets, the pairings, and the matched markets' sales");
    check(JSON.stringify(ws.data.comps.market.stats) === JSON.stringify(market0.stats), "the firm's own quarterly figures are unchanged");

    // ── 3. The Return Stress Testing table uses the service's market ──
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const sig = p.getByTestId("stress-sigma");
    const vol = S.volatility(ws.data.comps.market, "sample-sm-las-vegas");
    const row = (name) => sig.getByTestId("vol-row").filter({ hasText: name });
    for (const k of ["vacancyDelta", "rentEscDelta", "exitCapDelta"]) check(Number(await sig.getByLabel(`${S.FACTOR_LABELS[k]} volatility`).inputValue()) === Math.round(vol.vol[k] * 100) / 100 && (await txt(row(S.FACTOR_LABELS[k]))).includes(vol.source[k]) && vol.rungs[k][0].rung === "service",
      `${S.FACTOR_LABELS[k]}: measured from the service's market (${vol.source[k]})`);
    check(/worked out from supply and demand/.test(await txt(row("Vacancy"))), "vacancy says it is worked out from supply and demand");

    // ── 4. The source data export carries the service's figures ──
    await tab(p, "Market Data");
    const hist = p.getByTestId("market-history");
    await hist.scrollIntoViewIfNeeded();
    await hist.getByTestId("history-see").click();
    check(/8 markets, as of 11\/20\/2026|8 markets, as of 9\/30\/2026/.test(await txt(hist.getByTestId("history-services"))), "the source data panel counts the data service's markets");
    const [dl] = await Promise.all([p.waitForEvent("download"), hist.getByTestId("history-export").click()]);
    const buf = fs.readFileSync(await dl.path()), grid = await X.readXlsxGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    const i0 = grid.findIndex((r) => r[0] === `${SD.SAMPLE_SERVICE}: Las Vegas: Exit cap rate`), sdRow = grid.slice(i0).find((r) => r[0] === "One standard deviation");
    check(i0 > 0 && grid[i0 + 1][1] === SD.SAMPLE_SERVICE_FILE && Math.abs(Number(sdRow[2]) - vol.vol.exitCapDelta) < 1e-9 && !grid.some((r) => /: Everett: /.test(r[0] ?? "")), "the Excel file has the matched market's cap rates as received and a standard deviation equal to the screen's; the unmatched market is not in it");

    // ── 5. Removing a file takes its figures out ──
    const card2 = p.getByTestId("data-service");
    await card2.getByTestId("service-held-file").first().getByRole("button", { name: "Remove" }).click();
    await p.waitForTimeout(500);
    check((await card2.getByTestId("service-held-file").count()) === 1 && !/Cap rates \(/.test(await txt(card2.getByTestId("service-held-what"))) && /Sales comps \(/.test(await txt(card2.getByTestId("service-held-what"))), "removing the history file leaves the sales comps file and takes the series out");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();

    // ── 6. A person who can only read; and a phone ──
    const r6 = await open(b, { role: "viewer", held: true, viewport: { width: 390, height: 844 } });
    await tab(r6.p, "Market Data");
    const c6 = r6.p.getByTestId("data-service");
    await c6.scrollIntoViewIfNeeded();
    check((await c6.getByTestId("service-file").count()) === 0 && (await c6.getByTestId("service-held-file").count()) === 1 && (await c6.getByRole("button", { name: "Remove" }).count()) === 0, "a person who can only read sees what is held, with no upload and no Remove");
    check((await r6.p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "on a phone the page does not scroll sideways");
    check(r6.errs.length === 0, `no page errors (${r6.errs.join(" | ")})`);
    await r6.p.context().close();
  } catch (e) { check(false, `suite error: ${e.stack || e.message}`); }
  await b.close();
  console.log(`data1214.e2e: ${fails ? fails + " failed" : "all passed"}`);
  process.exit(fails ? 1 : 0);
})();
