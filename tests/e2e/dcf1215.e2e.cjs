// 1.2.15 Playwright (user, 12/1): two discounted cash flows on Value by method. DCF (10yr) is at the top of the
// list ("Assets should show all figures. the 10 year DCF should just be atop of the list"), then DCF (Remaining
// Hold), then the others. Every figure is checked against the app's own function run here on what is saved.
// Fictional fixture; Supabase mocked; nothing leaves the machine.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const os = require("os"), fs = require("fs"), path = require("path");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const VM = j(FX.R + "/lib/valuationMethods.js"), V = j(FX.R + "/lib/valuations.js"), SP = j(FX.R + "/lib/samplePortfolio.js"), X = j(FX.R + "/lib/xlsx.js");
const { DEFAULT_FUND_TERMS } = j(FX.R + "/lib/fundTerms.js");
const S = fs.mkdtempSync(path.join(os.tmpdir(), "dcf1215-"));
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = "Model Fund I";
const usd = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner" } = {}) => {
  saved = null;
  const ws = { id: "w1", name: FUND, version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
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
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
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
// The card's figures, worked out here from what the firm has saved, the way the Valuation screen does.
const expected = (ws) => {
  const d = sd(ws);
  const deals = [...d.deals.filter((x) => x.inputs.fundName?.trim()).map((x) => SP.snapshotDeal(x.inputs, x.id)), ...(d.savedDeals ?? [])].filter((x) => x.inputs.fundName?.trim() === FUND); // as app/page.jsx fundDeals
  const terms = { ...DEFAULT_FUND_TERMS, ...(d.funds?.[FUND] ?? {}), name: FUND };
  const val = V.fundValuation(deals, d.valuations ?? {}, terms, { todayISO: new Date().toLocaleDateString("en-CA") });
  const asOf = val.quarters.at(-1).quarterEnd;
  return { d, deals, val, asOf, table: VM.workedTable(deals, val, asOf) };
};
const listValues = (p) => p.locator("table", { has: p.getByTestId("worked-cell") }).first().locator("tbody > tr > td:nth-child(2)").allInnerTexts(); // the asset list's Fair value column
const text = async (p, id) => (await p.getByTestId(id).innerText()).trim();

(async () => {
  const b = await chromium.launch();

  // ── At a desk ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Valuation");
    const card = p.getByTestId("value-by-method");
    let e = expected(ws), t0 = e.table[0], w = t0.worked;
    const order = await card.locator('[data-testid^="vm-method-"]').evaluateAll((els) => els.map((x) => x.getAttribute("data-testid").replace("vm-method-", "")));
    const names = (await card.locator('[data-testid^="vm-method-"]').allInnerTexts()).map((x) => x.trim().split("\n")[0].trim());
    check(JSON.stringify(order) === JSON.stringify(["dcf10", "dcf", "initial", "term", "hardcore"]) && names[0] === "DCF (10yr)" && names[1] === "DCF (Remaining Hold)" && !/Discounted cash flow/.test(await card.innerText()), `DCF (10yr) is at the top of the list, then DCF (Remaining Hold), then the others in their order (${names.slice(0, 5).join(", ")})`);
    check((await text(p, "vm-value-dcf10")) === usd(w.byId.dcf10.value) && (await text(p, "vm-value-dcf")) === usd(w.byId.dcf.value) && (await p.getByTestId(`vm-method-${t0.method}`).getAttribute("aria-checked")) === "true" && (await p.getByTestId("vm-method-dcf10").getAttribute("aria-checked")) === String(t0.method === "dcf10"),
      `every asset shows all five figures, both discounted cash flows the app's own working; the asset's own method is as it was (${usd(w.byId.dcf10.value)}, ${usd(w.byId.dcf.value)}, ${t0.method})`);
    const carried0 = await text(p, "vm-carried"), list0 = await listValues(p);

    // Open the ten-year working.
    await p.getByTestId("vm-method-dcf10").click(); await p.waitForTimeout(500);
    await save(p);
    e = expected(ws); t0 = e.table[0]; w = t0.worked;
    const m = w.byId.dcf10;
    const rows = await p.getByTestId("vm-dcf10-row").allInnerTexts();
    const past = await p.locator('[data-testid="vm-dcf10-row"][data-past="1"]').count();
    check(t0.method === "dcf10" && rows.length === m.rows.length && rows.every((r, i) => r.replace(/\s+/g, " ").includes(usd(m.rows[i].cashFlow)) && r.replace(/\s+/g, " ").includes(usd(m.rows[i].pv))) && past === m.rows.filter((r) => !r.inPlan).length && past > 0,
      `tapping it makes it the asset's method and opens the working: ${rows.length} rows, each year's cash flow and discounted figure, ${past} of them past the plan's sale date and shaded`);
    const sale = (await text(p, "vm-dcf10-sale")).replace(/\s+/g, " "), total = (await text(p, "vm-dcf10-total")).replace(/\s+/g, " ");
    check(sale.includes(usd(m.sale.net)) && sale.includes(usd(m.sale.pv)) && sale.includes(usd(m.sale.noi)) && total.includes(usd(m.gross)) && (await text(p, "vm-working-value")) === usd(m.value) && (await text(p, "vm-dcf10-share")).includes(`${m.salePct.toFixed(0)}% of the value is the sale`),
      "the sale at year 10, the total and the share of the value that is the sale are the app's own figures");
    check((await p.getByTestId("vm-rate-discountRatePct").count()) === 1 && (await p.getByTestId("vm-rate-terminalCapPct").count()) === 1 && Number(await p.getByTestId("vm-rate-terminalCapPct").inputValue()) === w.defaults.exitCapPct && /Cap rate at year 10/.test(await p.getByTestId("vm-working").innerText()), "its two rates: the discount rate and the cap rate at year 10, which starts at the plan's exit cap rate");
    check((await text(p, "vm-carried")) === carried0 && JSON.stringify(await listValues(p)) === JSON.stringify(list0), "choosing DCF (10yr) moves no value carried");
    check((await p.getByTestId("vm-range").count()) === 1 && /Cap rate at year 10/.test(await p.getByTestId("vm-range").innerText()), "If the rates move shows the discount rate against the cap rate at year 10");

    // Raise the cap rate at year 10: only the ten-year value moves.
    const before10 = await text(p, "vm-value-dcf10"), beforeRem = await text(p, "vm-value-dcf");
    const next = Math.round((w.defaults.terminalCapPct + 0.5) * 100) / 100;
    await p.getByTestId("vm-rate-terminalCapPct").fill(String(next)); await p.getByTestId("vm-rate-terminalCapPct").blur(); await p.waitForTimeout(500);
    await save(p);
    e = expected(ws); t0 = e.table[0];
    check(e.d.deals.find((x) => x.id === t0.id).inputs.valueMethod?.terminalCapPct === next && (await text(p, "vm-value-dcf10")) === usd(t0.worked.byId.dcf10.value) && (await text(p, "vm-value-dcf10")) !== before10 && (await text(p, "vm-value-dcf")) === beforeRem,
      `a higher cap rate at year 10 is saved on the asset and lowers the ten-year value only (${before10} to ${await text(p, "vm-value-dcf10")})`);

    // The Excel file.
    const [dl] = await Promise.all([p.waitForEvent("download"), p.getByTestId("vm-export").click()]);
    const file = path.join(S, "worked.xlsx"); await dl.saveAs(file);
    const grid = await X.readXlsxGrid(fs.readFileSync(file).buffer.slice(fs.readFileSync(file).byteOffset, fs.readFileSync(file).byteOffset + fs.readFileSync(file).byteLength));
    const hdr = grid.find((r) => r[0] === "Asset"), r0 = grid[grid.indexOf(hdr) + 1];
    check(hdr[8] === "DCF (Remaining Hold) ($)" && hdr[9] === "DCF (10yr) ($)" && Number(r0[9]) === Math.round(t0.dcf10) && Number(r0[8]) === Math.round(t0.dcf) && grid.some((r) => String(r[0] ?? "").startsWith(`${t0.asset}: DCF (10yr)`)), "the Excel file has a column for each discounted cash flow and the ten-year working, the screen's figures");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── On a phone ──
  {
    const { p, errs, ws } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Valuation");
    await p.getByTestId("value-by-method").scrollIntoViewIfNeeded();
    await p.getByTestId("vm-method-dcf10").click(); await p.waitForTimeout(500);
    const t0 = expected(ws).table[0];
    const fits = await p.getByTestId("value-by-method").evaluate((el) => [...el.querySelectorAll("table")].every((t) => t.scrollWidth <= t.parentElement.parentElement.clientWidth + 1));
    const side = (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
    check(fits && side && (await p.getByTestId("vm-dcf10-row").count()) >= 10 && (await text(p, "vm-value-dcf10")).startsWith("$"), "on a phone the ten-year working fits the screen");
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  // ── Someone who can only read ──
  {
    const { p, errs } = await open(b, { role: "viewer" });
    await tab(p, "Valuation");
    await p.getByTestId("vm-method-dcf10").click(); await p.waitForTimeout(400);
    check((await p.getByTestId("vm-dcf10-row").count()) >= 10 && (await p.getByTestId("vm-rate-terminalCapPct").isDisabled()), "a read-only person can open the ten-year working, and cannot change a rate");
    // 1.2.39: an asset starts on DCF (10yr), so the method a reader cannot choose is checked on another one.
    const was = await p.getByTestId("vm-method-term").getAttribute("aria-checked");
    await p.getByTestId("vm-method-term").click(); await p.waitForTimeout(400);
    check(was !== "true" && (await p.getByTestId("vm-method-term").getAttribute("aria-checked")) !== "true", "a read-only person cannot change the method");
    check(errs.length === 0, `no page errors for a read-only person (${errs.join("; ") || "none"})`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
