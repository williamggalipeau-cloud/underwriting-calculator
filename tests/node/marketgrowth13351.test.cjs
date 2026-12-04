// 1.3.3.5.1: a new deal's starting NOI growth is read from the firm's uploaded market data (lib/dataService.js
// marketNoiGrowth), never from a figure kept in the code. The figures here are made up, in the layout the upload
// keeps; the real check is a read-only look at the user's firm. Each expected figure is worked by hand below.
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "../..") } });
const D = jiti("../../lib/dataService.js");
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const entry = (rows, freq = "A") => ({ rows, freq, asOf: "2026-09-30", file: "made-up.xlsx", title: "Net Operating Income Growth YoY", service: "Made Up Data Co" });
const market = { services: { mapping: { sm1: "Alpha, CA", sm2: "Nowhere, TX" }, files: [], tables: {}, series: { noiGrowth: {
  "Alpha, CA": entry([["2022", 0.10], ["2023", 0.08], ["2024", 0.06], ["2025", 0.04], ["2026", 0.02], ["2027", 0.5]]), // 2026 ends after the as-of date: forecast, left out, as is 2027
  "Beta, WA": entry([["2023", 0.02], ["2024", 0.04], ["2025", 0.06]]),
  "Top 50 Average": entry([["2023", 0.03], ["2024", 0.05], ["2025", 0.01]]),
} } } };
const own = D.marketNoiGrowth(market, "sm1");
ok(own && own.pct === 7 && own.own && own.name === "Alpha, CA", `a matched market: the mean of its history, (10 + 8 + 6 + 4) / 4 = 7.0% (got ${own?.pct}%, ${own?.name})`);
ok(/Made Up Data Co, Alpha, CA/.test(own.label) && /as of 2026-09-30/.test(own.label) && own.years === 4, `the figure carries its source and date ("${own.label}")`);
const two = D.marketNoiGrowth(market, "sm1", { years: 2 });
ok(two.pct === 5, `over the last two years: (6 + 4) / 2 = 5.0% (got ${two.pct}%)`);
const avg = D.marketNoiGrowth(market, "sm2");
ok(avg.pct === 3 && !avg.own && avg.name === "Top 50 Average", `a market the files do not hold: the service's average line, (3 + 5 + 1) / 3 = 3.0% (got ${avg.pct}%, ${avg.name})`);
const none = { services: { ...market.services, series: { noiGrowth: { "Alpha, CA": market.services.series.noiGrowth["Alpha, CA"], "Beta, WA": market.services.series.noiGrowth["Beta, WA"] } } } };
const all = D.marketNoiGrowth(none, null);
ok(all.pct === 5.5 && /average of 2 markets/.test(all.name), `no market and no average line: the mean of the markets held, (7 + 4) / 2 = 5.5% (got ${all.pct}%)`);
ok(D.marketNoiGrowth({}, "sm1") === null && D.marketNoiGrowth({ services: { series: {} } }) === null, "a firm with no market data gets no figure (the page then uses its plain default and says so)");
const q = { services: { mapping: {}, series: { noiGrowth: { "Top 50 Average": entry([["2025-Q1", 0.04], ["2025-Q2", 0.04], ["2025-Q3", 0.02], ["2025-Q4", 0.02], ["2026-Q1", 0.08], ["2026-Q2", 0.08], ["2026-Q3", 0.06], ["2026-Q4", 0.9]], "Q") } } } };
const qq = D.marketNoiGrowth(q);
ok(qq.pct === 4.9 && qq.years === 1.8, `quarterly year-on-year figures: (4 + 4 + 2 + 2 + 8 + 8 + 6) / 7 = 4.857 -> 4.9% over 1.8 years; the quarter after the as-of date is left out (got ${qq.pct}%, ${qq.years})`);
// What a new deal starts from (lib/dealDefaults.js), on the same made-up market data: the figure, where it is said to
// come from, and the plain figure when the firm holds no market data.
const DD = jiti("../../lib/dealDefaults.js"), QD = jiti("../../lib/quickUnderwrite.js").QUICK_DEFAULTS;
const st = DD.noiGrowthStart(market, "sm1");
ok(st.pct === 7 && st.fromMarket === true, `a new deal in Alpha, CA starts at its market's 7.0% (got ${st.pct}%, fromMarket ${st.fromMarket})`);
ok(st.note === "Starting figure from your firm's Market Data (Made Up Data Co, Alpha, CA: average NOI growth over 4 years, as of 2026-09-30).", `the note names the firm's Market Data, the service, the market, the years and the date ("${st.note}")`);
const qd = DD.quickDefaultsFor(market, "sm1");
ok(qd.noiGrowthPct === 7, `the new deal's defaults carry it: NOI growth 7 (got ${qd.noiGrowthPct})`);
const rest = Object.keys(QD).filter((k) => k !== "noiGrowthPct");
ok(rest.length > 10 && rest.every((k) => JSON.stringify(qd[k]) === JSON.stringify(QD[k])), "and every other default is the plain default, unchanged");
ok(DD.quickDefaultsFor(market, "sm2").noiGrowthPct === 3 && DD.noiGrowthStart(market, "sm2").fromMarket === true && /Top 50 Average/.test(DD.noiGrowthStart(market, "sm2").note), "a deal in a market the files do not hold starts at the service's average line (3.0%) and says so");
ok(DD.quickDefaultsFor(none, null).noiGrowthPct === 5.5, `a deal with no market yet starts at the mean of the markets held, 5.5 (got ${DD.quickDefaultsFor(none, null).noiGrowthPct})`);
// No market data: the plain figure, pinned here at 3 (it was once 35).
ok(QD.noiGrowthPct === 3 && DD.PLAIN_NOI_GROWTH === 3, `the plain default NOI growth is 3% (QUICK_DEFAULTS ${QD.noiGrowthPct}, PLAIN_NOI_GROWTH ${DD.PLAIN_NOI_GROWTH})`);
for (const [what, m] of [["no market data at all", {}], ["nothing passed", undefined], ["market data with no NOI growth", { services: { mapping: { sm1: "Alpha, CA" }, series: {} } }]]) {
  const p0 = DD.noiGrowthStart(m, "sm1");
  ok(p0.pct === 3 && p0.fromMarket === false && p0.note === "A plain starting figure of 3%: your firm's Market Data holds no NOI growth yet." && DD.quickDefaultsFor(m, "sm1").noiGrowthPct === 3, `${what}: a new deal starts at the plain 3% and the note says so ("${p0.note}")`);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
