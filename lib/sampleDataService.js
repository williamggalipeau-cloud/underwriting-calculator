// 1.2.14: a made-up data service for the sample portfolio, so the upload from
// a data service, its matching and the ladder's service rung can be seen
// without a licence to anything. Every figure here is invented: a steady walk
// around each sample submarket's own latest cap rate, with seeded bumps. It is
// built as a file would be read (the same shape readServiceFile gives) and
// brought in by the function the screen calls (importServiceFile).
// sampleServiceWorkbook() writes the same figures in the wide layout the
// reader understands, for the tests of the reader and the upload.
import { importServiceFile, pruneMapping, removeServiceFile, servicesOf, suggestMatches } from "@/lib/dataService";
import { seriesFor } from "@/lib/market";

const SAMPLE_SM_PREFIX = "sample-sm-"; // lib/sampleMarket.js (not imported: that file imports this one)
export const SAMPLE_SERVICE = "Sample data service (fictional)";
export const SAMPLE_SERVICE_FILE = "sample-data-service-industrial.xlsx";
export const SAMPLE_BY = "Sample (fictional)"; // who the app's own sample load is recorded as
const lastQuarterEnd = (iso) => { const y = Number(iso.slice(0, 4)), q = Math.floor((Number(iso.slice(5, 7)) - 1) / 3); const yy = q === 0 ? y - 1 : y, qq = q === 0 ? 4 : q; return new Date(Date.UTC(yy, qq * 3, 0)).toISOString().slice(0, 10); };
// A repeatable stream of numbers between -1 and 1 for one name.
function noise(seed) { let a = [...seed].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7); return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 2147483648 - 1; }; }
const r5 = (x) => Math.round(x * 1e5) / 1e5;
const cityOf = (sm) => String(sm.metro || sm.name).split(",")[0].trim();
const stateOf = (sm) => String(sm.metro || "").split(",")[1]?.trim() ?? "";
// 1.2.17: the zip code of the sample asset in each sample market (lib/samplePortfolio.js), so the made-up zip table
// finds each sample asset's submarket. tests/node/comps1217.test.cjs fails if a sample asset's zip is not here.
export const SAMPLE_ZIPS = { "Las Vegas": "89119", Kent: "98032", "Long Beach": "90810", "Fort Worth": "76177", Houston: "77003", Everett: "98204", Henderson: "89074", Fontana: "92335", Dallas: "75228" };
const excelDay = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86400000) + 25569; // the day number a spreadsheet keeps for a date
const monthsBack = (iso, m) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - m); return d.toISOString().slice(0, 10); };
const SALE_NAMES = ["Commerce Center", "Trade Park", "Flex Center", "Industrial Court", "Business Park"];
const STREETS = ["Example Pkwy", "Sample Industrial Rd", "Fictional Commerce Way", "Example Trade Ct"];

// 1.3.3.5.2 (open list E21, sample data version 35): a made-up downturn in the made-up history, so a replay of 2008 or
// 2009 on the sample portfolio hurts as a downturn does (before, the sample's 2008 was a random year and cap rates
// fell in some sample markets). Over 2008 to 2011 only: each market's cap rate leaves its end-2007 level, rises 1.2
// points in 2008 and 0.7 more in 2009, then eases back onto its own path through 2010 and 2011; demand growth is up
// to 5 points lower. Every figure outside those years is exactly what it was. Invented, like the rest of the file.
const DOWNTURN_CAP = { 2008: [0.003, 0.006, 0.009, 0.012], 2009: [0.014, 0.016, 0.018, 0.019], 2010: [0.017, 0.015, 0.012, 0.010], 2011: [0.007, 0.005, 0.003, 0.001] };
const DOWNTURN_BACK = { 2010: [0.125, 0.25, 0.375, 0.5], 2011: [0.625, 0.75, 0.875, 1] }; // how much of the market's own path is back, quarter by quarter
const DOWNTURN_DEMAND = { 2008: -0.04, 2009: -0.05, 2010: -0.01 };
function withDownturn(rows) {
  const before = rows.find(([p]) => p === "2007-Q4")?.[1];
  if (before == null) return rows;
  return rows.map(([p, v]) => { const y = Number(p.slice(0, 4)), q = Number(p.slice(6)) - 1, bump = DOWNTURN_CAP[y]?.[q]; if (bump == null) return [p, v]; const w = DOWNTURN_BACK[y]?.[q] ?? 0; return [p, r5(w * v + (1 - w) * before + bump)]; });
}

