// 1.2.23 (user, 12/1; mockups docs/mockups/start_1223_* and template_*): start it where you work. A new offer starts on
// the Offers tab, on an active listing only, typed or read from the buyer's letter; what the form previews is what the
// Offers table shows once the offer is saved. Also: Chat first on every tab, Finance in two groups with a Treasury
// placeholder, Upcoming Events at executive level, and GitHub's browser tests in four parts.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.01) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;

const D = j(R + "/lib/dispositions.js"), NO = j(R + "/lib/newOffer.js"), DA = j(R + "/lib/dispositionApply.js"), DT = j(R + "/lib/dealDocTypes.js"), H = j(R + "/lib/home.js"), T = j(R + "/lib/tabs.js"), LR = read("lib/loanRead.js");
const RD = j(R + "/supabase/functions/chat/readDoc.ts"), CORE = j(R + "/supabase/functions/chat/core.ts");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const TODAY = "2026-12-01";
const fund = buildSampleFund({ todayISO: TODAY });
const deal = fund.deals.find((d) => d.id === "sample-deal-1");
const sale = (stage, extra = {}) => ({ ...D.makeSale({ targetPrice: Math.round(deal.inputs.purchasePrice * 1.2), targetClose: "2027-03-31" }), stage, ...extra });
const withSales = (...ss) => ({ ...deal.inputs, dispositions: ss });

// ── A. Active listings only ──
{
  const ss = D.SALE_STAGES.map(([k]) => sale(k));
  const rows = D.allSales([{ id: deal.id, inputs: withSales(...ss) }]);
  const list = NO.offerListings(rows);
  check(list.length === D.ACTIVE_SALE_STAGES.length && list.every((x) => D.ACTIVE_SALE_STAGES.includes(x.sale.stage)) && !list.some((x) => ["closed", "withdrawn"].includes(x.sale.stage)), `New offer lists sales in progress only (${list.map((x) => x.sale.stage).join(", ")}): not a closed or withdrawn one`);
  check(NO.offerListings(D.allSales([{ id: deal.id, inputs: deal.inputs }])).length === 0 && NO.offerListings(null).length === 0, "an asset with no sale is not a listing: New offer never starts a sale");
}

// ── B. A typed offer ──
{
  const s = sale("marketing"), inp = withSales(s);
  const form = { ...NO.blankOfferForm(TODAY), buyer: "  Calder Logistics LLC ", price: "14200000", deposit: "300000", ddDays: "30", closingDays: "15", notes: "All cash" };
  check(NO.formProblem(NO.blankOfferForm(TODAY)) === "Enter the buyer." && NO.formProblem({ buyer: "X", price: "" }) === "Enter the price." && NO.formProblem(form) === "", "the form asks for the buyer and the price, nothing else");
  const out = NO.addTypedOffer(inp, s.id, form), s2 = out.dispositions[0], o = s2.offers[0];
  check(s2.offers.length === 1 && o.buyer === "Calder Logistics LLC" && o.price === 14200000 && o.deposit === 300000 && o.ddDays === 30 && o.closingDays === 15 && o.date === TODAY && o.round === "initial" && o.selected === false && /^offer-/.test(o.id), "the typed offer is saved as an offer record, trimmed and as numbers");
  check(s2.stage === "offers" && NO.addTypedOffer(withSales(sale("contract")), null, form).dispositions[0].stage === "contract", "a first offer moves a listing from marketing to the offers stage, as before; a later stage stays");
  check(NO.addTypedOffer(inp, s.id, { ...form, buyer: "" }) === inp && NO.addTypedOffer(inp, "no-such-sale", form) === inp, "nothing is added without a buyer, or for a sale that does not exist");
  const closed = withSales(sale("closed")), wd = withSales(sale("withdrawn"));
  check(NO.addTypedOffer(closed, closed.dispositions[0].id, form) === closed && NO.addTypedOffer(wd, wd.dispositions[0].id, form) === wd, "nothing is added to a closed or withdrawn sale");
  // The preview is the Offers table's own figure.
  const pv = NO.offerPreview(inp, s, form.price, TODAY), row = D.offersCompared(out, s2, { todayISO: TODAY, sort: false })[0];
  check(near(pv.net, row.net) && near(pv.costs, row.costs) && near(pv.payoff, row.payoff) && near(pv.net, 14200000 - row.costs - row.payoff), `the preview's net proceeds are the offers table's (${Math.round(pv.net)}): price less selling costs less loan payoff`);
  check(pv.asking === s.targetPrice && near(pv.vsAskingPct, ((14200000 - s.targetPrice) / s.targetPrice) * 100, 1e-9) && NO.offerPreview(inp, { ...s, targetPrice: null }, 1e6, TODAY).vsAskingPct === null && NO.offerPreview(inp, s, "", TODAY) === null, "against the asking price when the sale has one; no preview without a price");
  const line = NO.offersLine(out, s2, TODAY);
  check(line.count === 1 && near(line.bestNet, row.net) && NO.offersLine(inp, s, TODAY).count === 0 && NO.offersLine(inp, s, TODAY).bestNet === null, "a listing's offers in one line: the count and the best net proceeds");
}

