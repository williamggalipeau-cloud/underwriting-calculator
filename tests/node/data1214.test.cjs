// 1.2.14 (user, 12/1): market data from a paid data service, uploaded at Market Data (Green Street first), and Market
// Data moved to the Library. The reader, the matching, what is kept, the history the Return Stress Testing odds measure from
// it, and the source data export. Every figure here is made up, written in the layout the real files have; the real
// files were read once to learn that layout and are not in the repository.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const sd = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };

const DS = j(R + "/lib/dataService.js"), SD = j(R + "/lib/sampleDataService.js"), X = j(R + "/lib/xlsx.js"), S = j(R + "/lib/stressSigma.js"), PH = j(R + "/lib/publicHistory.js"), M = j(R + "/lib/market.js"), T = j(R + "/lib/tabs.js"), SP = j(R + "/lib/samplePortfolio.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const TODAY = "2026-11-27";
const book = async (sheets, name = "x.xlsx", opts = { today: TODAY }) => DS.readServiceFile(await (await X.writeXlsxBook(sheets)).arrayBuffer(), name, opts);

(async () => {
  // ── Periods and dates ──
  check(DS.periodKey("1Q05") === "2005-Q1" && DS.periodKey("4Q26*") === "2026-Q4" && DS.periodKey("2001") === "2001" && DS.periodKey(2030) === "2030" && DS.periodKey("Grade") === null && DS.periodKey("State") === null, "a header is a quarter (\"1Q05\"), a year, or not a period; a trailing * is dropped");
  check(DS.periodEnd("2026-Q3") === "2026-09-30" && DS.periodEnd("2025") === "2025-12-31" && DS.dateIn("*As of November 23, 2026") === "2026-11-23" && DS.dateIn("*As of the March 31, 2026 Forecast Release") === "2026-03-31" && DS.dateIn("Date Download: December 1, 2026") === "2026-12-01" && DS.dateIn("no date") === "",
    "a quarter or a year ends on its last day; the \"as of\" date is read out of the sentence it sits in");

  // ── The reader, on the sample service's workbook ──
  const f = buildSampleFund({ todayISO: TODAY });
  const parsed = SD.sampleServiceParsed(f.market, { todayISO: TODAY });
  const back = await book(SD.sampleServiceWorkbook(parsed), SD.SAMPLE_SERVICE_FILE);
  check(back.kind === "history" && back.service === SD.SAMPLE_SERVICE && back.asOf === "2026-09-30" && !back.asOfAssumed && back.markets.length === 9, "the file is recognised: a history download, its service named on the contents sheet, its \"as of\" date, nine markets");
  check(JSON.stringify(back.series.map((s) => [s.key, s.freq, s.markets])) === JSON.stringify(parsed.series.map((s) => [s.key, s.freq, s.markets])), "every figure of every series comes back exactly as written (five series since 1.3.3.5.2, stacked blocks on one sheet and a sheet of their own)");
  const items = DS.describeFile(back);
  // 1.3.3.5.2 (open list S7): the sample file gained a made-up NOI growth series, so it holds five series and the grades table.
  check(items.length === 6 && items[4].label === "NOI growth" && items[0].label === "Cap rates" && items[0].years === 22 && /9 markets · every quarter, 2005 to 2026 · and 4 forecast quarters, kept apart/.test(items[0].detail) && /yearly, 2001 to 2025 · and 3 forecast years, kept apart/.test(items[2].detail) && items[5].label === "Market grades" && items[5].detail === "9 rows",
    "what the file holds is said in words: each series with its years of history and its forecast periods counted apart, and the grades table");

  // ── Scenarios, quarter-on-quarter series, a file with no date, and tables ──
  const yrs = ["Market", 2022, 2023, 2024, 2025, 2026, 2027], rowsOf = (k) => [["Alpha", ...yrs.slice(1).map((_, i) => 0.01 * (i + k))], ["Beta, TX", ...yrs.slice(1).map((_, i) => 0.02 * (i + k))], ["Tertiary Average", ...yrs.slice(1).map(() => 0.03)]];
  const blk = (title, k) => [["", "", title], yrs, ...rowsOf(k), []];
  const sc = await book([{ name: "TOC", rows: [["Standardized Downloads"], ["Data Series", "Worksheet", "Rows", "Column", "Units", "Time Series", "Start", "End", "Source"], ["Rent Growth YOY", "Industrial - Sector Data", "", "", "Percent", "Annual", "", "", "Oxford Economics / Green Street"]] },
    { name: "Industrial - Sector Data", rows: [["Industrial"], ...blk("Rent Growth YOY - Baseline", 1), ...blk("Rent Growth QOQ - Baseline", 2), ...blk("Employment Growth - Baseline", 3), ...blk("Rent Growth YOY - Exceptionally Strong Growth", 9)] }], "GreenStreet_-_Test.xlsx");
  check(sc.kind === "history" && sc.service === "Green Street" && sc.series.length === 1 && sc.series[0].key === "rentGrowth" && sc.series[0].markets.Alpha[0][1] === 0.01 && sc.other.includes("Rent Growth QOQ") && sc.other.includes("Employment Growth") && sc.other.includes("Further forecast scenarios"),
    "of a forecast file's scenarios only the baseline is read; a quarter-on-quarter series is never taken for a yearly one; what is not brought in is listed");
  check(sc.asOf === TODAY && sc.asOfAssumed === true && DS.describeFile(sc)[0].years === 4 && /and 2 forecast years, kept apart/.test(DS.describeFile(sc)[0].detail), "a file that states no date takes the day it is uploaded, so its forecast years are still kept apart");
  const sales = await book([{ name: "Sales Comps Transactions", rows: [["Sales Comps"], ["Date Download: December 1, 2026"], ["Property Name", "Street Address", "City", "State", "Market", "Submarket", "Size", "Sale Date", "Sale Price"], ["One", "1 A St", "X", "TX", "Alpha", "North", 1000, 46000, 5], ["Two", "2 B St", "Y", "TX", "Beta, TX", "", 2000, 46001, 6], ["Three", "3 C St", "Z", "NY", "Gamma", "", 3000, 46002, 7]] }], "GreenStreet-Data-2026-12-01-USA.xlsx");
  check(sales.kind === "sales" && sales.asOf === "2026-12-01" && sales.tables[0].rows.length === 3 && sales.markets.join() === "Alpha,Beta, TX,Gamma" && DS.describeFile(sales)[0].label === "Sales comps", "a sales comps download is recognised by its sheet, with its download date and the markets it names");
  const rents = await book([{ name: "Rent Comps Transactions", rows: [["Rent Comps"], ["Date Download: December 1, 2026"], ["Street Address", "City", "State", "Zip Code", "Market", "Sector", "Date As Of", "Size"], ["1 A St", "X", "TX", "75001", "Alpha", "Industrial", 46000, 1000]] }], "GreenStreet-RentComps-2026-12-01.xlsx");
  check(rents.kind === "rents" && DS.describeFile(rents)[0].label === "Rent comps" && (await book([{ name: "Sheet1", rows: [["Market", "Quarter", "Vacancy"], ["A", "2026 Q1", 5]] }], "other.xlsx")).kind === null, "a rent comps download is recognised; a workbook that is neither is not guessed at");

  // ── Two spellings of one market, and matching ──
  check(DS.sameMarket("Las Vegas", "Las Vegas, NV") && DS.sameMarket("Dallas / Fort Worth", "Dallas/Fort Worth, TX") && !DS.sameMarket("Albany, GA", "Albany, NY") && !DS.sameMarket("Austin", "Boston"), "one place under two spellings is the same market; the same name in two states is not");
  const subs = [{ id: "a", name: "Las Vegas Small Bay", metro: "Las Vegas, NV" }, { id: "b", name: "Kent Small Bay", metro: "Kent, WA" }, { id: "c", name: "Fort Worth Small Bay", metro: "Fort Worth, TX" }, { id: "d", name: "Capital Region", metro: "Albany, NY" }];
  const pool = ["Albany, GA", "Albany, NY", "Dallas / Fort Worth", "Las Vegas", "Seattle", "Weighted Average"];
  const sug = DS.suggestMatches(subs, pool);
  check(sug.a === "Las Vegas" && sug.b === "" && sug.c === "Dallas / Fort Worth" && sug.d === "Albany, NY", "a submarket is paired by its metro, or by its city inside a joint market's name; one with no namesake is left for the person; an average is never offered");
  check(DS.suggestMatches(subs, pool, { b: "Seattle" }).b === "Seattle" && DS.suggestMatches(subs, ["Las Vegas, NV", "Seattle, WA"], { a: "Las Vegas", b: "Seattle" }).a === "Las Vegas, NV", "a choice made before is kept, also when the next file spells the market another way");

  // ── What is kept ──
  const base = { submarkets: f.market.submarkets, stats: f.market.stats, mapping: null };
  const map = DS.suggestMatches(base.submarkets, back.markets);
  const picked = { ...map, [base.submarkets[8].id]: "" };
  const m1 = DS.importServiceFile(base, back, picked, { by: "t@example.com", at: TODAY });
  const sv = DS.servicesOf(m1);
  check(Object.values(map).filter(Boolean).length === 9 && Object.keys(sv.series.capRate).length === 8 && !sv.series.capRate[map[base.submarkets[8].id]] && sv.tables.marketGrades.rows.length === 8 && sv.tables.marketGrades.of === 9 && sv.files.length === 1 && sv.files[0].by === "t@example.com" && sv.files[0].held.capRate === 8,
    "figures are kept for matched markets only: eight of nine here, with the file, who brought it in and what was kept");
  check(base.services === undefined && JSON.stringify(m1.stats) === JSON.stringify(base.stats) && JSON.stringify(m1.submarkets) === JSON.stringify(base.submarkets), "the firm's own submarkets and quarterly figures are untouched");
  const only = DS.importServiceFile(base, back, map, { pick: new Set(["series:capRate:Market Cap Rates"]) });
  check(Object.keys(DS.servicesOf(only).series).join() === "capRate" && !DS.servicesOf(only).tables.marketGrades, "only the ticked items are brought in");
  const m2 = DS.importServiceFile(m1, { ...back, fileName: "second.xlsx", series: [{ ...back.series[0], markets: { "Las Vegas, NV": back.series[0].markets["Las Vegas"].map(([p, v]) => [p, v + 0.01]) } }], tables: [] }, { [base.submarkets[0].id]: "Las Vegas, NV" });
  check(DS.servicesOf(m2).mapping[base.submarkets[0].id] === "Las Vegas" && DS.servicesOf(m2).files.length === 2 && DS.servicesOf(m2).series.capRate["Las Vegas, NV"].file === "second.xlsx", "a second file that spells a matched market another way does not rename the match; its figures sit beside the first file's");
  const m2b = DS.importServiceFile(m1, sales, DS.suggestMatches(base.submarkets, sales.markets, DS.servicesOf(m1).mapping));
  check(JSON.stringify(DS.servicesOf(m2b).mapping) === JSON.stringify(sv.mapping) && DS.servicesOf(DS.importServiceFile(m1, back, { ...map, [base.submarkets[0].id]: "" })).mapping[base.submarkets[0].id] === "",
    "a file that does not have a matched market leaves that match alone; a match is cleared only by a file that has the market and a person who un-pairs it");
  const m3 = DS.removeServiceFile(m2, "second.xlsx");
  check(JSON.stringify(DS.servicesOf(m3).series) === JSON.stringify(sv.series) && DS.servicesOf(m3).files.length === 1 && Object.keys(DS.servicesOf(DS.removeServiceFile(m3, SD.SAMPLE_SERVICE_FILE)).series).length === 0, "removing a file takes out exactly what it brought in");
  const sl = DS.importServiceFile({ submarkets: subs, stats: [], mapping: null }, sales, { a: "Alpha", c: "Beta, TX" });
  check(DS.servicesOf(sl).tables.sales.rows.length === 2 && DS.servicesOf(sl).tables.sales.of === 3 && DS.serviceSummary(sl).tables[0].label === "Sales comps", "sales comps are held for the matched markets (2 of 3 rows here), ready for the comps screens that follow");

  // ── History only, and the three measures ──
  const lv = map[base.submarkets[0].id], e = sv.series.capRate[lv];
  check(DS.historyRows(e).at(-1)[0] === "2026-Q3" && DS.forecastRows(e).length === 4 && DS.historyRows(e).length + 4 === e.rows.length && DS.historyRows(sv.series.supplyGrowth[lv]).at(-1)[0] === "2025", "a period that had not ended on the \"as of\" date is a forecast: 2026 Q4 onward, and the year 2026 itself");
  const hist = DS.historyRows(e), capCh = hist.slice(4).map(([, v], i) => (v - hist[i][1]) * 100);
  const cap = DS.serviceFigure(m1, base.submarkets[0].id, "exitCapDelta");
  check(near(cap.sd, sd(capCh)) && cap.n === hist.length - 4 && cap.label.startsWith(`${SD.SAMPLE_SERVICE}, ${lv}`) && /, file as of \d+\/\d+\/\d{4}$/.test(cap.label) && cap.years === Math.round(hist.length / 4 * 10) / 10 && cap.sd > 0.3 && cap.sd < 1.5, `exit cap rate: the cap rate less the cap rate a year before, in points (${cap.sd.toFixed(2)} from ${cap.n} yearly changes)`);
  const rg = DS.serviceFigure(m1, base.submarkets[0].id, "rentEscDelta"), rh = DS.historyRows(sv.series.rentGrowth[lv]);
  check(near(rg.sd, sd(rh.map(([, v]) => v * 100))) && rg.n === rh.length && rg.key === "rentGrowth" && !rg.worked, `rent growth: the growth over the year before, as the service gives it (${rg.sd.toFixed(2)} points)`);
  const vc = DS.serviceFigure(m1, base.submarkets[0].id, "vacancyDelta"), sup = DS.historyRows(sv.series.supplyGrowth[lv]), dem = new Map(DS.historyRows(sv.series.demandGrowth[lv]));
  check(near(vc.sd, sd(sup.map(([p, v]) => (v - dem.get(p)) * 100))) && vc.worked && / \(worked out from supply and demand\), file as of \d+\/\d+\/\d{4}$/.test(vc.label) && vc.years === 25, `vacancy: worked out as supply growth less demand growth, and said to be (${vc.sd.toFixed(2)} points)`);
  check(DS.serviceFigure(m1, base.submarkets[8].id, "exitCapDelta") === null && DS.serviceFigure(m1, base.submarkets[0].id, "opexDelta") === null && DS.serviceFigure(base, base.submarkets[0].id, "exitCapDelta") === null, "an unmatched submarket, a factor the service has nothing for, or no service at all: no figure");
  const noRent = DS.importServiceFile(base, { ...back, series: back.series.filter((s) => s.key !== "rentGrowth").concat([{ ...back.series[2], key: "revenueGrowth", title: "Market-RevPAF Growth" }]) }, map);
  check(DS.serviceFigure(noRent, base.submarkets[0].id, "rentEscDelta").key === "revenueGrowth" && /rent and occupancy together/.test(DS.serviceFigure(noRent, base.submarkets[0].id, "rentEscDelta").how), "with no rent growth series, revenue growth stands in, and says it is rent and occupancy together");

  // ── The ladder: the service's market is a rung between the firm's own history and the national series ──
  const v0 = S.volatility(m1, base.submarkets[0].id), r0 = v0.rungs.exitCapDelta;
  check(r0.length === 1 && r0[0].rung === "service" && near(v0.vol.exitCapDelta, cap.sd) && v0.source.exitCapDelta === `${cap.label}, ${cap.years} years` && near(v0.vol.vacancyDelta, vc.sd) && near(v0.vol.rentEscDelta, rg.sd) && v0.vol.rateDelta === PH.nationalFigure(null, "rateDelta").sd,
    "with a flat history of its own, a sample asset takes cap rates, rent growth and vacancy from the service's market (more than ten years, so whole); interest rates still come from the New York Fed");
  const wave = (n, b, a) => Array.from({ length: n }, (_, i) => Math.round((b + a * Math.sin(i) + a * 0.5 * Math.cos(i * 0.37)) * 100) / 100);
  const own = (n) => ({ ...m1, stats: [...m1.stats.filter((x) => x.submarketId !== base.submarkets[0].id), ...wave(n, 6, 0.5).map((c, i) => ({ id: `o${i}`, submarketId: base.submarkets[0].id, quarter: `${2015 + Math.floor(i / 4)}-Q${(i % 4) + 1}`, capRatePct: c }))] });
  const r10 = S.volatility(own(10), base.submarkets[0].id).rungs.exitCapDelta, r44 = S.volatility(own(44), base.submarkets[0].id).rungs.exitCapDelta;
  check(r10.length === 2 && r10[0].rung === "submarket" && near(r10[0].weight, 0.25) && r10[1].rung === "service" && near(r10[1].weight, 0.75) && r44.length === 1 && r44[0].rung === "submarket", "the firm's own history comes first: 2.5 years take a quarter and the service takes the rest; ten years of its own stand alone");
  const v8 = S.volatility(m1, base.submarkets[8].id);
  check(v8.vol.exitCapDelta === 0.5 && v8.rungs.rentEscDelta[0].rung === "national", "an unmatched submarket falls through to the national series and the defaults, as before");

  // ── The sample data service loads by itself ──
  check(SP.SAMPLE_DATA_VERSION >= 29 && DS.servicesOf(f.market).files.length === 1 && Object.values(DS.servicesOf(f.market).mapping).filter(Boolean).length === 9 && f.deals.every((d) => S.volatility(f.market, d.inputs.submarketId).rungs.exitCapDelta[0].rung === "service"),
    "sample data version 29: the sample fund's market holds the made-up service, matched to all nine sample submarkets, and every sample asset's exit cap rate is measured from it");
  check(SD.withSampleService(f.market, { todayISO: TODAY }) === f.market && SD.withSampleService({ submarkets: [], stats: [] }, { todayISO: TODAY }).services === undefined && JSON.stringify(SD.withSampleService(base, { todayISO: TODAY }).services) === JSON.stringify(f.market.services),
    "the load changes nothing where the file is already held or there are no sample submarkets, and it is made by the function the screen calls");
  const page = read("app/page.jsx");
  check(/if \(fromVersion < (29|30|35)\) setComps\(\(c\) => \{ const m = withSampleService\(c\?\.market, \{ todayISO: todayLocalISO\(\) \}\); return m === c\?\.market \? c : \{ \.\.\.c, market: m \}; \}\);/.test(page) && /withSampleService\(nextMarket, \{ todayISO \}\)/.test(read("lib/sampleMarket.js")), "the automatic load has the version 29 step, and a fresh sample fund gets the same");
  check(f.market.services.files[0].service === SD.SAMPLE_SERVICE && /fictional/.test(SD.SAMPLE_SERVICE) && !JSON.stringify(f.market.services).includes("Green Street"), "the sample service is named as made up, and nothing in it claims to be Green Street's");

  // ── The source data export carries the service's figures, worked again from the cells as received ──
  const rows = DS.fullSourceDataRows(m1), pub = PH.sourceDataRows(m1);
  const cell = (ref) => { const m = ref.match(/^([A-Z]+)(\d+)$/); let ci = 0; for (const c of m[1]) ci = ci * 26 + c.charCodeAt(0) - 64; return rows[Number(m[2]) - 1]?.[ci - 1]; };
  const val = (ref) => { const v = cell(ref); return v && typeof v === "object" ? evalF(v.f) : v; };
  const range = (a1, b1) => { const col = a1.match(/[A-Z]+/)[0], out = []; for (let i = Number(a1.match(/\d+/)[0]); i <= Number(b1.match(/\d+/)[0]); i++) { const v = val(`${col}${i}`); if (typeof v === "number") out.push(v); } return out; };
  function evalF(fm) {
    let m;
    if ((m = fm.match(/^STDEV\(([A-Z]+\d+):([A-Z]+\d+)\)$/))) return sd(range(m[1], m[2]));
    if ((m = fm.match(/^COUNT\(([A-Z]+\d+):([A-Z]+\d+)\)$/))) return range(m[1], m[2]).length;
    if ((m = fm.match(/^AVERAGE\(([A-Z0-9,]+)\)$/))) { const xs = m[1].split(",").map(val); return xs.reduce((s, x) => s + x, 0) / xs.length; }
    if ((m = fm.match(/^\(([A-Z]+\d+)-([A-Z]+\d+)\)\*100$/))) return (val(m[1]) - val(m[2])) * 100;
    if ((m = fm.match(/^\(([A-Z]+\d+)\/([A-Z]+\d+)-1\)\*100$/))) return (val(m[1]) / val(m[2]) - 1) * 100;
    if ((m = fm.match(/^([A-Z]+\d+)-([A-Z]+\d+)$/))) return val(m[1]) - val(m[2]);
    if ((m = fm.match(/^([A-Z]+\d+)\*100$/))) return val(m[1]) * 100;
    throw new Error("a formula the test cannot read: " + fm);
  }
  const extra = rows.slice(pub.length), formulas = extra.flatMap((r) => r.filter((v) => v && typeof v === "object"));
  check(JSON.stringify(rows.slice(0, pub.length)) === JSON.stringify(pub) && formulas.length > 1000 && formulas.every((x) => near(evalF(x.f), x.v, 1e-7)), `the file is the public and own history as before, then the service's: every one of its formulas, worked again from the figures as received, gives the app's value (${formulas.length} formulas)`);
  const at = (title) => rows.findIndex((r) => r[0] === title);
  const i0 = at(`${SD.SAMPLE_SERVICE}: ${lv}: Exit cap rate`), sdRow = rows.slice(i0).find((r) => r[0] === "One standard deviation");
  check(i0 > 0 && rows[i0 + 1][1] === SD.SAMPLE_SERVICE_FILE && rows[i0 + 2][1] === "2026-09-30" && hist.every(([p, v], k) => rows[i0 + 5 + k][0] === p && rows[i0 + 5 + k][1] === v) && near(evalF(sdRow[2].f), cap.sd, 1e-9) && near(sdRow[2].v, v0.vol.exitCapDelta, 1e-12),
    "exit cap rate for a matched market: the file, its date, every history figure as received, and a live STDEV equal to the figure on the Return Stress Testing tab");
  const fc = rows.slice(i0).findIndex((r) => r[0] === "Forecast, as received (never measured from)");
  check(fc > 0 && rows[i0 + fc + 1][0] === "2026-Q4" && !/2026-Q4/.test(JSON.stringify(formulas.map((x) => x.f))) && Number(sdRow[2].f.match(/C\d+:C(\d+)/)[1]) < i0 + fc, "the forecast is listed apart, below the history, and no formula reaches into it");
  const iv = at(`${SD.SAMPLE_SERVICE}: ${lv}: Vacancy`);
  check(iv > 0 && /worked out: supply growth less demand growth/.test(rows[iv + 3][1]) && near(evalF(rows.slice(iv).find((r) => r[0] === "One standard deviation")[3].f), vc.sd, 1e-9) && at(`${SD.SAMPLE_SERVICE}: ${map[base.submarkets[8].id]}: Exit cap rate`) === -1, "vacancy shows both series as received and the difference as a formula; an unmatched market is not in the file");
  const grid = await X.readXlsxGrid(await (await X.writeXlsx(rows, { sheetName: "Source data" })).arrayBuffer());
  check(near(Number(grid[rows.indexOf(sdRow)][2]), cap.sd, 1e-9), "the value saved in the Excel file is the same figure");

  // ── Market Data is in the Library; the words; the mockup; nothing licensed in the repository ──
  const lib = T.TAB_GROUPS.at(-1);
  check(lib.label === "Library" && lib.tabs.map((t) => t.id).join() === "documents,reports,market" && !T.TAB_GROUPS[0].tabs.some((t) => t.id === "market") && T.TABS.filter((t) => t.id === "market").length === 1, "Market Data is a tab of the Library, after Documents and Reports, and is no longer in Acquisitions");
  const HW = j(R + "/lib/howItWorks.js").HOW_IT_WORKS, manual = read("docs/USER_MANUAL.md");
  check(HW.dataservice?.manual === "7.86" && HW.dataservice.points.length === 8 && manual.includes(HW.dataservice.short) && HW.dataservice.points.every((p) => manual.includes(p)) && /<HowThisWorks tab="dataservice"/.test(read("components/DataServiceUpload.jsx")) && /### 7\.86 /.test(manual),
    "Upload from a data service has its own How this works note, carried word for word in the manual (§7.86)");
  check(HW.markethistory.points.every((p) => manual.includes(p)) && HW.stressodds.points.every((p) => manual.includes(p)), "the two notes that name the ladder say the data service's rung, as the manual does");
  check(/<DataServiceUpload market=\{market\} setMarket=\{setMarket\} canEdit=\{canEdit\} email=\{email\}[^>]*\/>/.test(read("components/MarketData.jsx")) && /fullSourceDataRows\(market\)/.test(read("components/MarketHistory.jsx")), "the upload is on Market Data, and the source data export is the one with the service's figures");
  check(["A-upload", "B-match", "C-measured", "D-source", "Q-questions"].every((n) => fs.existsSync(path.join(R, `docs/mockups/service_1214_${n}.png`))), "the mockup the user marked up is kept in docs/mockups");
  const tracked = require("child_process").execSync("git ls-files", { cwd: R, encoding: "utf8" }).split("\n");
  check(!tracked.some((n) => /green ?street/i.test(n)) && !tracked.some((n) => /\.xlsx$/i.test(n) && /data-service/i.test(n)), "no data service's file is in the repository: the tests write their own made-up workbook each run");
  const ver = j(R + "/lib/version.js");
  const [maj, min, pat] = ver.APP_VERSION.split(".").map(Number);
  check(maj === 1 && (min > 2 || (min === 2 && pat >= 14)) && JSON.parse(read("package.json")).version === ver.APP_VERSION && /What's in 1\.2\.14/.test(manual), `the version is 1.2.14 or a later patch (${ver.APP_VERSION})`);

  console.log(`data1214: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL the suite stopped:", e.stack || e.message); process.exit(1); });
