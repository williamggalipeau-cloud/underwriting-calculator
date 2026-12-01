// 1.2.3: sample data for the detailed Underwriter and for Pipeline's property
// details, so both can be tested without typing anything in.
//   - Every sample pipeline deal gets its property description.
//   - One sample deal (Example Canyon Flex, at LOI) gets a detailed
//     underwriting: a rent roll, leasing assumptions, expenses and a tax
//     reassessment.
// Nothing here carries a figure of its own: the rent roll is cut from the
// deal's square feet, its rents add up to the deal's NOI as the pipeline
// holds it (the seller's figure), its dates run from the deal's closing
// date, and the description is counted from that rent roll. The NOI itself
// is then worked out by the Underwriter's own function (withDetail).
import { DEFAULT_DEBT, makeExpense, makeProject, makeUnit, newDetail, withDetail } from "@/lib/underwriterDetail";
import { PROPERTY_FACTS } from "@/lib/pipeline";

export const SAMPLE_DETAIL_ROW = "sample-pl-2";
const SHARES = [14 / 48, 12 / 48, 10 / 48, 8 / 48]; // four leased units; the rest is one vacant unit
const RENT_TILT = [0.97, 1.0, 1.02, 1.05];
const EXPIRY_MONTHS = [16, 33, 2, 43]; // after closing
const TENANTS = ["Example Freight Co", "Sample Tool Supply", "Demo Packaging", "Placeholder Labs"];
const TENANT_SIC = ["4213", "5085", "3089", "8731"]; // 1.2.6: each sample tenant's SIC code (lib/sampleMemos.js gives the same to a sample made earlier)
const addMonthsEnd = (iso, n) => { const d = new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + n + 1, 0)); return d.toISOString().slice(0, 10); };
const round = (v, step) => Math.round(v / step) * step;

// The sample rent roll of a pipeline deal: [{ name, tenant, sf, rentPSF, start, expiry }], the last unit vacant.
export function sampleRentRoll(row, closing) {
  const sf = Number(row.sf) || 0, noi = Number(row.noi) || 0;
  const sizes = SHARES.map((s) => round(sf * s, 500));
  const vacant = Math.max(0, sf - sizes.reduce((a, b) => a + b, 0));
  const leased = sizes.reduce((a, b) => a + b, 0);
  const avg = leased > 0 ? noi / leased : 0;
  // Rents tilt around the average and are scaled so that they add up to the deal's NOI.
  const raw = sizes.map((s, i) => s * avg * RENT_TILT[i]);
  const k = raw.reduce((a, b) => a + b, 0) > 0 ? noi / raw.reduce((a, b) => a + b, 0) : 0;
  const units = sizes.map((s, i) => ({ name: `Bay ${i + 1}`, tenant: TENANTS[i], sicCode: TENANT_SIC[i], sf: s, rentPSF: Math.round(avg * RENT_TILT[i] * k * 100) / 100, start: addMonthsEnd(closing, EXPIRY_MONTHS[i] - 60).slice(0, 8) + "01", expiry: addMonthsEnd(closing, EXPIRY_MONTHS[i]) }));
  if (vacant > 0) units.push({ name: `Bay ${sizes.length + 1}`, tenant: "", sf: vacant, rentPSF: null, start: "", expiry: "" });
  return units;
}

// The property description of a sample pipeline deal, counted from its sample rent roll.
export function samplePropertyFacts(row) {
  const sf = Number(row.sf) || 0;
  if (!(sf > 0)) return {};
  const roll = sampleRentRoll(row, row.expectedClose || "2027-01-01");
  const leased = roll.filter((u) => u.tenant).reduce((s, u) => s + u.sf, 0);
  return { unitCount: roll.length, occupancyPct: Math.round((leased / sf) * 1000) / 10, officePct: 12, yearBuilt: 1998, clearHeightFt: 22, dockDoors: Math.max(1, Math.round(sf / 6000)), driveIns: Math.max(1, Math.round(sf / 9600)), landAcres: Math.round((sf / 0.324 / 43560) * 10) / 10, parkingSpaces: Math.round(sf / 500) };
}
// A sample row with its description, only where a field is blank.
export function withSamplePropertyFacts(row) {
  if (!String(row?.id ?? "").startsWith("sample-pl-")) return row;
  const f = samplePropertyFacts(row);
  const add = Object.fromEntries(PROPERTY_FACTS.map(([key]) => key).filter((key) => row[key] == null && f[key] != null).map((key) => [key, f[key]]));
  return Object.keys(add).length ? { ...row, ...add } : row;
}

