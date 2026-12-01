// 1.2.17 (user, 12/1: "this data should help with our stress testing and
// underwriting"; "should also help with leasing comps"): what a paid data
// service's comps, grades and local cap rates say about one asset or deal.
// Everything here READS the tables the upload already keeps for the firm's
// matched markets (lib/dataService.js, market.services.tables) and the
// service's series. Nothing here changes a comp, an assumption, a value or a
// return: the figures are shown beside the firm's own.
//
// The tables are kept as they came (a header row and rows). The column names
// below are Green Street's; another service's reader maps its own to these.
import { forecastRows, historyRows, periodEnd, sameMarket, servicesOf } from "@/lib/dataService";

const low = (s) => String(s ?? "").trim().toLowerCase();
const clean = (s) => String(s ?? "").trim();
const numOf = (v) => { const s = clean(v).replace(/[$,%\s]/g, ""); if (s === "" || s === "-") return NaN; const n = Number(s); return isFinite(n) ? n : NaN; };
// The service writes 5.75% as 0.0575; a figure already in percent is left alone.
const pctOf = (v) => { const n = numOf(v); return !isFinite(n) ? NaN : Math.abs(n) < 1 ? n * 100 : n; };
export const zip5 = (v) => { const s = clean(v).replace(/\.0+$/, "").replace(/-\d{4}$/, ""); return /^\d{3,5}$/.test(s) ? s.padStart(5, "0") : ""; };
// A date cell: Excel's day number (45,000-odd), or a date already written out.
export function dateOf(v) {
  const s = clean(v);
  if (/^\d{4}-\d\d-\d\d/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const n = numOf(s);
  return isFinite(n) && n > 20000 && n < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000).toISOString().slice(0, 10) : "";
}
export const median = (xs) => { const a = xs.filter((x) => isFinite(x)).sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : NaN; };

// A kept table as records: each row an object by column name (lower case), and a reader of several spellings.
function records(t) {
  if (!t?.header) return [];
  const keys = t.header.map(low);
  return t.rows.map((r) => { const o = {}; keys.forEach((k, i) => { if (k) o[k] = r[i]; }); return o; });
}
const pick = (o, ...names) => { for (const n of names) if (o[n] != null && clean(o[n]) !== "") return o[n]; return ""; };

// ── Where the asset or deal is, in the service's terms ──
// place: { submarketId, zip } (an asset's inputs, or a pipeline deal). The
// market is the one the firm matched to the submarket; the service's own
// submarket is found from the zip code in its zip table, so nothing more has
// to be matched by hand.
export function serviceLocation(market, place = {}) {
  const sv = servicesOf(market), name = sv.mapping?.[place.submarketId] || "";
  const zip = zip5(place.zip);
  let submarket = "", zipCapPct = NaN;
  if (zip) {
    const row = records(sv.tables.capByZip).find((r) => zip5(r["zip code"]) === zip && (!name || sameMarket(r.market, name)));
    if (row) { submarket = clean(row.submarket); zipCapPct = pctOf(latestOf(sv.tables.capByZip, row)); }
  }
  return { service: sv.files[0]?.service ?? "", market: name, submarket, zip, zipCapPct };
}
// The figure in a table's last period column (its header is a period such as "4Q26*").
function latestOf(t, rec) {
  const keys = t.header.map(low).filter((k) => /^\dq\d\d\*?$|^(19|20)\d\d\*?$/.test(k));
  return keys.length ? rec[keys.at(-1)] : "";
}
const periodOf = (t) => (t?.header ?? []).map(clean).filter((k) => /^\dQ\d\d\*?$|^(19|20)\d\d\*?$/i.test(k)).at(-1) ?? "";

