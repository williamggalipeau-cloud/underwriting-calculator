// 1.2.13 Playwright (user, 12/1): history for stress testing. The card on Market Data (public history, the
// firm's own, the source data and its Excel file), the measured figures on the Return Stress Testing tab, and a rate
// refresh from the New York Fed (stood in for here) that is saved with the firm and never asked for twice.
// Every figure on screen is checked against the app's own functions and the file read back. Fictional
// fixture; Supabase mocked; the outside rate feed is closed unless this suite opens it.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const S = j(FX.R + "/lib/stressSigma.js"), PH = j(FX.R + "/lib/publicHistory.js"), SMK = j(FX.R + "/lib/sampleMarket.js"), X = j(FX.R + "/lib/xlsx.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
// The sign-in lasts a year, so it is still good when a test moves the page's clock past a quarter end.
const YEAR = 366 * 86400;
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + YEAR, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: YEAR, expires_at: now + YEAR, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;

// The rate figures ship with the app, so a refresh is brought about by moving the page's clock to a day when a
// quarter has finished since (`today`), with the New York Fed stood in for (`fed`).
const open = async (b, { role = "owner", viewport = { width: 1280, height: 900 }, fed = null, today = null } = {}) => {
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  const mk = SMK.sampleMarket(data.deals, { todayISO: "2026-11-27" });
  data.comps = { ...data.comps, market: { submarkets: mk.submarkets, stats: mk.stats, mapping: null } };
  data.deals = data.deals.map((d) => (mk.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: mk.tags[d.id] } } : d));
  const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, acceptDownloads: true });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  if (today) await ctx.addInitScript((iso) => { const Real = Date, off = Real.parse(iso + "T12:00:00Z") - Real.now(); class Later extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + off); else super(...a); } static now() { return Real.now() + off; } } globalThis.Date = Later; }, today);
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
  const asked = [];
  await ctx.route("**://markets.newyorkfed.org/**", (r) => {
    const u = r.request().url();
    if (!/\/search\.json/.test(u)) return r.abort();
    asked.push(u);
    return fed ? r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(fed(u)) }) : r.abort();
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  return { p, errs, ctx, ws, asked };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, " ").trim();

