// 1.2.13 (user, 12/1: "Let's grab whatever free and public data we can";
// "Can we save a snapshot of whatever data we ... bring into the stress test
// so we can reconcile the app calculations to the source data?" ... "Make it
// simple."). Public history for the Return Stress Testing odds:
//   - a snapshot that ships with the app (lib/publicHistoryData.js): the last
//     published figure of each finished quarter, as received;
//   - the overnight rates refresh by themselves from the New York Fed when a
//     quarter has finished since; what a refresh brings in is kept with the
//     firm's Market Data (market.publicHistory.refreshes) and never replaces
//     a figure already held;
//   - one standard deviation per factor, measured from the yearly change at
//     each quarter end (the rule Market Data history already used);
//   - one Excel file with the figures as received and the working, as live
//     formulas, down to each standard deviation.
import { PUBLIC_HISTORY } from "@/lib/publicHistoryData";
import { quarterLabel, seriesFor } from "@/lib/market";

export const SNAPSHOT = { takenAt: PUBLIC_HISTORY.takenAt, through: PUBLIC_HISTORY.through };
export const quarterOf = (d) => `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;
const qn = (q) => Number(q.slice(0, 4)) * 4 + Number(q.slice(6)) - 1;
const qFromN = (n) => `${Math.floor(n / 4)}-Q${(n % 4) + 1}`;
export function lastFinishedQuarter(todayISO) {
  const y = Number(todayISO.slice(0, 4)), q = Math.floor((Number(todayISO.slice(5, 7)) - 1) / 3);
  return q === 0 ? `${y - 1}-Q4` : `${y}-Q${q}`;
}
const quarterStart = (q) => `${q.slice(0, 4)}-${String((Number(q.slice(6)) - 1) * 3 + 1).padStart(2, "0")}-01`;
const quarterEnd = (q) => { const y = Number(q.slice(0, 4)), m = Number(q.slice(6)) * 3; return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
// The sample standard deviation (n − 1), as Excel's STDEV.
export const stdev = (xs) => { if (xs.length < 2) return null; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };

// ── The series in use: the shipped snapshot, plus what a refresh added ──
// Each row is [date, figure]; `fetched[i]` is the day row i was brought in.
export function publicSeries(market = null) {
  const added = {};
  for (const r of market?.publicHistory?.refreshes ?? []) for (const [id, rows] of Object.entries(r.rows ?? {})) for (const row of rows) {
    const q = quarterOf(row[0]);
    if (!added[id]?.[q]) (added[id] ??= {})[q] = { row, takenAt: r.takenAt }; // the first figure held for a quarter stays
  }
  return PUBLIC_HISTORY.series.map((s) => {
    const have = new Set(s.rows.map((r) => quarterOf(r[0])));
    const extra = Object.keys(added[s.id] ?? {}).filter((q) => !have.has(q)).sort((a, b) => qn(a) - qn(b)).map((q) => added[s.id][q]);
    return { ...s, rows: [...s.rows, ...extra.map((x) => x.row)], fetched: [...s.rows.map(() => PUBLIC_HISTORY.takenAt), ...extra.map((x) => x.takenAt)] };
  });
}
export const seriesById = (market, id) => publicSeries(market).find((s) => s.id === id) ?? null;
// The day of the newest figures in use (the shipped snapshot, or a later refresh).
export function snapshotInUse(market = null) {
  const r = (market?.publicHistory?.refreshes ?? []).map((x) => x.takenAt).filter((d) => d > PUBLIC_HISTORY.takenAt).sort();
  return { takenAt: r.at(-1) ?? PUBLIC_HISTORY.takenAt, shipped: PUBLIC_HISTORY.takenAt, refreshes: r.length };
}

// ── Yearly change at each quarter end ──
// kind "bp": the difference of two rates, in basis points; "pct": the % change of an index.
export function yearlyChanges(rows, kind) {
  const by = new Map(rows.map((r) => [qn(quarterOf(r[0])), r]));
  const out = [];
  for (const n of [...by.keys()].sort((a, b) => a - b)) {
    const to = by.get(n), from = by.get(n - 4);
    if (from && from[1]) out.push({ quarter: qFromN(n), from, to, change: kind === "bp" ? (to[1] - from[1]) * 100 : (to[1] / from[1] - 1) * 100 });
  }
  return out;
}

// ── One standard deviation per factor, from the public series ──
// A factor measured from several series takes the plain average of their
// yearly changes, over the quarters every one of them has.
export const NATIONAL = {
  rateDelta: { series: ["effr"], kind: "bp", unit: "bp", label: "New York Fed, fed funds" },
  constructionDelta: { series: ["warehouse"], kind: "pct", unit: "%", label: "Bureau of Labor Statistics, warehouse construction cost" },
  opexDelta: { series: ["insurance", "janitorial", "managers", "power", "cpi"], kind: "pct", unit: "%", label: "Bureau of Labor Statistics, five operating cost indexes" },
  rentEscDelta: { series: ["rents"], kind: "pct", unit: "pts", label: "Bureau of Labor Statistics, industrial rents (a rough national series)" },
};
export function nationalFigure(market, factor) {
  const def = NATIONAL[factor];
  if (!def) return null;
  const all = publicSeries(market), members = def.series.map((id) => all.find((s) => s.id === id));
  if (members.some((s) => !s)) return null;
  const per = members.map((s) => new Map(yearlyChanges(s.rows, def.kind).map((c) => [c.quarter, c.change])));
  const quarters = [...per[0].keys()].filter((q) => per.every((m) => m.has(q)));
  const changes = quarters.map((q) => ({ quarter: q, change: per.reduce((s, m) => s + m.get(q), 0) / per.length }));
  const sd = stdev(changes.map((c) => c.change));
  if (!(sd > 0) || changes.length < 3) return null;
  const years = Math.round((changes.length + 4) / 4);
  return { factor, sd, changes, n: changes.length, years, from: quarters[0], to: quarters.at(-1), label: def.label, unit: def.unit, series: def.series };
}
export const nationalFigures = (market) => Object.fromEntries(Object.keys(NATIONAL).map((k) => [k, nationalFigure(market, k)]));

// ── Rates refresh by themselves ──
// The quarters finished since the newest figure held, for the two rate series.
const REFRESHED = { effr: "unsecured/effr", sofr: "secured/sofr" };
export function refreshDue(market, todayISO) {
  const last = lastFinishedQuarter(todayISO), due = {};
  for (const s of publicSeries(market)) if (REFRESHED[s.id] && s.rows.length) {
    const have = qn(quarterOf(s.rows.at(-1)[0]));
    if (qn(last) > have) due[s.id] = Array.from({ length: qn(last) - have }, (_, i) => qFromN(have + 1 + i));
  }
  return Object.keys(due).length ? due : null;
}
async function nyFedJSON(url, timeoutMs = 8000) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), timeoutMs);
  try { const res = await fetch(url, { signal: ctrl.signal }); if (!res.ok) throw new Error(`The New York Fed answered ${res.status}`); return await res.json(); } finally { clearTimeout(t); }
}
// What a refresh would add: { takenAt, source, rows: { effr: [[date, rate]], sofr: [...] } }, or null when
// nothing is due or nothing came back. It never throws: with no connection the figures held are used.
export async function fetchRefresh(market, todayISO, getJSON = nyFedJSON) {
  const due = refreshDue(market, todayISO);
  if (!due) return null;
  const rows = {};
  for (const [id, quarters] of Object.entries(due)) {
    try {
      const d = await getJSON(`https://markets.newyorkfed.org/api/rates/${REFRESHED[id]}/search.json?startDate=${quarterStart(quarters[0])}&endDate=${quarterEnd(quarters.at(-1))}`);
      const byQ = {};
      for (const r of d?.refRates ?? []) if (r.percentRate != null && quarters.includes(quarterOf(r.effectiveDate))) { const q = quarterOf(r.effectiveDate); if (!byQ[q] || r.effectiveDate > byQ[q][0]) byQ[q] = [r.effectiveDate, r.percentRate]; }
      // Only whole runs from the first quarter due: a gap would make a yearly change skip a quarter.
      const got = [];
      for (const q of quarters) { if (!byQ[q]) break; got.push(byQ[q]); }
      if (got.length) rows[id] = got;
    } catch { /* the figures held are used */ }
  }
  return Object.keys(rows).length ? { takenAt: todayISO, source: "Federal Reserve Bank of New York", rows } : null;
}
export const withRefresh = (market, refresh) => (refresh ? { ...market, publicHistory: { ...(market.publicHistory ?? {}), refreshes: [...(market.publicHistory?.refreshes ?? []), refresh] } } : market);

