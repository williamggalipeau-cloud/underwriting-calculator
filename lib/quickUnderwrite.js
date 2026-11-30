// ─── Quick underwrite: NOI-driven acquisition model ──────────────────────────
//
// A lightweight alternative to the rent-roll engine in calculations.js. Starts
// from a forward 12-month NOI and an annual growth rate rather than unit-level
// rents, and models a floating-rate bridge loan with rate caps, extensions,
// lender- or equity-funded capex, an asset-management fee and a sale.
//
// Conventions:
//   - Year 0 is closing; years 1..hold are annual periods.
//   - Exit value = final-year NOI / exit cap rate.
//   - Replacement caps are bought at the end of each cap term while the loan
//     is still outstanding (never in the exit year).
//   - Extension fees are charged in the last year of the term being extended.
//   - SOFR for year y comes from the Pensford forward curve when
//     sofrCurveSource is "pensford" (averaged over each year of the hold from
//     acquisitionDate), else sofrCurve[y-1] when set, else flat sofrPct.
//     Caps are held for every year of the hold, so the index is limited to
//     capStrikePct (0 = no cap limit). All-in rate = min(SOFR, strike) + spread.
//   - Amortizing loans re-amortize each year at that year's rate over the
//     remaining amortization term (standard floating-rate convention).

import { calcIRR } from "@/lib/calculations";
import { annualCurveForHold, DEFAULT_CURVE } from "@/lib/forwardCurve";
import { forwardAt, marketCapCost } from "@/lib/capPricer";

import { overrideLeasingCosts, overrideNoiGross } from "@/lib/noiOverride";
export const QUICK_DEFAULTS = {
  propertyType: "Light industrial",
  purchasePrice: 10_000_000,
  closingCosts: 400_000,
  noiYear1: 650_000,
  noiGrowthPct: 35,
  holdYears: 4,
  exitCapPct: 4.0,
  saleCostPct: 6,

  ltvPct: 65,
  capex: 800_000,
  capexLenderFunded: true,
  sofrPct: 3.91,
  acquisitionDate: "2026-02-13",
  sofrCurveSource: "pensford", // "pensford" | "manual" (sofrCurve, or flat sofrPct if empty)
  sofrIndex: "avgSofr30D", // Pensford series: "avgSofr30D" (30D Average SOFR) | "termSofr1M"
  sofrCurve: [], // per-year SOFR %, used when sofrCurveSource is "manual"
  capStrikePct: 3.91, // initial cap strike: at-the-money as of 11/20/2026; 0 = uncapped
  capRenewalStrike: "reset", // "reset": each replacement struck at the then-current forward SOFR | "same"
  spreadPct: 1.75,
  amortYears: 0, // 0 = interest-only
  initialTermYears: 3,
  extensionCount: 2,
  extensionTermYears: 1,
  extensionFee: 100_000,

  capPricing: "market", // "market": priced off the curve + vol (notional = loan) | "manual": costs below
  capVolShiftBp: 0, // parallel shift to the market vol, in bp (market pricing only)
  initialCapCost: 350_000, // manual pricing only
  capTermYears: 1,
  replacementCapCost: 250_000, // manual pricing only

  amFeePct: 0, // % of invested equity, per year, at the asset level (Model Fund I charges its fee at the fund level)
  pmFeePct: 5, // property management, % per year of pmFeeBasis; operating expense (NOI entered is before it)
  pmFeeBasis: "noi", // "noi": % of NOI | "value": % of asset value (purchase price)
  cmFeePct: 1.5, // construction management, % of cmFeeBasis, below NOI
  cmFeeBasis: "value", // "value": % of asset value (purchase price) per year | "spend": % of construction spending (capital budget and tenant improvements)
};

// Per-year SOFR curve the model uses for this deal.
export function resolvedSofrCurve(inp) {
  if (inp.sofrCurveSource === "pensford") {
    const curve = inp.forwardCurve ?? DEFAULT_CURVE;
    return annualCurveForHold(inp.acquisitionDate || curve.asOf, inp.holdYears, inp.sofrIndex ?? "avgSofr30D", curve);
  }
  return inp.sofrCurve ?? [];
}

