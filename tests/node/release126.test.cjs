// 1.2.6: the sample underwritings' exit cap, and (below) the rest of the release's Node checks.
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const SU = j(R + "/lib/samplePipelineUw.js");
const Q = j(R + "/lib/quickUnderwrite.js");
const SP = j(R + "/lib/samplePipeline.js");
const PL = j(R + "/lib/pipeline.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

// ── The sample exit cap (user, 11/30: "yes to a more typical figure") ──
{
  const remodel = (d, quick) => ({ ...d, quick });
  check(SU.SAMPLE_EXIT_CAP_PCT === 5 && SU.SAMPLE_EXIT_CAP_WAS === Q.QUICK_DEFAULTS.exitCapPct, "the samples use a 5.00% exit cap; the Underwriter's own starting figure is unchanged");
  const made = { id: "sample-uw-sample-pl-2", quick: { ...Q.QUICK_DEFAULTS } };
  const moved = SU.withSampleExitCap(made, remodel);
  check(moved.quick.exitCapPct === 5 && moved !== made, "a sample underwriting on the starting figure is moved to 5.00%");
  check(SU.withSampleExitCap(moved, remodel) === moved, "a second run changes nothing");
  const typed = { id: "sample-uw-sample-pl-1", quick: { ...Q.QUICK_DEFAULTS, exitCapPct: 6.25 } };
  check(SU.withSampleExitCap(typed, remodel) === typed, "an exit cap the user typed on a sample is left alone");
  const own = { id: "pl-abc", quick: { ...Q.QUICK_DEFAULTS } };
  check(SU.withSampleExitCap(own, remodel) === own, "an underwriting of the firm's own is never touched");
  // 1.3.3.5.2.1 (open list R19): a sample pipeline deal underwritten by Screen before the samples had their own keeps
  // the id Screen gave it (pl-...); it is a sample all the same (the joint venture's Ironworks and Prairie at 4.00%).
  const screened = { id: "pl-1795827710865-2pp4v", linked: true, pipelineId: "sample-pl-jv-1", quick: { ...Q.QUICK_DEFAULTS } };
  check(SU.withSampleExitCap(screened, remodel).quick.exitCapPct === 5, "a sample pipeline deal underwritten by Screen is moved to 5.00% too");
  const ownRow = { id: "pl-1795827710865-xxxxx", linked: true, pipelineId: "pl-row-of-the-firm", quick: { ...Q.QUICK_DEFAULTS } };
  check(SU.withSampleExitCap(ownRow, remodel) === ownRow, "a Screen underwriting of the firm's own pipeline deal is never touched");
  // A new sample underwriting is made on 5.00%.
  const rows = SP.samplePipelineDeals("2026-11-27");
  const plan = SU.sampleUnderwritingPlan(rows, [], { names: { fund: "Model Fund I", jv: "JV" }, has: () => true, today: "2026-11-27",
    makeDeal: (row) => ({ id: "x", linked: false, quick: { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row) }, inputs: {}, pipelineId: row.id }),
    remodel: (d, patch) => ({ ...d, quick: { ...d.quick, ...patch } }) });
  check(plan.addDeals.length > 0 && plan.addDeals.every((d) => d.quick.exitCapPct === 5), `every new sample underwriting starts on 5.00% (${plan.addDeals.length})`);
  // The base case sits inside the returns-by-exit-cap table, not at its edge.
  const t = Q.exitCapTable(plan.addDeals[0].quick);
  const i = t.findIndex((r) => r.isBase);
  check(i > 0 && i < t.length - 1 && t[i].cap === 5, "the sample's base case is a middle row of the exit cap table");
}

