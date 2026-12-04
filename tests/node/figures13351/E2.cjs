// E2. Benchmarking shows a net LP IRR for a fund under one year old; Portfolio Return -> NAV shows "n/m" for the same
// figure (components/FundNav.jsx:22 irrText: years < MIN_IRR_YEARS -> "n/m"). lib/benchmarks.js fundBenchmarkBase
// (line 325) passes last.net.irr through with no age test, so the page, the Excel and the PDF print it.
// Worked independently: the fund's first purchase is 1/30/2026 and the last completed quarter at 11/27/2026 is
// 9/30/2026, 243 days = 0.67 years, under the one-year rule the NAV page states ("IRRs under one year show n/m").
const { lib, ok, done, firm, TODAY } = require("./_e.cjs");
const B = lib("benchmarks"), SFD = lib("sampleFundData"), V = lib("valuations");
const F = firm();
// Model Fund I with one LP capital call recorded and used to pay down the sub line (on the plain sample fund every
// purchase is still on the line, so net is "n/m" for another reason; the reviewer's firm had LP capital called).
const terms = { ...F.funds[F.MF], capitalActivity: [...(F.funds[F.MF].capitalActivity ?? []),
  { id: "t-call", date: "2026-06-30", type: "call", amount: 8000000, purpose: "line-repay", notes: "" },
  { id: "t-repay", date: "2026-06-30", type: "repay", amount: 8000000, purpose: "line-repay", notes: "" }] };
const deals = F.of(F.MF);
const first = deals.map((d) => d.inputs.acquisitionDate).sort()[0];
const days = (Date.UTC(2026, 8, 30) - Date.parse(first + "T00:00:00Z")) / 86400000;
console.log(`first purchase ${first}; days to 9/30/2026: ${days} = ${(days / 365).toFixed(2)} years (rule: under ${V.MIN_IRR_YEARS} year shows n/m)`);
ok(first === "2026-01-30" && days === 243, "control: the fund is 243 days old at the quarter end, under one year");
const base = B.fundBenchmarkBase(F.MF, deals, terms, F.valuations, { todayISO: TODAY });
ok(!base.net.nm && base.lpFlows.some((f) => f.amount < 0), "control: LP capital has been called, so the 'no capital called' note does not apply");
const b = B.benchmarksOf({ benchmarks: SFD.withSampleBenchmarks(null, { todayISO: TODAY }) });
const r = B.benchmarkReport(base, b);
const shown = r.vintageQ.preqin ? r.vintageQ.preqin.irr.value : undefined;
console.log(`Benchmarking net IRR for the vintage table: ${shown == null ? "none (n/m)" : shown.toFixed(1) + "%"}`);
ok(shown == null, `Benchmarking shows no net IRR for a fund under one year old, as Portfolio Return does (it shows ${shown == null ? "none" : shown.toFixed(1) + "%"})`);
const row = r.pme.find((x) => x.loaded);
const si = row && row.by ? row.by.si : null;
ok(!si || si.missing || si.fundIrr == null, `the public market table quotes no fund IRR either (it shows ${!si || si.fundIrr == null ? "none" : si.fundIrr.toFixed(1) + "%"})`);
const x = B.benchmarkXlsx(r, b).find((line) => line[1] === "IRR");
ok(x && (x[2] === "" || x[2] == null || x[2] === "n/m"), `the Excel export's net IRR cell is empty or n/m (it is ${JSON.stringify(x ? x[2] : null)})`);
// Control: a year on (11/27/2027) the fund is over one year old at its last completed quarter (1/30/2026 to
// 9/30/2027 = 608 days = 1.67 years), so an IRR IS shown. Without this, a function that never gave one would pass.
{
  const LATER = "2027-11-27";
  const days2 = (Date.UTC(2027, 8, 30) - Date.parse(first + "T00:00:00Z")) / 86400000;
  ok(days2 === 608 && days2 / 365 > V.MIN_IRR_YEARS, `control: at 9/30/2027 the fund is ${days2} days old, over one year`);
  const base2 = B.fundBenchmarkBase(F.MF, deals, terms, F.valuations, { todayISO: LATER });
  const b2 = B.benchmarksOf({ benchmarks: SFD.withSampleBenchmarks(null, { todayISO: LATER }) });
  const r2 = B.benchmarkReport(base2, b2);
  const shown2 = r2.vintageQ.preqin ? r2.vintageQ.preqin.irr.value : undefined;
  console.log(`at ${LATER}: Benchmarking net IRR for the vintage table: ${shown2 == null ? "none (n/m)" : shown2.toFixed(1) + "%"}`);
  ok(typeof shown2 === "number" && isFinite(shown2), `at ${LATER}, with the fund over one year old, Benchmarking does show a net IRR (it shows ${shown2 == null ? "none" : shown2.toFixed(1) + "%"})`);
  const x2 = B.benchmarkXlsx(r2, b2).find((line) => line[1] === "IRR");
  ok(x2 && typeof x2[2] === "number" && isFinite(x2[2]), `and the Excel export's net IRR cell holds it (it is ${JSON.stringify(x2 ? x2[2] : null)})`);
}
done();
