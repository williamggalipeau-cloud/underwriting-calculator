// Sample data → Add sample business plans (user, 11/25, patch 1.1.2): a
// fictional business plan (revision 1 at closing: the plan seeded from the
// model, and its locked budget) and monthly actuals from closing to last month
// for each Model Fund I asset. Most assets run a little ahead of plan; two
// miss it on purpose so the Dashboard's Asset Watch List, the Asset Business
// Plan variance and the quarterly report have something to show:
//   Route 9 Small Bay: At Risk, a tenant left early and lease-up is slow
//     (rent about 12% under, more vacancy), a lease-up milestone is late.
//   Harbor Light Industrial: Off Plan, roof and dock repairs over budget, and
//     its capital plan is over budget.
// Nothing outside each asset's business plan changes (the rent roll stays).
import { addMonths, addRevision, assetKpis, budgetFromModel, budgetMonth, seedPlan } from "@/lib/businessPlan";
import { inputsAtPurchase, laterLeasesOf } from "@/lib/leaseHistory";
import { hasProjects } from "@/lib/capitalProjects";

export const SAMPLE_PLAN_BY = "Sample data (fictional)";
// How each asset's actuals differ from its budget (fractions of the budget).
//   rent / recoveries: × (1 + x); vacancy: extra loss as a share of rent;
//   repairs / otherOpex: × (1 + x); repairsNoi: extra repairs as a share of
//   the month's budgeted NOI; unrecovered: the share of the extra expense
//   tenants don't pay back (the rest comes back as recoveries).
export const SAMPLE_PLAN_STORIES = {
  "Route 9 Small Bay": { status: "At Risk", rent: -0.12, vacancy: 0.03, repairs: 0.05, lateMilestone: true, note: "A tenant left early; lease-up of the vacant suites is slower than planned." },
  "Harbor Light Industrial": { status: "Off Plan", repairsNoi: 0.13, unrecovered: 0.5, capexOver: 0.22, note: "Roof and dock repairs over budget; the capital plan is running over." },
};
// Everyone else: slightly ahead of plan (a fixed amount per asset, so reruns match).
const AHEAD = [0.012, 0.021, 0.008, 0.017, 0.026, 0.011, 0.019, 0.014, 0.023];
const OPEX = ["taxes", "insurance", "utilities", "repairs", "management", "otherOpex"];
const r2 = (n) => Math.round(n * 100) / 100;
const ym = (iso) => String(iso).slice(0, 7);

