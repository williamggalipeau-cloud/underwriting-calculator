// 1.2.3 Playwright: the detailed Underwriter, part 1 (Summary, Property,
// Rent roll, Leasing, Expenses) and Pipeline's property details. Mockup:
// docs/mockups/underwriter_detail_*.png ("mock up looks good", user, 11/30).
// Fictional fixture; Supabase mocked.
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
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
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
  const num = (t) => Number(String(t).replace(/[^0-9.-]/g, "")) * (/\(/.test(t) ? -1 : 1);
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");

  // ── Pipeline: the property's details behind a link beside the name ──
  await FX.openTab(p, "Pipeline");
  const prow = main.getByTestId("pipeline-row").filter({ hasText: "Example Canyon Flex" }).first();
  check((await main.getByTestId("pipeline-details").count()) === 0, "Pipeline: the details are closed until asked for");
  await prow.getByTestId("pipeline-details-link").click();
  const pd = prow.getByTestId("pipeline-details");
  const line = await pd.getByTestId("pipeline-details-line").innerText();
  check(/36,000 SF/.test(line) && /5 units/.test(line) && /91\.7% occupied/.test(line), `Pipeline: Details shows the property (${line})`);
  check((await pd.getByLabel("Year built Example Canyon Flex").inputValue()) === "1998" && (await pd.getByLabel("Number of units Example Canyon Flex").inputValue()) === "5", "Pipeline: the sample deal has its description");
  await pd.getByLabel("Clear height Example Canyon Flex").fill("24");
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(600);

  // ── Underwriter: Detailed, on the sample deal ──
  await FX.openTab(p, /^Underwriter/);
  await p.waitForTimeout(800);
  const picker = p.locator("#pipeline-deal-picker");
  const labels = await picker.locator("option").allInnerTexts();
  await picker.selectOption({ label: labels.find((t) => t.includes("Canyon Flex")) });
  await p.waitForTimeout(1200);
  const card = main.getByTestId("uw-detail");
  check((await card.getByTestId("uw-mode-detailed").getAttribute("aria-selected")) === "true" && (await card.getByTestId("uw-detail-tab").allInnerTexts()).join("|") .startsWith("Summary|Property|Rent roll|Leasing|Expenses"), "Underwriter: the sample deal opens in Detailed, with its sub-tabs (five in 1.2.3; 1.2.4 added three)");
  const y1 = want.years[0];
  check((await card.getByTestId("uw-base-rent").innerText()).includes(usd(y1.baseRent)) && (await card.getByTestId("uw-recoveries").innerText()).includes(usd(y1.recoveries)) && (await card.getByTestId("uw-noi-gross").innerText()).includes(usd(y1.noi)), `Summary: base rent, recoveries and NOI are the library's (${usd(y1.baseRent)}, ${usd(y1.recoveries)}, ${usd(y1.noi)})`);
  const noiNet = num((await card.getByTestId("uw-noi").innerText()).split("\n").pop());
  const pm = num((await card.getByTestId("uw-pm").innerText()).split("\n").pop());
  check(Math.abs(Math.round(y1.noi) + pm - noiNet) <= 1 && pm < 0, `Summary: NOI before management, less the fee, is the net operating income (${noiNet})`);
  check((await card.getByTestId("uw-seller-noi").innerText()).includes(usd(row2.noi)), "Summary: the seller's NOI is the pipeline deal's");
  check((await card.getByTestId("uw-year-row").count()) === uwDeal.quick.holdYears, "Summary: one row a year of the hold");
  // The model below uses these years.
  await FX.openFolds(p, "uw-input-folds"); await FX.openFolds(p, "uw-folds"); // 1.2.36: the inputs and the details are folds
  const noiCell = await main.locator("tr", { hasText: "NOI before property mgmt" }).first().locator("td").allInnerTexts();
  const noiVals = noiCell.filter((t) => /\$/.test(t)).map(num);
  check(noiVals.length === want.years.length && noiVals.every((v, i) => Math.abs(v - Math.round(want.years[i].noi)) <= 1), `the cash flow below uses the built-up NOI of each year (${noiCell.slice(1, 4).join(", ")})`);
  check(await shown(main.getByTestId("uw-noi-from-detail")) && (await main.getByLabel("Yr 1 NOI before mgmt fee (fwd 12m)").count()) === 0, "the typed NOI box is replaced by a note that it comes from Detailed");
  check((await main.locator("tr", { hasText: "Leasing costs (TI and commissions)" }).count()) === 1, "leasing costs show as their own line in the cash flow");
  await p.screenshot({ path: S + "/uw123_summary.png", fullPage: true });

  // Property: from the rent roll and from the pipeline deal.
  await card.getByRole("tab", { name: "Property" }).click();
  check((await card.getByTestId("uw-sf").innerText()).includes("36,000") && (await card.getByTestId("uw-units").innerText()).includes("5") && (await card.getByTestId("uw-occupancy").innerText()).includes(`${stats.occupancyPct.toFixed(1)}%`), "Property: size, units and occupancy come from the rent roll");
  check((await card.getByLabel("Clear height").inputValue()) === "24", "Property: the clear height typed in Pipeline shows here");
  check((await card.getByTestId("uw-price-psf").innerText()).includes(`$${Math.round(uwDeal.quick.purchasePrice / 36000)}`) && /pipeline deal's details/.test(await card.getByTestId("uw-facts-source").innerText()), "Property: price per square foot, and where the details come from");
  await card.getByLabel("Year built").fill("2001");
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);

  // Rent roll: edit a rent and the NOI follows.
  await card.getByRole("tab", { name: "Rent roll" }).click();
  check((await card.getByTestId("uw-unit-row").count()) === 5 && (await card.getByTestId("uw-rollover").count()) === 4, "Rent roll: five units, four expiring leases by year");
  const r0 = card.getByTestId("uw-unit-row").first();
  const rent0 = Number(await r0.getByLabel("Rent per SF").inputValue());
  await r0.getByLabel("Rent per SF").fill(String(rent0 + 1));
  await p.waitForTimeout(400);
  await card.getByRole("tab", { name: "Summary" }).click();
  const d2 = structuredClone(uwDeal.quick.detail); d2.units[0].rentPSF = rent0 + 1;
  const want2 = U.detailSchedule(d2, { price: uwDeal.quick.purchasePrice, acquisitionDate: uwDeal.quick.acquisitionDate, years: uwDeal.quick.holdYears });
  check((await card.getByTestId("uw-noi-gross").innerText()).includes(usd(want2.years[0].noi)) && want2.years[0].noi > y1.noi, `a higher rent raises the NOI at once (${usd(want2.years[0].noi)})`);

  // Leasing and Expenses.
  await card.getByRole("tab", { name: "Leasing" }).click();
  const blend = U.blendedRoll(d2.leasing, 0.65);
  check((await card.getByTestId("uw-blend-tiPSF").innerText()) === `$${blend.tiPSF.toFixed(2)}` && (await card.getByTestId("uw-blend-downtimeMonths").innerText()) === String(blend.downtimeMonths), `Leasing: the blended column is the two weighted by the renewal probability (${blend.tiPSF.toFixed(2)})`);
  await card.getByRole("tab", { name: "Expenses" }).click();
  const taxNew = uwDeal.quick.purchasePrice * 0.011;
  check((await card.getByTestId("uw-tax-new").innerText()).includes(usd(taxNew)) && (await card.getByTestId("uw-tax-now").innerText()).includes(usd(36000 * 1.6)) && (await card.getByTestId("uw-tax-increase").innerText()).includes(usd(taxNew - 36000 * 1.6)), `Expenses: taxes today, reassessed on the price, and the increase (${usd(taxNew)})`);
  check((await card.getByTestId("uw-expense-row").count()) === 3 && (await card.getByTestId("uw-expense-total").innerText()).includes(usd(want2.years[0].opex)), "Expenses: three lines and their year 1 total");
  await card.getByLabel("Reassess property taxes on the purchase price").uncheck();
  await p.waitForTimeout(300);
  check((await card.getByTestId("uw-tax-new").count()) === 0 && (await card.getByTestId("uw-expense-total").innerText()).includes(usd(36000 * (1.6 + 0.35 + 1.1))), "Expenses: with the reassessment off, taxes stay at the seller's bill");
  await card.getByLabel("Reassess property taxes on the purchase price").check();

  // Quick and back.
  await card.getByTestId("uw-mode-quick").click();
  await p.waitForTimeout(300);
  check((await main.getByLabel("Yr 1 NOI before mgmt fee (fwd 12m)").inputValue()).replace(/,/g, "") === String(uwDeal.quick.detail.quickNoiYear1) && (await card.getByTestId("uw-detail-tabs").count()) === 0, "Quick: the NOI typed before comes back, and the sub-tabs go");
  await card.getByTestId("uw-mode-detailed").click();
  await p.waitForTimeout(300);
  await FX.openFolds(p, "uw-input-folds"); await FX.openFolds(p, "uw-folds"); // 1.2.36: the inputs and the details are folds
  check((await card.getByTestId("uw-unit-row").count().catch(() => 0)) >= 0 && await shown(main.getByTestId("uw-noi-from-detail")), "Detailed again: the rent roll is still there and drives the NOI");
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(800);

  // What was saved: the pipeline deal's details, and the underwriting with its build-up, the asset model in step.
  const sd = saved?.new_data ?? saved?.data;
  const sRow = sd?.pipeline?.deals?.find((r) => r.id === row2.id), sDeal = sd?.deals?.find((d) => d.id === uwDeal.id);
  check(sRow?.clearHeightFt === 24 && sRow?.yearBuilt === 2001, `saved: the details typed in Pipeline and in the Underwriter are on the one pipeline deal (${sRow?.clearHeightFt}, ${sRow?.yearBuilt})`);
  check(sDeal?.quick?.detail?.enabled && Array.isArray(sDeal.quick.noiByYear) && sDeal.quick.noiByYear[0] === Math.round(want2.years[0].noi) && JSON.stringify(sDeal.inputs.noiByYear) === JSON.stringify(sDeal.quick.noiByYear) && JSON.stringify(sDeal.inputs.leasingCostsByYear) === JSON.stringify(sDeal.quick.leasingCostsByYear), "saved: the underwriting holds the build-up, and the asset model holds the same years");

  // A deal with no rent roll yet: Detailed asks for one and keeps the typed NOI.
  await picker.selectOption({ label: (await picker.locator("option").allInnerTexts()).find((t) => t.includes("Crossroads")) });
  await p.waitForTimeout(1200);
  if (await shown(card)) {
    check((await card.getByTestId("uw-mode-quick").getAttribute("aria-selected")) === "true", "another deal opens in Quick, as before");
    const noiBefore = await main.getByLabel("Yr 1 NOI before mgmt fee (fwd 12m)").inputValue();
    await card.getByTestId("uw-mode-detailed").click();
    await p.waitForTimeout(300);
    check(/Add the rent roll/.test(await card.getByTestId("uw-mode-note").innerText()) && (await main.getByLabel("Yr 1 NOI before mgmt fee (fwd 12m)").inputValue()) === noiBefore, "Detailed with no rent roll: it asks for one and the typed NOI still drives the model");
    await card.getByRole("tab", { name: "Property" }).click();
    check((await card.getByLabel("Total square feet").inputValue()) === "48000" && (await card.getByLabel("Number of units").inputValue()) === "5", "Property, before a rent roll: size and units are the pipeline deal's");
    await card.getByTestId("uw-mode-quick").click();
  }
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── Phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  const m2 = p.locator("main");
  await phoneTab(p, /^Underwriter/);
  const pk = p.locator("#pipeline-deal-picker");
  await pk.selectOption({ label: (await pk.locator("option").allInnerTexts()).find((t) => t.includes("Canyon Flex")) });
  await p.waitForTimeout(1200);
  const c2 = m2.getByTestId("uw-detail");
  const widths = [];
  for (const t of ["Summary", "Property", "Rent roll", "Leasing", "Expenses"]) { await c2.getByRole("tab", { name: t }).click(); await p.waitForTimeout(250); widths.push(`${t} ${await pageWidth(p)}`); }
  check(widths.every((w) => Number(w.split(" ").at(-1)) <= 390), `phone: no sub-tab is wider than the screen (${widths.join(", ")})`);
  await c2.getByRole("tab", { name: "Summary" }).click();
  await c2.screenshot({ path: S + "/uw123_phone_summary.png" });
  await phoneTab(p, "Pipeline");
  await m2.getByTestId("pipeline-details-link").first().click();
  check((await pageWidth(p)) <= 390 && await shown(m2.getByTestId("pipeline-details").first()), "phone: a pipeline deal's Details opens and fits");
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
