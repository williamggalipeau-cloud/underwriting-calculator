// S1 (AGENTS.md "No manual loading"). A firm's sample fund got its business plans, prospects, market data,
// valuations, tenant improvement jobs and pipeline deals only when "Load Model Fund I" was pressed; the automatic
// load did not add them. The steps (lib/sampleRefresh.js, sample data version 35) are checked here against the fund
// the button builds (lib/sampleFund.js buildSampleFund), which is not the function under test: asset by asset, the
// same plans, prospects, tags, statistics and valuations. Then: only what is missing is added, a second run changes
// nothing, a firm loaded by the button is left exactly as it is, and the steps are in the automatic load.
const { lib, ok, done, src, TODAY } = require("../figures13351/_e.cjs");
const R = lib("sampleRefresh"), SP = lib("samplePortfolio"), SF = lib("sampleFund"), { DEFAULT_INPUTS } = lib("defaultInputs");
const SM = lib("sampleMarket"), SL = lib("sampleLeasing"), DS = lib("dataService"), SDS = lib("sampleDataService"), SPL = lib("samplePipeline");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const button = SF.buildSampleFund({ todayISO: TODAY, docTerms: false }); // what the button builds, before the terms the documents add (the load's own, later, step)
const isS = (d) => /^sample-deal-\d+$/.test(d.id);

// A new firm: the nine assets as the app opens with them (app/page.jsx initialDeals), no market data, no valuations.
const fresh = SP.buildSampleDeals(DEFAULT_INPUTS, { todayISO: TODAY });
console.log(`A new firm before the load: ${fresh.filter((d) => d.inputs.businessPlan).length} of 9 assets with a business plan, ${fresh.filter((d) => (d.inputs.leasing?.prospects ?? []).length).length} with prospects, ${fresh.filter((d) => d.inputs.submarketId).length} tagged to a submarket, ${fresh.filter((d) => (d.inputs.construction?.jobs ?? []).length).length} with construction jobs; the button's fund: ${button.deals.filter((d) => d.inputs.businessPlan).length}, ${button.deals.filter((d) => (d.inputs.leasing?.prospects ?? []).length).length}, ${button.deals.filter((d) => d.inputs.submarketId).length}, ${button.deals.filter((d) => (d.inputs.construction?.jobs ?? []).length).length}`);
const mk = R.withSampleLoadMarket({ market: null, valuations: {}, deals: fresh, todayISO: TODAY });
const loaded35 = R.withSampleLoadAssets(fresh, { todayISO: TODAY, tags: mk.tags });
// 1.3.3.5.2.1 (version 36, app/page.jsx step36): then the sample records of the leases ended since purchase, and the sample
// plan and actuals made again on the asset as it then is.
const SE = lib("sampleEndedLeases"), SPN = lib("samplePlans");
const loaded = loaded35.map((d) => {
  if (!isS(d)) return d;
  let v = SE.withSampleEndedLeases(d.inputs, d.id, { todayISO: TODAY });
  if (v.businessPlan && v.acquisitionDate && v.acquisitionDate <= TODAY) { const f = SPN.sampleFundPlanFor(v, d.id, { todayISO: TODAY }); v = R.refreshSampleActuals(R.refreshSamplePlan(v, f), f); }
  return v === d.inputs ? d : { ...d, inputs: v };
});
const by = (list, id) => list.find((d) => d.id === id);
// Unit ids are made afresh at every build ("mtm-ab12cd-3"): compared by the unit's position.
const norm = (x) => JSON.parse(JSON.stringify(x ?? null).replace(/mtm-[a-z0-9]+-(\d+)/g, "unit-$1"));
let plans = 0, pros = 0, tag = 0, ti = 0, vac = 0;
for (const b of button.deals) {
  const a = by(loaded, b.id);
  // The plan: its budget, targets, leasing plan and actuals. Its capital lines are rewritten project by project by a later step of the load (1.1.30), on both paths.
  const plan = (d) => { const bp = norm(d.inputs.businessPlan), r0 = bp?.revisions?.[0]; return bp && { n: bp.revisions.length, by: r0.by, budget: r0.budget, targets: r0.targets, leasing: r0.plan?.leasing, capitalTotal: (r0.plan?.capital ?? []).reduce((t, c) => t + (Number(c.budget ?? c.amount) || 0), 0), actuals: bp.actuals, actualsSource: bp.actualsSource }; };
  if (b.inputs.businessPlan?.revisions?.length && same(plan(a), plan(b))) plans++;
  // The prospects, less the tenant credit screening (the load's credit step) and the one prospect written for the leasing documents (its own step).
  const own = (d) => norm((d.inputs.leasing?.prospects ?? []).filter((p) => p.id !== SL.SAMPLE_DOC_PROSPECT_ID).map(({ screening, ...p }) => p));
  if (own(b).length && same(own(a), own(b)) && a.inputs.leasingManager === b.inputs.leasingManager) pros++;
  if (a.inputs.submarketId && a.inputs.submarketId === b.inputs.submarketId) tag++;
  const tiJobs = (d) => norm((d.inputs.construction?.jobs ?? []).filter((j) => /tenant improvement|\bti\b/i.test(j.category || j.name || "")));
  if (same(tiJobs(a), tiJobs(b))) ti++;
  if (same(a.inputs.units.map((u) => u.vacantSince ?? null), b.inputs.units.map((u) => u.vacantSince ?? null))) vac++;
}
ok(plans === 9, `every asset has the business plan and actuals the button builds (${plans} of 9)`);
ok(pros === 9, `every asset has the prospects and leasing manager the button builds (${pros} of 9)`);
ok(tag === 9, `every asset is tagged to the submarket the button tags it to (${tag} of 9)`);
ok(ti === 9 && button.deals.some((d) => (d.inputs.construction?.jobs ?? []).length), `the tenant improvement jobs are the button's (${ti} of 9)`);
ok(vac === 9, `the vacant units have the button's "vacant since" dates (${vac} of 9)`);
ok(same(mk.market.submarkets, button.market.submarkets) && same(mk.market.stats, button.market.stats), `the submarkets and their quarters are the button's (${mk.market.submarkets.length} submarkets, ${mk.market.stats.length} quarters)`);
ok(same(mk.market.services, button.market.services) && DS.servicesOf(mk.market).files.some((f) => f.name === SDS.SAMPLE_SERVICE_FILE), "the made-up data service is added and matched, as the button does");
ok(same(mk.valuations, button.valuations) && Object.keys(mk.valuations).length > 0, `the valuations are the button's (${Object.values(mk.valuations).reduce((n, q) => n + Object.keys(q).length, 0)} marks on ${Object.keys(mk.valuations).length} assets)`);
ok(mk.market.stats.every((s) => s.source === SM.SAMPLE_MARK_SOURCE) && mk.market.submarkets.every((s) => /\(fictional\)/.test(s.name)), "every made-up figure is labelled as made-up (its source and the submarket's name)");

