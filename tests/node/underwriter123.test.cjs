// 1.2.3: the detailed Underwriter, part 1 (the NOI built from the rent roll,
// leasing, expenses, recoveries and the tax reassessment), the NOI-by-year
// both models read, and Pipeline's property details. Every figure is checked
// against arithmetic done here by hand.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const U = j(R + "/lib/underwriterDetail.js");
const N = j(R + "/lib/noiOverride.js");
const Q = j(R + "/lib/quickUnderwrite.js");
const C = j(R + "/lib/calculations.js");
const P = j(R + "/lib/pipeline.js");
const S = j(R + "/lib/sampleUnderwriterDetail.js");
const SP = j(R + "/lib/samplePortfolio.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
const { samplePipelineDeals } = j(R + "/lib/samplePipeline.js");
const { sampleVenturePipeline } = j(R + "/lib/sampleVentures.js");
const read = (f) => fs.readFileSync(R + "/" + f, "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, e = 0.5) => Math.abs(a - b) <= e;

// ── The mockup's example: five bays, 48,000 SF, $9.60M ──
const ACQ = "2026-12-01", PRICE = 9_600_000;
const mk = (bump = 0) => {
  const d = U.newDetail();
  d.units = [["Bay 1", "Example Freight Co", 14000, 13.25, "2028-03-31"], ["Bay 2", "Sample Tool Supply", 12000, 13.75, "2029-08-31"], ["Bay 3", "Demo Packaging", 10000, 14.0, "2027-01-31"], ["Bay 4", "Placeholder Labs", 8000, 14.5, "2030-06-30"], ["Bay 5", "", 4000, null, ""]]
    .map(([name, tenant, sf, rentPSF, expiry], i) => U.makeUnit({ id: `u${i}`, name, tenant, sf, rentPSF, expiry, bumpPct: bump, start: "2025-01-01" }));
  d.leasing.marketRentPSF = 14.75; d.leasing.marketGrowthPct = 3; d.leasing.generalVacancyPct = 0; d.leasing.vacantLeaseUpMonth = 24;
  d.expenses[0].annual = 76800; d.expenses[1].annual = 16800; d.expenses[2].annual = 52800; d.expenses.forEach((x) => { x.growthPct = 0; });
  d.tax = { reassess: true, ratePct: 1.1, startYear: 1, growthPct: 0 };
  d.exit.forwardNoi = false; // 1.2.4 added the exit on next year's NOI (tests/node/underwriter124.test.cjs); these checks are of the sale on the final year's, as 1.2.3 built it
  return d;
};
const d = mk();
const st = U.propertyStats(d, { asOf: "2026-11-30" });
check(st.sf === 48000 && st.unitCount === 5 && st.vacantUnits === 1 && st.minSF === 4000 && st.maxSF === 14000 && st.avgSF === 9600, "property: size, units and unit sizes are counted from the rent roll");
check(st.leasedSF === 44000 && near(st.occupancyPct, 91.6667, 0.001) && st.baseRent === 606500 && near(st.avgRentPSF, 606500 / 44000, 1e-9), "property: 44,000 of 48,000 SF leased (91.7%), $606,500 of rent in place");
// Average remaining term, weighted by rent, from 11/30/2026: 16, 33, 2 and 43 months.
check(near(st.waltYears, (185500 * 16 + 165000 * 33 + 140000 * 2 + 116000 * 43) / 606500 / 12, 1e-9), `property: average remaining lease term ${st.waltYears.toFixed(2)} years, weighted by rent`);
const ro = U.rolloverByYear(d);
check(ro.map((x) => `${x.year}:${x.sf}`).join() === "2027:10000,2028:14000,2029:12000,2030:8000" && near(ro[0].pct, 10000 / 480, 1e-9), "rollover: each lease in the year it expires, with its share of the building");

const s = U.detailSchedule(d, { price: PRICE, acquisitionDate: ACQ, years: 5 });
const y1 = s.years[0];
// Year 1 by hand. Bays 1, 2 and 4 pay all year. Bay 3 pays December and January, then rolls: blended downtime
// round(0.35 × 6) = 2 months, so the new lease runs from month 4 at the market rent of that month, eight months.
const blend = U.blendedRoll(d.leasing, 0.65);
check(blend.downtimeMonths === 2 && near(blend.freeRentMonths, 0.65 * 1 + 0.35 * 3, 1e-9) && near(blend.tiPSF, 0.65 * 2 + 0.35 * 8, 1e-9) && near(blend.lcPct, 0.65 * 2 + 0.35 * 6, 1e-9) && blend.termMonths === Math.round((0.65 * 3 + 0.35 * 5) * 12) && near(blend.bumpPct, 3, 1e-9), "leasing: the blended terms are the renewal and new-tenant columns weighted 65 / 35");
const mkt4 = 14.75 * Math.pow(1.03, 4 / 12);
const rent3 = (10000 * mkt4) / 12;
const base1 = 185500 + 165000 + 116000 + (140000 / 12) * 2 + rent3 * 8;
check(near(y1.baseRent, base1), `year 1 base rent ${Math.round(y1.baseRent)}: three bays in place, Bay 3 two months then re-let at the month-4 market rent`);
check(near(y1.freeRent, rent3 * 1.7), "year 1 free rent: 1.7 blended months of the new lease's rent");
check(near(y1.ti, 10000 * 4.1) && near(y1.leasingCosts, y1.ti + y1.lc), "year 1 tenant improvements: 10,000 SF × the blended $4.10");
let term = 0; for (let k = 0; k < blend.termMonths; k++) term += rent3 * Math.pow(1.03, Math.floor(k / 12));
check(near(y1.lc, term * 0.034), "year 1 commission: 3.4% of the new lease's rent over its term");
// Expenses: taxes reassessed at $9.60M × 1.10% = $105,600; insurance $16,800; CAM $52,800.
check(near(y1.opex, 105600 + 16800 + 52800) && near(U.expenseForYear(d.expenses[0], 1, { price: PRICE, tax: d.tax }), 105600), "year 1 expenses: $175,200, with taxes reassessed on the price");
// Recoveries (all NNN, all three lines billed back): each occupied month pays its SF share of $175,200.
const occMonths = 14000 * 12 + 12000 * 12 + 8000 * 12 + 10000 * (2 + 8);
check(near(y1.recoveries, (175200 * occMonths) / (48000 * 12)) && near(y1.occupancyPct, (occMonths / (48000 * 12)) * 100, 1e-9), `year 1 recoveries ${Math.round(y1.recoveries)}: the occupied share of the expenses billed back`);
// Vacancy at market: Bay 5 all year, Bay 3 two months.
let vac = 0; for (let m = 0; m < 12; m++) vac += (4000 * 14.75 * Math.pow(1.03, m / 12)) / 12; for (const m of [2, 3]) vac += (10000 * 14.75 * Math.pow(1.03, m / 12)) / 12;
check(near(y1.vacancyAtMarket, vac) && y1.generalVacancy === 0, "year 1 vacancy at market rent: the empty bay all year and Bay 3's two months down");
check(near(y1.egi, y1.baseRent - y1.freeRent + y1.recoveries) && near(y1.noi, y1.egi - y1.opex), "year 1 NOI = base rent − free rent + recoveries − expenses (before the management fee)");
// The vacant bay leases in month 24 (year 3) on the new-tenant column, with no further downtime.
check(near(s.years[2].ti, 4000 * 8 + 12000 * 4.1) && s.years[1].baseRent > 0, "year 3: the vacant bay leases on the new-tenant column ($8.00 / SF) and Bay 2 rolls on the blended one");

// General vacancy is net of the vacancy already in the rent roll.
const dv = mk(); dv.leasing.generalVacancyPct = 20;
const sv = U.detailSchedule(dv, { price: PRICE, acquisitionDate: ACQ, years: 1 }).years[0];
check(near(sv.generalVacancy, 0.2 * (sv.baseRent + sv.recoveries + sv.vacancyAtMarket) - sv.vacancyAtMarket) && near(U.detailSchedule(mk(), { price: PRICE, acquisitionDate: ACQ, years: 1 }).years[0].generalVacancy, 0), "general vacancy: 20% of potential income less the vacancy already there; none when the rent roll's own vacancy is larger");

// Rent bumps on the anniversary: a lease started 1/1/2025 steps up in January (month 1 after a December closing).
const db = mk(3); db.units = [db.units[0]];
const sb = U.detailSchedule(db, { price: PRICE, acquisitionDate: ACQ, years: 1 }).years[0];
check(near(sb.baseRent, (185500 / 12) * (1 + 11 * 1.03)), "a 3% bump applies from the lease's anniversary month");

// Lease types and the cap.
const one = (type, capPct = null) => { const x = mk(); x.units = [{ ...x.units[0], type, capPct, expiry: "2040-12-31" }]; x.expenses.forEach((e) => { e.growthPct = 10; }); x.tax = { reassess: false }; return U.detailSchedule(x, { price: PRICE, acquisitionDate: ACQ, years: 3 }).years; };
const E1 = 76800 + 16800 + 52800;
const nnn = one("nnn"), mg = one("mg"), gross = one("gross"), capped = one("nnn", 4);
check(near(nnn[0].recoveries, E1) && near(nnn[2].recoveries, E1 * 1.21), "NNN: the tenant pays its share (here all) of the expenses billed back, as they grow");
check(mg[0].recoveries === 0 && near(mg[2].recoveries, E1 * 1.21 - E1), "modified gross: only the increase over the base year");
check(gross.every((r) => r.recoveries === 0), "gross: nothing is billed back");
check(near(capped[0].recoveries, E1) && near(capped[2].recoveries, E1 * 1.04 * 1.04), "a 4% cap limits the recovery to the first year's grown at 4%");
const notRec = mk(); notRec.expenses[2].recoverable = false;
check(near(U.detailSchedule(notRec, { price: PRICE, acquisitionDate: ACQ, years: 1 }).years[0].recoveries, ((105600 + 16800) * occMonths) / (48000 * 12)), "an expense not billed back is left out of recoveries");

// The tax reassessment from a later year, and with growth.
const dt = mk(); dt.tax = { reassess: true, ratePct: 1.1, startYear: 3, growthPct: 2 }; dt.expenses[0].growthPct = 2;
const tl = dt.expenses[0];
check(near(U.expenseForYear(tl, 2, { price: PRICE, tax: dt.tax }), 76800 * 1.02) && near(U.expenseForYear(tl, 3, { price: PRICE, tax: dt.tax }), 105600) && near(U.expenseForYear(tl, 5, { price: PRICE, tax: dt.tax }), 105600 * 1.02 * 1.02), "taxes follow the seller's bill until the reassessment year, then price × rate, grown from there");
check(near(U.expenseForYear(dt.expenses[1], 3, { price: PRICE, tax: dt.tax }), 16800), "the reassessment touches the tax line only");

// ── Into the Underwriter's model and the asset model ──
const q0 = { ...Q.QUICK_DEFAULTS, purchasePrice: PRICE, acquisitionDate: ACQ, holdYears: 5, exitCapPct: 6.75, noiYear1: 614000, noiGrowthPct: 3 };
const before = Q.quickUnderwrite(q0);
check(near(before.years[2].noiGross, 614000 * 1.03 * 1.03, 1e-6) && before.years.every((r) => r.leasingCosts === 0), "Quick is unchanged: year 1 NOI grown at the typed rate, no leasing costs");
const q1 = U.setDetailEnabled({ ...q0, detail: mk() }, true);
check(JSON.stringify(q1.noiByYear) === JSON.stringify(s.years.map((r) => Math.round(r.noi))) && q1.noiYear1 === q1.noiByYear[0] && near(q1.noiGrowthPct, N.impliedGrowthPct(q1.noiByYear), 1e-12) && q1.noiByYearGrowthPct === q1.noiGrowthPct, "Detailed writes each year's NOI, year 1 and the growth they imply");
check(q1.detail.quickNoiYear1 === 614000 && q1.detail.sellerNoi === 614000, "the NOI typed in Quick is kept, as the figure to go back to and as the seller's");
const r1 = Q.quickUnderwrite(q1);
check(r1.years.every((r, i) => near(r.noiGross, q1.noiByYear[i], 1e-6) && near(r.leasingCosts, q1.leasingCostsByYear[i], 1e-6)), "the Underwriter's model uses each built-up year and its leasing costs");
check(near(r1.years[0].netCF, r1.years[0].noi - r1.years[0].leasingCosts - r1.years[0].debtService - r1.years[0].amFee - r1.years[0].cmFee - r1.years[0].capCost - r1.years[0].extFee, 1e-6), "leasing costs come out of cash flow below NOI");
const main = C.underwrite(Q.toMainInputs(q1, { ...DEFAULT_INPUTS, units: [] }));
check(main.annualCashFlows.slice(0, 5).every((cf, i) => near(cf.noi, r1.years[i].noi, 0.01)), `the asset model's NOI agrees with the Underwriter's in every year (${Math.round(main.annualCashFlows[0].noi)})`);
check(near(main.returns.exitValue, r1.years[4].salePrice, 1), "and so does the sale value");
// The levers that move a typed NOI still move a detailed one.
check(near(N.overrideNoiGross({ ...q1, noiYear1: q1.noiYear1 * 0.9 }, 3), q1.noiByYear[2] * 0.9, 1e-6), "a 10% cut to year 1 (Return Stress Testing's vacancy shock) cuts every year 10%");
const g = q1.noiGrowthPct;
check(near(N.overrideNoiGross({ ...q1, noiGrowthPct: g + 1 }, 1), q1.noiByYear[0], 1e-9) && near(N.overrideNoiGross({ ...q1, noiGrowthPct: g + 1 }, 4), q1.noiByYear[3] * Math.pow((1 + (g + 1) / 100) / (1 + g / 100), 3), 1e-6), "a point more growth tilts the later years and leaves year 1");
check(near(N.overrideNoiGross(q1, 7), q1.noiByYear[4] * Math.pow(1 + g / 100, 2), 1e-6), "a year past the schedule carries on at the implied growth");
// Back to Quick, and a detail with no rent roll.
const q2 = U.setDetailEnabled(q1, false);
check(q2.noiYear1 === 614000 && q2.noiGrowthPct === 3 && !("noiByYear" in q2) && !("leasingCostsByYear" in q2) && q2.detail.units.length === 5, "Quick again: the typed NOI and growth return; the rent roll is kept for next time");
const empty = U.setDetailEnabled(q0, true);
check(!U.detailReady(empty.detail) && empty.noiYear1 === 614000 && !("noiByYear" in empty), "Detailed with no rent roll: the typed NOI still drives the model");
check(U.withDetail(q0) === q0, "a deal that never used Detailed is untouched");
// A change to the price moves the reassessed tax when the build-up is re-run.
const q3 = U.withDetail({ ...q1, purchasePrice: PRICE + 1_000_000 });
check(q3.noiByYear[0] < q1.noiByYear[0] && near(q1.noiByYear[0] - q3.noiByYear[0], 11000 * (1 - occMonths / (48000 * 12)), 1), "a higher price raises the reassessed tax; the NOI falls by the part not billed back");

// ── Pipeline: the property's description ──
const row = P.makePipelineDeal({ name: "X", sf: "48,000", unitCount: "5", occupancyPct: "91.7%", yearBuilt: 1998, clearHeightFt: "22", landAcres: "3.4" });
check(row.unitCount === 5 && row.occupancyPct === 91.7 && row.yearBuilt === 1998 && row.clearHeightFt === 22 && row.landAcres === 3.4 && row.dockDoors === null, "a pipeline deal holds the property's description (blank until entered)");
check(P.PROPERTY_FACTS.length === 9 && P.PROPERTY_FACTS.every(([k]) => k in row), "nine facts, each a field of the deal");
const grid = [["Property Name", "RBA", "Asking Price", "Number of Units", "Percent Leased", "Year Built", "Clear Height", "Dock Doors"], ["Fictional Park", 60000, 12000000, 8, "95%", 2004, 24, 10]];
const info = P.detectPipelineMapping(grid);
const imp = P.importPipeline([], grid, info, { today: "2026-11-30" }).deals[0];
check(imp.unitCount === 8 && imp.occupancyPct === 95 && imp.yearBuilt === 2004 && imp.clearHeightFt === 24 && imp.dockDoors === 10, "an imported list fills them from its columns");
check(P.templateRows()[0].length === P.templateRows()[1].length, "the import template has a value under every heading");
const pj = read("components/Pipeline.jsx");
check(pj.includes('data-testid="pipeline-details-link"') && pj.includes("PROPERTY_FACTS.map") && /openDetails\.has\(d\.id\) &&/.test(pj), "Pipeline: a Details link beside the name opens them");

// ── Sample data (version 22) ──
const T = "2026-11-30";
const rows = [...samplePipelineDeals(T), ...sampleVenturePipeline(T)];
check(rows.length === 5 && rows.every((r) => P.PROPERTY_FACTS.every(([k]) => r[k] != null)), "every sample pipeline deal has its property description");
const r2 = rows.find((r) => r.id === S.SAMPLE_DETAIL_ROW);
const roll = S.sampleRentRoll(r2, r2.expectedClose);
check(roll.reduce((a, u) => a + u.sf, 0) === r2.sf && near(roll.reduce((a, u) => a + u.sf * (u.rentPSF ?? 0), 0), r2.noi, r2.sf * 0.005), `the sample rent roll adds up to the deal's square feet, and its rents to the deal's NOI (${Math.round(roll.reduce((a, u) => a + u.sf * (u.rentPSF ?? 0), 0))} vs ${r2.noi})`);
check(r2.unitCount === roll.length && near(r2.occupancyPct, (roll.filter((u) => u.tenant).reduce((a, u) => a + u.sf, 0) / r2.sf) * 100, 0.05), "the deal's units and occupancy are counted from that rent roll");
check(S.withSamplePropertyFacts(r2) === r2 && S.withSamplePropertyFacts({ ...r2, yearBuilt: 2010, unitCount: null }).yearBuilt === 2010 && S.withSamplePropertyFacts({ id: "mine", sf: 1000 }).unitCount === undefined, "the load fills only blank fields, once, and never a deal of the firm's own");
const quick = { ...Q.QUICK_DEFAULTS, ...P.toQuickInputs(r2), acquisitionDate: r2.expectedClose };
const deal = { id: "sample-uw-sample-pl-2", linked: true, pipelineId: r2.id, quick, inputs: Q.toMainInputs(quick, { ...DEFAULT_INPUTS, units: [] }) };
const remodel = (x, qq) => ({ ...x, quick: qq, inputs: Q.toMainInputs(qq, x.inputs) });
const sd = S.withSampleDetail(deal, r2, remodel);
check(sd.quick.detail.enabled && sd.quick.detail.units.length === roll.length && sd.quick.detail.sellerNoi === r2.noi && Array.isArray(sd.quick.noiByYear) && JSON.stringify(sd.inputs.noiByYear) === JSON.stringify(sd.quick.noiByYear), "the sample deal's underwriting gets its build-up, the asset model the same years");
check(JSON.stringify(sd.quick.noiByYear) === JSON.stringify(U.withDetail({ ...quick, detail: sd.quick.detail }).noiByYear), "its NOI is worked out by the Underwriter's own function, not carried");
check(S.withSampleDetail(sd, r2, remodel) === sd && S.withSampleDetail({ ...deal, pipelineId: "sample-pl-1" }, rows[0], remodel).quick.detail === undefined, "added once, and only to that one sample deal");
const page = read("app/page.jsx");
check(SP.SAMPLE_DATA_VERSION >= 22 && /fromVersion < 22\)[\s\S]{0,500}withSamplePropertyFacts[\s\S]{0,500}withSampleDetail/.test(page) && /plan\.addDeals[^\n]*\.map\(detailed\)/.test(page), "sample data version 22: the automatic load adds both, and a new sample underwriting is made with its build-up");

// ── The screen ──
const ud = read("components/UnderwriterDetail.jsx"), qu = read("components/QuickUnderwrite.jsx");
check(U.DETAIL_TABS.map(([, l]) => l).join("|") === "Summary|Property|Rent roll|Leasing|Expenses|Capital|Debt|Exit" && ud.includes("DETAIL_TABS.map") && ud.includes('modeBtn("quick", "Quick")') && ud.includes('modeBtn("detailed", "Detailed")'), "Quick | Detailed, and the sub-tabs in Detailed (eight since 1.2.4)");
check(/const facts = pipelineRow \?\? d\?\.property/.test(ud) && /pipelineRow \? onRowChange\?\.\(\{ \[k\]: v \}\)/.test(ud) && /pipelineRow=\{row \?\? null\}/.test(page), "the Property sub-tab reads and writes the pipeline deal's own details");
check(/next\?\.detail\?\.enabled \? withDetail\(next\) : next/.test(qu) && qu.includes('data-testid="uw-noi-from-detail"'), "every change on the Underwriter re-runs the build-up while Detailed is on");
const cj = read("lib/calculations.js"), qj = read("lib/quickUnderwrite.js");
check(cj.includes("overrideNoiGross(inputs, year)") && cj.includes("overrideLeasingCosts(inputs, year)") && qj.includes("overrideNoiGross(inp, y)") && qj.includes("overrideLeasingCosts(inp, y)"), "both models read the NOI of a year from the one function");
// The manual and the plan carry the release.
{
  const manual = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md"), V = j(R + "/lib/version.js");
  check(V.APP_VERSION === JSON.parse(read("package.json")).version && V.APP_VERSION.localeCompare("1.2.3", undefined, { numeric: true }) >= 0, "version 1.2.3 or later, the same in lib/version.js and package.json");
  check(manual.includes("### What's in 1.2.3") && manual.includes("| **1.2.3** |") && manual.includes("### 7.72 The detailed Underwriter"), "the manual: What's in 1.2.3, the roadmap row and the detailed Underwriter's section");
  check(plan.includes("version 1.2.3, the detailed Underwriter") && plan.includes("| 1.2.3 | **The detailed Underwriter"), "the plan: the 1.2.3 entry and its row in Releases");
}

console.log(`underwriter123: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
