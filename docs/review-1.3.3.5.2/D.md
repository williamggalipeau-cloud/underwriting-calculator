# Agent D (plans, leases, documents) report, summary for integration

FIXED with proofs in tests/node/figures13352: E45 (lib/sampleDocs.js sampleLeaseLinks; lib/leaseApply.js unitForLease;
components/Leases.jsx), E43 (lib/samplePlans.js sampleMilestones; lib/sampleLeasing.js withSampleVacantSince), E40
(lib/businessPlan.js four new below-NOI lines, budgetLines, shownLines; owner to confirm line labels), E41
(lib/marketCheck.js planLeaseUpRent), A15/A16 (lib/docLibrary.js docDisplayName), E49 (lib/holdYears.js; fund NOI 2026
$2.613M was $5.443M; 2030 $5.979M was 0), E53 Portfolio impact parts (lib/stressPortfolio.js baseDeals, changeTone,
signedChange; per-asset table coloured by direction, tiles still by fixed level), E38 (lib/businessPlan.js
waltExpected, waltVsPlan; Airport 1.62 at closing, 0.80 expected, 0.84 actual).
E44 labelled on screen only (components/UnitRoll.jsx); OWNER DECISION: does a lease past its end with none after
still count as occupied?
NOT A FAULT on the real sample (came from the cut-down fixture): C2, C15 (figures in report match manual 739-742).

E38 readers in other files still to do: lib/home.js ~486 under("walt", …) -> waltVsPlan(inp, todayISO).expected;
lib/assetReport.js ~84 waltTarget -> waltVsPlan(inp, quarterEnd).expected (shown in lib/assetReportPdf.js ~36 and
components/AssetReportPanel.jsx ~104).

Load steps: (1) sample plan refresh at the new version: refreshSamplePlan(inp, samplePlanFor(inp, …)) for Model Fund
I, refreshSamplePlan(v, sampleVenturePlan(v, d.id, { todayISO })) for ventures; (2) withSampleVacantSince(inp) on
sample assets (would also move a date a person typed on a sample asset); (3) E45: version raise only (linking runs in
addSampleDocuments); (4) E49 none. sampleSync e2e needs checks for these.

Tests updated: phaseI, marketCheck, ventures1128. Failing not from D: review1131, screenTieOut1133.
New: in the proof firm the stored plan budget is built before document terms are applied (debt service 276,588 in
budget vs 261,739 in model). Manual needs E38, E40, E44, E49, E53 wording.
