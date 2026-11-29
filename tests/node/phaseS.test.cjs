// Phase S: Fund Debt (lib/fundDebt.js) on the fictional fixture.
const R = require("path").resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const D = j(R + "/lib/fundDebt.js");
const { underwrite, costAt } = j(R + "/lib/calculations.js");
const FX = require(R + "/tests/e2e/fixture.cjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const close = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const TODAY = "2026-11-23";
const data = FX.workspaceData();
const deals = data.deals.filter((d) => d.inputs.fundName === "Model Fund I");
const tweak = (id, patch) => deals.map((d) => (d.id === id ? { ...d, inputs: { ...d.inputs, ...patch } } : d));
let ds = tweak("sample-deal-2", { lenderName: "Example Bank", floatingRate: false, interestRatePct: 6.25 });
ds = ds.map((d) => (d.id === "sample-deal-3" ? { ...d, inputs: { ...d.inputs, lenderName: "Example Bank", hedgingType: "swap", swapFixedRatePct: 6.0 } } : d.id === "sample-deal-4" ? { ...d, inputs: { ...d.inputs, lenderName: "Fictional Life Co", hedgingType: "none" } } : d));
const marks = { "sample-deal-1": { "2026-09-30": { value: 9e6 } } };
const loans = D.fundLoans(ds, marks, TODAY);
const L = (id) => loans.find((l) => l.id === id);

// ── Loans ──
const a1 = L("sample-deal-1");
const r1 = underwrite({ ...ds.find((d) => d.id === "sample-deal-1").inputs, holdPeriodYears: 6 });
ok(loans.length === ds.filter((d) => d.inputs.acquisitionDate <= TODAY).length, "a loan for every owned asset with debt");
ok(close(a1.loan0, r1.debt.loanAmount) && a1.holdYear === 1 && close(a1.balance, a1.loan0) && close(a1.dscr, r1.annualCashFlows[0].noi / r1.annualCashFlows[0].debtService), "balance, NOI, DSCR from the model's current hold year");
// 1.1.33: one value for LTV, the valuation's own row (as Valuations and the reports show it).
ok(a1.value === 9e6 && a1.valueBasis === "mark 2026-09-30" && close(a1.ltvPct, a1.balance / 9e6 * 100), "LTV on the latest valuation");
const d5 = ds.find((d) => d.id === "sample-deal-5"), r5 = underwrite(d5.inputs);
ok(close(L("sample-deal-5").value, costAt(d5.inputs, r5, (Date.parse(TODAY) - Date.parse(d5.inputs.acquisitionDate)) / 86400000 / 30.4375), 1), "held at cost: price plus capex spent by the date");
const old1 = ds.find((d) => d.id === "sample-deal-1");
ok(close(D.fundLtvPct(loans), loans.reduce((s, l) => s + l.balance, 0) / loans.reduce((s, l) => s + l.value, 0) * 100), "the portfolio's LTV is total debt over total value");
ok(L("sample-deal-5").valueBasis === "cost", "no mark: cost");
ok(a1.initialMaturity === "2029-01-30" && a1.finalMaturity === "2031-01-30" && a1.extensionsLeft === 2, "maturity, fully extended date and extensions left");
ok(L("sample-deal-2").hedge === "fixed" && L("sample-deal-2").fixedRatePct === 6.25 && L("sample-deal-3").hedge === "swapped" && L("sample-deal-4").hedge === "floating" && a1.hedge === "capped", "rate type: fixed, swapped, floating, capped");
ok(a1.capEnd && a1.capEnd > TODAY, "cap expiry");
const later = D.loanAt(ds.find((d) => d.id === "sample-deal-1"), marks, "2029-06-30");
ok(later.extensionsUsed === 1 && later.currentMaturity === "2030-01-30" && later.extensionsLeft === 1, "past the initial maturity: one extension used");
ok(D.loanAt({ id: "x", inputs: { ...ds[0].inputs, acquisitionDate: "2027-06-01" } }, {}, TODAY) === null && D.loanAt({ id: "s", inputs: { ...ds[0].inputs, realizedSaleDate: "2026-10-01" } }, {}, TODAY) === null, "pipeline and sold assets have no loan here");

// ── Tests and extension tests ──
const t = D.loanTests(ds[0].inputs);
// 1.1.33: the loan document's covenants first, then the Debt tab's tests; never the sizing limits.
const noCov = D.loanTests({ ...ds[0].inputs, loanCovenants: {}, loanSizingConstraints: { minDSCR: 1.3, minDebtYieldPct: 9 }, ltvPct: 65 });
ok(noCov.minDscr === null && noCov.minDebtYieldPct === null && noCov.maxLtvPct === null, "no covenant on the loan: no test (the sizing limits are not covenants)");
const tabCov = D.loanTests({ ...ds[0].inputs, loanCovenants: { dscrEnabled: true, dscrMin: 1.3, ltvEnabled: false, ltvMax: 70 } });
ok(tabCov.minDscr === 1.3 && tabCov.maxLtvPct === null && tabCov.source.dscr === "Debt tab", "the tests switched on in the Debt tab");
const docCov = D.loanTests({ ...ds[0].inputs, loanCovenants: { dscr: 1.4, dscrEnabled: true, dscrMin: 1.3, debtYieldPct: 9, ltvPct: 70 } });
ok(docCov.minDscr === 1.4 && docCov.minDebtYieldPct === 9 && docCov.maxLtvPct === 70 && docCov.source.dscr === "loan document", "the loan document's covenants come first");
ok(t.minDscr === (ds[0].inputs.loanCovenants?.dscr ?? (ds[0].inputs.loanCovenants?.dscrEnabled ? ds[0].inputs.loanCovenants.dscrMin : null)), "the sample asset's own DSCR covenant");
const e1 = D.extensionTest(a1);
ok(e1.date === a1.currentMaturity && e1.checks.length === [a1.tests.minDscr, a1.tests.minDebtYieldPct, a1.tests.maxLtvPct].filter((x) => x != null).length && e1.status === (e1.checks.every((c) => c.pass) ? "pass" : "fail") && close(D.extensionTest({ ...a1, extensionFeePct: 0.25 }).fee, a1.balance * 0.0025, 1e4), "extension test at the next maturity: DSCR, debt yield, LTV, and the fee");
const tough = D.extensionTest({ ...a1, tests: { minDscr: 9, minDebtYieldPct: null, maxLtvPct: null } });
ok(tough.status === "fail" && tough.checks.length === 1 && !tough.checks[0].pass, "a failing test is reported");
ok(D.extensionTest({ ...a1, extensionsLeft: 0 }).status === "no extensions left", "no extensions left");

// ── Ladder, exposure, lenders ──
const lad = D.maturityLadder(loans);
const total = loans.reduce((s, l) => s + l.balance, 0);
ok(close(lad.reduce((s, y) => s + y.current, 0), total, 1) && close(lad.reduce((s, y) => s + y.extended, 0), total, 1), "ladder: all debt by current and fully extended maturity");
const ex = D.rateExposure(loans, TODAY);
ok(close(ex.rows.reduce((s, r) => s + r.pct, 0), 100) && ex.rows.find((r) => r.key === "fixed").loans === 1 && ex.rows.find((r) => r.key === "swapped").loans === 1 && ex.rows.find((r) => r.key === "floating").loans === 1, "rate exposure: floating, capped, swapped, fixed");
ok(ex.caps.length === loans.filter((l) => l.hedge === "capped").length && ex.caps.every((c, i) => i === 0 || c.expires >= ex.caps[i - 1].expires), "cap expiries, soonest first");
const lc = D.lenderConcentration(loans);
const eb = lc.rows.find((r) => r.lender === "Example Bank");
ok(eb.loans.length === 2 && close(eb.balance, L("sample-deal-2").balance + L("sample-deal-3").balance) && close(lc.rows.reduce((s, r) => s + r.pct, 0), 100) && lc.hhi > 0 && D.lenderConcentration([{ ...a1, lender: "" }]).rows[0].lender === "(no lender entered)", "lenders: balance, share, HHI");

// ── Refinance ──
const rf = D.refinance(a1, { ratePct: 6, maxLtvPct: 65, minDscr: 1.25, amortYears: 30 });
ok(close(rf.byLtv, a1.value * 0.65) && rf.proceeds === Math.min(rf.byLtv, rf.byDscr) && close(rf.net, rf.proceeds - a1.balance) && close(rf.dscr, a1.noi / rf.debtService), "refinance: proceeds the lower of LTV and DSCR sizing; cash out or pay-down");
const rf2 = D.refinance(a1, { ratePct: 6, maxLtvPct: 90, minDscr: 1.0, amortYears: 30, minDebtYieldPct: 20 });
ok(rf2.binding === "Debt yield" && close(rf2.proceeds, a1.noi / 0.2), "a debt yield test can bind");

// ── Excel ──
const xl = D.fundDebtXlsx("Model Fund I", loans, TODAY);
ok(xl.some((r) => r[0] === "Maturity ladder") && xl.some((r) => r[0] === "Fixed rate") && xl.some((r) => r[0] === "Example Bank") && xl.some((r) => r[0] === "HHI"), "Excel: loans, ladder, rates, caps, lenders");

// ── Part 2: certificates and alerts ──
ok(D.quarterEnds("2026-11-23", 4).join() === "2026-09-30,2026-06-30,2026-03-31,2025-12-31" && D.quarterEnds("2026-12-31", 1)[0] === "2026-12-31", "completed quarter ends, newest first");
const certDeal = { ...old1, inputs: { ...old1.inputs, loanCovenants: { dscr: 1.25, debtYieldPct: 8, ltvPct: 75 } } };
const cert = D.covenantCertificate(certDeal, marks, "2026-09-30");
const atQ = D.loanAt(certDeal, marks, "2026-09-30");
const oneCov = D.covenantCertificate({ ...old1, inputs: { ...old1.inputs, loanCovenants: { dscr: 1.25 } } }, marks, "2026-09-30");
ok(oneCov.rows.length === 1 && oneCov.rows[0].test.startsWith("Debt service coverage"), "a loan with one covenant has one test on its certificate");
ok(cert.quarterEnd === "2026-09-30" && cert.rows.length === 3 && close(cert.rows[0].actual, atQ.dscr) && cert.valueBasis === "mark 2026-09-30" && cert.compliant === cert.rows.every((r) => r.pass), "certificate: DSCR, debt yield, LTV at the quarter end against the covenants");
ok(/NOI [\d,]+ ÷ debt service [\d,]+/.test(cert.rows[0].calc), "with each calculation");
const bad = D.covenantCertificate({ ...ds[0], inputs: { ...ds[0].inputs, loanCovenants: { dscr: 9 } } }, {}, "2026-09-30");
ok(bad && !bad.compliant && bad.breaches[0].startsWith("Debt service coverage"), "a breach is reported");
ok(D.covenantCertificate(ds.find((d) => d.id === "sample-deal-9"), {}, "2026-03-31") === null || ds.find((d) => d.id === "sample-deal-9").inputs.acquisitionDate <= "2026-03-31", "no certificate before the loan exists");
const all = D.certificates(ds, marks, "2026-09-30");
ok(all.length === ds.filter((d) => d.inputs.acquisitionDate <= "2026-09-30").length, "one certificate per loan in place at the quarter end");
const cx = D.certificatesXlsx([cert, bad]);
ok(cx.filter((r) => String(r[0]).startsWith("Covenant compliance certificate")).length === 2 && cx.some((r) => r[0] === "Certified by") && cx.some((r) => r[4] === "NO"), "certificates Excel: one block per loan with a signature line");
const alerts = D.debtAlerts([{ ...ds[0], inputs: { ...ds[0].inputs, loanCovenants: { dscr: 9 } } }], {}, TODAY);
ok(alerts.some((a) => a.kind === "covenant" && /Covenant breach: DSCR/.test(a.text)), "alert: a covenant breach now");
const soon = D.debtAlerts([{ ...ds[0], inputs: { ...ds[0].inputs, acquisitionDate: "2024-03-01", loanCovenants: { dscr: 9 } } }], {}, TODAY);
ok(soon.some((a) => a.kind === "extension" && a.date <= "2028-05-23"), "alert: an extension test failing within 18 months");
ok(D.debtAlerts(ds.filter((d) => d.id === "sample-deal-1"), marks, TODAY).length === 0, "no alerts when the loan passes");

console.log(fail ? `${fail} FAILED` : "ALL PASS");
process.exitCode = fail ? 1 : 0;
