// 1.2.11 Playwright (user, 12/1): Value by method on the Valuation screen. A value worked out by the app by a
// method the person chooses, beside the value the asset carries. It is an addition: choosing a method or a rate
// moves no valuation; a worked value becomes a quarter's value only when "Use" is pressed, and comes off again.
// Every figure on the card is checked against the app's own function run here on what the firm has saved.
// Fictional fixture; Supabase mocked; nothing leaves the machine.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const os = require("os"), fs = require("fs"), path = require("path");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const VM = j(FX.R + "/lib/valuationMethods.js"), V = j(FX.R + "/lib/valuations.js"), SP = j(FX.R + "/lib/samplePortfolio.js"), X = j(FX.R + "/lib/xlsx.js");
const { DEFAULT_FUND_TERMS } = j(FX.R + "/lib/fundTerms.js");
const S = fs.mkdtempSync(path.join(os.tmpdir(), "value1211-"));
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
const fits = async (p) => p.getByTestId("value-by-method").evaluate((el) => [...el.querySelectorAll("table")].every((t) => t.scrollWidth <= t.parentElement.parentElement.clientWidth + 1));
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();

  // ── An administrator, at a desk ──
  {
    const { p, errs, ctx, ws, dialogs } = await open(b);
    await tab(p, "Valuation");
    const card = p.getByTestId("value-by-method");
    let e = expected(ws);
    let t0 = e.table[0];
    check((await card.count()) === 1 && e.table.length >= 5 && (await p.getByTestId("vm-asset").locator("option").count()) === e.table.length, `the Valuation screen has the Value by method card, with every asset valued at the quarter (${e.table.length})`);
    const onScreen = async (t) => { const out = {}; for (const id of VM.METHOD_IDS) out[id] = await text(p, `vm-value-${id}`); return out; };
    const want = (t) => Object.fromEntries(VM.METHOD_IDS.map((id) => [id, t.worked.byId[id].available ? usd(t.worked.byId[id].value) : "Not available"]));
    check(JSON.stringify(await onScreen(t0)) === JSON.stringify(want(t0)), `the four values are the app's own working on the saved data (${Object.values(want(t0)).join(", ")})`);
    const cells = await p.getByTestId("worked-cell").allInnerTexts();
    check(cells.length === e.table.length && e.table.every((t, i) => cells[i].includes(t.methodLabel)) && /Worked value/.test(await p.locator("table thead").first().innerText()), "the asset list has a Worked value column, each with its method");
    const carried0 = await text(p, "vm-carried");
    const list0 = await listValues(p);
    check((await p.getByTestId("vm-method-dcf").getAttribute("aria-checked")) === String(t0.method === "dcf") && /The dot marks this asset's method/.test(await card.innerText()), "the dot marks the asset's method");

    // Choose a method: it is saved on the asset, and no value carried moves.
    const pick = t0.method === "term" ? "hardcore" : "term";
    await p.getByTestId(`vm-method-${pick}`).click(); await p.waitForTimeout(500);
    await save(p);
    e = expected(ws); t0 = e.table[0];
    check((await p.getByTestId(`vm-method-${pick}`).getAttribute("aria-checked")) === "true" && e.d.deals.find((x) => x.id === t0.id).inputs.valueMethod?.method === pick && t0.method === pick, `tapping a method makes it the asset's, saved on the asset (${pick})`);
    check((await p.getByTestId("vm-lease-line").count()) === Math.min(6, t0.worked.chosen.lines.length) && (await text(p, "vm-working-value")) === usd(t0.value) && /On this value: initial yield/.test(await text(p, "vm-yields")), "its working opens: the rent roll lease by lease, and the yields on the value");
    await p.getByTestId("vm-lines-more").click(); await p.waitForTimeout(200);
    const tot = (await text(p, "vm-lines-total")).replace(/\s+/g, " ");
    const [colA, colB] = pick === "term" ? ["term", "reversion"] : ["core", "top"];
    check((await p.getByTestId("vm-lease-line").count()) === t0.worked.chosen.lines.length && tot.includes(usd(t0.worked.chosen[colA])) && tot.includes(usd(t0.worked.chosen[colB])), `every unit of the rent roll is listed, and the two columns add to the value (${tot})`);
    check((await text(p, "vm-carried")) === carried0 && JSON.stringify(await listValues(p)) === JSON.stringify(list0) && list0.length === e.table.length, "choosing a method moves no value carried");

    // Change a rate.
    const key = VM.RATE_FIELDS[pick][0].key, start = t0.worked.defaults[key], next = Math.round((start + 1) * 100) / 100;
    const before = await text(p, `vm-value-${pick}`);
    await p.getByTestId(`vm-rate-${key}`).fill(String(next)); await p.getByTestId(`vm-rate-${key}`).blur(); await p.waitForTimeout(500);
    await save(p);
    e = expected(ws); t0 = e.table[0];
    check(e.d.deals.find((x) => x.id === t0.id).inputs.valueMethod?.[key] === next && (await text(p, `vm-value-${pick}`)) === usd(t0.value) && (await text(p, `vm-value-${pick}`)) !== before && new RegExp(`Starts at ${start.toFixed(2)}%`).test(await card.innerText()), `a rate typed in is saved on the asset and the value follows (${before} to ${usd(t0.value)}, ${key} ${start} to ${next})`);
    check((await text(p, "vm-carried")) === carried0, "and still no value carried has moved");
    const rg = await p.getByTestId("vm-range").innerText();
    check(rg.includes(`${next.toFixed(2)}%`) && /If the rates move/.test(rg), "the range shows the value a step either side of the rates");

    // Use it for the quarter, then take it off.
    const u = VM.usableQuarter(e.val.assets.find((a) => a.id === t0.id), e.d.valuations?.[t0.id] ?? {});
    const useTxt = await p.getByTestId("vm-use").innerText();
    if (u.ok) {
      check(/Use for \d{4} Q[13]/.test(useTxt) && (await text(p, "vm-use-then")) === usd(t0.value) && (await text(p, "vm-use-now")) === usd(t0.carried), `the last quarter is the firm's own, so the worked value can be used for it (${V.quarterLabel(e.asOf)})`);
      await p.getByTestId("vm-use-btn").click(); await p.waitForTimeout(600);
      await save(p);
      let e2 = expected(ws); const t2 = e2.table[0], mark = e2.d.valuations?.[t0.id]?.[e.asOf];
      check(dialogs.length === 1 && /Appraisals are not changed/.test(dialogs[0]) && mark?.value === Math.round(t0.value) && mark.method === pick && mark.source === "internal" && mark.methodBy === "t@example.com" && mark.methodRates?.[key] === next, `after a confirmation, the quarter's saved entry is an internal value with the method, its rates and who chose it (${mark?.value})`);
      check(t2.carried === mark.value && t2.usedMethod === pick && (await text(p, "vm-use-now")) === usd(mark.value) && /Rates used:/.test(await text(p, "vm-used-note")) && e2.table.slice(1).every((t, i) => t.carried === e.table[i + 1].carried), "the asset now carries it for that quarter, and every other asset is unchanged");
      const row1 = (await p.locator("table", { has: p.getByTestId("worked-cell") }).first().locator("tbody > tr").first().innerText()).replace(/\s+/g, " ");
      check(row1.includes(`Internal: ${VM.methodLabel(pick).toLowerCase()}`), `the asset list's basis says which method set the value (${row1.slice(0, 120)})`);
      await p.getByTestId("vm-unuse-btn").click(); await p.waitForTimeout(600);
      await save(p);
      e2 = expected(ws);
      const after = e2.d.valuations?.[t0.id]?.[e.asOf];
      check(e2.table[0].carried === t0.carried && !(after?.method) && (await text(p, "vm-carried")) === carried0, `taken off, the quarter is back to what it carried (${usd(e2.table[0].carried)})`);
    } else {
      check(new RegExp(u.why.slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(useTxt) && (await p.getByTestId("vm-use-btn").count()) === 0, `the quarter cannot take a worked value, and the card says why (${u.why})`);
    }
    // An earlier quarter is for looking only.
    const asOfSel = p.locator("select").filter({ hasText: /Q\d/ }).first();
    if ((await asOfSel.locator("option").count()) > 1) {
      await asOfSel.selectOption({ index: 1 }); await p.waitForTimeout(600);
      check(/latest quarter only/.test(await text(p, "vm-use-why")) && (await p.getByTestId("vm-use-btn").count()) === 0, "on an earlier quarter the worked value can be looked at, not used");
      await asOfSel.selectOption({ index: 0 }); await p.waitForTimeout(500);
    }

    // Excel and PDF carry the same figures.
    e = expected(ws); t0 = e.table[0];
    const [dx] = await Promise.all([p.waitForEvent("download"), p.getByTestId("vm-export").click()]);
    const xp = path.join(S, "value.xlsx"); await dx.saveAs(xp);
    const grid = await X.readXlsxGrid(fs.readFileSync(xp).buffer.slice(fs.readFileSync(xp).byteOffset, fs.readFileSync(xp).byteOffset + fs.readFileSync(xp).byteLength));
    const h = grid.findIndex((r) => r[0] === "Asset");
    check(/value-by-method-\d{4}-\d\d-\d\d\.xlsx$/.test(dx.suggestedFilename()) && e.table.every((t, i) => grid[h + 1 + i][0] === t.asset && Number(grid[h + 1 + i][5]) === Math.round(t.value) && Number(grid[h + 1 + i][2]) === Math.round(t.carried)) && grid.some((r) => String(r[0]).startsWith(`${t0.asset}: `)), "Excel: every asset's value carried and worked value as on the screen, then this asset's working");
    const [dp] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Export PDF", exact: true }).click()]);
    const pp = path.join(S, "value.pdf"); await dp.saveAs(pp);
    const pdf = require("child_process").execFileSync("pdftotext", ["-layout", pp, "-"]).toString();
    check(/Value by method, as of/.test(pdf) && e.table.every((t) => pdf.includes(usd(t.value))) && /not the value carried unless Basis says it was used/.test(pdf.replace(/\s+/g, " ")), "PDF: a Value by method page with each asset's worked value as on the screen");

    // The two Finance screens no longer carry an internal note (user, 12/1).
    await tab(p, "GP Economics");
    const gp = await p.locator("main").innerText();
    await tab(p, "Total Economics");
    const te = await p.locator("main").innerText();
    check(!/Internal: not for distribution/i.test(gp) && !/Internal: not for distribution/i.test(te) && /operator's fees are on Operator Economics/.test(gp), "GP Economics and Total Economics have no internal note; the line about where the fees are stays");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── Someone who can only read ──
  {
    const { p, errs, ctx, ws } = await open(b, { role: "viewer" });
    await tab(p, "Valuation");
    const e = expected(ws), t0 = e.table[0], other = t0.method === "initial" ? "dcf" : "initial";
    const disabled = await p.getByTestId(`vm-rate-${VM.RATE_FIELDS[t0.method][0].key}`).isDisabled();
    await p.getByTestId(`vm-method-${other}`).click(); await p.waitForTimeout(400);
    check(disabled && (await p.getByTestId(`vm-method-${other}`).getAttribute("aria-checked")) === "false" && (await p.getByTestId("vm-working").innerText()).includes(VM.methodLabel(other)) && /Tap a method to see its working\./.test(await p.getByTestId("value-by-method").innerText()),
      "a person who can only read sees every method and its working, and cannot change the method or a rate");
    check(errs.length === 0, `no page errors for a reader (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── On a phone ──
  {
    const { p, errs, ctx, ws } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Valuation");
    const e = expected(ws), t0 = e.table[0];
    await p.getByTestId("value-by-method").scrollIntoViewIfNeeded();
    let ok = (await noSideScroll(p)) && (await fits(p));
    for (const id of VM.METHOD_IDS) { await p.getByTestId(`vm-method-${id}`).click(); await p.waitForTimeout(350); ok = ok && (await fits(p)) && (await noSideScroll(p)); }
    check(ok && (await text(p, "vm-value-dcf")) === usd(t0.worked.byId.dcf.value), "on a phone the card and every method's tables fit the screen, with the same figures");
    await p.getByTestId("vm-method-dcf").click(); await p.waitForTimeout(350);
    const btn = await p.getByTestId("vm-method-dcf").boundingBox();
    check(btn.height >= 40 && (await p.getByTestId("vm-rate-discountRatePct").boundingBox()).height >= 36, "methods and rates are large enough to tap");
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
