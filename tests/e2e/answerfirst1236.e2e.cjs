// 1.2.36, design step 3, fifth part (user, 12/3: "Ok to build as recommended"; "published", proceed):
// the Underwriter opens on the answer: the IRR, the multiple and profit on the equity, and whether anything needs a
// look; four figures; the build-up; the inputs in four folds with their main figures on one line; the table of returns
// by exit cap; then folds for the loan and equity figures, the cash flows and the forward curve. Supabase is mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { TAB_GROUPS } = j(R + "/lib/tabs.js");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
// The app's own sample pipeline (three fictional deals: Screening, LOI, Under contract).
const TODAY = new Date().toISOString().slice(0, 10);
// The app's sample pipeline (each deal with its property details), and the sample deal with a detailed
// underwriting made the way the app makes it: the Underwriter's model from the pipeline row, then the sample build-up.
const U = j(R + "/lib/underwriterDetail.js"), SU = j(R + "/lib/sampleUnderwriterDetail.js"), Q = j(R + "/lib/quickUnderwrite.js"), PL = j(R + "/lib/pipeline.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
const rows = j(R + "/lib/samplePipeline.js").samplePipelineDeals(TODAY);
const row2 = rows.find((r) => r.id === SU.SAMPLE_DETAIL_ROW);
const quick0 = { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row2), acquisitionDate: row2.expectedClose };
const base = { id: "sample-uw-sample-pl-2", linked: true, pipelineId: row2.id, quick: quick0, inputs: Q.toMainInputs(quick0, { ...DEFAULT_INPUTS, propertyName: row2.name, address: row2.address, city: row2.city, state: row2.state, squareFootage: row2.sf, fundName: "", units: [] }) };
const uwDeal = SU.withSampleDetail(base, row2, (d, quick) => ({ ...d, quick, inputs: Q.toMainInputs(quick, d.inputs) }));
data.deals.push(uwDeal);
data.pipeline = { mappings: {}, deals: rows.map((r) => (r.id === row2.id ? { ...r, underwritings: [{ fund: "Model Fund I", dealId: uwDeal.id, at: TODAY }] } : r)) };
const want = U.detailSchedule(uwDeal.quick.detail, { price: uwDeal.quick.purchasePrice, acquisitionDate: uwDeal.quick.acquisitionDate, years: uwDeal.quick.holdYears });
const stats = U.propertyStats(uwDeal.quick.detail, { asOf: TODAY });
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport) => {
  const ctx = await b.newContext({ viewport });
  // try: the map on Photos and map is a frame of another site, where this script may not use storage
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(JSON.parse(JSON.stringify(ws)) /* a fresh firm for each screen size: the phone's change must not reach the computer's pass */, { onSave: (s) => { saved = s; } });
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
  const usd = (v) => `$${Math.round(v).toLocaleString("en-US")}`;
  const num = (t) => Number(String(t).replace(/[^0-9.-]/g, "")) * (/\(|−/.test(t) ? -1 : 1);
  const r0 = Q.quickUnderwrite(uwDeal.quick);
  for (const [vp, name] of [[{ width: 390, height: 844 }, "a phone"], [{ width: 1440, height: 1000 }, "a computer"]]) {
    const { p, errs, ctx } = await open(b, vp);
    const main = p.locator("main");
    if (vp.width < 600) await phoneTab(p, /^Underwriter/); else await FX.openTab(p, /^Underwriter/);
    await p.waitForTimeout(800);
    const picker = p.locator("#pipeline-deal-picker");
    await picker.selectOption({ label: (await picker.locator("option").allInnerTexts()).find((t) => t.includes("Canyon Flex")) });
    await p.waitForTimeout(1200);
    const ans = main.getByTestId("uw-answer"), tiles = main.getByTestId("uw-tiles"), detail = main.getByTestId("uw-detail"), inFolds = main.getByTestId("uw-input-folds"), caps = main.getByTestId("uw-exit-caps"), folds = main.getByTestId("uw-folds");
    const y = async (l) => (await l.boundingBox()).y;
    const title = main.getByRole("heading", { name: /^Underwriter/ }).first();
    check((await y(title)) < (await y(ans)) && (await y(ans)) < (await y(tiles)) && (await y(tiles)) < (await y(detail)) && (await y(detail)) < (await y(inFolds)) && (await y(inFolds)) < (await y(caps)) && (await y(caps)) < (await y(folds)), `${name}: the order is the title, the answer, four figures, the build-up, the input folds, returns by exit cap, then the detail folds`);
    const irr = (await main.getByTestId("uw-answer-irr").innerText()).trim();
    check(irr === `${r0.irr.toFixed(1)}%` && new RegExp(`IRR · ${uwDeal.quick.holdYears}-year hold`, "i").test(await ans.innerText()), `${name}: the answer is the deal's IRR over its hold, the model's own (${irr})`);
    const line = (await main.getByTestId("uw-answer-line").innerText()).trim();
    check(line === `${r0.equityMultiple.toFixed(2)}x multiple · ${usd(r0.profit)} profit on ${usd(r0.equity)} of equity`, `${name}: under it the multiple and the profit on the equity ("${line}")`);
    const chip = main.getByTestId("uw-answer-check"), status = await chip.getAttribute("data-status"), chipText = (await chip.innerText()).trim();
    const warnings = await main.getByTestId("uw-warnings").locator("li").count();
    check((status === "good" && chipText === "Nothing to check" && warnings === 0) || (status === "warn" && chipText === `${warnings} thing${warnings === 1 ? "" : "s"} to check` && warnings > 0) || (status === "bad" && chipText === "Loses money"), `${name}: it says whether anything needs a look, and the count is the warnings listed under it ("${chipText}", ${warnings} listed)`);
    const labels = await tiles.getByTestId("uw-stat").evaluateAll((ds) => ds.map((d) => d.getAttribute("data-stat")));
    check(labels.join(", ") === "Equity multiple, Profit, Going-in cap, Yr 1 DSCR", `${name}: four figures under it (${labels.join(", ")})`);
    check((await main.locator('[data-testid="uw-stat"]').count()) === 8 && (await main.locator('[data-stat="IRR"]').count()) === 1, `${name}: the eight headline figures are all still there, each once`);
    const ab = await ans.boundingBox();
    if (vp.width >= 600) check(ab.y + ab.height < vp.height, `${name}: the answer is on the first screen, without scrolling`);
    // The input folds: closed on a deal that has a price, each with its figures on one line.
    const fid = ["uw-fold-acq", "uw-fold-ops", "uw-fold-loan", "uw-fold-cap"];
    const openNow = await Promise.all(fid.map((f) => main.getByTestId(f).evaluate((d) => d.open)));
    check(openNow.every((o) => !o), `${name}: the four input folds start closed on a deal that already has a price`);
    const sAcq = (await main.getByTestId("uw-fold-acq-summary").innerText()).trim(), sOps = (await main.getByTestId("uw-fold-ops-summary").innerText()).trim(), sLoan = (await main.getByTestId("uw-fold-loan-summary").innerText()).trim();
    check(sAcq === `${usd(uwDeal.quick.purchasePrice)} price · ${usd(uwDeal.quick.closingCosts)} closing costs`, `${name}: Acquisition's line is the price and closing costs ("${sAcq}")`);
    check(sOps === `Yr 1 NOI after the management fee ${usd(r0.years[0].noi)} · ${uwDeal.quick.holdYears}-yr hold · exit cap ${Number(uwDeal.quick.exitCapPct).toFixed(2)}%`, `${name}: Operations and exit's line is the NOI (named as after the management fee since 1.3.3.5.2: the fold held two figures both called Yr 1 NOI), the hold and the exit cap ("${sOps}")`);
    check(sLoan.startsWith(`${uwDeal.quick.ltvPct}% LTV · ${usd(r0.loan)} · `), `${name}: Loan's line is the LTV, the loan and the rate ("${sLoan}")`);
    // The base row of the exit cap table is the answer.
    const baseRow = await main.getByTestId("uw-exit-cap-base").locator("td").allInnerTexts();
    check(baseRow[1].trim() === irr, `${name}: the base case row of Returns by exit cap is the answer (${baseRow[1].trim()})`);
    await p.screenshot({ path: `${S}/uw1236-${vp.width < 600 ? "phone" : "wide"}.png`, fullPage: true });
    // Open a fold and change the exit cap: the answer moves, and still ties to the table.
    await main.getByTestId("uw-fold-ops").locator("summary").click(); await p.waitForTimeout(300);
    const cap = main.getByLabel("Exit cap", { exact: true });
    check(await cap.isVisible(), `${name}: Open shows the inputs, as before`);
    await FX.onComputer(p, async () => { await cap.fill(String(Number(uwDeal.quick.exitCapPct) + 0.5)); await cap.blur(); await p.waitForTimeout(700); }); // the Underwriter's inputs are typed on a computer (1.3.3)
    const irr2 = (await main.getByTestId("uw-answer-irr").innerText()).trim();
    const want2 = Q.quickUnderwrite({ ...uwDeal.quick, exitCapPct: Number(uwDeal.quick.exitCapPct) + 0.5 });
    check(irr2 !== irr && irr2 === `${want2.irr.toFixed(1)}%` && (await main.getByTestId("uw-exit-cap-base").locator("td").allInnerTexts())[1].trim() === irr2, `${name}: half a point on the exit cap moves the answer to the model's figure, and the table follows (${irr} to ${irr2})`);
    check(await main.getByTestId("uw-fold-ops").evaluate((d) => d.open), `${name}: the fold stays open while you type`);
    // The detail folds.
    const fo = ["uw-fold-figures", "uw-fold-flows", "uw-fold-curve"];
    check((await Promise.all(fo.map((f) => main.getByTestId(f).evaluate((d) => d.open)))).every((o) => !o), `${name}: the loan and equity figures, the cash flows and the forward curve are folds, closed`);
    const sFig = (await main.getByTestId("uw-fold-figures-summary").innerText()).trim();
    await FX.openFolds(p, "uw-folds");
    const eq = num(await main.locator('[data-testid="uw-stat"][data-stat="Equity"] div').last().innerText()), loan = num(await main.locator('[data-testid="uw-stat"][data-stat="Loan"] div').last().innerText());
    check(sFig.startsWith(`Equity ${usd(eq)} · loan ${usd(loan)} · all-in rate `) && Math.abs(eq - Math.round(want2.equity)) <= 1, `${name}: the figures fold's line is the equity and loan inside it ("${sFig}")`);
    check(await main.locator("tr", { hasText: "Net cash flow" }).first().isVisible() && await main.getByRole("heading", { name: "SOFR forward curve" }).isVisible(), `${name}: Open shows the equity cash flows and the forward curve`);
    if (vp.width < 600) {
      const t = tiles.getByTestId("uw-stat"); const a = await t.nth(0).boundingBox(), c = await t.nth(1).boundingBox(), d = await t.nth(2).boundingBox();
      check(Math.abs(a.y - c.y) < 2 && d.y > a.y + 10, "on a phone the four figures sit two across");
    }
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
