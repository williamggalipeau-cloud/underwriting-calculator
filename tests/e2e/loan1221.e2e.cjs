// 1.2.21 (user, 12/1; mockup docs/mockups/loansetup_1221_*): Loan setup in the browser. A term sheet is uploaded on the
// Debt tab, read, shown beside what is held and used only when confirmed; the terms are typed in one form; a refinance is
// a new loan whose payoff and net proceeds are the model's; the Underwriter reads a term sheet into its own fields.
// The "reading" is stood in for (tests/e2e/mockFirm.cjs chat.reply): each test writes it from the asset as the app holds it.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const C = j(FX.R + "/lib/calculations.js"), F = j(FX.R + "/lib/format.js"), SP = j(FX.R + "/lib/samplePortfolio.js");
const SPL = j(FX.R + "/lib/samplePipeline.js"), Q = j(FX.R + "/lib/quickUnderwrite.js"), PL = j(FX.R + "/lib/pipeline.js"), TL = j(FX.R + "/lib/fundTimeline.js");
const { DEFAULT_INPUTS } = j(FX.R + "/lib/defaultInputs.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = SP.SAMPLE_FUND_NAME, TODAY = new Date().toLocaleDateString("en-CA"), ASSET = "sample-deal-1";
const PDF = { name: "Lender term sheet.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n") };
const f = (key, value, quote, page = 1) => ({ key, value, status: "found", clause: "Terms", evidence: [{ quote, page }] });

const open = async (b, { viewport = { width: 1280, height: 900 }, chat = {}, underwriter = false } = {}) => {
  saved = null;
  const data = FX.workspaceData();
  data.activeDealId = ASSET;
  if (underwriter) {
    const rows = SPL.samplePipelineDeals(TODAY), row = rows.find((r) => r.id === "sample-pl-2");
    const quick = { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row), acquisitionDate: row.expectedClose };
    const uw = { id: "sample-uw-sample-pl-2", linked: true, pipelineId: row.id, quick, inputs: Q.toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: row.name, address: row.address, city: row.city, state: row.state, zip: row.zip, squareFootage: row.sf, fundName: FUND }) };
    data.deals.push(uw);
    data.pipeline = { mappings: {}, deals: rows.map((r) => (r.id === row.id ? { ...r, underwritings: [{ fund: FUND, dealId: uw.id, at: TODAY }] } : r)) };
    data.activeDealId = uw.id;
  }
  const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const docs = [], uploads = [], patches = [];
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; }, chat });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = decodeURIComponent(req.url()); const acc = req.headers()["accept"] || "";
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    const one = (x) => (acc.includes("vnd.pgrst.object") ? JSON.stringify(x) : JSON.stringify([x]));
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/storage/v1/object/deal-docs/")) { uploads.push(u); body = JSON.stringify({ Key: "x" }); }
    else if (u.includes("/rpc/save_deal_abstract")) { const a = JSON.parse(req.postData()); const d = docs.find((x) => x.id === a.doc); if (d) { d.abstract = a.abstract; d.status = "abstracted"; } body = JSON.stringify(d ?? null); }
    else if (u.includes("/deal_documents")) {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), applied_fields: {}, status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; docs.push(row); body = one(row); }
      else if (req.method() === "PATCH") { const id = u.match(/id=eq\.([^&]+)/)[1]; const d = docs.find((x) => x.id === id); const patch = JSON.parse(req.postData()); patches.push({ id, patch }); Object.assign(d, patch); body = one(d); }
      else body = JSON.stringify(docs);
    }
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, ws, DB, docs, uploads, patches };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const save = async (p) => { await p.waitForTimeout(400); await p.getByTestId("save-button").click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(1000); };
const text = async (loc) => (await loc.innerText()).replace(/\s+/g, " ").trim();
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
const dealOf = (ws, id = ASSET) => sd(ws).deals.find((d) => d.id === id);

