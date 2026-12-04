// 1.2.17 (user, 12/1: "yes to all 6" on docs/mockups/comps_1217_*): comps, grades and local cap rates from the firm's data service,
// shown beside the firm's own figures. Made-up sample figures only; no licensed figure is in the repository.
//   A. The readers: cells as the service writes them (day numbers, fractions, text) become plain figures.
//   B. Where an asset is in the service's terms: the matched market, and the submarket found from its zip code.
//   C. Sales comps and rent comps for a market, their medians re-worked by hand, and the Rent Roll's line.
//   D. The market view beside each sample asset: grades, local cap rates, forecasts against the plan's own figures (tie-out).
//   E. Nothing changes: no assumption, comp or valuation moves; the sample data loads by itself (version 30); the wiring.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 1e-6) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SC = j(R + "/lib/serviceComps.js"), DS = j(R + "/lib/dataService.js"), SD = j(R + "/lib/sampleDataService.js"), SP = j(R + "/lib/samplePortfolio.js"), CM = j(R + "/lib/comps.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const T = "2026-12-01";
const f = buildSampleFund({ todayISO: T }), market = f.market, sv = DS.servicesOf(market);
const med = (xs) => { const a = [...xs].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };

// ── A. The readers ──
check(SC.dateOf("46234") === "2026-07-31" && SC.dateOf("46234.5") === "2026-07-31" && SC.dateOf("2026-03-09") === "2026-03-09" && SC.dateOf("3/9/2026") === "2026-03-09" && SC.dateOf("") === "" && SC.dateOf("abc") === "", "a date cell: a spreadsheet's day number or a written date");
check(SC.zip5("6103") === "06103" && SC.zip5("89119") === "89119" && SC.zip5("89119-1234") === "89119" && SC.zip5("89119.0") === "89119" && SC.zip5("") === "" && SC.zip5("N/A") === "", "a zip code keeps its leading zero");
check(SC.median([3, 1, 2]) === 2 && SC.median([4, 1, 2, 3]) === 2.5 && Number.isNaN(SC.median([NaN])) && SC.median([NaN, 5]) === 5, "the median, leaving out what is not a figure");
{
  // A hand-made table in the service's columns, with its ways of writing a figure.
  const m = { submarkets: [{ id: "s1", name: "Testville" }], services: { mapping: { s1: "Testville" }, files: [{ name: "f.xlsx", service: "Test service" }], series: {}, tables: {
    sales: { asOf: "2026-09-30", file: "f.xlsx", header: ["Portfolio / Property Name", "Zip Code", "Market", "Submarket", "Size", "Size Type", "Sale Date", "Local Currency Sale Price (M)", "Sale Price Per (in Local Currency)", "Property Cap Rate", "Occupancy", "Part of a Portfolio?", "Verified?"],
      rows: [["A", "6103", "Testville", "North", "50000", "SF", "46234", "10.5", "210", "0.0575", "0.95", "No", "Yes"], ["B", "06103", "Testville, TS", "South", "20000", "SF", "46000", "3", "", "6.1", "1", "Yes", "No"], ["C", "06103", "Elsewhere", "North", "1", "SF", "46000", "1", "", "", "", "No", "No"], ["D", "06103", "Testville", "North", "12", "Acres", "45900", "", "", "", "", "No", "No"], ["E", "", "Testville", "", "100", "SF", "", "1", "", "", "", "No", "No"]] },
    rents: { asOf: "2026-09-30", file: "f.xlsx", header: ["Street Address", "City", "Zip Code", "Market", "Date As Of", "Size", "Effective Rent* ($/Size Type)", "Avg. Transaction Size", "Avg. Lease Terms (Months)", "Avg. Work Value ($/Size Type)", "Avg. Free Months"],
      rows: [["1 A St", "Testville", "6103", "Testville", "46200", "40000", "12.5", "5000", "60", "-", "2"], ["2 B St", "Testville", "06103", "Testville", "46100", "30000", "14.5", "4000", "36", "6", "-"], ["3 C St", "Other", "99999", "-", "46100", "30000", "20", "4000", "36", "6", "1"], ["", "", "", "Testville", "", "", "", "", "", "", ""]] },
  } } };
  const s = SC.salesComps(m, { marketName: "Testville" });
  check(same(s.map((c) => c.name), ["A", "B", "D"]) && s[0].date === "2026-07-31" && s[0].zip === "06103" && s[0].price === 10500000 && s[0].psf === 210 && near(s[0].capPct, 5.75) && near(s[0].occupancyPct, 95) && s[0].verified && !s[0].portfolio,
    "sales: this market's rows (two spellings of it), newest first; a price in millions, a cap rate and an occupancy written as fractions");
  check(near(s[1].psf, 150) && near(s[1].capPct, 6.1) && near(s[1].occupancyPct, 100) && s[1].portfolio && Number.isNaN(s[2].sf) && Number.isNaN(s[2].psf), "a price per square foot is worked out when the file leaves it blank; a figure already in percent is left alone; a size in acres has no square feet");
  check(same(SC.salesComps(m, { marketName: "Testville", submarket: "north" }).map((c) => c.name), ["A", "D"]) && same(SC.salesComps(m, { marketName: "Testville", minSF: 30000, maxSF: 60000 }).map((c) => c.name), ["A"]) && same(SC.salesComps(m, { marketName: "Testville", since: "2025-10-01" }).map((c) => c.name), ["A", "B"]) && SC.salesComps(m, { marketName: "Nowhere" }).length === 0, "sales can be narrowed to a submarket, a size range and a date");
  const sum = SC.salesSummary(s);
  check(sum.count === 3 && sum.medianPsf === 180 && sum.withPsf === 2 && near(sum.medianCapPct, 5.925) && sum.withCap === 2, "the summary: the count, and the medians of the sales that state a price or a cap rate");
  const r = SC.rentComps(m, { marketName: "Testville" }), rs = SC.rentSummary(r);
  check(same(r.map((c) => c.address), ["1 A St", "2 B St"]) && r[0].asOf === SC.dateOf("46200") && Number.isNaN(r[0].tiPSF) && Number.isNaN(r[1].freeMonths) && rs.count === 2 && rs.medianRentPSF === 13.5 && rs.medianTermMonths === 48 && rs.medianTiPSF === 6 && rs.medianFreeMonths === 2, "rent comps: this market's leases, a dash read as no figure, the medians of what is stated");
  check(SC.rentLine(15, rs) === "Market rent $15.00/SF, 11% above the service's median effective rent ($13.50, 2 leases)" && SC.rentLine(12.15, rs) === "Market rent $12.15/SF, 10% below the service's median effective rent ($13.50, 2 leases)" && SC.rentLine(13.5, rs).includes("in line with") && SC.rentLine(0, rs) === "" && SC.rentLine(15, SC.rentSummary([])) === "", "the Rent Roll's line, in words, and nothing when either figure is missing");
  check(same(SC.heldFor(m), { sales: 5, rents: 4, marketGrades: 0, submarketGrades: 0, capBySubmarket: 0, capByZip: 0 }) && SC.marketView(m, { submarketId: "s1" }, {}).has === false && SC.marketView(m, { submarketId: "zz" }, {}) === null, "what is held is counted; with no grades, cap rates or forecasts there is no market view, and none for an unmatched submarket");
}

