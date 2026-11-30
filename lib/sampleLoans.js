// 1.2.5: sample recourse and guarantee terms for Model Fund I's loans, so the
// Debt tab's Recourse and guarantees, Portfolio Debt's columns, the Crossed
// flag on a sale and the risk report's lines can be tested without typing.
//   - Airport Flex Park and Route 9 Small Bay have a loan agreement: their
//     terms are read from it (lib/sampleDocTerms.json) and show "From the
//     loan agreement".
//   - The other seven have no loan agreement in the sample set, so theirs are
//     the kind a person types ("Entered by hand"). Nothing here is a figure
//     of its own: the guarantors and their covenants are the ones the sample
//     loan agreements state, the GP entity is the fund's, and a completion
//     guarantee is given where the asset has a capital budget.
//   - Lakeshore Service Center is partial recourse (25% of the loan);
//     Ridgeway Trade Center and Canal Street Workshops (both Gulf Coast
//     Capital loans) are crossed.
import TERMS from "@/lib/sampleDocTerms.json";
import { RECOURSE_FIELDS, setByHand } from "@/lib/loanRecourse";

const fromDocs = Object.fromEntries((TERMS.deals["sample-deal-1"] ?? []).filter(([p]) => /^loanTerms\.[A-Za-z]+$/.test(p)).map(([p, v]) => [p.slice(10), v]));
export const SAMPLE_GUARANTOR_ENTITY = fromDocs.guarantorEntity;
export const SAMPLE_GP_PRINCIPAL = fromDocs.guarantorPrincipal;
export const SAMPLE_PARTIAL_RECOURSE = { name: "Lakeshore Service Center", pct: 25 };
export const SAMPLE_CROSSED = ["Ridgeway Trade Center", "Canal Street Workshops"];

// The terms typed by hand for a sample asset with no loan agreement.
export function sampleRecourseTerms(inputs) {
  const name = inputs?.propertyName ?? "";
  const partial = name === SAMPLE_PARTIAL_RECOURSE.name;
  const both = `${SAMPLE_GUARANTOR_ENTITY} and ${SAMPLE_GP_PRINCIPAL}`;
  return {
    recourse: partial ? "partial" : "non", ...(partial ? { recoursePct: SAMPLE_PARTIAL_RECOURSE.pct } : {}),
    badBoyBy: "both", guarantorEntity: SAMPLE_GUARANTOR_ENTITY, guarantorPrincipal: SAMPLE_GP_PRINCIPAL,
    completionGuarantee: Number(inputs?.capexBudget) > 0, ...(Number(inputs?.capexBudget) > 0 ? { completionBy: SAMPLE_GUARANTOR_ENTITY } : {}),
    paymentGuarantee: partial, ...(partial ? { paymentBy: both } : {}),
    environmentalIndemnity: true, environmentalBy: both,
    guarantorMinNetWorth: fromDocs.guarantorMinNetWorth, guarantorMinLiquidity: fromDocs.guarantorMinLiquidity,
    ...(name === SAMPLE_CROSSED[0] ? { crossedWithNames: SAMPLE_CROSSED[1], crossType: "both" } : {}),
  };
}

// A sample asset of Model Fund I with its recourse terms, only when it has none (from a document or typed).
export function withSampleRecourse(inputs, dealId) {
  if (!String(dealId ?? "").startsWith("sample-deal-") || !inputs) return inputs;
  const lt = inputs.loanTerms ?? {};
  if (RECOURSE_FIELDS.some((f) => lt[f] !== null && lt[f] !== undefined && lt[f] !== "")) return inputs;
  return { ...inputs, loanTerms: setByHand(lt, sampleRecourseTerms(inputs)) };
}