// The file as read: { service, kind, fileName, asOf, series, tables, other, markets }.
// 1.2.20 (sample data version 31): the markets of the sample pipeline deals, which the firm has no submarket for yet.
// They are in the file kept whole only, so a deal in a new market can pick its figures up (lib/serviceStore.js).
export const SAMPLE_EXTRA_MARKETS = { Boise: { state: "ID", zip: "83705" }, Reno: { state: "NV", zip: "89502" }, Tacoma: { state: "WA", zip: "98421" } };
export function sampleServiceParsed(market, { todayISO, whole = false }) {
  const subs = (market?.submarkets ?? []).filter((s) => String(s.id).startsWith(SAMPLE_SM_PREFIX));
  const asOf = lastQuarterEnd(todayISO), endY = Number(asOf.slice(0, 4)), endQ = Number(asOf.slice(5, 7)) / 3;
  const quarters = [], years = [];
  for (let y = 2005, q = 1; y < endY + 1 || (y === endY + 1 && q <= endQ); q === 4 ? (y++, q = 1) : q++) quarters.push(`${y}-Q${q}`); // four forecast quarters after the last finished one
  for (let y = 2001; y <= endY + 2; y++) years.push(String(y));
  const cap = {}, rent = {}, supply = {}, demand = {}, noi = {}, grades = [], subGrades = [], capSub = [], capZip = [], sales = [], rents = [];
  const local = `${(endQ % 4) + 1}Q${String(endQ === 4 ? endY + 1 : endY).slice(2)}*`; // the quarter under way, as the service heads its local cap rates
  const names = [...new Set([...subs.map(cityOf), ...(whole ? Object.keys(SAMPLE_EXTRA_MARKETS) : [])])].sort((a, b) => a.localeCompare(b));
  for (const name of names) {
    const sm = subs.find((s) => cityOf(s) === name), latest = sm ? seriesFor(market, sm.id).at(-1) : null;
    const base = (Number(latest?.capRatePct) || 6) / 100, n = noise(name);
    let c = base + 0.012, g = 0.03;
    // A walk that is pulled back toward the submarket's own level, with yearly moves of the size real cap rates show.
    cap[name] = withDownturn(quarters.map((p) => { c += 0.006 * n() + 0.06 * (base + 0.004 - c); return [p, r5(Math.max(0.035, c))]; }));
    rent[name] = quarters.map((p) => { g = 0.6 * g + 0.4 * 0.03 + 0.06 * n(); return [p, r5(g)]; });
    supply[name] = years.map((p) => [p, r5(0.018 + 0.012 * n())]);
    demand[name] = years.map((p) => [p, r5(0.019 + 0.02 * n() + (DOWNTURN_DEMAND[p] ?? 0))]);
    // 1.3.3.5.2 (open list S7, sample data version 35): a made-up yearly NOI growth, about 3.5% a year with seeded moves, so a new deal's
    // start "from your firm's Market Data" (lib/dealDefaults.js) can be seen on the sample. Its own stream of numbers: no other figure of the file moves.
    const ng = noise(`${name}:noi`);
    noi[name] = years.map((p) => [p, r5(0.035 + 0.025 * ng())]);
    grades.push([name, ["A-", "B+", "B", "B-"][Math.floor(Math.abs(n()) * 4) % 4], "Stable", "Average", String(names.indexOf(name) + 1)]);
    // 1.2.17: a submarket, its grade, local cap rates, sales and rent comps, all invented around the sample submarket's own latest figures.
    const sub = `${name} Central (fictional)`, zip = SAMPLE_ZIPS[name] ?? SAMPLE_EXTRA_MARKETS[name]?.zip ?? "", st = sm ? stateOf(sm) : SAMPLE_EXTRA_MARKETS[name]?.state ?? "", now = cap[name][quarters.length - 5][1];
    const askRent = Number(latest?.askingRentSmallBayPSF) || Number(latest?.askingRentPSF) || 18;
    subGrades.push([name, sub, ["A", "A-", "B+", "B"][Math.floor(Math.abs(n()) * 4) % 4], String(10 + names.indexOf(name) * 7)]);
    capSub.push([name, sub, r5(now - 0.002)]);
    if (zip) capZip.push([name, sub, zip, r5(now - 0.003)]);
    for (let i = 0; i < 5; i++) {
      const sf = 20000 + Math.round(Math.abs(n()) * 70) * 1000, c = r5(now + 0.004 * n()), psf = Math.round((askRent * 0.72) / c * (1 + 0.06 * n()));
      sales.push([`Example ${name} ${SALE_NAMES[i]}`, `${1200 + i * 310} ${STREETS[i % 4]}`, name, st, zip, "Light Industrial", name, sub, String(sf), "SF", String(excelDay(monthsBack(asOf, 2 + i * 4))), String(Math.round((psf * sf) / 1e4) / 100), String(psf), String(c), "In-Place", "No", "Sample Buyer LLC (fictional)", "Sample Seller LP (fictional)", String(1988 + i * 6), String(r5(0.88 + 0.03 * i)), "Yes"]);
    }
    for (let i = 0; i < 4; i++) {
      const sf = 3000 + Math.round(Math.abs(n()) * 60) * 100;
      rents.push([`${400 + i * 215} ${STREETS[(i + 1) % 4]}`, name, st, zip, name, "Industrial", String(excelDay(monthsBack(asOf, 1 + i * 2))), ["A-", "B+", "B"][i % 3], String(sf * 8), "SF", String(Math.round(askRent * (0.94 + 0.03 * n()) * 100) / 100), String(sf), String([36, 60, 60, 84][i]), String(Math.round((4 + 3 * Math.abs(n())) * 100) / 100), String([1, 2, 2, 3][i]), "1", String(1990 + i * 5), "-"]);
    }
  }
  const s = (key, title, sheet, freq, markets) => ({ key, title, sheet, freq, markets });
  return {
    service: SAMPLE_SERVICE, kind: "history", fileName: SAMPLE_SERVICE_FILE, asOf, asOfAssumed: false,
    series: [s("capRate", "Sample Nominal Cap Rates by Market", "Market Cap Rates", "Q", cap), s("rentGrowth", "Rent Growth YOY", "Industrial - Sector Data", "Q", rent),
      s("supplyGrowth", "Sample Supply Growth", "Industrial - Sector Data", "A", supply), s("demandGrowth", "Sample Demand Growth", "Industrial - Sector Data", "A", demand),
      s("noiGrowth", "Net Operating Income Growth YoY", "Industrial - Sector Data", "A", noi)],
    tables: [{ sheet: "Industrial Market Grades", title: "Sample Market Grades", header: ["Market", "Grade", "Fiscal Health", "Supply Barriers", "Grade Rank"], rows: grades },
      // 1.2.17 (sample data version 30): the comps, grades and local cap rates the comps, leasing and asset screens read (lib/serviceComps.js).
      { sheet: "Industrial Submarket Grades", title: "Sample Submarket Grades", header: ["Market", "Submarket", "Submarket Grade", "Submarket Grade Rank"], rows: subGrades },
      { sheet: "Industrial - Submarket Data", title: "Sample Submarket Nominal Cap Rates", header: ["Market", "Submarket", local], rows: capSub },
      { sheet: "Industrial - Zip Code Data", title: "Sample Zip Code Nominal Cap Rates", header: ["Market", "Submarket", "Zip Code", local], rows: capZip },
      { sheet: "Sales Comps Transactions", title: "Sales Comps Transactions", header: ["Portfolio / Property Name", "Street Address", "City", "State", "Zip Code", "Subsector", "Market", "Submarket", "Size", "Size Type", "Sale Date", "Local Currency Sale Price (M)", "Sale Price Per (in Local Currency)", "Property Cap Rate", "Property Cap Rate Type", "Part of a Portfolio?", "Buyer", "Seller", "Year Built", "Occupancy", "Verified?"], rows: sales },
      { sheet: "Rent Comps Transactions", title: "Rent Comps Transactions", header: ["Street Address", "City", "State", "Zip Code", "Market", "Sector", "Date As Of", "Zip Code Grade", "Size", "Size Type", "Effective Rent* ($/Size Type)", "Avg. Transaction Size", "Avg. Lease Terms (Months)", "Avg. Work Value ($/Size Type)", "Avg. Free Months", "Floors", "Year Built", "Year Renovated"], rows: rents }],
    other: [], markets: names,
  };
}

