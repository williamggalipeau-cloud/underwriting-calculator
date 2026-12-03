// 1.2.4 Playwright: the detailed Underwriter, part 2 (Capital, Debt, Exit)
// and the table of returns by exit cap rate that replaced the growth-by-cap
// grid (user, 11/30). Mockup: docs/mockups/underwriter_detail_E/F/G.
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
  const num = (t) => Number(String(t).replace(/[^0-9.-]/g, "")) * (/\(|−/.test(t) ? -1 : 1);
  const C = j(R + "/lib/calculations.js");
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  await FX.openTab(p, /^Underwriter/);
  await p.waitForTimeout(800);
  const picker = p.locator("#pipeline-deal-picker");
  await picker.selectOption({ label: (await picker.locator("option").allInnerTexts()).find((t) => t.includes("Canyon Flex")) });
  await p.waitForTimeout(1200);
  const card = main.getByTestId("uw-detail");
  const q0 = uwDeal.quick, r0 = Q.quickUnderwrite(q0), X0 = U.detailTerms(q0);
  check((await card.getByTestId("uw-detail-tab").allInnerTexts()).join("|") === "Summary|Property|Rent roll|Leasing|Expenses|Capital|Debt|Exit", "Detailed has eight sub-tabs: Capital, Debt and Exit are new");

  // ── Capital ──
  await card.getByRole("tab", { name: "Capital" }).click();
  const cap = card.getByTestId("uw-capital");
  check((await cap.getByTestId("uw-project-row").count()) === q0.detail.capital.projects.length && X0.projects.length >= 3, `Capital: the sample deal's projects are listed (${X0.projects.length})`);
  check((await cap.getByTestId("uw-project-total").innerText()).includes(usd(X0.capex)) && (await cap.getByTestId("uw-project-total").innerText()).includes(`${usd(X0.lenderCapex)} from the loan`), `Capital: the total ${usd(X0.capex)}, of which ${usd(X0.lenderCapex)} from the loan`);
  check(num(await cap.getByTestId("uw-reserve").locator("span").last().innerText()) === Math.round(X0.reserveAnnual) && X0.reserveAnnual === 0.15 * 36000, `Capital: the reserve is $0.15 × 36,000 SF (${usd(X0.reserveAnnual)} a year)`);
  await FX.openFolds(p, "uw-input-folds"); await FX.openFolds(p, "uw-folds"); // 1.2.36: the inputs and the details are folds
  check((await main.getByTestId("uw-capex-from-detail").innerText()).includes(usd(X0.capex)) && (await main.getByLabel("Capex", { exact: true }).count()) === 0, "the single Capex box gives way to a note: the plan comes from the project list");
  // Add a project the loan funds: the budget, the holdback and the equity follow.
  await cap.getByTestId("uw-add-project").click();
  const newRow = cap.getByTestId("uw-project-row").last();
  await newRow.getByLabel("Project name").fill("Dock levelers");
  await newRow.getByLabel("Project year").fill("3");
  await newRow.getByLabel("Project budget").fill("50000");
  await newRow.getByLabel("Project budget").blur();
  await p.waitForTimeout(400);
  const q1 = { ...q0, detail: { ...q0.detail, capital: { ...q0.detail.capital, projects: [...q0.detail.capital.projects, U.makeProject({ project: "Dock levelers", year: 3, budget: 50000 })] } } };
  const r1 = Q.quickUnderwrite(q1);
  check((await cap.getByTestId("uw-project-total").innerText()).includes(usd(X0.capex + 50000)), "a new project is added to the total");
  const stat = async (label) => num(await main.locator(`[data-testid="uw-stat"][data-stat="${label}"] div`).last().innerText());
  check(Math.abs((await stat("Equity")) - Math.round(r1.equity)) <= 1 && Math.abs((await stat("Loan")) - Math.round(r1.loan)) <= 1, `the headline follows: equity ${usd(r1.equity)}, loan ${usd(r1.loan)}`);

  // ── Debt ──
  await card.getByRole("tab", { name: "Debt" }).click();
  const debt = card.getByTestId("uw-debt");
  const bindingId = { ltv: "uw-test-ltv", dscr: "uw-test-dscr", dy: "uw-test-dy" }[r1.sizing.binding];
  check((await debt.getByTestId(bindingId).innerText()).includes("Sets the loan") && num(await debt.getByTestId("uw-loan").locator("span").last().innerText()) === Math.round(r1.loan), `Debt: the loan ${usd(r1.loan)} is the smallest the tests allow (set by ${r1.sizing.bindingName.toLowerCase()})`);
  check(num(await debt.getByTestId("uw-orig-fee").locator("span").last().innerText()) === Math.round(r1.originationFee) && r1.originationFee > 0 && num(await debt.getByTestId("uw-holdback").locator("span").last().innerText()) === Math.round(r1.capexHoldback), `Debt: origination fee ${usd(r1.originationFee)} and the holdback ${usd(r1.capexHoldback)}`);
  // A tighter debt yield test takes the loan down.
  await debt.getByLabel("Debt yield, minimum").fill("12");
  await p.waitForTimeout(400);
  const q2 = { ...q1, detail: { ...q1.detail, debt: { ...q1.detail.debt, minDebtYieldPct: 12 } } };
  const r2 = Q.quickUnderwrite(q2);
  check(r2.sizing.binding === "dy" && r2.loan < r1.loan && (await debt.getByTestId("uw-test-dy").innerText()).includes("Sets the loan") && num(await debt.getByTestId("uw-loan").locator("span").last().innerText()) === Math.round(r2.loan), `a 12% debt yield sets the loan instead (${usd(r2.loan)})`);
  // Fixed rate, with an interest-only period.
  await debt.getByLabel("Rate type").selectOption("fixed");
  await debt.getByLabel("Fixed rate").fill("5.5");
  await debt.getByLabel("Amortization").fill("30");
  await debt.getByLabel("Interest-only").fill("2");
  await p.waitForTimeout(500);
  const q3 = { ...q2, amortYears: 30, detail: { ...q2.detail, debt: { ...q2.detail.debt, rateType: "fixed", fixedRatePct: 5.5, ioYears: 2 } } };
  const r3 = Q.quickUnderwrite(q3);
  check((await debt.getByTestId("uw-rate").innerText()).includes("5.50%") && (await debt.getByTestId("uw-rate").innerText()).includes("no rate cap"), "a fixed rate: 5.50%, and no rate cap is bought");
  check(r3.years[2].debtService > r3.years[1].debtService && Math.abs((await stat("IRR")) - Number(r3.irr.toFixed(1))) < 0.11, `two years interest-only, then amortizing; the IRR follows (${r3.irr.toFixed(1)}%)`);

  // ── Exit ──
  await card.getByRole("tab", { name: "Exit" }).click();
  const exit = card.getByTestId("uw-exit");
  const hold = Math.round(q3.holdYears);
  check((await exit.getByLabel("Exit NOI").inputValue()) === "forward" && (await exit.getByTestId("uw-exit-noi").innerText()).includes(`year ${hold + 1}`) && num(await exit.getByTestId("uw-exit-noi").locator("span").last().innerText()) === Math.round(r3.years.at(-1).exitNoi), `Exit: the sale is priced on year ${hold + 1}'s NOI (${usd(r3.years.at(-1).exitNoi)})`);
  check(num(await exit.getByTestId("uw-sale-price").locator("span").last().innerText()) === Math.round(r3.years.at(-1).salePrice), `Exit: the sale price ${usd(r3.years.at(-1).salePrice)}`);
  const beCap = Q.exitCapForIrr(q3, 10);
  check((await exit.getByTestId("uw-be-cap").innerText()).includes(beCap == null ? "—" : `${beCap.toFixed(2)}%`) && /\d+%/.test(await exit.getByTestId("uw-be-occ").innerText()), `Exit: the break-evens (the IRR is 10% at an exit cap of ${beCap == null ? "none" : beCap.toFixed(2) + "%"})`);
  await exit.getByLabel("Exit NOI").selectOption("final");
  await p.waitForTimeout(400);
  const q4 = U.withDetail({ ...q3, detail: { ...q3.detail, exit: { ...q3.detail.exit, forwardNoi: false } } });
  const r4 = Q.quickUnderwrite(q4);
  check(num(await exit.getByTestId("uw-sale-price").locator("span").last().innerText()) === Math.round(r4.years.at(-1).salePrice) && r4.years.at(-1).salePrice !== r3.years.at(-1).salePrice, `on the final year's NOI the price is ${usd(r4.years.at(-1).salePrice)}`);
  await exit.getByLabel("Exit NOI").selectOption("forward");
  await p.waitForTimeout(400);

  // ── Returns by exit cap rate ──
  const tbl = main.getByTestId("uw-exit-caps");
  const want = Q.exitCapTable(q3);
  check((await main.getByText("NOI growth × exit cap").count()) === 0 && (await tbl.locator("tbody tr").count()) === want.length, `the growth-by-cap grid is gone; one table with a row for each cap rate (${want.length})`);
  const baseTxt = await tbl.getByTestId("uw-exit-cap-base").innerText();
  check((await tbl.getByTestId("uw-exit-cap-base").count()) === 1 && baseTxt.includes(`${Number(q3.exitCapPct).toFixed(2)}%`) && baseTxt.includes("Base case") && baseTxt.includes(`${r3.irr.toFixed(1)}%`), `the deal's own exit cap is the one highlighted row, marked Base case, with the deal's IRR (${r3.irr.toFixed(1)}%)`);
  const caps = (await tbl.locator("tbody tr td:first-child").allInnerTexts()).map((t) => parseFloat(t));
  check([4, 4.5, 5, 5.5, 6, 6.5, 7].every((c) => caps.includes(c)) && caps.every((c, i) => i === 0 || c > caps[i - 1]), `4.0% to 7.0% in steps of 0.5, in order (${caps.join(", ")})`);
  const rowTxt = await tbl.locator("tbody tr").first().innerText();
  check(rowTxt.replace(/\s+/g, " ").includes(usd(want[0].salePrice)) && rowTxt.includes(`${want[0].irr.toFixed(1)}%`) && rowTxt.includes(`${want[0].equityMultiple.toFixed(2)}x`), "each row shows that cap's sale price, IRR, multiple and profit, from the model");
  await card.screenshot({ path: S + "/uw124_exit.png" });

  // ── Saved, and the asset model in step ──
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(800);
  const sv = ((saved?.new_data ?? saved?.data)?.deals ?? []).find((d) => d.id === uwDeal.id);
  check(sv && sv.quick.detail.capital.projects.length === q3.detail.capital.projects.length && sv.quick.detail.debt.rateType === "fixed" && sv.quick.detail.debt.minDebtYieldPct === 12 && sv.quick.amortYears === 30, "saved: the projects, the fixed rate and the sizing test");
  const mm = sv ? C.underwrite(sv.inputs) : null;
  const rs = sv ? Q.quickUnderwrite(sv.quick) : null;
  check(mm && Math.abs(mm.debt.loanAmount - rs.loan) < 1 && Math.abs(mm.debt.equityRequired - rs.equity) < 1 && Math.abs(mm.returns.exitValue - rs.years.at(-1).salePrice) < 1 && Math.abs(mm.returns.irr - rs.irr) < 0.01, `saved: the asset model has the same loan, equity, sale price and IRR (${rs?.irr.toFixed(2)}%)`);
  check(sv.inputs.capitalProjects.length === sv.quick.detail.capital.projects.filter((x) => x.budget > 0).length && Math.abs(sv.inputs.capexBudget - rs.capex) < 1, "saved: the asset carries the project list, and its Capex Budget is the list's total");
  // The asset's Cash Flow tab shows the reserve.
  await FX.openTab(p, "Cash Flow");
  await p.waitForTimeout(800);
  check(await shown(main.getByText("Capital reserve", { exact: true })), "Cash Flow: the capital reserve has its own line");
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── Quick mode keeps the table too ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  const m2 = p.locator("main");
  await phoneTab(p, /^Underwriter/);
  const pk = p.locator("#pipeline-deal-picker");
  await pk.selectOption({ label: (await pk.locator("option").allInnerTexts()).find((t) => t.includes("Canyon Flex")) });
  await p.waitForTimeout(1200);
  const c2 = m2.getByTestId("uw-detail");
  const widths = [];
  for (const t of ["Capital", "Debt", "Exit"]) { await c2.getByRole("tab", { name: t }).click(); await p.waitForTimeout(300); widths.push(`${t} ${await pageWidth(p)}`); await c2.screenshot({ path: `${S}/uw124_phone_${t.toLowerCase()}.png` }); }
  check(widths.every((w) => Number(w.split(" ").at(-1)) <= 390), `phone: no new sub-tab is wider than the screen (${widths.join(", ")})`);
  await m2.getByTestId("uw-exit-caps").scrollIntoViewIfNeeded();
  check((await pageWidth(p)) <= 390 && (await m2.getByTestId("uw-exit-cap-base").count()) === 1, "phone: the exit cap table fits, with its base case row");
  await m2.getByTestId("uw-exit-caps").screenshot({ path: S + "/uw124_phone_caps.png" });
  await FX.onComputer(p, async () => { await c2.getByTestId("uw-mode-quick").click(); await p.waitForTimeout(500); }); // the Underwriter's inputs are for a computer (1.3.3)
  check((await m2.getByTestId("uw-exit-cap-base").count()) === 1 && (await m2.getByTestId("uw-capex-from-detail").count()) === 0, "Quick: the same table, and the single Capex box is back");
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
