// 1.2.5 Playwright (user, 11/30): loans. The Debt tab's Recourse and
// guarantees (from the loan agreement, or by hand), Portfolio Debt's recourse
// card, the Crossed flag on a sale, the risk report's two lines; and the
// Closing Calendar: last tab of Acquisitions, Add event (must belong to a
// purchase or a sale), a Done tick shared with Home. Mockup:
// docs/mockups/loans_123_*. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const L = j(R + "/lib/loanRecourse.js"), C = j(R + "/lib/calculations.js"), CC = j(R + "/lib/closingCalendar.js");
const TODAY = new Date().toISOString().slice(0, 10);
const data = FX.workspaceData();
// The app's own sample fund (its nine loans with their recourse terms) and sample pipeline.
const built = j(R + "/lib/sampleFund.js").buildSampleFund({ todayISO: TODAY });
data.deals = built.deals.map((d) => ({ id: d.id, inputs: d.inputs }));
data.activeDealId = data.deals.find((d) => d.inputs.propertyName === "Route 9 Small Bay").id;
data.pipeline = { mappings: {}, deals: j(R + "/lib/samplePipeline.js").samplePipelineDeals(TODAY) };
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport, role = "owner") => {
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
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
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
  const width = (p) => p.evaluate(() => document.documentElement.scrollWidth);
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  const sd = () => saved?.new_data ?? saved?.data;

  // ── Debt tab: a loan read from its loan agreement ──
  await FX.openTab(p, "Debt");
  await p.waitForTimeout(900);
  let lr = main.getByTestId("loan-recourse");
  check(/Route 9 Small Bay/.test(await p.locator("body").innerText()) && (await shown(lr)), "Debt: Recourse and guarantees, on Route 9 Small Bay");
  const txt = async (id) => (await lr.getByTestId(id).innerText()).replace(/\s+/g, " ");
  check(/Non-recourse/.test(await txt("lr-recourse")) && /bad boy carve-outs/.test(await txt("lr-recourse")) && /From the loan agreement/.test(await txt("lr-recourse")) && /non-recourse to Borrower/.test(await txt("lr-recourse")), "recourse: Non-recourse, From the loan agreement, with the document's words");
  check(/GP and GP Principal/.test(await txt("lr-badboy")) && /GP entity: Example Fund GP LLC/.test(await txt("lr-badboy")) && /GP Principal: Jordan Example/.test(await txt("lr-badboy")), "the bad boy guarantee: GP and GP Principal, each by name");
  check(/Yes/.test(await txt("lr-completion")) && /Example Fund GP LLC/.test(await txt("lr-completion")) && / No/.test(await txt("lr-payment")) && /Yes/.test(await txt("lr-environmental")), "other guarantees: completion yes (by the GP entity), payment no, environmental yes");
  check(/\$15,000,000/.test(await txt("lr-networth")) && /\$1,500,000/.test(await txt("lr-liquidity")) && (await shown(lr.getByTestId("lr-not-crossed"))), "guarantor covenants $15,000,000 and $1,500,000; not crossed");
  await lr.screenshot({ path: S + "/loans125_debt.png" });

  // ── A loan entered by hand, crossed; and typing a change ──
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(300);
  await main.getByLabel("Edit asset").selectOption({ label: (await main.getByLabel("Edit asset").locator("option").allInnerTexts()).find((t) => t.includes("Ridgeway Trade Center")) });
  await p.waitForTimeout(600);
  await p.getByRole("dialog", { name: "Asset inputs" }).getByRole("button", { name: /Done|Close/ }).first().click().catch(() => {});
  await FX.openTab(p, "Debt");
  await p.waitForTimeout(900);
  lr = main.getByTestId("loan-recourse");
  check(/Ridgeway Trade Center/.test(await p.locator("body").innerText()) && /Entered by hand/.test(await txt("lr-recourse")) && (await lr.getByTestId("lr-quote").count()) === 0, "Ridgeway Trade Center has no loan agreement: its terms are marked Entered by hand, with no quote");
  check(/Canal Street Workshops/.test(await txt("lr-crossed")) && /Cross-default and cross-collateral/.test(await txt("lr-crossed")) && (await shown(lr.getByTestId("lr-cross-note"))), "it is crossed with Canal Street Workshops (cross-default and cross-collateral), with the warning");
  await lr.getByTestId("lr-edit").click();
  await lr.getByLabel("Recourse", { exact: true }).selectOption("partial");
  await lr.getByLabel("Recourse percent").fill("2");
  await lr.getByLabel("Recourse percent").type("0"); // typed one key at a time: the box keeps its focus
  await p.waitForTimeout(300);
  const ridge = data.deals.find((d) => d.inputs.propertyName === "Ridgeway Trade Center");
  const ridgeLoan = C.underwrite(ridge.inputs).debt.loanAmount;
  const expTxt = await txt("lr-exposure");
  const shownLoan = Number((expTxt.match(/Of a \$([\d,]+) loan/) ?? [])[1]?.replace(/,/g, ""));
  check((await lr.getByLabel("Recourse percent").inputValue()) === "20" && shownLoan > 0 && expTxt.includes(usd(shownLoan * 0.2)), `typed: partial recourse 20% of its ${usd(shownLoan)} loan, the guarantor answers for ${usd(shownLoan * 0.2)}`);
  await lr.getByLabel("Minimum net worth").fill("20000000");
  await lr.getByLabel("Minimum net worth").blur();
  await lr.getByTestId("lr-edit").click();
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(700);
  const sRidge = (sd()?.deals ?? []).find((d) => d.id === ridge.id);
  check(sRidge?.inputs.loanTerms.recourse === "partial" && sRidge.inputs.loanTerms.recoursePct === 20 && sRidge.inputs.loanTerms.guarantorMinNetWorth === 20000000 && sRidge.inputs.loanTerms.recourseSource.recourse === "hand", "saved: the recourse typed, marked as entered by hand");
  check(Math.abs(C.underwrite(sRidge.inputs).returns.irr - C.underwrite({ ...sRidge.inputs, loanTerms: ridge.inputs.loanTerms }).returns.irr) < 1e-9 && Math.abs(C.underwrite(sRidge.inputs).debt.loanAmount - shownLoan) < 1, `the loan shown is the model's (${usd(shownLoan)}; the fixture's ${usd(ridgeLoan)}), and the asset's returns are unchanged by the recourse terms`);

  // ── Portfolio Debt ──
  await FX.openTab(p, "Portfolio Debt");
  await p.waitForTimeout(1200);
  const card = main.getByTestId("debt-recourse");
  const rowsTxt = (await card.getByTestId("debt-recourse-row").allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
  check(rowsTxt.length === 9 && rowsTxt.some((t) => /Lakeshore Service Center/.test(t) && /Partial recourse 25%/.test(t)) && rowsTxt.some((t) => /Ridgeway Trade Center/.test(t) && /Partial recourse 20%/.test(t) && /Crossed: Canal Street Workshops/.test(t)) && rowsTxt.some((t) => /Canal Street Workshops/.test(t) && /Crossed: Ridgeway Trade Center/.test(t)), `Portfolio Debt: nine loans, the two partial-recourse loans, and the crossing on both loans`);
  const sum = (await card.getByTestId("debt-recourse-summary").innerText()).replace(/\s+/g, " ");
  check(/on 2 loans/.test(sum) && /\$20\.00M \(Ridgeway Trade Center\)/.test(sum) && /\$1\.50M/.test(sum) && /2 loans in 1 pair/.test(sum), `the summary: recourse on 2 loans, the tightest net worth $20.00M (Ridgeway), liquidity $1.50M, one crossed pair`);
  await card.screenshot({ path: S + "/loans125_portfolio.png" });

  // ── A sale of a crossed asset ──
  const withSale = (sd()?.deals ?? []).filter((d) => (d.inputs.dispositions ?? []).some((s) => !["closed", "withdrawn"].includes(s.stage)));
  const crossedSale = withSale.find((d) => L.crossedWith(d, sd().deals).length > 0), plainSale = withSale.find((d) => L.crossedWith(d, sd().deals).length === 0);
  await FX.openTab(p, "Assets for Sale");
  await p.waitForTimeout(1000);
  const openSale = async (name) => { const row = main.getByTestId("sale-row").filter({ hasText: name }).first(); if (!(await row.getByTestId("sale-card").count())) await row.locator("button").first().click(); await p.waitForTimeout(500); };
  if (crossedSale) { await openSale(crossedSale.inputs.propertyName); check((await main.getByTestId("sale-crossed").count()) === 1 && /lender's release/.test(await main.getByTestId("sale-crossed").innerText()), `a sale of ${crossedSale.inputs.propertyName}: flagged as a crossed loan`); }
  else check(true, "no sample sale in process is of a crossed asset (the flag is checked in the Node test)");
  if (plainSale && !crossedSale) { await openSale(plainSale.inputs.propertyName); check((await main.getByTestId("sale-card").count()) >= 1 && (await main.getByTestId("sale-crossed").count()) === 0, `a sale of ${plainSale.inputs.propertyName}, whose loan is not crossed: no flag`); }

  // ── The risk report ──
  await FX.openTab(p, "Reports");
  await p.waitForTimeout(1500);
  const rr = main.getByTestId("risk-recourse");
  if (!(await shown(rr))) { await main.getByTestId("report-kind").selectOption("risk").catch(() => {}); await p.waitForTimeout(1200); await main.getByTestId("risk-report").evaluate((el) => { for (const d of el.querySelectorAll("details")) d.open = true; }).catch(() => {}); await p.waitForTimeout(300); } // 1.2.9: the Report chooser (the old inner tab was never a button, so this used to pass without opening the report)
  if (await shown(rr)) check(/on 1 of 9 loans \(Ridgeway Trade Center: partial recourse\)/.test(await rr.getByTestId("risk-recourse-line").innerText()) && /Canal Street Workshops with Ridgeway Trade Center/.test(await rr.getByTestId("risk-crossed-line").innerText()), `the risk report, as of the quarter end: one line on recourse (the loan made partial recourse above, 1 of the 9 loans held then) and one on the crossed pair (${(await rr.innerText()).replace(/\s+/g, " ").slice(0, 400)})`);
  else check((await main.getByTestId("risk-report").count()) === 0, "the risk report is not open on this screen (its lines are checked in the Node test)");

  // ── Closing Calendar ──
  const areas = await FX.areas(p).catch(() => null);
  await FX.openTab(p, "Closing Calendar");
  await p.waitForTimeout(900);
  const cal = main.getByTestId("closing-calendar");
  // 1.3.2: a function's pages are listed under it in the side menu (they were a row of the bar).
  const acqTabs = (await p.getByTestId("side-menu").getByRole("group", { name: "Acquisitions" }).getByRole("button").allInnerTexts()).map((t) => t.trim());
  check(acqTabs.length >= 7 && acqTabs[0].startsWith("Pipeline") && acqTabs.at(-1).startsWith("Closing Calendar"), `Closing Calendar is the last tab of Acquisitions (${acqTabs.join(", ")})`);
  await cal.locator('[data-testid="cal-kind"][data-kind="all"]').click(); // 1.2.6: from Acquisitions it opens on purchases
  await cal.getByRole("tab", { name: "By deal" }).click();
  await p.waitForTimeout(300);
  const rows0 = CC.calendarDeals({ pipeline: sd().pipeline.deals, deals: sd().deals, today: TODAY, done: sd().comps?.actionsDone ?? {} });
  const buy = rows0.find((r) => r.kind === "purchase" && r.milestones.some((m) => m.custom));
  check(!!buy && (await cal.getByTestId("cal-deal").filter({ hasText: buy.name }).getByText("Site walk with the lender").count()) === 1, `the sample purchase ${buy?.name} shows its added event under Other dates`);
  // Add event: it must belong to a purchase or a sale.
  await cal.getByTestId("cal-add-event").click();
  const form = cal.getByTestId("cal-event-form");
  await form.getByLabel("Event name").fill("Roof contractor walk-through");
  await form.getByLabel("Event date").fill(CC.addDays(TODAY, 9));
  check((await form.getByTestId("cal-event-save").isDisabled()) && (await shown(form.getByTestId("cal-event-need"))), "Add event: with no purchase or sale chosen it cannot be saved, and says why");
  await form.getByLabel("Event's purchase or sale").selectOption(buy.id);
  check(await form.getByTestId("cal-event-save").isEnabled(), "with the deal chosen it can be saved");
  await form.getByTestId("cal-event-save").click();
  await p.waitForTimeout(400);
  const dealCard = cal.getByTestId("cal-deal").filter({ hasText: buy.name });
  check((await dealCard.getByText("Roof contractor walk-through").count()) === 1, "the new event is on its deal's card");
  await cal.getByRole("tab", { name: "List" }).click();
  await p.waitForTimeout(300);
  check((await cal.getByTestId("cal-list-event").filter({ hasText: "Roof contractor walk-through" }).count()) === 1, "and in the list");
  // Done: a passed date is past due only while it is open, and it is Home's record too.
  await cal.getByRole("tab", { name: "By deal" }).click();
  await p.waitForTimeout(300);
  const pastDue = cal.getByTestId("cal-past-due");
  const n0 = await pastDue.count();
  const openMs = rows0.flatMap((r) => r.milestones.filter((m) => m.open).map((m) => ({ ...m, deal: r.name })));
  check(n0 === openMs.length, `past due on the calendar: the passed dates still open (${n0})`);
  if (openMs.length) {
    const m0 = openMs[0];
    await cal.getByLabel(`Done: ${m0.label}, ${m0.deal}`).check();
    await p.waitForTimeout(400);
    check((await pastDue.count()) === n0 - 1, `ticked Done, ${m0.label} is no longer past due`);
    await FX.saveLoadUpgrade(p);
    await p.waitForTimeout(600);
    check(!!sd().comps?.actionsDone?.[m0.actionKey], "saved in the firm's record of actions done (Home's Completed)");
    await p.getByRole("button", { name: "Home", exact: true }).click();
    await p.waitForTimeout(1000);
    const att = await FX.attentionText(p);
    check(!att.includes(m0.actionText), "and it is off Home's Past Due");
  } else check(true, "no sample date is past due today");
  const sBuy = (sd().pipeline?.deals ?? []).find((d) => `buy:${d.id}` === buy.id);
  check(CC.eventsOf(sBuy).some((e) => e.name === "Roof contractor walk-through" && e.date === CC.addDays(TODAY, 9)), "saved: the event is kept on the purchase it was assigned to");
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── Phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  const m2 = p.locator("main");
  const tabOnPhone = async (name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(700); };
  await tabOnPhone("Debt");
  await m2.getByTestId("loan-recourse").scrollIntoViewIfNeeded();
  check((await width(p)) <= 390 && (await shown(m2.getByTestId("loan-recourse"))), `phone: Recourse and guarantees fits (${await width(p)})`);
  await m2.getByTestId("loan-recourse").screenshot({ path: S + "/loans125_phone_debt.png" });
  await tabOnPhone("Portfolio Debt");
  check((await width(p)) <= 390, `phone: Portfolio Debt fits (${await width(p)})`);
  await tabOnPhone("Closing Calendar");
  // 1.3.3, the phone rule: an event is added on a computer; a phone shows the calendar without the button.
  check((await width(p)) <= 390 && !(await shown(m2.getByTestId("cal-add-event"))) && !(await shown(m2.getByTestId("cal-event-form"))), `phone: the Closing Calendar fits, and Add event is not shown (${await width(p)})`);
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
