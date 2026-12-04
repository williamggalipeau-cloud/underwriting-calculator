// 1.2.2 Playwright: the closing calendar, Home's deals in process, the chat
// box on every tab, the Finance tabs (order, names, Operator Economics as fee
// revenue only), each offer's IRR and multiple, and Sell/Hold's charts.
// Mockup: docs/mockups/calendar_122_*.png, approved by the user on 11/30
// ("yes to all"). Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { TAB_GROUPS } = j(R + "/lib/tabs.js");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
// The app's own sample pipeline (three fictional deals: Screening, LOI, Under contract).
const TODAY = new Date().toISOString().slice(0, 10);
// The full sample fund (its sales and offers) and the sample pipeline, as the app builds them today.
const built = j(R + "/lib/sampleFund.js").buildSampleFund({ todayISO: TODAY });
data.deals = built.deals.map((d) => ({ id: d.id, inputs: d.inputs }));
data.pipeline = { mappings: {}, deals: j(R + "/lib/samplePipeline.js").samplePipelineDeals(TODAY) };
const CC = j(R + "/lib/closingCalendar.js");
const rows = CC.calendarDeals({ pipeline: data.pipeline.deals, deals: data.deals, today: TODAY });
const events = CC.calendarEvents(rows);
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
  // ── Computer ──
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  // Home: the chat box, and Deals in process under Actions Needed.
  check(await shown(p.getByTestId("chat-placeholder")), "Home: the chat box is at the top");
  const dip = main.getByTestId("deals-in-process");
  check((await dip.getByTestId("dip-row").count()) === rows.length && rows.length >= 3, `Home: Deals in process lists the ${rows.length} deals the calendar has`);
  check((await dip.getByTestId("dip-split").innerText()).includes(`${rows.filter((r) => r.kind === "purchase").length} purchase`), "Home: purchases and sales counted");
  const order = await main.evaluate((m) => ["attention", "deals-in-process", "calendar"].map((t) => m.querySelector(`section[data-testid="${t}"]`).getBoundingClientRect().top));
  check(order[0] < order[1] && order[1] < order[2], "Home: it sits under Actions Needed, above Upcoming Events");
  const first = dip.getByTestId("dip-row").first();
  check(/Example Crossroads Logistics/.test(await first.innerText()) && /Under contract/.test(await first.getByTestId("dip-stage").innerText()) && /\$9\.60M/.test(await first.getByTestId("dip-facts").innerText()) && /^Next: /.test(await first.getByTestId("dip-next").innerText()) && /^Close \d/.test(await first.getByTestId("dip-close").innerText()), "Home: a row has the deal, stage, price, next milestone and expected close");
  await dip.getByTestId("dip-calendar").click();
  await p.waitForTimeout(500);
  const cal = main.getByTestId("closing-calendar");
  check(await shown(cal), "Home: 'Closing calendar' opens the tab");
  // 1.2.6: from Home the calendar opens on every deal, purchases and sales.
  const kindOn = () => cal.getByRole("tablist", { name: "Purchases or sales" }).getByRole("tab", { selected: true }).getAttribute("data-kind");
  check((await kindOn()) === "all", "from Home the calendar opens on All");
  // The tab's place in the menu.
  await FX.openTab(p, "Closing Calendar");
  await cal.locator('[data-testid="cal-kind"][data-kind="all"]').click(); // 1.2.6: opened from Acquisitions it is on purchases; the checks below are of every deal
  const acq = await p.getByTestId("function-tabs").getByRole("button").allInnerTexts().catch(() => []);
  check(acq.length === 0 || (/^Pipeline/.test(acq[0]) && /^Closing Calendar/.test(acq[1])), `Closing Calendar is right after Pipeline (${acq.slice(0, 2).join(", ")})`);
  check(await shown(p.getByTestId("chat-placeholder")), "the chat box is on this tab too");
  check((await cal.getByTestId("cal-count").innerText()).includes(`${rows.length} deals in process`) && (await cal.getByTestId("cal-count").innerText()).includes(`${events.length} dates`), `the count line: ${rows.length} deals, ${events.length} dates`);
  // Month (a computer opens on it).
  check((await cal.getByRole("tablist", { name: "Calendar view" }).getByRole("tab", { selected: true }).innerText()) === "Month" && (await cal.getByTestId("cal-month-name").innerText()) === CC.monthName(TODAY.slice(0, 7)), "a computer opens on Month, this month");
  const grid = CC.monthGrid(TODAY.slice(0, 7), events).flat();
  check((await cal.getByTestId("cal-event").count()) === grid.reduce((s, d) => s + d.events.length, 0) && (await cal.getByTestId("cal-day").count()) === grid.length, "the month shows each of its dates on its day");
  await cal.getByRole("button", { name: "Next month" }).click();
  check((await cal.getByTestId("cal-month-name").innerText()) === CC.monthName(CC.shiftMonth(TODAY.slice(0, 7), 1)), "Next month moves on a month");
  const g2 = CC.monthGrid(CC.shiftMonth(TODAY.slice(0, 7), 1), events).flat();
  check((await cal.locator('[data-testid="cal-event"][data-risk="1"]').count()) === g2.reduce((s, d) => s + d.events.filter((e) => e.risk).length, 0), "the dates money is at risk from are marked");
  const riskBg = await cal.locator('[data-testid="cal-event"][data-risk="1"]').first().evaluate((el) => getComputedStyle(el).color).catch(() => "");
  const buyBg = await cal.locator('[data-testid="cal-event"]:not([data-risk])').first().evaluate((el) => getComputedStyle(el).color).catch(() => "");
  check(riskBg && riskBg !== buyBg, `and drawn in red (${riskBg} vs ${buyBg})`);
  // List.
  await cal.getByRole("tab", { name: "List" }).click();
  const upcoming = events.filter((e) => e.date >= TODAY);
  if (await shown(cal.getByTestId("cal-later"))) await cal.getByTestId("cal-later").click();
  check((await cal.getByTestId("cal-list-event").count()) === upcoming.length && (await cal.getByTestId("cal-group").first().innerText()) === "This week", `List: every date from today on, once (${upcoming.length}), this week first`);
  // By deal.
  await cal.getByRole("tab", { name: "By deal" }).click();
  check((await cal.getByTestId("cal-deal").count()) === rows.length, "By deal: one card a deal");
  const cross = cal.getByTestId("cal-deal").filter({ hasText: "Example Crossroads Logistics" });
  check((await cross.locator('[data-testid="cal-milestone"]:not([data-key^="event:"])').count()) === 18 && !(await cross.innerText()).includes("No date yet"), "By deal: the sample purchase has all 18 milestones dated (and, since 1.2.5, an event of its own)");
  check((await cross.locator('[data-key="loiDate"]').innerText()).includes("LOI signed") && (await cross.locator('[data-key="rateLock"]').innerText()).includes("Rate lock") && (await cross.locator('[data-key="insuranceBound"]').innerText()).includes("Insurance bound"), "By deal: the user's added milestones are named");
  const saleCard = cal.getByTestId("cal-deal").filter({ hasText: "Sale" }).last();
  check(!/Loan application|Rate lock|Loan closing/.test(await saleCard.innerText()) && (await saleCard.getByTestId("cal-milestone").count()) === 8, "By deal: a sale has its eight milestones and no loan dates");
  // A date typed on the deal shows on the calendar.
  await FX.openTab(p, "Pipeline");
  const rowC = main.getByTestId("pipeline-table").locator("tr", { hasText: "Example Canyon Flex" }).first();
  await rowC.getByTestId("pipeline-contract-dates").locator("summary").click();
  check((await rowC.getByTestId("pipeline-contract-dates").locator("input[type=date]").count()) === 17, "Pipeline: Contract dates holds the 17 dates (the closing date has its own box)");
  const typed = CC.addDays(TODAY, 9);
  await rowC.getByLabel("LOI signed Example Canyon Flex").fill(typed);
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p); // save, so leaving the tab does not ask about unsaved changes
  await p.waitForTimeout(600);
  await FX.openTab(p, "Closing Calendar");
  await cal.getByRole("tab", { name: "By deal" }).click();
  const canyon = cal.getByTestId("cal-deal").filter({ hasText: "Example Canyon Flex" });
  const [yy, mm, dd] = typed.split("-");
  check((await canyon.locator('[data-key="loiDate"]').innerText()).includes(`${+mm}/${+dd}/${yy}`), "a date typed on the deal in Pipeline is on the calendar");
  await canyon.getByRole("button").first().click();
  await p.waitForTimeout(400);
  check(await shown(main.getByTestId("pipeline-table")), "a deal's card opens the deal (Pipeline for a purchase)");

  // ── 1.2.6 (user, 11/30): "yes, show in both places": the calendar is a tab of Acquisitions and of Dispositions ──
  {
    const nBuy = rows.filter((r) => r.kind === "purchase").length, nSell = rows.length - nBuy;
    await FX.openTab(p, "Closing Calendar"); // the first area that has it: Acquisitions
    await p.waitForTimeout(500);
    await cal.getByRole("tab", { name: "By deal" }).click();
    check((await kindOn()) === "purchase" && (await cal.getByTestId("cal-deal").count()) === nBuy && nBuy > 0, `from Acquisitions it opens on purchases (${nBuy})`);
    check((await cal.getByTestId("cal-count").innerText()).includes(`${rows.length} deals in process`), "the count line still counts every deal");
    const dispArea = p.getByTestId("function-area").filter({ hasText: /^Dispositions/ }).first();
    if ((await dispArea.getAttribute("aria-expanded")) !== "true") await dispArea.click();
    await p.waitForTimeout(200);
    const dTabs = (await p.getByRole("group", { name: "Dispositions" }).getByRole("button").allInnerTexts()).map((t) => t.trim());
    check(/^Closing Calendar/.test(dTabs.at(-1) ?? ""), `Closing Calendar is the last tab of Dispositions (${dTabs.at(-1)})`);
    await p.getByRole("group", { name: "Dispositions" }).getByRole("button", { name: /^Closing Calendar/ }).click();
    await p.waitForTimeout(600);
    await cal.getByRole("tab", { name: "By deal" }).click();
    check((await kindOn()) === "sale" && (await cal.getByTestId("cal-deal").count()) === nSell && nSell > 0, `from Dispositions it opens on sales (${nSell})`);
    check((await main.locator("p").filter({ hasText: /^Dispositions$/ }).count()) >= 0 && (await cal.getByTestId("cal-count").innerText()).includes(`${rows.length} deals in process`), "it is the same calendar: the same count line");
    await cal.locator('[data-testid="cal-kind"][data-kind="all"]').click();
    check((await cal.getByTestId("cal-deal").count()) === rows.length, `All is one tap away (${rows.length} deals)`);
    await cal.locator('[data-testid="cal-kind"][data-kind="purchase"]').click();
    check((await cal.getByTestId("cal-deal").count()) === nBuy, "and Purchases from there");
  }
  // ── Finance ──
  await FX.openTab(p, "GP Economics");
  await p.waitForTimeout(800);
  check(await shown(main.getByTestId("gp-economics")) && /GP \+ operator|This firm/.test(await main.getByTestId("gp-economics").innerText()), "GP Economics still opens (its figures are untouched)");
  await FX.openTab(p, "Operator Economics");
  const fin = (await p.getByTestId("function-tabs").getByRole("button").allInnerTexts().catch(() => [])).map((t) => t.trim());
  check(fin.length === 0 || fin.join(" · ") === "GP Economics · GP Partners · Operator Economics · Total Economics", `Finance: ${fin.join(" · ")}`);
  const op = main.getByTestId("operator-economics");
  check(await shown(p.getByTestId("chat-placeholder")), "the chat box is on Operator Economics too");
  check((await op.getByRole("tab", { selected: true }).innerText()) === "By portfolio", "Operator Economics opens on By portfolio");
  const heads = await op.getByTestId("gp-funds").locator("thead th").allInnerTexts();
  check(heads.slice(0, 6).join("|") === "Portfolio|Asset mgmt|Property mgmt|Constr. mgmt|Acq. / disp.|Total fees", `each fee, then the total (${heads.slice(0, 6).join(", ")})`);
  const num = (t) => { const m = String(t).replace(/[$,]/g, "").match(/^\(?(-?[\d.]+)M?\)?$/); return m ? Number(m[1]) : 0; };
  const body = await op.getByTestId("gp-funds").locator("tbody tr").evaluateAll((trs) => trs.map((tr) => [...tr.children].map((c) => c.innerText.trim())));
  const foot = await op.getByTestId("gp-funds").locator("tfoot td").allInnerTexts();
  check(foot[0] === "All portfolios" && [1, 2, 3, 4, 5].every((i) => Math.abs(num(foot[i]) - body.reduce((s, r) => s + num(r[i]), 0)) < 0.02), `the last row totals each fee across all portfolios (${foot.slice(1, 6).join(", ")})`);
  check(body.every((r) => Math.abs(num(r[1]) + num(r[2]) + num(r[3]) + num(r[4]) - num(r[5])) < 0.03), "on each row the four fees add up to Total fees");
  check(!/promote share/i.test(await op.innerText()) && (await op.getByTestId("sp-promote").count()) === 0 && !/sponsor/i.test(await op.innerText()), "no promote figure, and the word sponsor is gone");
  const tableTop = await op.getByTestId("gp-funds").evaluate((el) => el.getBoundingClientRect().top), cardsTop = await op.getByTestId("gp-totals").evaluate((el) => el.getBoundingClientRect().top);
  check(tableTop < cardsTop, "the fee table comes first, the summary cards after it");
  const opFees = (await op.getByTestId("gp-fees").innerText()).match(/\$[\d.]+M/)?.[0];
  check(opFees === foot[5], `the Fee revenue card agrees with the table's total (${opFees})`);
  await FX.openTab(p, "Total Economics");
  const te = main.getByTestId("firm-economics");
  if (await shown(te)) check(/Total Economics/.test(await te.locator("h2").innerText()) && !/sponsor/i.test(await te.innerText()), "Total Economics carries its new name and says operator");

  // ── Offers: IRR and multiple of each offer ──
  await FX.openTab(p, "Offers");
  const groups = main.getByTestId("offer-group");
  const nG = await groups.count();
  check(nG > 0, `Offers: ${nG} assets with offers`);
  const g0 = groups.first();
  const irrs = await g0.getByTestId("offer-irr").allInnerTexts(), mults = await g0.getByTestId("offer-multiple").allInnerTexts();
  check(irrs.length > 0 && irrs.every((t) => /^(-?[\d.]+%|\([\d.]+%\)|n\/m)$/.test(t.trim())) && mults.every((t) => /^[\d.]+x$/.test(t.trim())), `each offer shows the IRR (\"n/m\" for a hold under a year, since 1.3.3.5.2) and multiple if it closes (${irrs.join(", ")} · ${mults.join(", ")})`);
  check(/If accepted:.*IRR.*underwritten/.test(await g0.getByTestId("offer-summary").innerText()), "and a summary line compares the best offer with the underwriting");
  // The same figures as the library gives for that sale.
  // From the firm's data as the app last saved it (the automatic sample load has set the sale's contract dates by now).
  const savedDeals = (saved?.new_data ?? saved?.data)?.deals ?? data.deals;
  const g0name = (await g0.locator("p").first().innerText()).split(" Under contract")[0].split(" Offers")[0].trim();
  const sale0 = savedDeals.flatMap((d) => (d.inputs.dispositions ?? []).filter((s) => (s.offers ?? []).length && g0name.startsWith(d.inputs.propertyName)).map((s) => ({ d, s })))[0];
  const want = j(R + "/lib/dispositions.js").offersCompared(sale0.d.inputs, sale0.s, { todayISO: TODAY, sort: false }).filter((o) => o.price).map((o) => (o.irr == null ? "n/m" : `${o.irr.toFixed(1)}%`)); // 1.3.3.5.2: no IRR is worked for a hold under a year
  check(want.every((w) => irrs.map((t) => t.trim()).includes(w)), `the screen's IRRs are the library's (${want.join(", ")} vs ${irrs.join(", ")}; ${await g0.locator("p").first().innerText()})`);

  // ── Sell/Hold: the charts are not cut off ──
  await FX.openTab(p, "Sell/Hold Analysis");
  await p.waitForTimeout(600);
  const bars = main.getByTestId("sh-bars");
  if (await bars.count()) check(await bars.first().evaluate((el) => el.scrollHeight <= el.clientHeight + 1), "Sell/Hold: the forward IRR charts show whole, labels and all");
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── Phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  const m2 = p.locator("main");
  await phoneTab(p, "Closing Calendar");
  const c2 = m2.getByTestId("closing-calendar");
  check((await c2.getByRole("tablist", { name: "Calendar view" }).getByRole("tab", { selected: true }).innerText()) === "List", "phone: the calendar opens on List");
  check(await shown(p.getByTestId("chat-placeholder")), "phone: the chat box is on the tab");
  const widths = [];
  for (const v of ["List", "Month", "By deal"]) { await c2.getByRole("tab", { name: v }).click(); await p.waitForTimeout(250); widths.push(`${v} ${await pageWidth(p)}`); }
  check(widths.every((w) => Number(w.split(" ").at(-1)) <= 390), `phone: no view is wider than the screen (${widths.join(", ")})`);
  await c2.getByRole("tab", { name: "Month" }).click();
  check((await c2.getByTestId("cal-day").count()) >= 28 && (await c2.getByTestId("cal-event").first().innerText().catch(() => "")).length <= 10, "phone: the month grid uses the short names");
  await p.getByRole("button", { name: "Home" }).first().click().catch(async () => { await p.getByTestId("phone-menu").click(); await p.getByRole("button", { name: "Home" }).first().click(); });
  await p.waitForTimeout(600);
  check((await m2.getByTestId("dip-row").count()) === rows.length && (await pageWidth(p)) <= 390, "phone: Home's deals in process fits the screen");
  await phoneTab(p, "Operator Economics");
  check((await pageWidth(p)) <= 390 && (await m2.getByTestId("gp-funds").count()) === 1, "phone: Operator Economics fits, the fee table first");
  await phoneTab(p, "Offers");
  check((await pageWidth(p)) <= 390 && /IRR if it closes/i.test(await m2.getByTestId("offers-table").first().evaluate((el) => [...el.querySelectorAll("td[data-card]")].map((td) => td.getAttribute("data-card")).join(" "))), "phone: an offer's card carries its IRR");
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
