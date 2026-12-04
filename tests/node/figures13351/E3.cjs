// E3. Benchmarking, Sample Separate Account A: the public market table reads "42.6% vs 14.7%" on every index.
// lib/valuations.js:308 builds net.flows ("the dated LP flows before the liquidation") by dropping the LAST rows of
// the waterfall ledger. A fund expense dated on the quarter end is kind "fee", which lib/fundTimeline.js:242 sorts
// AFTER "capital" on the same date, so the last row is the fee and the liquidation at NAV stays in the flows.
// lib/benchmarks.js pme() then adds the NAV again: the fund's side is counted twice (42.6%, KS 2.92) and the
// index-equivalent NAV goes negative, is floored at 0, and the "index" IRR becomes the flows' own IRR (14.7%).
// Worked independently here: the account has paid no distribution (Portfolio Return: DPI 0.00x), so its LP flows to
// date hold no positive amount; the IRR is solved by bisection below, not by the app's xirr.
const { lib, ok, done, sum, firm, TODAY } = require("./_e.cjs");
const B = lib("benchmarks"), SFD = lib("sampleFundData"), V = lib("valuations");
const F = firm();
const deals = F.of(F.SMA), terms = F.funds[F.SMA];
const val = V.fundValuation(deals, F.valuations, terms, { todayISO: TODAY });
const q = val.quarters.at(-1);
ok((terms.capitalActivity ?? []).every((a) => a.type !== "distribution") && Math.abs(q.net.dist) < 1, `control: the account has distributed nothing to its investor (DPI ${q.net.dpi.toFixed(2)}x)`);
const base = B.fundBenchmarkBase(F.SMA, deals, terms, F.valuations, { todayISO: TODAY });
const pos = base.lpFlows.filter((f) => f.amount > 0);
console.log(`positive LP flows handed to the public market comparison: ${pos.map((f) => `${f.date} $${(f.amount / 1e6).toFixed(2)}M`).join(", ") || "none"}; NAV $${(base.net.nav / 1e6).toFixed(2)}M`);
ok(Math.abs(sum(pos.map((f) => f.amount)) - q.net.dist) < 1, `the LP flows before the liquidation hold distributions of $${q.net.dist.toFixed(0)} (they hold $${sum(pos.map((f) => f.amount)).toFixed(0)}: the NAV is in them)`);
// The fund's side by hand: contributions (negative flows) and the NAV once, IRR by bisection on actual/365.
const contribs = base.lpFlows.filter((f) => f.amount < 0), t0 = Date.parse(contribs.map((f) => f.date).sort()[0]);
const npv = (r) => sum([...contribs, { date: base.endISO, amount: base.net.nav }].map((f) => f.amount / Math.pow(1 + r, (Date.parse(f.date) - t0) / 86400000 / 365)));
let lo = -0.9, hi = 5; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (npv(m) > 0) lo = m; else hi = m; }
const hand = lo * 100;
console.log(`net LP IRR by hand (contributions, then NAV once): ${hand.toFixed(2)}%; Portfolio Return NAV shows ${q.net.irr.toFixed(2)}%`);
const b = B.benchmarksOf({ benchmarks: SFD.withSampleBenchmarks(null, { todayISO: TODAY }) });
const rows = B.benchmarkReport(base, b).pme.filter((x) => x.loaded && x.by.si && !x.by.si.missing);
for (const x of rows) console.log(`  ${x.label}: KS-PME ${x.by.si.ks.toFixed(2)} · ${x.by.si.fundIrr.toFixed(1)}% vs ${x.by.si.indexIrr.toFixed(1)}%`);
ok(rows.length >= 2, "control: at least two indexes are loaded");
ok(rows.every((x) => Math.abs(x.by.si.fundIrr - hand) < 0.05), `the fund's side of every line is the net LP IRR worked by hand (${hand.toFixed(1)}%)`);
ok(new Set(rows.map((x) => x.by.si.indexIrr.toFixed(3))).size > 1, "different indexes give different index-equivalent IRRs");
// KS-PME by hand for one index: NAV over the contributions grown in the index (no distributions).
const lv = B.monthlyLevels(b.monthly, rows[0].key), at = (iso) => lv.levels.get(iso.slice(0, 7)) ?? lv.levels.get(lv.first);
const ksHand = base.net.nav / sum(contribs.map((f) => -f.amount * at(base.endISO) / at(f.date)));
ok(Math.abs(rows[0].by.si.ks - ksHand) < 0.005, `${rows[0].label}: KS-PME is NAV / contributions grown in the index = ${ksHand.toFixed(2)} (the page shows ${rows[0].by.si.ks.toFixed(2)})`);
done();
