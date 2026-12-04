// 08. A Risk Report for a past quarter still reads tenant credit as it is today. 1.3.3.5.1 (A8) made the report read
// the aged rent upload as of the quarter end (lib/riskReport.js:444); the next line (445) hands the same `asOf` to
// creditRows, which uses it for the leases in effect but not for the credit itself: lib/creditReview.js:125 counts
// every open credit flag and :126 takes the last credit record, whatever their dates. On the sample fund the report
// "as of 9/30/2026" lists a tenant for a credit change dated 11/21/2026 (it prints that date) and another for a
// screening dated 10/2/2026, and both are flagged "Tenant credit" on its watch list.
// (The cause is in lib/creditReview.js, outside the files of this hunt; it shows through lib/riskReport.js:445-446.)
// Expected, by hand from the sample units' own credit entries: only flags and records dated on or before 9/30/2026.
const { lib, ok, done, sampleTerms } = require("./_e.cjs");
const SF = lib("sampleFund"), SP = lib("samplePortfolio"), RR = lib("riskReport");
const todayISO = "2026-11-27", asOf = "2026-09-30";
const sf = SF.buildSampleFund({ todayISO });
const deals = sf.deals.map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) })).filter((d) => d.inputs.acquisitionDate <= asOf);
const terms = { ...sampleTerms(), ...sf.termsPatch, name: SP.SAMPLE_FUND_NAME, delinquency: sf.credit.delinquency };
// By hand: every credit entry on the sample units dated after the report date.
const later = [];
for (const d of deals) for (const u of d.inputs.units ?? []) {
  for (const f of u.credit?.flags ?? []) if (f.status === "open" && f.date > asOf) later.push({ tenant: u.tenantName, what: `credit flag of ${f.date}` });
  const last = [...(u.credit?.records ?? [])].sort((a, b) => ((a.date || a.at) < (b.date || b.at) ? -1 : 1)).at(-1);
  if (last && (last.date || String(last.at).slice(0, 10)) > asOf) later.push({ tenant: u.tenantName, what: `credit record of ${last.date || String(last.at).slice(0, 10)}` });
}
const r = RR.riskReport(deals, terms, { asOf });
console.log(`Risk Report as of ${r.asOf}; aged rent read as of ${r.aged?.asOf}. Tenant credit rows:`);
for (const c of r.credit) console.log(`  ${c.status.padEnd(5)} ${c.tenant}: ${c.reasons.map((x) => x.text).join(" / ")}`);
console.log(`credit entries on the sample units dated after ${asOf}: ${later.map((x) => `${x.tenant} (${x.what})`).join("; ")}`);
ok(r.aged?.asOf <= asOf, "control: the aged rent upload is the one on or before the report date (the A8 fix)");
ok(later.length >= 1, `control: the sample fund has ${later.length} credit entr${later.length === 1 ? "y" : "ies"} dated after the report date`);
for (const x of later) {
  const row = r.credit.find((c) => c.tenant === x.tenant);
  const fromLater = row && row.reasons.some((y) => ["flag", "score", "conditions", "issues", "declined", "own"].includes(y.code));
  ok(!fromLater, `${x.tenant}: the ${x.what} is not on the report as of ${asOf}${row ? ` (it reads: ${row.reasons.map((y) => y.text).join(" / ")})` : ""}`);
}
const watch = (r.flags ?? []).filter((f) => f.area === "Tenant credit" || f.category === "Tenant credit" || /Tenant credit/.test(JSON.stringify(f)));
console.log(`"Tenant credit" flags on the report: ${watch.length}`);
ok(!watch.some((f) => later.some((x) => JSON.stringify(f).includes(x.tenant))), "no later-dated tenant is flagged \"Tenant credit\" on the past quarter's watch list");
done();