// ── Sales comps ──
// One record per sale, in plain figures. sf and psf only where the size is in square feet.
export function salesComps(market, { marketName = "", submarket = "", minSF = 0, maxSF = Infinity, since = "" } = {}) {
  const t = servicesOf(market).tables.sales;
  return records(t).map((r) => {
    const sqft = /sf|sq/i.test(clean(r["size type"]) || "sf") ? numOf(r.size) : NaN;
    const priceM = numOf(pick(r, "selected currency sale price ($) (m)", "local currency sale price (m)"));
    const price = isFinite(priceM) ? priceM * 1e6 : NaN;
    const per = numOf(r["sale price per (in local currency)"]);
    return {
      name: clean(r["portfolio / property name"]), address: clean(r["street address"]), city: clean(r.city), state: clean(r.state), zip: zip5(r["zip code"]),
      market: clean(r.market), submarket: clean(r.submarket), subsector: clean(r.subsector), sf: sqft, date: dateOf(r["sale date"]), price,
      psf: isFinite(sqft) && sqft > 0 ? (isFinite(per) && per > 0 && per < 5000 ? per : isFinite(price) ? price / sqft : NaN) : NaN,
      capPct: pctOf(r["property cap rate"]), capType: clean(r["property cap rate type"]), buyer: clean(r.buyer), seller: clean(r.seller),
      yearBuilt: numOf(r["year built"]) || null, occupancyPct: (() => { const n = numOf(r.occupancy); return !isFinite(n) ? NaN : n <= 1.5 ? n * 100 : n; })(),
      portfolio: /^y/i.test(clean(r["part of a portfolio?"])), verified: /^y/i.test(clean(r["verified?"])), submarketGrade: clean(r["submarket grade"]),
    };
  }).filter((c) => c.date && (!marketName || sameMarket(c.market, marketName)) && (!submarket || low(c.submarket) === low(submarket))
    && (!(minSF > 0) || c.sf >= minSF) && (!isFinite(maxSF) || c.sf <= maxSF) && (!since || c.date >= since))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.name.localeCompare(b.name)));
}
export function salesSummary(comps) {
  return { count: comps.length, medianPsf: median(comps.map((c) => c.psf)), withPsf: comps.filter((c) => isFinite(c.psf)).length, medianCapPct: median(comps.map((c) => c.capPct)), withCap: comps.filter((c) => isFinite(c.capPct)).length };
}

// ── Rent comps ──
// The service's rent is its effective rent per square foot a year, as it states it; the term in months; work (tenant improvements) per square foot; free months.
export function rentComps(market, { marketName = "", zip = "" } = {}) {
  const t = servicesOf(market).tables.rents;
  return records(t).map((r) => ({
    address: clean(r["street address"]), city: clean(r.city), state: clean(r.state), zip: zip5(r["zip code"]), market: clean(r.market) === "-" ? "" : clean(r.market),
    asOf: dateOf(r["date as of"]), sf: numOf(r.size), rentPSF: numOf(r["effective rent* ($/size type)"]), dealSF: numOf(r["avg. transaction size"]),
    termMonths: numOf(r["avg. lease terms (months)"]), tiPSF: numOf(r["avg. work value ($/size type)"]), freeMonths: numOf(r["avg. free months"]),
    yearBuilt: numOf(r["year built"]) || null, zipGrade: clean(r["zip code grade"]) === "-" ? "" : clean(r["zip code grade"]),
  })).filter((c) => c.address && isFinite(c.rentPSF) && (!marketName || sameMarket(c.market, marketName)) && (!zip || c.zip === zip5(zip)))
    .sort((a, b) => (a.asOf < b.asOf ? 1 : a.asOf > b.asOf ? -1 : a.address.localeCompare(b.address)));
}
export function rentSummary(comps) {
  return { count: comps.length, medianRentPSF: median(comps.map((c) => c.rentPSF)), medianTermMonths: median(comps.map((c) => c.termMonths)), medianTiPSF: median(comps.map((c) => c.tiPSF)), medianFreeMonths: median(comps.map((c) => c.freeMonths)) };
}
// One line for the Rent Roll: the asset's market rent against the service's median effective rent.
export function rentLine(marketRentPSF, summary) {
  if (!(marketRentPSF > 0) || !(summary?.medianRentPSF > 0)) return "";
  const d = (marketRentPSF / summary.medianRentPSF - 1) * 100, r = Math.round(Math.abs(d));
  return `Market rent $${marketRentPSF.toFixed(2)}/SF, ${r === 0 ? "in line with" : `${r}% ${d > 0 ? "above" : "below"}`} the service's median effective rent ($${summary.medianRentPSF.toFixed(2)}, ${summary.count} lease${summary.count === 1 ? "" : "s"})`;
}

