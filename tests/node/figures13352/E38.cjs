// E38 (the owner's rule, 12/4). The business plan's WALT target stays fixed as of the acquisition closing date. The
// comparison with today's WALT uses the target less the time passed since closing, never below 0: a target of 4.0
// years at closing, two years on, expects 2.0; an actual of 2.6 reads "ahead", 1.5 reads "behind".
// Before: the sample plan's target was lowered to today's actual (Airport Flex Park "Target 0.8 yrs | Actual 0.8 yrs";
// counted from the 1/30/2026 closing it is about 1.6), and every reader compared today's WALT with the raw target.
// Hand-worked here: the rule's own example, and the WALT at closing from the rent roll's lease ends (weighted by rent).
const { lib, ok, done, firm, src, TODAY } = require("../figures13351/_e.cjs");
const BP = lib("businessPlan");
const F = firm(), near = (a, b, t) => Math.abs(a - b) <= t;
const days = (a, b) => (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5;
const fn = BP.waltVsPlan ?? (() => ({}));
// 1. The rule's example.
const asset = (walt) => ({ acquisitionDate: "2024-12-04", businessPlan: { revisions: [{ plan: { kpis: [{ key: "walt", target: walt, unit: "yrs" }] } }] } });
const a = fn(asset(4), "2026-12-04", 2.6), b = fn(asset(4), "2026-12-04", 1.5), c = fn(asset(4), "2026-12-04", 2.0);
ok(a.target === 4 && near(a.expected ?? NaN, 2.0, 0.005), `target 4.0 years at closing (12/4/2024), two years on (12/4/2026): the plan expects 4.0 - 2.0 = 2.0 (got ${a.expected})`);
ok(a.status === "ahead", `an actual of 2.6 against 2.0 expected reads "ahead" (got ${a.status})`);
ok(b.status === "behind", `an actual of 1.5 reads "behind" (got ${b.status})`);
ok(c.status === "on plan", `an actual of 2.0 reads "on plan" (got ${c.status})`);
const z = fn(asset(1), "2027-12-04", 0.4);
ok(z.expected === 0 && z.status === "ahead", `target 1.0, three years on: expected is 0, never below (got ${z.expected}); any WALT above it is ahead`);
const d0 = fn(asset(4), "2024-12-04", 4);
ok(near(d0.expected ?? NaN, 4, 1e-9) && d0.status === "on plan", "on the closing date the expected WALT is the target");
// 9 months on: 4.0 - 273 days / 365.25 = 3.2526
const m9 = fn(asset(4), "2025-09-03", 3.3);
ok(near(m9.expected ?? NaN, 4 - 273 / 365.25, 0.001), `273 days on: 4.0 - 273 / 365.25 = ${(4 - 273 / 365.25).toFixed(3)} (got ${m9.expected})`);
ok(typeof m9.how === "string" && /4\.0/.test(m9.how) && /closing/.test(m9.how), `the comparison says how the expected figure is worked ("${m9.how}")`);
// 2. The sample plans: the target is the rent roll's WALT on the closing date, by hand (weighted by rent), not today's.
for (const d of F.raw.filter((x) => x.id.startsWith("sample-deal-") && x.inputs.businessPlan?.revisions?.length)) {
  const inp = d.inputs, close = inp.acquisitionDate;
  const occ = inp.units.filter((u) => u.leaseStatus === "occupied" && u.leaseEnd);
  const w = (u) => (u.currentRentPSF || 0) * (u.squareFeet || 0);
  const hand = occ.reduce((s, u) => s + w(u) * Math.max(0, days(close, u.leaseEnd)) / 365.25, 0) / occ.reduce((s, u) => s + w(u), 0);
  // Today's, by hand from the unit's own records (1.3.3.5.2.1, E44): the lease recorded since purchase that covers today
  // (its rent and end), else the lease at purchase while it runs; a unit with neither is vacant and not counted.
  const inForce = inp.units.map((u) => {
    const later = (u.laterLeases ?? []).find((x) => x.start <= TODAY && TODAY <= x.end);
    if (later) return { w: (Number(later.rentPSF) || 0) * (u.squareFeet || 0), end: later.end };
    return u.leaseStatus === "occupied" && u.leaseEnd && u.leaseEnd >= TODAY && !u.moveOut ? { w: w(u), end: u.leaseEnd } : null;
  }).filter(Boolean);
  const handToday = inForce.reduce((s, x) => s + x.w * days(TODAY, x.end) / 365.25, 0) / inForce.reduce((s, x) => s + x.w, 0);
  const target = inp.businessPlan.revisions[0].plan.kpis.find((k) => k.key === "walt").target;
  ok(near(target, hand, 0.1), `${inp.propertyName}: the plan's WALT target is the rent roll's WALT at the ${close} closing, ${hand.toFixed(2)} yrs by hand (today's is ${handToday.toFixed(2)}); the plan holds ${target}`);
  const v = fn(inp, TODAY);
  const exp = Math.max(0, target - days(close, TODAY) / 365.25);
  ok(near(v.expected ?? NaN, exp, 0.005) && near(v.actual ?? NaN, handToday, 0.1), `${inp.propertyName}: expected today ${target} - ${(days(close, TODAY) / 365.25).toFixed(2)} = ${exp.toFixed(2)} (got ${v.expected?.toFixed?.(2)}); actual today ${handToday.toFixed(2)} by hand (got ${v.actual?.toFixed?.(2)})`);
}
// 3. Every reader in the files of this fix uses the one function.
ok(/waltVsPlan\(/.test(src("components/BusinessPlan.jsx")), "the Asset Business Plan page compares WALT through waltVsPlan");
ok(/waltVsPlan\(/.test(src("lib/businessPlanPdf.js")), "the business plan PDF compares WALT through waltVsPlan");
done();
