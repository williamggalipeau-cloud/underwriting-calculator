// 1.2.14 (user, 12/1): market data from a paid data service, uploaded at
// Market Data. "since this the app is going to be licensed to different firms
// that may use different paid data sources, we should be able to pull from
// all the sources you listed"; then, with Green Street's files in hand:
// "Let's upload every one of these to the Market Data tab." Green Street
// first: its real layout was read from the user's files on 12/1 (which stay
// outside the repository; everything here is tested on made-up figures in
// the same layout). Other services get their own reader when a firm supplies
// a real export: a layout is never guessed.
//
// Green Street's files come in two shapes:
//   - "Standardized Downloads": a TOC sheet (with an "as of" date) and data
//     sheets that are WIDE: under a title, a header row that starts "Market"
//     and then one column per period ("1Q05", "2026", "4Q26*") or per
//     attribute (Grade, Submarket, Zip Code), one row per market, a blank
//     row, then the next title. Figures are fractions (0.0725 is 7.25%).
//   - tables downloaded from its screens: Sales Comps Transactions, Rent
//     Comps Transactions, Grade Metrics: a "Date Download:" line, a header
//     row, one row per record.
// What is kept: only the markets the firm has matched to its own submarkets
// (and the service's averages), in the firm's own data. Licensed figures
// never ship with the app and no other firm sees them.
import { readXlsxSheets } from "@/lib/xlsx";
import { sourceDataRows, stdev } from "@/lib/publicHistory";

export const SERVICE = "Green Street";
const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const low = (s) => clean(s).toLowerCase();

// ── Periods ──
// "1Q05" → "2005-Q1"; "2026" → "2026"; a trailing * (an estimate) is dropped.
export function periodKey(h) {
  const s = clean(h).replace(/\*$/, "");
  let m = s.match(/^([1-4])Q(\d\d)$/);
  if (m) return `20${m[2]}-Q${m[1]}`;
  m = s.match(/^((?:19|20)\d\d)(?:\.0)?$/);
  return m ? m[1] : null;
}
export const periodEnd = (p) => (p.length === 4 ? `${p}-12-31` : new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(6)) * 3, 0)).toISOString().slice(0, 10));
const periodNo = (p) => (p.length === 4 ? Number(p) : Number(p.slice(0, 4)) * 4 + Number(p.slice(6)) - 1);
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
// "November 23, 2026" (inside a longer line) → "2026-11-23".
export function dateIn(text) {
  const m = clean(text).match(/([A-Z][a-z]+) (\d{1,2}), ((?:19|20)\d\d)/);
  const mo = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  return mo < 0 ? "" : `${m[3]}-${String(mo + 1).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}`;
}

// ── The series the app knows what to do with ──
// [key, a test of the block's title, words for the screen]. A quarter-on-quarter series is never taken for a yearly one.
export const SERIES = [
  ["capRate", /nominal cap rate/i, "Cap rates"],
  ["rentGrowth", /^(green street )?rent growth( yoy)?$/i, "Rent growth"],
  ["revenueGrowth", /market-revpaf growth( yoy)?$/i, "Revenue growth (rent and occupancy together)"],
  ["supplyGrowth", /supply growth( yoy)?$/i, "Supply growth"],
  ["demandGrowth", /demand growth( yoy)?$/i, "Demand growth"],
  ["priceIndex", /cppi|commercial property price ind/i, "Property price index"],
  ["noiGrowth", /net operating income growth( yoy)?$/i, "NOI growth"],
];
const seriesKeyOf = (title) => (/qoq/i.test(title) ? null : SERIES.find(([, re]) => re.test(clean(title)))?.[0] ?? null);
const FURTHER = "Further forecast scenarios";
export const seriesWords = (key) => SERIES.find(([k]) => k === key)?.[2] ?? key;

