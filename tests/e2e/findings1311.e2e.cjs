// 1.3.1.1 Playwright (the user, 12/3: "you can also merge the small findings patch 1.3.1.1 when ready"): the layout
// findings of the short v1.2 test, measured on a phone (390 wide). Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { dispTitle } = j(R + "/lib/dispositionDocs.js");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
data.pipeline = { mappings: {}, deals: j(R + "/lib/samplePipeline.js").samplePipelineDeals("2026-11-27") };
data.deals = data.deals.map((d) => (d.id === "sample-deal-1" ? { ...d, inputs: { ...d.inputs, dispositions: [{
  id: "sale-fx1", scope: "whole", unitIds: [], reason: "plan_complete", targetPrice: 9e6, targetCapPct: 6, targetClose: "2026-12-31", stage: "contract", withdrawnReason: "",
  bovs: [], brokerChosen: "Example Brokerage", listing: { feePct: 1, termMonths: 6, exclusions: "" }, marketing: { casSigned: 10, tours: 4, callForOffers: "2026-10-01" },
  contract: { psaDate: "2026-11-01", deposit: 250000, hardDate: "2026-11-30", ddDeadline: "2026-11-30", closingDate: "2026-12-15", priceLog: [] }, closing: null,
  offers: [{ id: "offer-fx1", buyer: "Fictional Fund", buyerType: "Institutional fund", broker: "", date: "2026-10-10", round: "best_final", price: 9.2e6, deposit: 250000, ddDays: 30, closingDays: 45, financingContingency: false, notes: "", selected: true }],
  startedFrom: "", createdAt: "2026-09-01T00:00:00Z",
}] } } : d));
const fund = data.deals.find((d) => d.id === "sample-deal-1").inputs.fundName;
const LONG = "Broker opinion of value and marketing proposal for the whole property (fictional sample).pdf";
const file = (name) => [{ name, path: `w1/${name}`, size: 1000, uploaded_at: "2026-11-20T00:00:00Z" }];
const doc = (id, o) => ({ id, workspace_id: "w1", deal_id: "sample-deal-1", fund_name: fund, doc_type: "other", status: "uploaded", abstract: null, lease_id: null, created_at: "2026-11-20T00:00:00Z", uploaded_by_email: "t@example.com", ...o });
const docs = [
  doc("d1", { title: dispTitle({ saleId: "sale-fx1", type: "bov", name: LONG }), files: file(LONG) }),
  doc("d2", { title: dispTitle({ saleId: "sale-fx1", offerId: "offer-fx1", type: "offer_letter", name: "Offer letter.pdf" }), files: file("Offer letter.pdf") }),
  doc("d3", { deal_id: null, title: "[gp-agreement:gpp-fx1] Operating agreement.pdf", files: file("Operating agreement.pdf") }),
];
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const W = 390;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: 844 } });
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
    else if (u.includes("/deal_documents")) body = JSON.stringify(docs);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  const main = p.locator("main");
  const tab = async (name) => {
    await FX.saveLoadUpgrade(p);
    if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
    await FX.openTab(p, name);
    await p.waitForTimeout(700);
  };
  const pageWidth = () => p.evaluate(() => document.documentElement.scrollWidth);
  const right = async (loc) => { const bx = await loc.first().boundingBox(); return bx ? bx.x + bx.width : -1; };

  // 1 · Acquisition Documents: the "Deal or asset" list stays on the screen
  await tab("Acquisition Documents");
  const up = main.getByLabel("Upload for deal");
  // 1.3.3, the phone rule: uploading is for a computer, so the list is not on a phone at all; the page still fits.
  check(!(await up.first().isVisible().catch(() => false)) && (await pageWidth()) <= W, `1: the upload's "Deal or asset" list is not shown on a phone, and the page fits (${await pageWidth()} of ${W})`);

  // 2 · Disposition Documents: a card per document, the whole file name shown
  await tab("Disposition Documents");
  const rows = main.getByTestId("disp-doc-row");
  const n = await rows.count();
  const disp = await rows.first().evaluate((e) => getComputedStyle(e).display);
  const rowRight = await right(rows);
  const nameBtn = rows.filter({ hasText: "Broker opinion" }).getByRole("button", { name: /Broker opinion/ });
  const nameRight = await right(nameBtn);
  check(n === 2 && disp === "grid" && rowRight <= W && (await pageWidth()) <= W, `2: Disposition Documents shows a card per document on a phone (${n} cards, ${disp}, right edge ${Math.round(rowRight)})`);
  check(nameRight > 0 && nameRight <= W && (await nameBtn.innerText()).includes("(fictional sample).pdf"), `2: a long file name is shown whole, wrapped inside its card (right edge ${Math.round(nameRight)})`);
  check(/Fictional Fund/.test(await rows.nth(1).innerText()) || /Fictional Fund/.test(await rows.nth(0).innerText()), "2: an offer's document names its buyer on the card");

  // 3 · Headings are not squeezed beside their buttons
  const lineH = async (h) => { const bx = await h.boundingBox(); return bx.height; };
  for (const [name, title] of [["Offers", "Offers"], ["Assets for Sale", "Assets for Sale"], ["Track Record", "Track Record"]]) {
    await tab(name);
    const h = main.getByRole("heading", { name: title, exact: true }).first();
    const para = h.locator("xpath=following-sibling::p[1]");
    const pw = (await para.boundingBox()).width;
    check((await lineH(h)) <= 30 && pw >= 300 && (await pageWidth()) <= W, `3: ${name}: the title is on one line and its description has the page's width (${Math.round(pw)}px)`);
  }
  for (const name of ["Portfolio Summary", "Distribution Analysis"]) {
    await tab(name);
    const h = main.locator("h2", { hasText: name }).first();
    const hb = await h.boundingBox();
    const firstWord = await h.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e.firstChild); return r.getClientRects().length; });
    check(hb.width >= 300 && firstWord === 1 && (await pageWidth()) <= W, `3: ${name}: the title is on one line; the portfolio's name drops under it when there is no room (heading ${Math.round(hb.width)}px wide)`);
  }

  // 4 · Asset Return: no second asset list
  await tab("Asset Return");
  const ar = main.getByRole("heading", { name: "Asset Return", exact: true }).first();
  check((await ar.count()) === 1 && (await ar.locator("xpath=..").locator("select").count()) === 0, "4: Asset Return has no asset list of its own beside its title");

  // 6, 8, 9 · the Document Library
  await tab("Documents");
  const lib = main.getByTestId("doc-library");
  const libText = await lib.innerText();
  check(!/\[gp-agreement/.test(libText) && /Operating agreement\.pdf/.test(libText) && /GP partner agreement/.test(libText), "6: a GP partner agreement shows its name and its type, not the filing tag");
  const chipBox = await lib.getByTestId("doc-row").filter({ hasText: "Operating agreement" }).locator('td[data-card="chip"]').boundingBox();
  const titleBox = await lib.getByTestId("doc-row").filter({ hasText: "Operating agreement" }).locator('td[data-card="title"] .font-semibold').boundingBox();
  check(chipBox && titleBox && (titleBox.x + titleBox.width <= chipBox.x || titleBox.y >= chipBox.y + chipBox.height || chipBox.y >= titleBox.y + titleBox.height), "6: the status badge does not sit on the document's name");
  const openBtn = lib.getByTestId("doc-open").first();
  const st = await openBtn.evaluate((e) => { const s = getComputedStyle(e); return [s.borderTopWidth, s.borderTopColor, Math.round(e.getBoundingClientRect().height)]; });
  check(st[0] === "1px" && st[1] === "rgb(208, 213, 221)" && st[2] >= 36, `8: Open on a document's card is the one outlined button (${st.join(", ")})`);
  const top = main.getByTestId("docs-upload-top");
  check(!(await top.isVisible().catch(() => false)) && !(await main.getByTestId("doc-upload").isVisible().catch(() => false)), "9: on a phone the Library has no Upload document button (1.3.3: uploading is for a computer)");

  // 7, 8 · Active Leasing: the Total card names its numbers; Add prospect is the same button
  await tab("Active Leasing");
  const vt = main.getByTestId("vacant-table");
  if (await vt.count()) {
    const total = await vt.locator("tfoot").innerText();
    check(/Total SF\s*[\d,]+/.test(total) && /Active prospects\s*\d+/.test(total) && /Days vacant/.test(total), `7: the Total card names each number (${total.replace(/\s+/g, " ").slice(0, 90)})`);
    const ab = vt.locator('td[data-card="actions"] button').first();
    if (!(await ab.count()) || !(await ab.isVisible())) check(true, "8: a unit's card has no button that changes it on a phone (1.3.3)");
    else if (await ab.count()) {
      const s2 = await ab.evaluate((e) => { const s = getComputedStyle(e); return [s.borderTopWidth, s.borderTopColor, Math.round(e.getBoundingClientRect().height)]; });
      check(s2.join() === st.join(), `8: the button on a unit's card matches Open on a document's card (${s2.join(", ")})`);
    } else check(false, "8: no button on a unit's card to measure");
  } else check(false, "7: no Available Units table in the fixture to measure");

  check(errs.length === 0, `no page errors (${errs.join(" | ").slice(0, 200)})`);
  await b.close();
  console.log(`${fails ? "FAILED" : "ok"}: ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