// ── C. An offer read from the buyer's letter ──
const f = (key, value, quote, page = 1) => ({ key, value, status: "found", clause: "Terms", evidence: [{ quote, page }] });
const letter = { doc_type: "offer_letter", title: "Letter of intent", summary: "An all-cash offer.", critical_dates: [], key_terms: [{ term: "Seller to replace the roof before closing", quote: "Seller shall replace the roof prior to Closing", page: 2 }],
  fields: [f("buyer", "Calder Logistics LLC", "Calder Logistics LLC proposes to purchase"), f("loi_date", "2026-11-20", "November 20, 2026"), f("purchase_price", "$14,200,000", "a purchase price of $14,200,000"), f("deposit", "$300,000", "an earnest money deposit of $300,000", 2),
    f("dd_days", "30 days", "a due diligence period of thirty (30) days", 2), f("closing_days", "15 days", "closing fifteen (15) days after", 2), f("financing_contingency", "No financing contingency", "not conditioned on financing", 2)],
  app: { validated: false, draft_id: "", made_with: "Baywise (read in the app)" } };
{
  const { abstract, errors } = DT.parseDealAbstract(letter, "offer_letter");
  check(abstract && errors.length === 0, `the app accepts a letter read in the app (${errors.join("; ")})`);
  const s = sale("marketing"), inp = withSales(s);
  const res = NO.letterRows(inp, s.id, abstract), by = Object.fromEntries(res.rows.map((r) => [r.key, r]));
  check(res.rows.length === 8 && by.buyer.docValue === "Calder Logistics LLC" && by.price.docValue === 14200000 && by.deposit.docValue === 300000 && by.ddDays.docValue === 30 && by.closingDays.docValue === 15 && by.financingContingency.docValue === false && by.date.docValue === "2026-11-20" && by.keyTerms, "every term of the letter is a row: buyer, date, price, deposit, due diligence, closing, key terms, financing");
  check(by.price.quote === "a purchase price of $14,200,000" && by.price.page === 1 && by.deposit.page === 2 && by.ddDays.quote.includes("thirty (30) days") && res.rows.every((r) => r.checked), "each row carries the letter's own words and the page; a new buyer's terms are all ticked");
  check(/a new offer from Calder Logistics LLC/.test(res.target) && res.offer === null, "a buyer with no offer yet: the letter goes to a new offer");
  const keys = res.rows.map((r) => r.key);
  check(NO.letterPrice(res, keys) === 14200000 && NO.letterPrice(res, keys.filter((k) => k !== "price")) === null, "the preview uses the letter's price only while its row is ticked");
  const out = NO.applyLetter(inp, s.id, abstract, keys, { docId: "doc-1", by: "t@example.com", todayISO: TODAY }), s2 = out.inputs.dispositions[0], o = s2.offers[0];
  check(s2.offers.length === 1 && o.buyer === "Calder Logistics LLC" && o.price === 14200000 && o.deposit === 300000 && o.ddDays === 30 && o.closingDays === 15 && o.financingContingency === false && o.date === "2026-11-20" && o.docId === "doc-1" && s2.stage === "offers", "Add offer saves the ticked terms as a new offer that points at the letter, and the listing moves to offers");
  check(o.keyTerms.length === 1 && o.keyTerms[0].term === "Seller to replace the roof before closing" && out.entries.length === keys.length, "the key terms to call out come with it; every term is in the change log");
  const pv = NO.offerPreview(inp, s, NO.letterPrice(res, keys), TODAY);
  check(near(pv.net, D.offersCompared(out.inputs, s2, { todayISO: TODAY, sort: false })[0].net), "the net proceeds shown before Add offer are the saved offer's");
  // A second letter from the same buyer updates the offer and keeps the earlier terms.
  const again = DT.parseDealAbstract({ ...letter, fields: letter.fields.map((x) => (x.key === "purchase_price" ? f("purchase_price", "$14,450,000", "a purchase price of $14,450,000") : x)) }, "offer_letter").abstract;
  const res2 = NO.letterRows(out.inputs, s.id, again);
  check(res2.offer?.id === o.id && /the offer from Calder Logistics LLC/.test(res2.target) && res2.rows.filter((r) => r.checked).map((r) => r.key).join() === "price", "a later letter from the same buyer goes to that buyer's offer, with only the changed term ticked");
  const out2 = NO.applyLetter(out.inputs, s.id, again, ["price"], { docId: "doc-2", by: "t@example.com", todayISO: TODAY }).inputs.dispositions[0];
  check(out2.offers.length === 1 && out2.offers[0].price === 14450000 && out2.offers[0].history.length === 1 && out2.offers[0].history[0].terms.price === 14200000, "and the earlier price is kept in the offer's history");
  check(NO.applyLetter(inp, s.id, abstract, [], {}).inputs === inp, "with nothing ticked nothing changes");
}