// The sample submarkets get the sample service, matched by name, where the firm holds no file of that name yet.
export function withSampleService(market, { todayISO }) {
  // 1.2.17: a firm that holds the sample file from before the comps and local cap rates were added gets it again, whole.
  const sv0 = servicesOf(market), heldFile = sv0.files.some((f) => f.name === SAMPLE_SERVICE_FILE);
  // 1.3.3.5.2 (version 35): and a firm that holds it from before the NOI growth series was added.
  const hasNoi = Object.values(sv0.series.noiGrowth ?? {}).some((e) => e?.file === SAMPLE_SERVICE_FILE);
  if (!market || (heldFile && hasNoi && (sv0.tables.sales?.rows ?? []).length > 0 && sv0.tables.sales.file === SAMPLE_SERVICE_FILE)) return market;
  if (heldFile && sv0.tables.sales && sv0.tables.sales.file !== SAMPLE_SERVICE_FILE) return market; // the firm has brought in sales comps of its own: the sample does not replace them
  if (sv0.files.some((f) => f.name !== SAMPLE_SERVICE_FILE)) return market; // 1.2.20: the firm holds a real data service's file: the sample never comes (back) beside it
  const subs = (market.submarkets ?? []).filter((s) => String(s.id).startsWith(SAMPLE_SM_PREFIX));
  if (!subs.length) return market;
  const parsed = sampleServiceParsed(market, { todayISO });
  return importServiceFile(market, parsed, suggestMatches(subs, parsed.markets, servicesOf(market).mapping), { by: SAMPLE_BY, at: todayISO });
}

