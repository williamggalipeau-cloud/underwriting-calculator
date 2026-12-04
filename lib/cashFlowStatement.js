// The asset's cash flow statement, built from the underwriting result. Moved
// here unchanged in 1.2.11 (from components/CashFlowAnalysis.jsx) so the Cash
// Flow tab and the discounted cash flow value (lib/valuationMethods.js) read
// the same cash flows from one place.
import { calcIRR } from "@/lib/calculations";

// Asset Return's yearly row: everything between "Adj. NOI less debt service and extension fee" and the pre-tax cash
// flow, so the row adds up. Replacement caps, fees below NOI (asset and construction management), the capital reserve
// below NOI; less TI the lender's reserve paid and refinance proceeds.
export const belowNoiOther = (cf) =>
  (cf.capReplacement ?? 0) + (cf.belowLineAMFees ?? 0) + (cf.constructionMgmtFee ?? 0) + (cf.reserveBelowNOI ?? 0) - (cf.tiDrawApproved ?? 0) - (cf.refinanceProceeds ?? 0);

// Builds the deal's cash flow statement from the underwriting result.
export function buildCashFlowStatement(inputs, results) {
  const { annualCashFlows: cfs, debt, returns, closingCosts, irrFlows } = results;
  const hold = cfs.length;
  const capex = inputs.capexBudget ?? 0;
  const financingClosing = (closingCosts.loanOrigination ?? 0) + (closingCosts.titleInsuranceLender ?? 0);

  const uses = [
    { label: "Purchase price", value: inputs.purchasePrice },
    { label: "Closing costs", value: closingCosts.total },
    { label: "Rate cap premium", value: debt.capPremium ?? 0 },
    { label: "Capex budget", value: capex },
  ].filter((u) => u.value > 0);
  const sources = [
    { label: inputs.capexLenderFunded && capex > 0 ? "Loan (incl. capex)" : "Loan", value: debt.loanAmount },
    { label: "Equity", value: debt.equityRequired },
  ];

  const finalBalance = cfs[hold - 1].loanBalance;
  const rows = cfs.map((cf, i) => {
    const last = i === hold - 1;
    const tiNet = (cf.tiAndLeasing ?? 0) - (cf.tiDrawApproved ?? 0);
    const sale = last ? returns.exitValue : 0;
    const saleCosts = last ? returns.sellingCosts : 0;
    const payoff = last ? finalBalance : 0;
    return {
      year: cf.year,
      noi: cf.noi,
      tiLC: cf.tiAndLeasing ?? 0,
      tiNet,
      reserve: cf.reserveBelowNOI ?? 0, // 1.2.4: the Detailed Underwriter's capital reserve
      unleveredOp: cf.noi - (cf.tiAndLeasing ?? 0) - (cf.reserveBelowNOI ?? 0) - (cf.constructionMgmtFee ?? 0),
      debtService: cf.debtService,
      extensionFee: cf.extensionFee ?? 0,
      capReplacement: cf.capReplacement ?? 0,
      amFees: cf.belowLineAMFees ?? 0,
      cmFee: cf.constructionMgmtFee ?? 0,
      pmFee: cf.managementFee ?? 0,
      operatingCF: cf.pretaxCashFlow,
      sale,
      saleCosts,
      payoff,
      netCF: cf.pretaxCashFlow + (last ? returns.equityReversion : 0),
      dscr: cf.debtService > 0 ? cf.noi / cf.debtService : Infinity,
      debtYield: cf.loanBalance > 0 ? (cf.noi / cf.loanBalance) * 100 : Infinity,
      rate: cf.interestRate,
      coc: (cf.pretaxCashFlow / debt.equityRequired) * 100,
    };
  });

  // Unlevered: all-cash purchase, excluding loan-only costs (cap, origination, lender title).
  const unleveredInvest = inputs.purchasePrice + closingCosts.total - financingClosing + capex;
  const unleveredFlows = [
    -unleveredInvest,
    ...rows.map((r, i) => r.unleveredOp + (i === hold - 1 ? returns.exitValue - returns.sellingCosts : 0)),
  ];
  const leveredFlows = irrFlows;

  let cum = 0;
  const cumulative = leveredFlows.map((f) => (cum += f));
  const peakEquity = -Math.min(...cumulative);
  const paybackIdx = cumulative.findIndex((c, i) => i > 0 && c >= 0);

  const sum = (a) => a.reduce((s, v) => s + v, 0);
  return {
    hold,
    sources,
    uses,
    rows,
    leveredFlows,
    unleveredFlows,
    cumulative,
    unlevered: {
      invested: unleveredInvest,
      loanCostsLeftOut: financingClosing, // origination and the lender's title policy: an all-cash buyer pays neither
      profit: sum(unleveredFlows),
      irr: calcIRR(unleveredFlows) * 100,
      multiple: sum(unleveredFlows.slice(1)) / unleveredInvest,
    },
    levered: {
      invested: debt.equityRequired,
      profit: sum(leveredFlows),
      irr: returns.irr,
      multiple: returns.equityMultiple,
    },
    peakEquity,
    paybackYear: paybackIdx > 0 ? paybackIdx : null,
    avgCoC: (sum(rows.map((r) => r.operatingCF)) / hold / debt.equityRequired) * 100,
  };
}
