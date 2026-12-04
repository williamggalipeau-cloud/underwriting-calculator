// 1.3.3.5, the testing overhaul (the user, 12/4: "The whole point of the end-to-end test is to identify the user
// facing gaps."). Most checks before this release compared the app with itself: a figure on a screen against the
// function that made it. A figure that is wrong in the function passed. These checks use a yardstick that is NOT the
// app: the model's core figures are worked here a second time from the manual's formulas (§7.1, §7.6, §7.7) with this
// file's own arithmetic, pinned to figures worked by hand, and every input is moved to see the return move the right
// way on every sample asset.
const R = require("path").resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const C = j(R + "/lib/calculations.js");
const { TEST_INPUTS } = j(R + "/lib/testScenario.js");
const SP = j(R + "/lib/samplePortfolio.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
const money = (n) => Math.round(n).toLocaleString("en-US");

// ── This file's own arithmetic (nothing below calls the app) ──
const payment = (loan, ratePct, years) => { const r = ratePct / 100 / 12, n = years * 12; return (loan * r) / (1 - Math.pow(1 + r, -n)); };
const balanceAfter = (loan, ratePct, years, months) => { const r = ratePct / 100 / 12, pmt = payment(loan, ratePct, years); return loan * Math.pow(1 + r, months) - pmt * ((Math.pow(1 + r, months) - 1) / r); };
// IRR by Newton's method from several starts (the app uses bisection).
const irr = (flows) => {
  const f = (x) => flows.reduce((s, c, t) => s + c / Math.pow(1 + x, t), 0), d = (x) => flows.reduce((s, c, t) => s - (t * c) / Math.pow(1 + x, t + 1), 0);
  for (const start of [0.1, 0.3, -0.2, 0.01]) { let x = start; for (let k = 0; k < 200; k++) { const nx = x - f(x) / d(x); if (!Number.isFinite(nx) || nx <= -0.999) break; if (Math.abs(nx - x) < 1e-12) return nx * 100; x = nx; } }
  return NaN;
};

// ── One plain deal: 60,000 SF at $14 NNN, bought for $9.0M, a fixed 7.5% loan at 65% over 25 years, held 5 years ──
const plain = { ...TEST_INPUTS, units: [], floatingRate: false, hedgingType: "none", interestRatePct: 7.5, loanTermYears: 10, extensionCount: 0, holdPeriodYears: 5, constructionCosts: null,
  loanSizingConstraints: { minDSCREnabled: false, maxLTCEnabled: false, minDebtYieldEnabled: false } };
const m = C.underwrite(plain);
{
  // §7.1, rent-roll mode without a rent roll.
  const noi = (y) => {
    const gross = (14 * Math.pow(1.03, y - 1) + 0.25) * 60000, egr = (gross - gross * 0.10) * (1 - 0.01);
    return egr - (0.06 * egr + 0.10 * 60000 + 0.30 * 60000); // NNN: the landlord pays the management fee, leasing fees and reserves only
  };
  ok(near(noi(1), 692096.70, 0.01), `by hand: year 1 NOI is $692,096.70 (gross 855,000, vacancy 85,500, credit loss 7,695, management 45,708.30, leasing 6,000, reserves 18,000): ${noi(1).toFixed(2)}`);
  ok(m.annualCashFlows.every((cf, i) => near(cf.noi, noi(i + 1), 0.01)), `the model's NOI is the hand figure in each of the 5 years (${m.annualCashFlows.map((cf) => money(cf.noi)).join(", ")})`);
  // §7.6: the loan and its payment.
  const loan = 0.65 * 9000000, pmt = payment(loan, 7.5, 25);
  ok(near(pmt, 43230.98, 0.01), `by hand: the monthly payment on $5,850,000 at 7.5% over 25 years is $43,230.98 (${pmt.toFixed(2)})`);
  ok(m.debt.loanAmount === loan && near(m.debt.monthlyPayment, pmt, 0.01) && near(m.debt.annualDebtService, 12 * pmt, 0.1), `the model's loan ($${money(m.debt.loanAmount)}), monthly payment and yearly debt service are the hand figures`);
  ok(near(m.debt.dscr, noi(1) / (12 * pmt), 1e-6) && near(m.debt.dscr, 1.3341, 0.0001), `DSCR = NOI ÷ debt service = 1.334x (${m.debt.dscr.toFixed(4)})`);
  ok(near(m.debt.debtYield, (noi(1) / loan) * 100, 1e-6) && near(m.debt.debtYield, 11.83, 0.01), `debt yield = NOI ÷ loan = 11.83% (${m.debt.debtYield.toFixed(2)}%)`);
  ok(near(m.returns.goingInCapRate, (noi(1) / 9000000) * 100, 1e-6) && near(m.returns.goingInCapRate, 7.69, 0.01), `going-in cap rate = NOI ÷ price = 7.69% (${m.returns.goingInCapRate.toFixed(2)}%)`);
  ok(near(m.debt.loanConstant, ((12 * pmt) / loan) * 100, 1e-6), `the loan constant is the yearly payment ÷ the loan (${m.debt.loanConstant.toFixed(3)}%)`);
  ok(m.annualCashFlows.every((cf, i) => near(cf.loanBalance, balanceAfter(loan, 7.5, 25, 12 * (i + 1)), 0.5)), `the loan balance at each year end is the amortization formula's (${money(m.annualCashFlows[4].loanBalance)} after 5 years; by hand ${money(balanceAfter(loan, 7.5, 25, 60))})`);
  // §7.1 rollover, normalized: half the building rolls each year (2-year leases), 65% renews.
  const tilc = (y) => { const rent = 14 * Math.pow(1.03, y - 1), roll = 60000 / 2, nw = roll * 0.35, rn = roll * 0.65; return nw * 8 + rn * 2 + nw * rent * 2 * 0.06 + rn * rent * 2 * 0.02; };
  ok(near(tilc(1), 151560, 0.01) && m.annualCashFlows.every((cf, i) => near(cf.tiAndLeasing, tilc(i + 1), 0.01)), `tenant improvements and commissions each year are the manual's formula (year 1 by hand $151,560; the model ${money(m.annualCashFlows[0].tiAndLeasing)})`);
  // §7.6 equity, §7.7 cash flow, exit and returns.
  const closing = 27000 + 11700 + 45000 + 58500 + 90000 + 15000 + 3500 + 7500 + 5000 + 2500;
  const equity = 9000000 + closing - loan;
  ok(equity === 3415700 && near(m.debt.equityRequired, equity, 0.01), `equity = price + closing costs − the loan = $3,415,700 (${money(m.debt.equityRequired)})`);
  const cf = (y) => noi(y) - tilc(y) - 12 * pmt;
  const exit = noi(5) / 0.065, costs = exit * (0.02 + 0.005 + 0.002) + 15000 + 5000, reversion = exit - costs - balanceAfter(loan, 7.5, 25, 60);
  ok(near(m.returns.exitValue, exit, 0.01) && near(exit, 12006097.92, 0.01), `sale value = the final year's NOI ÷ the exit cap rate = $12,006,098 (${money(m.returns.exitValue)})`);
  ok(near(m.returns.sellingCosts, costs, 0.01) && near(m.returns.equityReversion, reversion, 0.5), `sale costs and net sale proceeds are the hand figures (${money(m.returns.sellingCosts)}, ${money(m.returns.equityReversion)})`);
  const flows = [-equity, cf(1), cf(2), cf(3), cf(4), cf(5) + reversion];
  ok(m.irrFlows.length === 6 && m.irrFlows.every((x, i) => near(x, flows[i], 1)), `the cash flows to equity are the hand figures (${m.irrFlows.map(money).join(", ")})`);
  const mine = irr(flows);
  ok(near(m.returns.irr, mine, 0.001) && mine > 13 && mine < 15, `the IRR found a second way (Newton's method on the hand cash flows) is the model's: ${mine.toFixed(3)}% and ${m.returns.irr.toFixed(3)}%`);
  ok(near(m.returns.equityMultiple, flows.slice(1).reduce((s, x) => s + x, 0) / equity, 1e-4), `equity multiple = total distributions ÷ equity (${m.returns.equityMultiple.toFixed(3)}x)`);
  ok(near(m.returns.yearOneCashOnCash, (cf(1) / equity) * 100, 1e-4), `year 1 cash-on-cash = year 1 cash flow ÷ equity (${m.returns.yearOneCashOnCash.toFixed(2)}%)`);
  ok(near(flows.reduce((s, c, t) => s + c / Math.pow(1 + m.returns.irr / 100, t), 0), 0, 1), "the model's IRR discounts the cash flows to zero");
}

// ── Interest only, and a floating loan under its cap ──
{
  const io = C.underwrite({ ...plain, ioPeriodYears: 5 });
  ok(near(io.debt.annualDebtService, 5850000 * 0.075, 0.01) && io.annualCashFlows.every((cf) => near(cf.loanBalance, 5850000, 0.01)), `interest only: the yearly payment is the loan × the rate ($438,750) and the balance does not fall (${money(io.debt.annualDebtService)})`);
  // SOFR 5.25% + 2.50% = 7.75%, under a cap whose all-in strike is 9.5%: the borrower pays 7.75%.
  const fl = C.underwrite({ ...plain, floatingRate: true, hedgingType: "cap", indexRatePct: 5.25, spreadPct: 2.5, capStrikeRatePct: 9.5, capTermYears: 5 });
  ok(near(fl.debt.effectiveRate, 7.75, 1e-9), `a floating loan below its cap pays SOFR + the spread (5.25% + 2.50% = 7.75%; the model ${fl.debt.effectiveRate}%)`);
  const capped = C.underwrite({ ...plain, floatingRate: true, hedgingType: "cap", indexRatePct: 8.0, spreadPct: 2.5, capStrikeRatePct: 9.5, capTermYears: 5 });
  ok(near(capped.debt.effectiveRate, 9.5, 1e-9), `a floating loan above its cap pays the strike (8.00% + 2.50% = 10.5%, capped at 9.5%; the model ${capped.debt.effectiveRate}%)`);
  const open = C.underwrite({ ...plain, floatingRate: true, hedgingType: "none", indexRatePct: 8.0, spreadPct: 2.5 });
  ok(near(open.debt.effectiveRate, 10.5, 1e-9) && open.returns.irr < capped.returns.irr, `with no cap the same loan pays 10.5% and returns less (${open.returns.irr.toFixed(2)}% against ${capped.returns.irr.toFixed(2)}%)`);
}

// ── Loan sizing: the smallest of the tests switched on ──
{
  const noi1 = m.annualCashFlows[0].noi;
  const dy = C.underwrite({ ...plain, loanSizingConstraints: { minDSCREnabled: false, maxLTCEnabled: false, minDebtYieldEnabled: true, minDebtYieldPct: 13 } });
  ok(near(dy.debt.loanAmount, noi1 / 0.13, 1) && dy.debt.loanAmount < 5850000, `a 13% debt yield test sizes the loan at NOI ÷ 13% = $${money(noi1 / 0.13)}, below the 65% loan (${money(dy.debt.loanAmount)})`);
  const ds = C.underwrite({ ...plain, loanSizingConstraints: { minDSCREnabled: true, minDSCR: 1.5, maxLTCEnabled: false, minDebtYieldEnabled: false } });
  const constant = (12 * payment(1, 7.5, 25));
  ok(near(ds.debt.loanAmount, noi1 / (constant * 1.5), 1) && near(ds.debt.dscr, 1.5, 0.0001), `a 1.50x coverage test sizes the loan at NOI ÷ (the loan constant × 1.50) = $${money(noi1 / (constant * 1.5))}, and its DSCR is then 1.50x (${money(ds.debt.loanAmount)}, ${ds.debt.dscr.toFixed(3)}x)`);
}

// ── Direction: a worse input never gives a better return. On the plain deal and on every sample asset. ──
{
  const deals = [{ name: "the plain deal", inputs: plain }, { name: "the test deal", inputs: TEST_INPUTS }, ...SP.buildSampleDeals(TEST_INPUTS).map((d) => ({ name: d.inputs.propertyName, inputs: d.inputs }))];
  ok(deals.length === 11, `the plain deal, the test deal and the nine sample assets (${deals.length})`);
  // A deal with a rent roll takes vacancy, credit loss and rent from its units, so the change is made there
  // (the property's own vacancy and credit loss fields are not used once there is a rent roll; manual §7.1).
  const units = (i, f) => (i.units?.length ? { units: i.units.map(f) } : null);
  const unhedged = (i) => ({ floatingRate: true, hedgingType: "none", capStrikeRatesByYear: undefined, capReplacementCost: 0, capReplacementCosts: [] });
  // [what is changed, the starting point (null: the deal as it is), the change, which way the IRR must move, which way the DSCR must move (0: not checked)]
  const MOVES = [
    ["a 5% higher price", null, (i) => ({ purchasePrice: i.purchasePrice * 1.05 }), -1, 0],
    ["an exit cap rate 0.5 points higher", null, (i) => ({ exitCapRatePct: i.exitCapRatePct + 0.5 }), -1, 0],
    ["vacancy 5 points higher (with a rent roll: 3 more months empty between leases)", null, (i) => units(i, (u) => ({ ...u, downtimeBetweenLeases: (u.downtimeBetweenLeases ?? 0) + 3 })) ?? { vacancyPct: (i.vacancyPct ?? 0) + 5 }, -1, 0],
    ["market rent $1 higher", null, (i) => ({ rentPerSF: i.rentPerSF + 1 }), 1, 0],
    ["in-place rents 5% lower", null, (i) => units(i, (u) => ({ ...u, currentRentPSF: (u.currentRentPSF ?? 0) * 0.95 })) ?? { rentPerSF: i.rentPerSF * 0.95 }, -1, -1],
    ["credit loss 2 points higher", null, (i) => units(i, (u) => ({ ...u, creditLossPct: (u.creditLossPct ?? i.creditLossPct ?? 0) + 2 })) ?? { creditLossPct: (i.creditLossPct ?? 0) + 2 }, -1, -1],
    ["a management fee 2 points higher", null, (i) => ({ managementFeePct: (i.managementFeePct ?? 0) + 2 }), -1, -1],
    ["sale costs 1 point higher", null, (i) => ({ sellingCosts: { ...i.sellingCosts, brokerCommissionPct: (i.sellingCosts?.brokerCommissionPct ?? 0) + 1 } }), -1, 0],
    // The loan rate, with the rate protection taken off so the rise reaches the borrower.
    ["a loan rate 1 point higher, on the loan with no cap or swap", unhedged, (i) => ({ spreadPct: (i.spreadPct ?? 0) + 1 }), -1, -1],
    ["SOFR 1 point higher in every year, on the loan with no cap or swap", unhedged, (i) => ({ indexRatePct: (i.indexRatePct ?? 0) + 1, sofrForwardCurve: Array.isArray(i.sofrForwardCurve) ? i.sofrForwardCurve.map((x) => (x == null ? x : x + 1)) : i.sofrForwardCurve }), -1, -1],
  ];
  for (const [what, start, change, irrWay, dscrWay] of MOVES) {
    const wrong = [];
    for (const d of deals) {
      const from = start ? { ...d.inputs, ...start(d.inputs) } : d.inputs;
      const a = C.underwrite(from), b = C.underwrite({ ...from, ...change(from) });
      const dIrr = b.returns.irr - a.returns.irr, dDscr = b.debt.dscr - a.debt.dscr;
      if (!(Math.sign(dIrr) === irrWay) || (dscrWay && Math.sign(dDscr) !== dscrWay)) wrong.push(`${d.name}: IRR ${a.returns.irr.toFixed(2)}% → ${b.returns.irr.toFixed(2)}%, DSCR ${a.debt.dscr.toFixed(3)} → ${b.debt.dscr.toFixed(3)}`);
    }
    ok(wrong.length === 0, `${what} ${irrWay < 0 ? "lowers" : "raises"} the IRR${dscrWay ? ` and ${dscrWay < 0 ? "lowers" : "raises"} the DSCR` : ""} on all ${deals.length} deals${wrong.length ? `: NOT on ${wrong.join("; ")}` : ""}`);
  }
  // With the rate protection left on, a rise in SOFR never helps: the return is the same or lower.
  const helped = deals.filter((d) => { const i = d.inputs, up = { ...i, indexRatePct: (i.indexRatePct ?? 0) + 2, sofrForwardCurve: Array.isArray(i.sofrForwardCurve) ? i.sofrForwardCurve.map((x) => (x == null ? x : x + 2)) : i.sofrForwardCurve }; const hi = C.underwrite(up).returns.irr, lo = C.underwrite(i).returns.irr; return !(Number.isFinite(hi) && Number.isFinite(lo)) || hi > lo + 1e-9; });
  ok(helped.length === 0, `SOFR 2 points higher never raises a return, cap or no cap (${helped.map((d) => d.name).join(", ")})`);
}

// ── Sums that must add, on every sample asset ──
{
  const wrong = [];
  for (const d of SP.buildSampleDeals(TEST_INPUTS)) {
    const r = C.underwrite(d.inputs), n = d.inputs.propertyName;
    for (const cf of r.annualCashFlows) {
      if (!near(cf.effectiveGrossRevenue - cf.operatingExpenses, cf.noi, 0.01)) wrong.push(`${n} year ${cf.year}: revenue − expenses is not the NOI`);
      if (!near(cf.noi - cf.tiAndLeasing, cf.adjustedNOI, 0.01)) wrong.push(`${n} year ${cf.year}: NOI − TI/LC is not the adjusted NOI`);
    }
    if (!near(r.irrFlows[0], -r.debt.equityRequired, 0.01)) wrong.push(`${n}: the first cash flow is not the equity`);
    if (!near(r.debt.dscr, r.debt.year1NOI / r.debt.annualDebtService, 1e-6)) wrong.push(`${n}: DSCR is not NOI ÷ debt service`);
    if (!near(r.debt.ltv, (r.debt.loanAmount / d.inputs.purchasePrice) * 100, 1e-6)) wrong.push(`${n}: LTV is not the loan ÷ the price`);
    if (!near(r.returns.equityMultiple, r.irrFlows.slice(1).reduce((s, x) => s + x, 0) / r.debt.equityRequired, 1e-6)) wrong.push(`${n}: the multiple is not distributions ÷ equity`);
    const mine = irr(r.irrFlows);
    if (!near(r.returns.irr, mine, 0.005)) wrong.push(`${n}: IRR ${r.returns.irr} is not the second method's ${mine}`);
    if (!near(r.returns.exitValue, r.annualCashFlows.at(-1).noi / (d.inputs.exitCapRatePct / 100), 1)) wrong.push(`${n}: the sale value is not the final NOI ÷ the exit cap`);
  }
  ok(wrong.length === 0, `on each of the nine sample assets the parts add up and the IRR is found a second way${wrong.length ? `: ${wrong.slice(0, 6).join("; ")}` : ""}`);
}

// 1.3.3.5.1 (test gap T8): a waterfall worked by hand. $10,000,000 in, $15,000,000 back four years later, an 8%
// compound pref, then 80 / 20.
//   Capital and pref to the investors: 10,000,000 x 1.08^4 = 13,604,889.60 (pref 3,604,889.60).
//   No catch-up: the promote is 20% of what is left: 0.2 x (15,000,000 - 13,604,889.60) = 279,022.08.
//   Full catch-up: the GP takes every dollar until it has 20% of the profit paid: x = 0.2 x (3,604,889.60 + x), so
//   x = 901,222.40; the last 493,888.00 splits 80 / 20, so 98,777.60 more. Promote 1,000,000.00, which is 20% of the
//   whole $5,000,000 profit, as a full catch-up must give.
{
  const wf = (catchUpGpPct) => C.computeWaterfall([-10_000_000, 0, 0, 0, 15_000_000], 10_000_000, { lpEquityPct: 100, preferredReturnPct: 8, catchUpGpPct, tiers: [{ irrThreshold: null, lpSplit: 80, gpSplit: 20 }] });
  const none = wf(0), full = wf(100);
  ok(near(none.gpCarry, 279_022.08, 0.5) && near(none.lpTotalDistributions, 15_000_000 - 279_022.08, 0.5), `waterfall by hand, no catch-up: promote $279,022 and the investors the rest (got ${money(none.gpCarry)} and ${money(none.lpTotalDistributions)})`);
  ok(near(full.gpCarry, 1_000_000, 0.5) && near(full.lpTotalDistributions, 14_000_000, 0.5), `waterfall by hand, full catch-up: promote $1,000,000, 20% of the profit (got ${money(full.gpCarry)} and ${money(full.lpTotalDistributions)})`);
  ok(near(full.lpIRR, (Math.pow(1.4, 0.25) - 1) * 100, 0.01), `the investors' IRR on $14,000,000 back after four years is 1.4^(1/4) - 1 = ${((Math.pow(1.4, 0.25) - 1) * 100).toFixed(2)}% (got ${full.lpIRR.toFixed(2)}%)`);
}

console.log(`${fail ? "FAILED" : "ok"}: ${fail} failed`);
process.exit(fail ? 1 : 0);
