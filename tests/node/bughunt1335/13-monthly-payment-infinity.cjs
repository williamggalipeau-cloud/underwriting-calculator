// An interest-only loan entered as "no amortization" (amortization 0 or blank, supported since 1.1.12) with no IO
// period reports debt.monthlyPayment = Infinity (the amortizing payment formula divided by zero). The Debt tab shows
// this figure as "Monthly Payment". Expected: one twelfth of the year's interest.
const { lib, ok, done, fmt, sampleDeals } = require("./_h.cjs");
const C = lib("calculations");
const r = C.underwrite({ ...sampleDeals()[0].inputs, amortizationYears: 0, ioPeriodYears: 0 });
const expected = (r.debt.loanAmount * r.debt.effectiveRate) / 100 / 12;
console.log(`loan ${fmt(r.debt.loanAmount)} at ${r.debt.effectiveRate.toFixed(2)}%, year 1 debt service ${fmt(r.debt.annualDebtService)}; monthlyPayment = ${r.debt.monthlyPayment}`);
ok(Number.isFinite(r.debt.monthlyPayment) && Math.abs(r.debt.monthlyPayment - expected) < 1, `monthly payment is the interest of a month, ${fmt(expected)} (got ${r.debt.monthlyPayment})`);
done();
