// 1.1.35: pipeline deals belong to no portfolio (user, 11/29).
//   a deal is underwritten in a portfolio chosen on the Underwriter; one saved
//   underwriting per deal and portfolio; a second one starts as a copy of the
//   most recent; on conversion the user chooses which becomes the asset.
// The six answers of 11/29 each have a check below (A1 to A6).
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const U = j(R + "/lib/pipelineUnderwritings.js");
const P = j(R + "/lib/pipeline.js");
const S = j(R + "/lib/screenerPicker.js");
const W = j(R + "/lib/workingOn.js");
const PR = j(R + "/lib/pipelineReport.js");
const AD = j(R + "/lib/acquisitionDocs.js");
const SU = j(R + "/lib/samplePipelineUw.js");
const { samplePipelineDeals } = j(R + "/lib/samplePipeline.js");
const V = j(R + "/lib/sampleVentures.js");
const SF = j(R + "/lib/sampleFund.js");
const { QUICK_DEFAULTS, toMainInputs } = j(R + "/lib/quickUnderwrite.js");
const { toQuickInputs } = P;
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const { underwrite } = j(R + "/lib/calculations.js");
const { SAMPLE_DATA_VERSION } = j(R + "/lib/samplePortfolio.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-11-29";
const deal = (id, extra = {}) => ({ id, linked: true, pipelineId: "r1", quick: { ...QUICK_DEFAULTS }, inputs: { ...DEFAULT_INPUTS, propertyName: "Deal", fundName: "" }, ...extra });

// ── The shape, and rows saved before 1.1.35 ──
{
  check(U.underwritingsOf({ id: "r" }).length === 0 && U.underwritingsOf({ id: "r", targetFund: "Fund A" }).length === 0, "A1: a row with no model has no underwriting; its old Target fund is not used");
  const old = { id: "r", dealId: "d1", targetFund: "Fund A", dateAdded: "2026-10-01" };
  const u = U.underwritingsOf(old);
  check(u.length === 1 && u[0].fund === "Fund A" && u[0].dealId === "d1" && u[0].at === "2026-10-01", "A1: a row saved before 1.1.35 with a model and a Target fund reads as one underwriting in that portfolio");
  check(U.underwritingsOf({ id: "r", dealId: "d1" })[0].fund === "", "a model with no Target fund is an underwriting in no portfolio yet");
  check(U.liveUnderwritings(old, []).length === 0 && U.liveUnderwritings(old, [deal("d1")]).length === 1, "an underwriting counts only while its deal record exists");
}

// ── Adding, opening, assigning ──
const deals = [deal("d1", { uwAt: "2026-11-20" }), deal("d2", { uwAt: "2026-11-28" }), deal("d3")];
let row = { id: "r1", name: "Glendale", stage: "psa", dateAdded: "2026-11-01" };
row = U.withUnderwriting(row, { fund: "Fund A", dealId: "d1", at: "2026-11-20" });
row = U.withUnderwriting(row, { fund: "JV B", dealId: "d2", at: "2026-11-28" });
{
  check(row.underwritings.length === 2 && row.dealId === "d2" && row.targetFund === "JV B", "two underwritings; the row points at the one last opened (and mirrors it for a release before 1.1.35)");
  const again = U.withUnderwriting(row, { fund: "Fund A", dealId: "d1", at: "2026-12-01" });
  check(again.underwritings.length === 2 && again.underwritings.find((x) => x.fund === "Fund A").at === "2026-11-20", "one underwriting per portfolio: adding the same one again changes nothing but the pointer");
  const replaced = U.withUnderwriting(row, { fund: "Fund A", dealId: "d3", at: "2026-12-01" });
  check(replaced.underwritings.filter((x) => x.fund === "Fund A").length === 1 && replaced.underwritings.find((x) => x.fund === "Fund A").dealId === "d3", "a new record for a portfolio replaces that portfolio's entry, never adds a second");
  check(U.underwritingFor(row, "Fund A", deals).dealId === "d1" && U.underwritingFor(row, "Other", deals) === null, "the underwriting for a portfolio");
  check(U.mostRecent(row, deals).dealId === "d2" && U.savedAt(row.underwritings[0], deals) === "2026-11-20", "the most recent is the one last changed (the deal's own stamp)");
  check(U.currentUnderwriting(U.openUnderwriting(row, "d1"), deals).dealId === "d1" && U.openUnderwriting(row, "zz") === row, "opening one points the row at it; an unknown record changes nothing");
  check(U.rowOfDeal([row], "d1") === row && U.fundOfDeal([row], "d1") === "Fund A" && U.fundOfDeal([row], "d2") === "JV B" && U.rowOfDeal([row], "x") === null, "the row and the portfolio of a deal record");
  const blank = U.withUnderwriting({ id: "r2" }, { fund: "", dealId: "d3", at: T });
  const named = U.assignFund(blank, "d3", "Fund A");
  check(named.underwritings[0].fund === "Fund A" && named.targetFund === "Fund A" && U.assignFund(row, "d2", "Fund A") === row && U.assignFund(blank, "d3", "") === blank, "Model in names the portfolio of an underwriting that has none; refused when the deal already has one there");
}

// ── What "Model in" does ──
{
  const act = (r, f, a) => U.modelInAction(r, f, deals, { activeDealId: a });
  check(act(row, "Fund A", "d2").kind === "open" && act(row, "Fund A", "d2").dealId === "d1", "a portfolio the deal is underwritten in: open that underwriting");
  const c = act(row, "SMA C", "d1");
  check(c.kind === "copy" && c.from.dealId === "d2", "a new portfolio: start a copy of the most recent underwriting (the one last changed), whichever is on screen");
  check(act({ id: "r3" }, "Fund A", null).kind === "new", "a deal with no underwriting: build one from the Pipeline figures");
  const blank = U.withUnderwriting({ id: "r2" }, { fund: "", dealId: "d3", at: T });
  check(act(blank, "Fund A", "d3").kind === "assign" && act(blank, "", "d3").kind === "open", "an underwriting in no portfolio yet becomes that portfolio's");
  const copy = U.copyUnderwritingDeal({ ...deals[1], inputs: { ...deals[1].inputs, purchasePrice: 18400000, units: [{ id: "u1" }] } }, { id: "new1", today: T });
  check(copy.id === "new1" && copy.uwAt === T && copy.inputs.purchasePrice === 18400000 && copy.pipelineId === "r1" && copy.inputs.fundName === "" && copy.inputs.units !== deals[1].inputs.units, "the copy carries the model and the Pipeline link, in no portfolio, and shares nothing with the original");
  copy.inputs.units.push({ id: "u2" });
  check((deals[1].inputs.units ?? []).length === 0, "changing the copy does not touch the underwriting it started from");
}

// ── Cards, comparison, conversion ──
{
  const fig = (d) => ({ equity: d.id === "d1" ? 7790000 : 6870000, irr: d.id === "d1" ? 14.2 : 15.1 });
  const cards = U.underwritingCards(row, deals, fig);
  check(cards.length === 2 && cards[0].fund === "Fund A" && cards[0].saved === "2026-11-20" && cards[1].current && !cards[0].current && cards[1].irr === 15.1, "one card per underwriting: portfolio, the day saved, its figures, which is open");
  check(U.underwrittenInText(row) === "Fund A, JV B" && U.underwrittenInText({ id: "x" }) === "" && U.underwrittenInText(U.withUnderwriting({ id: "y" }, { fund: "", dealId: "d3" })) === "No portfolio yet", "Underwritten in, as one line");
  check(U.convertOptions(row, deals, fig).length === 2 && U.convertOptions({ id: "n" }, deals).length === 0 && U.convertOptions(U.withUnderwriting({ id: "y" }, { fund: "", dealId: "d3" }), deals).length === 0, "conversion: the underwritings to choose from; none when the deal is not underwritten in a portfolio");
  // Choosing the first one: no swap.
  const p1 = U.convertPlan(row, "d1");
  check(p1.assetId === "d1" && p1.swap === null && p1.fund === "Fund A", "choosing the first underwriting: its record becomes the asset");
  // Choosing the second: the home record becomes the asset with the chosen model.
  const p2 = U.convertPlan(row, "d2");
  check(p2.assetId === "d1" && p2.fund === "JV B" && p2.swap.join() === "d1,d2" && p2.underwritings.find((x) => x.dealId === "d1").fund === "JV B" && p2.underwritings.find((x) => x.dealId === "d2").fund === "Fund A", "choosing another: the asset is still the deal's first record (where its documents are), now holding the chosen model; the portfolios trade places");
  const priced = [{ ...deals[0], inputs: { ...deals[0].inputs, purchasePrice: 1 } }, { ...deals[1], inputs: { ...deals[1].inputs, purchasePrice: 2 } }, deals[2]];
  const swapped = U.applySwap(priced, p2.swap);
  check(swapped.find((d) => d.id === "d1").inputs.purchasePrice === 2 && swapped.find((d) => d.id === "d2").inputs.purchasePrice === 1 && swapped.length === 3 && U.applySwap(priced, null) === priced, "the two records trade models and keep their ids");
  const after = U.afterConvert(row, p2, "2027-01-15");
  check(after.converted && after.convertedFund === "JV B" && after.stage === "closed" && after.stageDate === "2027-01-15" && after.dealId === "d1" && after.underwritings.length === 2, "the row after: converted in the chosen portfolio, the other underwriting kept as history");
  check(U.convertPlan(row, "nope") === null, "an unknown choice converts nothing");
}

// ── A2 / the Pipeline, the picker and the asset list: no filtering by portfolio ──
{
  const rows = [row, { id: "r9", name: "Mesa", stage: "watching" }, { id: "r8", name: "Tukwila", stage: "loi", underwritings: [{ fund: "Fund A", dealId: "d3" }], dealId: "d3" }];
  const all = S.screenerOptions(rows, deals, {}), inA = S.screenerOptions(rows, deals, { scope: "Fund A" }), inC = S.screenerOptions(rows, deals, { scope: "SMA C" });
  check(all.active.length === 3 && inA.active.length === 3 && inC.active.length === 3, "A2: every pipeline deal is an option under every portfolio, and under one it has never been underwritten in");
  check(all.other.length === 0, "no underwriting's record is listed a second time as a deal with no Pipeline row");
  check(S.selectedRow(rows, deals, { activeDealId: "d1" }) === row && S.selectedRow(rows, deals, { activeDealId: "d2" }) === row, "either underwriting on screen selects the same Pipeline row");
  check(S.screenerState(row, deals, "d1").model.id === "d1" && S.screenerState(row, deals).model.id === "d2" && S.screenerState(row, deals, "d3").model.id === "d2", "the row's model is the underwriting on screen, else the one last opened");
  const src = fs.readFileSync(R + "/app/page.jsx", "utf8");
  check(!/d\.targetFund === scope|r\.targetFund === scope/.test(src), "A2: nothing in the main screen filters pipeline deals by portfolio");
  const open = [{ id: "a", inputs: { fundName: "Fund A" } }, ...deals];
  check(W.scopeOpenDeals(open, "Fund A", (n) => n, { deals: rows }).map((d) => d.id).join() === "a,d1,d3" && W.scopeOpenDeals(open, "JV B", (n) => n, { deals: rows }).map((d) => d.id).join() === "d2", "the asset list of a portfolio: its assets and the underwritings made in it");
  check(P.filterPipeline(rows, { stage: "all", fund: "JV B" }).length === 1 && P.filterPipeline(rows, { stage: "all" }).length === 3, "the Pipeline's own filter: underwritten in a portfolio");
}

// ── A6: an import's fund column is not read ──
{
  const grid = [["Property Name", "Address", "Asking Price", "Target Fund"], ["Alpha Park", "1 A St", "5000000", "Fund A"], ["Beta Park", "2 B St", "6000000", ""]];
  const info = P.detectPipelineMapping(grid);
  const r = P.importPipeline([], grid, info, { today: T });
  check(r.added === 2 && r.ignoredFund === true && r.deals.every((d) => !d.targetFund && !d.underwritings) && info.mapping.targetFund == null, "A6: the Target fund column is ignored and the import says so");
  const r2 = P.importPipeline([], [["Property Name", "Address", "Asking Price"], ["Alpha Park", "1 A St", "5000000"]], P.detectPipelineMapping([["Property Name", "Address", "Asking Price"], ["Alpha Park", "1 A St", "5000000"]]), { today: T });
  check(r2.ignoredFund === false, "a file with no fund column says nothing about it");
  const remembered = { headerRow: 0, headers: grid[0], mapping: { name: 0, address: 1, askingPrice: 2, targetFund: 3 } };
  check(P.importPipeline([], grid, remembered, { today: T }).deals.every((d) => !d.targetFund), "a column mapping remembered from before 1.1.35 does not read it either");
  const x = P.pipelineXlsx([row]);
  check(x[0].includes("Underwritten in") && !x[0].includes("Target fund") && x[1][x[0].indexOf("Underwritten in")] === "Fund A, JV B", "the Pipeline's Excel has Underwritten in, not Target fund");
  check(!P.PIPELINE_FIELDS.some((f) => f.key === "targetFund") && P.templateRows()[1].length === P.templateRows()[0].length, "the import template has no fund column, and its sample row lines up with its headings");
}

// ── Sample data: each sample deal one underwriting, one deal two ──
const fund = SF.buildSampleFund({ todayISO: T });
const makeDeal = (pl) => { const quick = { ...QUICK_DEFAULTS, ...toQuickInputs(pl), acquisitionDate: pl.expectedClose || T }; return { id: `pl-x-${pl.id}`, linked: true, quick, inputs: toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: pl.name, fundName: "", units: [] }), pipelineId: pl.id }; };
const remodel = (d, patch) => { const quick = { ...d.quick, ...patch }; return { ...d, quick, inputs: toMainInputs(quick, d.inputs) }; };
const names = { fund: "Model Fund I", jv: V.SAMPLE_JV_NAME };
const sampleRows = [...samplePipelineDeals(T), ...V.sampleVenturePipeline(T)];
{
  check(sampleRows.length === 5 && sampleRows.every((r) => !r.targetFund && SU.SAMPLE_UW_FUND[r.id]), "the five sample pipeline deals carry no portfolio of their own");
  const plan = SU.sampleUnderwritingPlan(sampleRows, [], { names, today: T, makeDeal, remodel });
  const rows = sampleRows.map(plan.patchRow), all = plan.addDeals;
  check(plan.changed && all.length === 6 && new Set(all.map((d) => d.id)).size === 6 && all.every((d) => /^sample-uw-/.test(d.id) && !d.inputs.fundName), "six sample underwritings are added, each a pipeline deal record with a fixed id");
  check(rows.every((r) => U.liveUnderwritings(r, all).length === (r.id === SU.SAMPLE_UW_SECOND ? 2 : 1)), "every sample deal has one underwriting; the deal under contract has two");
  check(rows.filter((r) => SU.SAMPLE_UW_FUND[r.id] === "fund").every((r) => U.underwritingFor(r, "Model Fund I", all)) && rows.filter((r) => SU.SAMPLE_UW_FUND[r.id] === "jv").every((r) => U.underwritingFor(r, V.SAMPLE_JV_NAME, all)), "each in its sample portfolio");
  const two = rows.find((r) => r.id === SU.SAMPLE_UW_SECOND);
  const a = all.find((d) => d.id === U.underwritingFor(two, "Model Fund I", all).dealId), b = all.find((d) => d.id === U.underwritingFor(two, V.SAMPLE_JV_NAME, all).dealId);
  const ra = underwrite(a.inputs), rb = underwrite(b.inputs);
  check(two.dealId === a.id && b.quick.ltvPct === a.quick.ltvPct - SU.SAMPLE_UW_SECOND_LTV_CUT && a.inputs.purchasePrice === b.inputs.purchasePrice && rb.debt.loanAmount < ra.debt.loanAmount && rb.debt.equityRequired > ra.debt.equityRequired, `the second is a copy of the first at a lower loan-to-value: the same price, a smaller loan, more equity (${Math.round(ra.debt.loanAmount)} / ${Math.round(rb.debt.loanAmount)})`);
  check(a.inputs.purchasePrice === two.askingPrice && a.inputs.propertyName === two.name, "an underwriting is made from the Pipeline row as it is (the row's price and name)");
  // A second run adds nothing.
  const again = SU.sampleUnderwritingPlan(rows, all, { names, today: T, makeDeal, remodel });
  check(!again.changed && again.addDeals.length === 0 && JSON.stringify(rows.map(again.patchRow)) === JSON.stringify(rows), "a second run adds nothing and changes no row");
  // A firm as 1.1.34 left it: rows with a Target fund and a model keep them.
  const oldRows = sampleRows.map((r) => ({ ...r, targetFund: SU.SAMPLE_UW_FUND[r.id] === "jv" ? V.SAMPLE_JV_NAME : "Model Fund I", dealId: `old-${r.id}` }));
  const oldDeals = oldRows.map((r) => ({ ...makeDeal(r), id: r.dealId }));
  const up = SU.sampleUnderwritingPlan(oldRows, oldDeals, { names, today: T, makeDeal, remodel });
  const upRows = oldRows.map(up.patchRow);
  check(up.addDeals.length === 1 && up.addDeals[0].id === SU.sampleUwId(SU.SAMPLE_UW_SECOND, 2) && upRows.every((r) => U.underwritingsOf(r)[0].dealId === `old-${r.id}`) && upRows.find((r) => r.id === SU.SAMPLE_UW_SECOND).dealId === `old-${SU.SAMPLE_UW_SECOND}`, "a firm as 1.1.34 left it keeps every model it has; only the second underwriting is added, and the row still opens on its own");
  // A row the user has already underwritten elsewhere, or a missing portfolio, is left alone.
  const noJv = SU.sampleUnderwritingPlan(sampleRows, [], { names, has: (n) => n === "Model Fund I", today: T, makeDeal, remodel });
  check(noJv.addDeals.length === 3 && sampleRows.map(noJv.patchRow).filter((r) => (r.underwritings ?? []).length).length === 3, "where the sample joint venture is absent, its deals and the second underwriting are skipped");
  const conv = SU.sampleUnderwritingPlan([{ ...sampleRows[0], converted: true }], [], { names, today: T, makeDeal, remodel });
  check(!conv.changed, "a converted deal is left alone");
  // 1.3.3.5.2 (open list S1): and again in the load that adds the sample pipeline deals themselves (version 35), for the deals just added.
  check(SAMPLE_DATA_VERSION >= 18 && /fromVersion < 18 \|\| pipelineAdded35\) addSampleUnderwritings/.test(fs.readFileSync(R + "/app/page.jsx", "utf8")), "the automatic load adds them once, at sample data version 18");
}