export function sofrForYear(inp, year) {
  const c = resolvedSofrCurve(inp);
  return Array.isArray(c) && c[year - 1] != null && isFinite(c[year - 1]) ? c[year - 1] : inp.sofrPct;
}

// Years (from acquisition) in which a cap is bought: 0, then every cap term.
function capPurchaseYears(inp) {
  const hold = Math.max(1, Math.round(inp.holdYears));
  const capTerm = Math.max(1, Math.round(inp.capTermYears || 1));
  const ys = [0];
  for (let y = capTerm; y < hold; y += capTerm) ys.push(y);
  return ys;
}

// Strike (SOFR %) of the cap bought in purchase year y. The initial cap uses
// capStrikePct; with "reset" renewals each replacement is struck at-the-money,
// i.e. at the forward SOFR on its purchase date.
export function capStrikeForPurchase(inp, y) {
  if (!(inp.capStrikePct > 0)) return 0;
  if (y === 0 || inp.capRenewalStrike === "same") return inp.capStrikePct;
  const curve = inp.forwardCurve ?? DEFAULT_CURVE;
  const acq = inp.acquisitionDate || curve.asOf;
  return Math.round(forwardAt(curve, addYearsISO(acq, y), inp.sofrIndex ?? "avgSofr30D") * 100) / 100;
}

// Strike in force in each hold year (index = year − 1).
export function capStrikeByYear(inp) {
  const hold = Math.max(1, Math.round(inp.holdYears));
  const buys = capPurchaseYears(inp);
  return Array.from({ length: hold }, (_, i) => {
    const p = buys.filter((y) => y <= i).pop() ?? 0;
    return capStrikeForPurchase(inp, p);
  });
}

export function allInRateForYear(inp, year) {
  const sofr = sofrForYear(inp, year);
  const strike = capStrikeByYear(inp)[year - 1] ?? 0;
  const index = strike > 0 ? Math.min(sofr, strike) : sofr;
  return (index + inp.spreadPct) / 100;
}

// One year of debt service on a balance; returns { payment, endBalance }.
function debtYear(balance, rate, amortYears, yearsElapsed) {
  if (!amortYears) return { payment: balance * rate, endBalance: balance };
  const remainingMonths = Math.max(1, (amortYears - yearsElapsed) * 12);
  const r = rate / 12;
  const pmt =
    r === 0
      ? balance / remainingMonths
      : (balance * r * Math.pow(1 + r, remainingMonths)) / (Math.pow(1 + r, remainingMonths) - 1);
  let b = balance;
  for (let m = 0; m < 12 && b > 0; m++) b = b * (1 + r) - pmt;
  return { payment: pmt * 12, endBalance: Math.max(0, b) };
}

// Cap costs: the initial cap and each replacement. In market mode each cap
// is priced on the loan amount for capTermYears at the cap strike, off the
// deal's forward curve and the calibrated vol, on its purchase date.
// notional: the loan amount to price on (default: the quick model's loan).
export function capSchedule(inp, notional) {
  const capTerm = Math.max(1, Math.round(inp.capTermYears || 1));
  const loan = notional > 0 ? notional : inp.purchasePrice * (inp.ltvPct / 100); // 1.1.32: the full loan (lender-funded capex is inside it)
  const purchaseYears = capPurchaseYears(inp);
  if (inp.capPricing !== "market") {
    return {
      market: false,
      initial: inp.initialCapCost,
      replacements: purchaseYears.slice(1).map((y) => ({ year: y, cost: inp.replacementCapCost, strike: capStrikeForPurchase(inp, y) })),
    };
  }
  const curve = inp.forwardCurve ?? DEFAULT_CURVE;
  const acq = inp.acquisitionDate || curve.asOf;
  const cost = (y) =>
    Math.round(
      marketCapCost({
        notional: loan,
        strikePct: capStrikeForPurchase(inp, y),
        dateISO: addYearsISO(acq, y),
        months: capTerm * 12,
        curve,
        index: inp.sofrIndex ?? "avgSofr30D",
        valuationISO: curve.asOf,
        volShiftBp: inp.capVolShiftBp ?? 0,
      })
    );
  return {
    market: true,
    notional: loan,
    valuationDate: curve.asOf,
    initial: inp.capStrikePct > 0 ? cost(0) : 0,
    initialStrike: capStrikeForPurchase(inp, 0),
    replacements: purchaseYears.slice(1).map((y) => ({
      year: y,
      date: addYearsISO(acq, y),
      strike: capStrikeForPurchase(inp, y),
      cost: inp.capStrikePct > 0 ? cost(y) : 0,
    })),
  };
}

