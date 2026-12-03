// 1.2.7 Playwright (user, 12/1): a sold asset is locked (read everything, change nothing; an administrator
// unlocks for 24 hours with a reason); Active Leasing opens on every unit able to lease now, longest vacant
// first, with "All" in the asset list; IC memos are listed in the Library and the two document tabs.
// Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const D = j(FX.R + "/lib/dispositions.js"), SL = j(FX.R + "/lib/soldLock.js"), H = j(FX.R + "/lib/home.js");
const data = FX.workspaceData();
data.activeDealId = "test-active";
const SOLD = "test-active", SOLD_NAME = "Sold Test Asset";
{
  // The fixture's asset with a rent roll, sold on 10/15/2026 to a named buyer.
  const d = data.deals.find((x) => x.id === SOLD);
  const sale = { ...D.makeSale({ reason: "plan_complete" }), id: "sale-127", offers: [{ id: "o1", buyer: "Placeholder Buyer LLC", price: 9_400_000, selected: true }] };
  d.inputs = D.closeSale({ ...d.inputs, propertyName: SOLD_NAME, acquisitionDate: "2024-01-15", dispositions: [sale] }, sale.id, { date: "2026-10-15", price: 9_400_000 });
  const TODAY = new Date().toISOString().slice(0, 10);
  data.pipeline = { mappings: {}, deals: j(FX.R + "/lib/samplePipeline.js").samplePipelineDeals(TODAY) };
}
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null, notes = "";
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport, role = "owner", wsData = data) => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: JSON.parse(JSON.stringify(wsData)), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; notes += JSON.stringify(s.changes ?? []); } });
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
const sd = () => saved?.new_data ?? saved?.data;
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(400); };
const savedSold = () => (sd()?.deals ?? []).find((d) => d.id === SOLD)?.inputs;
const phoneTab = async (p, name) => {
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  await FX.openTab(p, name);
  await p.waitForTimeout(500);
};
const pick = async (p, value) => { await p.locator("#asset-picker").selectOption(value); await p.waitForTimeout(500); };