// ── A4: the pipeline report lists every deal ──
{
  const plan = SU.sampleUnderwritingPlan(sampleRows, [], { names, today: T, makeDeal, remodel });
  const rows = sampleRows.map(plan.patchRow);
  const all = [...fund.deals, ...plan.addDeals];
  const terms = { ...DEFAULT_FUND_TERMS, ...(fund.fundTerms ?? {}), name: "Model Fund I" };
  const rep = PR.pipelineReport({ deals: rows }, all, terms, { todayISO: T });
  const listed = [...rep.top, ...rep.rest];
  check(listed.length === 5 && listed.every((r) => typeof r.underwrittenIn === "string" && r.underwrittenIn.length > 0), "A4: the report for one portfolio lists all five active deals, each with what it is underwritten in");
  const one = listed.find((r) => r.id === SU.SAMPLE_UW_SECOND), jv = listed.find((r) => r.id === "sample-pl-jv-1");
  check(one.underwrittenIn === `Model Fund I, ${V.SAMPLE_JV_NAME}` && one.here === true && jv.underwrittenIn === V.SAMPLE_JV_NAME && jv.here === false, "a deal's portfolios are named; 'here' marks the ones underwritten in this portfolio");
  const a = all.find((d) => d.id === U.underwritingFor(rows.find((r) => r.id === SU.SAMPLE_UW_SECOND), "Model Fund I", all).dealId);
  check(Math.abs(one.equity - underwrite(a.inputs).debt.equityRequired) < 1, "its figures are from its underwriting in this portfolio, not the other one");
  const x = PR.pipelineReportXlsx(rep);
  check(x.some((r) => r.includes("Underwritten in")), "the report's Excel has the Underwritten in column");
  const repJv = PR.pipelineReport({ deals: rows }, all, { ...DEFAULT_FUND_TERMS, name: V.SAMPLE_JV_NAME }, { todayISO: T });
  const oneJv = [...repJv.top, ...repJv.rest].find((r) => r.id === SU.SAMPLE_UW_SECOND);
  check(Math.abs(oneJv.equity - one.equity) > 1 && oneJv.here, "the joint venture's report shows the same deal with its joint venture underwriting");
}

// ── A3: documents belong to the deal ──
{
  const homes = U.docHomes([row]);
  check(homes.get("d1") === "d1" && homes.get("d2") === "d1" && U.docHomeId(row) === "d1", "a deal's documents are filed under its first underwriting's record");
  const docs = [{ id: "doc1", deal_id: "d1", doc_type: "loi", title: "[acq] Letter of intent: LOI.pdf", files: [{ name: "LOI.pdf" }] }, { id: "doc2", deal_id: "d2", doc_type: "psa", title: "[acq] Purchase and sale agreement: PSA.pdf", files: [{ name: "PSA.pdf" }] }];
  const rows = AD.acquisitionDocs(docs, deals, [row], T);
  check(rows.length === 2 && rows.every((r) => r.dealId === "d1" && r.fund === ""), "A3: a document filed under either underwriting shows under the one deal, with no portfolio on it");
}

console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
