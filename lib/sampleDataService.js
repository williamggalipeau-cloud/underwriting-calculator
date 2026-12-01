// 1.2.14: a made-up data service for the sample portfolio, so the upload from
// a data service, its matching and the ladder's service rung can be seen
// without a licence to anything. Every figure here is invented: a steady walk
// around each sample submarket's own latest cap rate, with seeded bumps. It is
// built as a file would be read (the same shape readServiceFile gives) and
// brought in by the function the screen calls (importServiceFile).
// sampleServiceWorkbook() writes the same figures in the wide layout the
// reader understands, for the tests of the reader and the upload.
import { importServiceFile, servicesOf, suggestMatches } from "@/lib/dataService";
import { seriesFor } from "@/lib/market";

const SAMPLE_SM_PREFIX = "sample-sm-"; // lib/sampleMarket.js (not imported: that file imports this one)
export const SAMPLE_SERVICE = "Sample data service (fictional)";
export const SAMPLE_SERVICE_FILE = "sample-data-service-industrial.xlsx";
const lastQuarterEnd = (iso) => { const y = Number(iso.slice(0, 4)), q = Math.floor((Number(iso.slice(5, 7)) - 1) / 3); const yy = q === 0 ? y - 1 : y, qq = q === 0 ? 4 : q; return new Date(Date.UTC(yy, qq * 3, 0)).toISOString().slice(0, 10); };
// A repeatable stream of numbers between -1 and 1 for one name.
function noise(seed) { let a = [...seed].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7); return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 2147483648 - 1; }; }
const r5 = (x) => Math.round(x * 1e5) / 1e5;
const cityOf = (sm) => String(sm.metro || sm.name).split(",")[0].trim();

// The file as read: { service, kind, fileName, asOf, series, tables, other, markets }.
export function sampleServiceParsed(market, { todayISO }) {
  const subs = (market?.submarkets ?? []).filter((s) => String(s.id).startsWith(SAMPLE_SM_PREFIX));
  const asOf = lastQuarterEnd(todayISO), endY = Number(asOf.slice(0, 4)), endQ = Number(asOf.slice(5, 7)) / 3;
  const quarters = [], years = [];
  for (let y = 2005, q = 1; y < endY + 1 || (y === endY + 1 && q <= endQ); q === 4 ? (y++, q = 1) : q++) quarters.push(`${y}-Q${q}`); // four forecast quarters after the last finished one
  for (let y = 2001; y <= endY + 2; y++) years.push(String(y));
  const cap = {}, rent = {}, supply = {}, demand = {}, grades = [];
  const names = [...new Set(subs.map(cityOf))].sort((a, b) => a.localeCompare(b));
  for (const name of names) {
    const sm = subs.find((s) => cityOf(s) === name), latest = seriesFor(market, sm.id).at(-1);
    const base = (Number(latest?.capRatePct) || 6) / 100, n = noise(name);
    let c = base + 0.012, g = 0.03;
    // A walk that is pulled back toward the submarket's own level, with yearly moves of the size real cap rates show.
    cap[name] = quarters.map((p) => { c += 0.006 * n() + 0.06 * (base + 0.004 - c); return [p, r5(Math.max(0.035, c))]; });
    rent[name] = quarters.map((p) => { g = 0.6 * g + 0.4 * 0.03 + 0.06 * n(); return [p, r5(g)]; });
    supply[name] = years.map((p) => [p, r5(0.018 + 0.012 * n())]);
    demand[name] = years.map((p) => [p, r5(0.019 + 0.02 * n())]);
    grades.push([name, ["A-", "B+", "B", "B-"][Math.floor(Math.abs(n()) * 4) % 4], "Stable", "Average"]);
  }
  const s = (key, title, sheet, freq, markets) => ({ key, title, sheet, freq, markets });
  return {
    service: SAMPLE_SERVICE, kind: "history", fileName: SAMPLE_SERVICE_FILE, asOf, asOfAssumed: false,
    series: [s("capRate", "Sample Nominal Cap Rates by Market", "Market Cap Rates", "Q", cap), s("rentGrowth", "Rent Growth YOY", "Industrial - Sector Data", "Q", rent),
      s("supplyGrowth", "Sample Supply Growth", "Industrial - Sector Data", "A", supply), s("demandGrowth", "Sample Demand Growth", "Industrial - Sector Data", "A", demand)],
    tables: [{ sheet: "Industrial Market Grades", title: "Sample Market Grades", header: ["Market", "Grade", "Fiscal Health", "Supply Barriers"], rows: grades }],
    other: [], markets: names,
  };
}

// The sample submarkets get the sample service, matched by name, where the firm holds no file of that name yet.
export function withSampleService(market, { todayISO }) {
  if (!market || servicesOf(market).files.some((f) => f.name === SAMPLE_SERVICE_FILE)) return market;
  const subs = (market.submarkets ?? []).filter((s) => String(s.id).startsWith(SAMPLE_SM_PREFIX));
  if (!subs.length) return market;
  const parsed = sampleServiceParsed(market, { todayISO });
  return importServiceFile(market, parsed, suggestMatches(subs, parsed.markets, servicesOf(market).mapping), { by: "Sample (fictional)", at: todayISO });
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
