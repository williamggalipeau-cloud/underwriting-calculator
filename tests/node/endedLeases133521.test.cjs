// 1.3.3.5.2.1: the proofs of this release. Every expected figure is worked by hand here (dates, rents, counts), not by
// the function under test.
//   E44  a lease that ended with nothing recorded after it leaves the unit vacant from the next day (the user, 12/4:
//        "expired leases should be marked as vacant until the lease is renewed or the unit is rented to a new tenant");
//        the sample records what happened to each lease that ended by 11/27/2026: six in ten renewed, three in ten a
//        new tenant, one in ten a move-out (lib/sampleEndedLeases.js), as real records (addLaterLease, recordMoveOut).
//   R14  the sample plan made again on the finished asset, on both paths (the button and the automatic load).
//   R19  a sample pipeline deal underwritten by Screen starts on the sample's 5.00% exit cap, as an upgraded firm's.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
let pass = 0, fail = 0;
const check = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
const LH = j(R + "/lib/leaseHistory.js"), SE = j(R + "/lib/sampleEndedLeases.js"), SP = j(R + "/lib/samplePortfolio.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { underwrite } = j(R + "/lib/calculations.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
const page = fs.readFileSync(R + "/app/page.jsx", "utf8");
const T = "2026-11-27";

// ── E44: the rule, on a made-up asset ──
{
  const base = { acquisitionDate: "2026-01-01", rentPerSF: 20, annualRentEscalationPct: 3, units: [] };
  const u = { id: "u1", name: "101", squareFeet: 1000, leaseStatus: "occupied", tenantName: "Example Tenant LLC", currentRentPSF: 18, leaseEnd: "2026-06-30" };
  const inp = { ...base, units: [u] };
  const on = (iso) => LH.unitToday(u, inp, iso);
  check(on("2026-06-30").leaseStatus === "occupied" && on("2026-06-30").tenantName === "Example Tenant LLC", "on its last day the lease is in force");
  const v = on("2026-07-01");
  check(v.leaseStatus === "vacant" && v.vacantSince === "2026-07-01" && v.endedTenant === "Example Tenant LLC" && v.endedOn === "2026-06-30" && v.leaseTodayStatus === "ended", "the next day, with nothing recorded, the unit is vacant from 7/1/2026 and says whose lease ended");
  check(LH.inputsToday(inp, "2026-07-01").units[0].leaseStatus === "vacant", "the rent roll as of today reads it vacant too");
  // A lease with no term at all never ends in the cash flow model, so it is never read as ended.
  const noTerm = { ...u, leaseEnd: undefined };
  check(LH.unitToday(noTerm, { ...base, units: [noTerm] }, "2030-01-01") === noTerm, "a lease with no end date and no months left is left as it is");
  // Before the purchase nothing is read as ended.
  check(LH.unitToday(u, { ...base, acquisitionDate: "2027-01-01", units: [u] }, "2026-07-01") === u, "an asset not yet bought is left as it is");
  // A renewal recorded: occupied again from its start.
  const r = LH.addLaterLease(inp, "u1", { kind: "renewal", tenantName: "Example Tenant LLC", start: "2026-07-01", end: "2028-06-30", rentPSF: 19 }, { by: "test", at: "2026-07-01T12:00:00Z" });
  check(!r.error && LH.unitToday(r.inputs.units[0], r.inputs, "2026-07-01").leaseStatus === "occupied", "once the renewal is recorded the unit is occupied");
  // The model is unchanged by the rule: it is a reading of the rent roll today.
  const m0 = underwrite({ ...DEFAULT_INPUTS, ...inp, units: [u] }).annualCashFlows[0].noi;
  check(Number.isFinite(m0), "the cash flow model runs on the asset (its months after the end use the rollover assumptions)");
}

// ── E44: the sample records on the loaded sample firm (11/27/2026) ──
const f = buildSampleFund({ todayISO: T });
const recs = [];
for (const d of f.deals) for (const u of d.inputs.units ?? []) {
  for (const l of u.laterLeases ?? []) if (l.addedBy === SE.SAMPLE_ENDED_BY) recs.push({ asset: d.inputs.propertyName, unit: u.name, what: l.kind === "renewal" ? "R" : "N", l, u, d });
  if (u.moveOut?.by === SE.SAMPLE_ENDED_BY) recs.push({ asset: d.inputs.propertyName, unit: u.name, what: "V", mo: u.moveOut, u, d });
}
const key = recs.map((x) => `${x.asset} ${x.unit} ${x.what}`).sort().join("; ");
check(key === "Airport Flex Park 001 R; Airport Flex Park 002 N; Harbor Light Industrial 001 V; Route 9 Small Bay 001 R; Route 9 Small Bay 002 R", `the five leases ended by 11/27/2026: three renewals, one new tenant, one move-out (${key})`);
// The mix over a run of ten is six, three and one.
check(SE.ENDED_CYCLE.filter((x) => x === "R").length === 6 && SE.ENDED_CYCLE.filter((x) => x === "N").length === 3 && SE.ENDED_CYCLE.filter((x) => x === "V").length === 1, "the cycle is six renewals, three new tenants and one move-out in ten");
{
  // Airport Flex Park 001: lease ended 7/30/2026; renewal from 7/31/2026 for the unit's 24-month term, at 98% of the
  // asset's market rent ($39.64, bought 1/30/2026, 3% a year) grown to the start: 6.03 months -> 39.64 x 1.03^(6.03/12)
  // = 40.2337; x 0.98 = 39.43.
  const a1 = recs.find((x) => x.asset === "Airport Flex Park" && x.unit === "001").l;
  const g1 = 39.64 * Math.pow(1.03, ((Date.parse("2026-07-31") - Date.parse("2026-01-30")) / 864e5 / 30.4375) / 12) * 0.98;
  check(a1.start === "2026-07-31" && a1.end === "2028-07-30" && a1.tenantName === "Ironwood Electrical Contractors" && Math.abs(a1.rentPSF - 39.43) < 0.005 && Math.abs(g1 - 39.43) < 0.01 && a1.tiPSF === 2 && a1.lcPct === 2 && a1.freeMonths === 0, `Airport Flex Park 001: renewal 7/31/2026 to 7/30/2028 at $39.43 (by hand ${g1.toFixed(2)}), $2 TI, 2% commission`);
  // Airport Flex Park 002: ended 9/30/2026; new tenant from the 1st of the month after the 2-month downtime (10/1 + 2
  // months = 12/1/2026), at the full market rent: 10.07 months -> 39.64 x 1.03^(10.07/12) = 40.63.
  const a2 = recs.find((x) => x.asset === "Airport Flex Park" && x.unit === "002").l;
  check(a2.start === "2026-12-01" && a2.end === "2028-11-30" && Math.abs(a2.rentPSF - 40.63) < 0.005 && a2.tenantName.startsWith("Example ") && a2.tenantName !== "Evergreen Food Distributors" && a2.tiPSF === 8 && a2.lcPct === 6 && a2.freeMonths === 1, "Airport Flex Park 002: a new tenant from 12/1/2026 at $40.63, $8 TI, 6% commission, one month free");
  // Between the end and the new lease the unit is vacant.
  const u2 = recs.find((x) => x.asset === "Airport Flex Park" && x.unit === "002");
  check(LH.unitToday(u2.u, u2.d.inputs, "2026-11-27").leaseStatus === "vacant" && LH.unitToday(u2.u, u2.d.inputs, "2026-12-01").leaseStatus === "occupied", "Airport Flex Park 002 is vacant on 11/27 and leased on 12/1");
  // Harbor Light Industrial 001: did not renew; vacant from 10/31/2026.
  const h = recs.find((x) => x.what === "V");
  check(h.mo.date === "2026-10-30" && h.mo.reason === "expired" && h.mo.tenantName === "Northstar Woodworks" && LH.unitToday(h.u, h.d.inputs, T).leaseStatus === "vacant", "Harbor Light Industrial 001: the tenant moved out at its lease end, 10/30/2026; vacant on 11/27");
}
// Nothing ended on 11/27 is left unrecorded on Model Fund I; the two sample leases ending just after (11/28, 11/30) on
// the joint venture and separate account show the rule.
{
  const open = f.deals.flatMap((d) => SE.sampleEndedUnits(d.inputs, T).map((x) => `${d.inputs.propertyName} ${x.u.name}`));
  check(open.length === 0, `no Model Fund I lease ended by 11/27/2026 is left without a record (${open.join(", ") || "none"})`);
}
// The records do not depend on the day the sample is loaded.
{
  const later = buildSampleFund({ todayISO: "2027-02-15" });
  const at = (fund) => fund.deals.flatMap((d) => d.inputs.units.flatMap((u) => [...(u.laterLeases ?? []).filter((l) => l.addedBy === SE.SAMPLE_ENDED_BY).map((l) => `${d.id} ${u.name} ${l.kind} ${l.start} ${l.rentPSF}`), ...(u.moveOut?.by === SE.SAMPLE_ENDED_BY ? [`${d.id} ${u.name} out ${u.moveOut.date}`] : [])])).sort().join("|");
  check(at(later) === at(f), "a sample loaded on 2/15/2027 holds the same records as one loaded on 11/27/2026");
}
// Run twice: nothing more; a person's own record is never touched.
{
  const d = f.deals[0];
  check(SE.withSampleEndedLeases(d.inputs, d.id, { todayISO: T }) === d.inputs, "a second run changes nothing");
  const raw = SP.buildSampleDeals(DEFAULT_INPUTS, { todayISO: T })[0].inputs;
  const u001 = raw.units.find((u) => u.name === "001");
  const mine = LH.addLaterLease(raw, u001.id, { kind: "new", tenantName: "My Own Tenant LLC", start: "2026-09-01", end: "2029-08-31", rentPSF: 30 }, { by: "a person", at: "2026-09-01T12:00:00Z" }).inputs;
  const after = SE.withSampleEndedLeases(mine, "sample-deal-1", { todayISO: T });
  check(after.units.find((u) => u.name === "001").laterLeases.length === 1 && after.units.find((u) => u.name === "001").laterLeases[0].tenantName === "My Own Tenant LLC", "a unit with a lease a person recorded is left as it is");
  check(/if \(!load36 \|\| !\(d\.id\.startsWith\("sample-deal-"\) \|\| isSampleVentureDeal\(d\.id\)\)\) return d;/.test(page), "the load's step runs only on the sample assets");
}
// The closing documents are the model at closing (before the leases recorded since); the sale documents dated after an
// event include it (Harbor Light's broker opinion of 11/2/2026, after the 10/30 move-out).
{
  const fund = JSON.parse(fs.readFileSync(R + "/scripts/sample-deal-docs/fund.json", "utf8"));
  const air = fund.assets.find((a) => a.name === "Airport Flex Park"), hb = fund.assets.find((a) => a.name === "Harbor Light Industrial");
  const d1 = f.deals.find((d) => d.inputs.propertyName === "Airport Flex Park").inputs, d3 = f.deals.find((d) => d.inputs.propertyName === "Harbor Light Industrial").inputs;
  check(air.model.noi1 === d1.icApproved.noi1 && air.model.noi1 === Math.round(underwrite(LH.inputsAtPurchase(d1)).annualCashFlows[0].noi) && air.model.noi1 !== Math.round(underwrite(d1).annualCashFlows[0].noi), `Airport Flex Park's IC approval is the model at closing ($${air.model.noi1.toLocaleString("en-US")}), not today's`);
  const noiNow = Math.round(underwrite(d3).annualCashFlows[0].noi), bov = d3.dispositions[0].bovs[0];
  check(hb.model.noi1Now === noiNow && Math.abs(bov.capPct - (noiNow / bov.price) * 100) < 0.006 && bov.price === 10100000, `Harbor Light's broker value, $10,100,000, is today's year-1 NOI ($${noiNow.toLocaleString("en-US")}) at its 6.40% cap`);
}

// A firm at version 35 holding the earlier sample values of Harbor Light's sale and its broker-opinion research item is
// brought to these by the load (lib/sampleTermChanges.json "36"); a value a person changed is kept.
{
  const DT = j(R + "/lib/sampleDocTerms.js"), CH = require(R + "/lib/sampleTermChanges.json");
  const d3 = f.deals.find((d) => d.id === "sample-deal-3").inputs;
  const sale = d3.dispositions.findIndex((x) => x.startedFrom === "Sample sale (fictional)"), ri = d3.research.findIndex((x) => x.id === "srs-3-bov");
  const at35 = JSON.parse(JSON.stringify(d3));
  Object.assign(at35.dispositions[sale], { targetPrice: 10500000 }); at35.dispositions[sale].bovs[0].price = 10200000; at35.dispositions[sale].offers[0].price = 10100000;
  at35.dispositions[sale].bovs[0].notes = CH["36"].find((x) => x[1] === "sale.bovs.0.notes")[2]; at35.research[ri].keyFigures = "Most likely value $10,200,000; cap rate 6.4%";
  const up = DT.withSampleTermChanges(at35, "sample-deal-3", { fromVersion: 35 });
  check(JSON.stringify(up) === JSON.stringify(d3), "a firm at version 35 with Harbor Light's earlier sample sale and research figures is brought to version 36's");
  check(up.research[ri].keyFigures === "Most likely value $10,100,000; cap rate 6.4%", "Harbor Light's broker-opinion research item reads $10,100,000");
  const mine = JSON.parse(JSON.stringify(at35)); mine.research[ri].keyFigures = "My own note";
  check(DT.withSampleTermChanges(mine, "sample-deal-3", { fromVersion: 35 }).research[ri].keyFigures === "My own note", "a research figure a person changed is kept");
}

// The sample Custom Report's filed run is made again from the fund as it is (its IRRs move with the leases recorded);
// a run a person filed is kept.
{
  const SRF = j(R + "/lib/sampleRefresh.js");
  const run = (id, by, irr) => ({ id, reportId: "custom-sample-1", name: "x", v: 1, by, at: "2026-10-31T12:00:00.000Z", result: { to: "2026-09-30", rows: [{ values: { irr } }] } });
  const prev = { reports: { custom: [{ id: "custom-sample-1" }], customRuns: [run("run-custom-sample-1-2026-09-30-1", "Sample data (fictional)", 0.11), run("run-mine", "someone@example.com", 0.2)] } };
  const fresh = { reports: { customRuns: [run("run-custom-sample-1-2026-09-30-1", "Sample data (fictional)", 0.12)] } };
  const out = SRF.refreshSampleFundRecords(prev, fresh);
  check(out.reports.customRuns[0].result.rows[0].values.irr === 0.12 && out.reports.customRuns[1].result.rows[0].values.irr === 0.2 && out.reports.custom === prev.reports.custom, "the sample report run is made again; a person's run and the saved reports are kept");
  check(SRF.refreshSampleFundRecords(out, fresh) === out, "a second refresh changes nothing");
  check(JSON.stringify(SRF.withoutSampleRecords({ reports: { custom: [1], customRuns: [1], issued: [1] } }).reports) === JSON.stringify({ custom: [], customRuns: [], issued: [] }), "the fresh build makes the sample reports and run afresh");
}

// ── R14: the plan made on the finished asset; the plan's capital carries no spent of its own on Model Fund I ──
{
  const SPN = j(R + "/lib/samplePlans.js"), SRF = j(R + "/lib/sampleRefresh.js"), CP = j(R + "/lib/capitalProjects.js");
  const owned = f.deals.filter((d) => d.inputs.businessPlan && d.inputs.acquisitionDate <= T);
  check(owned.length >= 6 && owned.every((d) => { const fresh = SPN.sampleFundPlanFor(d.inputs, d.id, { todayISO: T }); return SRF.refreshSampleActuals(SRF.refreshSamplePlan(d.inputs, fresh), fresh) === d.inputs; }), `on the fund the button builds, each sample plan is already the one made on the finished asset (${owned.length} assets): the load's step changes nothing`);
  check(owned.every((d) => (d.inputs.businessPlan.revisions[0].plan.capital ?? []).every((c) => !c.spent)), "no Model Fund I plan's capital line carries a spent figure of its own");
  const a = f.deals[0].inputs, rows = CP.capitalRows(a, a.businessPlan.revisions[0].plan, a.businessPlan);
  check(rows.some((r) => r.spentFrom === "invoices") && rows.filter((r) => r.spentFrom !== "invoices").every((r) => r.spent === 0), "Airport Flex Park's spent is the construction invoices only");
  // The budget at closing is the model at closing.
  const BP = j(R + "/lib/businessPlan.js"), b0 = a.businessPlan.revisions[0].budget;
  const yAt = BP.budgetFromModel(LH.inputsAtPurchase(a), { label: "x", at: "x" }).years, yNow = BP.budgetFromModel(a, { label: "x", at: "x" }).years;
  check(JSON.stringify(b0.years) === JSON.stringify(yAt) && JSON.stringify(yAt) !== JSON.stringify(yNow), `the closing budget is the model at closing (year-1 rent $${Math.round(b0.years[0].lines.rent).toLocaleString("en-US")}), not today's with the leases recorded since ($${Math.round(yNow[0].lines.rent).toLocaleString("en-US")})`);
}

// ── R19: the fresh path starts the Screen underwriting at 5.00%, as the upgrade moves it ──
{
  const V = j(R + "/lib/sampleVentures.js"), Q = j(R + "/lib/quickUnderwrite.js"), SU = j(R + "/lib/samplePipelineUw.js");
  check(Q.QUICK_DEFAULTS.exitCapPct === 4 && SU.SAMPLE_EXIT_CAP_PCT === 5, "Screen starts at 4.00% with no market data; the sample's figure is 5.00%");
  const toDeal = (r) => ({ id: `pl-x-${r.id}`, linked: true, pipelineId: r.id, quick: { ...Q.QUICK_DEFAULTS }, inputs: { ...DEFAULT_INPUTS, propertyName: r.name } });
  const add = V.sampleVenturesToAdd({ deals: [], funds: {}, valuations: {}, gp: null, pipeline: [] }, { baseInputs: DEFAULT_INPUTS, todayISO: T, toDeal });
  const scr = add.deals.filter((d) => d.linked);
  check(scr.length === 2 && scr.every((d) => d.quick.exitCapPct === 5 && d.inputs.exitCapRatePct === 5), "a new firm's two screened sample deals are on 5.00%, in the Screen inputs and the full model");
  const up = (d) => SU.withSampleExitCap({ ...d, quick: { ...d.quick, exitCapPct: 4 } }, (x, q) => ({ ...x, quick: q, inputs: Q.toMainInputs(q, x.inputs) }));
  check(scr.every((d) => JSON.stringify(up(d).quick) === JSON.stringify(d.quick) && up(d).inputs.exitCapRatePct === d.inputs.exitCapRatePct), "an upgraded firm's are moved to the same figure");
}

// ── Version 36 ──
check(SP.SAMPLE_DATA_VERSION === 36 && /const load36 = fromVersion < 36;/.test(page) && /const withDocs = \(d0\) => step36\(step35\(withDocsCore\(d0\)\)\);/.test(page), "sample data version 36: the step runs on the load, after version 35's");

console.log(`endedLeases133521: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