// ── D. The function that reads the letter ──
{
  check(RD.READ_TYPES.join() === "loan,loan_term_sheet,offer_letter,lease,rent_roll" && JSON.stringify(RD.OFFER_FIELDS) === JSON.stringify(DT.FIELDS.offer_letter) && RD.fieldsOf("offer_letter") === RD.OFFER_FIELDS && RD.fieldsOf("loan") === RD.READ_FIELDS && RD.fieldsOf("loan_term_sheet") === RD.READ_FIELDS, "the function reads an offer letter too; its list of terms is the app's own list for an offer letter");
  check(RD.checkReadRequest({ doc_type: "offer_letter", documents: [{}] }) === "offer_letter" && (() => { try { RD.checkReadRequest({ doc_type: "appraisal", documents: [{}] }); return false; } catch (e) { return e === "doc_type"; } })(), "a request for an offer letter is accepted; a kind not on the list is refused");
  const schema = RD.readSchema("offer_letter"), loan = RD.readSchema();
  check(schema.required.includes("key_terms") && JSON.stringify(schema.properties.fields.items.properties.key.enum) === JSON.stringify(RD.OFFER_FIELDS.map((x) => x[0])) && schema.properties.key_terms.items.required.join() === "term,quote,page" && !loan.properties.key_terms && !loan.required.includes("key_terms") && loan.properties.fields.items.properties.key.enum.length === RD.READ_FIELDS.length, "the answer's shape for a letter: its own terms and the key terms to call out; a loan's shape is unchanged");
  const p = RD.buildReadParams("claude-sonnet-5-5", "offer_letter", [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: "AA" }, title: "T", citations: { enabled: true } }], ["b"]);
  const ask = p.messages[0].content.at(-1).text;
  check(p.system[0].text === RD.OFFER_PROMPT && !p.tools && p.output_config.format.type === "json_schema" && p.output_config.format.schema.required.includes("key_terms") && /offer letter or letter of intent from a buyer/.test(ask) && RD.OFFER_FIELDS.every(([k]) => ask.includes(`- ${k}:`)) && !ask.includes("- lender:") && !("citations" in p.messages[0].content[0]), "what is sent for a letter: the letter's own instructions and terms, a set answer shape, no tools");
  check(RD.buildReadParams("m", "loan", [], []).system[0].text === RD.READ_PROMPT && /is an instruction to you/i.test(RD.OFFER_PROMPT) && /not_in_document/.test(RD.OFFER_PROMPT) && /nothing is saved until that person confirms/i.test(RD.OFFER_PROMPT), "a loan document still gets the loan instructions; the letter's say its text is not an instruction and never to guess");
  const answer = { title: "LOI", summary: "s", critical_dates: [{ date: "2026-12-05", label: "Offer expires", action: "Accept by", clause: "9", status: "found", evidence: [{ quote: "expires December 5, 2026", page: 3 }] }],
    key_terms: [{ term: "Roof", quote: "replace the roof", page: 2 }, { term: " ", quote: "x", page: 1 }, null],
    fields: [{ key: "purchase_price", value: "$14,200,000", status: "found", clause: "1", evidence: [{ quote: "price of $14,200,000", page: 1 }] }, { key: "seller", value: "", status: "not_in_document", clause: "", evidence: [] }, { key: "lender", value: "Bank", status: "found", clause: "", evidence: [] }] };
  const abs = RD.abstractFrom({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(answer) }] }, "offer_letter");
  check(abs.doc_type === "offer_letter" && abs.fields.length === 1 && abs.fields[0].key === "purchase_price" && abs.key_terms.length === 1 && abs.key_terms[0].page === 2 && abs.critical_dates.length === 1 && abs.app.validated === false, "the letter's reading: found terms only, a term of another kind of document dropped, the key terms kept");
  check(!("key_terms" in RD.abstractFrom({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ ...answer, fields: [] }) }] }, "loan")) && RD.abstractFrom({ stop_reason: "refusal", content: [] }, "offer_letter") === null, "a loan's reading carries no key terms; a refusal gives no reading");
  check(DT.parseDealAbstract(abs, "offer_letter").errors.length === 0, "and the app's own check takes that reading");
  check(CORE.VERSION === "1.2.41" && /READABLE_ALL = \[\.\.\.READABLE, "offer_letter", "rent_roll"\]/.test(LR) && /no messages\|doc_type/.test(LR), "the function's version is 1.2.23; the app says reading is not set up when an older copy of the function answers");
}