// ── B. Where each sample asset is ──
check(f.deals.length === 9 && f.deals.every((d) => SD.SAMPLE_ZIPS[d.inputs.city] === d.inputs.zip), "tie-out: the made-up zip table holds each sample asset's own zip code");
for (const d of f.deals) {
  const loc = SC.serviceLocation(market, { submarketId: d.inputs.submarketId, zip: d.inputs.zip });
  check(loc.market === sv.mapping[d.inputs.submarketId] && loc.market === d.inputs.city && loc.submarket === `${d.inputs.city} Central (fictional)` && loc.zip === d.inputs.zip && loc.zipCapPct > 3 && loc.zipCapPct < 10 && loc.service === SD.SAMPLE_SERVICE, `${d.inputs.propertyName}: its market is the one matched to its submarket, and its submarket is found from its zip code`);
}
check(SC.serviceLocation(market, { submarketId: f.deals[0].inputs.submarketId, zip: "00000" }).submarket === "" && SC.serviceLocation(market, { submarketId: "none", zip: f.deals[0].inputs.zip }).market === "", "a zip code the service does not list finds no submarket; an unmatched submarket has no market");

// ── C. The sample comps ──
check(same(SC.heldFor(market), { sales: 45, rents: 36, marketGrades: 9, submarketGrades: 9, capBySubmarket: 9, capByZip: 9 }), "the sample service holds five sales and four leases a market, and a grade and local cap rates for each of the nine");
for (const d of f.deals) {
  const name = d.inputs.city, sales = SC.salesComps(market, { marketName: name }), sum = SC.salesSummary(sales), raw = sv.tables.sales.rows.filter((r) => r[6] === name);
  check(sales.length === 5 && raw.length === 5 && sales.every((c) => c.name.startsWith("Example ") && c.date && c.date <= sv.tables.sales.asOf && c.sf >= 20000 && c.psf > 0 && c.capPct > 3 && c.capPct < 10 && near(c.price, c.psf * c.sf, 5001)) && near(sum.medianPsf, med(raw.map((r) => Number(r[12])))) && near(sum.medianCapPct, med(raw.map((r) => Number(r[13]) * 100))) && sales.every((c, i) => !i || sales[i - 1].date >= c.date),
    `${name}: five made-up sales, newest first, each price the price per square foot times the size; the medians are the file's own figures re-worked`);
  const rents = SC.rentComps(market, { marketName: name }), rs = SC.rentSummary(rents), rr = sv.tables.rents.rows.filter((r) => r[4] === name);
  check(rents.length === 4 && near(rs.medianRentPSF, med(rr.map((r) => Number(r[10])))) && rs.medianTermMonths === 60 && rs.medianFreeMonths === 2 && rents.every((c) => c.rentPSF > 0 && c.zip === d.inputs.zip), `${name}: four made-up leases; the median effective rent is the file's own figures re-worked`);
}
// ── D. The market view (the tie-out with each asset's own plan) ──
for (const d of f.deals) {
  const own = { exitCapPct: d.inputs.exitCapRatePct, rentGrowthPct: d.inputs.annualRentEscalationPct };
  const v = SC.marketView(market, { submarketId: d.inputs.submarketId, zip: d.inputs.zip }, own);
  const cap = sv.series.capRate[d.inputs.city], hist = DS.historyRows(cap), fc = DS.forecastRows(cap), rfc = DS.forecastRows(sv.series.rentGrowth[d.inputs.city]);
  const mg = sv.tables.marketGrades.rows.find((r) => r[0] === d.inputs.city), sg = sv.tables.submarketGrades.rows.find((r) => r[0] === d.inputs.city);
  check(v.has && v.own.exitCapPct === d.inputs.exitCapRatePct && v.own.rentGrowthPct === d.inputs.annualRentEscalationPct && near(v.cap.marketPct, hist.at(-1)[1] * 100) && near(v.cap.submarketPct, v.cap.marketPct - 0.2, 1e-3) && near(v.cap.zipPct, v.cap.marketPct - 0.3, 1e-3) && v.marketGrade.grade === mg[1] && v.marketGrade.rank === Number(mg[4]) && v.marketGrade.of === 9 && v.submarketGrade.grade === sg[2],
    `${d.inputs.propertyName}: the plan's own exit cap rate and rent growth beside the service's latest history, local cap rates and grades`);
  const g = d.inputs.annualRentEscalationPct - (rfc.reduce((t, [, x]) => t + x, 0) / rfc.length) * 100;
  check(near(v.forecast.capPct, fc.at(-1)[1] * 100) && near(v.forecast.rentGrowthPct, (rfc.reduce((t, [, x]) => t + x, 0) / rfc.length) * 100) && fc.every(([p]) => DS.periodEnd(p) > cap.asOf) && (Math.abs(g) < 0.05 ? /in line/.test(v.note) : v.note === `Your plan grows rent ${Math.abs(g).toFixed(1)} points a year ${g > 0 ? "faster" : "slower"} than the service's forecast`),
    `${d.inputs.propertyName}: the forecast is only periods after the file's date, averaged for rent growth; the note states the gap to the plan`);
}