// 1.2.4: the sample capital plan, loan terms and exit of that underwriting.
// The project budgets are cut from the deal's square feet; the rest are
// settings (a fee, two sizing tests, the exit on next year's NOI), not figures.
export function samplePart2(row) {
  const sf = Number(row.sf) || 0;
  const vacant = sampleRentRoll(row, row.expectedClose || "2027-01-01").filter((u) => !u.tenant).reduce((t, u) => t + u.sf, 0);
  return {
    capital: {
      reservePSF: 0.15,
      projects: [
        makeProject({ id: "sample-dp-1", project: "Roof, Bays 3 to 5", type: "Roof", year: 1, budget: round(sf * 6.5, 5000), lenderFunded: true, notes: "Tear-off and replace; the seller's report gives it three years" }),
        makeProject({ id: "sample-dp-2", project: "Paving and striping", type: "Parking lot / paving", year: 1, budget: round(sf * 2.5, 5000), lenderFunded: true, notes: "" }),
        makeProject({ id: "sample-dp-3", project: "LED lighting", type: "Electrical", year: 2, budget: round(sf * 1.5, 5000), lenderFunded: false, notes: "Paid from cash flow" }),
        ...(vacant > 0 ? [makeProject({ id: "sample-dp-4", project: "Vacant bay: spec office", type: "Interior", year: 1, budget: round(vacant * 25, 5000), lenderFunded: true, notes: "To lease the empty bay" })] : []),
      ],
    },
    debt: { ...DEFAULT_DEBT, originationFeePct: 1, minDscr: 1.25, minDebtYieldPct: 8 },
    exit: { forwardNoi: true, targetIrrPct: 10 },
  };
}

// The sample detailed underwriting, from the pipeline row and the deal's Underwriter inputs.
export function sampleDetail(row, quick) {
  const closing = quick?.acquisitionDate || row.expectedClose || "2027-01-01";
  const sf = Number(row.sf) || 0;
  const roll = sampleRentRoll(row, closing);
  const leased = roll.filter((u) => u.tenant);
  const avg = leased.reduce((s, u) => s + u.sf * u.rentPSF, 0) / Math.max(1, leased.reduce((s, u) => s + u.sf, 0));
  const d = newDetail();
  return {
    ...d, sellerNoi: Number(row.noi) || null, quickNoiYear1: quick?.noiYear1 ?? null, quickNoiGrowthPct: quick?.noiGrowthPct ?? null,
    units: roll.map((u, i) => makeUnit({ ...u, id: `sample-du-${i + 1}`, bumpPct: 3, type: "nnn" })),
    leasing: { ...d.leasing, marketRentPSF: round(avg * 1.07, 0.25), marketGrowthPct: 3.5, generalVacancyPct: 5, renewalProbPct: 65, vacantLeaseUpMonth: 6 },
    expenses: [
      makeExpense({ id: "dx-tax", name: "Property taxes", kind: "tax", annual: Math.round(sf * 1.6), growthPct: 2 }),
      makeExpense({ id: "dx-ins", name: "Insurance", kind: "insurance", annual: Math.round(sf * 0.35), growthPct: 3 }),
      makeExpense({ id: "dx-cam", name: "CAM and repairs", annual: Math.round(sf * 1.1), growthPct: 3 }),
    ],
    tax: { reassess: true, ratePct: 1.1, startYear: 1, growthPct: 2 },
    ...samplePart2(row),
  };
}

// The sample deal's underwriting with its detailed build-up, only when it has none.
// remodel(deal, quick): the deal with these Underwriter inputs (the caller keeps the asset model in step).
export function withSampleDetail(deal, row, remodel) {
  if (!deal || !row || row.id !== SAMPLE_DETAIL_ROW || deal.pipelineId !== row.id || deal.quick?.detail) return deal;
  const quick = withDetail({ ...deal.quick, detail: sampleDetail(row, deal.quick) });
  return remodel(deal, quick);
}

// 1.2.4 (sample data version 23): the capital plan, loan terms and exit, added to the sample detailed underwriting
// that 1.2.3 loaded, only when it has none of the three. Its rent roll, leasing and expenses are left as they are.
export function withSamplePart2(deal, row, remodel) {
  const d = deal?.quick?.detail;
  if (!d || !row || row.id !== SAMPLE_DETAIL_ROW || deal.pipelineId !== row.id) return deal;
  if (d.capital !== undefined || d.debt !== undefined || d.exit !== undefined) return deal;
  if (!(d.units ?? []).some((u) => String(u.id).startsWith("sample-du-"))) return deal; // an underwriting the user built: not ours to change
  return remodel(deal, withDetail({ ...deal.quick, detail: { ...d, ...samplePart2(row) } }));
}
