// 1.3.3.2 Playwright (the user, 12/3: "on each page that has a modeling tool, didn't we discuss adding a Reset button
// to return the page to it's default?"; scoped 12/3: "All six", "Leave it out", "Ask first", "Replace both"): the one
// Reset button on every page where figures are tried out, on the sample firm. On each page: a figure is changed, Reset
// puts the page back to what it opened with, and what is saved is read back. Where the figures are saved for the firm
// Reset asks first, and Cancel changes nothing. Also the box renamed Property Use Mix. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const X = j(FX.R + "/lib/reset.js"), VM = j(FX.R + "/lib/valuationMethods.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = "Model Fund I";

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner" } = {}) => {
  saved = null;
  // A pipeline candidate for Portfolio Impact: the sample fund's own first asset, not yet in a portfolio (no figure made up).
  const data = FX.workspaceData();
  const first = data.deals.find((d) => d.id === "sample-deal-1");
  data.deals.push({ id: "fx-candidate", inputs: { ...first.inputs, propertyName: `${first.inputs.propertyName} (candidate)`, fundName: "" } });
  const ws = { id: "w1", name: "Test Capital Partners LLC", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); localStorage.setItem("baywise-phone-line", "seen"); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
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
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [], dialogs = [], say = { yes: true };
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { dialogs.push(d.message()); if (say.yes) d.accept(); else d.dismiss(); });
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4500);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(1500);
  return { p, errs, ctx, ws, dialogs, say };
};
const tab = async (p, name) => { await FX.showMenu(p); await FX.openTab(p, name); await p.waitForTimeout(1200); };
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(800); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const btn = (p, id) => p.getByTestId(X.resetPage(id).testId);
// The button as every page shows it: named Reset, the height of Return Stress Testing's, with a hint.
const looks = async (p, id) => { const b = btn(p, id); if ((await b.count()) !== 1) return `count ${await b.count()}`; const box = await b.boundingBox(); const t = (await b.innerText()).trim(); return t === "Reset" && box && Math.round(box.height) === 36 && (await b.getAttribute("title")) ? "" : `${t} ${box?.height}`; };
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, ctx, ws, dialogs, say } = await open(b);

    // ── Portfolio Debt → Refinance planner (never saved: no question) ──
    await tab(p, "Portfolio Debt");
    const refi = p.getByTestId("debt-refi");
    check((await looks(p, "refiplanner")) === "" && (await btn(p, "refiplanner").isDisabled()) && (await btn(p, "refiplanner").evaluate((e) => !!e.closest('[data-testid="debt-refi"]'))), `Portfolio Debt: Reset is in the refinance planner, greyed out as the page opens (${await looks(p, "refiplanner")})`);
    const res0 = (await p.getByTestId("refi-result").innerText()).replace(/\s+/g, " ");
    const loan0 = await refi.getByLabel("Refinance loan").inputValue();
    await refi.getByLabel("Rate (%)").fill("7.25");
    await refi.getByLabel("Max LTV (%)").fill("55");
    const loans = await refi.getByLabel("Refinance loan").locator("option").evaluateAll((o) => o.map((x) => x.value));
    if (loans.length > 1) await refi.getByLabel("Refinance loan").selectOption(loans[1]);
    await p.waitForTimeout(300);
    check((await btn(p, "refiplanner").isEnabled()) && (await p.getByTestId("refi-result").innerText()).replace(/\s+/g, " ") !== res0, "with a rate, an LTV and the loan changed, Reset can be pressed and the result has moved");
    const d0 = dialogs.length;
    await btn(p, "refiplanner").click(); await p.waitForTimeout(300);
    check(dialogs.length === d0 && (await refi.getByLabel("Rate (%)").inputValue()) === String(X.REFI_PLANNER_START.ratePct) && (await refi.getByLabel("Max LTV (%)").inputValue()) === String(X.REFI_PLANNER_START.maxLtvPct) && (await refi.getByLabel("Refinance loan").inputValue()) === loan0, "Reset, with no question: the first loan and the starting terms");
    check((await p.getByTestId("refi-result").innerText()).replace(/\s+/g, " ") === res0 && (await btn(p, "refiplanner").isDisabled()), "the result is the one the page opened with, and Reset is greyed out again");

    // ── Distribution Analysis → Distribute (never saved) ──
    await tab(p, "Distribution Analysis");
    check((await looks(p, "distribute")) === "" && (await btn(p, "distribute").isDisabled()), `Distribution Analysis: Reset beside Distribute, greyed out as the page opens (${await looks(p, "distribute")})`);
    const amt0 = (await p.getByTestId("dist-amount").innerText()).trim();
    await p.getByLabel("Distribution value").fill("40"); await p.waitForTimeout(300);
    const amt40 = (await p.getByTestId("dist-amount").innerText()).trim();
    await p.getByLabel("Distribution basis").selectOption("amount"); await p.waitForTimeout(300);
    check((await btn(p, "distribute").isEnabled()) && amt40 !== amt0, `40% moves the distribution (${amt0} → ${amt40}) and Reset can be pressed`);
    const d1 = dialogs.length;
    await btn(p, "distribute").click(); await p.waitForTimeout(300);
    check(dialogs.length === d1 && (await p.getByLabel("Distribution basis").inputValue()) === "pct" && (await p.getByLabel("Distribution value").inputValue()) === "100" && (await p.getByTestId("dist-amount").innerText()).trim() === amt0 && (await btn(p, "distribute").isDisabled()), "Reset, with no question: 100% of what can be distributed, the same distribution as the page opened with");

    // ── Portfolio Impact (never saved) ──
    await tab(p, "Portfolio Impact");
    check((await looks(p, "impact")) === "" && (await btn(p, "impact").isDisabled()), `Portfolio Impact: Reset beside Compare against, greyed out as the page opens (${await looks(p, "impact")})`);
    const cands = p.getByTestId("impact-candidates").locator("input[type=checkbox]");
    const nC = await cands.count();
    check(nC > 0, `the sample firm has pipeline deals to try (${nC})`);
    await cands.first().check(); await p.waitForTimeout(1500);
    await p.getByLabel("Compare against").selectOption("owned"); await p.waitForTimeout(800);
    check((await btn(p, "impact").isEnabled()) && (await cands.first().isChecked()), "with a candidate ticked and another comparison, Reset can be pressed");
    const d2 = dialogs.length;
    await btn(p, "impact").click(); await p.waitForTimeout(500);
    check(dialogs.length === d2 && !(await cands.first().isChecked()) && (await p.getByLabel("Compare against").inputValue()) === "all" && (await btn(p, "impact").isDisabled()), "Reset, with no question: no candidate ticked, compared against owned and other pipeline assets");

    // ── Valuation → Value by method (saved on the asset: asks first) ──
    await tab(p, "Valuation");
    const card = p.getByTestId("value-by-method");
    await card.scrollIntoViewIfNeeded();
    check((await looks(p, "valuation")) === "" && (await card.getByText("Put every rate back to where it starts").count()) === 0, `Value by method: Reset at the top of the card; the old link is gone (${await looks(p, "valuation")})`);
    const assetId = await p.getByTestId("vm-asset").inputValue();
    // Put the asset at its start first, whatever the sample set, so "greyed out" can be seen.
    if (await btn(p, "valuation").isEnabled()) { await btn(p, "valuation").click(); await p.waitForTimeout(600); }
    check(await btn(p, "valuation").isDisabled(), "with every rate where it starts, Reset is greyed out");
    await p.getByTestId("vm-more").click(); await p.waitForTimeout(200);
    const cost = p.getByTestId("vm-rate-costPct");
    const input = (await cost.evaluate((e) => e.tagName)) === "INPUT" ? cost : cost.locator("input");
    const start = await input.inputValue();
    const chosen0 = (await p.getByTestId(`vm-value-${VM.METHOD_IDS[0]}`).innerText()).trim();
    await input.fill(String((Number(start) || 0) + 7)); await input.blur(); await p.waitForTimeout(600);
    check((await btn(p, "valuation").isEnabled()) && (await input.inputValue()) !== start, `a setting moved off its start (${start} → ${await input.inputValue()}): Reset can be pressed`);
    say.yes = false; const d3 = dialogs.length;
    await btn(p, "valuation").click(); await p.waitForTimeout(400);
    check(dialogs.length === d3 + 1 && dialogs.at(-1) === X.resetQuestion("valuation") && (await input.inputValue()) !== start && (await btn(p, "valuation").isEnabled()), "Reset asks first, in the words of the list; Cancel changes nothing");
    say.yes = true;
    await btn(p, "valuation").click(); await p.waitForTimeout(600);
    check((await input.inputValue()) === start && (await btn(p, "valuation").isDisabled()) && (await p.getByTestId(`vm-value-${VM.METHOD_IDS[0]}`).innerText()).trim() === chosen0, "Reset: the setting is back where it starts, and the worked value is the one before the change");
    await save(p);
    const vmSaved = sd(ws).deals.concat(sd(ws).savedDeals ?? []).find((d) => d.id === assetId)?.inputs?.valueMethod;
    check(!vmSaved || VM.SETTING_KEYS.every((k) => !(k in vmSaved)), `what is saved on the asset keeps no rate or setting (${JSON.stringify(vmSaved ?? null)})`);

    // ── Sell/Hold Analysis (saved on the portfolio: asks first) ──
    await tab(p, "Sell/Hold Analysis");
    await FX.allAssets(p); // the decisions of every asset are on the All assets view
    const main = p.locator("main");
    check((await looks(p, "sellhold")) === "" && (await main.getByRole("button", { name: "Reset to base plan" }).count()) === 0 && (await main.getByRole("button", { name: "Use suggested decisions" }).count()) === 1, `Sell/Hold: Reset beside the decision date; "Reset to base plan" is gone (${await looks(p, "sellhold")})`);
    if (await btn(p, "sellhold").isEnabled()) { await btn(p, "sellhold").click(); await p.waitForTimeout(800); }
    const today = await p.evaluate(() => new Date().toLocaleDateString("en-CA"));
    const date = main.getByLabel("Decision date");
    check((await btn(p, "sellhold").isDisabled()) && (await date.inputValue()) === today, "on the base plan with today's decision date, Reset is greyed out");
    // A scenario saved first: Reset must keep it.
    await main.getByRole("button", { name: "Use suggested decisions" }).click(); await p.waitForTimeout(1200);
    await main.getByPlaceholder(/Scenario name/).fill("Reset keeps this"); await main.getByRole("button", { name: "Save current decisions" }).click(); await p.waitForTimeout(600);
    const later = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
    await date.fill(later); await p.waitForTimeout(1200);
    const picks = await main.locator("tbody select").evaluateAll((els) => els.map((e) => e.value));
    check((await btn(p, "sellhold").isEnabled()) && (await date.inputValue()) === later, `with decisions set (${picks.filter((v) => v !== "base").length} off the base plan) and the decision date moved, Reset can be pressed`);
    say.yes = false; const d4 = dialogs.length;
    await btn(p, "sellhold").click(); await p.waitForTimeout(400);
    check(dialogs.length === d4 + 1 && dialogs.at(-1) === X.resetQuestion("sellhold") && (await date.inputValue()) === later, "Reset asks first; Cancel changes nothing");
    say.yes = true;
    await btn(p, "sellhold").click(); await p.waitForTimeout(1500);
    const picksAfter = await main.locator("tbody select").evaluateAll((els) => els.filter((e) => !e.disabled).map((e) => e.value));
    check((await date.inputValue()) === today && picksAfter.length > 0 && picksAfter.every((v) => v === "base") && (await btn(p, "sellhold").isDisabled()), `Reset: every asset on its base plan (${picksAfter.length}) and the decision date today`);
    check((await main.getByText("Reset keeps this").count()) === 1, "the saved scenario is still listed");
    await save(p);
    const sh = sd(ws).funds?.[FUND]?.sellHold ?? {};
    check(!X.sellHoldChanged(sh, today) && (sh.scenarios ?? []).some((s) => s.name === "Reset keeps this") && !("capRates" in sh) && !("refi" in sh), `what is saved on the portfolio: the base plan, and the scenario kept (${Object.keys(sh).join(", ")})`);
    await p.screenshot({ path: FX.outDir() + "/reset1332_sellhold.png" });

    // ── Reports → Risk report → TI funding scenario (saved on the portfolio: asks first) ──
    await tab(p, "Reports");
    await p.getByTestId("report-kind").selectOption("risk"); await p.waitForTimeout(2500);
    const rk = p.getByTestId("risk-report");
    const acts = rk.getByTestId("ti-actions");
    check((await acts.count()) === 1 && (await looks(p, "tiscenario")) === "" && (await btn(p, "tiscenario").isDisabled()), `Risk report: Reset in the scenario box under the TI table, greyed out with no actions (${await looks(p, "tiscenario")})`);
    const cell = rk.getByTestId("ti-cell").filter({ hasText: /\d/ }).first();
    await cell.click(); await p.waitForTimeout(200);
    await acts.getByLabel("TI action").selectOption("cut"); await acts.getByLabel("Cut percent").fill("50");
    await acts.getByRole("button", { name: "Add to scenario" }).click(); await p.waitForTimeout(1500);
    check((await rk.getByTestId("ti-action-list").locator("li").count()) === 1 && (await btn(p, "tiscenario").isEnabled()) && (await rk.getByLabel("Show with scenario actions").isChecked()), "one action added: Reset can be pressed");
    say.yes = false; const d5 = dialogs.length;
    await btn(p, "tiscenario").click(); await p.waitForTimeout(400);
    check(dialogs.length === d5 + 1 && dialogs.at(-1) === X.resetQuestion("tiscenario") && (await rk.getByTestId("ti-action-list").locator("li").count()) === 1, "Reset asks first; Cancel keeps the action");
    say.yes = true;
    await btn(p, "tiscenario").click(); await p.waitForTimeout(1500);
    check((await rk.getByTestId("ti-action-list").count()) === 0 && (await btn(p, "tiscenario").isDisabled()) && !(await rk.getByLabel("Show with scenario actions").isChecked()), "Reset: no action left, and the table shows the plan as it is");
    await save(p);
    check(((sd(ws).funds?.[FUND]?.tiScenario?.actions) ?? []).length === 0, "what is saved on the portfolio has no scenario action");

    // ── Return Stress Testing keeps its two buttons; the Underwriter has none ──
    await tab(p, "Return Stress Testing");
    check((await p.locator('[data-reset="stress"]').count()) === 1 && (await p.getByTestId("stress-reset").innerText()).trim() === "Reset" && (await p.getByTestId("stress-reset-all").innerText()).trim() === "Reset all", "Return Stress Testing keeps Reset and Reset all");
    await tab(p, "Underwriter");
    check((await p.locator("main [data-reset]").count()) === 0, "the Underwriter has no Reset (the user: \"Leave it out\")");

    // ── Property Use Mix ──
    await tab(p, "Portfolio Summary");
    check((await p.getByTestId("fs-mix-box").getByText("Property Use Mix", { exact: true }).count()) === 1 && !/Office and industrial mix/.test(await p.locator("main").innerText()), "Portfolio Summary: the box is named Property Use Mix");
    await tab(p, "Rent Roll");
    check((await p.locator("main").getByText("Property Use Mix", { exact: true }).count()) >= 1 && !/Office and industrial mix/.test(await p.locator("main").innerText()), "Rent Roll: Property Use Mix");
    check(errs.length === 0, `no page errors (${errs.join(" | ").slice(0, 300)})`);
    await ctx.close();
  }

  // ── Read Only: no Reset where the figures are saved; Reset stays where nothing is saved ──
  {
    const { p, errs, ctx } = await open(b, { role: "viewer" });
    await tab(p, "Sell/Hold Analysis");
    check((await btn(p, "sellhold").count()) === 0, "Read Only, Sell/Hold: no Reset");
    await tab(p, "Valuation");
    check((await p.getByTestId("value-by-method").count()) === 1 && (await btn(p, "valuation").count()) === 0, "Read Only, Value by method: no Reset");
    await tab(p, "Portfolio Debt");
    await p.getByTestId("debt-refi").getByLabel("Rate (%)").fill("8"); await p.waitForTimeout(200);
    check(await btn(p, "refiplanner").isEnabled(), "Read Only, refinance planner: a figure can be tried and Reset pressed (nothing is saved)");
    await btn(p, "refiplanner").click(); await p.waitForTimeout(200);
    check((await p.getByTestId("debt-refi").getByLabel("Rate (%)").inputValue()) === "6.5" && errs.length === 0, "and it puts the starting rate back");
    await ctx.close();
  }

  // ── On a phone: a phone views, so no Reset is shown, and nothing is wider than the screen ──
  {
    const { p, errs, ctx } = await open(b, { viewport: { width: 390, height: 844 } });
    for (const name of ["Sell/Hold Analysis", "Portfolio Debt", "Distribution Analysis", "Portfolio Impact", "Valuation"]) {
      await tab(p, name);
      const shown = await p.locator("main [data-reset][data-edit]").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).length);
      check(shown === 0 && (await noSideScroll(p)), `on a phone, ${name}: no Reset shown, no side scroll (${shown})`);
    }
    // Return Stress Testing is the one page where a phone can move the figures (a replay), so its Reset stays.
    await tab(p, "Return Stress Testing");
    await p.getByTestId("replay-2008").click(); await p.waitForTimeout(1500);
    const sr = p.getByTestId("stress-reset");
    check(await sr.isVisible() && !(await sr.isDisabled()) && (await noSideScroll(p)), "on a phone, Return Stress Testing: Reset is shown after a replay, no side scroll");
    await sr.click(); await p.waitForTimeout(600);
    check(await sr.isDisabled(), "on a phone, Return Stress Testing: Reset puts the factors back");
    check(errs.length === 0, `no page errors on a phone (${errs.join(" | ").slice(0, 300)})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} failed` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