// ── "How this works" on nine tabs (user, 11/30) ──
{
  const fs = require("fs");
  const read = (f) => fs.readFileSync(R + "/" + f, "utf8");
  const HW = j(R + "/lib/howItWorks.js");
  const { TABS } = j(R + "/lib/tabs.js");
  const asked = ["quick", "impact", "distributions", "stress", "sellhold", "gpecon", "gppartners", "sponsorecon", "firmecon"];
  check(asked.every((t) => TABS.some((x) => x.id === t)) && asked.every((t) => HW.HOW_IT_WORKS[t] || HW.HOW_IT_WORKS_ALREADY.includes(t)), "each of the nine tabs the user named has a note (seven new, two that had one)");
  check(HW.HOW_IT_WORKS_TABS.every((t) => HW.HOW_IT_WORKS[t].short.length > 20 && HW.HOW_IT_WORKS[t].points.length >= 4 && HW.HOW_IT_WORKS[t].points.every((p) => p.length > 20 && !/workspace/i.test(p))), "each note has a short line and at least four rules, in plain English");
  const where = { quick: "QuickUnderwrite", impact: "FundImpact", distributions: "DistributionAnalysis", stress: "StressTest", sellhold: "SellHold", gpecon: "GpEconomics", sponsorecon: "GpEconomics" };
  check(Object.entries(where).every(([t, f]) => read(`components/${f}.jsx`).includes(f === "GpEconomics" ? 'tab={isGp ? "gpecon" : "sponsorecon"}' : `<HowThisWorks tab="${t}"`)), "each of the seven screens shows its own note");
  check(read("components/GpPartners.jsx").includes("<InfoNote") && read("components/FirmEconomics.jsx").includes("<InfoNote"), "GP Partners and Total Economics keep the link they had");
  const manual = read("docs/USER_MANUAL.md");
  check(HW.HOW_IT_WORKS_TABS.every((t) => manual.includes(`### ${HW.HOW_IT_WORKS[t].manual} `)), "each note names the manual section it follows");
  check(HW.HOW_IT_WORKS_TABS.every((t) => manual.includes(HW.HOW_IT_WORKS[t].short) && HW.HOW_IT_WORKS[t].points.every((p) => manual.includes(p))), "the manual carries each note word for word (the two cannot drift apart)");
}