// A small, repeatable month-to-month wiggle (±1.5%) so the actuals look real.
const wiggle = (seed, i) => 1 + (((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1) * 0.03);

// Monthly actuals for one asset, from its first full month after closing to
// the month before today.
export function sampleActuals(budget, { name, acquisitionDate, todayISO, seed = 1 }) {
  const story = SAMPLE_PLAN_STORIES[name];
  const ahead = AHEAD[seed % AHEAD.length];
  const first = addMonths(ym(acquisitionDate), Number(String(acquisitionDate).slice(8, 10)) > 1 ? 1 : 0);
  const last = addMonths(ym(todayISO), -1);
  const out = {};
  for (let m = first, i = 0; m <= last; m = addMonths(m, 1), i++) {
    const b = budgetMonth(budget, m);
    if (!b) continue;
    const w = wiggle(seed, i);
    const L = {};
    if (story) {
      // The shortfall builds over the first months (the tenant leaves, repairs start).
      const ramp = Math.min(1, (i + 1) / 3);
      L.rent = b.rent * (1 + (story.rent ?? 0) * ramp);
      L.recoveries = b.recoveries * (1 + (story.rent ?? 0) * ramp * 0.5);
      L.vacancy = b.vacancy - (story.vacancy ?? 0) * ramp * b.rent;
      for (const k of OPEX) L[k] = b[k] * (1 + ((story[k] ?? 0) * ramp)) * (k === "repairs" || k === "utilities" ? w : 1);
      if (story.repairsNoi) L.repairs -= story.repairsNoi * ramp * Math.abs(b.noi) * w;
      // NNN: tenants pay back part of the extra expense.
      const extra = OPEX.reduce((s, k) => s + (L[k] - b[k]), 0);
      if (story.unrecovered != null && b.recoveries) L.recoveries -= extra * (1 - story.unrecovered);
    } else {
      L.rent = b.rent * (1 + ahead);
      L.recoveries = b.recoveries * (1 + ahead / 2);
      L.vacancy = b.vacancy * (1 - ahead);
      for (const k of OPEX) L[k] = b[k] * (k === "repairs" || k === "utilities" ? Math.min(w, 1 + ahead / 2) : 1);
    }
    // 1.1.33: the lines are rounded to cents first, so they add up to the
    // totals exactly (they were a cent apart, found when the sample income
    // statement file was tied to these figures).
    for (const k of Object.keys(L)) L[k] = r2(L[k]);
    L.egr = r2(L.rent + L.recoveries + L.vacancy);
    L.opex = r2(OPEX.reduce((s, k) => s + L[k], 0));
    L.noi = r2(L.egr + L.opex);
    out[m] = L;
  }
  return out;
}

// 1.3.3.5.2 (open list E43): a sample plan's milestones, as the fund shows them. A milestone that is already due
// is done only when what it names has happened: a leasing milestone ("Renew unit 001", "Lease unit 012") when the
// rent roll holds a lease signed on that unit since purchase; "Complete the capital plan" when the plan's capital
// is spent; anything else (the annual review) on its date. Before, every milestone that was due read "done", so
// the plan said a unit was renewed while the Rent Roll showed its lease ended with none after it.
export function sampleMilestones(milestones, inputs, todayISO, { capital = [] } = {}) {
  const unit = (id) => (inputs?.units ?? []).find((u) => u.id === id);
  return (milestones ?? []).map((m) => {
    if (!(m.due && m.due < todayISO)) return m;
    if (m.unitId != null || /^(Renew|Re-tenant|Lease) unit /.test(m.label ?? "")) {
      const u = unit(m.unitId) ?? (inputs?.units ?? []).find((x) => new RegExp(`^(Renew|Re-tenant|Lease) unit ${String(x.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`).test(m.label ?? ""));
      return u && laterLeasesOf(u).some((l) => l.start <= todayISO) ? { ...m, status: "done" } : m;
    }
    if (/capital plan/i.test(m.label ?? "")) {
      const budget = capital.reduce((s, c) => s + (Number(c.budget) || 0), 0), spent = capital.reduce((s, c) => s + (Number(c.spent) || 0), 0);
      return budget > 0 && spent >= budget ? { ...m, status: "done" } : m;
    }
    return { ...m, status: "done" };
  });
}

// One asset's business plan: revision 1 at closing plus actuals.
export function samplePlanFor(inputs, { todayISO, seed = 1 }) {
  const at = `${inputs.acquisitionDate}T12:00:00.000Z`;
  // The plan and budget at closing are the model at closing (1.3.3.5.2.1: without the leases recorded since, as the
  // joint venture's are made from its closing model, lib/sampleVentureData.js).
  const closing = inputsAtPurchase(inputs);
  const plan = seedPlan(closing, { asOf: inputs.acquisitionDate });
  const budget = budgetFromModel(closing, { label: "Closing budget", at });
  const story = SAMPLE_PLAN_STORIES[inputs.propertyName];
  plan.thesis ||= "Fictional sample plan: buy below replacement cost, lease the vacancy and mark rents to market.";
  plan.strategy ||= "Value-add: lease-up, rent growth on rollover, light capital.";
  // Lease-up targets at the asset's market rent (the vacant units' asking rent).
  if (Number(inputs.rentPerSF) > 0) plan.leasing = plan.leasing.map((l) => (l.action === "Lease up" ? { ...l, targetRentPSF: r2(Number(inputs.rentPerSF)) } : l));
  // KPI targets the asset is meeting today (rounded down), so only the
  // stories' misses show: Route 9 keeps the 95% occupancy target it's short of.
  const now = assetKpis(inputs, todayISO);
  const down = (x, d) => Math.floor(x * 10 ** d) / 10 ** d;
  plan.kpis = plan.kpis.map((k) => {
    if (k.key === "occupancy" && !story?.lateMilestone && isFinite(now.occupancy)) return { ...k, target: down(Math.min(k.target, now.occupancy), 1) };
    if (k.key === "rentPSF" && isFinite(now.rentPSF)) return { ...k, target: down(Math.min(k.target, now.rentPSF), 2) };
    // WALT (the owner's rule, 12/4, open list E38): the target stays the rent roll's WALT on the closing date, as
    // seedPlan worked it. It is no longer lowered to today's actual; the comparison takes off the time since closing
    // (lib/businessPlan waltVsPlan).
    return k;
  });
  const lateNow = () => plan.milestones.some((m) => m.status !== "done" && m.due && m.due < todayISO);
  // Capital: what has been spent so far (Harbor Light over its budget).
  if (story?.capexOver) {
    const base = Number(inputs.capexBudget) || 250000;
    if (!plan.capital.length) plan.capital.push({ id: "c1", project: "Roof and dock repairs", scope: "Roof patching, two dock levelers", budget: base, start: inputs.acquisitionDate, end: "", spent: 0, expectedReturn: "" });
    plan.capital = plan.capital.map((c) => ({ ...c, spent: Math.round((Number(c.budget) || base) * (1 + story.capexOver)) }));
    plan.kpis = plan.kpis.map((k) => (k.key === "capex" ? { ...k, target: plan.capital.reduce((s, c) => s + (Number(c.budget) || 0), 0) } : k));
  } else {
    // Others: about a third of the capital plan spent, within budget.
    plan.capital = plan.capital.map((c) => ({ ...c, spent: Math.round((Number(c.budget) || 0) * 0.35) }));
  }
  // Milestones already due, as the rent roll and the capital plan show them (sampleMilestones); Route 9 has a late one whatever the day.
  plan.milestones = sampleMilestones(plan.milestones, inputs, todayISO, { capital: plan.capital });
  if (story?.lateMilestone && !lateNow()) plan.milestones.push({ id: `m${plan.milestones.length + 1}`, label: "Lease the vacant suites", due: addDays(todayISO, -30), owner: "", status: "open" });
  if (story?.note) plan.risks = [{ id: "r1", risk: story.note, mitigation: "Asset manager to update the plan at the next review." }];
  let bp = addRevision({}, { plan, budget, inputs, by: SAMPLE_PLAN_BY, at, note: "Fictional sample plan", reason: "Closing" });
  bp = { ...bp, actuals: sampleActuals(budget, { name: inputs.propertyName, acquisitionDate: inputs.acquisitionDate, todayISO, seed }), actualsSource: { file: "Sample actuals (fictional)", importedAt: `${todayISO}T12:00:00.000Z`, by: SAMPLE_PLAN_BY } };
  return bp;
}
function addDays(iso, k) {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + k);
  return t.toISOString().slice(0, 10);
}

