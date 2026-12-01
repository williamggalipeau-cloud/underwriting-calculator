// 1.2.17 Playwright (user, 12/1: "yes to all 6"): the data service's sales comps on the Comps tab, its rent comps on Active
// Leasing, one line on the Rent Roll and the market view on Asset Summary, each beside the firm's own figures. Every figure
// is checked against the app's own function run here on what is saved. Made-up sample figures; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const os = require("os"), fs = require("fs"), path = require("path");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const SC = j(FX.R + "/lib/serviceComps.js"), SMK = j(FX.R + "/lib/sampleMarket.js"), SD = j(FX.R + "/lib/sampleDataService.js"), X = j(FX.R + "/lib/xlsx.js"), FMT = j(FX.R + "/lib/format.js");
const { DEFAULT_FUND_TERMS } = j(FX.R + "/lib/fundTerms.js");
const S = fs.mkdtempSync(path.join(os.tmpdir(), "comps1217-"));
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = "Model Fund I";
const TODAY = new Date().toLocaleDateString("en-CA");

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner" } = {}) => {
  saved = null;
  // The sample submarkets tagged to the sample assets, with the made-up data service brought in by the function the load calls.
  const data = FX.workspaceData(); data.activeDealId = "sample-deal-1";
  const mk = SMK.sampleMarket(data.deals, { todayISO: TODAY });
  data.comps = { ...data.comps, market: SD.withSampleService({ submarkets: mk.submarkets, stats: mk.stats, mapping: null }, { todayISO: TODAY }) };
  data.deals = data.deals.map((d) => (mk.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: mk.tags[d.id] } } : d));
  const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, acceptDownloads: true });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [], dialogs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, ws, dialogs };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(700); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const text = async (p, id) => (await p.getByTestId(id).first().innerText()).trim();