// ── The card on Market Data ──
const span = (s) => `${quarterLabel(quarterOf(s.rows[0][0]))} to ${quarterLabel(quarterOf(s.rows.at(-1)[0]))}`;
export function historySummary(market) {
  const all = publicSeries(market), figs = nationalFigures(market);
  const groups = [
    { id: "rate", label: "Overnight interest rate", ids: ["effr", "sofr"], factor: "rateDelta" },
    { id: "construction", label: "Warehouse construction cost", ids: ["warehouse"], factor: "constructionDelta" },
    { id: "opex", label: "Operating costs", ids: NATIONAL.opexDelta.series, factor: "opexDelta" },
    { id: "rents", label: "Industrial rents, national", ids: ["rents"], factor: "rentEscDelta", rough: true },
  ].map((g) => {
    const members = g.ids.map((id) => all.find((s) => s.id === id)).filter(Boolean);
    return { ...g, loaded: members.length === g.ids.length, members, from: g.id === "rate" ? "Federal Reserve Bank of New York" : "Bureau of Labor Statistics", source: members[0]?.source ?? "", detail: members.length > 2 ? `${members.length} indexes (${members.map((s) => s.label.toLowerCase()).join(", ")}), all of them from ${quarterLabel(members.map((s) => quarterOf(s.rows[0][0])).sort((x, y) => qn(x) - qn(y)).at(-1))}` : members.map((s) => `${s.what}, ${span(s)}`).join("; "), figure: figs[g.factor] };
  });
  const own = (market?.submarkets ?? []).map((sm) => ({ id: sm.id, name: sm.name, quarters: seriesFor(market, sm.id).length })).filter((x) => x.quarters);
  return { groups, public: all.length, own, ownYears: own.length ? Math.max(...own.map((x) => x.quarters)) / 4 : 0, snapshot: snapshotInUse(market) };
}

