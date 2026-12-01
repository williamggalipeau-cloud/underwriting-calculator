I audited all 45 tabs plus Home against the template. Only **Treasury fits fully**. Almost every other page departs on card heading size, and about half open without key figures or mix setup controls into what you read. Nothing was modified.

File references are relative to `/home/user/underwriting-calculator/components/` unless they start `app/`, which means `/home/user/underwriting-calculator/app/page.jsx`.

**Codes:** T = NO_TITLE · P = NO_PURPOSE_LINE · A = ACTIONS_NOT_TOP · S = NO_SUMMARY_FIRST · F = FINE_PRINT_NOT_LAST · H = HEADING_SIZES_MIXED · M = SETUP_MIXED_WITH_READING · O = OTHER

| Tab id | Label | Component | Departures (evidence) |
|---|---|---|---|
| home | Home | Home.jsx | P: purpose line just says "Executive Dashboard" (Home.jsx:140) · H: card headings are text-sm (Home.jsx:158) |
| pipeline | Pipeline | Pipeline.jsx | H: card headings are text-sm (Pipeline.jsx:60) · O: the blue "Add deal" comes after Upload and Template, not first (Pipeline.jsx:140) |
| quick | Underwriter | QuickUnderwrite.jsx + ScreenerFundImpact, UnderwritingBar, LoanSetup, UnderwriterMarket | T: "Underwriter" is text-base and sits below six other cards (QuickUnderwrite.jsx:319; app/page.jsx:2832–2894) · A: buttons spread across the row card and the convert bar (app/page.jsx:2838–2858) · S: first key figures only at QuickUnderwrite.jsx:461 · M: loan setup and market inputs sit between results (app/page.jsx:2865, 2880) · H: text-sm (QuickUnderwrite.jsx:67) against text-base (QuickUnderwrite.jsx:319) |
| impact | Portfolio Impact | FundImpact.jsx | S: opens on the Candidates picker (FundImpact.jsx:79) · M: scenario inputs among results (FundImpact.jsx:154–157) · A: Break-even, Sensitivity and Add to fund buttons sit in each row (FundImpact.jsx:145–150) · H: h3 text-sm, h4 unsized (FundImpact.jsx:80, 110) · O: no blue main action; Fund and Compare dropdowns sit in the action row |
| research | Comps | Research.jsx, SalesComps.jsx | S: opens on the data service's comps table (Research.jsx:192) · A: Upload and Add sit inside Sales Comps, lower down · O: a second 22px page title, "Sales Comps" (SalesComps.jsx:272) · H: text-base bold (Research.jsx:113) against text-sm (SalesComps.jsx:101) |
| acqmemos | IC Memos | IcMemosTab.jsx | H: the IC memos card heading is text-sm (MemoFiles.jsx:11). Otherwise close to fitting |
| acqdocs | Acquisition Documents | AcquisitionDocs.jsx | H: IC memos card is text-sm (MemoFiles.jsx:11) · O: an IC memos card is added below the table (app/page.jsx:3351) |
| calendar | Closing Calendar | ClosingCalendar.jsx | F: explanatory paragraph sits between the actions and the inner tabs (ClosingCalendar.jsx:85) |
| assets | Asset Summary | AssetSummary.jsx | O: amber warning boxes come before the headline figures (AssetSummary.jsx:480, 488) · H: text-base bold (AssetSummary.jsx:180) against h4 text-xs (AssetSummary.jsx:235) · A: documents upload panel at the very bottom (app/page.jsx:3287) |
| plan | Asset Business Plan | BusinessPlan.jsx | O: inner tabs and the Market check card come before the title (app/page.jsx:3258–3261) · P: the line under the title is revision details, not a purpose (BusinessPlan.jsx:156) · M: plan is edited in place (BusinessPlan.jsx:105) · H: text-sm (BusinessPlan.jsx:28) |
| units | Rent Roll | UnitRoll.jsx | T: title is text-base (UnitRoll.jsx:441) · P: line under the title is a unit count (UnitRoll.jsx:442) · S: opens on the unit table (UnitRoll.jsx:549) · H: text-xs card headings (UnitRoll.jsx:190) · O: a delinquency card is added below from app/page.jsx:2812 |
| leases | Leases | Leases.jsx | S: no figures · M: the Add-lease form sits above the list (Leases.jsx:835) · H: text-sm and grey text-xs (Leases.jsx:836, 874) · A: documents upload panel below (app/page.jsx:3287) |
| credit | Tenant Credit | TenantCreditTab.jsx | S: opens on the table; counts appear only on the filter buttons (TenantCreditTab.jsx:70–75) · O: no actions and no Export |
| leasing | Active Leasing | Leasing.jsx | S: opens on the Vacant Units table (Leasing.jsx:120) · A: Add prospect and Add renewal sit in a card header (Leasing.jsx:136–137) · F: notes in mid-page (Leasing.jsx:195) · M: filter inputs inside Rent Comps (Leasing.jsx:226–230) · H: text-sm (Leasing.jsx:132) · O: no blue main action |
| valuations | Valuation | Valuations.jsx | S: no key figures · F: blue note above the asset table (Valuations.jsx:396) · M: quarterly mark inputs inside table rows (Valuations.jsx:470) · H: h4 text-xs and h3 text-sm (Valuations.jsx:354, 497) against text-base (ValueByMethod.jsx:201) · A: documents upload panel below (app/page.jsx:3287) |
| debt | Debt | DebtSizing.jsx + LoanSetup, LoanAgreement, LoanRecourse | O: live-rates bar sits above the title (app/page.jsx:2712) · T and P: "Debt" is a grey text-sm h2 under the asset name (DebtSizing.jsx:302) · M and S: the Loan setup form comes before DSCR and LTV (DebtSizing.jsx:308–311) · H: text-sm grey (DebtSizing.jsx:141) · A: loan-agreement and recourse sections with their own actions come after the detail (app/page.jsx:2940–2953) |
| cashflow | Cash Flow | CashFlowAnalysis.jsx | T: title is text-base (CashFlowAnalysis.jsx:158) · H: a text-xs line used as a card title (CashFlowAnalysis.jsx:185) and h3 text-sm (CashFlowAnalysis.jsx:209) · O: no actions or Export |
| returns | Asset Return | ReturnsAnalysis.jsx | T and P: text-base title "Returns Analysis" with no line under it (ReturnsAnalysis.jsx:143) · O: that title doesn't match the tab name · H: text-sm grey (ReturnsAnalysis.jsx:54, 202) |
| sensitivity | Return Sensitivity | SensitivityTables.jsx | T and P: text-base "Sensitivity" (SensitivityTables.jsx:107) · S and M: opens on the row and column dropdowns (SensitivityTables.jsx:127) · O: title doesn't match the tab name |
| delinquency | Rent Delinquency | RentDelinquency.jsx | P: line under the title is an "as of" date (RentDelinquency.jsx:115) · S: the roll-up table comes before the figure tiles (RentDelinquency.jsx:133 vs 150) · A: the uploads card is at the bottom (RentDelinquency.jsx:238) |
| taxes | Property Taxes | PropertyMgmt.jsx | P: only the property manager's name (PropertyMgmt.jsx:85) · A: Add and upload buttons in each section (PropertyMgmt.jsx:117–118) · M: tax-year input in the action row, and rows edited in place (PropertyMgmt.jsx:87) · H: text-sm (PropertyMgmt.jsx:116) |
| insurance | Insurance | PropertyMgmt.jsx | Same as taxes, plus H: text-base bold (PropertyMgmt.jsx:111) beside text-sm · F: a note in the tenant-insurance part, mid-page (PropertyMgmt.jsx:190) |
| condition | Property Condition | PropertyMgmt.jsx, TiSpend.jsx | Same as taxes, plus M: the construction / TI card comes before the sections (PropertyMgmt.jsx:109) |
| contracts | Service Contracts | PropertyMgmt.jsx | P, A, M, H as taxes |
| fundsummary | Portfolio Summary | FundSummary.jsx | P: h2 only (FundSummary.jsx:97) · S: opens on the Key dates box (FundSummary.jsx:106) · M: Launch date can be edited inside it (FundSummary.jsx:108) · H: text-sm (FundSummary.jsx:27) · A: governing-documents upload at the bottom (app/page.jsx:3287) |
| fund | Portfolio Return | FundAnalysis.jsx, FundNav.jsx | O: inner tabs come before any title (app/page.jsx:3097) · T: title is text-base and only appears after other cards; the NAV view has no title (FundAnalysis.jsx:1175) · H: text-sm bold and text-xs (FundNav.jsx:55, 81) |
| funddebt | Portfolio Debt | FundDebt.jsx | M: Refinance planner inputs sit right under the summary (FundDebt.jsx:66–69) · H: text-sm (FundDebt.jsx:22) · A: debt-documents upload panel below (app/page.jsx:3287) |
| distributions | Distribution Analysis | DistributionAnalysis.jsx | S: opens on the asset table (DistributionAnalysis.jsx:177) · H: text-sm (DistributionAnalysis.jsx:219) · O: the upload button is light blue, not the main blue (DistributionAnalysis.jsx:166) |
| stress | Stress Testing | StressTest.jsx | T: title is text-base (StressTest.jsx:287) · S: opens on Replay a real year (StressTest.jsx:309) · F: a How-this-works paragraph at the top (StressTest.jsx:314) · M: replay controls come before results (StressTest.jsx:316–318) · H: text-sm grey (StressTest.jsx:311) |
| benchmark | Benchmarking | Benchmarking.jsx | F: licence and sources notes sit above the content (Benchmarking.jsx:140, 142) · H: text-sm (Benchmarking.jsx:146) |
| dispcand | Disposition Candidates | DispositionCandidates.jsx | S: table first (DispositionCandidates.jsx:28) |
| sellhold | Sell/Hold Analysis | SellHold.jsx | M: decision-date input in the action row (SellHold.jsx:134), and cap-rate / refinance inputs among results (SellHold.jsx:357–362) · H: h4 unsized (SellHold.jsx:276) |
| forsale | Assets for Sale | Dispositions.jsx | S and M: the start-a-sale form comes before the listings, with no figures (Dispositions.jsx:447) · O: no blue main action, only Export (Dispositions.jsx:443) |
| offers | Offers | Dispositions.jsx | S: no Offers / Best net figures (Dispositions.jsx:378) · M: offer rows are editable inputs (Dispositions.jsx:386) · F: a working-out note inside each sale card (Dispositions.jsx:426) · O: no Export, which the template shows |
| trackrecord | Track Record | Dispositions.jsx | S: table first, totals after (Dispositions.jsx:337, 350) |
| dispmemos | IC Memos | IcMemosTab.jsx | H: as acqmemos (MemoFiles.jsx:11) |
| dispdocs | Disposition Documents | Dispositions.jsx | O: filters only, no upload action at the top (Dispositions.jsx:311) · H: IC memos card added below (app/page.jsx:3351) |
| dispcalendar | Closing Calendar | ClosingCalendar.jsx | F: as calendar (ClosingCalendar.jsx:85) |
| gpecon | GP Economics | GpEconomics.jsx | F: grey note sits above the figures (GpEconomics.jsx:104) · H: text-sm bold (GpEconomics.jsx:107) |
| gppartners | GP Partners | GpPartners.jsx | A: Add-partner input and button sit in a card header (GpPartners.jsx:141–142) · H: text-sm bold (GpPartners.jsx:138) |
| sponsorecon | Operator Economics | GpEconomics.jsx | S: summary cards are pushed after the fee table (GpEconomics.jsx:106, 120) · F: as gpecon (GpEconomics.jsx:104) · H: as gpecon (GpEconomics.jsx:107) |
| firmecon | Total Economics | FirmEconomics.jsx | F: note between the figures and the inner tabs (FirmEconomics.jsx:91) · O: inner tabs come after the summary (FirmEconomics.jsx:93) |
| treasury | Treasury | Treasury.jsx | fits |
| documents | Documents | Documents.jsx | O: titled "Document Library" (Documents.jsx:524), and IC memo and report cards are added below (app/page.jsx:3351, 3358) · M and S: the upload form is the first block (Documents.jsx:533) · H: text-sm (Documents.jsx:534) |
| reports | Reports | Reports.jsx | O: the report type is picked from a dropdown, not inner tabs (Reports.jsx:214), and the blue "Issue report" is last (Reports.jsx:238) · H: text-sm (Reports.jsx:63), text-sm bold h2 (RiskReport.jsx:72), text-base bold (AssetReportPanel.jsx:68) |
| market | Market Data | MarketData.jsx | A: "Upload from a data service" is at the bottom (MarketData.jsx:140), and Add submarket sits inline (MarketData.jsx:78) · F: a note comes before the last two cards (MarketData.jsx:138) · M: statistics and submarket edited in table cells (MarketData.jsx:109–110, 132) · S: opens on the submarket buttons (MarketData.jsx:74) · H: text-sm (MarketData.jsx:102) · O: no blue main action (MarketData.jsx:57) |