function addYearsISO(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const out = new Date(Date.UTC(y + n, m - 1, d));
  if (out.getUTCMonth() !== m - 1) out.setUTCDate(0);
  return out.toISOString().slice(0, 10);
}

export function quickUnderwrite(inp) {
  const hold = Math.max(1, Math.round(inp.holdYears));
  const g = inp.noiGrowthPct / 100;
  const caps = capSchedule(inp);

  // 1.1.32 (user, 11/28): the loan is made in the full amount. Lender-funded
  // capex is inside it, held back at closing and drawn as the work is done;
  // it is no longer added on top. Screening has no project schedule, so the
  // holdback is treated as drawn at closing (the full model times the draws
  // from the asset's capital project list). Either way equity pays the price,
  // costs and capex less the loan.
  const loan = inp.purchasePrice * (inp.ltvPct / 100);
  const capexHoldback = inp.capexLenderFunded ? Math.min(loan, inp.capex ?? 0) : 0;
  const equity = inp.purchasePrice - loan + inp.closingCosts + caps.initial + (inp.capex ?? 0);

  const amFee = equity * (inp.amFeePct / 100);

  // Extensions needed to reach the hold period.
  const extTerm = Math.max(1, inp.extensionTermYears);
  const extensionsNeeded = Math.min(
    Math.max(0, inp.extensionCount),
    Math.max(0, Math.ceil((hold - inp.initialTermYears) / extTerm))
  );
  const extensionYears = new Set();
  for (let k = 0; k < extensionsNeeded; k++) {
    extensionYears.add(inp.initialTermYears + k * extTerm);
  }

  const years = [];
  let balance = loan;
  for (let y = 1; y <= hold; y++) {
    const sofr = sofrForYear(inp, y);
    const rate = allInRateForYear(inp, y);
    const { payment: debtService, endBalance } = debtYear(balance, rate, inp.amortYears, y - 1);
    balance = endBalance;
    const noiGross = overrideNoiGross(inp, y); // 1.2.3: the detailed build-up's year when there is one (lib/noiOverride.js)
    const leasingCosts = overrideLeasingCosts(inp, y); // tenant improvements and commissions of the year (detailed mode)
    const pmFee = (inp.pmFeeBasis === "value" ? inp.purchasePrice : noiGross) * ((inp.pmFeePct ?? 0) / 100);
    const noi = noiGross - pmFee;
    // cmFeeBasis "spend" (1.1.26): on construction spending, which in this model is the capital budget, spent in year 1.
    const cmFee = (inp.cmFeeBasis === "spend" ? (y === 1 ? inp.capex ?? 0 : 0) : inp.purchasePrice) * ((inp.cmFeePct ?? 0) / 100);
    const capCost = caps.replacements.find((r) => r.year === y)?.cost ?? 0;
    const extFee = extensionYears.has(y) ?inp.extensionFee : 0;
    const operatingCF = noi - leasingCosts - debtService - amFee - cmFee - capCost - extFee;

    let salePrice = 0, saleCosts = 0, loanPayoff = 0;
    if (y === hold) {
      salePrice = noi / (inp.exitCapPct / 100);
      saleCosts = salePrice * (inp.saleCostPct / 100);
      loanPayoff = balance;
    }
    const netCF = operatingCF + salePrice - saleCosts - loanPayoff;

    years.push({
      year: y,
      sofr,
      rate,
      noiGross,
      pmFee,
      noi,
      leasingCosts,
      cmFee,
      debtService,
      amFee,
      capCost,
      extFee,
      salePrice,
      saleCosts,
      loanPayoff,
      netCF,
      dscr: debtService > 0 ? noi / debtService : Infinity,
      debtYield: loan > 0 ? (noi / loan) * 100 : Infinity,
    });
  }

  const flows = [-equity, ...years.map((r) => r.netCF)];
  const distributions = years.reduce((s, r) => s + r.netCF, 0);
  const irr = calcIRR(flows) * 100;
  const totalCapCost = caps.initial + years.reduce((s, r) => s + r.capCost, 0);

  const warnings = [];
  if (hold > inp.initialTermYears + inp.extensionCount * extTerm) {
    warnings.push(
      `Hold of ${hold} years exceeds the fully extended loan term (${inp.initialTermYears + inp.extensionCount * extTerm} years); a refinance would be needed.`
    );
  }
  const negYears = years.filter((r) => r.year < hold && r.netCF < 0).map((r) => r.year);
  if (negYears.length) {
    warnings.push(`Equity must fund shortfalls in year${negYears.length > 1 ? "s" : ""} ${negYears.join(", ")}.`);
  }
  const goingInCap = (inp.noiYear1 / inp.purchasePrice) * 100;
  if (inp.exitCapPct < goingInCap - 0.25) {
    warnings.push(
      `Exit cap (${inp.exitCapPct.toFixed(2)}%) is ${(goingInCap - inp.exitCapPct).toFixed(2)} pts below the going-in cap (${goingInCap.toFixed(2)}%); returns rely on cap-rate compression.`
    );
  }

  const rates = years.map((r) => r.rate);
  return {
    rate: rates[0],
    rateMin: Math.min(...rates),
    rateMax: Math.max(...rates),
    loan,
    capexHoldback,
    fundedAtClosing: loan - capexHoldback,
    equity,
    debtService: years[0].debtService,
    amFee,
    extensionsNeeded,
    totalCapCost,
    caps,
    years,
    flows,
    distributions,
    profit: distributions - equity,
    equityMultiple: distributions / equity,
    irr,
    goingInCap,
    yearOneCoC: (years[0].netCF / equity) * 100,
    warnings,
  };
}