const usd = (n, d = 0) => `$${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
const back = (iso, m) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - m); return d.toISOString().slice(0, 10); };

(async () => {
  const b = await chromium.launch();

  // ── At a desk ──
  {
    const { p, errs, ws } = await open(b);
    const d0 = sd(ws), market = d0.comps.market, deal = d0.deals.find((x) => x.id === "sample-deal-1"), inp = deal.inputs;
    const place = { submarketId: inp.submarketId, zip: inp.zip }, loc = SC.serviceLocation(market, place);
    check(loc.market === inp.city && !!loc.submarket && SC.heldFor(market).sales === 45, `the firm holds the made-up service's tables, and the asset's market and submarket are found (${loc.market}, ${loc.submarket})`);

    // Sales comps on the Comps tab.
    await tab(p, "Comps");
    const card = p.getByTestId("service-sales");
    const sales = SC.salesComps(market, { marketName: loc.market, since: back(TODAY, 24) }), sum = SC.salesSummary(sales);
    check((await card.count()) === 1 && /Sales comps from Sample data service \(fictional\)/.test(await card.innerText()) && (await text(p, "ss-count")) === String(sum.count) && (await text(p, "ss-psf")) === `${usd(Math.round(sum.medianPsf))}/SF` && (await text(p, "ss-cap")) === `${sum.medianCapPct.toFixed(1)}%` && (await text(p, "ss-asof")) === FMT.usDate(market.services.tables.sales.asOf),
      `Comps: the service's sales for the asset's market, with the count and the medians the app's own function gives (${sum.count} sales, ${usd(Math.round(sum.medianPsf))}/SF, ${sum.medianCapPct.toFixed(1)}%)`);
    const rows = await card.getByTestId("ss-row").allInnerTexts();
    check(rows.length === Math.min(5, sales.length) && rows.every((r, i) => r.includes(sales[i].name) && r.includes(`${usd(Math.round(sales[i].psf))}/SF`) && r.includes(`${sales[i].capPct.toFixed(1)}%`)), "each sale shows its name, price per square foot and cap rate, newest first");
    await card.getByTestId("ss-chip-submarket").click(); await p.waitForTimeout(200);
    const inSub = SC.salesComps(market, { marketName: loc.market, submarket: loc.submarket, since: back(TODAY, 24) });
    await card.getByTestId("ss-chip-size").click(); await p.waitForTimeout(200);
    const sf = Number(inp.squareFootage), sized = SC.salesComps(market, { marketName: loc.market, submarket: loc.submarket, minSF: sf / 2, maxSF: sf * 2, since: back(TODAY, 24) });
    check((await text(p, "ss-count")) === String(sized.length) && inSub.length === sales.length, `narrowing to the submarket and to a similar size gives the function's own count (${sized.length} of ${sales.length})`);
    await card.getByTestId("ss-chip-size").click(); await card.getByTestId("ss-chip-submarket").click(); await p.waitForTimeout(200);
    // Copy one sale into the deal's own comps.
    const own0 = (inp.salesComps?.comps ?? []).length;
    await card.getByTestId("ss-add").first().click(); await p.waitForTimeout(400);
    await save(p);
    const after = sd(ws).deals.find((x) => x.id === "sample-deal-1").inputs.salesComps?.comps ?? [];
    const got = after.find((c) => c.source);
    check(!!got && got.source === "Sample data service (fictional)" && got.name === sales[0].name && got.saleDate === sales[0].date && Math.abs(got.pricePSF - sales[0].psf) < 0.01 && after.length >= own0 + 1 && (await card.getByTestId("ss-add").first().innerText()) === "Added" && (await card.getByTestId("ss-add").first().isDisabled()),
      `"Add to this deal's comps" saves the sale in the asset's own comps, marked with the service; the button then reads Added (${after.length} comps)`);
    check(JSON.stringify(sd(ws).comps.market.services.tables.sales.rows) === JSON.stringify(market.services.tables.sales.rows), "what is held from the service is not changed by it");
    const [dl] = await Promise.all([p.waitForEvent("download"), card.getByTestId("ss-export").click()]);
    const file = path.join(S, "sales.xlsx"); await dl.saveAs(file);
    const buf = fs.readFileSync(file), grid = await X.readXlsxGrid(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    const hdr = grid.findIndex((r) => r[0] === "Property");
    check(hdr === 2 && grid.length === hdr + 1 + sales.length && grid[hdr + 1][0] === sales[0].name && Number(grid[hdr + 1][9]) === Number(sales[0].psf.toFixed(2)), "Export Excel: the list as shown, the same figures");

    // Rent comps on Active Leasing, and the Rent Roll's line.
    await tab(p, "Active Leasing");
    await p.getByTestId("leasing-scope-asset").click(); await p.waitForTimeout(300); // the tab opens on All; the comps are on one asset's own view
    const rc = p.getByTestId("service-rents"), rents = SC.rentComps(market, { marketName: loc.market }), rs = SC.rentSummary(rents);
    check((await rc.count()) === 1 && (await text(p, "sr-rent")) === `${usd(rs.medianRentPSF, 2)}/SF` && (await text(p, "sr-own")) === `${usd(Number(inp.rentPerSF), 2)}/SF` && (await text(p, "sr-term")) === `${rs.medianTermMonths} months` && (await rc.getByTestId("sr-row").count()) === Math.min(4, rents.length) && (await p.getByTestId("rent-comps").count()) === 1,
      `Active Leasing: the service's rent comps beside the asset's own market rent and assumptions (${usd(rs.medianRentPSF, 2)} against ${usd(Number(inp.rentPerSF), 2)})`);
    await tab(p, "Rent Roll");
    const line = SC.rentLine(Number(inp.rentPerSF), rs);
    // 1.2.20: the line ends with its source, the service and the date of its file.
    const shown = await text(p, "service-rent-line");
    check(line.length > 20 && shown === `${line} · ${SC.serviceSource(market)}` && /, as of \d+\/\d+\/\d{4}$/.test(shown), `Rent Roll: one line, the function's own words, with its source (${shown})`);

    // The market view on Asset Summary.
    await tab(p, "Asset Summary");
    const view = p.getByTestId("service-view"), boxes = view.getByTestId("sv-asset");
    const held = sd(ws).deals.filter((x) => x.inputs.fundName?.trim() === FUND && !(Number(x.inputs.realizedSalePrice) > 0));
    const n = await boxes.count();
    let ok = n > 0 && n <= held.length;
    for (let i = 0; i < n; i++) {
      const t = (await boxes.nth(i).innerText()).replace(/\s+/g, " ");
      const d = held.find((x) => t.startsWith(x.inputs.propertyName));
      if (!d) { ok = false; break; }
      const v = SC.marketView(market, { submarketId: d.inputs.submarketId, zip: d.inputs.zip }, { exitCapPct: d.inputs.exitCapRatePct, rentGrowthPct: d.inputs.annualRentEscalationPct });
      ok = ok && t.includes(`${v.cap.marketPct.toFixed(2)}%`) && t.includes(`${v.cap.submarketPct.toFixed(2)}%`) && t.includes(`${v.cap.zipPct.toFixed(2)}%`) && t.includes(`${Number(d.inputs.exitCapRatePct).toFixed(2)}%`) && t.includes(v.marketGrade.grade) && t.includes(`${v.forecast.rentGrowthPct.toFixed(1)}%`) && t.includes(v.note);
    }
    check(ok, `Asset Summary: a market view box for each asset held, with the service's cap rates, grade and forecast beside the plan's own exit cap rate and rent growth (${n} boxes)`);
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── On a phone ──
  {
    const { p, errs } = await open(b, { viewport: { width: 390, height: 844 } });
    let ok = true;
    for (const [name, id] of [["Comps", "service-sales"], ["Active Leasing", "service-rents"], ["Asset Summary", "service-view"]]) {
      await tab(p, name);
      if (name === "Active Leasing") { await p.getByTestId("leasing-scope-asset").click(); await p.waitForTimeout(300); }
      const el = p.getByTestId(id); await el.scrollIntoViewIfNeeded();
      const box = await el.boundingBox();
      ok = ok && (await el.count()) === 1 && box.x >= 0 && box.x + box.width <= 391 && (await noSideScroll(p));
    }
    check(ok, "on a phone each of the three cards fits the screen");
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── Someone who can only read ──
  {
    const { p, errs } = await open(b, { role: "viewer" });
    await tab(p, "Comps");
    check((await p.getByTestId("service-sales").count()) === 1 && (await p.getByTestId("ss-add").count()) === 0 && (await p.getByTestId("ss-row").count()) > 0, "a read-only person sees the service's sales and has no button to copy one");
    check(errs.length === 0, `no page errors for a read-only person (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
