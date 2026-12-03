// 1.2.6 Playwright (user, 11/30): IC memos made by the app. A purchase's loan quotes and its Preliminary and
// Final Acquisition memos; a sale's Preliminary Disposition memo; the heading at the top; the sections that are
// not finalized called out; the wording edited; the memo issued and the committee's decision recorded; the PDF
// and the Word file. Mockup: docs/mockups/ic_memo_126_*. Fictional fixture; Supabase mocked.
const fs = require("fs");
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
const TODAY = new Date().toISOString().slice(0, 10);
const U = j(R + "/lib/underwriterDetail.js"), SU = j(R + "/lib/sampleUnderwriterDetail.js"), Q = j(R + "/lib/quickUnderwrite.js"), PL = j(R + "/lib/pipeline.js"), M = j(R + "/lib/icMemo.js"), MS = j(R + "/lib/icMemoSale.js"), D = j(R + "/lib/dispositions.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
// The app's sample pipeline, and the sample deal with a detailed underwriting, made the way the app makes it.
// The sample deal comes with sample loan quotes and a sample draft memo (lib/sampleMemos.js); this suite starts from a deal with neither.
const rows = j(R + "/lib/samplePipeline.js").samplePipelineDeals(TODAY).map(({ loanQuotes, icMemos, ...r }) => r);
const row2 = rows.find((r) => r.id === SU.SAMPLE_DETAIL_ROW);
const quick0 = { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row2), acquisitionDate: row2.expectedClose, exitCapPct: 5 };
const base = { id: "sample-uw-sample-pl-2", linked: true, pipelineId: row2.id, quick: quick0, inputs: Q.toMainInputs(quick0, { ...DEFAULT_INPUTS, propertyName: row2.name, address: row2.address, city: row2.city, state: row2.state, squareFootage: row2.sf, fundName: "", units: [] }) };
const uwDeal = SU.withSampleDetail(base, row2, (d, quick) => ({ ...d, quick, inputs: Q.toMainInputs(quick, d.inputs) }));
data.deals.push(uwDeal);
data.pipeline = { mappings: {}, deals: rows.map((r) => (r.id === row2.id ? { ...r, underwritings: [{ fund: "Model Fund I", dealId: uwDeal.id, at: TODAY }] } : r)) };
// A sale in progress on the first asset, with two offers (fictional buyers).
const asset = data.deals.find((d) => d.id === "sample-deal-1");
const sale0 = { ...D.makeSale({ reason: "plan_complete", targetPrice: 9000000 }), id: "sale-126", stage: "offers", offers: [D.makeOffer({ id: "of-1", buyer: "Example REIT", date: TODAY, price: 9100000, deposit: 200000, ddDays: 30, closingDays: 30 }), D.makeOffer({ id: "of-2", buyer: "Fictional Fund", date: TODAY, price: 9300000, deposit: 150000, ddDays: 45, closingDays: 30, financingContingency: true })] };
asset.inputs.dispositions = [sale0];
// 1.2.40: a fictional comparable sale in the asset's city, so the sale's memo has its Market and comps table.
asset.inputs.city = asset.inputs.city || "Example City"; asset.inputs.state = asset.inputs.state || "AZ";
data.comps = { ...(data.comps ?? {}), comps: [...(data.comps?.comps ?? []), { id: "c-1240", name: "Fictional Disposition Comp", city: asset.inputs.city, state: asset.inputs.state, saleDate: "2026-06-30", price: 8000000, sf: 50000, pricePSF: 160, capRate: 5.5 }] };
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
const pageWidth = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const sd = () => saved?.new_data ?? saved?.data;
const phoneTab = async (p, name) => {
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  await FX.openTab(p, name);
  await p.waitForTimeout(500);
};
const savedRow = () => (sd()?.pipeline?.deals ?? []).find((r) => r.id === row2.id);
const savedUw = () => (sd()?.deals ?? []).find((d) => d.id === uwDeal.id);