export function quickSensitivity(inp, growthValues, exitCapValues) {
  return growthValues.map((g) =>
    exitCapValues.map((c) => {
      const r = quickUnderwrite({ ...inp, noiGrowthPct: g, exitCapPct: c });
      return { irr: r.irr, em: r.equityMultiple };
    })
  );
}

// Maps Quick Underwrite inputs onto the full underwriting engine's inputs
// (lib/calculations.js) in direct-NOI mode, so every other tab analyses the
// same deal. `base` supplies everything the quick model doesn't cover
// (rent-roll fields, covenants, waterfall); deal terms are overwritten.
// Rate cap fields for the full model (Debt tab, cash flows) from the cap
// settings (strike, term, renewal strike, pricing). The full model's strike
// is on the all-in rate; the cap settings' strike is on SOFR. notional: the
// loan to price the caps on (default: the quick model's loan).
export function capEngineFields(q, notional) {
  const sched = capSchedule(q, notional);
  const hold = Math.max(1, Math.round(q.holdYears));
  const replacementCosts = Array(hold).fill(0);
  for (const r of sched.replacements) if (r.year >= 1 && r.year <= hold) replacementCosts[r.year - 1] = r.cost;
  return {
    hedgingType: "cap",
    capStrikeRatePct: q.capStrikePct > 0 ? q.capStrikePct + q.spreadPct : 0,
    // All-in strike in force each year (index = year − 1), for reset renewals.
    capStrikeRatesByYear: capStrikeByYear(q).map((k) => (k > 0 ? k + q.spreadPct : 0)),
    capTermYears: q.capTermYears,
    capPremiumAmount: sched.initial,
    capPremiumPct: 0,
    // Per-year replacement cap costs (index = year − 1).
    capReplacementCosts: replacementCosts,
    capReplacementCost: q.replacementCapCost,
  };
}

