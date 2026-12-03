// 1.2.23 (user, 12/1; mockups docs/mockups/start_1223_* and template_*): start it where you work, in the browser.
// A new offer starts on the Offers tab, on an active listing only: typed in, or read from the buyer's letter and saved
// only on Add offer. Assets for Sale links to the offers. Chat is first on every tab; Finance has two groups.
// The "reading" is stood in for (tests/e2e/mockFirm.cjs chat.reply); every expected figure is worked out from the asset.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const D = j(FX.R + "/lib/dispositions.js"), SP = j(FX.R + "/lib/samplePortfolio.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = SP.SAMPLE_FUND_NAME, TODAY = new Date().toLocaleDateString("en-CA"), ASSET = "sample-deal-1";
const PDF = { name: "Calder LOI.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n") };
const f = (key, value, quote, page = 1) => ({ key, value, status: "found", clause: "Terms", evidence: [{ quote, page }] });
const usd = (v) => `$${Math.round(v).toLocaleString("en-US")}`;
// Three sales on three sample assets: one being marketed (no offers), one with an offer, one withdrawn.
const SALES = { "sample-deal-1": ["marketing", []], "sample-deal-2": ["offers", [{ buyer: "Northline Partners", price: null }]], "sample-deal-3": ["withdrawn", []] };
const withSales = (data) => {
  data.deals = data.deals.map((d) => {
    const spec = SALES[d.id];
    if (!spec) return d;
    const price = Math.round((d.inputs.purchasePrice * 1.25) / 1000) * 1000;
    const sale = { ...D.makeSale({ targetPrice: price, targetClose: "2027-06-30" }), id: `sale-${d.id}`, stage: spec[0], offers: spec[1].map((o, i) => D.makeOffer({ ...o, id: `offer-${d.id}-${i}`, price: Math.round(price * 0.96), date: TODAY })) };
    return { ...d, inputs: { ...d.inputs, dispositions: [sale] } };
  });
};
const open = async (b, { viewport = { width: 1280, height: 900 }, chat = {}, prep = withSales } = {}) => {
  saved = null;
  const data = FX.workspaceData();
  data.activeDealId = ASSET;
  prep(data);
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
  const letter = (price) => ({ doc_type: "offer_letter", title: "Letter of intent", summary: "An all-cash offer.", critical_dates: [],
    key_terms: [{ term: "Seller to replace the roof before closing", quote: "Seller shall replace the roof prior to Closing", page: 2 }],
    fields: [f("buyer", "Calder Logistics LLC", "Calder Logistics LLC proposes to purchase"), f("loi_date", TODAY, "dated as of today"), f("purchase_price", usd(price), `a purchase price of ${usd(price)}`), f("deposit", "$300,000", "an earnest money deposit of $300,000", 2),
      f("dd_days", "30 days", "a due diligence period of thirty (30) days", 2), f("closing_days", "15 days", "closing fifteen (15) days after", 2), f("financing_contingency", "No financing contingency", "not conditioned on financing", 2)],
    app: { validated: false, draft_id: "", made_with: "Baywise (read in the app)" } });

  // ── 1. Offers: the empty listing, New offer, the typed form ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Offers");
    const view = p.getByTestId("offers-view");
    await view.waitFor({ timeout: 15000 });
    check((await view.getByTestId("new-offer").count()) === 1 && /^\+ New offer$/.test(await text(view.getByTestId("new-offer"))), "Offers has a New offer button at the top");
    const groups = view.getByTestId("offer-group");
    check((await groups.count()) === 1 && (await groups.first().getByTestId("offer-add").count()) === 1, "the listing that has an offer shows it, with Add offer on the listing");
    await view.getByTestId("new-offer").click();
    const panel = p.getByTestId("new-offer-panel");
    await panel.waitFor();
    const opts = (await panel.getByTestId("offer-listing").locator("option").allInnerTexts()).map((x) => x.trim());
    const d1 = dealOf(ws, "sample-deal-1"), d2 = dealOf(ws, "sample-deal-2"), d3 = dealOf(ws, "sample-deal-3");
    check(opts.length === 2 && opts[0].startsWith(d1.inputs.propertyName) && opts[1].startsWith(d2.inputs.propertyName) && !opts.some((o) => o.startsWith(d3.inputs.propertyName)) && /2 active listings/.test(await text(panel)), `only the two sales in progress are offered (${opts.join(" | ")}); the withdrawn sale is not`);
    check((await panel.getByTestId("offer-how-upload").getAttribute("aria-checked")) === "true" && (await panel.getByTestId("offer-letter-upload").isVisible()) && /^⬆ Upload offer letter$/.test(await text(panel.getByTestId("offer-letter-upload"))) && (await panel.getByTestId("offer-preview").count()) === 0, "it opens on Upload offer letter, a button with plain words; no preview before there is a price");
    await panel.getByTestId("offer-how-type").click();
    await panel.getByTestId("offer-form-save").click();
    check(/Enter the buyer/.test(await text(panel.getByTestId("offer-error"))) && (dealOf(ws, "sample-deal-1").inputs.dispositions[0].offers ?? []).length === 0, "Add offer with an empty form asks for the buyer and saves nothing");
    const sale = d1.inputs.dispositions[0], price = Math.round(sale.targetPrice * 0.97 / 1000) * 1000;
    await panel.getByLabel("New offer buyer", { exact: true }).fill("Calder Logistics LLC");
    await panel.getByLabel("New offer price").fill(String(price));
    await panel.getByLabel("New offer deposit").fill("300000");
    await panel.getByLabel("New offer due diligence days").fill("30");
    await p.waitForTimeout(300);
    const np = D.netProceeds(d1.inputs, sale, price, sale.targetClose);
    const pv = await text(panel.getByTestId("offer-preview"));
    check(pv.includes(usd(np.net)) && pv.includes(`${usd(sale.targetPrice)} asked`) && pv.includes(`−${Math.abs(((price - sale.targetPrice) / sale.targetPrice) * 100).toFixed(1)}%`), `the preview shows the net proceeds worked out from the asset (${usd(np.net)}) and the gap to the asking price`);
    await panel.getByTestId("offer-form-save").click();
    await p.waitForTimeout(600);
    check((await p.getByTestId("new-offer-panel").count()) === 0 && /Offer from Calder Logistics LLC added on/.test(await text(view.getByTestId("new-offer-done"))) && (await groups.count()) === 2, "Add offer closes the form, says what was added, and the listing now shows under Offers");
    const g1 = groups.filter({ hasText: d1.inputs.propertyName });
    check((await g1.getByLabel("Buyer", { exact: true }).inputValue()) === "Calder Logistics LLC" && (await text(g1.getByTestId("offer-net"))).includes(usd(np.net)), "the offers table shows the buyer and the same net proceeds as the preview");
    await save(p);
    const s1 = dealOf(ws, "sample-deal-1").inputs.dispositions[0];
    check(s1.offers.length === 1 && s1.offers[0].price === price && s1.offers[0].deposit === 300000 && s1.offers[0].ddDays === 30 && s1.stage === "offers", "saved: the offer on the sale, and the listing moved from marketing to offers");
    // Add offer on a listing opens the form on that listing.
    await groups.filter({ hasText: d2.inputs.propertyName }).getByTestId("offer-add").click();
    await p.getByTestId("new-offer-panel").waitFor();
    check((await p.getByTestId("offer-listing").inputValue()) === "sale-sample-deal-2", "Add offer on a listing opens New offer on that listing");
    await p.getByTestId("new-offer-close").click();
    check(errs.length === 0, `no page errors (${errs.join("; ")})`);
    await p.context().close();
  }

  // ── 2. The buyer's letter: uploaded, read, confirmed ──
  {
    let price = 0;
    const { p, errs, ws, DB, docs, uploads, patches } = await open(b, { chat: { reply: (body) => (body.mode === "read_document" ? { abstract: letter(price), model: "claude-sonnet-5-5", usage: { cost: 0.03, spent: 0.03, limit: 20 } } : null) } });
    const d1 = dealOf(ws, "sample-deal-1"), sale = d1.inputs.dispositions[0];
    price = Math.round(sale.targetPrice * 0.98 / 1000) * 1000;
    await tab(p, "Offers");
    await p.getByTestId("new-offer").click();
    const panel = p.getByTestId("new-offer-panel");
    await panel.getByTestId("offer-letter-file").setInputFiles(PDF);
    await panel.getByTestId("offer-read-rows").waitFor({ timeout: 20000 });
    const post = DB.chat.posts.find((x) => x.mode === "read_document");
    check(docs.length === 1 && docs[0].deal_id === "sample-deal-1" && docs[0].title === "[sale:sale-sample-deal-1] Offer letter / LOI: Calder LOI.pdf" && uploads.length === 1 && post?.doc_type === "offer_letter" && post.documents.length === 1 && post.workspace_id === "w1", "the letter is filed under the sale in Documents and sent to be read as an offer letter");
    const rows = panel.getByTestId("offer-read-row");
    const priceRow = await text(panel.locator('[data-testid="offer-read-row"][data-key="price"]')), depRow = await text(panel.locator('[data-testid="offer-read-row"][data-key="deposit"]'));
    check((await rows.count()) === 8 && priceRow.includes(usd(price)) && priceRow.includes(`a purchase price of ${usd(price)}`) && priceRow.includes("Page 1") && depRow.includes("$300,000") && depRow.includes("Page 2") && /goes to a new offer from Calder Logistics LLC/.test(await text(panel)), "each term is shown with the letter's words and its page, and where it goes: a new offer");
    const np = D.netProceeds(d1.inputs, sale, price, sale.targetClose);
    check((await text(panel.getByTestId("offer-preview-net"))) === usd(np.net) && (dealOf(ws, "sample-deal-1").inputs.dispositions[0].offers ?? []).length === 0 && docs[0].status === "abstracted", `before Add offer: the net proceeds from the asset (${usd(np.net)}), and nothing on the sale yet`);
    await panel.locator('[data-testid="offer-read-row"][data-key="deposit"] input').uncheck();
    await panel.getByTestId("offer-read-add").click();
    await p.waitForTimeout(900);
    check((await p.getByTestId("new-offer-panel").count()) === 0 && /Offer added on .*The letter is in Documents under this sale/.test(await text(p.getByTestId("new-offer-done"))), "Add offer closes the form and says where the letter is");
    const g1 = p.getByTestId("offer-group").filter({ hasText: d1.inputs.propertyName });
    check((await g1.getByLabel("Buyer", { exact: true }).inputValue()) === "Calder Logistics LLC" && (await text(g1.getByTestId("offer-net"))).includes(usd(np.net)) && (await text(g1.getByTestId("offer-doc"))).includes("Calder LOI.pdf") && /Seller to replace the roof before closing/.test(await text(g1)), "the offers table shows the offer, the same net proceeds, the letter in its Offer document column and the key term to call out");
    await save(p);
    const o = dealOf(ws, "sample-deal-1").inputs.dispositions[0].offers[0];
    check(o.buyer === "Calder Logistics LLC" && o.price === price && o.deposit == null && o.ddDays === 30 && o.closingDays === 15 && o.financingContingency === false && o.docId === docs[0].id && dealOf(ws, "sample-deal-1").inputs.dispositions[0].stage === "offers", "saved: the ticked terms only (the unticked deposit is left out), the offer pointing at the letter");
    check(patches.some((x) => x.id === docs[0].id && x.patch.status === "applied" && x.patch.applied_by_email === "t@example.com"), "the letter is marked as applied, with who applied it");
    check(errs.length === 0, `no page errors (${errs.join("; ")})`);
    await p.context().close();
  }

  // ── 3. Reading not available: type it in; a reading that fails ──
  {
    const { p, errs } = await open(b, { chat: { gate: { allowed: false, reason: "not_on_list", role: "editor", email: "t@example.com" } } });
    await tab(p, "Offers");
    await p.getByTestId("new-offer").click();
    const panel = p.getByTestId("new-offer-panel");
    check((await panel.getByTestId("offer-how-upload").isDisabled()) && (await panel.getByTestId("offer-how-type").getAttribute("aria-checked")) === "true" && (await panel.getByTestId("offer-letter-upload").count()) === 0 && /has not been turned on for you.*type the offer in/.test(await text(panel.getByTestId("offer-read-whynot"))) && (await panel.getByTestId("offer-form").isVisible()), "without Chat turned on for the person: the upload is off with the reason, and the form to type the offer in is open");
    check(errs.length === 0, `no page errors (${errs.join("; ")})`);
    await p.context().close();
  }
  {
    const { p, errs, docs } = await open(b, { chat: { reply: () => ({ status: 400, body: { error: "bad_request", detail: "doc_type" } }) } });
    await tab(p, "Offers");
    await p.getByTestId("new-offer").click();
    const panel = p.getByTestId("new-offer-panel");
    await panel.getByTestId("offer-letter-file").setInputFiles(PDF);
    await panel.getByTestId("offer-error").waitFor({ timeout: 20000 });
    check(/not set up yet for your firm/.test(await text(panel.getByTestId("offer-error"))) && /The file is in Documents under this sale/.test(await text(panel.getByTestId("offer-error"))) && docs.length === 1 && (await panel.getByTestId("offer-form").isVisible()), "an older copy of the function: the app says reading is not set up, keeps the file, and opens the form");
    check(errs.length === 0, `no page errors (${errs.join("; ")})`);
    await p.context().close();
  }

  // ── 4. Assets for Sale, Chat first, Finance ──
  {
    const { p, errs, ws } = await open(b);
    await tab(p, "Assets for Sale");
    const d2 = dealOf(ws, "sample-deal-2");
    await p.getByTestId("sale-row").filter({ hasText: d2.inputs.propertyName }).locator("button").first().click();
    await p.waitForTimeout(600);
    const link = p.getByTestId("sale-open-offers").first();
    const s2 = d2.inputs.dispositions[0], np = D.netProceeds(d2.inputs, s2, s2.offers[0].price, s2.targetClose);
    check((await link.count()) === 1 && /Open offers ›/.test(await text(link)) && (await text(p.getByTestId("sale-offers-line").first())).includes(`Offers (1) · best net ${usd(np.net)}`) && (await p.getByText("Add offer (edit it on the Offers tab)").count()) === 0, `Assets for Sale shows the count and the best net proceeds (${usd(np.net)}) with a link, and no longer starts offers`);
    await link.click();
    await p.getByTestId("offers-view").waitFor({ timeout: 10000 });
    check((await p.getByTestId("offers-view").isVisible()) && (await p.getByTestId("new-offer").count()) === 1, "the link opens the Offers tab");
    // Chat first on a tab that is not Home.
    const chat = await p.getByTestId("chat-placeholder").boundingBox(), pick = await p.getByTestId("picker-row").boundingBox(), top = await p.locator("header").first().boundingBox();
    check(chat && pick && chat.y >= top.y + top.height - 1 && chat.y + chat.height <= pick.y + 1, "Chat is first under the top bar, above the portfolio bar, on this tab too");
    await tab(p, "Treasury");
    const groups = (await p.getByRole("group", { name: "Finance" }).getByTestId("tab-subgroup").allTextContents()).map((x) => x.trim());
    check(groups.join("|") === "Profitability|Treasury" && (await p.getByTestId("treasury-placeholder").isVisible()) && /not built yet/.test(await text(p.getByTestId("treasury"))), "Finance has two groups, and Treasury opens its placeholder page");
    check(errs.length === 0, `no page errors (${errs.join("; ")})`);
    await p.context().close();
  }

  // ── 5. On a phone ──
  {
    const { p, errs } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Offers");
    // 1.3.3, the phone rule: an offer is entered on a computer; a phone shows the offers and no New offer button.
    check(!(await p.getByTestId("new-offer").isVisible().catch(() => false)) && (await p.getByTestId("offers-view").isVisible()), "on a phone Offers is read: New offer is not shown");
    check(await noSideScroll(p), "Offers fits a phone: no sideways scroll");
    const chat = await p.getByTestId("chat-placeholder").boundingBox(), pick = await p.getByTestId("picker-row").boundingBox();
    check(chat.y + chat.height <= pick.y + 1, "Chat is above the portfolio bar on a phone");
    check(errs.length === 0, `no page errors (${errs.join("; ")})`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `${fails} failed` : "all passed");
  process.exit(fails ? 1 : 0);
})();
