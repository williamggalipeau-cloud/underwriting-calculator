// 1.1.33 (user's decision, 11/28): ONE place the loan's covenants come from.
// The loan document's covenants first (applied from the loan agreement or
// term sheet: inputs.loanCovenants.dscr / debtYieldPct / ltvPct); where the
// document states none for a test, the test switched on in the Debt tab
// (dscrEnabled + dscrMin, and so on). Never the loan-sizing limits: those
// size the loan at closing and are not what the lender tests afterwards.
//
// Used by Portfolio Debt and the covenant compliance certificate
// (lib/fundDebt loanTests), the risk report, the Loan Agreement view
// (lib/dealDocApply covenantTests) and the Debt tab's compliance table.
const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);

// { minDscr, minDebtYieldPct, maxLtvPct, minOccupancyPct, source: { dscr, debtYield, ltv, occupancy } }
// Each test is null when the loan has none; source says where it came from.
export function covenantsOf(inputs) {
  const cv = inputs?.loanCovenants ?? {};
  const pick = (doc, on, tab) => (num(doc) != null ? [num(doc), "loan document"] : on && num(tab) != null ? [num(tab), "Debt tab"] : [null, null]);
  const [minDscr, sDscr] = pick(cv.dscr, cv.dscrEnabled, cv.dscrMin);
  const [minDebtYieldPct, sDy] = pick(cv.debtYieldPct, cv.debtYieldEnabled, cv.debtYieldMin);
  const [maxLtvPct, sLtv] = pick(cv.ltvPct, cv.ltvEnabled, cv.ltvMax);
  const [minOccupancyPct, sOcc] = pick(null, cv.occupancyEnabled, cv.occupancyMin);
  return { minDscr, minDebtYieldPct, maxLtvPct, minOccupancyPct, source: { dscr: sDscr, debtYield: sDy, ltv: sLtv, occupancy: sOcc } };
}

// The DSCR level the risk report watches: the covenant, or 1.25x where the
// loan has no DSCR covenant (a watch level, not a covenant).
export const WATCH_DSCR = 1.25;
export const dscrTestOf = (inputs) => covenantsOf(inputs).minDscr ?? WATCH_DSCR;