// An older firm whose sample assets were saved without photos, comps or risk entries (the browser tests' fixture).
const thin = fresh.map((d) => ({ id: d.id, inputs: { ...d.inputs, assetMedia: undefined, salesComps: undefined, leasing: undefined, lenderName: undefined, environmental: undefined } }));
const thinLoaded = R.withSampleLoadAssets(thin, { todayISO: TODAY, tags: mk.tags });
ok(thinLoaded.every((d) => (d.inputs.assetMedia?.photos ?? []).length && d.inputs.assetMedia.floorPlan), "an asset saved without photos gets the drawn photos and floor plan");
ok(thinLoaded.every((d) => (d.inputs.salesComps?.comps ?? []).length && (d.inputs.leasing?.comps ?? []).length), "an asset saved without comps gets sales and rent comps");
ok(thinLoaded.every((d, i) => same(d.inputs.salesComps.comps, fresh[i].inputs.salesComps.comps)), "and they are the comps a new firm's asset starts with");

// An asset saved with no rent roll (the browser tests' cut-down firm): it gets a plan; the builder has no prospects for it, and a second run still changes nothing.
const noRoll = fresh.map((d) => ({ id: d.id, inputs: { ...d.inputs, units: [], leasing: undefined } }));
const noRollLoaded = R.withSampleLoadAssets(noRoll, { todayISO: TODAY, tags: mk.tags });
ok(noRollLoaded.every((d) => d.inputs.businessPlan?.revisions?.length === 1) && R.withSampleLoadAssets(noRollLoaded, { todayISO: TODAY, tags: mk.tags }) === noRollLoaded, "an asset with no rent roll gets its plan, and a second run changes nothing");
// Only what is missing; a person's own entries are kept.
const mine = fresh.map((d) => (d.id === "sample-deal-2" ? { ...d, inputs: { ...d.inputs, submarketId: "my-sm", businessPlan: { revisions: [{ by: "me@example.com", budget: { years: [] } }], actuals: {} }, leasing: { ...d.inputs.leasing, prospects: [{ id: "lp-mine", tenant: "My Prospect LLC" }] } } } : d));
const mkMine = R.withSampleLoadMarket({ market: { submarkets: [{ id: "my-sm", name: "My Submarket", metro: "Kent, WA" }], stats: [{ id: "ms-1", submarketId: "my-sm", quarter: "2026-Q3", capRatePct: 6.1 }], mapping: null }, valuations: { "sample-deal-1": { "2026-09-30": { value: 7_777_000, source: "internal", notes: "mine" } } }, deals: mine, todayISO: TODAY });
const mineLoaded = R.withSampleLoadAssets(mine, { todayISO: TODAY, tags: mkMine.tags });
const m2 = by(mineLoaded, "sample-deal-2");
ok(m2.inputs.submarketId === "my-sm" && m2.inputs.businessPlan.revisions[0].by === "me@example.com" && same(m2.inputs.leasing.prospects, [{ id: "lp-mine", tenant: "My Prospect LLC" }]), "an asset with its own plan, prospects and submarket keeps them, untouched");
ok(mkMine.market.submarkets.some((s) => s.id === "my-sm") && mkMine.market.stats.some((s) => s.id === "ms-1") && same(mkMine.valuations, { "sample-deal-1": { "2026-09-30": { value: 7_777_000, source: "internal", notes: "mine" } } }), "the firm's own submarket, statistics and valuation are kept; a firm that holds a valuation on a sample asset gets no sample marks");
ok(!mkMine.tags["sample-deal-2"] && mkMine.tags["sample-deal-1"], "a tag is offered only for an asset with no submarket");