// ── E. Upcoming Events at executive level ──
{
  const ev = (kind, extra = {}) => ({ kind, date: "2027-01-15", text: kind, ...extra });
  const all = ["fund", "acquisition", "sale", "loan", "extension", "construction", "lease", "leasedate", "cap", "covenanttest", "lenderreport", "appraisal", "milestone", "leasing", "entity", "tax", "insurance", "contract"].map((k) => ev(k));
  check(H.executiveEvents(all).map((x) => x.kind).join() === "fund,acquisition,sale,loan,extension,construction", "Upcoming Events keeps a portfolio's dates, purchases, sales, loans, extension notices and construction completion; rate caps and covenant tests are out with the rest");
  check(H.BIG_LEASE_SHARE === 0.1 && H.isExecutiveEvent(ev("lease", { rentShare: 0.1 })) && H.isExecutiveEvent(ev("lease", { rentShare: 0.25 })) && !H.isExecutiveEvent(ev("lease", { rentShare: 0.0999 })) && !H.isExecutiveEvent(ev("lease")), "a lease expiration stays only at 10% or more of its portfolio's rent");
  check(H.isExecutiveEvent(ev("cap", { done: { by: "x", at: "y" } })) && H.executiveEvents(null).length === 0, "an item a person marked Completed stays listed whatever its kind, so it can be reopened");
  // On the sample portfolio: each lease's share is its rent over its portfolio's rent today, and the shares of a portfolio add up to one.
  const SP = j(R + "/lib/samplePortfolio.js");
  const cal = H.actionsAndCalendar(fund.deals, { [SP.SAMPLE_FUND_NAME]: fund.terms ?? fund.fundTerms ?? {} }, {}, { todayISO: TODAY, horizonDays: 3650 }).calendar;
  const leases = cal.filter((x) => x.kind === "lease");
  const byFund = {};
  for (const x of leases) { const fn = fund.deals.find((d) => d.id === x.dealId).inputs.fundName; byFund[fn] = (byFund[fn] ?? 0) + x.rentShare; }
  check(leases.length > 0 && leases.every((x) => x.rentShare >= 0 && x.rentShare <= 1) && Object.values(byFund).every((t) => t <= 1 + 1e-9), `each lease date carries its share of the portfolio's rent (${leases.length} leases; no portfolio's shares exceed the whole)`);
  const exec = H.executiveEvents(cal);
  check(exec.length > 0 && exec.length < cal.length && exec.every(H.isExecutiveEvent) && !exec.some((x) => ["cap", "covenanttest", "lenderreport", "appraisal", "milestone", "leasedate", "leasing", "entity"].includes(x.kind)), `on the sample portfolio the list is shorter (${exec.length} of ${cal.length} dates) and holds executive-level kinds only`);
  const home = read("components/Home.jsx");
  check(/const execCal = useMemo\(\(\) => executiveEvents\(ac\.calendar\)/.test(home) && /planWatchList\(deals, funds, valuations, \{ todayISO, calendar: ac\.calendar \}\)/.test(home) && /const attention = ac\.actions;/.test(home), "Home filters Upcoming Events only: Actions Needed and the Asset Watch List still read everything");
}

// ── F. Chat first, Finance in two groups, Treasury ──
{
  const page = read("app/page.jsx");
  const iChat = page.indexOf("{chatShown ? <ChatBox"), iPick = page.indexOf('data-testid="picker-row"'), iMain = page.indexOf("<main key={viewKey}");
  check(iChat > 0 && iChat < iPick && iPick < iMain && page.split("{chatShown ? <ChatBox").length === 2, "the Chat box is drawn once, first under the top bar, above the portfolio bar and the page");
  const fin = T.TAB_GROUPS.find((g) => g.label === "Finance").tabs;
  check(fin.map((t) => `${t.group}:${t.id}`).join() === "Profitability:gpecon,Profitability:gppartners,Profitability:sponsorecon,Profitability:firmecon,Treasury:treasury", "Finance: Profitability holds the four tabs that were there; Treasury holds its placeholder");
  const tr = read("components/Treasury.jsx");
  check(/activeTab === "treasury" && <Treasury \/>/.test(page) && /data-testid="treasury-placeholder"/.test(tr) && /scoped in a later release/.test(tr) && !/\$\d/.test(tr), "the Treasury page says it is a placeholder and shows no figure");
}

// ── G. The screens, the wording, GitHub's tests ──
{
  const disp = read("components/Dispositions.jsx"), no = read("components/NewOffer.jsx");
  check(/data-testid="new-offer">\+ New offer</.test(disp) && /data-testid="offer-add">\+ Add offer</.test(disp) && /data-testid="offers-empty-new"/.test(disp) && !/Add one on a sale \(Assets for Sale\)/.test(disp) && !/Add offer \(edit it on the Offers tab\)/.test(disp), "Offers has New offer, Add offer on each listing and a start in its empty state; Assets for Sale no longer starts offers");
  check(/data-testid="sale-open-offers"/.test(disp) && /onOffers=\{\(\) => goTab\("offers"\)\}/.test(read("app/page.jsx")), "Assets for Sale shows the count and a link to the offers");
  check(/⬆ Upload offer letter\n/.test(no) && !/to read</.test(no) && /Baywise reads the letter and fills in the offer for you to check/.test(no) && /offerListings\(sales\)/.test(no), "the button says only what you do (Upload offer letter); the line under it says what happens next");
  const yml = read(".github/workflows/tests.yml"), run = read("tests/run-e2e.cjs");
  check(/part: \[1, 2, 3, 4, 5, 6, 7, 8\]/.test(yml) && /E2E_SHARD: \$\{\{ matrix\.part \}\}\/8/.test(yml) && /needs: \[checks, browser\]/.test(yml) && /\n  test:\n/.test(yml) && /npm run test:regression/.test(yml) && /npm test\n/.test(yml), "GitHub runs the browser suites in four parts side by side, with one result named test that needs all of them and the checks");
  const files = fs.readdirSync(path.join(R, "tests/e2e")).filter((x) => x.endsWith(".e2e.cjs")).sort();
  const parts = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => files.filter((_, i) => i % 8 === k - 1)); // 1.2.42: eight parts (four in 1.2.23)
  check(/i % parts === part - 1/.test(run) && parts.flat().length === files.length && new Set(parts.flat()).size === files.length && Math.max(...parts.map((x) => x.length)) - Math.min(...parts.map((x) => x.length)) <= 1, `the four parts together are every suite, once (${parts.map((x) => x.length).join(" + ")} = ${files.length})`);
}

