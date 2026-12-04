// 1.2.4: the detailed Underwriter, part 2: the capital plan and reserve, the
// loan's structure and sizing tests, the exit on next year's NOI, the exit cap
// table and the break-evens. Every figure is checked against arithmetic done
// here by hand, and against the asset model (lib/calculations.js).
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const U = j(R + "/lib/underwriterDetail.js");
const Q = j(R + "/lib/quickUnderwrite.js");
const C = j(R + "/lib/calculations.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, e = 0.5) => Math.abs(a - b) <= e;

// A plain deal: $10.0M, NOI $700,000 growing 3%, 5 years, flat SOFR 4% + 2% = 6%, no cap, no fees.
const BASE = { ...Q.QUICK_DEFAULTS, purchasePrice: 10_000_000, closingCosts: 200_000, noiYear1: 700_000, noiGrowthPct: 3, holdYears: 5, exitCapPct: 6, saleCostPct: 2, ltvPct: 65, capex: 0, capexLenderFunded: false,
  sofrCurveSource: "manual", sofrCurve: [], sofrPct: 4, spreadPct: 2, capStrikePct: 0, capPricing: "manual", initialCapCost: 0, replacementCapCost: 0, amortYears: 0, initialTermYears: 5, extensionCount: 0, amFeePct: 0, pmFeePct: 0, cmFeePct: 0 };
const withTerms = (patch) => { const d = U.newDetail(); d.exit.forwardNoi = false; Object.assign(d, patch(d) ?? {}); return { ...BASE, detail: d }; };
const main = (q) => C.underwrite(Q.toMainInputs(q, { ...DEFAULT_INPUTS, units: [] }));

// ── Quick is untouched ──
check(U.detailTerms(BASE) === null && U.detailTerms({ ...BASE, detail: { ...U.newDetail(), enabled: false } }) === null, "Quick mode has no detailed terms");
const r0 = Q.quickUnderwrite(BASE);
check(r0.loan === 6_500_000 && r0.sizing.binding === "ltv" && r0.equity === 10_000_000 - 6_500_000 + 200_000 && near(r0.years[0].debtService, 390_000) && r0.years.every((y) => y.reserve === 0 && y.capexDraw === 0), "Quick: the loan is the loan-to-value, interest-only at 6%");
// 1.3.3.5.1 (the user, 12/4): Quick prices the sale on the NOI of the year after the sale, as Detailed does.
check(near(r0.years[4].salePrice, (700_000 * Math.pow(1.03, 5)) / 0.06), "Quick: the sale is on the NOI of the year after the sale");
// A deal detailed in 1.2.3 (no capital, debt or exit) reads as before.
const old = { ...BASE, capex: 500_000, capexLenderFunded: true, detail: { enabled: true, units: [], expenses: [], leasing: {} } };
const rOld = Q.quickUnderwrite(old), rOldQuick = Q.quickUnderwrite({ ...BASE, capex: 500_000, capexLenderFunded: true });
check(near(rOld.years[4].salePrice, (700_000 * Math.pow(1.03, 4)) / 0.06) && rOld.irr < rOldQuick.irr && rOld.equity === rOldQuick.equity && U.detailTerms(old).forwardExit === false && !U.detailTerms(old).hasProjects, "a deal detailed before 1.2.4 gives the figures it gave");

// The two differ by one year of NOI growth in the sale price and nothing else, worked by hand: 700,000 x (1.03^5 - 1.03^4)
// = 700,000 x (1.1592740743 - 1.12550881) = 23,635.68 of NOI, at the 6% exit cap = 393,928.08.
const saleGap = rOldQuick.years[4].salePrice - rOld.years[4].salePrice;
check(near(saleGap, (700_000 * (Math.pow(1.03, 5) - Math.pow(1.03, 4))) / 0.06, 1) && near(saleGap, 393_928.08, 1), `Quick's sale price is above the pre-1.2.4 detailed deal's by one year of growth at the exit cap, $393,928 (got ${saleGap})`);
check(rOld.irr < rOldQuick.irr && near(rOldQuick.years[4].netCF - rOld.years[4].netCF, 393_928.08 * (1 - 0.02), 1), `and the last year's cash flow is higher by that less the 2% cost of sale, $386,050 (got ${rOldQuick.years[4].netCF - rOld.years[4].netCF})`);

// ── Capital: projects by year, lender-funded or equity-funded ──
const qc = withTerms((d) => { d.capital.projects = [U.makeProject({ id: "p1", project: "Roof", year: 1, budget: 300_000 }), U.makeProject({ id: "p2", project: "Lighting", year: 2, budget: 100_000 }), U.makeProject({ id: "p3", project: "Paving", year: 1, budget: 200_000, lenderFunded: false }), U.makeProject({ id: "p4", project: "", budget: null })]; });
const Xc = U.detailTerms(qc);
check(Xc.hasProjects && Xc.projects.length === 3 && Xc.capex === 600_000 && Xc.lenderCapex === 400_000, "capital: three projects, $600,000, of which the loan funds $400,000 (a line with no budget is left out)");
check(Xc.projects[0].startMonth === 1 && Xc.projects[1].startMonth === 13 && Xc.projects.every((p) => p.months === 12 && p.uw), "each project is spread over the twelve months of its year");
const rc = Q.quickUnderwrite(qc);
check(rc.loan === 6_500_000 && rc.capexHoldback === 400_000 && rc.fundedAtClosing === 6_100_000 && rc.equity === 10_000_000 + 200_000 + 600_000 - 6_500_000, "the loan holds back $400,000; equity pays the price, costs and the whole plan less the loan ($4,300,000)");
// Year 1: $300,000 drawn evenly, each month's draw from mid-month: 300,000 × the average of 11.5/12 ... 0.5/12 = half the year.
check(near(rc.years[0].capexDraw, 300_000) && near(rc.years[0].debtService, (6_100_000 + 150_000) * 0.06) && near(rc.years[0].loanBalance, 6_400_000), "year 1: interest on $6.10M plus half of the $300,000 drawn through the year");
check(near(rc.years[1].capexDraw, 100_000) && near(rc.years[1].debtService, (6_400_000 + 50_000) * 0.06) && near(rc.years[1].loanBalance, 6_500_000) && near(rc.years[2].debtService, 390_000), "year 2: the last $100,000 is drawn; from year 3 the full loan is out");
const mc = main(qc);
check(near(mc.debt.loanAmount, rc.loan) && near(mc.debt.capexHoldback, 400_000) && near(mc.debt.capexFromEquity, 200_000) && near(mc.debt.equityRequired, rc.equity), "the asset model: the same loan, holdback and equity");
check(mc.annualCashFlows.every((cf, i) => near(cf.debtService, rc.years[i].debtService, 0.01) && near(cf.loanBalance, rc.years[i].loanBalance, 0.01) && near(cf.capexDraw, rc.years[i].capexDraw, 0.01)), "and the same debt service, draws and balance in every year");
check(near(mc.returns.irr, rc.irr, 1e-6), `and the same IRR (${rc.irr.toFixed(2)}%)`);
const mi = Q.toMainInputs(qc, { ...DEFAULT_INPUTS, units: [] });
check(mi.capitalProjects.length === 3 && mi.capexBudget === 600_000 && mi.capexLenderAmount === 400_000 && mi.capitalProjects[0].project === "Roof", "the asset carries the project list (its Capex Budget is the list's total), so the Asset Business Plan has it");
// Emptying the list removes what the Underwriter wrote, and keeps a list the asset had of its own.
const again = Q.toMainInputs(withTerms(() => {}), { ...mi, capitalProjects: [...mi.capitalProjects, { id: "own", project: "Sign", budget: 5000, startMonth: 1, months: 1 }] });
check(again.capitalProjects.length === 1 && again.capitalProjects[0].id === "own" && again.capexLenderAmount === undefined, "an emptied list takes the Underwriter's projects off the asset, and no other");

// ── Capital reserve ──
const qr = withTerms((d) => { d.units = [U.makeUnit({ id: "u", name: "A", tenant: "Example Co", sf: 50_000, rentPSF: 14, expiry: "2040-12-31" })]; d.capital.reservePSF = 0.2; });
check(U.detailTerms(qr).reserveAnnual === 10_000, "capital reserve: $0.20 × 50,000 SF = $10,000 a year");
const qrN = { ...qr, detail: { ...qr.detail, units: [] } }; // no rent roll: no square feet, no reserve
check(U.detailTerms(qrN).reserveAnnual === 0, "no square feet, no reserve");
const qrF = { ...BASE, sf: 50_000, detail: { ...qr.detail, units: [] } };
const rr = Q.quickUnderwrite(qrF), mr = main(qrF);
check(rr.years.every((y) => y.reserve === 10_000) && near(rr.years[0].netCF, 700_000 - 10_000 - 390_000), "the reserve comes out of cash flow below NOI each year");
check(mr.annualCashFlows.every((cf, i) => cf.reserveBelowNOI === 10_000 && near(cf.pretaxCashFlow, rr.years[i].netCF - (i === 4 ? rr.years[4].salePrice - rr.years[4].saleCosts - rr.years[4].loanPayoff : 0), 0.01) && near(cf.noi, rr.years[i].noi, 0.01)), "the asset model takes the same reserve, and NOI is not reduced by it");

// ── Debt: fixed rate, interest-only then amortization, origination fee ──
const qf = withTerms((d) => { d.debt = { ...d.debt, rateType: "fixed", fixedRatePct: 5.5, ioYears: 2, originationFeePct: 1 }; });
qf.amortYears = 30; qf.capStrikePct = 3; qf.capPricing = "manual"; qf.initialCapCost = 90_000; qf.replacementCapCost = 50_000;
const rf = Q.quickUnderwrite(qf);
check(Q.fixedRatePct(qf) === 5.5 && rf.years.every((y) => near(y.rate, 0.055, 1e-12)) && rf.totalCapCost === 0 && rf.caps.fixed, "a fixed rate: 5.50% every year, and no rate cap is bought");
check(rf.originationFee === 65_000 && rf.equity === 3_500_000 + 200_000 + 65_000, "origination fee 1.00% of the loan ($65,000), paid at closing");
check(near(rf.years[0].debtService, 357_500) && near(rf.years[1].debtService, 357_500) && rf.years[1].loanBalance === 6_500_000, "interest-only for two years ($357,500 a year)");
const mrate = 0.055 / 12, n = 360, pmt = (6_500_000 * mrate * Math.pow(1 + mrate, n)) / (Math.pow(1 + mrate, n) - 1);
let bal = 6_500_000; for (let m = 0; m < 12; m++) bal = bal * (1 + mrate) - pmt;
check(near(rf.years[2].debtService, pmt * 12, 0.01) && near(rf.years[2].loanBalance, bal, 0.01), `then a 30-year amortization: $${Math.round(pmt * 12).toLocaleString("en-US")} a year, balance $${Math.round(bal).toLocaleString("en-US")} after year 3`);
const mf = main(qf);
check(near(mf.debt.equityRequired, rf.equity, 0.01) && mf.annualCashFlows.every((cf, i) => near(cf.debtService, rf.years[i].debtService, 0.01) && near(cf.loanBalance, rf.years[i].loanBalance, 0.01) && near(cf.interestRate, 5.5, 1e-9)) && near(mf.returns.irr, rf.irr, 1e-6), "the asset model: the same equity, rate, debt service, balance and IRR");
// Floating with an interest-only period, and with none (as Quick amortizes).
const qio = withTerms((d) => { d.debt.ioYears = 3; }); qio.amortYears = 25;
const rio = Q.quickUnderwrite(qio), mio = main(qio);
check(near(rio.years[2].debtService, 390_000) && rio.years[3].debtService > 390_000 && mio.annualCashFlows.every((cf, i) => near(cf.debtService, rio.years[i].debtService, 0.01)), "floating: three years interest-only, then amortizing; the asset model agrees");

// ── Sizing tests ──
// NOI $700,000 at 6% interest-only. A 1.25x coverage allows 700,000 / (0.06 × 1.25) = $9,333,333; a 12% debt yield allows $5,833,333; the loan-to-value $6,500,000.
const qs = withTerms((d) => { d.debt.minDscr = 1.25; d.debt.minDebtYieldPct = 12; });
const L = Q.quickLoan(qs);
check(near(L.tests.find((t) => t.key === "dscr").amount, 700_000 / 0.075) && near(L.tests.find((t) => t.key === "dy").amount, 700_000 / 0.12) && L.binding === "dy" && near(L.loan, 5_833_333.33, 0.01), "sizing: the smallest of the three tests is the loan (here the 12% debt yield, $5,833,333)");
const rs = Q.quickUnderwrite(qs), ms = main(qs);
check(near(rs.loan, L.loan) && near(rs.equity, 10_200_000 - L.loan) && near(ms.debt.loanAmount, L.loan, 0.01) && ms.debt.bindingConstraint === "Debt Yield" && near(ms.returns.irr, rs.irr, 1e-6), "the model borrows that amount, and the asset model sizes the same loan by the same test");
const qs2 = withTerms((d) => { d.debt.minDscr = 2; });
check(Q.quickLoan(qs2).binding === "dscr" && near(Q.quickLoan(qs2).loan, 700_000 / 0.12) && near(main(qs2).debt.loanAmount, 700_000 / 0.12, 0.01), "a 2.00x coverage binds instead ($5,833,333)");
// The test is on NOI after the property management fee, and on the amortizing payment when the loan amortizes from day one.
const qs3 = { ...qs2, pmFeePct: 4, amortYears: 30 };
const k30 = (() => { const r = 0.06 / 12; return ((r * Math.pow(1 + r, 360)) / (Math.pow(1 + r, 360) - 1)) * 12; })();
check(near(Q.quickLoan(qs3).loan, (700_000 * 0.96) / (k30 * 2), 0.01) && near(main(qs3).debt.loanAmount, Q.quickLoan(qs3).loan, 0.5), "coverage is tested on NOI after the management fee, against the amortizing payment");
check(Q.quickLoan(withTerms(() => {})).loan === 6_500_000 && Q.quickLoan(withTerms(() => {})).tests.length === 1, "with no test typed the loan is the loan-to-value");

// ── Exit on next year's NOI ──
const qe = withTerms((d) => { d.exit.forwardNoi = true; });
const re = Q.quickUnderwrite(qe), me = main(qe);
check(near(re.years[4].exitNoi, 700_000 * Math.pow(1.03, 5)) && near(re.years[4].salePrice, (700_000 * Math.pow(1.03, 5)) / 0.06), "exit: the cap rate is put on year 6's NOI (the buyer's first year)");
check(near(me.returns.exitValue, re.years[4].salePrice, 0.01) && near(me.returns.irr, re.irr, 1e-6), "the asset model sells at the same price");
// With a rent roll the build-up runs the extra year.
const qd = (() => { const d = U.newDetail(); d.units = [U.makeUnit({ id: "u", name: "A", tenant: "Example Co", sf: 50_000, rentPSF: 14, bumpPct: 2, start: "2026-12-01", expiry: "2040-12-31", type: "gross" })]; d.expenses = []; d.leasing.generalVacancyPct = 0; return U.withDetail({ ...BASE, acquisitionDate: "2026-12-01", detail: d }); })();
check(qd.noiByYear.length === 6 && qd.leasingCostsByYear.length === 5 && qd.noiByYear[5] === Math.round(700_000 * Math.pow(1.02, 5)), "Detailed builds six years for a five-year hold: the sixth is the NOI the sale is priced on");
check(near(Q.quickUnderwrite(qd).years[4].salePrice, qd.noiByYear[5] / 0.06) && near(main(qd).returns.exitValue, qd.noiByYear[5] / 0.06, 0.01), "and both models price the sale on it");
const qd0 = U.withDetail({ ...qd, detail: { ...qd.detail, exit: { forwardNoi: false } } });
check(qd0.noiByYear.length === 5 && near(Q.quickUnderwrite(qd0).years[4].salePrice, qd0.noiByYear[4] / 0.06), "switched to the final year's NOI, five years are built and the sale is on the fifth");
check(near(qd.noiGrowthPct, 2, 1e-4) && near(qd0.noiGrowthPct, 2, 1e-4), "the growth shown is over the hold either way");

// ── The exit cap table (user, 11/30) ──
const t = Q.exitCapTable(BASE);
check(t.map((x) => x.cap).join() === "4,4.5,5,5.5,6,6.5,7" && t.filter((x) => x.isBase).length === 1 && t.find((x) => x.isBase).cap === 6, "the table: 4.0% to 7.0% in steps of 0.5, the deal's own exit cap marked");
check(t.every((x) => near(x.irr, Q.quickUnderwrite({ ...BASE, exitCapPct: x.cap }).irr, 1e-12) && near(x.salePrice, (700_000 * Math.pow(1.03, 5)) / (x.cap / 100), 0.01)) && t.every((x, i) => i === 0 || x.irr < t[i - 1].irr), "each row is the model run at that cap: the sale price, IRR, multiple and profit; a higher cap, a lower return");
const t2 = Q.exitCapTable({ ...BASE, exitCapPct: 6.75 });
check(t2.length === 8 && t2[6].cap === 6.75 && t2[6].isBase && t2.filter((x) => x.isBase).length === 1, "a deal at 6.75% gets its own row, in order, marked as the base case");
check(Q.exitCapTable({ ...BASE, exitCapPct: 8 }).at(-1).cap === 8 && Q.exitCapTable({ ...BASE, exitCapPct: 8 }).at(-1).isBase, "and so does one outside the range");

// ── Break-evens ──
const cap10 = Q.exitCapForIrr(BASE, 10);
check(cap10 > 0 && near(Q.quickUnderwrite({ ...BASE, exitCapPct: cap10 }).irr, 10, 1e-6), `the exit cap at which the IRR is 10% (${cap10.toFixed(2)}%)`);
check(Q.exitCapForIrr(BASE, 500) === null, "no answer when no cap rate gives the target");
check(near(U.breakEvenOccupancy({ baseRent: 600_000, recoveries: 150_000, vacancyAtMarket: 50_000, opex: 200_000 }, { pmFee: 20_000, debtService: 380_000 }), 75, 1e-9) && U.breakEvenOccupancy({}, {}) === null, "break-even occupancy: (expenses + management fee + debt service) ÷ potential income = 75%");

// ── At closing: the rent roll becomes the asset's ──
{
  const H = j(R + "/lib/underwriterHandover.js");
  const d = U.newDetail();
  d.units = [U.makeUnit({ id: "a", name: "Bay 1", tenant: "Example Freight Co", sf: 30_000, rentPSF: 13.5, bumpPct: 2.5, start: "2025-01-01", expiry: "2028-03-31", type: "mg" }), U.makeUnit({ id: "b", name: "Bay 2", tenant: "", sf: 20_000 })];
  d.leasing.marketRentPSF = 15; d.leasing.renewalProbPct = 70; d.expenses = [];
  const q = U.withDetail({ ...BASE, acquisitionDate: "2026-12-01", detail: d });
  const inputs = Q.toMainInputs(q, { ...DEFAULT_INPUTS, units: [] });
  const blank = (name, squareFeet, inp, occupied, monthsRemaining) => ({ id: "x", name, squareFeet, leaseStatus: occupied ? "occupied" : "vacant", monthsRemaining: occupied ? monthsRemaining : 0, currentRentPSF: inp.rentPerSF, insurancePSF: inp.insurancePSF });
  const deal = H.withUnderwrittenRentRoll({ id: "d1", quick: q, inputs }, "2026-12-15", blank);
  const [u1, u2] = deal.inputs.units;
  check(deal.inputs.units.length === 2 && deal.inputs.squareFootage === 50_000 && deal.inputs.unitCount === 2, "closing: the asset gets the two units, 50,000 SF");
  check(u1.tenantName === "Example Freight Co" && u1.currentRentPSF === 13.5 && u1.leaseEnd === "2028-03-31" && u1.leaseStart === "2025-01-01" && u1.monthsRemaining === 16 && u1.annualEscalationPct === 2.5 && u1.leaseType === "MG" && u1.leaseStatus === "occupied" && u1.id === "uw-a", "the lease in place: tenant, rent, dates, 16 months left from closing, bumps and lease type");
  check(u2.leaseStatus === "vacant" && u2.tenantName === "" && u2.currentRentPSF === 15 && u2.monthsRemaining === 0, "the empty bay is vacant at the market rent");
  check(u1.renewalProbabilityPct === 70 && u1.newLeaseTerm === 60 && u1.downtimeBetweenLeases === 6 && u1.tiNewPSF === 8 && u1.tiRenewalPSF === 2 && u1.leasingCommissionNewPct === 6 && u1.insurancePSF === inputs.insurancePSF, "each unit carries the Leasing sub-tab's rollover assumptions, and every other field of an asset's unit");
  const before = C.underwrite(inputs), after = C.underwrite(deal.inputs);
  check(near(before.returns.irr, after.returns.irr, 1e-9) && before.annualCashFlows.every((cf, i) => near(cf.noi, after.annualCashFlows[i].noi, 1e-6) && near(cf.pretaxCashFlow, after.annualCashFlows[i].pretaxCashFlow, 1e-6)), "the asset's NOI, cash flow and IRR are the underwriting's, unchanged by the hand-over");
  check(H.withUnderwrittenRentRoll(deal, "2026-12-15", blank) === deal && H.withUnderwrittenRentRoll({ id: "q", quick: BASE, inputs }, "2026-12-15", blank).inputs === inputs, "done once; a Quick underwriting has no rent roll to hand over");
}

console.log(`underwriter124: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
