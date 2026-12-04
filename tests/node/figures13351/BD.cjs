// The B and D faults fixed in 1.3.3.5.1 (deal screens and sales), each on the app's own sample assets with the
// expected figure worked here, not by the function under test.
const { lib, ok, done, fmt, sampleDeals } = require("../bughunt1335/_h.cjs");
const Q = lib("quickUnderwrite"), C = lib("calculations"), AM = lib("assetMetrics"), D = lib("dispositions"), SH = lib("sellHold"), FT = lib("fundTerms");
const T = "2026-11-27";
const a = sampleDeals()[0], inp = a.inputs;

// B13: a deal with no price has no cap rate, and nothing prints "Infinity"; a negative price borrows nothing.
const r0 = Q.quickUnderwrite({ ...Q.QUICK_DEFAULTS, purchasePrice: 0 });
ok(r0.goingInCap == null, `B13 price 0: no going-in cap is given (got ${r0.goingInCap})`);
ok(!(r0.warnings ?? []).join(" ").includes("Infinity"), "B13 price 0: no warning prints Infinity");
const rn = Q.quickUnderwrite({ ...Q.QUICK_DEFAULTS, purchasePrice: -5 });
ok(rn.loan === 0, `B13 price -5: the loan is 0 (got ${rn.loan})`);
// B13: a loan-to-value over 100% is held to the price, and the page is told. By hand: $10,000,000 x 100% = $10,000,000.
const PLAIN = { ...Q.QUICK_DEFAULTS, purchasePrice: 10_000_000, noiYear1: 700_000 };
const r65 = Q.quickUnderwrite({ ...PLAIN, ltvPct: 65 }), r100 = Q.quickUnderwrite({ ...PLAIN, ltvPct: 100 }), r120 = Q.quickUnderwrite({ ...PLAIN, ltvPct: 120 }), rNeg = Q.quickUnderwrite({ ...PLAIN, ltvPct: -10 });
const ltvWarn = (r) => (r.warnings ?? []).filter((w) => /not possible/.test(w));
ok(r65.loan === 6_500_000 && r65.sizing.binding === "ltv", `control: at 65% the loan is the loan-to-value, $6,500,000 (got ${fmt(r65.loan)})`);
ok(r120.loan === 10_000_000, `B13 loan-to-value 120%: the loan is held to the price, $10,000,000 (got ${fmt(r120.loan)})`);
ok(ltvWarn(r120).length === 1 && ltvWarn(r120)[0] === "A loan of 120% of the price is not possible: the loan is held to 100% of the price.", `B13 loan-to-value 120%: the warning says so ("${ltvWarn(r120)[0]}")`);
ok(r100.loan === 10_000_000 && ltvWarn(r100).length === 0 && ltvWarn(r65).length === 0, `B13 loan-to-value 100% is allowed with no warning: $10,000,000 (got ${fmt(r100.loan)}, ${ltvWarn(r100).length} warning)`);
ok(rNeg.loan === 0, `B13 loan-to-value -10%: the loan is 0 (got ${rNeg.loan})`);

// B4: on a typed NOI there is no rent roll, so there is no break-even occupancy to quote.
ok(AM.breakEvenOccupancy({ ...inp, noiOverrideEnabled: true, noiOverrideYear1: 500000 }, { todayISO: T }) === null, "B4: an asset on a typed NOI gives no break-even occupancy");
ok(AM.breakEvenOccupancy(inp, { todayISO: T }) != null, "B4: an asset with a rent roll still gives one");

// B5: the NOI the sale is priced on is handed out with its year; exit value = that NOI / exit cap.
const u = C.underwrite({ ...inp, realizedSalePrice: 0, realizedSaleDate: "" }), hold = inp.holdPeriodYears;
ok(u.returns.exitNoiYear === hold && Math.abs(u.returns.exitNOI - u.annualCashFlows[hold - 1].noi) < 1, `B5: the sale is priced on year ${hold}'s NOI and says so (year ${u.returns.exitNoiYear})`);
ok(Math.abs(u.returns.exitValue - u.returns.exitNOI / (inp.exitCapRatePct / 100)) < 1, `B5: exit value ${fmt(u.returns.exitValue)} = that NOI / the exit cap`);

// D12: an offer with no price is not the best offer, and has no net proceeds.
const sale = { id: "s1", scope: "whole", offers: [{ id: "o1", buyer: "No Price LLC", price: 0 }, { id: "o2", buyer: "Priced LLC", price: 9_000_000 }] };
const oc = D.offersCompared({ ...inp, dispositions: [sale] }, sale, { todayISO: T });
ok(oc[0].buyer === "Priced LLC", `D12: the priced offer ranks first (got ${oc[0].buyer})`);
ok(oc.find((o) => o.buyer === "No Price LLC").net == null, "D12: the offer with no price has no net proceeds");

// D3: the closing form's net and the saved closing are one sum: price - typed costs - typed payoff.
const typed = { date: T, price: 9_000_000, costs: 200_000, loanPayoff: 4_500_000 };
const cf = D.closingFigures({ ...inp, dispositions: [sale] }, sale, typed);
const closed = D.closeSale({ ...inp, dispositions: [sale] }, "s1", typed);
ok(cf.net === 9_000_000 - 200_000 - 4_500_000 && closed.dispositions[0].closing.net === cf.net, `D3: net ${fmt(cf.net)} = 9,000,000 - 200,000 - 4,500,000, on the form and saved`);

// D5: an asset already sold has no sell / hold analysis.
const fund = { ...FT.DEFAULT_FUND_TERMS };
const sh = SH.assetSellHold({ ...a, inputs: closed }, { decisionDate: "2026-12-04", hurdlePct: 8, fund });
ok(sh.status === "sold" && sh.soldOn === T, `D5: sold on ${T}, so the status is "sold" (got ${sh.status})`);
done();