// ── IC memos (user, 11/30) ──
{
  const M = j(R + "/lib/icMemo.js"), MS = j(R + "/lib/icMemoSale.js"), U = j(R + "/lib/underwriterDetail.js"), SD = j(R + "/lib/sampleUnderwriterDetail.js"), SM = j(R + "/lib/sampleMemos.js"), D = j(R + "/lib/dispositions.js");
  const DX = j(R + "/lib/icMemoDocx.js");
  const T = "2026-11-27";
  check(Object.values(M.MEMO_TYPES).map((t) => t.title).join("|") === "Preliminary Acquisition IC Memo|Final Acquisition IC Memo|Preliminary Disposition IC Memo|Final Disposition IC Memo", "the four memos and their headings, as the user named them");
  check(M.sectionsFor("prelim_acq").length === 17 && M.sectionsFor("final_acq").length === 16 && !M.sectionsFor("final_acq").some(([k]) => k === "quotes") && M.sectionsFor("prelim_disp").length === M.sectionsFor("final_disp").length, "Preliminary and Final have the same sections; the loan quotes are in the Preliminary Acquisition memo only");
  for (const k of ["capital", "pictures", "map", "diagram", "tenants", "owner", "cashflows", "rentroll"]) check(M.ACQ_SECTIONS.some(([x]) => x === k), `the acquisition memo has the section the user asked for: ${k}`);

  // The sample purchase with a detailed underwriting, made the way the app makes it.
  const row = SP.samplePipelineDeals(T).find((r) => r.id === SD.SAMPLE_DETAIL_ROW);
  const q0 = { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row), acquisitionDate: row.expectedClose, exitCapPct: SU.SAMPLE_EXIT_CAP_PCT };
  const quick = U.withDetail({ ...q0, detail: SD.sampleDetail(row, q0) });
  const uw = SM.withSampleSic({ id: "sample-uw-sample-pl-2", quick });
  const r = Q.quickUnderwrite(uw.quick);
  check(M.quotesOf(row).length === 3 && M.memosOf(row).length === 1 && M.memosOf(row)[0].type === "prelim_acq" && M.memosOf(row)[0].status === "draft", "sample data: the sample purchase has three loan quotes and a draft Preliminary Acquisition memo");
  check(SM.withSampleMemoRow(row, T) === row && SM.withSampleMemoRow({ id: "pl-own" }, T).icMemos === undefined, "the sample step changes nothing a second time, and never a deal of the firm's own");
  check(uw.quick.detail.units.filter((u) => u.tenant).every((u) => /^\d{4}$/.test(u.sicCode)), "sample data: every sample tenant has a SIC code");
  const old = { id: "sample-uw-x", quick: { detail: { units: [{ id: "sample-du-1", tenant: "Example Freight Co" }, { id: "du-mine", tenant: "Example Freight Co" }] } } };
  const fixed = SM.withSampleSic(old);
  check(fixed.quick.detail.units[0].sicCode === "4213" && fixed.quick.detail.units[1].sicCode === undefined && SM.withSampleSic(fixed) === fixed, "a sample made before 1.2.6 gets its tenants' SIC codes; a unit the user added is left alone");

  const built = M.buildAcquisitionMemo({ type: "prelim_acq", row, uw, fundName: "Model Fund I", today: T });
  const view = M.memoView(M.memosOf(row)[0], built);
  const text = M.memoText(view);
  check(view.heading === "Preliminary Acquisition IC Memo" && text.startsWith("Preliminary Acquisition IC Memo\n"), "the memo opens with its heading");
  // Ties to the Underwriter, to the dollar.
  check(text.includes(M.usd(r.equity)) && text.includes(M.usd(r.loan)) && text.includes(M.pct(r.irr)) && text.includes(M.mult(r.equityMultiple)) && text.includes(M.usd(r.profit)), "ties out: equity, loan, IRR, multiple and profit are the Underwriter's");
  const cf = built.sections.find((s) => s.key === "cashflows").blocks.find((b) => b.kind === "table");
  const num = (t) => (t === "" ? 0 : Number(String(t).replace(/[(),]/g, "")) * (/\(/.test(t) ? -1 : 1));
  check(cf.rows.at(-1).slice(2).every((c, i) => Math.abs(num(c) - Math.round(r.years[i].netCF / 1000)) <= 0) && num(cf.rows.at(-1)[1]) === -Math.round(r.equity / 1000), "ties out: the cash to equity each year is the Underwriter's, in thousands");
  check(cf.rows.slice(0, 4).every((_, k) => true) && r.years.every((y, i) => Math.abs(num(cf.rows[0][i + 2]) + num(cf.rows[1][i + 2]) + num(cf.rows[2][i + 2]) + num(cf.rows[3][i + 2]) - num(cf.rows[4][i + 2])) <= 2), "the cash flow lines add up to the cash to equity (to rounding)");
  const cap = Q.exitCapTable(uw.quick);
  const capT = built.sections.find((s) => s.key === "returns").blocks.find((b) => b.kind === "table");
  check(capT.rows.length === cap.length && capT.base === cap.findIndex((c) => c.isBase) && cap.every((c, i) => capT.rows[i][1] === M.pct(c.irr)), "ties out: the returns by exit cap rate are the Underwriter's table, base case marked");
  const ten = built.sections.find((s) => s.key === "tenants").blocks.find((b) => b.kind === "table");
  check(ten.rows.length === 4 && ten.rows.every((x) => /^\d{4}/.test(x[1])) && Math.abs(ten.rows.reduce((s, x) => s + parseFloat(x[3]), 0) - 100) < 0.3 && built.sections.find((s) => s.key === "tenants").status === "final", "the tenant roster lists each tenant with its SIC code; the rent shares add to 100%");
  const capx = built.sections.find((s) => s.key === "capital").blocks.find((b) => b.kind === "table");
  check(capx.rows.at(-1)[2] === M.usd(uw.quick.detail.capital.projects.reduce((s, p) => s + p.budget, 0)), "ties out: the capital plan's total is the underwriting's project list");
  const rr = built.sections.find((s) => s.key === "rentroll").blocks.find((b) => b.kind === "table");
  check(rr.head[3] === "Planned" && rr.rows.length === uw.quick.detail.units.length + 1 && rr.rows.find((x) => x[1] === "Vacant")[3].startsWith("Leased in month"), "the rent roll shows each unit in place beside what the underwriting plans for it");
  check(built.sections.find((s) => s.key === "diagram").blocks[0].units.length === 5 && Math.abs(built.sections.find((s) => s.key === "diagram").blocks[0].units.reduce((s, u) => s + u.share, 0) - 1) < 1e-9, "the diagram draws every unit to its share of the building");
  check(built.sections.find((s) => s.key === "owner").blocks[0].rows[0][1] === row.seller, "the current owner is the Pipeline deal's seller");

  // Loan quotes: each run through the Underwriter; the suggestion and its rule.
  const cmp = built.quotes;
  check(cmp.rows.length === 3 && cmp.rows.every((x) => Math.abs(x.irr - Q.quickUnderwrite(M.quickWithQuote(uw.quick, x.quote).quick).irr) < 1e-9), "each quote's IRR is the Underwriter's with that quote's terms");
  const top = [...cmp.rows].sort((a, b) => b.irr - a.irr)[0];
  check(cmp.best.quote.id === top.quote.id && (top.quote.recourse === "non" ? cmp.suggested.quote.id === top.quote.id : true) && cmp.reason.includes(cmp.suggested.quote.lender), `the suggested quote is the highest IRR unless a non-recourse one is within a point (${cmp.suggested.quote.lender})`);
  const rec = (irrBoost, recourse) => M.makeQuote({ lender: recourse === "non" ? "Safe" : "Rich", ltvPct: recourse === "non" ? 60 : 75, spreadPct: recourse === "non" ? 1.9 : 1.5, recourse });
  const two = M.compareQuotes({ ...Q.QUICK_DEFAULTS, purchasePrice: 10e6, noiYear1: 700000 }, [rec(0, "full"), rec(0, "non")]);
  check(two.best.quote.recourse === "full" && (two.best.irr - two.rows.find((x) => x.quote.recourse === "non").irr <= M.NON_RECOURSE_MARGIN ? two.suggested.quote.recourse === "non" : two.suggested.quote.recourse === "full"), "the non-recourse rule is applied as stated");
  check(M.compareQuotes(uw.quick, []).suggested === null && !M.quoteReady(M.makeQuote({ lender: "X" })) && M.quoteReady(M.makeQuote({ lender: "X", ltvPct: 60, spreadPct: 2 })), "no quotes, no suggestion; a quote needs a lender, a loan and a rate");
  check(M.selectQuote(cmp.rows.map((x) => x.quote), cmp.rows[1].quote.id).filter((q) => q.selected).length === 1, "one quote at most is chosen");

  // Not finalized: called out, with the reason.
  const open = built.open.map((s) => s.key);
  check(["terms", "pictures", "market", "quotes", "debt"].every((k) => open.includes(k)) && built.open.every((s) => s.open.length > 10), `the sections that are not finalized are called out, each with why (${open.join(", ")})`);
  const signedRow = { ...row, psaDate: T, loanCommitment: T, loanQuotes: M.selectQuote(M.quotesOf(row), cmp.suggested.quote.id) };
  const fin = M.buildAcquisitionMemo({ type: "final_acq", row: signedRow, uw, fundName: "Model Fund I", photos: 3, comps: [{ name: "Comp", date: T, price: 5e6, psf: 180, capPct: 6 }], impact: [{ label: "Assets", before: "9", after: "10" }], today: T });
  check(fin.open.length === 0 && fin.heading === "Final Acquisition IC Memo" && !fin.sections.some((s) => s.key === "quotes"), "with the P&S signed, a lender chosen and committed, pictures and comps, nothing is left open");
  check(fin.sections.find((s) => s.key === "debt").blocks[0].rows.some(([k, v]) => k === "Lender" && v === cmp.suggested.quote.lender), "the Final memo's debt is the chosen lender's quote");

  // The record: wording, sections left out, issuing, the decision.
  let m = M.makeMemo("prelim_acq", { today: T, by: "a@example.com", id: "m1" });
  m = M.setMemoText(m, "recommendation", "My words.");
  m = M.toggleSection(m, "pictures");
  const v2 = M.memoView(m, built);
  check(v2.sections.find((s) => s.key === "recommendation").blocks[0].text === "My words." && !v2.sections.some((s) => s.key === "pictures") && v2.sections.find((s) => s.key === "recommendation").blocks[1].kind === "table", "the user's wording replaces the draft; the figures under it stay; a section can be left out");
  const issued = M.issueMemo(m, v2, { today: T, by: "a@example.com" });
  check(issued.status === "issued" && issued.snapshot.sections.length === v2.sections.length && M.setMemoText(issued, "recommendation", "x") === issued && M.toggleSection(issued, "map") === issued, "an issued memo is frozen: its wording and sections cannot change");
  const later = M.buildAcquisitionMemo({ type: "prelim_acq", row, uw: { ...uw, quick: { ...uw.quick, exitCapPct: 6 } }, today: "2027-01-01" });
  check(M.memoText(M.memoView(issued, later)) === M.memoText({ ...issued.snapshot }), "an issued memo reads as it was issued, whatever the underwriting says later");
  const dec = M.setDecision(issued, { result: "conditions", date: T, conditions: "Roof first", by: "a@example.com" });
  check(dec.decision.result === "conditions" && dec.decision.conditions === "Roof first" && M.setDecision(issued, { result: "nonsense" }).decision === null && M.decisionLabel("approved") === "Approved", "the committee's decision is recorded: approved, approved with conditions or declined");
  let holder = M.upsertMemo(M.upsertMemo({}, issued), M.makeMemo("prelim_acq", { id: "m2" }));
  check(M.versionOf(holder, holder.icMemos[1]) === 2 && M.removeMemo(holder, "m1").icMemos.length === 2 && M.removeMemo(holder, "m2").icMemos.length === 1, "a second memo of a kind is version 2; a draft can be deleted, an issued memo cannot");

  // An underwriting in Quick mode, and a deal with none: the memo says what is missing.
  const quickOnly = M.buildAcquisitionMemo({ type: "prelim_acq", row: { ...row, loanQuotes: [] }, uw: { quick: q0 }, today: T });
  check(quickOnly.sections.find((s) => s.key === "rentroll").status === "open" && /Quick mode/.test(quickOnly.sections.find((s) => s.key === "rentroll").open) && M.memoText(M.memoView(M.makeMemo("prelim_acq"), quickOnly)).includes(M.pct(Q.quickUnderwrite(q0).irr)), "Quick mode: returns shown, the rent roll called out as missing");
  const none = M.buildAcquisitionMemo({ type: "prelim_acq", row: { name: "New deal" }, uw: null, today: T });
  check(none.sections.length === 17 && none.sections.find((s) => s.key === "recommendation").status === "open", "no underwriting: the memo still builds and says so");

  // The Word file.
  const xml = DX.memoDocumentXml(view, M.memosOf(row)[0], { version: 1 });
  check(xml.includes("Preliminary Acquisition IC Memo") && xml.includes("Not finalized") && xml.includes("<w:tbl>") && !/&(?!amp;|lt;|gt;|quot;)/.test(xml), "the Word file carries the heading, the not-finalized list and the tables, as valid XML text");

  // ── The sale memo: ties to the Offers tab ──
  const fund = j(R + "/lib/sampleFund.js").buildSampleFund({ todayISO: T });
  const sales = D.allSales(fund.deals).filter((x) => x.sale.offers.length);
  check(sales.length > 0, `the sample fund has sales with offers (${sales.length})`);
  for (const x of sales) {
    const deal = fund.deals.find((d) => d.id === x.dealId);
    const sale = SM.withSampleSaleMemo(x.sale, T);
    const offers = D.offersCompared(deal.inputs, sale, { todayISO: T });
    const lead = offers.find((o) => o.selected) ?? offers[0];
    const bm = MS.buildDispositionMemo({ type: "prelim_disp", deal, sale, fundDeals: fund.deals, fundName: deal.inputs.fundName, today: T });
    const tx = M.memoText(M.memoView(M.makeMemo("prelim_disp"), bm));
    check(bm.heading === "Preliminary Disposition IC Memo" && bm.sections.length === M.DISP_SECTIONS.length && tx.includes(M.usd(lead.net)) && tx.includes(M.usd(lead.price)) && (lead.irr == null || tx.includes(M.pct(lead.irr))), `${x.asset}: the sale memo's price, net proceeds and return are the Offers tab's`);
    check(["offers", "contract"].includes(sale.stage) ? M.memosOf(sale).length === 1 && SM.withSampleSaleMemo(sale, T) === sale : true, `${x.asset}: sample data: a draft Preliminary Disposition memo, added once`);
    const pr = bm.sections.find((s) => s.key === "proceeds").blocks.find((b) => b.kind === "table");
    const np = D.netProceeds(deal.inputs, sale, lead.price, sale.contract?.closingDate || sale.targetClose || T);
    check(pr.rows[3][1] === M.usd(np.net) && pr.rows[1][1] === M.usd(-np.costs) && pr.rows[2][1] === M.usd(-np.payoff), `${x.asset}: price less costs less the loan payoff is the net proceeds`);
  }
  // Key terms of an offer letter (user, 11/30): read from the letter with its own words, onto the offer, into the memo.
  {
    const fs = require("fs"), DP = j(R + "/lib/dispositionApply.js"), ST = j(R + "/lib/sampleDocTerms.js"), { BLOCKS } = j(R + "/lib/dealDocTypes.js");
    check(BLOCKS.offer_letter.key === "key_terms", "an offer letter's abstract carries its key terms to call out");
    for (const [slug, id] of [["route9", "sample-deal-2"], ["harbor-light", "sample-deal-3"], ["mill-creek", "sample-deal-6"]]) {
      const abs = JSON.parse(fs.readFileSync(`${R}/docs/sample-deal-docs/dispositions/abstracts/${slug}-loi.json`, "utf8"));
      const html = fs.readFileSync(`${R}/docs/sample-deal-docs/dispositions/html/${slug}-loi.html`, "utf8");
      const kt = DP.keyTermsOf(abs);
      const offer = ST.sampleSale(id).offers[0];
      check(kt.length >= 3 && kt.every((k) => html.includes(k.quote)), `${slug}: the sample offer letter states ${kt.length} key terms, each in the letter's own words`);
      check(JSON.stringify(offer.keyTerms) === JSON.stringify(kt), `${slug}: the sample offer carries the letter's key terms (read by the app's own apply)`);
      const dep = Number(String(abs.fields.find((f) => f.key === "deposit").value).replace(/[^0-9]/g, ""));
      check(kt[0].quote.includes(`$${Math.floor(dep / 2).toLocaleString("en-US")}`) && offer.deposit === dep, `${slug}: the extension deposit in the letter is half the offer's own deposit`);
      const old = { ...ST.sampleSale(id), offers: ST.sampleSale(id).offers.map(({ keyTerms, ...o }) => o) };
      const up = SM.withSampleKeyTerms(old, id);
      check(JSON.stringify(up.offers[0].keyTerms) === JSON.stringify(kt) && SM.withSampleKeyTerms(up, id) === up && SM.withSampleKeyTerms({ ...old, startedFrom: "" }, id).offers[0].keyTerms === undefined, `${slug}: a sample sale made before 1.2.6 gets the key terms once; a sale of the firm's own never`);
      const deal = fund.deals.find((d) => d.id === id);
      const bm = MS.buildDispositionMemo({ type: "prelim_disp", deal: { ...deal, inputs: { ...deal.inputs, dispositions: [ST.sampleSale(id)] } }, sale: ST.sampleSale(id), fundDeals: fund.deals, today: T });
      const tb = bm.sections.find((s) => s.key === "offer").blocks.find((b) => b.kind === "table" && b.head[0] === "Key terms to call out");
      check(!!tb && tb.rows.length === kt.length && tb.rows.every((r, i) => r[0] === kt[i].term && r[1] === kt[i].quote), `${slug}: the sale memo lists the offer's key terms with the letter's words`);
    }
    // Reading a letter into an offer: the row is offered, and applying it stores the list.
    const abs = JSON.parse(fs.readFileSync(`${R}/docs/sample-deal-docs/dispositions/abstracts/route9-loi.json`, "utf8"));
    const inputs0 = { dispositions: [{ ...D.makeSale({}), id: "s1", offers: [] }] };
    const rows = DP.dispositionRows(inputs0, { type: "offer_letter", saleId: "s1" }, abs).rows;
    const applied = DP.applyDisposition(inputs0, { type: "offer_letter", saleId: "s1" }, abs, rows.map((r) => r.key), { todayISO: T }).inputs;
    check(rows.some((r) => r.key === "keyTerms" && r.checked) && applied.dispositions[0].offers[0].keyTerms.length === DP.keyTermsOf(abs).length && !DP.dispositionRows(applied, { type: "offer_letter", saleId: "s1" }, abs).rows.find((r) => r.key === "keyTerms").differs, "reading an offer letter offers its key terms; applied, they are on the offer and no longer differ");
    check(DP.dispositionRows(inputs0, { type: "offer_letter", saleId: "s1" }, { ...abs, key_terms: undefined }).rows.every((r) => r.key !== "keyTerms"), "a letter with no key terms adds no row");
  }
  const fd = MS.buildDispositionMemo({ type: "final_disp", deal: null, sale: null, today: T });
  check(fd.heading === "Final Disposition IC Memo" && fd.sections.length === M.DISP_SECTIONS.length, "Final Disposition IC Memo builds with nothing entered");
}

console.log(fail ? `release126: ${pass} passed, ${fail} failed` : `release126: ${pass} passed`);
process.exit(fail ? 1 : 0);