// ── Reading a file ──
// { service, kind, fileName, asOf, series: [{ key, title, sheet, freq, markets: { name: [[period, value]] } }],
//   tables: [{ sheet, title, header, rows }], other: [titles not brought in], markets: [names] }
// kind: "history" (a Standardized Download), "sales", "rents", "grades", or null when the file is not recognised.
// today: used as the "as of" date when the file states none (so its forecast years are still kept apart).
export async function readServiceFile(buf, fileName = "", { today = "" } = {}) {
  const out = { service: SERVICE, kind: null, fileName, asOf: "", asOfAssumed: false, series: [], tables: [], other: [], markets: [] };
  const seen = new Set(), names = new Set();
  let sheetNow = "", pending = "", block = null, standardized = false, long = null, tocSource = "";
  const close = () => {
    if (!block) return;
    if (block.series) out.series.push(block.series);
    else if (block.table.rows.length) out.tables.push(block.table);
    block = null;
  };
  await readXlsxSheets(buf, (sheet, n, cells) => {
    if (sheet !== sheetNow) { close(); sheetNow = sheet; pending = ""; long = null; }
    const a = clean(cells[0]), rest = cells.slice(1).map(clean).filter(Boolean);
    if (n <= 3 && /^standardized downloads$/i.test(a)) standardized = true;
    if (/as of/i.test(a) && dateIn(a)) out.asOf ||= dateIn(a);
    if (/^date download/i.test(a)) out.asOf ||= dateIn(a);
    // The tables downloaded from the service's screens: a header row, then one row per record.
    if (/^(sales comps transactions|rent comps transactions|grade metrics)$/i.test(sheet)) {
      if (!long) { if (cells.filter((c) => clean(c)).length >= 6) { long = { sheet, title: sheet, header: cells.map(clean), rows: [] }; out.tables.push(long); } return; }
      if (cells.some((c) => clean(c))) long.rows.push(cells.map((c) => (typeof c === "string" ? c.trim() : c)));
      return;
    }
    if (/^toc$/i.test(sheet)) {
      // The contents sheet names each series' source in its last column: the service's own name is the part after any "/".
      const src = clean(cells[8]);
      if (!tocSource && src && !/^source$/i.test(src) && clean(cells[1])) tocSource = clean(src.split("/").at(-1));
      return;
    }
    if (/methodology/i.test(sheet)) return;
    if (low(a) === "market" && rest.length) {
      close();
      // A forecast file repeats each series per scenario ("Rent Growth YOY - Exceptionally Strong Growth"):
      // the baseline is the one brought in, and the sheet is left at the first other scenario.
      const full = pending || sheet, sc = full.match(/^(.*?)\s+-\s+([^-]+)$/), title = sc ? sc[1] : full, scenario = sc ? sc[2] : "";
      const key = seriesKeyOf(title), header = cells.map(clean);
      const periods = header.map((h, i) => ({ i, p: i ? periodKey(h) : null })).filter((x) => x.p);
      const again = seen.has(low(title)) || (scenario && !/^baseline$/i.test(scenario));
      seen.add(low(title));
      if (periods.length >= 4) {
        if (again) { if (!out.other.includes(FURTHER)) out.other.push(FURTHER); return false; }
        if (!key) { out.other.push(title); block = { skip: true, table: { rows: [] } }; return; }
        block = { periods, series: { key, title, sheet, freq: periods[0].p.length === 4 ? "A" : "Q", markets: {} } };
      } else block = { table: { sheet, title, header, rows: [] } };
      pending = "";
      return;
    }
    if (block && a) {
      if (block.skip) return;
      if (block.series) {
        const rows = block.periods.map(({ i, p }) => [p, cells[i] === "" || cells[i] == null ? null : Number(cells[i])]).filter(([, v]) => v != null && Number.isFinite(v));
        if (rows.length) { block.series.markets[a] = rows; names.add(a); }
      } else block.table.rows.push(cells.map(clean));
      return;
    }
    if (!a) close();
    // A title sits on its own line above its header, in whichever column the sheet uses.
    const t = rest.find((x) => x.length > 3 && !/^(year|month)$/i.test(x));
    if (t && !block) pending = t;
  });
  close();
  out.markets = [...names].sort((x, y) => x.localeCompare(y));
  const sheetOf = (re) => out.tables.find((t) => re.test(t.sheet));
  out.kind = sheetOf(/^sales comps/i) ? "sales" : sheetOf(/^rent comps/i) ? "rents" : sheetOf(/^grade metrics$/i) ? "grades" : standardized && (out.series.length || out.tables.length) ? "history" : null;
  if (!out.kind) return out;
  out.service = tocSource || (/green ?street/i.test(fileName) ? SERVICE : "Data service");
  if (!out.asOf && today) { out.asOf = today; out.asOfAssumed = true; }
  // The markets a table names (so a file of comps or grades can be matched too).
  for (const t of out.tables) { const mi = t.header.findIndex((h) => low(h) === "market"); if (mi >= 0) for (const r of t.rows) if (clean(r[mi])) names.add(clean(r[mi])); }
  out.markets = [...names].sort((x, y) => x.localeCompare(y));
  return out;
}