// ── The market view: grades, local cap rates and forecasts beside an asset's own figures ──
// place: { submarketId, zip }; own: { exitCapPct, rentGrowthPct, impliedCapPct }.
export function marketView(market, place = {}, own = {}) {
  const sv = servicesOf(market), loc = serviceLocation(market, place);
  if (!loc.market) return null;
  const inMarket = (r) => sameMarket(r.market, loc.market);
  const mg = records(sv.tables.marketGrades).find(inMarket);
  const sg = loc.submarket ? records(sv.tables.submarketGrades).find((r) => inMarket(r) && low(r.submarket) === low(loc.submarket)) : null;
  const cs = loc.submarket ? records(sv.tables.capBySubmarket).find((r) => inMarket(r) && low(r.submarket) === low(loc.submarket)) : null;
  const entry = (k) => { const mk = sv.series[k]; return mk ? mk[loc.market] ?? mk[Object.keys(mk).find((n) => sameMarket(n, loc.market))] : undefined; };
  const cap = entry("capRate"), capHist = historyRows(cap), capFc = forecastRows(cap);
  const rg = entry("rentGrowth") ?? entry("revenueGrowth"), rgFc = forecastRows(rg);
  // A yearly growth rate from the forecast: the average of the yearly figures it gives (a quarterly series states growth over the year before).
  const avg = (rows) => (rows.length ? rows.reduce((t, [, v]) => t + v, 0) / rows.length : NaN);
  const view = {
    service: cap?.service ?? sv.files[0]?.service ?? "", market: loc.market, submarket: loc.submarket, zip: loc.zip,
    marketGrade: mg ? { grade: clean(pick(mg, "grade", "market grade")), rank: numOf(pick(mg, "grade rank")) || null, of: records(sv.tables.marketGrades).length ? sv.tables.marketGrades.of ?? null : null } : null,
    submarketGrade: sg ? { grade: clean(pick(sg, "submarket grade", "grade")), rank: numOf(pick(sg, "submarket grade rank")) || null } : null,
    cap: {
      marketPct: capHist.length ? capHist.at(-1)[1] * 100 : NaN, marketAsOf: capHist.length ? periodEnd(capHist.at(-1)[0]) : "",
      submarketPct: cs ? pctOf(latestOf(sv.tables.capBySubmarket, cs)) : NaN, zipPct: loc.zipCapPct, localPeriod: periodOf(sv.tables.capByZip) || periodOf(sv.tables.capBySubmarket),
    },
    forecast: {
      rentGrowthPct: rgFc.length ? avg(rgFc) * 100 : NaN, rentThrough: rgFc.length ? periodEnd(rgFc.at(-1)[0]) : "",
      capPct: capFc.length ? capFc.at(-1)[1] * 100 : NaN, capThrough: capFc.length ? periodEnd(capFc.at(-1)[0]) : "",
    },
    own: { exitCapPct: Number(own.exitCapPct) || NaN, rentGrowthPct: isFinite(Number(own.rentGrowthPct)) ? Number(own.rentGrowthPct) : NaN, impliedCapPct: Number(own.impliedCapPct) || NaN },
  };
  const g = view.own.rentGrowthPct - view.forecast.rentGrowthPct;
  view.note = isFinite(g) && Math.abs(g) >= 0.05 ? `Your plan grows rent ${Math.abs(g).toFixed(1)} points a year ${g > 0 ? "faster" : "slower"} than the service's forecast` : isFinite(g) ? "Your plan's rent growth is in line with the service's forecast" : "";
  view.has = !!(view.marketGrade || view.submarketGrade || isFinite(view.cap.marketPct) || isFinite(view.cap.submarketPct) || isFinite(view.cap.zipPct) || isFinite(view.forecast.rentGrowthPct));
  return view;
}
// What the firm holds from the service for these screens: so each card can say plainly what is missing.
export function heldFor(market) {
  const t = servicesOf(market).tables;
  return { sales: (t.sales?.rows ?? []).length, rents: (t.rents?.rows ?? []).length, marketGrades: (t.marketGrades?.rows ?? []).length, submarketGrades: (t.submarketGrades?.rows ?? []).length, capBySubmarket: (t.capBySubmarket?.rows ?? []).length, capByZip: (t.capByZip?.rows ?? []).length };
}

