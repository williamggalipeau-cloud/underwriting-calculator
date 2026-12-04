// 1.1.32 (user, 11/28): the loan holdback.
// "The loan is typically made in the full amount, with TI dollars held back
// ... drawn down as needed to fund construction projects." "The capex
// doesn't add to the amount of the loan, but those dollars are held back at
// closing." The base case holds back the lender-funded capital budget and
// the TI reserve; a loan term sheet or agreement applied from Documents
// states its own.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const C = j(R + "/lib/calculations.js"), { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js"), Q = j(R + "/lib/quickUnderwrite.js");
const A = j(R + "/lib/dealDocApply.js"), T = j(R + "/lib/dealDocTypes.js"), AM = j(R + "/lib/assetMetrics.js"), UA = j(R + "/lib/uwActual.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js"), SV = j(R + "/lib/sampleVentures.js"), SP = j(R + "/lib/samplePortfolio.js"), RF = j(R + "/lib/sampleRefresh.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;
const underwrite = C.underwrite;

// A simple interest-only deal: $10,000,000 price, 65% LTV, no other sizing test, $400,000 lender-funded capex.
const base = { ...DEFAULT_INPUTS, units: [], purchasePrice: 10_000_000, ltvPct: 65, capexBudget: 400_000, capexLenderFunded: true, loanAmountActual: 0, amortizationYears: 0, ioPeriodYears: 5, holdPeriodYears: 4, loanSizingConstraints: { minDSCREnabled: false, maxLTCEnabled: false, minDebtYieldEnabled: false }, tiReserve: { enabled: false }, capitalProjects: undefined, loanTerms: undefined };
const eq = { ...base, capexLenderFunded: false };

// ── The loan is the full amount; the capex is inside it ──
{
  const r = underwrite(base), d = r.debt, e = underwrite(eq).debt;
  check(d.loanAmount === 6_500_000 && d.bindingConstraint === "LTV", `the loan is 65% of the price, with nothing added for capex: ${d.loanAmount}`);
  check(d.capexHoldback === 400_000 && d.initialFunding === 6_100_000 && d.tiHoldback === 0 && d.holdbackSource === "base case", "the lender-funded capital budget is held back at closing; the rest is funded");
  check(near(d.equityRequired, e.equityRequired) && e.loanAmount === 6_500_000 && e.capexHoldback === 0 && e.initialFunding === 6_500_000, "equity is the same whoever pays for the capex (the loan no longer grows): price, costs and capex less the loan");
  check(near(d.totalCost, 10_000_000 + (r.closingCosts?.total ?? d.totalCost - 10_400_000 - d.capPremium) + d.capPremium + 400_000, 1) && near(AM.allInBasis(base), d.totalCost - d.capPremium, 1), "total cost is price, closing costs, the cap and the capital budget; the all-in basis is that less the cap");
  check(near(d.ltv, 65) && d.totalCommitment === d.loanAmount, "LTV is the full loan over the price; there is no commitment beyond the loan");
}

// ── Draw timing ──
{
  // No project list: drawn at closing (assumption C).
  const r0 = underwrite(base);
  check(r0.debt.capexDrawByYear[0] === 400_000 && r0.annualCashFlows[0].loanBalance === 6_500_000, "with no project list the whole holdback is drawn at closing");
  check(near(r0.annualCashFlows[0].debtService, 6_500_000 * (r0.annualCashFlows[0].interestRate / 100), 1), "so year 1 interest is on the full loan");
  // A project list: each budget evenly over its months; an undated line with the last dated month.
  const list = [{ id: "a", project: "Roof", budget: 240_000, startMonth: 3, months: 4 }, { id: "b", project: "Parking", budget: 120_000, startMonth: 11, months: 4 }, { id: "c", project: "Contingency", type: "Contingency", budget: 40_000, startMonth: 1, months: 0 }];
  const s = C.capexDrawSchedule({ capitalProjects: list }, 4, 400_000);
  check(near(s.byYear[0].drawn, 240_000 + 60_000, 0.01) && near(s.byYear[1].drawn, 60_000 + 40_000, 0.01) && s.byYear[2].drawn === 0, `the roof and half the parking lot are drawn in year 1, the rest and the contingency in year 2 (${s.byYear.map((y) => Math.round(y.drawn)).join(" / ")})`);
  check(near(s.byMonth.reduce((t, x) => t + x, 0), 400_000, 0.01) && near(s.byMonth[2], 60_000, 0.01) && near(s.byMonth[13], 30_000 + 40_000, 0.01), "month by month: $60,000 a month from month 3; the contingency with the last project month");
  const r = underwrite({ ...base, capitalProjects: list }), cf = r.annualCashFlows;
  check(near(cf[0].loanBalance, 6_100_000 + 300_000) && near(cf[1].loanBalance, 6_500_000) && near(cf[0].capexDraw, 300_000) && near(cf[1].capexDraw, 100_000), "the loan balance grows as the holdback is drawn");
  const rate1 = cf[0].interestRate / 100;
  check(near(cf[0].debtService, (6_100_000 + s.byYear[0].weighted) * rate1, 1) && cf[0].debtService < r0.annualCashFlows[0].debtService, "interest runs only on what has been drawn (each month's draw from mid-month), so year 1 costs less than a loan drawn at closing");
  check(r.returns.irr > r0.returns.irr && near(r.debt.equityRequired, r0.debt.equityRequired) && r.debt.loanAmount === r0.debt.loanAmount, "a project list moves no loan and no equity; the return is a little higher for the interest saved");
  // A list whose total differs from the holdback is scaled to it.
  check(near(C.capexDrawSchedule({ capitalProjects: list }, 4, 200_000).byYear.reduce((t, y) => t + y.drawn, 0), 200_000, 0.01), "the draws always add to the holdback");
  check(near(C.loanBalanceEarly(r, 0), 6_100_000) && near(C.loanBalanceEarly(r, 6), 6_100_000 + 240_000) && near(C.loanBalanceEarly(r, 30), 6_100_000 + 300_000), "the balance during the first year is what was funded plus what has been drawn by then");
}

// ── The sizing tests are met by the full loan ──
{
  const lsc = { minDSCREnabled: false, maxLTCEnabled: false, minDebtYieldEnabled: true, minDebtYieldPct: 9 };
  const r = underwrite({ ...base, ltvPct: 80, loanSizingConstraints: lsc });
  check(r.debt.bindingConstraint === "Debt Yield" && near(r.debt.debtYield, 9, 0.01) && r.debt.capexHoldback === 400_000, `a debt yield test binds the full loan, holdback included: the loan's debt yield is ${r.debt.debtYield.toFixed(2)}% (it was below the test when capex was added on top)`);
  const ltc = underwrite({ ...base, ltvPct: 90, loanSizingConstraints: { maxLTCEnabled: true, maxLTCPct: 60 } });
  check(ltc.debt.bindingConstraint === "LTC" && near(ltc.debt.ltc, 60, 0.6), `loan-to-cost counts the capital budget in the cost: ${ltc.debt.ltc.toFixed(1)}%`);
}

// ── The TI reserve is inside the loan too (assumption A) ──
{
  const ti = { ...base, units: DEFAULT_INPUTS.units ?? [], tiReserve: { enabled: true, reservePSF: 5, minDrawDSCR: 1.1 } };
  const r = underwrite(ti), d = r.debt, sf = (ti.units.length ? ti.units.reduce((t, u) => t + u.squareFeet, 0) : ti.squareFootage);
  check(near(d.tiHoldback, 5 * sf) && near(d.initialFunding, d.loanAmount - d.capexHoldback - d.tiHoldback) && d.loanAmount === underwrite({ ...ti, tiReserve: { enabled: false } }).debt.loanAmount, "the TI reserve is held back inside the same loan (it used to be extra money on top)");
  check(near(d.equityRequired, underwrite({ ...ti, tiReserve: { enabled: false } }).debt.equityRequired + d.tiHoldback), "so equity at closing is higher by the TI held back");
  check(r.annualCashFlows.every((cf) => cf.loanBalance <= d.loanAmount + 0.5), "the balance never passes the full loan");
}

// ── A loan document states its own terms ──
{
  const doc = { loanTerms: { holdbackCapex: 250_000, interestOnUndrawn: true } };
  const r = underwrite({ ...base, ...doc, capitalProjects: [{ id: "a", project: "Roof", budget: 400_000, startMonth: 7, months: 6 }] }), d = r.debt;
  check(d.capexHoldback === 250_000 && d.initialFunding === 6_250_000 && d.capexFromLoan === 250_000 && d.capexFromEquity === 150_000 && d.holdbackSource === "loan document", "a holdback from the loan document replaces the base case; capex beyond it is paid by equity at closing");
  check(near(r.annualCashFlows[0].debtService, 6_500_000 * (r.annualCashFlows[0].interestRate / 100), 1), "with interest on undrawn dollars, year 1 interest is on the full loan");
  check(underwrite({ ...base, loanTerms: { holdbackCapex: 0 } }).debt.initialFunding === 6_500_000 && underwrite({ ...base, loanTerms: { holdbackCapex: 9e9 } }).debt.capexHoldback === 6_500_000, "a holdback of zero funds everything at closing; one larger than the loan is capped at the loan");
  // The abstract's fields and what applying them writes.
  const keys = T.fieldsOf("loan").map((f) => f[0]);
  check(["capital_holdback", "ti_holdback", "interest_on_undrawn", "holdback_release_conditions"].every((k) => keys.includes(k)) && T.fieldsOf("loan_term_sheet") === T.fieldsOf("loan") && T.TYPE.loan_term_sheet?.label === "Loan term sheet / commitment", "the loan agreement and the term sheet carry the holdback fields");
  const abs = (type) => ({ id: "d1", doc_type: type, abstract: { doc_type: type, title: "x", fields: [{ key: "loan_amount", value: "$6,400,000", status: "found" }, { key: "capital_holdback", value: "$450,000", status: "found" }, { key: "ti_holdback", value: "$250,000", status: "found" }, { key: "interest_on_undrawn", value: "No", status: "found" }, { key: "holdback_release_conditions", value: "DSCR of at least 1.20x and occupancy of at least 85%", status: "found" }] } });
  for (const type of ["loan", "loan_term_sheet"]) {
    const rows = A.compareDoc(abs(type), { inputs: base });
    const out = A.applyDoc(abs(type), rows.map((x) => x.key), { inputs: base }).inputs;
    const m = underwrite(out).debt;
    check(out.loanAmountActual === 6_400_000 && out.loanTerms.holdbackCapex === 450_000 && out.loanTerms.holdbackTI === 250_000 && out.loanTerms.interestOnUndrawn === false && /occupancy/.test(out.loanTerms.holdbackConditions) && (type === "loan" ? out.loanTerms.docId === "d1" : out.loanTerms.termSheetDocId === "d1"), `applying a ${type === "loan" ? "loan agreement" : "term sheet"} writes its loan, holdbacks and release conditions`);
    check(m.loanAmount === 6_400_000 && m.capexHoldback === 450_000 && m.tiHoldback === 250_000 && m.initialFunding === 5_700_000 && m.holdbackSource === "loan document" && m.bindingConstraint === "Loan agreement", "and the model then uses them");
  }
}

// ── The Underwriter follows the same rule (assumption B) ──
{
  const q = { ...Q.QUICK_DEFAULTS, capex: 800_000, capexLenderFunded: true };
  const a = Q.quickUnderwrite(q), b = Q.quickUnderwrite({ ...q, capexLenderFunded: false });
  check(near(a.loan, q.purchasePrice * (q.ltvPct / 100)) && a.capexHoldback === 800_000 && near(a.fundedAtClosing, a.loan - 800_000), `the Underwriter's loan is the price times the LTV, with the capex held back inside it (${Math.round(a.loan)})`);
  check(near(a.equity, b.equity) && near(a.equity, q.purchasePrice - a.loan + q.closingCosts + a.caps.initial + q.capex) && !a.warnings.some((w) => /above the .* LTV/.test(w)), "equity pays the price, costs and capex less the loan, and the old 'above the LTV' warning is gone");
  const full = underwrite(Q.toMainInputs(q, DEFAULT_INPUTS));
  check(near(full.debt.loanAmount, a.loan, 1), "the full model sizes the same loan from the same deal");
}

// ── Every sample asset, and nothing stale in what the sample data saves ──
{
  const f = buildSampleFund({ todayISO: "2026-11-27" }), v = SV.buildSampleVentures({ baseInputs: DEFAULT_INPUTS, todayISO: "2026-11-27" });
  const all = [...f.deals, ...v.deals], bad = [];
  for (const d of all) {
    const r = underwrite(d.inputs), x = r.debt, i = d.inputs;
    if (!(x.capexHoldback === i.capexBudget && near(x.initialFunding, x.loanAmount - x.capexHoldback) && near(x.equityRequired, x.totalCost - x.loanAmount, 1))) bad.push(`${i.propertyName}: holdback or equity`);
    if (!i.loanAmountActual && x.loanAmount > i.purchasePrice * (i.ltvPct / 100) + 0.5) bad.push(`${i.propertyName}: loan above its LTV`);
    if (r.annualCashFlows.some((cf) => cf.loanBalance > (x.refinance && cf.year >= x.refinance.year ? x.refinance.loanAmount : x.loanAmount) + 0.5) /* 1.2.21: from its year, the refinance is the loan */) bad.push(`${i.propertyName}: balance above the loan`);
    if (i.loanAmountActual && (i.loanTerms?.holdbackCapex !== i.capexBudget || i.executedCaps?.[0]?.notional !== i.loanAmountActual)) bad.push(`${i.propertyName}: its loan agreement's holdback or its cap's notional`);
  }
  check(all.length === 13 && bad.length === 0, `all 13 sample assets: the capital budget is held back inside a loan no larger than its tests allow, equity is cost less the loan, and the two loan agreements state the holdback (${bad.slice(0, 3).join("; ")})`);
  check(SP.SAMPLE_DATA_VERSION >= 16, "sample data version 16 or later");
  const ch = require(R + "/lib/sampleTermChanges.json")["16"], dc = require(R + "/lib/sampleDocChanges.json");
  check(ch.some((c) => c[0] === "sample-deal-1" && c[1] === "loanAmountActual" && c[2] === 4980000 && c[3] === 4680000) && ch.every((c) => typeof c[2] !== "object") && dc["16"].includes("airport-flex-loan.pdf") && dc.sales["16"].includes("example-gateway-industrial-park-closing-disp.pdf"), "version 16 lists each restated figure (old and new, one value each) and each rewritten document");
  const loan = JSON.parse(fs.readFileSync(R + "/public/sample-docs/deals/airport-flex-loan.json", "utf8")), fv = (k) => loan.fields.find((x) => x.key === k)?.value;
  check(fv("loan_amount") === "$4,680,000" && fv("capital_holdback") === "$300,000" && fv("interest_on_undrawn") === "No" && /draw request/.test(fv("holdback_release_conditions")), "the sample loan agreement states the full loan, the holdback, no interest on undrawn dollars and the release conditions");
}

// ── The refresh of saved sample records leaves a person's own alone ──
{
  const by = "Sample data (fictional)";
  const prev = { capitalActivity: [{ id: "sca-x", amount: 1, type: "draw" }, { id: "mine", amount: 5, type: "call" }], distributions: { proposals: [{ id: "dp-sample-2026-Q3", amount: 1, lp: 1, gp: 0, status: "paid", paidDate: "2026-10-15" }, { id: "dp-mine", amount: 9, lp: 8, gp: 1 }] }, fundPlan: { versions: [{ by, label: "Original plan", returns: { netLpIrr: 10, netLpTvpi: 1.5, grossIrr: 12 } }] }, fundPlanTargets: { netIrrPct: 10, netMultiple: 1.5, grossIrrPct: 12 }, reports: { issued: [{ id: "r1", by, n: 1 }, { id: "r2", by: "me", n: 1 }] } };
  const fresh = { capitalActivity: [{ id: "sca-x", amount: 2, type: "draw" }], distributions: { proposals: [{ id: "dp-sample-2026-Q3", amount: 2, lp: 2, gp: 0, distributable: 2, projectedCash: 3, choice: { mode: "pct", value: 100 } }] }, fundPlan: { versions: [{ by, label: "Original plan", returns: { netLpIrr: 11, netLpTvpi: 1.6, grossIrr: 13 } }] }, fundPlanTargets: { netIrrPct: 11, netMultiple: 1.6, grossIrrPct: 13 }, reports: { issued: [{ id: "r1", by, n: 2 }] } };
  const out = RF.refreshSampleFundRecords(prev, fresh);
  check(out.capitalActivity[0].amount === 2 && out.capitalActivity[1].amount === 5 && out.distributions.proposals[0].amount === 2 && out.distributions.proposals[0].status === "paid" && out.distributions.proposals[1].amount === 9, "the sample rows take the fresh figures (a paid date is kept); the person's rows are untouched");
  check(out.fundPlan.versions[0].returns.netLpIrr === 11 && out.fundPlanTargets.netIrrPct === 11 && out.reports.issued[0].n === 2 && out.reports.issued[1].n === 1, "the sample plan, its targets and the sample report are rebuilt; the person's report is left");
  check(RF.refreshSampleFundRecords(out, fresh) === out, "running it again changes nothing");
  const mineTargets = RF.refreshSampleFundRecords({ ...prev, fundPlanTargets: { netIrrPct: 14, netMultiple: 2, grossIrrPct: 16 } }, fresh);
  check(mineTargets.fundPlanTargets.netIrrPct === 14, "targets the person set are kept");
  const twoVersions = RF.refreshSampleFundRecords({ ...prev, fundPlan: { versions: [prev.fundPlan.versions[0], { by: "me", label: "Reforecast" }] } }, fresh);
  check(twoVersions.fundPlan.versions.length === 2 && twoVersions.fundPlan.versions[0].returns.netLpIrr === 10, "a plan the person has added a version to is left alone");
  const inp = { businessPlan: { actuals: { "2026-01": { noi: 1 } }, revisions: [{ by, n: 1, plan: { a: 1 } }] } };
  const freshPlan = { revisions: [{ by, n: 1, plan: { a: 2 } }] };
  check(RF.refreshSamplePlan(inp, freshPlan).businessPlan.revisions[0].plan.a === 2 && RF.refreshSamplePlan(inp, freshPlan).businessPlan.actuals["2026-01"].noi === 1, "an asset's one sample plan revision is rebuilt; its actuals are kept");
  check(RF.refreshSamplePlan({ businessPlan: { revisions: [inp.businessPlan.revisions[0], { by: "me", n: 2 }] } }, freshPlan).businessPlan.revisions.length === 2 && RF.refreshSamplePlan({ businessPlan: { revisions: [{ by: "me", n: 1 }] } }, freshPlan).businessPlan.revisions[0].by === "me", "a plan the person revised, or wrote, is left alone");
}

// ── What the screens say ──
{
  const src = (f) => fs.readFileSync(path.join(R, f), "utf8");
  check(/data-testid="loan-holdback"/.test(src("components/DebtSizing.jsx")) && /Funded at closing/.test(src("components/DebtSizing.jsx")) && /Held back for capital projects/.test(src("components/DebtSizing.jsx")), "the Debt tab shows the full loan, what is funded at closing and what is held back");
  check(/Lender \(held back in the loan\)/.test(src("components/DealInputs.jsx")) && !/Capex funded by/.test(src("components/QuickUnderwrite.jsx").replace(/\{\/\*[\s\S]*?\*\/\}/g, "")) && !/added to loan/.test(src("components/DealInputs.jsx")), "the capex choice reads 'Lender (held back in the loan)', no longer 'added to loan'; the Underwriter no longer asks (1.3.3.5.1: it moved no figure there)");
  check(/loan_term_sheet/.test(src("components/LoanAgreement.jsx")), "a term sheet waiting to be applied shows on the Debt tab beside the loan agreement");
  check(UA && typeof UA.fundRows === "function", "the Underwritten vs. Actual module loads");
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
