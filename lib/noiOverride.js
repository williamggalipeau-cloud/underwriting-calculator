// 1.2.3: the NOI a deal is underwritten on when it is entered directly (the
// Underwriter), read by both models: lib/quickUnderwrite.js and
// lib/calculations.js. Before 1.2.3 it was one figure and a growth rate:
//   NOI(year) = noiYear1 × (1 + noiGrowthPct)^(year − 1).
// The detailed Underwriter (lib/underwriterDetail.js) builds a NOI for each
// year from the leases and expenses and stores it as `noiByYear`, with the
// growth it implies as `noiByYearGrowthPct`. noiYear1 and noiGrowthPct stay
// live so everything that moves them still works on a detailed deal:
//   - a change to noiYear1 scales every year (Return Stress Testing's vacancy shock);
//   - a change to noiGrowthPct tilts the years by the difference from the
//     implied growth (the sensitivity grids, Return Stress Testing's rent shock).
// With neither moved, each year is exactly the built-up figure.
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const hasNoiByYear = (inputs) => Array.isArray(inputs?.noiByYear) && inputs.noiByYear.length > 0;

// NOI before the property management fee, for a year from 1.
export function overrideNoiGross(inputs, year) {
  const g = num(inputs?.noiGrowthPct) / 100;
  if (!hasNoiByYear(inputs)) return num(inputs?.noiYear1) * Math.pow(1 + g, year - 1);
  const arr = inputs.noiByYear.map(num);
  const n = arr.length;
  const g0 = num(inputs.noiByYearGrowthPct) / 100;
  // A year past the schedule carries on from its last year at the implied growth.
  const built = year <= n ? arr[year - 1] : arr[n - 1] * Math.pow(1 + g0, year - n);
  const scale = arr[0] !== 0 && inputs.noiYear1 != null ? num(inputs.noiYear1) / arr[0] : 1;
  const tilt = 1 + g0 > 0 ? Math.pow((1 + g) / (1 + g0), year - 1) : 1;
  return built * scale * tilt;
}

// Tenant improvements and leasing commissions of the year, below NOI (0 without a schedule).
export function overrideLeasingCosts(inputs, year) {
  const arr = inputs?.leasingCostsByYear;
  return Array.isArray(arr) ? num(arr[year - 1]) : 0;
}

// The growth a schedule implies: the yearly rate that takes year 1 to the last year.
export function impliedGrowthPct(noiByYear) {
  const a = (noiByYear ?? []).map(num);
  if (a.length < 2 || !(a[0] > 0) || !(a.at(-1) > 0)) return 0;
  return (Math.pow(a.at(-1) / a[0], 1 / (a.length - 1)) - 1) * 100;
}
