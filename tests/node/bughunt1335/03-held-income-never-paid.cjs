// Income beyond the pref and the capital is "held and added to the next capital event" (manual 7.10). When no later
// positive capital event comes (the last sale nets nothing or less, e.g. an asset sold for less than its loan), the
// held cash is never paid to anyone: distributions come to less than the cash that came in.
const { lib, ok, done, fmt } = require("./_h.cjs");
const T = lib("fundTimeline");
const cfg = { lpEquityPct: 95, preferredReturnPct: 9, catchUpGpPct: 100, tiers: [{ irrThreshold: null, lpSplit: 80, gpSplit: 20 }] };
const wf = T.computeDatedWaterfall([
  { date: "2026-01-01", amount: -1_000_000, kind: "call" },
  { date: "2027-01-01", amount: 1_500_000, kind: "income" },  // pays the pref and all the capital; the rest is held
  { date: "2028-01-01", amount: -50_000, kind: "capital" },    // the last sale: proceeds below the loan (a shortfall)
], cfg);
const paid = wf.lpTotalDistributions + wf.gpTotalDistributions;
const held = wf.ledger.reduce((s, r) => s + r.held, 0);
console.log(`cash in from the assets 1,500,000; paid to LPs and GP ${fmt(paid)}; held by the waterfall and never released ${fmt(held)}`);
ok(Math.abs(paid - 1_500_000) < 0.01, `every dollar distributed reaches the LPs or the GP (missing ${fmt(1_500_000 - paid)})`);
done();