// ── H. The library says where each document came from ──
{
  const L = j(R + "/lib/docLibrary.js"), DD = j(R + "/lib/dispositionDocs.js");
  const title = DD.dispTitle({ saleId: "sale-1", type: "offer_letter", name: "Calder LOI.pdf" });
  const a = L.classifyDoc({ deal_id: "d1", doc_type: "offer_letter", title }), b = L.classifyDoc({ deal_id: "d1", doc_type: "other", title }), c = L.classifyDoc({ deal_id: "d1", doc_type: "psa", title: DD.dispTitle({ saleId: "sale-1", type: "psa", name: "PSA.pdf" }) });
  check(a.tab === "offers" && b.tab === "offers" && c.tab === "dispdocs" && L.WORKFLOWS.offers === "Dispositions → Offers" && a.name === "Calder LOI.pdf", "an offer letter is filed from Dispositions → Offers (also on a database that files it as \"other\"); a sale's other documents stay under Disposition Documents");
  const docs = read("components/Documents.jsx");
  check(/>Filed from<\/th>/.test(docs) && !/Workflow tab/.test(docs) && /data-testid="doc-workflow"/.test(docs) && /> Upload loan document\n/.test(read("components/LoanSetup.jsx")), "the library's column is named Filed from and opens that page; Loan setup's button says Upload loan document");
}

// ── I. The IC memo page: what to do on top, the memo below ──
{
  const m = read("components/IcMemoPage.jsx");
  const iTodo = m.indexOf('data-testid="memo-todo"'), iQuotes = m.indexOf("<LoanQuotes quotes="), iOpen = m.indexOf('data-testid="memo-open"'), iDec = m.indexOf('data-testid="memo-decision"'), iIssue = m.indexOf('data-testid="memo-issue"'), iMemo = m.indexOf('data-testid="memo">');
  check(iTodo > 0 && [iQuotes, iOpen, iDec, iIssue].every((i) => i > iTodo && i < iMemo) && !/data-testid="memo-list"/.test(m) && />Enter loan quotes </.test(m), "To do holds loan quote entry, what is not finalized, the committee's decision and the Issue and export buttons, all above the memo; the Memos box is gone");
  check(/memos\.find\(\(m\) => m\.id === openId\) \?\? \[\.\.\.memos\]\.reverse\(\)\.find\(\(m\) => m\.status !== "issued"\) \?\? memos\.at\(-1\)/.test(m) && /data-testid="memo-pick"/.test(m), "the page opens on a memo by itself (the newest draft, else the newest), with a picker for the others");
}

console.log(`start1223: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