// What a file holds, in words for the screen: [{ id, label, detail, kind: "history"|"forecast"|"table"|"other", years }].
export function describeFile(parsed) {
  const items = [];
  const asOf = parsed.asOf || "9999-12-31";
  for (const s of parsed.series) {
    const any = Object.values(s.markets)[0] ?? [], hist = any.filter(([p]) => periodEnd(p) <= asOf), fc = any.length - hist.length;
    const years = s.freq === "A" ? hist.length : Math.round(hist.length / 4);
    items.push({ id: `series:${s.key}:${s.sheet}`, key: s.key, kind: "history", label: seriesWords(s.key), years,
      detail: `${Object.keys(s.markets).length} markets · ${s.freq === "A" ? "yearly" : "every quarter"}, ${hist[0]?.[0].slice(0, 4) ?? ""} to ${hist.at(-1)?.[0].slice(0, 4) ?? ""}${fc ? ` · and ${fc} forecast ${s.freq === "A" ? "years" : "quarters"}, kept apart` : ""}` });
  }
  for (const t of parsed.tables) items.push({ id: `table:${t.sheet}:${t.title}`, kind: "table", label: tableWords(t), detail: `${t.rows.length.toLocaleString("en-US")} rows` });
  for (const o of parsed.other) items.push({ id: `other:${o}`, kind: "other", label: o, detail: "Recognised; not brought in" });
  return items;
}
const tableKind = (t) => (/^sales comps/i.test(t.sheet) ? "sales" : /^rent comps/i.test(t.sheet) ? "rents" : /grade/i.test(`${t.sheet} ${t.title}`) ? (t.header.some((h) => low(h) === "submarket") ? "submarketGrades" : "marketGrades")
  : t.header.some((h) => low(h) === "zip code") ? "capByZip" : t.header.some((h) => low(h) === "submarket") ? "capBySubmarket" : "other");
const tableWords = (t) => ({ sales: "Sales comps", rents: "Rent comps", marketGrades: "Market grades", submarketGrades: "Submarket grades", capByZip: "Cap rates by zip code", capBySubmarket: "Cap rates by submarket", other: t.title })[tableKind(t)];

// One market under two spellings: the service writes "Las Vegas" in one file and "Las Vegas, NV" in another,
// "Dallas / Fort Worth" and "Dallas/Fort Worth, TX". The same place when the names agree once the state and the
// spacing are set aside, and the states do not disagree ("Albany, GA" is not "Albany, NY").
const split = (m) => { const x = clean(m).match(/^(.*?),\s*([A-Z]{2})$/); return { base: low(x ? x[1] : m).replace(/\s*\/\s*/g, "/"), state: x ? x[2] : "" }; };
export function sameMarket(a, b) { const x = split(a), y = split(b); return x.base === y.base && (!x.state || !y.state || x.state === y.state); }

// ── Matching the firm's submarkets to the service's markets ──
// Suggested by name (the submarket's metro or name against the service's market names); a choice made before is kept.
export function suggestMatches(submarkets, serviceMarkets, remembered = {}) {
  const pool = serviceMarkets.filter((m) => !/average/i.test(m));
  const parts = (m) => split(m).base.split(/\s*[/-]\s*/).map((x) => x.trim()).filter((x) => x.length > 2);
  const out = {};
  for (const sm of submarkets) {
    const before = remembered[sm.id] && pool.find((m) => sameMarket(m, remembered[sm.id]));
    if (before) { out[sm.id] = before; continue; }
    const metro = low(sm.metro), city = low(String(sm.metro ?? "").split(",")[0]), name = low(sm.name);
    const hit = pool.find((m) => low(m) === metro) ?? (metro ? pool.find((m) => sameMarket(m, sm.metro)) : null) ?? (city.length > 2 ? pool.find((m) => parts(m).includes(city) && sameMarket(m.replace(/^.*?(,\s*[A-Z]{2})?$/, `${city}$1`), sm.metro || city)) : null) ?? pool.find((m) => parts(m).some((x) => x.length > 3 && name.startsWith(x)));
    out[sm.id] = hit ?? "";
  }
  return out;
}

