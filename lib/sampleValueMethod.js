// 1.2.11: a valuation method on the sample assets (sample data version 28), so
// Value by method shows each of the four methods chosen somewhere without
// anyone tapping. Saved the way the screen saves it (lib/valuationMethods.js
// withSetting). Only the method is set: every rate stays where the asset's own
// figures start it, so the sample carries no figure of its own.
import { DEFAULT_METHOD, METHOD_IDS, withSetting } from "@/lib/valuationMethods";

// The method by the sample asset's number: 1 keeps the starting method, then one of each.
export const sampleMethodFor = (id) => {
  const n = Number(String(id).replace("sample-deal-", ""));
  return Number.isInteger(n) && n > 0 ? [DEFAULT_METHOD, "term", "initial", "hardcore"][(n - 1) % 4] : DEFAULT_METHOD; // 1.2.39: the first of each four keeps the starting method, now DCF (10yr)
};

// Only on a sample asset, and only where no method or rate has been set.
export function withSampleValueMethod(deal) {
  if (!String(deal?.id ?? "").startsWith("sample-deal-") || deal.inputs?.valueMethod) return deal;
  const method = sampleMethodFor(deal.id);
  if (!METHOD_IDS.includes(method) || method === DEFAULT_METHOD) return deal;
  return { ...deal, inputs: withSetting(deal.inputs, "method", method, { method: DEFAULT_METHOD }) };
}
