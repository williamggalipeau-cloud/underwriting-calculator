// Distribution Analysis, basis "amount": an emptied amount box is read as 100, so the proposed distribution becomes
// $100 (the default of 100 is meant for the % basis). Expected: nothing to distribute until an amount is typed.
const { lib, ok, done, fmt } = require("./_h.cjs");
const D = lib("distributions");
const calc = { total: 2_500_000, events: [], qEnd: "2026-09-30" };
const pick = D.chooseDistribution(calc, lib("fundTerms").DEFAULT_FUND_TERMS, { mode: "amount", value: "" });
console.log(`distributable ${fmt(calc.total)}; basis "amount" with the box empty -> distribution ${fmt(pick.amount)}`);
ok(pick.amount === 0, `an empty amount is a distribution of $0 (got $${pick.amount})`);
done();
