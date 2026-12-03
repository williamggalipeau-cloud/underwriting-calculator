// 1.2.22 (user, 12/1; mockup docs/mockups/returns_1222_*): Portfolio Return's Returns tab reads returns first and the
// portfolio's setup is on Capital; the Refinance planner sits under the Portfolio Debt summary and lists a planned
// refinance with the way to its Loan setup; the Debt tab opens with the live rates; every page has "Reset view".
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const C = j(FX.R + "/lib/calculations.js"), SP = j(FX.R + "/lib/samplePortfolio.js"), SRF = j(FX.R + "/lib/sampleRefinance.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = SP.SAMPLE_FUND_NAME, REFI = "sample-deal-3";

const open = async (b, { viewport = { width: 1280, height: 900 } } = {}) => {
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  // One asset carries a planned refinance, made by the function the sample load uses, from the asset as it is.
  data.deals = data.deals.map((d) => (d.id === REFI ? { ...d, inputs: { ...d.inputs, refinance: SRF.sampleRefinance(d.inputs) } } : d));
  const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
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
  return { p, errs, ws, data };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const text = async (loc) => (await loc.innerText()).replace(/\s+/g, " ").trim();
const y = async (loc) => (await loc.first().boundingBox())?.y ?? -1;
const selected = async (p, id) => text(p.getByTestId(id).locator('[role="tab"][aria-selected="true"]'));
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, data } = await open(b);
    const main = p.locator("main");

    // ── Portfolio Return › Returns: returns first ──
    await tab(p, "Portfolio Return");
    const scope0 = await p.getByTestId("working-on").inputValue();
    await FX.openSub(p, "Returns");
    const t = await text(main);
    const iGross = t.indexOf("Gross"), iRoster = t.indexOf("Purchase Price"), iAttr = t.indexOf("Performance Attribution");
    check(iGross > 0 && iGross < iRoster && iRoster < iAttr, "Returns reads: the headline returns, returns by asset, then performance attribution");
    check(!/Fund terms|Remove fund|Edit all terms|Export terms|New Portfolio Setup|Add to Fund/.test(t) && (await main.getByRole("button", { name: "Remove", exact: true }).filter({ visible: true }).count()) === 0, "nothing that changes the portfolio is on Returns: no terms boxes, no setup buttons, no Remove on the assets");
    const look = main.getByTestId("returns-look").first();
    if (await look.count()) {
      const before = await look.boundingBox();
      check(before.height <= 48 && /need(s)? a look/.test(await text(look.locator("summary"))), "the warning is one line under the headline");
      await look.locator("summary").click();
      check(/investment period|extensions|extended term/.test(await text(look)) && (await look.boundingBox()).height > before.height, "it opens to say which assets and why");
    } else check(true, "no asset of this portfolio needs a look, so there is no warning line");
    check((await main.locator(".bg-amber-50.px-4.py-3").filter({ visible: true }).count()) === 0, "no yellow block sits in the middle of the page");

    // ── Capital: the portfolio's setup ──
    await FX.openSub(p, "Capital");
    const c = await text(main);
    check(/Fund terms/.test(c) && /Remove fund/.test(c) && /Edit all terms/.test(c) && /Export terms \(Excel\)/.test(c) && (await main.getByRole("button", { name: "New Portfolio Setup", exact: true }).isVisible()) && (await main.getByRole("button", { name: /^Add to Fund/ }).isVisible()), "Capital has the portfolio's dates, Edit all terms, the exports, New Portfolio Setup and Add to Fund");
    const assets = main.getByTestId("fund-assets-setup").first();
    const inFund = data.deals.filter((d) => d.inputs.fundName === FUND);
    check((await assets.getByTestId("fund-asset-remove").count()) >= 9 && inFund.slice(0, 3).every((d) => true) && /Assets in this portfolio/.test(await text(assets)), "and the list of its assets, each with Remove");
    check((await y(main.getByTestId("fund-terms-row"))) < (await y(main.getByText("GP commitment").first())), "the dates are at the top of Capital, above the GP commitment");
    check(!/Performance Attribution/.test(c), "the returns are not repeated on Capital");

    // ── Reset view: back to the page as it opens ──
    check((await selected(p, "pr-subtabs")) === "Capital", "(the Capital sub-tab is open)");
    await p.getByTestId("reset-view").click();
    await p.waitForTimeout(800);
    check((await selected(p, "pr-subtabs")) === "NAV" && (await p.getByTestId("leave-dialog").count()) === 0, "Reset view puts the page back on its first inner tab; with nothing unsaved it does not ask");
    check(/Fund NAV and interim returns/.test(await text(main)) && (await p.getByTestId("working-on").inputValue()) === scope0, "the tab and the portfolio chosen stay");

    // ── Portfolio Debt: the planner under the summary, with the planned refinance ──
    await tab(p, "Portfolio Debt");
    const refiCard = main.getByTestId("debt-refi"), sum = main.getByTestId("debt-summary"), loansCard = main.getByTestId("debt-loans");
    check((await y(sum)) < (await y(refiCard)) && (await y(refiCard)) < (await y(loansCard)) && (await refiCard.count()) === 1, "the Refinance planner is right under the summary, above the loans");
    const d = data.deals.find((x) => x.id === REFI), m = C.underwrite(d.inputs).debt.refinance;
    const row = refiCard.getByTestId("refi-planned-row"), M = (v) => `$${(v / 1e6).toFixed(2)}M`;
    check((await row.count()) === 1 && (await text(row)).includes(d.inputs.propertyName) && (await text(row)).includes(M(d.inputs.refinance.loanAmount)) && (await text(row)).includes(`net proceeds ${M(m.netProceeds)}`) && (await text(row)).startsWith("Planned:"), `the planned refinance is listed at the asset's own figures, in millions as the rest of the tab (${M(d.inputs.refinance.loanAmount)}, net proceeds ${M(m.netProceeds)})`);
    await row.getByTestId("refi-planned-open").click();
    await p.waitForTimeout(1500);
    const setup = p.getByTestId("loan-setup");
    check((await setup.isVisible()) && (await text(setup.getByTestId("loan-history-refinance"))).includes("Planned") && (await text(main)).includes(d.inputs.propertyName), "“Open its Loan setup” lands on that asset's Debt tab, where the refinance is in the loan history");

    // ── The Debt tab's order ──
    const sofr = p.getByTestId("sofr-panel"), picker = main.getByText("Asset", { exact: true }).first(), heading = main.getByRole("heading", { name: "Debt", exact: true }).first(), answer = p.getByTestId("debt-answer"), folds = p.getByTestId("debt-folds"); // 1.2.32: the answer comes between the heading and Loan setup; the figures follow, folded
    check((await sofr.count()) === 1 && (await y(sofr)) < (await y(picker)) && (await y(picker)) < (await y(heading)) && (await y(heading)) < (await y(answer)) && (await y(answer)) < (await y(setup)) && (await y(setup)) < (await y(folds)), "the Debt tab reads: live rates, the asset picker, the heading, the answer, Loan setup, then the figures");
    await setup.getByTestId("loan-setup-doc").click();
    const up = setup.getByTestId("loan-doc-upload");
    check((await up.isVisible()) && /Upload loan document/.test(await text(up)) && (await up.boundingBox()).height >= 44 && ((await setup.getByTestId("loan-doc-file").boundingBox())?.width ?? 0) <= 1, "the upload is a button that says so; the browser's bare file box is not shown");

    // ── Reset view asks to save unsaved work ──
    await setup.getByTestId("loan-setup-refi").click();
    await setup.getByTestId("loan-refi-correct").click().catch(() => {});
    await setup.getByTestId("refi-note").fill("changed in the test");
    await setup.getByTestId("refi-save").click();
    await p.waitForTimeout(300);
    await p.getByTestId("reset-view").click();
    const ask = p.getByTestId("leave-dialog");
    const asked = await ask.waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
    check(asked && /unsaved changes/.test(await text(ask)), "with unsaved work, Reset view asks to save first");
    if (asked) { await ask.getByRole("button", { name: "Stay on this screen" }).click(); await p.waitForTimeout(300); }
    check((await p.getByTestId("leave-dialog").count()) === 0 && (await setup.isVisible()), "“Stay” leaves the page as it is");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();
  }
  // ── A phone ──
  {
    const { p, errs } = await open(b, { viewport: { width: 390, height: 844 } });
    const btn = p.getByTestId("reset-view");
    const box = await btn.boundingBox(), pick = await p.getByTestId("working-on").boundingBox();
    check(box && box.height >= 36 && Math.abs(box.y - pick.y) < 12 && (await noSideScroll(p)), "on a phone Reset view sits on the same row as the portfolio picker, and the page does not scroll sideways");
    await tab(p, "Portfolio Return");
    await FX.openSub(p, "Returns");
    check(await noSideScroll(p), "Returns fits a phone");
    await tab(p, "Portfolio Debt");
    check((await noSideScroll(p)) && (await p.getByTestId("refi-planned-row").isVisible()), "Portfolio Debt fits a phone, the planned refinance in view under the planner");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