// ── Bringing a file in ──
// Kept in market.services: { mapping: { submarketId: service market }, files: [...], series: { key: { market: { rows, asOf, file } } },
//   tables: { kind: { asOf, file, header, rows } } }. Only matched markets (and the service's averages) are kept.
export const EMPTY_SERVICES = Object.freeze({ mapping: {}, files: [], series: {}, tables: {} });
export const servicesOf = (market) => ({ ...EMPTY_SERVICES, ...(market?.services ?? {}) });
export function importServiceFile(market, parsed, mapping, { by = "", at = "", pick = null } = {}) {
  const sv = servicesOf(market), map = { ...sv.mapping };
  // A pairing is changed only by a file that could have matched it: a file without that market leaves the match alone,
  // and a second spelling of the same place does not rename it.
  for (const [id, name] of Object.entries(mapping)) {
    const had = map[id];
    if (name) { if (!(had && sameMarket(had, name))) map[id] = name; }
    else if (!had || parsed.markets.some((m) => sameMarket(m, had))) map[id] = "";
  }
  const wanted = new Set(Object.values(map).filter(Boolean));
  const keep = (name) => /average/i.test(name) || [...wanted].some((w) => sameMarket(w, name));
  const series = { ...sv.series }, tables = { ...sv.tables }, held = {};
  for (const s of parsed.series) {
    if (pick && !pick.has(`series:${s.key}:${s.sheet}`)) continue;
    const mk = { ...(series[s.key] ?? {}) };
    let n = 0;
    for (const [name, rows] of Object.entries(s.markets)) if (keep(name)) { mk[name] = { rows, freq: s.freq, asOf: parsed.asOf, file: parsed.fileName, title: s.title, service: parsed.service }; n++; }
    if (n) { series[s.key] = mk; held[s.key] = n; }
  }
  for (const t of parsed.tables) {
    if (pick && !pick.has(`table:${t.sheet}:${t.title}`)) continue;
    const kind = tableKind(t), mi = t.header.findIndex((h) => low(h) === "market");
    if (kind === "other") continue;
    const rows = mi < 0 ? t.rows : t.rows.filter((r) => keep(clean(r[mi])));
    tables[kind] = { asOf: parsed.asOf, file: parsed.fileName, header: t.header, rows, of: t.rows.length };
    held[kind] = rows.length;
  }
  const file = { name: parsed.fileName, service: parsed.service, kind: parsed.kind, asOf: parsed.asOf, by, at, held };
  return { ...market, services: { mapping: map, files: [...sv.files.filter((f) => f.name !== parsed.fileName), file], series, tables } };
}
// 1.2.20: a match is kept only while some file held has figures for that market. After a file is removed, a submarket
// matched to a market nothing holds any more is shown as not matched, not as matched to nothing.
export function pruneMapping(market) {
  const sv = servicesOf(market);
  const names = new Set();
  for (const mk of Object.values(sv.series)) for (const n of Object.keys(mk)) names.add(n);
  for (const t of Object.values(sv.tables)) { const mi = (t.header ?? []).findIndex((h) => low(h) === "market"); if (mi >= 0) for (const r of t.rows ?? []) names.add(clean(r[mi])); }
  const held = [...names];
  const stale = Object.entries(sv.mapping).filter(([, n]) => n && !held.some((h) => sameMarket(h, n)));
  if (!stale.length) return market;
  const drop = new Set(stale.map(([id]) => id));
  return { ...market, services: { ...sv, mapping: Object.fromEntries(Object.entries(sv.mapping).filter(([id]) => !drop.has(id))) } };
}
export function removeServiceFile(market, fileName) {
  const sv = servicesOf(market);
  const series = Object.fromEntries(Object.entries(sv.series).map(([k, mk]) => [k, Object.fromEntries(Object.entries(mk).filter(([, v]) => v.file !== fileName))]).filter(([, mk]) => Object.keys(mk).length));
  const tables = Object.fromEntries(Object.entries(sv.tables).filter(([, t]) => t.file !== fileName));
  return { ...market, services: { ...sv, files: sv.files.filter((f) => f.name !== fileName), series, tables } };
}