// Plans for the sample assets: { updates: { dealId: businessPlan },
// actualsOnly, skipped }.
//   - No plan, or a sample plan added earlier: a new sample plan with actuals.
//   - A plan someone made, with no actuals (or only sample actuals): the plan
//     is kept exactly as it is; sample actuals are added against its closing
//     budget (actualsOnly). Route 9 and Harbor Light still miss their plan.
//   - A plan with real actuals: left alone (skipped).
// replace: true replaces any plan with a sample plan.
export function addSamplePlans(deals, { todayISO, replace = false } = {}) {
  const updates = {}, skipped = [], actualsOnly = [];
  const sample = deals.filter((d) => d.id.startsWith("sample-deal-") && d.inputs?.acquisitionDate && d.inputs.acquisitionDate <= todayISO);
  sample.forEach((d) => {
    const bp = d.inputs.businessPlan;
    const revs = bp?.revisions ?? [];
    const ours = revs.length && revs.every((r) => r.by === SAMPLE_PLAN_BY);
    const seed = Number(d.id.replace(/\D/g, "")) || 1;
    if (revs.length && !ours && !replace) {
      const realActuals = Object.keys(bp.actuals ?? {}).length && bp.actualsSource?.by !== SAMPLE_PLAN_BY;
      const budget = revs[0]?.budget;
      if (realActuals || !budget?.years?.length) { skipped.push(d.inputs.propertyName); return; }
      updates[d.id] = { ...bp, actuals: sampleActuals(budget, { name: d.inputs.propertyName, acquisitionDate: d.inputs.acquisitionDate, todayISO, seed }), actualsSource: { file: "Sample actuals (fictional)", importedAt: `${todayISO}T12:00:00.000Z`, by: SAMPLE_PLAN_BY } };
      actualsOnly.push(d.inputs.propertyName);
      return;
    }
    updates[d.id] = samplePlanFor(d.inputs, { todayISO, seed });
  });
  return { updates, skipped, actualsOnly };
}

// 1.3.3.5.2.1 (open list R14): the sample plan made again on a sample asset as it now is, by the load's steps and the
// fresh build alike. On Model Fund I's assets with capital projects (1.1.30) each project's spent is the sample
// construction invoices (lib/capitalProjects.js capitalRows), so the plan carries no spent figure of its own, as the
// first build left it (lib/sampleCapital.js planWithProjects).
export function sampleFundPlanFor(inputs, dealId, { todayISO }) {
  const fresh = samplePlanFor(inputs, { todayISO, seed: Number(String(dealId).replace(/\D/g, "")) || 1 });
  if (!/^sample-deal-\d+$/.test(dealId ?? "") || !hasProjects(inputs)) return fresh;
  return { ...fresh, revisions: fresh.revisions.map((r) => ({ ...r, plan: { ...r.plan, capital: (r.plan?.capital ?? []).map((c) => ({ ...c, spent: 0 })) } })) };
}
