// 1.3.3.5.1: what a new deal's first underwriting starts from. The NOI growth is read from the firm's own uploaded
// market data (lib/dataService.js marketNoiGrowth: the deal's market, else the service's average, else every market
// held), and the page says where it came from. A firm with no market data starts from a plain figure and is told so.
// No market figure is kept in the code (AGENTS.md: market data from a service).
import { QUICK_DEFAULTS } from "@/lib/quickUnderwrite";
import { historyRows, marketNoiGrowth, sameMarket, servicesOf } from "@/lib/dataService";

export const PLAIN_NOI_GROWTH = QUICK_DEFAULTS.noiGrowthPct;
export function noiGrowthStart(market, submarketId = null) {
  const g = marketNoiGrowth(market, submarketId);
  return g
    ? { pct: g.pct, fromMarket: true, note: `Starting figure from your firm's Market Data (${g.label}).` }
    : { pct: PLAIN_NOI_GROWTH, fromMarket: false, note: `A plain starting figure of ${PLAIN_NOI_GROWTH}%: your firm's Market Data holds no NOI growth yet.` };
}

// 1.3.3.5.2 (open list B3b): the exit cap rate a new deal starts from, read from the firm's uploaded cap rates the
// same way: the latest cap rate in the history of the deal's own market (the figure the exit cap check compares an
// asset against, lib/serviceComps.js), else the service's average line, else the mean of the markets held. A year or
// quarter that ends after the file's date is a forecast and is not used. No cap rate is kept in the code.
export const PLAIN_EXIT_CAP = QUICK_DEFAULTS.exitCapPct;
const periodWords = (p) => (String(p).length === 4 ? String(p) : `Q${String(p).slice(6)} ${String(p).slice(0, 4)}`);
export function exitCapStart(market, submarketId = null) {
  const plain = { pct: PLAIN_EXIT_CAP, fromMarket: false, note: `A plain starting figure of ${PLAIN_EXIT_CAP.toFixed(2)}%: your firm's Market Data holds no cap rates yet.` };
  const sv = servicesOf(market), mk = sv.series?.capRate;
  if (!mk || !Object.keys(mk).length) return plain;
  const names = Object.keys(mk), mapped = submarketId ? sv.mapping?.[submarketId] : null;
  const own = mapped ? names.find((n) => sameMarket(n, mapped)) : null;
  const avg = names.find((n) => /average/i.test(n));
  const pick = own ?? avg ?? null;
  const latest = (n) => historyRows(mk[n]).filter(([, v]) => Number.isFinite(v) && v > 0).at(-1) ?? null;
  const used = (pick ? [pick] : names).map((n) => [n, latest(n)]).filter(([, r]) => r);
  if (!used.length) return plain;
  const pct = Math.round((used.reduce((t, [, r]) => t + r[1] * 100, 0) / used.length) * 100) / 100;
  if (!(pct > 0)) return plain;
  const e = mk[used[0][0]], name = pick ?? `average of ${used.length} markets`;
  return { pct, fromMarket: true, note: `Starting figure from your firm's Market Data (${e.service ?? "Data service"}, ${name}: cap rate for ${periodWords(used[0][1][0])}${e.asOf ? `, as of ${e.asOf}` : ""}).` };
}
export const quickDefaultsFor = (market, submarketId = null) => ({ ...QUICK_DEFAULTS, noiGrowthPct: noiGrowthStart(market, submarketId).pct, exitCapPct: exitCapStart(market, submarketId).pct });