// ── What the Return Stress Testing odds measure from it ──
// History only: a period that had not ended on the file's "as of" date is a forecast and is never measured from.
export function historyRows(entry) { return entry ? entry.rows.filter(([p]) => periodEnd(p) <= (entry.asOf || "9999-12-31")) : []; }
export function forecastRows(entry) { return entry ? entry.rows.filter(([p]) => periodEnd(p) > (entry.asOf || "9999-12-31")) : []; }
const pct = (v) => v * 100; // the service writes 7.25% as 0.0725
// The yearly changes one factor is measured from, for one service market: { changes: [{ period, change }], years, how }.
export function serviceChanges(market, name, factor) {
  const sv = servicesOf(market);
  const s = (k) => { const mk = sv.series[k]; if (!mk) return undefined; return mk[name] ?? mk[Object.keys(mk).find((n) => sameMarket(n, name))]; };
  const years = (rows, freq) => (freq === "A" ? rows.length : rows.length / 4);
  if (factor === "exitCapDelta") {
    const e = s("capRate"); if (!e) return null;
    const rows = historyRows(e), by = new Map(rows.map(([p, v]) => [periodNo(p), v])), step = e.freq === "A" ? 1 : 4;
    return { entry: e, key: "capRate", how: "the cap rate less the cap rate a year before", years: years(rows, e.freq), changes: rows.filter(([p]) => by.has(periodNo(p) - step)).map(([p, v]) => ({ period: p, change: pct(v - by.get(periodNo(p) - step)) })) };
  }
  if (factor === "rentEscDelta") {
    const key = s("rentGrowth") ? "rentGrowth" : s("revenueGrowth") ? "revenueGrowth" : null; if (!key) return null;
    const e = s(key), rows = historyRows(e);
    return { entry: e, key, how: key === "rentGrowth" ? "rent growth over the year before" : "revenue growth over the year before (rent and occupancy together)", years: years(rows, e.freq), changes: rows.map(([p, v]) => ({ period: p, change: pct(v) })) };
  }
  if (factor === "vacancyDelta") {
    const sup = s("supplyGrowth"), dem = s("demandGrowth"); if (!sup || !dem || sup.freq !== dem.freq) return null;
    const d = new Map(historyRows(dem)), rows = historyRows(sup).filter(([p]) => d.has(p));
    return { entry: sup, key: "supplyGrowth", worked: true, how: "worked out: supply growth less demand growth, as a stand-in for the year's change in vacancy", years: years(rows, sup.freq), changes: rows.map(([p, v]) => ({ period: p, change: pct(v - d.get(p)) })) };
  }
  return null;
}
// The rung of the ladder: { sd, n, years, label, name, worked } for an asset's submarket, or null.
export function serviceFigure(market, submarketId, factor) {
  const name = servicesOf(market).mapping[submarketId];
  if (!name) return null;
  const c = serviceChanges(market, name, factor);
  if (!c || c.changes.length < 3) return null;
  const sd = stdev(c.changes.map((x) => x.change));
  if (!(sd > 0)) return null;
  return { sd, n: c.changes.length, years: Math.round(c.years * 10) / 10, name, key: c.key, worked: !!c.worked, how: c.how, asOf: c.entry.asOf, file: c.entry.file, service: c.entry.service ?? SERVICE, label: `${c.entry.service ?? SERVICE}, ${name}${c.worked ? " (worked out from supply and demand)" : ""}${c.entry.asOf ? `, file as of ${Number(c.entry.asOf.slice(5, 7))}/${Number(c.entry.asOf.slice(8, 10))}/${c.entry.asOf.slice(0, 4)}` : ""}` }; // 1.2.20: with the file's date
}

// ── The card on Market Data ──
export function serviceSummary(market) {
  const sv = servicesOf(market), names = [...new Set(Object.values(sv.mapping).filter(Boolean))];
  const series = Object.entries(sv.series).map(([key, mk]) => ({ key, label: seriesWords(key), markets: Object.keys(mk).filter((n) => !/average/i.test(n)).length, asOf: Object.values(mk)[0]?.asOf ?? "" }));
  const tables = Object.entries(sv.tables).map(([kind, t]) => ({ kind, label: tableWords({ sheet: kind === "sales" ? "sales comps" : kind === "rents" ? "rent comps" : "", title: "", header: kind === "marketGrades" ? ["Market", "Grade"] : kind === "submarketGrades" ? ["Market", "Submarket", "Grade"] : kind === "capByZip" ? ["Market", "Submarket", "Zip Code"] : ["Market", "Submarket"] }), rows: t.rows.length, of: t.of, asOf: t.asOf }));
  return { files: sv.files, mapping: sv.mapping, markets: names, series, tables };
}

