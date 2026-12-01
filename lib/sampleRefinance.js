// 1.2.21: sample data for the Loan setup's refinance (Debt tab). One sample
// asset carries a PLANNED refinance at its first loan's initial maturity, so
// the loan history, the payoff and the net proceeds can be seen without
// typing anything in. Every figure is worked out from the asset as it is: the
// date from its acquisition date and loan term, the amount from the balance
// the model shows at that date, the rate from the model's rate that year, the
// costs from the amount. The payoff and net proceeds are the model's own.
import { underwrite } from "@/lib/calculations";
import { addYears } from "@/lib/fundTimeline";

export const SAMPLE_REFI_DEAL = "sample-deal-9";
export const SAMPLE_REFI_LENDER = "Sample Life Insurance Co.";
const round = (v, to) => Math.round(v / to) * to;

// The sample refinance for an asset's inputs, or null when it cannot be worked out (no loan, no date, sold first).
export function sampleRefinance(inputs) {
  const term = Math.round(Number(inputs?.loanTermYears) || 0);
  if (!inputs?.acquisitionDate || !(term >= 1) || !(term < (Number(inputs.holdPeriodYears) || 0))) return null;
  let r;
  try { r = underwrite({ ...inputs, refinance: null }); } catch { return null; }
  const at = r.annualCashFlows[term - 1];
  if (!at || !(at.loanBalance > 0)) return null;
  const loanAmount = round(at.loanBalance * 1.05, 10_000);
  return {
    status: "planned", date: addYears(inputs.acquisitionDate, term), year: term, lender: SAMPLE_REFI_LENDER, loanAmount,
    floatingRate: false, interestRatePct: Math.floor(at.interestRate * 4) / 4, spreadPct: 0, termYears: 5, ioYears: 1, amortizationYears: 30,
    prepayCost: 0, closingCosts: round(loanAmount * 0.01, 1_000), docId: null, note: "Sample: a fixed-rate loan at the first loan's initial maturity, in place of the extensions.",
  };
}
// Only on the one sample asset, and only where it has no refinance (a load step changes only its own field).
export function withSampleRefinance(deal) {
  if (deal?.id !== SAMPLE_REFI_DEAL || deal.inputs?.refinance) return deal;
  const refinance = sampleRefinance(deal.inputs);
  return refinance ? { ...deal, inputs: { ...deal.inputs, refinance } } : deal;
}
