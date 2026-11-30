// 1.2.5 (user, 11/30): loans. Recourse, the bad boy guarantee and who gives
// it, the other guarantees, the guarantor's covenants and crossed loans; read
// from the loan document or typed by hand; on the Debt tab, Portfolio Debt, a
// sale and the risk report. Every figure by hand, and the same on each screen.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const L = j(R + "/lib/loanRecourse.js");
const DA = j(R + "/lib/dealDocApply.js");
const DT = j(R + "/lib/dealDocTypes.js");
const SL = j(R + "/lib/sampleLoans.js");
const SF = j(R + "/lib/sampleFund.js");
const FD = j(R + "/lib/fundDebt.js");
const RR = j(R + "/lib/riskReport.js");
const C = j(R + "/lib/calculations.js");
const read = (f) => fs.readFileSync(R + "/" + f, "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

// ── Recourse ──
const mk = (id, name, lt, fund = "Fund A") => ({ id, inputs: { propertyName: name, fundName: fund, loanTerms: lt } });
const non = L.recourseOf(mk("a", "A", { recourse: "non" }), { loanAmount: 8_000_000 });
check(non.label === "Non-recourse" && non.exposure === 0 && /bad boy carve-outs/.test(non.detail), "non-recourse: the guarantor answers only for the carve-outs");
const p25 = L.recourseOf(mk("a", "A", { recourse: "partial", recoursePct: 25 }), { loanAmount: 8_000_000 });
check(p25.label === "Partial recourse" && p25.exposure === 2_000_000 && p25.detail === "25% of the loan", "partial recourse, 25% of an $8,000,000 loan: $2,000,000");
check(L.recourseOf(mk("a", "A", { recourse: "partial", recoursePct: 25, recourseAmount: 1_500_000 }), { loanAmount: 8_000_000 }).exposure === 1_500_000, "a dollar amount typed is used in place of the percent");
check(L.recourseOf(mk("a", "A", { recourse: "full" }), { loanAmount: 8_000_000 }).exposure === 8_000_000 && L.recourseOf(mk("a", "A", {}), { loanAmount: 8_000_000 }).exposure === null && !L.recourseOf(mk("a", "A", {})).entered, "full recourse: the whole loan; nothing entered: no figure");
// ── The bad boy guarantee: three choices, and the names ──
const g = (by) => L.recourseOf(mk("a", "A", { badBoyBy: by, guarantorEntity: "Example GP LLC", guarantorPrincipal: "Jordan Example" }));
check(g("gp").guarantors.join() === "Example GP LLC" && g("principal").guarantors.join() === "Jordan Example" && g("both").guarantors.join() === "Example GP LLC,Jordan Example" && g("both").badBoyLabel === "GP and GP Principal", "the bad boy guarantee: the GP entity, the GP Principal, or both, each by name");
// ── Other guarantees and covenants ──
const og = L.recourseOf(mk("a", "A", { completionGuarantee: true, completionBy: "Example GP LLC", paymentGuarantee: false, guarantorMinNetWorth: 15_000_000, guarantorMinLiquidity: 1_500_000 }));
check(og.guarantees.map((x) => `${x.key}:${x.given}`).join() === "completion:true,payment:false,environmental:null" && og.guarantees[0].by === "Example GP LLC" && og.minNetWorth === 15_000_000 && og.minLiquidity === 1_500_000, "completion yes (with who gives it), payment no, environmental not entered; the guarantor's covenants held");

// ── Crossed loans: two-way, same portfolio only ──
const a = mk("a", "Ridge", { crossedWith: ["b"], crossType: "both", lender: "Bank X" }), b = mk("b", "Canal", { lender: "Bank X" }), c = mk("c", "Mill", {}), d = mk("d", "Other Fund Asset", { crossedWith: ["a"] }, "Fund B");
const all = [a, b, c, d];
check(L.crossedWith(a, all).map((x) => `${x.name}/${x.typeLabel}/${x.from}`).join() === "Canal/Cross-default and cross-collateral/this loan", "typed on one loan: crossed with the other");
check(L.crossedWith(b, all).map((x) => `${x.name}/${x.typeLabel}/${x.from}`).join() === "Ridge/Cross-default and cross-collateral/the other loan" && L.crossedWith(c, all).length === 0, "and it shows on the other loan too; a third loan is not crossed");
check(L.crossedWith(a, all).every((x) => x.name !== "Other Fund Asset") && L.crossedWith(d, all).length === 0, "only assets of the same portfolio can be crossed");
const named = mk("e", "Dock", { crossedWithNames: "Canal and Mill", crossType: "default" });
check(L.crossedWith(named, [...all, named]).map((x) => x.name).join() === "Canal,Mill", "a document names the other properties; they are matched to the portfolio's assets by name");
check(L.crossedOnSale(b, all).names.join() === "Ridge" && /lender's release/.test(L.crossedOnSale(b, all).text) && L.crossedOnSale(c, all) === null, "a sale of a crossed asset is flagged; one that is not crossed is not");

// ── A portfolio ──
const pr = L.portfolioRecourse([{ deal: mk("a", "Ridge", { recourse: "non", crossedWith: ["b"], guarantorMinNetWorth: 10_000_000, guarantorMinLiquidity: 2_000_000 }), loanAmount: 5_000_000 }, { deal: mk("b", "Canal", { recourse: "partial", recoursePct: 25, guarantorMinNetWorth: 15_000_000, guarantorMinLiquidity: 1_500_000 }), loanAmount: 4_000_000 }, { deal: mk("c", "Mill", { recourse: "full" }), loanAmount: 3_000_000 }, { deal: mk("x", "Blank", {}), loanAmount: 1_000_000 }]);
check(pr.recourseExposure === 1_000_000 + 3_000_000 && pr.recourseLoans === 2 && pr.notEntered === 1, "portfolio: recourse of $4,000,000 on two loans (25% of $4.0M and all of $3.0M); one loan not entered");
check(pr.tightestNetWorth.amount === 15_000_000 && pr.tightestNetWorth.name === "Canal" && pr.tightestLiquidity.amount === 2_000_000 && pr.tightestLiquidity.name === "Ridge", "the tightest covenants: the largest minimum net worth and the largest minimum liquidity, each with its loan");
check(pr.crossedLoans === 2 && pr.crossedPairs === 1 && pr.crossedList.length === 1 && pr.crossedList[0].b === "Ridge" && pr.crossedList[0].a === "Canal", "two loans crossed, counted as one pair");

// ── From the document, or by hand ──
check(L.parseRecourse("Non-recourse") === "non" && L.parseRecourse("Partial recourse") === "partial" && L.parseRecourse("Full recourse") === "full" && L.parseRecourse("n/a") === null, "a document's recourse is read as one of the three");
check(L.parseBadBoyBy("GP entity and GP Principal") === "both" && L.parseBadBoyBy("GP Principal") === "principal" && L.parseBadBoyBy("GP entity") === "gp" && L.parseCrossType("Cross-default and cross-collateral") === "both" && L.parseCrossType("cross-collateralized") === "collateral" && L.parseYesNo("Yes") === true && L.parseYesNo("No") === false && L.parseYesNo("") === null, "and who gives the guarantee, the crossing, and yes / no");
const keys = DT.fieldsOf ? DT.fieldsOf("loan").map((f) => f[0]) : [];
const want = ["recourse", "recourse_pct", "recourse_amount", "bad_boy_by", "guarantor_entity", "guarantor_principal", "completion_guarantee", "completion_guarantor", "payment_guarantee", "payment_guarantor", "environmental_indemnity", "environmental_indemnitor", "guarantor_min_net_worth", "guarantor_min_liquidity", "crossed_with", "cross_type"];
check(want.every((k) => keys.includes(k)) && want.every((k) => read("lib/dealDocApply.js").includes(`["${k}", "loanTerms.`)) && read("lib/dealDocApply.js").includes("DEAL_TARGETS.loan_term_sheet = DEAL_TARGETS.loan"), "Claude reads sixteen recourse fields from a loan agreement or a term sheet, and each has a place on the asset");
// Apply the sample loan agreement to an asset that holds none of it.
const abstract = JSON.parse(read("public/sample-docs/deals/route9-loan.json"));
const doc = { id: "doc-1", doc_type: "loan", abstract };
const rows = DA.compareDoc(doc, { inputs: { loanTerms: {} } });
const out = DA.applyDoc(doc, rows.filter((r) => r.target.startsWith("loanTerms.")).map((r) => r.key), { inputs: { propertyName: "Route 9 Small Bay", fundName: "Model Fund I", loanTerms: {} } }).inputs;
const lt = out.loanTerms;
check(lt.recourse === "non" && lt.badBoyBy === "both" && lt.guarantorEntity === "Example Fund GP LLC" && lt.guarantorPrincipal === "Jordan Example" && lt.completionGuarantee === true && lt.completionBy === "Example Fund GP LLC" && lt.paymentGuarantee === false && lt.environmentalIndemnity === true && lt.guarantorMinNetWorth === 15_000_000 && lt.guarantorMinLiquidity === 1_500_000 && lt.docId === "doc-1", "applying the sample loan agreement: non-recourse, GP and GP Principal by name, the three guarantees, $15.0M net worth and $1.5M liquidity");
check(L.fieldSource(lt, "recourse") === "document" && L.sourceLabel("document") === "From the loan agreement" && /non-recourse to Borrower/.test(lt.recourseQuotes.recourse) && /Net Worth of not less than \$15,000,000/.test(lt.recourseQuotes.guarantorMinNetWorth), "each is marked as read from the loan agreement, with the document's own words");
const typed = L.setByHand(lt, { recourse: "full" });
check(L.fieldSource(typed, "recourse") === "hand" && typed.recourseQuotes.recourse === undefined && L.fieldSource(typed, "badBoyBy") === "document" && L.sourceLabel("hand") === "Entered by hand" && L.fieldSource({}, "recourse") === "", "a field then typed over is marked Entered by hand (its quote is dropped); the others stay as read; a blank field has no mark");
const ts = DA.applyDoc({ ...doc, id: "ts-1", doc_type: "loan_term_sheet" }, rows.filter((r) => r.target === "loanTerms.recourse").map((r) => r.key), { inputs: { loanTerms: {} } }).inputs.loanTerms;
check(L.fieldSource(ts, "recourse") === "termsheet" && L.sourceLabel("termsheet") === "From the term sheet" && L.fromDocument("termsheet") && ts.termSheetDocId === "ts-1", "read from a term sheet, it says so");
const html = read("docs/sample-deal-docs/deals/html/route9-loan.html");
check(Object.values(lt.recourseQuotes).every((q) => html.includes(q.replace(/&/g, "&amp;")) || html.includes(q)), "every quote is a sentence of the sample loan agreement");

// ── Sample data: ties to the documents and to the fund ──
const fund = SF.buildSampleFund({ todayISO: "2026-11-27" });
const byName = (n) => fund.deals.find((x) => x.inputs.propertyName === n);
check(SL.SAMPLE_GUARANTOR_ENTITY === SF.SAMPLE_GP_ENTITY && SL.SAMPLE_GP_PRINCIPAL === "Jordan Example" && read("scripts/sample-deal-docs/deal_docs.py").includes(`GP_ENTITY = "${SF.SAMPLE_GP_ENTITY}"`), "the guarantor in the sample loan agreements is the fund's own GP entity");
const docBacked = ["Airport Flex Park", "Route 9 Small Bay"];
check(fund.deals.every((x) => L.recourseOf(x).entered) && docBacked.every((n) => L.fieldSource(byName(n).inputs.loanTerms, "recourse") === "document") && fund.deals.filter((x) => !docBacked.includes(x.inputs.propertyName)).every((x) => L.fieldSource(x.inputs.loanTerms, "recourse") === "hand"), "all nine sample loans have their terms: two read from their loan agreement, seven entered by hand");
check(fund.deals.every((x) => x.inputs.loanTerms.guarantorMinNetWorth === 15_000_000 && x.inputs.loanTerms.guarantorEntity === SF.SAMPLE_GP_ENTITY), "the hand-entered ones carry the guarantor and covenants the loan agreements state, not figures of their own");
const loans = FD.fundLoans(fund.deals, {}, "2026-11-27", { fund: {} });
const spr = L.portfolioRecourse(loans.map((l) => ({ deal: fund.deals.find((x) => x.id === l.id), loanAmount: l.loanAmount })), fund.deals);
const lake = spr.rows.find((r) => r.name === "Lakeshore Service Center"), lakeLoan = C.underwrite(byName("Lakeshore Service Center").inputs).debt.loanAmount;
check(lake.type === "partial" && lake.pct === 25 && Math.abs(lake.exposure - lakeLoan * 0.25) < 0.01 && spr.recourseLoans === 1 && Math.abs(spr.recourseExposure - lake.exposure) < 0.01, `Lakeshore Service Center is partial recourse: 25% of its $${Math.round(lakeLoan).toLocaleString("en-US")} loan, the fund's only recourse`);
check(spr.crossedLoans === 2 && spr.crossedList.length === 1 && [spr.crossedList[0].a, spr.crossedList[0].b].sort().join() === "Canal Street Workshops,Ridgeway Trade Center" && byName("Ridgeway Trade Center").inputs.lenderName === byName("Canal Street Workshops").inputs.lenderName, "Ridgeway Trade Center and Canal Street Workshops are crossed (the same lender's loans)");
check(loans.every((l) => Math.abs(l.loanAmount - C.underwrite(l.inputs).debt.loanAmount) < 0.01), "Portfolio Debt works on each loan's amount, the Debt tab's figure");
// The risk report holds the same.
const rep = RR.riskReport(fund.deals, {}, { asOf: "2026-11-27", values: {} });
check(rep.recourse && Math.abs(rep.recourse.recourseExposure - spr.recourseExposure) < 0.01 && rep.recourse.crossedList.length === 1 && rep.recourse.tightestNetWorth.amount === spr.tightestNetWorth.amount, "the risk report's recourse and crossed loans are Portfolio Debt's");
// The load adds it once, and never to an asset with terms or one of the firm's own.
const bare = { propertyName: "Granite Ave Industrial", capexBudget: 100, loanTerms: { lender: "X" } };
const once = SL.withSampleRecourse(bare, "sample-deal-8");
check(once.loanTerms.recourse === "non" && once.loanTerms.lender === "X" && SL.withSampleRecourse(once, "sample-deal-8") === once && SL.withSampleRecourse(bare, "mine-1") === bare && SL.withSampleRecourse({ ...bare, loanTerms: { recourse: "full" } }, "sample-deal-8").loanTerms.recourse === "full", "the load fills a sample loan that has none, once; a loan with terms, or an asset of the firm's own, is left alone");
const page = read("app/page.jsx");
check(/applySampleDocTerms\(inp, d\.id, \{ keepExisting: true \}\)[\s\S]{0,300}withSampleRecourse\(inp, d\.id\)/.test(page) && page.includes("<LoanRecourse deal={activeDeal}"), "the automatic load adds them after the documents' terms; the Debt tab shows the section");
check(read("components/FundDebt.jsx").includes('testid="debt-recourse"') && read("components/Dispositions.jsx").includes('data-testid="sale-crossed"') && read("components/RiskReport.jsx").includes('data-testid="risk-crossed-line"'), "Portfolio Debt, a sale and the risk report each show it");

console.log(`loans125: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
