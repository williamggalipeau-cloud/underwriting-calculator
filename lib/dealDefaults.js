// 1.3.3.5.1: what a new deal's first underwriting starts from. The NOI growth is read from the firm's own uploaded
// market data (lib/dataService.js marketNoiGrowth: the deal's market, else the service's average, else every market
// held), and the page says where it came from. A firm with no market data starts from a plain figure and is told so.
// No market figure is kept in the code (AGENTS.md: market data from a service).
import { QUICK_DEFAULTS } from "@/lib/quickUnderwrite";
import { marketNoiGrowth } from "@/lib/dataService";

export const PLAIN_NOI_GROWTH = QUICK_DEFAULTS.noiGrowthPct;
export function noiGrowthStart(market, submarketId = null) {
  const g = marketNoiGrowth(market, submarketId);
  return g
    ? { pct: g.pct, fromMarket: true, note: `Starting figure from your firm's Market Data (${g.label}).` }
    : { pct: PLAIN_NOI_GROWTH, fromMarket: false, note: `A plain starting figure of ${PLAIN_NOI_GROWTH}%: your firm's Market Data holds no NOI growth yet.` };
}
export const quickDefaultsFor = (market, submarketId = null) => ({ ...QUICK_DEFAULTS, noiGrowthPct: noiGrowthStart(market, submarketId).pct });