// ── 1.2.20: an exit cap rate below the market's, and where a borrowed figure comes from ──
// A plan that sells at a lower cap rate than the market shows today is counting on prices rising. Amber when the
// exit cap rate is below the service's market cap rate; red when it is more than `redPts` points below.
export const EXIT_CAP_RED_PTS = 0.5;
export function exitCapCheck(market, place = {}, exitCapPct, { redPts = EXIT_CAP_RED_PTS } = {}) {
  const exit = Number(exitCapPct), v = marketView(market, place, { exitCapPct });
  if (!v || !isFinite(v.cap.marketPct) || !(exit > 0)) return null;
  const gap = v.cap.marketPct - exit; // above zero: the exit is below the market
  const level = gap > redPts + 1e-9 ? "red" : gap > 1e-9 ? "amber" : "ok";
  return {
    exitPct: exit, marketPct: v.cap.marketPct, market: v.market, gap, level, redPts, service: v.service, asOf: v.cap.marketAsOf, source: sourceLine(v.service, v.cap.marketAsOf),
    text: level === "ok" ? "" : `Exit cap rate ${exit.toFixed(2)}% is ${gap.toFixed(2)} points below the market's ${v.cap.marketPct.toFixed(2)}% (${v.market}).`,
  };
}
// Every asset that can be checked, the furthest below the market first.
export function exitCapRows(market, deals, { redPts = EXIT_CAP_RED_PTS } = {}) {
  return (deals ?? []).map((d) => ({ id: d.id, name: d.inputs?.propertyName ?? "", c: exitCapCheck(market, { submarketId: d.inputs?.submarketId, zip: d.inputs?.zip }, d.inputs?.exitCapRatePct, { redPts }) }))
    .filter((x) => x.c).map(({ id, name, c }) => ({ id, name, ...c })).sort((a, b) => b.gap - a.gap);
}
// "Green Street, as of 11/23/2026": the service and the date of its file, beside every figure borrowed from it.
export function sourceLine(service, asOf) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(asOf ?? ""));
  return `${service || "Data service"}${m ? `, as of ${Number(m[2])}/${Number(m[3])}/${m[1]}` : ""}`;
}
// The source of whatever the firm holds from a data service: the newest file's date.
export function serviceSource(market) {
  const files = servicesOf(market).files;
  if (!files.length) return "";
  const newest = files.map((f) => f.asOf ?? "").sort().at(-1);
  return sourceLine(files[0].service, newest);
}
export function exitCapXlsxRows(x) {
  if (!x?.rows?.length) return [];
  return [[`Exit cap rate against the market (amber below the market, red more than ${x.redPts} points below) · ${x.source}`, "Exit cap rate (%)", "Market cap rate (%)", "Market", "Points below", "Level"],
    ...x.rows.map((r) => [r.name, r.exitPct, r.marketPct, r.market, r.gap, r.level === "ok" ? "" : r.level]), []];
}