(async () => {
  const b = await chromium.launch();

  // ── 1. The Debt tab: history, a refinance, the form ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Debt");
    const card = p.getByTestId("loan-setup");
    await card.waitFor({ timeout: 15000 });
    const inp0 = dealOf(ws).inputs, r0 = C.underwrite(inp0);
    check((await card.getByTestId("loan-history").locator("tbody tr").count()) === 1 && (await text(card.getByTestId("loan-history-first"))).includes(F.money(r0.debt.loanAmount)) && (await card.getByTestId("loan-history-proceeds").count()) === 0, "the loan history shows the asset's one loan at the model's amount");
    check((await card.getByTestId("loan-setup-doc").isVisible()) && (await card.getByTestId("loan-setup-enter").isVisible()) && (await card.getByTestId("loan-setup-refi").isVisible()), "three ways in: from a document, typed, a refinance");

    // A refinance, at the first loan's initial maturity.
    await card.getByTestId("loan-setup-refi").click();
    const date = TL.addYears(inp0.acquisitionDate, 3);
    await card.getByTestId("refi-date").fill(date);
    check((await card.getByTestId("refi-save").isDisabled()) && (await card.getByTestId("refi-preview-why").isVisible()), "with no amount the refinance cannot be saved, and the form says why");
    const draft = { status: "planned", date, lender: "Example Life Co.", loanAmount: 5_200_000, floatingRate: false, interestRatePct: 5.5, spreadPct: 0, termYears: 5, ioYears: 0, amortizationYears: 30, prepayCost: 25_000, closingCosts: 52_000 };
    await card.getByTestId("refi-lender").fill(draft.lender);
    await card.getByTestId("refi-amount").fill(String(draft.loanAmount));
    await card.getByTestId("refi-rate").fill("5.5");
    await card.getByTestId("refi-prepay").fill("25000");
    await card.getByTestId("refi-costs").fill("52000");
    await p.waitForTimeout(400);
    const r1 = C.underwrite({ ...inp0, refinance: draft }), x = r1.debt.refinance;
    check(x && (await text(card.getByTestId("refi-preview-net"))) === `Net proceeds to equity: ${F.money(x.netProceeds)}` && (await text(card.getByTestId("refi-preview-payoff"))) === F.money(x.payoff) && (await text(card.getByTestId("refi-preview-irr"))) === F.pct(r1.returns.irr, 1), `the preview is the model's: payoff ${F.money(x?.payoff)}, net proceeds ${F.money(x?.netProceeds)}, IRR ${F.pct(r1.returns.irr, 1)}`);
    check(dealOf(ws).inputs.refinance == null, "nothing is changed before it is saved");
    await card.getByTestId("refi-save").click();
    await save(p);
    const savedRefi = dealOf(ws).inputs.refinance;
    check(savedRefi?.loanAmount === 5_200_000 && savedRefi.date === date && savedRefi.status === "planned" && savedRefi.prepayCost === 25_000, "saved: the refinance is on the asset, the first loan's terms untouched");
    check(dealOf(ws).inputs.spreadPct === inp0.spreadPct && dealOf(ws).inputs.loanTermYears === inp0.loanTermYears, "the first loan is kept as it was");
    const hist = card.getByTestId("loan-history");
    check((await hist.locator("tbody tr").count()) === 2 && (await text(hist.getByTestId("loan-history-refinance"))).includes("Example Life Co.") && (await text(hist.getByTestId("loan-history-refinance"))).includes("Planned") && (await text(hist.getByTestId("loan-history-proceeds"))).includes(`net proceeds to equity ${F.money(x.netProceeds)}`), "the history now has two loans, with the net proceeds the preview showed");
    // The rest of the app follows: the cash flow of the refinance's year.
    await tab(p, "Cash Flow");
    const cfText = await text(p.locator("main"));
    check(cfText.includes(Math.round(r1.annualCashFlows[3].debtService).toLocaleString("en-US")) || cfText.includes(F.money(r1.annualCashFlows[3].debtService)), "Cash Flow shows the new loan's payments in the year after");
    await tab(p, "Debt");

    // Closed: the record. It can be corrected, and removed.
    await card.getByTestId("loan-setup-refi").click();
    await card.getByTestId("refi-status").selectOption("closed");
    await card.getByTestId("refi-save").click();
    await p.waitForTimeout(500);
    await card.getByTestId("loan-setup-refi").click();
    check((await card.getByTestId("loan-refi-closed").isVisible()) && (await card.getByTestId("refi-amount").isDisabled()) && (await card.getByTestId("refi-save").isDisabled()), "a closed refinance is the record: its fields are shut");
    await card.getByTestId("loan-refi-correct").click();
    check(!(await card.getByTestId("refi-amount").isDisabled()), "“Correct it” opens the record");
    await card.getByTestId("refi-remove").click();
    await save(p);
    check(dealOf(ws).inputs.refinance == null && (await hist.locator("tbody tr").count()) === 1, "removed: the asset is back to its one loan");

    // Typed: the loan's terms in one form, and only those.
    await card.getByTestId("loan-setup-enter").click();
    const form = card.getByTestId("loan-form");
    check((await form.getByText("Lender", { exact: true }).isVisible()) && (await form.getByText("LTV", { exact: true }).isVisible()) && !(await form.getByText("Exit Cap Rate", { exact: true }).isVisible()) && !(await form.getByText("Hold Period", { exact: true }).isVisible()), "“Type the terms” shows the loan's terms and nothing else of the asset's inputs");
    const lender = form.locator("[data-section=financing] input[type=text]").first();
    await lender.fill("Typed Bank");
    await save(p);
    check(dealOf(ws).inputs.lenderName === "Typed Bank", "a term typed there is saved on the asset");
    await card.getByTestId("loan-hand-done").click();
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();
  }

  // ── 2. From a document: read, shown, used only when confirmed ──
  {
    let reading = null;
    const { p, errs, ws, DB, docs, uploads, patches } = await open(b, { chat: { reply: (body) => (body.mode === "read_document" ? { abstract: reading, model: "claude-sonnet-5-5", usage: { cost: 0.04, spent: 0.04, limit: 20 } } : null) } });
    await tab(p, "Debt");
    const card = p.getByTestId("loan-setup");
    await card.waitFor({ timeout: 15000 });
    const inp0 = dealOf(ws).inputs;
    const newSpread = Math.round((inp0.spreadPct + 0.35) * 100) / 100;
    reading = { doc_type: "loan_term_sheet", title: "Term sheet", summary: "A floating-rate loan on the asset.", critical_dates: [], app: { validated: false, made_with: "Baywise (read in the app)" }, fields: [
      f("lender", "Example Bank", "Lender: Example Bank"), f("spread_pct", `${newSpread.toFixed(2)}%`, `Term SOFR plus ${newSpread.toFixed(2)}%`, 2), f("initial_term_years", `${inp0.loanTermYears} years`, `an initial term of ${inp0.loanTermYears} years`, 2)] };
    await card.getByTestId("loan-setup-doc").click();
    await card.getByTestId("loan-doc-file").setInputFiles(PDF);
    await card.getByTestId("loan-read-rows").waitFor({ timeout: 15000 });
    const post = DB.chat.posts.find((x) => x.mode === "read_document");
    check(docs.length === 1 && docs[0].doc_type === "loan_term_sheet" && docs[0].deal_id === ASSET && uploads.length === 1 && post?.doc_type === "loan_term_sheet" && post.documents.length === 1 && post.documents[0].bucket === "deal-docs" && post.documents[0].path === docs[0].files[0].path && !post.messages, "the file went into Documents by itself and was sent for reading by its place in the firm's file store");
    const row = card.getByTestId("loan-read-row-spread_pct"), same = card.getByTestId("loan-read-row-initial_term_years");
    check((await text(row)).includes(`${inp0.spreadPct.toFixed(2)}%`) && (await text(row)).includes(`${newSpread.toFixed(2)}%`) && (await text(card.getByTestId("loan-read-quote-spread_pct"))).includes(`Term SOFR plus ${newSpread.toFixed(2)}%`) && (await text(card.getByTestId("loan-read-quote-spread_pct"))).includes("(page 2)"), "each term is beside what is held, with the words and the page it was read from");
    check((await row.locator("input[type=checkbox]").isChecked()) && (await same.locator("input[type=checkbox]").isDisabled()) && (await text(same)).includes("same"), "a term that differs is ticked; one that is the same cannot be");
    await save(p);
    check(dealOf(ws).inputs.spreadPct === inp0.spreadPct && docs[0].status === "abstracted" && !patches.length, "nothing on the asset has changed yet");
    await card.getByTestId("loan-read-use").click();
    await card.getByTestId("loan-setup-done").waitFor({ timeout: 10000 });
    await save(p);
    const after = dealOf(ws).inputs;
    check(after.spreadPct === newSpread && after.loanTerms?.lender === "Example Bank" && after.loanTerms?.termSheetDocId === docs[0].id && after.loanTermYears === inp0.loanTermYears, "used: the ticked terms are on the asset, marked as from the term sheet");
    check(patches.length === 1 && patches[0].patch.status === "applied" && Object.keys(patches[0].patch.applied_fields).length === 2 && (await text(card.getByTestId("loan-setup-done"))).includes("The file is in Documents"), "the document is marked as applied, with the terms taken");

    // The same file's terms can be shown again without another reading; "Change nothing" changes nothing.
    await card.getByTestId("loan-setup-doc").click();
    const posts = DB.chat.posts.length;
    await card.getByTestId(`loan-doc-review-${docs[0].id}`).click();
    check((await card.getByTestId("loan-read-rows").isVisible()) && DB.chat.posts.length === posts && (await card.getByTestId("loan-read-use").isDisabled()), "a document already read shows its terms again at no cost; with nothing different there is nothing to use");
    await card.getByTestId("loan-read-cancel").click();

    // For a refinance: the document starts the new loan's form.
    const date = TL.addYears(inp0.acquisitionDate, 3), [y, m, d] = date.split("-").map(Number), MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    reading = { doc_type: "loan_term_sheet", title: "Refinance term sheet", summary: "", critical_dates: [], app: {}, fields: [
      f("lender", "Example Life Co.", "Lender: Example Life Co."), f("loan_date", `${MONTHS[m - 1]} ${d}, ${y}`, `Closing: ${MONTHS[m - 1]} ${d}, ${y}`), f("loan_amount", "$5,200,000", "Loan Amount: $5,200,000", 2), f("index", "Fixed, 5.50%", "Fixed at 5.50% per annum", 2), f("initial_term_years", "5 years", "Term: 5 years", 2)] };
    await card.getByTestId("loan-doc-target").selectOption("refi");
    await card.getByTestId("loan-doc-file").setInputFiles({ ...PDF, name: "Refinance term sheet.pdf" });
    await card.getByTestId("loan-refi-panel").waitFor({ timeout: 15000 });
    check((await card.getByTestId("refi-amount").inputValue()) === "5200000" && (await card.getByTestId("refi-date").inputValue()) === date && (await card.getByTestId("refi-rate").inputValue()) === "5.5" && (await card.getByTestId("refi-lender").inputValue()) === "Example Life Co." && (await text(card.getByTestId("loan-refi-sources"))).includes("Loan Amount: $5,200,000") && (await text(card.getByTestId("loan-refi-sources"))).includes("(page 2)"), "a term sheet read for a refinance fills the new loan's form, each term with its words and page");
    await save(p);
    check(dealOf(ws).inputs.refinance == null && docs.length === 2, "the refinance is not saved until the person saves it; its file is in Documents");
    await card.getByTestId("refi-save").click();
    await save(p);
    check(dealOf(ws).inputs.refinance?.loanAmount === 5_200_000 && dealOf(ws).inputs.refinance.docId === docs[1].id, "saved, with the document it came from");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();
  }

  // ── 3. When a document cannot be read ──
  {
    const off = await open(b, { chat: { gate: { allowed: false, reason: "not_on_list", role: "editor", email: "t@example.com" } } });
    await tab(off.p, "Debt");
    const card = off.p.getByTestId("loan-setup");
    await card.waitFor({ timeout: 15000 });
    await card.getByTestId("loan-setup-doc").click();
    check((await text(card.getByTestId("loan-doc-why-not"))).includes("has not been turned on for you") && (await card.getByTestId("loan-doc-file").count()) === 0 && !(await card.getByTestId("loan-setup-enter").isDisabled()), "a person Chat is not turned on for is told so, and can still type the terms");
    await off.p.context().close();

    const old = await open(b, { chat: { reply: () => ({ status: 400, body: { error: "bad_request", message: "That could not be sent.", detail: "no messages" } }) } });
    await tab(old.p, "Debt");
    const c2 = old.p.getByTestId("loan-setup");
    await c2.waitFor({ timeout: 15000 });
    await c2.getByTestId("loan-setup-doc").click();
    await c2.getByTestId("loan-doc-file").setInputFiles(PDF);
    await c2.getByTestId("loan-setup-error").waitFor({ timeout: 15000 });
    check((await text(c2.getByTestId("loan-setup-error"))).includes("not set up yet") && old.docs.length === 1 && (await c2.getByTestId("loan-read-rows").count()) === 0, "before the function is updated the app says reading is not set up; the file is still kept in Documents");
    await old.p.context().close();
  }

  // ── 4. The Underwriter: a term sheet into its own loan fields ──
  {
    let reading = null;
    const { p, errs, ws, DB, docs } = await open(b, { underwriter: true, chat: { reply: (body) => (body.mode === "read_document" ? { abstract: reading, usage: null } : null) } });
    await tab(p, "Underwriter");
    const card = p.getByTestId("loan-setup");
    await card.waitFor({ timeout: 15000 });
    const id = "sample-uw-sample-pl-2", q0 = dealOf(ws, id).quick;
    const loan = Math.round(q0.purchasePrice * 0.6), spread = Math.round((q0.spreadPct + 0.25) * 100) / 100;
    reading = { doc_type: "loan_term_sheet", title: "Quote", summary: "", critical_dates: [], app: {}, fields: [f("loan_amount", `$${loan.toLocaleString("en-US")}`, `Loan Amount: $${loan.toLocaleString("en-US")}`), f("spread_pct", `${spread.toFixed(2)}%`, `plus ${spread.toFixed(2)}%`)] };
    check((await card.getByTestId("loan-setup-enter").count()) === 0 && (await card.getByTestId("loan-setup-refi").count()) === 0 && (await card.getByTestId("loan-history").count()) === 0, "on the Underwriter, Loan setup is the term sheet only (a deal being priced has no refinance)");
    await card.getByTestId("loan-setup-doc").click();
    await card.getByTestId("loan-doc-file").setInputFiles(PDF);
    await card.getByTestId("loan-read-rows").waitFor({ timeout: 15000 });
    check((await text(card.getByTestId("loan-read-row-loan_amount"))).includes("60.00%") && (await text(card.getByTestId("loan-read-row-loan_amount"))).includes(`${Number(q0.ltvPct).toFixed(2)}%`) && docs[0]?.deal_id === id && DB.chat.posts.some((x) => x.mode === "read_document"), "the loan amount is shown as a loan to value on the price, beside the Underwriter's");
    await card.getByTestId("loan-read-use").click();
    await save(p);
    const q1 = dealOf(ws, id).quick;
    check(q1.ltvPct === 60 && q1.spreadPct === spread && q1.purchasePrice === q0.purchasePrice && q1.initialTermYears === q0.initialTermYears, "used: the Underwriter's loan to value and spread; nothing else of the Underwriter changed");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();
  }

  // ── 5. A phone ──
  {
    const { p, errs } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Debt");
    const card = p.getByTestId("loan-setup");
    await card.waitFor({ timeout: 15000 });
    // 1.3.3, the phone rule: New Loan Setup is for a computer. A phone shows the loan's history and a grey box that says so.
    const only = card.getByTestId("phone-only");
    check((await only.isVisible()) && /Sorry - that task is only allowed on a computer/.test(await only.innerText()) && !(await card.getByTestId("loan-setup-refi").isVisible()) && !(await card.getByTestId("loan-setup-enter").isVisible()) && !(await card.getByTestId("loan-setup-doc").isVisible()), "on a phone Loan setup shows the grey box, and none of the three ways in");
    check((await noSideScroll(p)) && (await card.getByTestId("loan-history").isVisible()), "the loan's history still shows and fits the screen");
    check(errs.length === 0, `no page errors (${errs.join(" | ")})`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})();
