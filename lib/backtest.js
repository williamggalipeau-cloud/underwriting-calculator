// 1.2.18 (user, 12/1; mockup docs/mockups/backtest_1218_*): the bell curve
// against what happened, and the replay of a real year.
//   - Each Return Stress Testing factor has a history of yearly moves, in the
//     factor's own unit and in the direction that hurts. It is the longest of:
//     the asset's own submarket (Market Data), the firm's data service for the
//     submarket's market, and the national public series.
//   - A level (interest rate, vacancy, cap rate) moves by its change over the
//     year. A growth figure (costs, rents) moves by the year's growth against
//     the average growth: an overrun, or a cut in rent growth.
//   - History odds: how many of those yearly moves were at least as large as
//     the move set. Counted, not assumed; shown from HISTORY_MIN_YEARS of data.
//   - A replay sets every factor to its move in one calendar year (the fourth
//     quarter against the fourth quarter before). A factor with no history for
//     that year is left at 0, and the screen says so.
import { FACTORS, FACTOR_LABELS, tailProb } from "@/lib/stressSigma";
import { nationalFigure, stdev } from "@/lib/publicHistory";
import { serviceChanges, servicesOf } from "@/lib/dataService";
import { seriesFor } from "@/lib/market";

export const HISTORY_MIN_YEARS = 15;
export const NAMED_YEARS = [2005, 2008, 2009, 2020];
export const ROLLING_YEARS = 5;
const GROWTH = new Set(["rentEscDelta", "opexDelta", "constructionDelta"]); // measured against the average growth
export const FACTOR_UNITS = { vacancyDelta: "pts", rentEscDelta: "pts", rateDelta: "bp", exitCapDelta: "pts", opexDelta: "%", constructionDelta: "%" };

// "2022-Q4" or "2022" → { year, q } (a yearly figure counts as the fourth quarter).
const parsePeriod = (p) => { const m = /^(\d{4})(?:-?Q(\d))?/.exec(String(p)); return m ? { year: Number(m[1]), q: m[2] ? Number(m[2]) : 4 } : null; };
const qNo = (q) => Number(q.slice(0, 4)) * 4 + Number(q.slice(6)) - 1;
const rentKey = (s) => (s.filter((x) => x.askingRentSmallBayPSF != null).length >= s.filter((x) => x.askingRentPSF != null).length ? "askingRentSmallBayPSF" : "askingRentPSF");
const LOCAL = { vacancyDelta: () => ["vacancyPct", "level"], rentEscDelta: (s) => [rentKey(s), "growth"], exitCapDelta: () => ["capRatePct", "level"] };

// The yearly changes of the asset's own submarket for one factor, with their quarters.
function localChanges(market, submarketId, k) {
  if (!LOCAL[k] || !market || !submarketId) return null;
  const ser = seriesFor(market, submarketId), [key, kind] = LOCAL[k](ser);
  const xs = ser.filter((s) => s[key] != null), by = new Map(xs.map((s) => [qNo(s.quarter), s[key]]));
  const changes = [];
  for (const s of xs) { const back = by.get(qNo(s.quarter) - 4); if (back != null && (kind === "level" || back)) changes.push({ period: s.quarter, change: kind === "level" ? s[key] - back : (s[key] / back - 1) * 100 }); }
  const name = market.submarkets?.find((x) => x.id === submarketId)?.name ?? "Your submarket";
  return changes.length ? { label: `Your history, ${name}`, changes, years: xs.length / 4 } : null;
}

// One factor's history: { factor, label, years, since, mean, sd, moves: [{ period, year, q, change, move }] }, or null.
export function factorHistory(market, submarketId, k) {
  const cands = [];
  const own = localChanges(market, submarketId, k);
  if (own) cands.push(own);
  const name = market && submarketId ? servicesOf(market).mapping?.[submarketId] : null;
  const svc = name ? serviceChanges(market, name, k) : null;
  if (svc?.changes?.length) cands.push({ label: `${svc.entry?.service ?? "Data service"}, ${name}`, changes: svc.changes, years: svc.years });
  const nat = nationalFigure(market, k);
  if (nat) cands.push({ label: nat.label, changes: nat.changes.map((c) => ({ period: c.quarter, change: c.change })), years: nat.years });
  const best = cands.filter((c) => c.changes.length >= 3).sort((a, b) => b.years - a.years)[0];
  if (!best) return null;
  const mean = best.changes.reduce((s, c) => s + c.change, 0) / best.changes.length;
  const move = (c) => (k === "rentEscDelta" ? mean - c : GROWTH.has(k) ? c - mean : c);
  const moves = best.changes.map((c) => ({ ...parsePeriod(c.period), period: c.period, change: c.change, move: move(c.change) })).filter((m) => m.year);
  return { factor: k, label: best.label, years: best.years, since: Math.min(...moves.map((m) => m.year)), mean, growth: GROWTH.has(k), sd: stdev(moves.map((m) => m.move)), moves };
}
export const factorHistories = (market, submarketId) => Object.fromEntries(FACTORS.map((k) => [k, factorHistory(market, submarketId, k)]));

