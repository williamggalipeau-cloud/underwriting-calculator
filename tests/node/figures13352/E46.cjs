// E46. Debt page. (1) LTC was labelled "Loan ÷ (purchase price + closing costs)" and worked with the capital budget
// in the cost (Route 9 Small Bay: 58.0% shown, 62.5% by the label). The figure is right (it is the cost the LTC
// sizing test uses); the label was wrong. (2) "Type the terms": the effective-rate range and its year table worked
// the rates themselves with the first cap's strike only, so year 2 read 6.21% against 6.03% capped on Rate
// protection and in Cash Flow. (3) "$440,089 a year in debt service · loan constant 5.66%": two bases side by side.
// (4) "Not applied yet: the loan agreement" beside "sized by Loan agreement".
// By hand here: LTC both ways from the asset's own price, closing costs, capital budget and loan; the year-2 rate
// from the curve, the spread and that year's cap strike.
const { lib, ok, done, firm, src } = require("../figures13351/_e.cjs");
const C = lib("calculations");
const F = firm(), d = F.raw.find((x) => x.inputs.propertyName === "Route 9 Small Bay"), inp = d.inputs, r = C.underwrite(inp);
const price = inp.purchasePrice, closing = r.debt.closingCosts?.total ?? r.closingCosts?.total ?? (r.debt.totalCost - price - (inp.capexBudget ?? 0) - (r.debt.capPremium ?? 0)), capex = inp.capexBudget ?? 0, loan = r.debt.loanAmount;
const byLabel = (loan / (price + closing)) * 100, withCapex = (loan / (price + closing + capex)) * 100;
console.log(`Route 9: loan ${loan}, price ${price}, closing costs ${Math.round(closing)}, capital budget ${capex}; loan / (price + closing) = ${byLabel.toFixed(1)}%, with the capital budget = ${withCapex.toFixed(1)}%; the model's LTC ${r.debt.ltc.toFixed(1)}%`);
ok(Math.abs(r.debt.ltc - withCapex) < 0.05 && Math.abs(r.debt.ltc - byLabel) > 1, "control: the LTC figure is loan / (price + closing costs + capital budget), not what the old label said");
const page = src("components/DebtSizing.jsx");
const ltcRow = page.slice(page.indexOf('label="LTC"'), page.indexOf('label="LTC"') + 300);
ok(/capital budget/.test(ltcRow) && !/sub="Loan ÷ \(purchase price \+ closing costs\)"/.test(ltcRow), "the LTC line's wording includes the capital budget");
// Debt service and the loan constant: on a loan with a holdback they are on different amounts, and the line says so.
const ds = r.debt.annualDebtService, k = r.debt.loanConstant;
console.log(`debt service ${Math.round(ds)} = ${(ds / loan * 100).toFixed(2)}% of the loan; loan constant ${k.toFixed(2)}%; funded at closing ${r.debt.initialFunding}`);
ok(r.debt.initialFunding < loan && Math.abs(ds / loan * 100 - k) > 0.1, "control: with a holdback, year-1 debt service is not the loan constant times the loan");
const avg = ds / (k / 100);
ok(avg > r.debt.initialFunding && avg < loan, `control: debt service / the constant = ${Math.round(avg).toLocaleString()}, the average loan out in year 1: between the ${r.debt.initialFunding.toLocaleString()} funded at closing and the full ${loan.toLocaleString()}`);
ok(/on the loan as it is drawn through the year/.test(page.split("\n").find((l) => l.includes('testId="debt-fold-figures"')) ?? "") && /on the full loan/.test(page.split("\n").find((l) => l.includes('testId="debt-fold-figures"')) ?? ""), "the fold's line says debt service is on the loan as it is drawn and the constant on the full loan");
// The effective rate by year.
const y2 = C.getEffectiveRate(inp, 2) * 100;
const sofr2 = Array.isArray(inp.sofrForwardCurve) && inp.sofrForwardCurve[1] != null ? inp.sofrForwardCurve[1] : inp.indexRatePct;
const strike2 = Array.isArray(inp.capStrikeRatesByYear) && inp.capStrikeRatesByYear[1] > 0 ? inp.capStrikeRatesByYear[1] : inp.capStrikeRatePct;
const hand2 = Math.min(sofr2 + inp.spreadPct, strike2), oldPanel2 = sofr2 + inp.spreadPct > inp.capStrikeRatePct && 2 <= (inp.capTermYears ?? inp.loanTermYears ?? 999) ? inp.capStrikeRatePct : sofr2 + inp.spreadPct;
console.log(`year 2: SOFR ${sofr2} + spread ${inp.spreadPct} = ${(sofr2 + inp.spreadPct).toFixed(2)}%, that year's strike ${strike2}; by hand ${hand2.toFixed(2)}%, the model ${y2.toFixed(2)}%, the panel's old sum ${oldPanel2.toFixed(2)}%`);
ok(Math.abs(y2 - hand2) < 1e-9, "control: the model's year-2 rate is the hand figure (the lower of SOFR + spread and that year's strike)");
ok(Math.abs(oldPanel2 - hand2) > 0.01, "control: the panel's own sum gave another figure for year 2 (the finding reproduced)");
const panel = src("components/DealInputs.jsx");
ok(/const allInRates = Array\.from\(\{ length: holdYears \}, \(_, i\) => getEffectiveRate\(inputs, i \+ 1\) \* 100\)/.test(panel) && /const allin = allInRates\[i\]/.test(panel), "the panel's range and its year table print the model's rate for each year (getEffectiveRate)");
const card = src("components/LoanAgreement.jsx");
ok(!/Not applied yet: \{/.test(card) && /The terms on this page are the ones already on the asset/.test(card), "the loan agreement card says which document is waiting and that the terms shown are the ones already on the asset");
done();
