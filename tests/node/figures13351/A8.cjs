// A8. "60+ days late" for Model Fund I, 2026 Q3, on two reports of the same quarter (Library -> Reports):
//   Performance Report: "From the aged receivables report of 09/30/2026: 2 tenants past due, 1 tenant over 60 days",
//   total past due $14,987 (lib/reportParts.js:64 delinquencyAt: the latest upload on or before the quarter end);
//   Risk Report "as of 9/30/2026": "Rent 60+ days past due $8,395 (2 tenants) · As of 10/31/2026 · all past due
//   $24,381" (lib/riskReport.js:444 -> lib/agedRent.js:19: always the latest upload, whatever the report's date),
//   and it flags a tenant "Rent 60+ days late" on the watch list who was not 60 days late on 9/30.
// (Home lists 3: the same two and one in the joint venture; that one is every portfolio, not a difference.)
// Expected, by hand from the rows of the upload itself: tenants with anything in the 61-90, 91-180 or over-180
// columns of the last upload dated on or before the report's date.
const { lib, ok, done, fmt, sampleTerms } = require("../bughunt1335/_h.cjs");
const SF = lib("sampleFund"), SP = lib("samplePortfolio"), RR = lib("riskReport");
const todayISO = "2026-11-27", asOf = "2026-09-30";                             // the reviewers' day, and the quarter they read
const sf = SF.buildSampleFund({ todayISO });
const deals = sf.deals.map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) })).filter((d) => d.inputs.acquisitionDate <= asOf);
const terms = { ...sampleTerms(), ...sf.termsPatch, name: SP.SAMPLE_FUND_NAME, delinquency: sf.credit.delinquency };
const months = Object.keys(terms.delinquency.months).sort();
const month = months.filter((m) => m <= asOf).at(-1);
ok(months.length >= 2 && months.at(-1) > month && month <= asOf && months.at(-1) > asOf && JSON.stringify(terms.delinquency.months[months.at(-1)].rows) !== JSON.stringify(terms.delinquency.months[month].rows), `control: a later upload (${months.at(-1)}) exists after the report's date and differs from the ${month} one, so reading the wrong one would show`);
const names = new Set(deals.map((d) => d.inputs.propertyName));
const by = {};
for (const r of terms.delinquency.months[month].rows) if (names.has(r.propertyName)) { const t = (by[r.tenant] ??= { late: 0, due: 0 }); t.late += r.d90 + r.d180 + r.over180; t.due += r.d30 + r.d60 + r.d90 + r.d180 + r.over180; }
const hand = { tenants: Object.values(by).filter((t) => t.late > 0).length, amount: Object.values(by).reduce((s, t) => s + t.late, 0), pastDue: Object.values(by).reduce((s, t) => s + t.due, 0) };
const r = RR.riskReport(deals, terms, { asOf });
console.log(`uploads: ${months.join(", ")}; the report is as of ${asOf}`);
console.log(`by hand from the ${month} upload: ${hand.tenants} tenant(s) 61+ days late, ${fmt(hand.amount)}; all past due ${fmt(hand.pastDue)}`);
console.log(`Risk Report as of ${asOf}: aged rent "as of ${r.aged?.asOf}", ${r.aged?.late60.tenants} tenant(s) 61+ days late, ${fmt(r.aged?.late60.amount)}; all past due ${fmt(r.aged?.fund.pastDue)}`);
ok(r.aged?.asOf === month, `the Risk Report as of ${asOf} reads the aged receivables report of ${month}, not a later one (got ${r.aged?.asOf})`);
ok(r.aged?.late60.tenants === hand.tenants && Math.abs(r.aged.late60.amount - hand.amount) < 1, `"Rent 60+ days past due" is ${fmt(hand.amount)} from ${hand.tenants} tenant(s) (got ${fmt(r.aged?.late60.amount)} from ${r.aged?.late60.tenants})`);
const flagged = r.credit.filter((c) => c.reasons.some((x) => x.code === "late")).length;
ok(flagged === hand.tenants, `tenants flagged "Rent 60+ days late" in the report: ${hand.tenants} (got ${flagged})`);
done();
