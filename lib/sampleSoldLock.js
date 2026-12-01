// 1.2.7: the sold sample asset's lock history (sample data version 26), so the
// bar on a sold asset has an unlock and a lock to show without anyone typing.
// Made by the functions the bar calls (lib/soldLock.js), on the asset's own
// sale date. It carries no figure of its own.
import { saleDateOf } from "./assetStatus.js";
import { unlockAsset, relockAsset } from "./soldLock.js";

export const SAMPLE_UNLOCK = { by: "Sample data", reason: "Closing statement correction: the final utility bill credit", daysAfter: 18, minutesOpen: 16 };

// Only on a sample asset that is sold and has no lock record yet.
export function withSampleLockHistory(deal) {
  const inputs = deal?.inputs;
  const sold = saleDateOf(inputs);
  if (!String(deal?.id ?? "").startsWith("sample-") || !sold || inputs.soldLock) return deal;
  const at = Date.parse(`${sold}T18:10:00.000Z`) + SAMPLE_UNLOCK.daysAfter * 86400000;
  const open = unlockAsset(inputs, { by: SAMPLE_UNLOCK.by, reason: SAMPLE_UNLOCK.reason, nowISO: new Date(at).toISOString() });
  const shut = relockAsset(open, { by: SAMPLE_UNLOCK.by, nowISO: new Date(at + SAMPLE_UNLOCK.minutesOpen * 60000).toISOString() });
  return shut === inputs ? deal : { ...deal, inputs: shut };
}
