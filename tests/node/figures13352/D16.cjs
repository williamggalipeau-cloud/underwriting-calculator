// D16 and C1 (recheck). On a firm that never pressed "Load Model Fund I" the sample assets had no business plan, so
// Property Management's tax line read "no budget" on every asset. With the automatic load's new steps (S1,
// lib/sampleRefresh.js) each asset has its plan, and the tax budget is the plan's own tax lines for the year, added
// up here month by month from the plan (not by the summary function).
// Disposition Candidates and Track Record on the loaded firm: the candidates are the assets whose plan exit falls in
// the next 12 months (the joint venture's and separate account's; Model Fund I's nine exit in 2030), and the track
// record is the joint venture's sold asset. Both are counted here from the assets' own dates.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const R = lib("sampleRefresh"), SP = lib("samplePortfolio"), PM = lib("propertyMgmt"), SPM = lib("samplePropertyMgmt"), BP = lib("businessPlan"), DC = lib("dispositionCandidates"), D = lib("dispositions"), { DEFAULT_INPUTS } = lib("defaultInputs");
const y = Number(TODAY.slice(0, 4));
const pm = (list) => list.map((d) => ({ ...d, inputs: SPM.withSamplePropertyMgmt(d.inputs, d.id) })); // the tax bills (an earlier step of the load)
const fresh = SP.buildSampleDeals(DEFAULT_INPUTS, { todayISO: TODAY });
const before = pm(fresh).filter((d) => PM.taxSummary(d.inputs, y).budget != null).length;
const mk = R.withSampleLoadMarket({ market: null, valuations: {}, deals: fresh, todayISO: TODAY });
const loaded = pm(R.withSampleLoadAssets(fresh, { todayISO: TODAY, tags: mk.tags }));
console.log(`assets with a tax budget for ${y}: ${before} of 9 before the new steps, ${loaded.filter((d) => PM.taxSummary(d.inputs, y).budget != null).length} after`);
ok(loaded.every((d) => (d.inputs.businessPlan?.revisions ?? []).length === 1), "C1: every Model Fund I asset has its business plan after the automatic load's steps");
let tied = 0;
for (const d of loaded) {
  const rev = d.inputs.businessPlan.revisions.at(-1);
  let hand = 0, any = false;
  for (let m = 1; m <= 12; m++) { const l = BP.budgetMonth(rev.budget, `${y}-${String(m).padStart(2, "0")}`); if (l?.taxes != null) { hand += -l.taxes; any = true; } }
  const s = PM.taxSummary(d.inputs, y);
  if (any && hand > 0 && s.budget != null && Math.abs(s.budget - hand) < 0.005) tied++;
}
ok(tied === 9, `D16: every asset's tax line has a budget, and it is the plan's tax lines for ${y} added up (${tied} of 9)`);
const f = firm();
const cand = DC.dispositionCandidates(f.raw, f.funds, { todayISO: TODAY, valuations: f.valuations });
const list = Array.isArray(cand) ? cand : cand.rows;
const until = new Date(Date.UTC(y + 1, Number(TODAY.slice(5, 7)) - 1, Number(TODAY.slice(8, 10)))).toISOString().slice(0, 10);
const handCand = f.raw.filter((d) => d.inputs.fundName && !(d.inputs.dispositions ?? []).some((s) => s.stage === "closed") && DC.planExit(d.inputs) && DC.planExit(d.inputs).date <= until).length;
ok(list.length === handCand && handCand > 0, `D16: Disposition Candidates lists the ${handCand} assets whose plan exit is within 12 months (got ${list.length})`);
const tr = D.trackRecord(f.raw, f.valuations), sold = f.raw.filter((d) => (d.inputs.dispositions ?? []).some((s) => s.stage === "closed")).length;
ok(tr.length === sold && sold > 0, `D16: Track Record lists the ${sold} closed sale${sold === 1 ? "" : "s"} the sample firm holds (got ${tr.length})`);
done();
