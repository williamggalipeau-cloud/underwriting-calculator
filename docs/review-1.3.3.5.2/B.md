# Agent B (sales) report, summary for integration

REQUIRED PATCH (not applied): from s2, `patch -p0 lib/fundTimeline.js < /tmp/claude-0/s/142787904413/scratchpad/x/agentB/fundTimeline-E55.patch`
(adds exported realizedExit(deal, fund); a sold asset's flows end on its closing date). Fixes review1131,
screenTieOut1133, figures13352/E55b.

FIXED with proofs figures13352/{E55,E55b,E55c,E60,D26b,A10,S8}.cjs:
- E55: one calculation for a closed sale (lib/calculations.js underwrite: last year pro rata to sale date, statement
  payoff, dated IRR; lib/dispositions.js realizedReturns calls it). Sold sample asset 21.76% / 2.2227x on model and
  Track Record. Judgment: hold of a sold asset = the year the sale fell in (to confirm).
- E61: IRR under a year reads n/m (rows carry underOneYear); SellHold "sh-net-above-gross" line.
- E60: breakEvenToday() in lib/dispositionCandidates.js (rent roll occupancy).
- D26b / E62 part: lib/dispositionApply.js buyerTypeOf(); make_terms.cjs reason "opportunistic"; sampleDocTerms.json regenerated.
- A10: sale starts the day of its first document.
- S8: lib/sampleSales.js withSampleWithdrawnSale (Airport Flex Park), wired in lib/sampleFund.js.

NOT FIXED: D1 + E62 price (owner decision: sample sale priced on valuation $13.28M vs Sell/Hold value $16.55M, below
basis $14.00M; options a/b/c). Part-sale rule (7 open questions: loan, basis, units, budget, valuations, frozen share,
cash). A10 leftover: offers 4-16 days after a broker opinion saying 8-10 weeks (docs).

LEAD: (1) remove two "Include closed and withdrawn" entries from KNOWN in tests/e2e/controls1335.e2e.cjs (26-28);
(2) load steps at version 35: withSampleWithdrawnSale(inputs, dealId, { valuations }) last;
withSampleSoldAsClosed(inputs, dealId) after refreshSampleClosedSale; lib/sampleTermChanges.json key "35" (11 rows);
(3) check in tests/e2e/sampleSync*. H2 proof (figures13351) fails in s2: capital (A).

Tests updated: phaseP, calendar122, release129, ventures1126, sampleTieOut.
New findings: lib/cashFlowStatement.js unlevered IRR annual for a sold part year; Cash Flow / Asset Return,
icMemoSale, dispositionsPdf, chatTools, reportParts show dash or annualised IRR under a year (use underOneYear);
components/FundDebt.jsx cushion on model occupancy; no valuation on Airport -> no withdrawn sale (needs S1 marks).
