// S7. The made-up sample data service held no NOI growth, so on a firm with only the sample a new deal started at the
// plain 3% and the "from your firm's Market Data" start could not be seen. The sample file now carries a made-up
// yearly NOI growth series for each sample market (labelled as the sample's), and a firm that holds the earlier
// sample file gets the file again, whole (lib/sampleDataService.js withSampleService, sample data version 35).
// The expected start is worked here from the file's own rows, not by the function that reads them: the mean of the
// yearly figures of the ten years up to the file's date.
const { lib, ok, done, src, TODAY } = require("../figures13351/_e.cjs");
const SDS = lib("sampleDataService"), SM = lib("sampleMarket"), SP = lib("samplePortfolio"), DS = lib("dataService"), DD = lib("dealDefaults"), { DEFAULT_INPUTS } = lib("defaultInputs");
const deals = SP.buildSampleDeals(DEFAULT_INPUTS, { todayISO: TODAY });
const m0 = SM.sampleMarket(deals, { todayISO: TODAY });
const bare = { submarkets: m0.submarkets, stats: m0.stats, mapping: null };
const parsed = SDS.sampleServiceParsed(bare, { todayISO: TODAY });
const noi = parsed.series.find((s) => s.key === "noiGrowth");
ok(!!noi && noi.freq === "A" && Object.keys(noi.markets).length === m0.submarkets.length, `the sample file holds a yearly NOI growth series for each of the ${m0.submarkets.length} sample markets`);
ok(!!noi && DS.SERIES.find(([k]) => k === "noiGrowth")[1].test(noi.title), `under a title the file reader recognises as NOI growth ("${noi?.title}")`);
ok(parsed.service === SDS.SAMPLE_SERVICE && /fictional/.test(parsed.service), `and it is labelled as made-up ("${parsed.service}")`);
const market = SDS.withSampleService(bare, { todayISO: TODAY });
const sm = m0.submarkets[0], name = DS.servicesOf(market).mapping[sm.id];
const rows = (noi?.markets?.[name] ?? []).filter(([y]) => `${y}-12-31` <= parsed.asOf).slice(-10); // history only: a year that ends after the file's date is a forecast
const hand = rows.length ? Math.round((rows.reduce((t, [, v]) => t + v * 100, 0) / rows.length) * 10) / 10 : NaN;
const st = DD.noiGrowthStart(market, sm.id);
console.log(`${sm.name} -> ${name}: ${rows.length} yearly figures up to ${parsed.asOf}, mean ${hand}%; the new deal's start: ${st.pct}% (${st.note})`);
ok(st.fromMarket === true && st.pct === hand, `a new deal in a sample market starts at the mean of the file's own ten years, ${hand}% (got ${st.pct}%, fromMarket ${st.fromMarket})`);
ok(/Sample data service \(fictional\)/.test(st.note) && st.note.includes(parsed.asOf), "and the note names the made-up service and its date");
ok(rows.length === 10 && rows.every(([, v]) => v > -0.05 && v < 0.12) && hand > 0 && hand < 8, `the made-up figures are of a believable size (each between -5% and 12% a year; the mean ${hand}%)`);
// The series added does not move any other figure of the sample file.
const others = parsed.series.filter((s) => s.key !== "noiGrowth").map((s) => s.key).join(",");
ok(others === "capRate,rentGrowth,supplyGrowth,demandGrowth" && parsed.tables.length === 6, "the file's other series and tables are all still there");
// A firm that holds the sample file from before (no NOI growth in it) gets it again, whole; its matches are kept.
const old = DS.importServiceFile(bare, { ...parsed, series: parsed.series.filter((s) => s.key !== "noiGrowth") }, DS.suggestMatches(m0.submarkets, parsed.markets, {}), { by: SDS.SAMPLE_BY, at: "2026-11-20" });
ok(DD.noiGrowthStart(old, sm.id).fromMarket === false, "before: a firm holding the earlier sample file starts a new deal at the plain figure");
const up = SDS.withSampleService(old, { todayISO: TODAY });
ok(up !== old && DD.noiGrowthStart(up, sm.id).pct === hand && JSON.stringify(DS.servicesOf(up).mapping) === JSON.stringify(DS.servicesOf(old).mapping) && DS.servicesOf(up).files.length === 1, "after the load step: the same firm reads the series; its matches and its one file are as they were");
ok(JSON.stringify(DS.servicesOf(up).series.capRate) === JSON.stringify(DS.servicesOf(market).series.capRate) && JSON.stringify(DS.servicesOf(up).tables.sales.rows) === JSON.stringify(DS.servicesOf(old).tables.sales.rows), "the cap rates and sales comps it held are unchanged");
ok(SDS.withSampleService(up, { todayISO: TODAY }) === up, "a second run changes nothing");
// A firm with a real service's file never gets the sample's series beside it.
const real = DS.importServiceFile(bare, { service: "Made Up Data Co", kind: "history", fileName: "made-up.xlsx", asOf: "2026-09-30", markets: [name], tables: [], other: [], series: [{ key: "capRate", title: "Nominal Cap Rate", sheet: "S", freq: "A", markets: { [name]: [["2025", 0.06]] } }] }, { [sm.id]: name }, { by: "me@example.com", at: TODAY });
ok(SDS.withSampleService(real, { todayISO: TODAY }) === real, "a firm holding a data service file of its own is left as it is (no made-up figure beside a real one)");
const page = src("app/page.jsx");
ok(/fromVersion < 35\) setComps\(\(c\) => \{ const m = withSampleService\(/.test(page), "the automatic load runs the step for a firm behind version 35");
done();
