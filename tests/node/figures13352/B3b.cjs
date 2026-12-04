// B3b. A new deal's first underwriting started at a 4% exit cap whatever the firm's market data said. The start is
// now read from the firm's own uploaded cap rates (lib/dealDefaults.js exitCapStart): the latest cap rate in the
// file's history for the deal's market, else the service's average line, else the mean of the markets held, with
// its source and date; a firm with no cap rates keeps the plain figure and is told so. The market data here is made
// up; each expected figure is read off the made-up rows by hand.
const { lib, ok, done, src } = require("../figures13351/_e.cjs");
const DD = lib("dealDefaults"), Q = lib("quickUnderwrite"), SC = lib("serviceComps");
const entry = (rows, freq = "Q") => ({ rows, freq, asOf: "2026-09-30", file: "made-up.xlsx", title: "Nominal Cap Rate", service: "Made Up Data Co" });
const market = { submarkets: [{ id: "sm1", name: "Alpha", metro: "Alpha, CA" }], services: { mapping: { sm1: "Alpha, CA", sm2: "Nowhere, TX" }, files: [{ name: "made-up.xlsx", service: "Made Up Data Co", asOf: "2026-09-30" }], tables: {}, series: { capRate: {
  "Alpha, CA": entry([["2026-Q1", 0.0610], ["2026-Q2", 0.0620], ["2026-Q3", 0.0635], ["2026-Q4", 0.0700], ["2027-Q1", 0.0800]]), // the last two end after the file's date: forecasts, not used
  "Beta, WA": entry([["2026-Q2", 0.0500], ["2026-Q3", 0.0515]]),
  "Top 50 Average": entry([["2026-Q2", 0.0570], ["2026-Q3", 0.0580]]),
} } } };
const own = DD.exitCapStart(market, "sm1");
ok(own.fromMarket === true && own.pct === 6.35, `a new deal in Alpha, CA starts at its market's latest cap rate, 6.35% (the 2026-Q3 row; got ${own.pct}%)`);
ok(own.note === "Starting figure from your firm's Market Data (Made Up Data Co, Alpha, CA: cap rate for Q3 2026, as of 2026-09-30).", `the note names the firm's Market Data, the service, the market, the quarter and the date ("${own.note}")`);
// The same figure the exit cap check compares an asset against (lib/serviceComps.js), so a new deal does not start flagged.
const chk = SC.exitCapCheck(market, { submarketId: "sm1" }, own.pct);
ok(chk && Math.abs(chk.marketPct - own.pct) < 1e-9 && chk.level === "ok", `it is the market cap rate the exit cap check reads (${chk?.marketPct}%), so the new deal starts in line with it`);
const avg = DD.exitCapStart(market, "sm2");
ok(avg.fromMarket && avg.pct === 5.8 && /Top 50 Average/.test(avg.note), `a market the files do not hold: the service's average line, 5.80% (got ${avg.pct}%)`);
const noAvg = { ...market, services: { ...market.services, series: { capRate: { "Alpha, CA": market.services.series.capRate["Alpha, CA"], "Beta, WA": market.services.series.capRate["Beta, WA"] } } } };
const all = DD.exitCapStart(noAvg, null);
ok(all.fromMarket && all.pct === 5.75 && /average of 2 markets/.test(all.note), `no market and no average line: the mean of the markets held, (6.35 + 5.15) / 2 = 5.75% (got ${all.pct}%)`);
for (const [what, m] of [["no market data", {}], ["nothing passed", undefined], ["market data with no cap rates", { services: { mapping: { sm1: "Alpha, CA" }, series: {} } }]]) {
  const p0 = DD.exitCapStart(m, "sm1");
  ok(p0.fromMarket === false && p0.pct === Q.QUICK_DEFAULTS.exitCapPct && p0.note === `A plain starting figure of ${Q.QUICK_DEFAULTS.exitCapPct.toFixed(2)}%: your firm's Market Data holds no cap rates yet.`, `${what}: the plain ${Q.QUICK_DEFAULTS.exitCapPct}% and the note says so`);
}
const qd = DD.quickDefaultsFor(market, "sm1");
ok(qd.exitCapPct === 6.35, `the new deal's defaults carry it: exit cap 6.35 (got ${qd.exitCapPct})`);
const rest = Object.keys(Q.QUICK_DEFAULTS).filter((k) => !["exitCapPct", "noiGrowthPct"].includes(k));
ok(rest.every((k) => JSON.stringify(qd[k]) === JSON.stringify(Q.QUICK_DEFAULTS[k])), "and every other default is the plain default, unchanged");
// Direction: a higher starting exit cap is a lower sale price and a lower return on the same deal.
const lo = Q.quickUnderwrite({ ...Q.QUICK_DEFAULTS }), hi = Q.quickUnderwrite({ ...Q.QUICK_DEFAULTS, exitCapPct: 6.35 });
ok(hi.irr < lo.irr, `the default deal at 6.35% returns less than at ${Q.QUICK_DEFAULTS.exitCapPct}% (${hi.irr.toFixed(1)}% against ${lo.irr.toFixed(1)}%)`);
ok(/exitCapStart=\{exitCapStart\(comps\?\.market \?\? null, activeDeal\.inputs\?\.submarketId \?\? null\)\}/.test(src("app/page.jsx")), "the Underwriter is handed the start and its note (app/page.jsx)");
done();
