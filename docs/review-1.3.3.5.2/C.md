# Agent C (Underwriter, lists, calendar, debt) report, summary for integration

FIXED with proofs in tests/node/figures13352 (helper _c.cjs): E56, E57, E60 (Underwriter part), E63, E36, E46, E48,
E58/A12 (labels need `rows` prop), E39/D6 and E59/A11 in lib only (lib/portfolioAssets.js: portfolioAssets, assetsIn,
assetCountText, impactCandidates, reportQuarters). E59.cjs has 4 assertions failing until app/page.jsx is wired.

NOT FIXED: E42 (needs owner decision + lib/calculations + sample data; minimum wording fix in
components/Valuations.jsx: "price + capex budget" -> "price plus the capital budget drawn by the quarter end on the
plan's schedule"). A14 (lib/navHome.js groupByAsset: `const pipelineDeal = !a.dealId && a.kind === "acquisition";
const portfolio = !a.dealId && !pipelineDeal;`, key `d:${name}`, carry pipelineDeal; components/Home.jsx ~198 prints
" (pipeline deal)").

app/page.jsx wiring needed:
1. import { portfolioAssets, assetCountText } from "@/lib/portfolioAssets";
2. firmFundDeals = useMemo(() => portfolioAssets(deals, savedDeals, resolveFund), [deals, savedDeals, resolveFund]);
   (liveFundDeals = its entries with `live` if still needed)
3. <FundImpact … portfolioDeals={firmFundDeals} rows={pipeline?.deals ?? []} />
4. <ScreenerFundImpact … portfolioDeals={firmFundDeals} />
5. <Pipeline … portfolioDeals={firmFundDeals} />
6. <MarketData … deals={fundDeals} />
7. AssetPicker label (~line 3041): assetCountText(fundDeals, { scope, underwritings: viewDeals.filter((d) => !d.inputs.fundName?.trim()).length })
Consequence: Model Fund I NAV on the full test firm becomes $36,111,603 everywhere (was $35,979,370; $36,098,503
after opening Eastside). Pinned tests will move.

Files touched beyond the list: components/DealInputs.jsx (Debt "Type the terms" block), LoanAgreement.jsx, Reports.jsx,
UnderwriterDetail.jsx, ScreenerFundImpact.jsx, IcMemoPage.jsx, FundImpact.jsx, new lib/portfolioAssets.js.

Two node tests failing NOT from C: tests/node/review1131.test.cjs ("the sold asset is not in the valuation total"),
tests/node/screenTieOut1133.test.cjs (3 Sample Industrial Venture I debt/LTV/GAV assertions): from other agents' files.

New findings: sample loan/cap documents have status "abstracted" while terms are applied with no docId (Debt says
"not applied yet"); monthsHeld("2026-01-30","2026-09-30") = 7.98 floored to 7 (Airport month-8 draw not in 9/30 cost);
stale wording "inputs on the left"; Pipeline report prints "psa" and ISO dates; Debt sub-tab has no project list.
Nothing seen in a browser.