// The same figures as a workbook in the wide layout: [{ name, rows }] for writeXlsxBook.
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const head = (p) => (p.length === 4 ? Number(p) : `${p.slice(6)}Q${p.slice(2, 4)}`);
export function sampleServiceWorkbook(parsed) {
  const d = parsed.asOf, said = `${MONTH[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}`;
  const block = (se, titleCol = 1) => { const names = Object.keys(se.markets), periods = se.markets[names[0]].map(([p]) => p); const t = []; t[titleCol] = se.title; return [t, ["Market", ...periods.map(head)], ...names.map((nm) => [nm, ...se.markets[nm].map(([, v]) => v)]), []]; };
  const bySheet = {};
  for (const se of parsed.series) (bySheet[se.sheet] ??= [["Industrial"]]).push(...block(se));
  const toc = [["Standardized Downloads"], ["Table of Contents"], ["Property Sector Fundamentals and Valuation"], ["", "Data Series Location", "", "", "", "", "Date Range"], ["Data Series", "Worksheet", "Rows", "Column", "Units", "Time Series", "Start", "End", "Source"],
    ...parsed.series.map((se) => [se.title, se.sheet, "", "", se.key === "capRate" ? "Percent" : "Percent", se.freq === "A" ? "Annual" : "Quarterly", "", "", parsed.service]), [`*As of ${said}`]];
  const g = parsed.tables[0];
  return [{ name: "TOC", rows: toc }, ...Object.entries(bySheet).map(([name, rows]) => ({ name, rows })), { name: g.sheet, rows: [["Industrial"], ["", g.title], g.header, ...g.rows] }];
}

// 1.2.20: the sample service kept whole (public.service_files), with the sample pipeline deals' markets, for a firm
// that holds the sample file and has run the database script. Asked each time the firm's data opens until it is held.
export async function keepSampleServiceWhole(wsId, market, { todayISO }) {
  if (!wsId || !servicesOf(market).files.some((f) => f.name === SAMPLE_SERVICE_FILE)) return { ok: false, reason: "no sample file" };
  const { listServiceFiles, saveServiceFile } = await import("@/lib/serviceStore");
  const held = await listServiceFiles(wsId);
  if (!held.ok) return held;
  if (held.files.some((f) => f.name === SAMPLE_SERVICE_FILE)) return { ok: true, held: true };
  return saveServiceFile(wsId, sampleServiceParsed(market, { todayISO, whole: true }));
}

// 1.2.20: the made-up sample service gives way to a real one. Before a real service's file is brought in, the sample
// file, its figures and its matches are taken out, so no made-up figure sits beside a real one for the same market.
// A market with nothing held would otherwise keep reading the sample's figures under a real-looking name.
export function sampleGivesWay(market, parsed) {
  if (!parsed || parsed.fileName === SAMPLE_SERVICE_FILE || parsed.service === SAMPLE_SERVICE) return market;
  // Only the sample the app loaded by itself: a file a person uploaded under that name is theirs and stays.
  if (!servicesOf(market).files.some((f) => f.name === SAMPLE_SERVICE_FILE && (f.by === SAMPLE_BY || !f.by))) return market;
  return pruneMapping(removeServiceFile(market, SAMPLE_SERVICE_FILE));
}