(async () => {
  const b = await chromium.launch();
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  const TODAY = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });

  check((await p.getByTestId("chat-prompt").innerText()) === "Ask a question or say what you want to do", "the chat box reads: Ask a question or say what you want to do (1.2.39)");
  // ── Active Leasing: every unit able to lease now ──
  await FX.openTab(p, "Active Leasing");
  await p.waitForTimeout(600);
  await save(p);
  const fundDeals = (sd()?.deals ?? []).filter((d) => d.inputs?.fundName?.trim());
  const av = H.availableUnits(fundDeals, { todayISO: TODAY });
  check((await p.locator("#asset-picker").inputValue()) === "all", "Active Leasing opens on All in the asset list");
  check(/^All/.test(await p.locator("#asset-picker option").first().innerText()), "All is the first choice in the asset list");
  const rows = main.getByTestId("vacant-table").locator("tbody tr");
  check(av.rows.length > 0 && (await rows.count()) >= Math.min(av.rows.length, 1) && (await main.getByTestId("vacant-count").innerText()).startsWith(`${av.rows.length} unit`), `the list counts the units able to lease now across the portfolios, as the app's own function does (${av.rows.length})`);
  check((await main.getByTestId("vacant-units").locator("h3").innerText()).startsWith("Available Units"), "it is headed Available Units");
  const firstRow = await rows.first().innerText();
  check(firstRow.includes(av.rows[0].asset) && firstRow.includes(String(av.rows[0].daysVacant)), `longest vacant first: ${av.rows[0].asset}, ${av.rows[0].daysVacant} days`);
  check(!(await main.getByTestId("vacant-units").innerText()).includes(SOLD_NAME) && !av.rows.some((r) => r.dealId === SOLD), "a sold asset has nothing to lease and is left out");
  check(!(await p.getByTestId("sold-lock").isVisible().catch(() => false)), "no lock bar on the All view");
  // The asset list: sold assets last, under Sold, with a lock.
  const soldGroup = p.locator('#asset-picker optgroup[label="Sold"] option');
  check((await soldGroup.count()) >= 1 && (await soldGroup.allInnerTexts()).some((t) => t.includes("🔒") && t.includes(SOLD_NAME)), "the asset list shows sold assets last, under Sold, with a lock");
  check(!(await p.locator('#asset-picker optgroup:not([label="Sold"]) option').allInnerTexts()).some((t) => t.includes(SOLD_NAME)), "a sold asset is not mixed in with the assets held");
  // One asset, then back to All.
  const one = av.rows[0];
  await pick(p, one.dealId);
  check((await main.getByTestId("vacant-count").innerText()).startsWith(`${av.rows.filter((r) => r.dealId === one.dealId).length} unit`) && (await p.locator("#asset-picker").inputValue()) === one.dealId, "picking an asset shows that asset's units");
  await pick(p, "all");
  check((await main.getByTestId("vacant-count").innerText()).startsWith(`${av.rows.length} unit`), "and All brings every unit back");

  // ── The sold asset: locked ──
  await pick(p, SOLD);
  const bar = p.getByTestId("sold-lock");
  check((await bar.getAttribute("data-state")) === "locked" && /Sold 10\/15\/2026 · locked/.test(await p.getByTestId("sold-lock-title").innerText()), "a sold asset carries the bar: Sold 10/15/2026, locked");
  check(/Placeholder Buyer LLC/.test(await bar.innerText()) && /\$9,400,000/.test(await bar.innerText()) && /cannot be changed/.test(await bar.innerText()), "the bar names the buyer and the price, and says it cannot be changed");
  check(!(await main.getByRole("button", { name: "Add prospect" }).isVisible().catch(() => false)), "Active Leasing: no new prospect on a locked asset");
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(600);
  check(await bar.isVisible(), "the bar is on the Rent Roll too");
  const cell = main.locator("table tbody input[type='text'], table tbody input:not([type])").first();
  const was = await cell.inputValue();
  await cell.fill("Changed After Sale LLC");
  await cell.blur();
  await p.waitForTimeout(400);
  check((await cell.inputValue()) === was, "typing in the rent roll of a locked asset changes nothing");
  check(await p.getByTestId("sold-lock-blocked").isVisible(), "and the bar says nothing was changed");
  await save(p);
  check(JSON.stringify(savedSold()?.units) === JSON.stringify(data.deals.find((d) => d.id === SOLD).inputs.units) && !JSON.stringify(sd()?.deals ?? []).includes("Changed After Sale LLC"), "saved: the sold asset's rent roll is as it was at closing");
  // Reading still works: the lock history.
  await p.getByTestId("sold-lock-history-btn").click();
  const hist = p.getByTestId("sold-lock-history");
  check((await hist.locator("li").count()) === 1 && /Locked at closing/.test(await hist.innerText()) && /10\/15\/2026/.test(await hist.innerText()), "the lock history starts with the lock at closing");

  // ── Unlock for a correction (administrator) ──
  await p.getByTestId("sold-unlock").click();
  check(await p.getByTestId("sold-unlock-confirm").isDisabled(), "an unlock needs a reason");
  await p.getByLabel("Reason for unlocking").fill("Final water bill credit");
  check(/Unlock for 24 hours/.test(await p.getByTestId("sold-unlock-confirm").innerText()), "the unlock is for 24 hours");
  await p.getByTestId("sold-unlock-confirm").click();
  await p.waitForTimeout(500);
  check((await bar.getAttribute("data-state")) === "open" && /Unlocked until/.test(await p.getByTestId("sold-lock-title").innerText()), "unlocked: the bar says until when");
  check((await hist.locator("li").count()) === 2 && /Final water bill credit/.test(await hist.innerText()) && /t@example\.com/.test(await hist.innerText()), "the history keeps who unlocked it and why");
  const cell2 = main.locator("table tbody input[type='text'], table tbody input:not([type])").first();
  await cell2.fill("Corrected Tenant LLC");
  await cell2.blur();
  await p.waitForTimeout(400);
  await save(p);
  {
    const s = savedSold(), h = s?.soldLock?.history ?? [];
    check(JSON.stringify(s?.units).includes("Corrected Tenant LLC"), "while unlocked, a correction is saved");
    check(h.length === 1 && h[0].action === "unlock" && h[0].reason === "Final water bill credit" && h[0].by === "t@example.com" && Date.parse(s.soldLock.unlockedUntil) - Date.parse(h[0].at) === 24 * 3600000, "saved: the unlock, its reason, who, and the 24 hours");
    check(/Unlocked Sold Test Asset for a correction: Final water bill credit/.test(notes), `the change log notes the unlock and its reason`);
  }
  await p.getByTestId("sold-relock").click();
  await p.waitForTimeout(500);
  check((await bar.getAttribute("data-state")) === "locked" && (await hist.locator("li").count()) === 3 && /Locked again/.test(await hist.locator("li").nth(2).innerText()), "Lock now: locked again, and the history says so");
  const cell3 = main.locator("table tbody input[type='text'], table tbody input:not([type])").first();
  await cell3.fill("After Relock LLC");
  await cell3.blur();
  await p.waitForTimeout(400);
  await save(p);
  check(!JSON.stringify(savedSold()?.units).includes("After Relock LLC") && SL.lockInfo(savedSold(), new Date().toISOString()).locked && savedSold().soldLock.history.length === 2, "saved: locked again; a later change is turned away");

  // ── IC memos with the documents ──
  const MF = j(FX.R + "/lib/icMemoFiles.js");
  const want = MF.memoFiles(sd()?.pipeline?.deals ?? [], (sd()?.deals ?? []));
  const wantAcq = want.filter((r) => r.side === "acq"), wantDisp = want.filter((r) => r.side === "disp");
  await FX.openTab(p, "Documents");
  await p.waitForTimeout(800);
  const files = main.getByTestId("memo-files");
  check(want.length > 0 && (await files.getByTestId("memo-file").count()) === want.length, `the Library lists every IC memo (${want.length})`);
  check((await files.getByTestId("memo-file").first().innerText()).includes(want[0].title) && (await files.getByTestId("memo-file").first().innerText()).includes(want[0].name), "each with its heading and its deal");
  await FX.openTab(p, "Acquisition Documents");
  await p.waitForTimeout(600);
  check((await main.getByTestId("memo-file").count()) === wantAcq.length && wantAcq.length > 0 && (await main.locator('[data-testid="memo-file"][data-side="disp"]').count()) === 0, `Acquisition Documents lists the purchase memos (${wantAcq.length})`);
  await main.getByTestId("memo-file-open").first().click();
  await p.waitForTimeout(800);
  check((await main.getByTestId("memo-heading").innerText()).includes(wantAcq[0].title), "Open goes to the memo itself, on its deal");
  await FX.openTab(p, "Disposition Documents");
  await p.waitForTimeout(600);
  check((await main.getByTestId("memo-file").count()) === wantDisp.length && (wantDisp.length > 0 || /No IC memos yet/.test(await main.getByTestId("memo-files").innerText())), `Disposition Documents lists the sale memos (${wantDisp.length})`);
  // ── The IC Memos tab of Acquisitions and of Dispositions (user, 12/1: "viewable in the related functional areas") ──
  await FX.openTab(p, "IC Memos"); // the first area that has it: Acquisitions
  await p.waitForTimeout(600);
  const tab = main.getByTestId("ic-memos-tab");
  check((await tab.getAttribute("data-side")) === "acq" && (await tab.locator("h2").innerText()) === "IC Memos" && (await tab.getByTestId("memo-file").count()) === wantAcq.length, `Acquisitions has an IC Memos tab listing the purchase memos (${wantAcq.length})`);
  const aTabs = (await p.getByRole("group", { name: "Acquisitions" }).getByRole("button").allInnerTexts()).map((t) => t.trim());
  check(aTabs.indexOf("IC Memos") === aTabs.indexOf("Acquisition Documents") - 1 && aTabs.indexOf("IC Memos") > 0, `IC Memos sits before Acquisition Documents (${aTabs.join(", ")})`);
  check(await tab.getByTestId("ic-memos-go").isDisabled(), "a deal is chosen before its memos are opened");
  const noMemo = (sd()?.pipeline?.deals ?? []).find((r) => r.stage !== "passed" && !(r.icMemos ?? []).length);
  await tab.getByLabel("Memo deal").selectOption(noMemo.id);
  await tab.getByTestId("ic-memos-go").click();
  await p.waitForTimeout(700);
  check(await main.getByTestId("ic-memo-page").isVisible() && (await main.getByTestId("ic-memo-page").innerText()).includes(noMemo.name), "a deal with no memo yet opens its memo page, to start one");
  await main.getByTestId("memo-back").click();
  await p.waitForTimeout(500);
  check(await main.getByTestId("ic-memos-tab").isVisible(), "Back returns to the IC Memos tab it was opened from");
  await tab.getByTestId("memo-file-open").first().click();
  await p.waitForTimeout(700);
  check((await main.getByTestId("memo-heading").innerText()).includes(wantAcq[0].title), "Open on a listed memo shows the memo");
  {
    const dispArea = p.getByTestId("function-area").filter({ hasText: /^Dispositions/ }).first();
    if ((await dispArea.getAttribute("aria-expanded")) !== "true") { await dispArea.click(); await p.waitForTimeout(200); }
    const dTabs = (await p.getByRole("group", { name: "Dispositions" }).getByRole("button").allInnerTexts()).map((t) => t.trim());
    check(dTabs.indexOf("IC Memos") === dTabs.indexOf("Disposition Documents") - 1 && dTabs.indexOf("IC Memos") > 0, `Dispositions has IC Memos before Disposition Documents (${dTabs.join(", ")})`);
    await p.getByRole("group", { name: "Dispositions" }).getByRole("button", { name: /^IC Memos/ }).click();
    await p.waitForTimeout(600);
    const dt = main.getByTestId("ic-memos-tab");
    check((await dt.getAttribute("data-side")) === "disp" && (await dt.getByTestId("memo-file").count()) === wantDisp.length && (await dt.getByLabel("Memo sale").locator("option").count()) >= 2, `the Dispositions tab lists the sale memos (${wantDisp.length}) and offers the assets for sale`);
  }
  check(errs.length === 0, `no page errors (${errs.join("; ")})`);
  await ctx.close();

  // ── Someone who is not an administrator ──
  ({ p, errs, ctx } = await open(b, { width: 1440, height: 1000 }, "editor"));
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(600);
  await pick(p, SOLD);
  check((await p.getByTestId("sold-lock").getAttribute("data-state")) === "locked" && !(await p.getByTestId("sold-unlock").isVisible().catch(() => false)) && /Only an Admin can unlock/.test(await p.getByTestId("sold-lock").innerText()), "an editor sees the lock and cannot unlock it");
  check(errs.length === 0, `no page errors as an editor (${errs.join("; ")})`);
  await ctx.close();

  // ── A phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  await phoneTab(p, "Active Leasing");
  check((await p.locator("#asset-picker").inputValue()) === "all" && (await p.getByTestId("vacant-units").isVisible()), "phone: Active Leasing opens on All");
  await pick(p, SOLD);
  check(await p.getByTestId("sold-lock").isVisible(), "phone: the sold asset's bar shows");
  check((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "phone: the page is no wider than the screen");
  check(errs.length === 0, `no page errors on a phone (${errs.join("; ")})`);
  await ctx.close();

  await b.close();
  console.log(fails ? `lock127 e2e: ${fails} FAILED` : "lock127 e2e: all passed");
  process.exit(fails ? 1 : 0);
})();
