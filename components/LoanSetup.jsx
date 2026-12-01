"use client";
// 1.2.20 (user, 12/1: "we need to add a link or something to make it easy for
// the user to know how to setup the loan"): a card at the top of the Debt tab
// that says where a loan is set up and takes the person there. The loan terms
// are typed in the asset's inputs (Financing), or read from a loan term sheet
// or loan agreement uploaded on Documents. A fuller Loan setup, with a
// refinance as a new loan, is planned as its own release.
import { money } from "@/lib/format";

export default function LoanSetup({ inputs, debt, onEnterTerms = null, onOpenDocuments = null, canEdit = false }) {
  const loan = Number(debt?.loanAmount) || 0;
  const rate = inputs?.rateType === "floating" ? "floating rate" : "fixed rate";
  return (
    <section className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4" data-testid="loan-setup">
      <h3 className="text-sm font-semibold text-gray-900">Loan setup</h3>
      <p className="mt-0.5 text-xs text-gray-600" data-testid="loan-setup-now">{loan > 0 ? `This asset's loan: ${money(loan)}, ${rate}, ${inputs?.loanTermYears ?? "—"}-year term. Everything below on this tab is worked out from it.` : "This asset has no loan yet. Everything below on this tab is worked out from the loan you set up."}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-xs font-semibold text-gray-900">1. Enter the terms</p>
          <p className="mt-0.5 text-xs text-gray-600">Loan to value, rate, term, interest-only period, extensions, the sizing tests and a rate cap, in the asset&apos;s inputs under Financing.</p>
          <button type="button" disabled={!canEdit || !onEnterTerms} onClick={onEnterTerms} className="mt-2 h-10 rounded-lg border border-blue-600 bg-blue-600 px-3 text-xs font-medium text-white disabled:opacity-50" data-testid="loan-setup-enter">Enter the loan terms</button>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="text-xs font-semibold text-gray-900">2. Or read them from the loan document</p>
          <p className="mt-0.5 text-xs text-gray-600">Upload the loan term sheet or the loan agreement on Documents, review what was read, and apply the terms you want. They then replace the typed ones for this asset.</p>
          <button type="button" disabled={!onOpenDocuments} onClick={onOpenDocuments} className="mt-2 h-10 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 disabled:opacity-50" data-testid="loan-setup-upload">Upload a term sheet or loan agreement</button>
        </div>
      </div>
      <p className="mt-2 text-xs text-gray-500" data-testid="loan-setup-note">For a deal you are still pricing, the proposed loan is on the Underwriter. An asset holds one loan: a refinance recorded as a new loan is planned as its own release.</p>
    </section>
  );
}
