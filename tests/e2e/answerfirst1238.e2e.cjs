// 1.2.38, design step 3, seventh part (user, 12/3: "Ok to build as recommended"; proceed while waiting on GitHub):
// Market Data and Operator Economics open on the answer. Market Data: the submarkets held, how recent the statistics
// are and how many assets are tagged; the quarterly table in a fold. Operator Economics: the fee revenue, its yield
// and what is outsourced; the four fees that make it up; then the fee table and the summary cards. Supabase is mocked.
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
  data.deals = data.deals.map((d, i) => (i === 0 ? { ...d, inputs: { ...d.inputs, submarketId: market.submarkets[0].id } } : d));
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
  // 1.3.3: the one-time line a phone shows on a first visit has been dismissed, as it is from the second visit on.
  await ctx.addInitScript(() => { try { localStorage.setItem("baywise-phone-line", "seen"); } catch { /* a frame of another site */ } });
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
  const style = (loc, props) => loc.evaluate((el, ps) => { const cs = getComputedStyle(el); return Object.fromEntries(ps.map((k) => [k, cs[k]])); }, props);
  const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

  const shownCards = (row) => row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").map((t) => t.getAttribute("data-card")));
  const shownPlain = (row) => row.locator("td:not([data-card])").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").length);
  const firstShown = (row) => row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top || x.getBoundingClientRect().left - y.getBoundingClientRect().left)[0].getAttribute("data-card"));

  const num = (t) => { const m = /(-|−|\()?\$([\d.,]+)([MK]?)/.exec(t); if (!m) return NaN; const v = Number(m[2].replace(/,/g, "")) * (m[3] === "M" ? 1e6 : m[3] === "K" ? 1e3 : 1); return m[1] ? -v : v; };
  for (const [vp, name] of [[PHONE, "a phone"], [WIDE, "a computer"]]) {
    const { p, errs, ctx } = await open(b, { viewport: vp, user });
    await FX.saveLoadUpgrade(p);
    const tab = async (t) => { if (vp === PHONE) await phoneTab(p, t); else await FX.openTab(p, t); await p.waitForTimeout(1500); };
    const main = p.locator("main");
    const y = async (l) => (await l.first().boundingBox()).y;

    // ── Market Data ──
    await tab("Market Data");
    const ma = main.getByTestId("market-answer"), subs = main.getByTestId("submarkets"), sum = main.getByTestId("market-summary"), fq = main.getByTestId("market-fold-quarters"), assets = main.getByTestId("market-assets");
    check((await y(main.getByRole("heading", { name: "Market Data", exact: true }))) < (await y(ma)) && (await y(ma)) < (await y(subs)) && (await y(subs)) < (await y(sum)) && (await y(sum)) < (await y(fq)) && (await y(fq)) < (await y(assets)), `${name}, Market Data: the order is the title, the answer, the submarkets, the five figures, the quarterly fold, then the assets`);
    const nSubs = await subs.locator("button.tog").count();
    check((await main.getByTestId("market-answer-count").innerText()).trim() === `${nSubs} submarket${nSubs === 1 ? "" : "s"}` && nSubs > 0, `${name}, Market Data: the answer is the submarkets held, the ones on the buttons under it (${nSubs})`);
    const rows = assets.getByTestId("market-asset-row"), nAssets = await rows.count();
    const taggedRows = await rows.locator("select").evaluateAll((ss) => ss.filter((x) => x.value).length);
    const line = (await main.getByTestId("market-answer-line").innerText()).trim(), lm = /^Statistics to (\d{4} Q[1-4]|Q[1-4] \d{4}) · (\d+) of (\d+) assets? tagged to a submarket$/.exec(line);
    check(!!lm && Number(lm[2]) === taggedRows && Number(lm[3]) === nAssets, `${name}, Market Data: the line counts the assets tagged in the table below (${taggedRows} of ${nAssets}; "${line}")`);
    const chip = main.getByTestId("market-answer-tagged"), st = await chip.getAttribute("data-status"), ct = (await chip.innerText()).trim();
    check((nAssets - taggedRows > 0 && st === "warn" && ct === `${nAssets - taggedRows} asset${nAssets - taggedRows === 1 ? "" : "s"} not tagged`) || (nAssets === taggedRows && st === "good" && ct === "Every asset tagged"), `${name}, Market Data: it says how many assets are not tagged ("${ct}")`);
    const fsum = (await main.getByTestId("market-fold-quarters-summary").innerText()).trim();
    check(!(await fq.evaluate((d) => d.open)) && /^\d+ quarters?, .+ to .+$/.test(fsum), `${name}, Market Data: the quarterly statistics are a fold, closed, with their span on one line ("${fsum}")`);
    await fq.locator("summary").click(); await p.waitForTimeout(300);
    const nQ = await main.getByTestId("market-row").count();
    check(nQ === Number(/^(\d+)/.exec(fsum)[1]) && await main.getByTestId("market-row").first().isVisible(), `${name}, Market Data: Open shows the ${nQ} quarters the line counts`);
    const ab = await ma.boundingBox();
    check(ab.y + ab.height < vp.height, `${name}, Market Data: the answer is on the first screen, without scrolling`);
    if (vp === PHONE) check(await noSideScroll(p), "Market Data: nothing runs off the side on a phone");
    await ma.scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/market1238-${vp === PHONE ? "phone" : "wide"}.png` });

    // ── Operator Economics ──
    await tab("Operator Economics");
    const oa = main.getByTestId("op-answer"), ot = main.getByTestId("op-tiles"), tl = main.getByRole("tablist", { name: "Operator Economics view" }), tbl = main.getByTestId("gp-funds"), cards = main.getByTestId("gp-totals");
    check((await y(main.getByRole("heading", { name: /^Operator Economics/ }))) < (await y(oa)) && (await y(oa)) < (await y(ot)) && (await y(ot)) < (await y(tl)) && (await y(tl)) < (await y(tbl)) && (await y(tbl)) < (await y(cards)), `${name}, Operator Economics: the order is the title, the answer, the four fees, the views, the fee table, then the summary cards`);
    const fees = (await main.getByTestId("op-answer-fees").innerText()).trim(), card = (await main.getByTestId("gp-fees").locator("p").nth(1).innerText()).trim();
    check(/^\$[\d.,]+[MK]?$/.test(fees) && fees === card, `${name}, Operator Economics: the answer is the fee revenue over the life of the portfolios, the summary card's own figure (${fees})`);
    const tv = await ot.getByTestId("op-tile-value").allInnerTexts(), tls = await ot.getByTestId("op-tile").evaluateAll((ds) => ds.map((d) => d.querySelector("p").textContent));
    check(tls.join(", ") === "Asset management, Property management, Construction management, Acquisition and disposition", `${name}, Operator Economics: four figures under it (${tls.join(", ")})`);
    const foot = await tbl.locator("tfoot td").allInnerTexts();
    check(tv.every((v, i) => v.trim() === foot[i + 1].trim()) && foot[5].trim() === fees, `${name}, Operator Economics: the four fees are the fee table's totals row, and its total is the answer (${tv.join(", ")}; total ${foot[5].trim()})`);
    const parts = tv.map(num).reduce((a, v) => a + v, 0), tol = Math.max(30000, num(fees) * 0.02);
    check(Math.abs(parts - num(fees)) <= tol, `${name}, Operator Economics: the four fees add up to the answer, within rounding of figures shown in millions (${parts.toFixed(0)} against ${num(fees)})`);
    const ol = (await main.getByTestId("op-answer-line").innerText()).trim(), ry = (await main.getByTestId("gp-revenue-yield").locator("p").nth(1).innerText()).trim();
    check(ol.startsWith(`Revenue Yield ${ry}, `) && /· \d+ portfolios?$/.test(ol), `${name}, Operator Economics: the line gives the Revenue Yield of the summary card (${ry}; "${ol}")`);
    const oc = main.getByTestId("op-answer-outsourced"), outs = (await main.getByTestId("sp-outsourced").locator("p").nth(1).innerText()).trim(), octext = (await oc.innerText()).trim();
    check((num(outs) > 0 && octext === `${outs} outsourced, not counted` && (await oc.getAttribute("data-status")) === "warn") || (!(num(outs) > 0) && octext === "Nothing outsourced"), `${name}, Operator Economics: it says what is outsourced, the card's figure (${octext})`);
    const ob = await oa.boundingBox();
    check(ob.y + ob.height < vp.height, `${name}, Operator Economics: the answer is on the first screen, without scrolling`);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/opecon1238-${vp === PHONE ? "phone" : "wide"}.png` });
    // GP Economics is unchanged: it already opens on its totals.
    await tab("GP Economics");
    check((await main.getByTestId("op-answer").count()) === 0 && await main.getByTestId("gp-total").isVisible(), `${name}: GP Economics is unchanged (it already opens on its totals)`);
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
