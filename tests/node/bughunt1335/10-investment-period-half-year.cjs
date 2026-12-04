// The Fund Terms editor offers the investment period in half years (step 0.5, components/FundTermsEditor.jsx:545),
// but addYears() passes the number of years straight to Date.UTC, which drops the fraction: a 2.5-year investment
// period ends after 2 years. The management fee then leaves LP commitments six months early, the sub line's unused
// fee can stop six months early and purchases in those six months are flagged as outside the investment period.
const { lib, ok, done, fmt } = require("./_h.cjs");
const T = lib("fundTimeline"), FE = lib("fundExpenses");
const terms = { ...lib("fundTerms").DEFAULT_FUND_TERMS, finalClose: "2025-12-31", investmentPeriodYears: 2.5, targetEquity: 100_000_000, mgmtFeePct: 1.5 };
const fd = T.fundDates(terms);
console.log(`final close 2025-12-31 + 2.5 years: investment period ends ${fd.investmentPeriodEnd}; addYears("2025-12-31", 2.5) = ${T.addYears("2025-12-31", 2.5)}`);
ok(fd.investmentPeriodEnd === "2028-06-30", `a 2.5-year investment period from 2025-12-31 ends 2028-06-30 (got ${fd.investmentPeriodEnd})`);
// What it does to the fee: one $10M asset held to 2030; the quarter starting 2028-04-01 is inside the 2.5 years.
const fx = FE.applyFundExpenses([{ date: "2026-03-31", amount: -10_000_000, kind: "call", purchase: true, dealId: "a" }, { date: "2030-03-31", amount: 15_000_000, kind: "capital", dealId: "a" }], terms, { investmentPeriodEnd: fd.investmentPeriodEnd });
const q = fx.periods.find((p) => p.quarter === "2028-04-01");
ok(Math.abs(q.fee - 356_250) < 1, `the fee for the quarter starting 2028-04-01 is still on LP commitments: $356,250 (got ${fmt(q.fee)} on a basis of ${fmt(q.feeBasis)})`);
done();