const FACTOR_WORDS = { rateDelta: "Interest rate", constructionDelta: "Construction overrun", opexDelta: "Opex overrun", rentEscDelta: "Rent growth" };
// ── One Excel file: the figures as received, and the working ──
// Cells of the shape { f, v } are written as live formulas with their value.
const LOCAL_KEYS = [["vacancyPct", "Vacancy (%)", "bp0"], ["askingRentSmallBayPSF", "Small-bay asking rent ($/SF/yr)", "pct"], ["askingRentPSF", "Asking rent ($/SF/yr)", "pct"], ["capRatePct", "Market cap rate (%)", "bp0"]];
const col = (i) => { let s = ""; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
export function sourceDataRows(market) {
  const all = publicSeries(market), snap = snapshotInUse(market), figs = nationalFigures(market);
  const rows = [["Baywise source data: history for stress testing"], ["Snapshot taken", snap.takenAt], ["Shipped with the app", snap.shipped], ["How it is measured", "The yearly change at each quarter end; one standard deviation is STDEV of those changes."], []];
  rows.push(["Factor", "One standard deviation", "Unit", "Yearly changes", "From", "To", "Measured from"]);
  const summary = Object.keys(NATIONAL).filter((k) => figs[k]).map((k) => ({ k, at: rows.push([FACTOR_WORDS[k], "", NATIONAL[k].unit, "", quarterLabel(figs[k].from), quarterLabel(figs[k].to), NATIONAL[k].label]) - 1 }));
  rows.push([]);
  const changeCol = {}; // series id → { first, last, col } of its yearly change cells
  for (const s of all) {
    const kind = s.unit === "%" ? "bp" : "pct";
    rows.push([s.label], ["What it is", s.what + (s.code ? ` (${s.code})` : "")], ["Source", s.source], ["Address", s.address], ["Kept", s.basis], ["Date", "As received", kind === "bp" ? "Yearly change (bp)" : "Yearly change (%)", "Quarter", "Brought in"]);
    const first = rows.length, byQ = new Map(s.rows.map((r, i) => [qn(quarterOf(r[0])), i]));
    s.rows.forEach((r, i) => {
      const n = qn(quarterOf(r[0])), back = byQ.get(n - 4), here = first + i + 1, there = back != null ? first + back + 1 : null;
      const change = back != null ? (kind === "bp" ? (r[1] - s.rows[back][1]) * 100 : (r[1] / s.rows[back][1] - 1) * 100) : "";
      rows.push([r[0], r[1], there ? { f: kind === "bp" ? `(B${here}-B${there})*100` : `(B${here}/B${there}-1)*100`, v: change } : "", quarterLabel(quarterOf(r[0])), s.fetched[i]]);
    });
    changeCol[s.id] = { first: first + 1, last: rows.length, byQuarter: new Map(s.rows.map((r, i) => [quarterOf(r[0]), first + i + 1])) };
    rows.push([]);
  }
  // A factor measured from several series: their average, quarter by quarter.
  for (const k of Object.keys(NATIONAL)) if (figs[k] && NATIONAL[k].series.length > 1) {
    rows.push([`${FACTOR_WORDS[k]}: the average of ${NATIONAL[k].series.length} yearly changes`], ["Quarter", "Average yearly change (%)"]);
    const first = rows.length + 1;
    for (const c of figs[k].changes) rows.push([quarterLabel(c.quarter), { f: `AVERAGE(${NATIONAL[k].series.map((id) => `C${changeCol[id].byQuarter.get(c.quarter)}`).join(",")})`, v: c.change }]);
    changeCol[`avg:${k}`] = { first, last: rows.length, col: "B" };
    rows.push([]);
  }
  for (const { k, at } of summary) {
    const multi = NATIONAL[k].series.length > 1, c = multi ? changeCol[`avg:${k}`] : changeCol[NATIONAL[k].series[0]];
    const range = `${multi ? "B" : "C"}${c.first}:${multi ? "B" : "C"}${c.last}`;
    rows[at][1] = { f: `STDEV(${range})`, v: figs[k].sd };
    rows[at][3] = { f: `COUNT(${range})`, v: figs[k].n };
  }
  // The firm's own history, as it stands in Market Data.
  for (const sm of market?.submarkets ?? []) {
    const ser = seriesFor(market, sm.id);
    if (!ser.length) continue;
    rows.push([`Your history: ${sm.name}`], ["Quarter", ...LOCAL_KEYS.flatMap(([, l, kind]) => [l, kind === "pct" ? "Yearly change (%)" : "Yearly change (pts)"]), "Source", "Source date"]);
    const first = rows.length, byQ = new Map(ser.map((x, i) => [qn(x.quarter), i]));
    ser.forEach((x, i) => {
      const back = byQ.get(qn(x.quarter) - 4), here = first + i + 1, there = back != null ? first + back + 1 : null;
      rows.push([quarterLabel(x.quarter), ...LOCAL_KEYS.flatMap(([key, , kind], j) => {
        const c = col(1 + j * 2), a = x[key], b = back != null ? ser[back][key] : null;
        const ok = there && a != null && b != null && (kind !== "pct" || b);
        return [a ?? "", ok ? { f: kind === "pct" ? `(${c}${here}/${c}${there}-1)*100` : `${c}${here}-${c}${there}`, v: kind === "pct" ? (a / b - 1) * 100 : a - b } : ""];
      }), x.source ?? "", x.sourceDate ?? ""]);
    });
    const last = rows.length;
    rows.push(["One standard deviation", ...LOCAL_KEYS.flatMap(([key, , kind], j) => {
      const xs = ser.map((x) => { const back = byQ.get(qn(x.quarter) - 4); const a = x[key], b = back != null ? ser[back][key] : null; return back != null && a != null && b != null && (kind !== "pct" || b) ? (kind === "pct" ? (a / b - 1) * 100 : a - b) : null; }).filter((v) => v != null);
      const c = col(2 + j * 2), v = stdev(xs);
      return ["", xs.length >= 2 ? { f: `STDEV(${c}${first + 1}:${c}${last})`, v } : ""];
    })], []);
  }
  return rows;
}
