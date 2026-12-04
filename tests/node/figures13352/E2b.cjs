// E2b. Model Fund I's vintage is the year of its first purchase, and the sample peer files had no row for that year,
// so Benchmarking showed no quartile. The vintage is worked here by hand from the assets' purchase dates; the sample
// files must hold a row for it in both sources, and for the vintages of the sample joint venture and separate
// account. A firm that already holds the sample peer files gets the added years by a load step
// (lib/sampleRefresh.js withSampleVintageRows), which never touches a series the firm uploaded.
const { lib, ok, done, firm, src, TODAY } = require("../figures13351/_e.cjs");
const B = lib("benchmarks"), SFD = lib("sampleFundData"), R = lib("sampleRefresh");
const f = firm();
const bm = SFD.withSampleBenchmarks(undefined, { todayISO: TODAY });
for (const n of [f.MF, f.JV, f.SMA]) {
  const deals = f.of(n);
  const hand = Math.min(...deals.map((d) => Number(String(d.inputs.acquisitionDate).slice(0, 4))));
  const base = B.fundBenchmarkBase(n, deals, f.funds[n], f.valuations, { todayISO: TODAY });
  ok(base.vintage === hand, `${n}: the vintage is the year of the first purchase, ${hand} (got ${base.vintage})`);
  const rep = B.benchmarkReport(base, B.benchmarksOf({ benchmarks: bm }));
  for (const [srcKey, label] of B.VINTAGE_SOURCES) {
    const rows = (bm.vintage[srcKey]?.rows ?? []).filter((r) => r.vintage === hand);
    ok(["irr", "tvpi", "dpi"].every((m) => rows.some((r) => r.metric === m && r.uq > r.median && r.median >= r.lq)), `${n}: ${label} holds the three peer rows for ${hand}, top above median above bottom`);
    const q = rep.vintageQ[srcKey];
    ok(!!q?.tvpi?.row && (base.net?.nm || [1, 2, 3, 4].includes(q.tvpi.quartile)), `${n}: Benchmarking has a peer row to rank the multiple against in ${label} (quartile ${q?.tvpi?.quartile ?? "none"}${base.net?.nm ? ", return not meaningful yet" : ""})`);
  }
}
// The load step, on made-up rows: a sample series gains the years it lacks; the firm's own series and the years held are untouched.
const bench = { vintage: { preqin: { rows: [{ vintage: 2024, strategy: "X", metric: "irr", uq: 3, median: 2, lq: 1 }, { vintage: 2026, strategy: "X", metric: "irr", uq: 6, median: 5, lq: 4 }] }, cambridge: { rows: [{ vintage: 2026, strategy: "Y", metric: "irr", uq: 9, median: 8, lq: 7 }] } } };
const mine = { index: {}, monthly: {}, vintage: { preqin: { source: "Sample (fictional)", rows: [{ vintage: 2024, strategy: "X", metric: "irr", uq: 30, median: 20, lq: 10 }] }, cambridge: { source: "My licence", rows: [{ vintage: 2024, strategy: "Y", metric: "irr", uq: 1, median: 1, lq: 1 }] } } };
const up = R.withSampleVintageRows(mine, bench);
ok(up.vintage.preqin.rows.length === 2 && up.vintage.preqin.rows[0].uq === 30 && up.vintage.preqin.rows[1].vintage === 2026, "a sample series gains the year it lacks (2026); the year it holds is left as the firm has it");
ok(up.vintage.cambridge === mine.vintage.cambridge, "a series the firm uploaded is not touched");
ok(R.withSampleVintageRows(up, bench) === up && R.withSampleVintageRows({ index: {} }, bench).vintage === undefined, "a second run, or a firm with no peer files, changes nothing");
ok(/fromVersion < 35\) setComps\(\(c\) => \{ const b = withSampleVintageRows\(/.test(src("app/page.jsx")), "the automatic load runs the step for a firm behind version 35");
done();