// The cap settings for a deal on the full model: its quick cap settings with
// the full model's hold, acquisition date, spread and forward curve.
export function capSettingsFor(quick, inputs) {
  const q = quick ?? QUICK_DEFAULTS;
  return {
    ...q,
    holdYears: Math.max(1, Math.round(inputs.holdPeriodYears ?? q.holdYears)),
    acquisitionDate: inputs.acquisitionDate || q.acquisitionDate,
    spreadPct: inputs.spreadPct ?? q.spreadPct,
  };
}

export function toMainInputs(q, base) {
  const ioYears = q.amortYears ? 0 : Math.max(1, Math.round(q.holdYears));
  return {
    ...base,
    noiOverrideEnabled: true,
    noiYear1: q.noiYear1,
    noiGrowthPct: q.noiGrowthPct,
    // 1.2.3: the detailed build-up, when the deal has one (the asset model reads the same years).
    noiByYear: Array.isArray(q.noiByYear) && q.noiByYear.length ? [...q.noiByYear] : undefined,
    noiByYearGrowthPct: Array.isArray(q.noiByYear) && q.noiByYear.length ? q.noiByYearGrowthPct : undefined,
    leasingCostsByYear: Array.isArray(q.leasingCostsByYear) && q.leasingCostsByYear.length ? [...q.leasingCostsByYear] : undefined,

    purchasePrice: q.purchasePrice,
    closingCosts: {
      titleInsuranceOwner: 0,
      titleInsuranceLender: 0,
      transferTax: 0,
      loanOrigination: 0,
      acquisitionFee: 0,
      legalFees: 0,
      environmentalReport: 0,
      appraisal: 0,
      surveyAndPCA: 0,
      miscClosingCosts: q.closingCosts,
    },
    capexBudget: q.capex,
    capexLenderFunded: q.capexLenderFunded,

    ltvPct: q.ltvPct,
    loanSizingConstraints: {
      ...(base.loanSizingConstraints ?? {}),
      minDSCREnabled: false,
      maxLTCEnabled: false,
      minDebtYieldEnabled: false,
    },
    tiReserve: { ...(base.tiReserve ?? {}), enabled: false },
    amortizationYears: q.amortYears || 25,
    ioPeriodYears: ioYears,
    loanTermYears: q.initialTermYears,
    extensionCount: q.extensionCount,
    extensionTermYears: q.extensionTermYears,
    extensionFeeAmount: q.extensionFee,
    extensionFeePct: 0,

    floatingRate: true,
    indexRatePct: q.sofrPct,
    sofrForwardCurve: [...resolvedSofrCurve(q)],
    acquisitionDate: q.acquisitionDate ?? base.acquisitionDate,
    spreadPct: q.spreadPct,
    ...capEngineFields(q),

    holdPeriodYears: Math.max(1, Math.round(q.holdYears)),
    exitCapRatePct: q.exitCapPct,
    sellingCostsPct: q.saleCostPct,
    sellingCosts: {
      brokerCommissionPct: q.saleCostPct,
      transferTaxPct: 0,
      titleInsurancePct: 0,
      legalFees: 0,
      miscDispositionCosts: 0,
    },
    customDispositionItems: [],
    amFeeItems: [{ id: "quick-am-fee", label: "Asset mgmt fee", basis: "pctEquity", value: q.amFeePct }],
    pmFeePct: q.pmFeePct ?? 0,
    pmFeeBasis: q.pmFeeBasis ?? "noi",
    cmFeePct: q.cmFeePct ?? 0,
    cmFeeBasis: q.cmFeeBasis ?? "value",
  };
}