// ── E. Nothing changes; the load; the wiring ──
{
  const before = JSON.stringify(f.deals.map((d) => d.inputs)), mk = JSON.stringify(market);
  for (const d of f.deals) { SC.marketView(market, { submarketId: d.inputs.submarketId, zip: d.inputs.zip }, {}); SC.salesComps(market, { marketName: d.inputs.city }); SC.rentComps(market, { marketName: d.inputs.city }); }
  check(JSON.stringify(f.deals.map((d) => d.inputs)) === before && JSON.stringify(market) === mk, "reading the comps and the market view changes no asset and nothing held");
  // A firm holding the 1.2.14 sample file (grades only) gets the file again, whole; a firm with sales comps of its own keeps them.
  const old = { ...market, services: { ...sv, tables: { marketGrades: sv.tables.marketGrades } } };
  const up = SD.withSampleService(old, { todayISO: T });
  check(same(SC.heldFor(up), SC.heldFor(market)) && DS.servicesOf(up).files.length === 1 && SD.withSampleService(up, { todayISO: T }) === up && SP.SAMPLE_DATA_VERSION >= 30, "sample data version 30: a firm holding the earlier sample file gets the comps and local cap rates, once");
  const mine = { ...market, services: { ...sv, tables: { ...sv.tables, sales: { ...sv.tables.sales, file: "my-own.xlsx" } } } };
  check(SD.withSampleService(mine, { todayISO: T }) === mine, "a firm that has brought in sales comps of its own keeps them");
  // 1.3.3.5.2 (open list S7): the same step now runs below version 35 (the sample file gained an NOI growth series).
  check(/if \(fromVersion < (30|35)\) setComps\(\(c\) => \{ const m = withSampleService\(/.test(read("app/page.jsx")), "the load step runs for a firm below version 30 (35 since the NOI growth series)");
  // A sale copied into the deal's own comps.
  const c = SC.salesComps(market, { marketName: "Las Vegas" })[0];
  const SCx = read("components/ServiceComps.jsx");
  const made = CM.makeComp({ name: c.name, city: c.city, state: c.state, submarket: c.submarket, saleDate: c.date, price: Math.round(c.price), sf: c.sf, pricePSF: c.psf, capRate: Number(c.capPct.toFixed(2)), source: SD.SAMPLE_SERVICE });
  check(made.source === SD.SAMPLE_SERVICE && made.pricePSF === c.psf && made.saleDate === c.date && near(made.capRate, c.capPct, 0.006) && !("source" in CM.makeComp({ name: "x" })) && /export const compFromSale/.test(SCx), "a sale copied into the deal's comps keeps its figures and says where it came from; a comp typed by hand carries no source");
  check(/testid="service-sales"/.test(SCx) && /testid="service-rents"/.test(SCx) && /testid="service-view"/.test(SCx) && /<ServiceSalesComps market=\{market\}/.test(read("components/Research.jsx")) && /<ServiceRentComps market=\{market\}/.test(read("components/Leasing.jsx")) && /<ServiceMarketView market=\{market\}/.test(read("components/AssetSummary.jsx")) && /serviceLine=\{serviceRentLineFor\(/.test(read("app/page.jsx")) && /data-testid="service-rent-line"/.test(read("components/UnitRoll.jsx")),
    "the cards are on the Comps tab, Active Leasing and Asset Summary, and the line is on the Rent Roll");
  const lib = read("lib/serviceComps.js");
  check(!/setComps|onUpdate|localStorage|fetch\(/.test(lib) && !/Green Street/.test(SCx), "the reader only reads, and the screen names the service from the file, never by a fixed name");
  const man = read("docs/USER_MANUAL.md");
  check(/What's in 1\.2\.17/.test(man) && /lib\/serviceComps\.js/.test(man), "the manual has the release");
  const ver = j(R + "/lib/version.js"), patch = Number(ver.APP_VERSION.split(".")[2]);
  check((/^1\.2\.\d+$/.test(ver.APP_VERSION) ? patch >= 17 : /^1\.([3-9]|\d\d)\.\d+(\.\d+)*$/.test(ver.APP_VERSION)) && JSON.parse(read("package.json")).version === ver.APP_VERSION, "the version is 1.2.17 or later, the same in both places");
}
console.log(`comps1217: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