// How often a move at least this large happened: { count, n, prob, since, label }, or null (not moved, a move that helps,
// no history) or { thin: true, years } when the history is shorter than HISTORY_MIN_YEARS.
export function historyOdds(history, value) {
  if (!history || !(value > 0)) return null;
  if (history.years < HISTORY_MIN_YEARS) return { thin: true, years: history.years, label: history.label };
  const count = history.moves.filter((m) => m.move >= value - 1e-9).length, n = history.moves.length;
  return { count, n, prob: count / n, since: history.since, label: history.label };
}
export const allHistoryOdds = (histories, factors) => Object.fromEntries(FACTORS.map((k) => [k, historyOdds(histories[k], factors[k] ?? 0)]));

// "Has the bell curve held up?": the share of yearly moves beyond 1 and 2 standard deviations, in the direction that
// hurts, beside what the bell curve expects. One row per factor; a short history says how much it has.
export function heldUp(histories) {
  const rows = FACTORS.map((k) => {
    const h = histories[k];
    if (!h) return { factor: k, label: FACTOR_LABELS[k], years: 0, enough: false };
    if (h.years < HISTORY_MIN_YEARS || !(h.sd > 0)) return { factor: k, label: FACTOR_LABELS[k], years: h.years, enough: false, from: h.label };
    const n = h.moves.length, beyond = (s) => h.moves.filter((m) => m.move > s * h.sd).length;
    return { factor: k, label: FACTOR_LABELS[k], years: h.years, enough: true, from: h.label, n, since: h.since, one: beyond(1) / n, two: beyond(2) / n, oneCount: beyond(1), twoCount: beyond(2) };
  });
  return { expects: { one: tailProb(1), two: tailProb(2) }, rows };
}

// ── Replay a real year ──
// The buttons: the named years and the five calendar years before this one, each once, oldest first.
export function replayYears(todayISO) {
  const y = Number(String(todayISO).slice(0, 4));
  return [...new Set([...NAMED_YEARS, ...Array.from({ length: ROLLING_YEARS }, (_, i) => y - ROLLING_YEARS + i)])].filter((x) => x < y).sort((a, b) => a - b);
}
// Every calendar year some factor has a move for (the "Other" list), newest first.
export const yearsWithHistory = (histories) => [...new Set(FACTORS.flatMap((k) => (histories[k]?.moves ?? []).filter((m) => m.q === 4).map((m) => m.year)))].sort((a, b) => b - a);
const roundTo = (k, v) => (k === "rateDelta" ? Math.round(v) : Math.round(v * 10) / 10);
// { year, factors, rows: [{ factor, label, moved, value, unit, from, detail }], moved, missing }
export function replay(histories, year) {
  const factors = {}, rows = [];
  for (const k of FACTORS) {
    const h = histories[k], m = h?.moves.find((x) => x.year === year && x.q === 4);
    if (!m) { factors[k] = 0; rows.push({ factor: k, label: FACTOR_LABELS[k], moved: false, value: 0, unit: FACTOR_UNITS[k], from: h?.label ?? "", detail: h ? `No history for ${year}` : "No history loaded" }); continue; }
    const value = roundTo(k, m.move);
    factors[k] = value;
    const f1 = (x) => `${x >= 0 ? "+" : ""}${x.toFixed(1)}%`;
    rows.push({ factor: k, label: FACTOR_LABELS[k], moved: true, value, unit: FACTOR_UNITS[k], from: h.label, detail: h.growth ? `${f1(m.change)} in the year, against a ${h.mean.toFixed(1)}% average` : "the change over the year" });
  }
  return { year, factors, rows, moved: rows.filter((r) => r.moved).length, missing: rows.filter((r) => !r.moved).map((r) => r.label) };
}
export const moveText = (k, v) => (k === "rateDelta" ? `${v >= 0 ? "+" : ""}${Math.round(v)} bp` : `${v >= 0 ? "+" : ""}${v.toFixed(1)}${FACTOR_UNITS[k] === "%" ? "%" : " pts"}`);