(async () => {
  const b = await chromium.launch();
  const rate = PH.nationalFigure(null, "rateDelta");
  try {
    // ── 1. The card, the source data and the Excel file ──
    const { p, errs, ws, asked } = await open(b);
    await tab(p, "Market Data");
    const card = p.getByTestId("market-history");
    await card.scrollIntoViewIfNeeded();
    const groups = PH.historySummary(null).groups;
    const rows = await card.getByTestId("history-series").allInnerTexts();
    check(rows.length === 4 && /Overnight interest rate/.test(rows[0]) && /Loaded/.test(rows[0]) && /Federal Reserve Bank of New York/.test(rows[0]) && rows[0].includes(`One standard deviation ${Math.round(rate.sd)} bp, ${rate.years} years`),
      `the card lists the public history, with the rate's measured figure (${Math.round(rate.sd)} bp over ${rate.years} years)`);
    check(groups.every((g, i) => (g.loaded ? /Loaded|Last resort/ : /Not loaded yet[\s\S]*keeps its default/).test(rows[i]) && (!g.figure || rows[i].includes("One standard deviation"))), "each group says whether it is loaded, and shows a figure only when it has one");
    check(/9 submarkets with quarterly figures; the longest has 8 quarters/.test(await txt(card.getByTestId("history-own"))) && /2 years/.test(await txt(card.getByTestId("history-own"))), "the firm's own history: nine sample submarkets, two years");
    check(/Snapshot 12\/1\/2026\. Rates refresh by themselves\./.test(await txt(card.getByTestId("history-snapshot"))) && (await card.getByTestId("history-source").count()) === 0, "the snapshot's date is shown; the source data is closed until asked for");
    await card.getByTestId("history-see").click();
    const src = await txt(card.getByTestId("history-source"));
    check(new RegExp(`Snapshot taken 12/1/2026 Public series ${PH.publicSeries(null).length} Your uploads 9 submarkets`).test(src), "the source data panel: the snapshot, the public series and the firm's uploads");
    const [dl] = await Promise.all([p.waitForEvent("download"), card.getByTestId("history-export").click()]);
    const buf = require("fs").readFileSync(await dl.path());
    const grid = await X.readXlsxGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    const at = grid.findIndex((r) => r[0] === "Factor"), rateRow = grid.slice(at + 1).find((r) => r[0] === "Interest rate");
    check(dl.suggestedFilename() === "stress-history-source-data-2026-12-01.xlsx" && grid[1][1] === "2026-12-01" && near(Number(rateRow[1]), rate.sd, 1e-9) && Number(rateRow[3]) === rate.n && /<f>STDEV\(/.test(buf.toString("latin1")),
      "the Excel file: named for the snapshot, the rate's standard deviation as a live formula whose value is the app's figure");
    const effr = PH.seriesById(null, "effr"), i0 = grid.findIndex((r) => r[0] === effr.label && r.filter(Boolean).length === 1);
    check(i0 > 0 && effr.rows.every((r, i) => grid[i0 + 6 + i][0] === r[0] && Number(grid[i0 + 6 + i][1]) === r[1]) && grid.some((r) => /^Your history: Las Vegas Small Bay/.test(r[0])), "the file carries every rate figure as received, and the firm's own submarkets");
    await card.getByTestId("how-markethistory").locator("button, summary").first().click().catch(() => {});
    await p.waitForTimeout(300);
    check(/each year of history takes a tenth of the weight still unassigned/.test(await txt(card)), "How this works gives the rule for blending by years of data");
    check(asked.length === 0, "nothing was asked of the New York Fed: no quarter has finished since the snapshot");

    // ── 2. The Return Stress Testing tab uses the measured figure ──
    await tab(p, "Return Stress Testing");
    await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const sig = p.getByTestId("stress-sigma");
    const row = (name) => sig.getByTestId("vol-row").filter({ hasText: name });
    const vol = S.volatility(ws.data.comps.market, ws.data.deals.find((d) => d.id === "sample-deal-1").inputs.submarketId);
    check(Number(await sig.getByLabel("Interest rate volatility").inputValue()) === Math.round(rate.sd * 100) / 100 && (await txt(row("Interest rate"))).includes(`New York Fed, fed funds, ${rate.years} years`),
      "interest rates: the table shows the measured standard deviation and where it comes from");
    for (const k of S.FACTORS) check(Number(await sig.getByLabel(`${S.FACTOR_LABELS[k]} volatility`).inputValue()) === Math.round(vol.vol[k] * 100) / 100 && (await txt(row(S.FACTOR_LABELS[k]))).includes(vol.source[k]), `${S.FACTOR_LABELS[k]}: the figure and its source on screen are the ladder's (${vol.source[k]})`);
    check(/too flat to measure from/.test(await txt(row("Vacancy"))), "the sample submarket's flat vacancy history is set aside, and the table says so");
    await sig.getByLabel("Interest rate volatility").fill("75");
    await p.waitForTimeout(300);
    check(/edited/.test(await txt(row("Interest rate"))), "a figure typed by hand still wins, and is marked");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();

    // ── 3. A quarter has finished: the rates refresh by themselves, once, and are saved with the firm ──
    const fed = (u) => ({ refRates: [{ effectiveDate: "2026-12-30", percentRate: 3.61 }, { effectiveDate: "2026-12-31", percentRate: /effr/.test(u) ? 3.63 : 3.7 }, { effectiveDate: "2027-01-04", percentRate: 9.99 }] });
    const r3 = await open(b, { fed, today: "2027-01-05" });
    await tab(r3.p, "Market Data");
    await r3.p.waitForTimeout(1500);
    check(r3.asked.length === 2 && r3.asked.every((u) => /startDate=2026-10-01&endDate=2026-12-31/.test(u)), "on a day after the quarter end, the two rate series are asked for exactly that quarter");
    check(/Snapshot 1\/5\/2027\./.test(await txt(r3.p.getByTestId("history-snapshot"))), "the card shows the refresh's date");
    await r3.p.waitForTimeout(22000);
    const saved = r3.ws.data.comps?.market?.publicHistory?.refreshes ?? [];
    check(saved.length === 1 && saved[0].takenAt === "2027-01-05" && JSON.stringify(saved[0].rows) === JSON.stringify({ effr: [["2026-12-31", 3.63]], sofr: [["2026-12-31", 3.7]] }), "what the refresh brought in is saved with the firm's Market Data: the last rate of the quarter, with the day it came");
    const after = PH.nationalFigure(r3.ws.data.comps.market, "rateDelta");
    await tab(r3.p, "Return Stress Testing");
    await FX.openFolds(r3.p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    check(after.n === rate.n + 1 && Number(await r3.p.getByTestId("stress-sigma").getByLabel("Interest rate volatility").inputValue()) === Math.round(after.sd * 100) / 100, "the Return Stress Testing figure now includes the new quarter");
    await tab(r3.p, "Market Data");
    await r3.p.waitForTimeout(1500);
    check(r3.asked.length === 2, "coming back to Market Data does not ask again: nothing more is due");
    check(r3.errs.length === 0, `no page errors (${r3.errs.join(" | ")})`);
    await r3.p.context().close();

    // ── 4. A person who can only read: the card, no refresh; and a phone ──
    const r4 = await open(b, { role: "viewer", fed, today: "2027-01-05", viewport: { width: 390, height: 844 } });
    await tab(r4.p, "Market Data");
    await r4.p.waitForTimeout(1500);
    const c4 = r4.p.getByTestId("market-history");
    await c4.scrollIntoViewIfNeeded();
    check(r4.asked.length === 0 && /Snapshot 12\/1\/2026\./.test(await txt(c4.getByTestId("history-snapshot"))), "a person who can only read sees the card with the figures held; no refresh is asked for");
    check((await r4.p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "on a phone the page does not scroll sideways");
    await tab(r4.p, "Return Stress Testing");
    await FX.openFolds(r4.p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
    const phoneSrc = (await r4.p.getByTestId("vol-source-phone").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
    check(phoneSrc.length === 6 && phoneSrc[2] === `New York Fed, fed funds, ${rate.years} years` && phoneSrc[0] === S.TOO_FLAT && (await r4.p.evaluate(() => document.documentElement.scrollWidth)) <= 390,
      "on a phone each factor's source is written out in full under its name, and the page still does not scroll sideways");
    const box = await r4.p.getByTestId("stress-sigma").getByLabel("Vacancy volatility").boundingBox();
    check(box && box.x >= 0 && box.x + box.width <= 390, `on a phone the figure itself is on screen beside the name, without swiping (${box ? Math.round(box.x + box.width) : "none"} of 390)`);
    await r4.p.context().close();
  } catch (e) { check(false, `suite error: ${e.stack || e.message}`); }
  await b.close();
  console.log(`history1213.e2e: ${fails ? fails + " failed" : "all passed"}`);
  process.exit(fails ? 1 : 0);
})();