// A second run changes nothing; a firm loaded by the button is left exactly as it is.
const again = R.withSampleLoadAssets(loaded, { todayISO: TODAY, tags: mk.tags }), mkAgain = R.withSampleLoadMarket({ market: mk.market, valuations: mk.valuations, deals: loaded, todayISO: TODAY });
ok(again === loaded && mkAgain.market === mk.market && mkAgain.valuations === mk.valuations && !Object.keys(mkAgain.tags).length, "a second run returns the same data (nothing added twice)");
const full = SF.buildSampleFund({ todayISO: TODAY });
const fullMk = R.withSampleLoadMarket({ market: full.market, valuations: full.valuations, deals: full.deals, todayISO: "2027-02-10" });
ok(R.withSampleLoadAssets(full.deals, { todayISO: "2027-02-10", tags: fullMk.tags }) === full.deals && fullMk.market === full.market && fullMk.valuations === full.valuations, "a firm that pressed the button (even months ago) is left exactly as it is");

// A firm with a data service file of its own (made up here): no made-up service beside it, and the sample submarkets are matched to its markets by name.
const ownFile = { service: "Made Up Data Co", kind: "history", fileName: "made-up.xlsx", asOf: "2026-09-30", asOfAssumed: false, markets: ["Kent, WA", "Top 50 Average"], tables: [], other: [],
  series: [{ key: "capRate", title: "Nominal Cap Rate", sheet: "S", freq: "A", markets: { "Kent, WA": [["2024", 0.061], ["2025", 0.063]], "Top 50 Average": [["2024", 0.058], ["2025", 0.059]] } }] };
const held = DS.importServiceFile({ submarkets: [{ id: "my-sm", name: "Kent Valley", metro: "Kent, WA" }], stats: [], mapping: null }, ownFile, { "my-sm": "Kent, WA" }, { by: "me@example.com", at: TODAY });
const mkOwn = R.withSampleLoadMarket({ market: held, valuations: {}, deals: fresh, todayISO: TODAY });
const svOwn = DS.servicesOf(mkOwn.market);
ok(!svOwn.files.some((f) => f.name === SDS.SAMPLE_SERVICE_FILE) && svOwn.files.length === 1, "a firm with a data service file of its own gets no made-up service beside it");
const kent = mkOwn.market.submarkets.find((s) => String(s.id).startsWith(SM.SAMPLE_SM_PREFIX) && /^Kent/.test(s.metro));
ok(kent && svOwn.mapping[kent.id] === "Kent, WA" && svOwn.mapping["my-sm"] === "Kent, WA", `the sample submarket in a market the firm's file holds is matched to it (${kent?.name} -> ${svOwn.mapping[kent?.id]}); the firm's own match is kept`);

// The pipeline: the three sample deals on a firm with none of them; one a person removed stays removed.
const rows = R.withSampleLoadPipeline([{ id: "pl-mine", name: "Mine" }], { todayISO: TODAY });
ok(rows.length === 4 && same(rows.slice(1), SPL.samplePipelineDeals(TODAY)), "a firm with no sample pipeline deal gets the three the button adds, after its own");
const two = [{ id: "sample-pl-1", name: "kept" }];
ok(R.withSampleLoadPipeline(two, { todayISO: TODAY }) === two && R.withSampleLoadPipeline(rows, { todayISO: TODAY }) === rows, "a firm that holds any of them is left as it is (a removed one does not come back)");

// The automatic load runs them, for a firm behind version 35.
const page = src("app/page.jsx"), sync = page.slice(page.indexOf("async function syncSampleDataNow"), page.indexOf("const sampleSyncKey"));
ok(/fromVersion < 35/.test(sync) && /withSampleLoadAssets\(/.test(sync) && /withSampleLoadMarket\(/.test(sync) && /withSampleLoadPipeline\(/.test(sync), "the automatic load (app/page.jsx syncSampleDataNow) runs the three steps for a firm behind version 35");
done();