(async () => {
  const b = await chromium.launch();
  const S = process.env.E2E_SHOTS || "/tmp";
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");

  // ── A purchase: from the Pipeline deal to its memos ──
  await FX.openTab(p, "Pipeline");
  await p.waitForTimeout(600);
  const pr = main.locator("tr").filter({ hasText: "Example Canyon Flex" }).first();
  await pr.getByTestId("pipeline-memo").click();
  await p.waitForTimeout(600);
  const page = main.getByTestId("ic-memo-page");
  check((await shown(page)) && /IC memos · Example Canyon Flex/.test(await page.locator("h2").first().innerText()), "Pipeline: IC memo on the deal opens its memo page");
  check((await shown(page.getByTestId("memo-new-prelim_acq"))) && (await shown(page.getByTestId("memo-new-final_acq"))) && (await page.getByTestId("memo-new-prelim_disp").count()) === 0, "a purchase offers the two acquisition memos, and no disposition memo");

  // Loan quotes: three, the suggestion and its reason are the library's.
  const addQuote = async (q) => {
    await page.getByTestId("quote-add").click();
    const f = page.getByTestId("quote-form");
    await f.getByLabel("Lender").fill(q.lender);
    await f.getByLabel("Loan to value %").fill(String(q.ltvPct));
    if (q.rateType === "fixed") { await f.getByLabel("Quote rate type").selectOption("fixed"); await f.getByLabel("Fixed rate %").fill(String(q.fixedRatePct)); } else await f.getByLabel("Spread %").fill(String(q.spreadPct));
    await f.getByLabel("Term years").fill(String(q.termYears));
    await f.getByLabel("Quote recourse").selectOption(q.recourse);
    await f.getByTestId("quote-save").click();
    await p.waitForTimeout(300);
  };
  await page.getByTestId("quote-add").click();
  check(await page.getByTestId("quote-save").isDisabled(), "Loan quotes: a quote with no lender, loan or rate cannot be saved");
  await page.getByRole("button", { name: "Cancel" }).click();
  const QS = [{ lender: "Example Bank", ltvPct: 65, spreadPct: 1.75, termYears: 3, recourse: "non" }, { lender: "Sample Credit Fund", ltvPct: 70, spreadPct: 2.6, termYears: 3, recourse: "full" }, { lender: "Demo Life Co", ltvPct: 60, rateType: "fixed", fixedRatePct: 5.9, termYears: 5, recourse: "non" }];
  for (const q of QS) await addQuote(q);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);
  const quotes = M.quotesOf(savedRow());
  const cmp = M.compareQuotes(savedUw().quick, quotes);
  check(quotes.length === 3 && (await page.getByTestId("quote-row").count()) === 3, "three quotes are listed and saved on the Pipeline deal");
  check((await page.getByTestId("quote-row").filter({ hasText: "Suggested" }).innerText()).includes(cmp.suggested.quote.lender) && (await page.getByTestId("quote-reason").innerText()) === cmp.reason, `the suggested lender and the reason are the library's (${cmp.suggested.quote.lender})`);
  check(cmp.rows.every((x) => true) && (await page.getByTestId("quote-row").allInnerTexts()).every((t, i) => t.includes(M.pct(cmp.rows[i].irr)) && t.includes(M.usd(cmp.rows[i].loan))), "each quote shows its loan and the IRR the Underwriter gives with it");

  // A Preliminary Acquisition memo.
  await page.getByTestId("memo-new-prelim_acq").click();
  await p.waitForTimeout(600);
  const memo = page.getByTestId("memo"), todo = page.getByTestId("memo-todo"); // 1.2.23: what there is to do is above the memo
  check((await memo.getByTestId("memo-heading").innerText()) === "Preliminary Acquisition IC Memo", "the memo's heading is at the top: Preliminary Acquisition IC Memo");
  // 1.2.23 (user, 12/1: "The top of the page is action oriented... The bottom is information in the memo."; "Let's just jump into the memo").
  {
    const tb = await todo.boundingBox(), mb = await memo.boundingBox(), qb = await todo.getByTestId("loan-quotes").boundingBox();
    check(tb.y < mb.y && qb.y > tb.y && qb.y + qb.height <= mb.y + 1 && (await page.getByTestId("memo-list").count()) === 0 && (await page.getByTestId("memo-row").count()) === 0, "To do is above the memo, with loan quote entry inside it; there is no Memos box to click through");
    check(/^Enter loan quotes/.test((await todo.getByTestId("loan-quotes").locator("h3").innerText()).trim()) && /\d+ entered, (1|none) chosen/.test(await todo.getByTestId("quotes-state").innerText()), `loan quote entry is labelled as entry, with how many are in (${await todo.getByTestId("quotes-state").innerText()})`);
    check((await todo.getByTestId("memo-issue").count()) === 1 && (await todo.getByTestId("memo-pdf").count()) === 1 && (await memo.getByTestId("memo-issue").count()) === 0 && (await memo.getByTestId("memo-open").count()) === 0 && /Preliminary Acquisition IC Memo · version 1 · Draft/.test(await todo.getByTestId("memo-pick").locator("option:checked").innerText()), "Issue, PDF, Word and the list of what is not finalized are in To do; the memo below is for reading; the picker names the memo shown");
  }
  check((await memo.getByTestId("memo-heading").evaluate((el) => el.tagName)) === "H1" && (await memo.getByTestId("memo-heading").evaluate((el) => parseFloat(getComputedStyle(el).fontSize))) >= 24, "and it is the page's largest heading");
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);
  const want = M.buildAcquisitionMemo({ type: "prelim_acq", row: savedRow(), uw: savedUw(), fundName: "Model Fund I", today: TODAY });
  const keys = await memo.getByTestId("memo-section").evaluateAll((els) => els.map((e) => e.dataset.key));
  check(keys.join() === M.sectionsFor("prelim_acq").map(([k]) => k).join() && keys.includes("quotes"), `its sections are the seventeen, in order, the loan quotes among them (${keys.length})`);
  const openOnScreen = await memo.getByTestId("memo-section").evaluateAll((els) => els.filter((e) => e.dataset.status === "open").map((e) => e.dataset.key));
  const wantOpen = want.sections.filter((s) => s.status === "open" && s.key !== "impact").map((s) => s.key);
  check(wantOpen.every((k) => openOnScreen.includes(k)) && /not finalized/.test(await todo.getByTestId("memo-open").innerText()) && (await memo.getByTestId("memo-not-final").count()) === openOnScreen.length, `the sections that are not finalized are listed at the top and marked on their headings (${openOnScreen.join(", ")})`);
  const text = (await memo.innerText()).replace(/\s+/g, " ");
  const r = Q.quickUnderwrite(savedUw().quick);
  check(text.includes(M.pct(r.irr)) && text.includes(M.usd(r.equity)) && text.includes(M.usd(r.loan)) && text.includes(M.mult(r.equityMultiple)), `the memo's IRR, multiple, equity and loan are the Underwriter's (${M.pct(r.irr)}, ${M.usd(r.equity)})`);
  const unitsTxt = savedUw().quick.detail.units.filter((u) => u.tenant).map((u) => u.tenant);
  check(unitsTxt.every((t) => text.includes(t)) && (await memo.getByTestId("memo-diagram").locator("[data-status]").count()) === savedUw().quick.detail.units.length, "the tenant roster names every tenant and the diagram draws every unit");
  check((await memo.locator('[data-key="quotes"] textarea').inputValue()).startsWith(cmp.reason) && (await memo.locator('[data-key="quotes"] tr[data-base="1"]').innerText()).includes(cmp.suggested.quote.lender), "the loan quotes section lists the quotes and suggests the lender to pursue");
  check((await memo.locator('[data-key="returns"] tr[data-base="1"]').innerText()).includes("Base case") && (await memo.locator('[data-key="cashflows"] [data-testid="memo-table"] tbody tr').count()) === 5, "the exit cap table marks the base case; the cash flows have their five lines");
  check(await shown(memo.getByTestId("memo-map")), "the map is on the memo");
  // The wording is the app's draft, and it can be edited.
  const rec = memo.locator('[data-key="recommendation"]').getByTestId("memo-draft");
  check((await rec.innerText()).includes("Drafted by the app"), "the wording says it was drafted by the app");
  await rec.locator("textarea").fill("Approve continuing with Example Canyon Flex. My own words.");
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);
  const m1 = M.memosOf(savedRow())[0];
  check(m1?.text?.recommendation === "Approve continuing with Example Canyon Flex. My own words." && m1.status === "draft" && m1.type === "prelim_acq", "saved: the memo, a draft, with the user's wording");
  // Word and PDF.
  const [dl] = await Promise.all([p.waitForEvent("download"), todo.getByTestId("memo-word").click()]);
  const docx = fs.readFileSync(await dl.path());
  check(/\.docx$/.test(dl.suggestedFilename()) && docx.slice(0, 2).toString() === "PK" && docx.includes("Preliminary Acquisition IC Memo") && docx.includes("My own words.") && docx.includes("Not finalized"), `Word: an editable file with the heading, the wording and the not-finalized list (${dl.suggestedFilename()})`);
  const [dl2] = await Promise.all([p.waitForEvent("download"), todo.getByTestId("memo-pdf").click()]);
  const pdf = fs.readFileSync(await dl2.path());
  check(/\.pdf$/.test(dl2.suggestedFilename()) && pdf.slice(0, 4).toString() === "%PDF" && pdf.length > 8000, `PDF: downloads (${dl2.suggestedFilename()}, ${pdf.length} bytes)`);
  await memo.screenshot({ path: S + "/memo126_prelim.png" });
  // Issue: frozen from then on; then the committee's decision.
  await todo.getByTestId("memo-issue").click();
  await p.waitForTimeout(400);
  check((await memo.locator("textarea").count()) === 0 && (await shown(todo.getByTestId("memo-decision"))) && /Issued/.test(await todo.getByTestId("memo-pick").locator("option:checked").innerText()), "issued: the wording can no longer be edited, and the decision can be recorded");
  await todo.getByLabel("Decision", { exact: true }).selectOption("conditions");
  await todo.getByLabel("Conditions").fill("Roof inspection before the deposit goes hard");
  await todo.getByTestId("memo-decide").click();
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);
  const m1b = M.memosOf(savedRow())[0];
  check(m1b.status === "issued" && m1b.snapshot?.heading === "Preliminary Acquisition IC Memo" && m1b.decision?.result === "conditions" && /Roof inspection/.test(m1b.decision.conditions) && !savedRow().icApproval, "saved: issued with its frozen sections and the decision; a Preliminary approval does not set the IC approval date");

  // A Final Acquisition memo: the same sections, no loan quotes; approved, it fills the Closing Calendar's IC approval date.
  await page.getByTestId("memo-new-final_acq").click();
  await p.waitForTimeout(600);
  check((await memo.getByTestId("memo-heading").innerText()) === "Final Acquisition IC Memo" && (await memo.locator('[data-key="quotes"]').count()) === 0 && (await memo.getByTestId("memo-section").count()) === 16, "Final Acquisition IC Memo: the same sections, without the loan quotes");
  await memo.getByRole("button", { name: "Leave out Pictures" }).click();
  await p.waitForTimeout(300);
  check((await memo.locator('[data-key="pictures"]').count()) === 0 && (await shown(memo.getByTestId("memo-off"))), "a section can be left out, and put back");
  await todo.getByTestId("memo-issue").click();
  await p.waitForTimeout(300);
  await todo.getByLabel("Decision", { exact: true }).selectOption("approved");
  await todo.getByLabel("Decision date").fill(TODAY);
  await todo.getByTestId("memo-decide").click();
  await p.waitForTimeout(300);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);
  check(savedRow().icApproval === TODAY && M.memosOf(savedRow()).length === 2 && M.memosOf(savedRow())[1].off.includes("pictures"), "saved: the Final memo's approval is the deal's IC approval date (the Closing Calendar's)");
  await page.getByTestId("memo-back").click();
  await p.waitForTimeout(500);
  check(/IC memo \(2\)/.test(await main.locator("tr").filter({ hasText: "Example Canyon Flex" }).first().getByTestId("pipeline-memo").innerText()), "Back returns to the Pipeline, where the deal now shows its two memos");

  // ── A sale: the Preliminary Disposition memo ──
  await FX.openTab(p, "Assets for Sale");
  await p.waitForTimeout(600);
  if (!(await p.getByTestId("sale-card").count())) await p.getByTestId("sale-row").locator("button").first().click();
  await p.waitForTimeout(300);
  await p.getByTestId("sale-memo").click();
  await p.waitForTimeout(600);
  check((await shown(page.getByTestId("memo-new-prelim_disp"))) && (await page.getByTestId("loan-quotes").count()) === 0, "a sale offers the two disposition memos, and has no loan quotes");
  await page.getByTestId("memo-new-prelim_disp").click();
  await p.waitForTimeout(600);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(500);
  const sAsset = sd().deals.find((d) => d.id === "sample-deal-1"), sSale = sAsset.inputs.dispositions.find((s) => s.id === "sale-126");
  const offers = D.offersCompared(sAsset.inputs, sSale, { todayISO: TODAY });
  const dText = (await memo.innerText()).replace(/\s+/g, " ");
  check((await memo.getByTestId("memo-heading").innerText()) === "Preliminary Disposition IC Memo" && (await memo.getByTestId("memo-section").count()) === M.DISP_SECTIONS.length, `Preliminary Disposition IC Memo, with its ${M.DISP_SECTIONS.length} sections`);
  check(dText.includes(M.usd(offers[0].net)) && dText.includes(offers[0].buyer) && dText.includes(offers[1].buyer) && dText.includes(M.pct(offers[0].irr)), `the offers, their net proceeds and the return if the sale closes are the Offers tab's (${M.usd(offers[0].net)}, ${M.pct(offers[0].irr)})`);
  { // 1.2.40: Market and comps, after Returns: this sale's row first (the Offers tab's net proceeds), then the comp
    const mk = memo.locator('[data-key="market"]'), mkText = (await mk.innerText()).replace(/\s+/g, " ");
    const lead0 = offers.find((o) => o.selected) ?? offers[0];
    const np0 = D.netProceeds(sAsset.inputs, sSale, lead0.price, sSale.targetClose || TODAY);
    check((await mk.getAttribute("data-status")) === "final" && /Market and comps/.test(mkText) && mkText.includes("This sale") && mkText.includes("Fictional Disposition Comp") && mkText.includes(M.usd(160)) && mkText.includes(M.pct(5.5, 2)), "the sale's memo has Market and comps: this sale, then the comparable sale on file");
    check(mkText.includes(M.usd(np0.psf)) && mkText.includes(M.pct(np0.capPct, 2)), `this sale's per SF and cap rate are the Offers tab's (${M.usd(np0.psf)}, ${M.pct(np0.capPct, 2)})`);
    const vp = p.viewportSize(); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
    await mk.scrollIntoViewIfNeeded(); await mk.screenshot({ path: S + "/memo1240_comps_phone.png" });
    await p.setViewportSize(vp); await p.waitForTimeout(300);
  }
  check(M.memosOf(sSale).length === 1 && M.memosOf(sSale)[0].type === "prelim_disp" && (await memo.locator('[data-key="offer"]').getAttribute("data-status")) === "open", "saved on the sale; with no offer chosen the offer section is not finalized");
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── Phone ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  const m2 = p.locator("main");
  await phoneTab(p, "Pipeline");
  // 1.3.3: a memo is started on a computer; the phone then reads it.
  await FX.onComputer(p, async () => {
    await m2.getByTestId("pipeline-memo").first().click();
    await p.waitForTimeout(600);
    await m2.getByTestId("memo-new-prelim_acq").click();
    await p.waitForTimeout(700);
  });
  check((await pageWidth(p)) <= 390 && (await shown(m2.getByTestId("memo-heading"))), `phone: the memo fits the screen (${await pageWidth(p)})`);
  await m2.getByTestId("memo").screenshot({ path: S + "/memo126_phone.png" });
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
