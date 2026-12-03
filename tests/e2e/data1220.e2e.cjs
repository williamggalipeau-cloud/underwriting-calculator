const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const S = j(FX.R + "/lib/stressSigma.js"), SC = j(FX.R + "/lib/serviceComps.js"), DS = j(FX.R + "/lib/dataService.js"), SD = j(FX.R + "/lib/sampleDataService.js"), ST = j(FX.R + "/lib/serviceStore.js");
const SP = j(FX.R + "/lib/samplePortfolio.js"), V = j(FX.R + "/lib/valuations.js"), F = j(FX.R + "/lib/format.js");
const { DEFAULT_FUND_TERMS } = j(FX.R + "/lib/fundTerms.js");
const SMK = j(FX.R + "/lib/sampleMarket.js"), SPL = j(FX.R + "/lib/samplePipeline.js"), Q = j(FX.R + "/lib/quickUnderwrite.js"), PL = j(FX.R + "/lib/pipeline.js");
const { DEFAULT_INPUTS } = j(FX.R + "/lib/defaultInputs.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null, lastDB = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = SP.SAMPLE_FUND_NAME;
const TODAY = new Date().toLocaleDateString("en-CA");
const LABEL = { vacancyDelta: "Higher Unit Vacancy", rentEscDelta: "Lower Rent Increases", rateDelta: "Interest Rate Rise", exitCapDelta: "Exit Cap Rate Expansion", opexDelta: "Operating Expense Overrun", constructionDelta: "Construction / TI Overrun" };

const open = async (b, { viewport = { width: 1280, height: 900 }, noServiceTable = false, underwriter = false } = {}) => {
  saved = null;
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  // The sample submarkets with the made-up data service (matched markets only, as a firm's settings hold it) …
  const mk = SMK.sampleMarket(data.deals, { todayISO: TODAY });
  data.comps = { ...data.comps, market: SD.withSampleService({ submarkets: mk.submarkets, stats: mk.stats, mapping: null }, { todayISO: TODAY }) };
  data.deals = data.deals.map((d) => (mk.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: mk.tags[d.id] } } : d));
  // … and the sample pipeline deals, one of them screened (its zip code on the deal, as pipelineToDeal gives it).
  const rows = SPL.samplePipelineDeals(TODAY);
  const row = rows.find((r) => r.id === "sample-pl-2");
  const quick = { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row), acquisitionDate: row.expectedClose };
  const uw = { id: "sample-uw-sample-pl-2", linked: true, pipelineId: row.id, quick, inputs: Q.toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: row.name, address: row.address, city: row.city, state: row.state, zip: row.zip, squareFootage: row.sf, fundName: "", units: [] }) };
  data.deals.push(uw);
  data.pipeline = { mappings: {}, deals: rows.map((r) => (r.id === row.id ? { ...r, underwritings: [{ fund: FUND, dealId: uw.id, at: TODAY }] } : r)) };
  if (underwriter) data.activeDealId = uw.id;
  const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, acceptDownloads: true });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; }, noServiceTable }); lastDB = DB;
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
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, ws };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
// Save what is unsaved. The button can go between being seen and being pressed when the app has just saved by itself.
const save = async (p) => { await p.waitForTimeout(400); await p.getByTestId("save-button").click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(1000); };
const text = async (loc) => (await loc.innerText()).replace(/\s+/g, " ").trim();
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();

  // ── The database script has been run: every market kept ──
  {
    const { p, errs, ws } = await open(b);
    const DB = lastDB;
    await p.waitForTimeout(1500);
    // The sample service is kept whole by itself (sample data version 31), with the sample pipeline deals' markets.
    const names = [...new Set(DB.service.rows.map((r) => r.file))];
    const meta = DB.service.rows.find((r) => r.part === "meta")?.data;
    check(names.join() === SD.SAMPLE_SERVICE_FILE && meta && Object.keys(SD.SAMPLE_EXTRA_MARKETS).every((m) => meta.markets.includes(m)) && DB.service.calls.length >= 1 && DB.service.calls[0].fresh === true, `with no click, the sample data service is kept whole (${DB.service.rows.length} parts), with the sample pipeline deals' markets`);
    const d = sd(ws);
    await tab(p, "Market Data");
    const card = p.getByTestId("data-service");
    await card.getByTestId("service-whole").waitFor({ timeout: 15000 });
    check(/1 file kept whole, every market/.test(await text(card.getByTestId("service-whole"))) && (await text(card.getByTestId("service-whole-file").first())) === "Every market kept" && (await card.getByTestId("service-not-set-up").count()) === 0, "Market Data says the file is kept whole, every market");
    const rows = card.getByTestId("service-match-later");
    const market0 = d.comps.market, nSubs = market0.submarkets.length;
    check((await rows.count()) === nSubs && (await rows.first().locator("select option").count()) >= Object.keys(SD.SAMPLE_EXTRA_MARKETS).length + 2, `each of your ${nSubs} submarkets can be matched at any time, to any market in the files held`);
    // The Risk Report: exit cap rates against the market.
    await tab(p, /^Reports/);
    const rp = p.locator("main").getByTestId("reports");
    await rp.getByTestId("report-kind").selectOption("risk"); await p.waitForTimeout(2500);
    const sec = rp.getByTestId("risk-exit-cap");
    const fundDeals = d.deals.filter((x) => x.inputs.fundName?.trim() === FUND);
    const got = await sec.getByTestId("exit-cap-row").allInnerTexts();
    // The report covers the assets held at its quarter end: the same check on those the report lists.
    const exp = SC.exitCapRows(d.comps.market, fundDeals).filter((x) => got.some((t) => t.includes(x.name)));
    check((await sec.count()) === 1 && exp.length > 0 && got.length === exp.length && got.every((t, i) => t.includes(exp[i].name) && t.includes(`${exp[i].exitPct.toFixed(2)}%`) && t.includes(`${exp[i].marketPct.toFixed(2)}%`)) && (await text(sec.getByTestId("exit-cap-source"))) === exp[0].source, `Risk Report: every asset's exit cap rate beside its market's, with the source (${exp.length} assets; ${exp[0]?.source})`);
    const levels = await sec.getByTestId("exit-cap-row").evaluateAll((els) => els.map((e) => e.getAttribute("data-level")).join());
    check(levels === exp.map((x) => x.level).join(), `each is marked as the check gives (${levels})`);
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);

    // Remove the service's data (an owner).
    await tab(p, "Market Data");
    await card.getByTestId("service-remove-button").first().click(); await p.waitForTimeout(1200);
    await save(p);
    const after = sd(ws).comps.market;
    check(!after.services && after.submarkets.length === nSubs && DB.service.rows.length === 0 && DB.service.removed.length === 1 && (await card.getByTestId("service-held").count()) === 0, "Remove takes every file, figure and match of the service out, in the firm's data and in the files held; your submarkets stay");
    await p.context().close();
  }

  // ── The script has not been run: matched markets only, and the screen says what to do ──
  {
    const { p, errs } = await open(b, { noServiceTable: true });
    const DB = lastDB;
    await tab(p, "Market Data");
    const card = p.getByTestId("data-service");
    await card.getByTestId("service-not-set-up").waitFor({ timeout: 15000 });
    check(/release_1_2_20\.sql/.test(await text(card.getByTestId("service-not-set-up"))) && (await card.getByTestId("service-whole").count()) === 0 && DB.service.rows.length === 0 && (await card.getByTestId("service-held").count()) === 1, "before the database script is run: figures for matched markets as before, and a note naming the script");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── The Underwriter: a deal in a market new to the firm ──
  {
    const { p, errs, ws } = await open(b, { underwriter: true });
    await p.waitForTimeout(1500);
    await tab(p, "Underwriter");
    const box = p.getByTestId("uw-market");
    await box.waitFor({ timeout: 15000 });
    check((await box.getByTestId("uw-submarket").inputValue()) === "" && (await box.getByTestId("uw-zip").inputValue()) === SPL.SAMPLE_PIPELINE_ZIPS["sample-pl-2"] && (await p.getByTestId("service-view").count()) === 0, "the Underwriter has a Market box: no submarket yet, the deal's zip code, and no market view yet");
    await box.getByTestId("uw-submarket").selectOption("__new__");
    await box.getByTestId("uw-submarket-new").fill("Boise Airport");
    await box.getByTestId("uw-submarket-add").click(); await p.waitForTimeout(600);
    const sug = box.getByTestId("uw-suggest");
    check((await sug.count()) === 1 && /Boise Airport is not matched yet\. Suggested: Boise in /.test(await text(sug)) && (await text(box.getByTestId("uw-suggest-yes"))) === "Yes, use Boise" && (await p.getByTestId("service-view").count()) === 0, "a submarket new to the firm is added and the service's market is suggested by name; nothing is used yet");
    await box.getByTestId("uw-suggest-yes").click(); await p.waitForTimeout(1200);
    check(/Matched to Boise in /.test(await text(box.getByTestId("uw-matched"))) && /brought in from the 1 file held/.test(await text(box.getByTestId("uw-market-msg"))), "after a yes, Boise's figures are brought in from the file held, with no upload");
    const view = p.getByTestId("service-view");
    await save(p);
    const d = sd(ws), m = d.comps.market, sm = m.submarkets.find((x) => x.name === "Boise Airport"), deal = d.deals.find((x) => x.id === "sample-uw-sample-pl-2");
    const v = sm ? SC.marketView(m, { submarketId: sm.id, zip: deal.inputs.zip }, { exitCapPct: deal.inputs.exitCapRatePct, rentGrowthPct: deal.inputs.annualRentEscalationPct }) : null;
    check(!!sm && sm.metro === "Boise, ID" && DS.servicesOf(m).mapping[sm.id] === "Boise" && deal.inputs.submarketId === sm.id && deal.inputs.zip === "83705" && Object.keys(DS.servicesOf(m).series.capRate).includes("Boise"), "what is saved: the new submarket on Market Data, matched to Boise, on the deal, with Boise's history in the firm's data");
    const vt = await text(view);
    check((await view.count()) === 1 && v && vt.includes(`${v.cap.marketPct.toFixed(2)}%`) && vt.includes(`${v.cap.zipPct.toFixed(2)}%`) && vt.includes(v.marketGrade.grade) && (await text(view.getByTestId("service-source"))) === SC.serviceSource(m), `the market view shows on the Underwriter, with its source (${SC.serviceSource(m)})`);
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── Return Stress Testing: Reset all (on a computer since 1.3.3: a phone views, and does not move the factors) ──
  {
    const { p, errs } = await open(b);
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const all = p.getByTestId("stress-reset-all"), one = p.getByTestId("stress-reset");
    check((await all.isDisabled()) && (await one.isDisabled()) && (await text(all)) === "Reset all", "Reset all sits beside Reset; both are off until something is changed");
    const row = p.locator("div", { has: p.locator('> div.flex.items-center.gap-4:has-text("Interest Rate Rise")') }).last();
    await row.locator("input[type=number]").fill("200"); await p.waitForTimeout(300);
    const volBox = p.getByTestId("stress-sigma").getByLabel(`${S.FACTOR_LABELS.vacancyDelta} volatility`), vol0 = await volBox.inputValue();
    await volBox.fill("3.25"); await p.waitForTimeout(300);
    const ra = p.getByTestId("stress-risk-adjusted");
    await ra.getByTestId("ra-sharpe").waitFor({ timeout: 30000 });
    const rf0 = await ra.getByLabel("Risk-free rate").inputValue();
    await ra.getByLabel("Risk-free rate").fill("1"); await p.waitForTimeout(300);
    await one.click(); await p.waitForTimeout(300);
    check((await row.locator("input[type=number]").inputValue()) === "0" && (await volBox.inputValue()) === "3.25" && (await ra.getByLabel("Risk-free rate").inputValue()) === "1" && !(await all.isDisabled()), "Reset puts the factors back and leaves the typed standard deviation and rate");
    await all.click(); await p.waitForTimeout(500);
    check((await volBox.inputValue()) === vol0 && (await ra.getByLabel("Risk-free rate").inputValue()) === rf0 && (await all.isDisabled()), "Reset all also puts back the typed standard deviation and the risk-free rate");
    check(await noSideScroll(p), "the two buttons fit the page");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