**Totals per departure (out of 46 pages):**
- HEADING_SIZES_MIXED: 35. In practice no page uses text-base font-semibold for its card titles: text-sm is the norm, with text-xs and text-base bold mixed in.
- NO_SUMMARY_FIRST: 21
- SETUP_MIXED_WITH_READING: 20
- OTHER: 22
- ACTIONS_NOT_TOP: 17
- NO_PURPOSE_LINE: 12
- FINE_PRINT_NOT_LAST: 12
- NO_TITLE: 8 (quick, units, debt, cashflow, returns, sensitivity, fund, stress). These titles are text-base or text-sm instead of 22px, or come after other content.
- Fits: 1 (treasury). Close to fitting, with one minor departure: acqmemos, dispmemos, calendar, dispcalendar, trackrecord, dispcand.

**The 10 pages that depart most** (number of departure types):
1. debt (7)
2. market (6)
3. leasing (6)
4. quick (5)
5. valuations (5)
6. impact (5)
7. stress (5)
8. units (5)
9. sensitivity (5)
10. fundsummary (5), tied with insurance (5)

**Things that run across many pages, not counted above:**
- **Purpose lines are usually too long and too faint.** Most are several sentences of text-xs grey (for example Pipeline.jsx:128, Leases.jsx:802), against "ONE line" and the template's ban on light grey for anything you read. Only Treasury, Offers and Closing Calendar use text-sm with darker text.
- **"How this works" sits at the top.** The collapsed link (HowThisWorks or InfoNote) goes directly under the title on impact, quick, stress, distributions, sellhold, gpecon, sponsorecon, credit, gppartners and firmecon. That is the "how a figure is worked out" content, which the template puts last. I only counted F where a note is visible on screen without clicking.
- **Actions sit to the right of the title, not under it,** on nearly every page that has actions. Dropdowns (fund, quarter, scope) are mixed into that action row, and the primary blue button is often missing or not first.
- **Documents panels at the bottom.** For funddebt, valuations, leases, insurance, fundsummary and assets, a Documents panel with its own Upload button is added below all content (app/page.jsx:3287). I counted it as ACTIONS_NOT_TOP for those pages only where it is visible.