// ── The source data export, with the service's figures ──
// One file (user, 12/1: "Make it simple"): the public history and the firm's own (lib/publicHistory.js), then, for each
// market matched to a data service, the figures as received and the working down to each standard deviation as live formulas.
const FACTOR_WORDS = { exitCapDelta: "Exit cap rate", rentEscDelta: "Rent growth", vacancyDelta: "Vacancy" };
export function fullSourceDataRows(market) {
  const rows = sourceDataRows(market), sv = servicesOf(market);
  const names = [...new Set(Object.values(sv.mapping).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  for (const name of names) for (const factor of Object.keys(FACTOR_WORDS)) {
    const c = serviceChanges(market, name, factor);
    if (!c || c.changes.length < 2) continue;
    const e = c.entry, step = e.freq === "A" ? 1 : 4;
    rows.push([`${e.service ?? SERVICE}: ${name}: ${FACTOR_WORDS[factor]}`], ["File", e.file], ["As of", e.asOf], ["Measured from", c.how]);
    if (factor === "vacancyDelta") {
      const dem = new Map(historyRows(sv.series.demandGrowth[Object.keys(sv.series.demandGrowth).find((n) => sameMarket(n, name))]));
      rows.push(["Period", "Supply growth, as received", "Demand growth, as received", "Supply less demand (pts)"]);
      const first = rows.length + 1;
      for (const [p, v] of historyRows(e).filter(([q]) => dem.has(q))) { const i = rows.length + 1; rows.push([p, v, dem.get(p), { f: `(B${i}-C${i})*100`, v: (v - dem.get(p)) * 100 }]); }
      rows.push(["One standard deviation", "", "", { f: `STDEV(D${first}:D${rows.length})`, v: stdev(c.changes.map((x) => x.change)) }], []);
    } else {
      const cap = factor === "exitCapDelta";
      rows.push(["Period", "As received", cap ? "Yearly change (pts)" : "Growth (%)"]);
      const first = rows.length + 1, hist = historyRows(e), at = new Map(hist.map(([p], k) => [periodNo(p), first + k]));
      hist.forEach(([p, v], k) => {
        const i = first + k, back = at.get(periodNo(p) - step);
        rows.push([p, v, cap ? (back ? { f: `(B${i}-B${back})*100`, v: (v - hist[back - first][1]) * 100 } : "") : { f: `B${i}*100`, v: v * 100 }]);
      });
      rows.push(["One standard deviation", "", { f: `STDEV(C${first}:C${rows.length})`, v: stdev(c.changes.map((x) => x.change)) }]);
      const fc = forecastRows(e);
      if (fc.length) rows.push(["Forecast, as received (never measured from)"], ...fc.map(([p, v]) => [p, v]));
      rows.push([]);
    }
  }
  return rows;
}

// ── 1.3.3.5.1: a new deal's starting NOI growth, from the firm's own market data ──
// The user, 12/4: "use the green street data to assess the average NOI growth across the industrial market."
// The average of the yearly NOI growth the firm's uploaded files show (history only, the last `years` years), for the
// deal's own market when it is matched and held, else the service's average line, else the mean of every market held.
// Nothing is kept in the code: the figure is worked from the latest upload each time, and comes with its source.
// → { pct, years, name, asOf, file, service, label } or null when the firm has no NOI growth figures.
export function marketNoiGrowth(market, submarketId = null, { years = 10 } = {}) {
  const sv = servicesOf(market), mk = sv.series.noiGrowth;
  if (!mk || !Object.keys(mk).length) return null;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const recent = (e) => { const rows = historyRows(e).filter(([, v]) => Number.isFinite(v)); return rows.slice(-(e.freq === "A" ? years : years * 4)); };
  const names = Object.keys(mk), mapped = submarketId ? sv.mapping[submarketId] : null;
  const own = mapped ? names.find((n) => sameMarket(n, mapped)) : null;
  const avg = names.find((n) => /average/i.test(n));
  const pick = own ?? avg ?? null;
  const used = pick ? [pick] : names;
  const sets = used.map((n) => recent(mk[n])).filter((r) => r.length);
  if (!sets.length) return null;
  const e = mk[used[0]];
  const pctNow = Math.round(mean(sets.map((r) => mean(r.map(([, v]) => pct(v))))) * 10) / 10;
  const span = Math.round((sets[0].length / (e.freq === "A" ? 1 : 4)) * 10) / 10;
  const name = pick ?? `average of ${names.length} markets`;
  const service = e.service ?? SERVICE;
  return { pct: pctNow, years: span, name, own: !!own, asOf: e.asOf, file: e.file, service, label: `${service}, ${name}: average NOI growth over ${span} year${span === 1 ? "" : "s"}${e.asOf ? `, as of ${e.asOf}` : ""}` };
}
