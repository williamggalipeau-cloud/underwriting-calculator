// E41. Asset Business Plan -> Market check: "Target lease-up rent $20.85 against $38.49, -45.8% Below market" on Airport
// Flex Park. $20.85 is the average of the 11 renewal targets and the one lease-up target ($39.64); the row is named for
// the lease-up rent. Valuation's market check on the same asset compares the asset's market rent and reads "In line".
// By hand here: the SF-weighted average of the plan's "Lease up" rows only, from the plan the firm holds.
const { lib, ok, done, firm } = require("../figures13351/_e.cjs");
const MC = lib("marketCheck");
const F = firm(), near = (a, b, t = 0.005) => Math.abs(a - b) <= t;
const usd = (n) => (n == null ? "none" : "$" + n.toFixed(2));
// A market with one submarket at a given rent (the check reads the asset's submarket from Market Data).
const marketAt = (id, rent) => ({ submarkets: [{ id, name: "Test submarket" }], stats: [{ submarketId: id, quarter: "2026-Q3", askingRentPSF: rent, askingRentSmallBayPSF: rent, capRatePct: 6, vacancyPct: 5 }] });
let seen = 0;
for (const d of F.raw.filter((x) => x.inputs.fundName === F.MF)) {
  const inp = d.inputs, plan = inp.businessPlan?.revisions?.at(-1)?.plan;
  if (!plan || !inp.submarketId) continue;
  const ms = marketAt(inp.submarketId, 38.49);
  const up = plan.leasing.filter((l) => l.action === "Lease up" && Number(l.targetRentPSF) > 0);
  const hand = up.length ? up.reduce((s, l) => s + l.targetRentPSF * (l.sf || 1), 0) / up.reduce((s, l) => s + (l.sf || 1), 0) : null;
  const all = plan.leasing.map((l) => Number(l.targetRentPSF)).filter((x) => x > 0);
  const row = MC.marketCheck(inp, ms, { mode: "plan" }).rows.find((r) => r.kind === "rent");
  if (!row) continue;
  seen++;
  ok(hand == null ? row.asset == null : near(row.asset, hand), `${inp.propertyName}: "Target lease-up rent" is the plan's lease-up rows only, ${usd(hand)} (${up.length} of ${plan.leasing.length} rows; the average of every row is ${usd(all.reduce((a, b) => a + b, 0) / all.length)}); the check shows ${usd(row.asset)}`);
  // The sample plan sets its lease-up target at the asset's market rent, so the plan's check and Valuation's compare the same rent.
  const val = MC.marketCheck(inp, ms, { mode: "valuation" }).rows.find((r) => r.kind === "rent");
  if (hand != null) ok(row.asset != null && near(row.asset, val.asset) && row.status === val.status, `${inp.propertyName}: the plan's check (${usd(row.asset)}, ${MC.statusText(row)}) agrees with Valuation's (${usd(val.asset)}, ${MC.statusText(val)})`);
}
ok(seen >= 2, `checked on ${seen} sample assets`);
// Weighted by SF, and a plan with no lease-up row shows no figure (not the renewals).
const mk = marketAt("s", 20);
const inp = (leasing) => ({ submarketId: "s", businessPlan: { revisions: [{ plan: { leasing } }] } });
const r1 = MC.marketCheck(inp([{ action: "Lease up", sf: 1000, targetRentPSF: 30 }, { action: "Lease up", sf: 3000, targetRentPSF: 20 }, { action: "Renew", sf: 9000, targetRentPSF: 10 }]), mk, { mode: "plan" }).rows.find((r) => r.kind === "rent");
ok(r1 && near(r1.asset ?? NaN, 22.5), `two lease-up rows (1,000 SF at $30, 3,000 SF at $20) and a renewal at $10: (30,000 + 60,000) / 4,000 = $22.50 (got ${r1?.asset})`);
const r2 = MC.marketCheck(inp([{ action: "Renew", sf: 9000, targetRentPSF: 10 }]), mk, { mode: "plan" }).rows.find((r) => r.kind === "rent");
ok(r2 && r2.asset == null && r2.status === "none", "a plan with no lease-up row shows no lease-up rent and no flag");
done();
