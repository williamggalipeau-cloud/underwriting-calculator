I found 29 places for List 1 (8 that are fine, 21 to fix) and 40 file inputs for List 2. Only 2 of the 40 use the new dashed-blue standard, and both were built in the last two releases. Nothing was modified.

Where each screen sits: FundLimits shows on Library → Reports (inside Reports.jsx), and so does RiskReport. FundTermsEditor is the Setup portfolio editor (New / Edit Portfolio). LoanAgreement, DebtSizing and LoanRecourse are on Debt. DealInputs and the AssetFacts inside it are the left inputs panel.

## List 1 — start it where you work

| # | file:line | Words shown | On tab | Sends to | Class |
|---|---|---|---|---|---|
| 1 | components/FundLimits.jsx:50 | "No limits yet. Upload the fund's LPA or PPM on the Documents tab and use its investment limits, or add an internal limit below." | Library → Reports | Documents | b (internal limit can be added here; the LPA can't) |
| 2 | components/FundLimits.jsx:45 | "Limits from the LPA / PPM (apply them on the Documents tab)" | Library → Reports | Documents | b |
| 3 | components/FundTermsEditor.jsx:85 | "Uploaded {file}. Review it with Claude on the Documents tab; its terms then show here." | Setup portfolio editor | Documents | b |
| 4 | components/FundTermsEditor.jsx:106 | "No {LPA} … yet. Upload one, review it with Claude on the Documents tab, and its terms … appear here" | Setup portfolio editor | Documents | b |
| 5 | components/FundTermsEditor.jsx:109 | "not reviewed yet (Documents tab → Review with Claude)." | Setup portfolio editor | Documents | b |
| 6 | components/LoanAgreement.jsx:88 | "No loan agreement applied. Upload it on the Documents tab (type Loan agreement), review it with Claude … and apply the terms" | Debt | Documents | b |
| 7 | components/LoanAgreement.jsx:45 | "Uploaded {file}. Review it with Claude and apply it on the Documents tab." | Debt | Documents | b (the cap confirmation is uploaded here, then you must leave) |
| 8 | components/LoanAgreement.jsx:72 | "Not applied yet: … Review and apply on the Documents tab." plus a "Documents tab" button (:66) | Debt | Documents | b |
| 9 | components/DebtSizing.jsx:358 | "A term sheet or loan agreement applied on Documents replaces them" | Debt | Documents | b (out of date: Loan setup now reads loan documents on Debt) |
| 10 | components/LoanRecourse.jsx:44 | "With a term sheet or loan agreement on Documents, Claude reads these for you…" | Debt | Documents | b (same) |
| 11 | components/Dispositions.jsx:335 | "No closed sales yet. Record a closing statement on Assets for Sale." | Track Record | Assets for Sale | b (no button) |
| 12 | components/Dispositions.jsx:308 + :315 | "…upload them on the sale, its offers or its Track Record row" / "No disposition documents yet." | Disposition Documents | Assets for Sale / Offers / Track Record | b (no upload on this tab) |
| 13 | components/AssetSummary.jsx:347 | "No completed quarter since acquisition yet. Valuations are entered on the Valuation tab." | Asset Summary | Valuation | b as you listed it (it is a read-out, but there is no link) |
| 14 | components/AssetSummary.jsx:415-416 | "No fund assets yet. Put deals in a fund (Fund field, or Load Model Fund I) to see them here." | Asset Summary | left panel / Setup | b (no button) |
| 15 | components/AssetFacts.jsx:64 | "Uploaded {file}. Have Claude read it (Library → Documents), then apply its facts here." | left inputs panel | Library → Documents | b |
| 16 | components/SndaView.jsx:54 | "Uploaded the SNDA for {tenant}. Have Claude read it (Library → Documents), then apply it here…" | Leases → SNDAs | Library → Documents | b |
| 17 | components/FundImpact.jsx:81 | "No pipeline deals. Screen one on the Pipeline tab first." | Portfolio Impact | Pipeline | b |
| 18 | components/FundImpact.jsx:47; components/FundSummary.jsx:87 | "Set up a portfolio first (Setup & Maintenance → New Portfolio Setup)." | Portfolio Impact; Portfolio Summary | Setup | b (no button) |
| 19 | components/ScreenerFundImpact.jsx:55 | "No active deals on the Pipeline. Add one in Acquisitions → Pipeline, then screen it here." | Underwriter | Pipeline | b |
| 20 | components/StressTest.jsx:715 | "No portfolio assets saved. Save deals in the Portfolio Return tab…" | Stress Testing | Portfolio Return | b |
| 21 | components/FundAnalysis.jsx:1259, :1286 | "Set a Fund name in Deal Inputs, then click Add to Fund…" / "No deals yet. Type {name} in a deal's Fund field (left panel) to add it." | Portfolio Return | left panel | b |
| 22 | components/IcMemosTab.jsx:28 | "No deals on the Pipeline yet." / "No assets for sale yet. Start a sale on Assets for Sale." | IC Memos (Acq/Disp) | Pipeline / Assets for Sale | b (no button; borderline, because a memo needs a deal) |
| 23 | components/Valuations.jsx:498; components/MarketCheck.jsx:15 | "Tag assets on Research → Market Data to compare…" / "tag this asset to a submarket (Research → Market Data)" | Valuation; Asset Business Plan | Market Data | b. "Research → Market Data" is also an old name: Market Data is now under Library (also at FundTermsEditor.jsx:389) |
| 24 | components/QuickUnderwrite.jsx:434 | "Rate caps are set on the Debt tab…" | Underwriter | Debt | b (borderline: an Underwriter deal's caps can't be set where you work) |
| 25 | components/FundDebt.jsx:172 | "Which leases a loan requires one from is set on the Leases tab → SNDAs" | Portfolio Debt | Leases | b (borderline) |
| 26 | components/UnderwriterDetail.jsx:97 | "No rent roll yet. Open Rent roll and add each unit…" | Underwriter (Summary sub-view) | Rent roll sub-view on the same tab | b (minor: empty state with no button) |
| 27 | app/page.jsx:1354 (alert) | "Choose the portfolio … first (Underwriter → Model in)." / "Underwrite {name} first (Acquisitions → Underwriter)." | Pipeline (convert) | Underwriter | b (borderline) |
| 28 | components/LoanSetup.jsx:207 | "A document can also be abstracted outside the app and pasted in on Documents." | Debt (Loan setup) | Documents | b (a leftover inside the Loan setup you excluded) |
| 29 | Pure cross-references (8 sites) | DealInputs.jsx:850 "Add a rent roll on the Rent Roll tab"; DealInputs.jsx:1111 (loan terms in Loan setup, on Debt); Documents.jsx:576 "Leases are uploaded on Leases."; FundSummary.jsx:128/:137 (Setup → Edit Portfolio; agreement on Documents); RiskReport.jsx:196/:438; ReportFiles.jsx:14 "Issue one from Library → Reports."; UnitRoll.jsx:616 tooltip "Apply or review it on the Leases tab."; page.jsx:690 (Setup → … People with access) | various | various | a |

Checked and fine, because the empty state has a button or upload right there: AcquisitionDocs:71, AssetFacts:72, AssetSummary:207 (has an "Open Leases tab" button), BusinessPlan:82/315, Benchmarking:142, FundSummary:63/152, FundPlan:201, GpPartners:203/207, Leases:866, MarketData:104, Pipeline:179, PropertyMgmt:119, Research:135, RentDelinquency:128, SalesComps:324, UwVsActual:46, WorkflowDocs:64, Valuations:392 (fills over time, nothing to start).

**List 1 counts:**
- (a) fine cross-reference: **8**
- (b) start-elsewhere: **21** (rows 1–28 of the table, where rows 18 and 21 each hold two sites)
- (b) by target: 10 point to Documents (rows 1–10). Rows 22–27 are borderline.

## List 2 — upload controls (40 inputs)

| # | file:line | Uploads | Visible text | Class | Breaks wording rule? |
|---|---|---|---|---|---|
| 1 | app/page.jsx:2516 | JSON backup | "Restore from backup…" (Setup) | OTHER (red-bordered) | no (restore action) |
| 2 | AcquisitionDocs.jsx:51 | PDF | "Upload PDF" | OTHER (solid blue) | yes: generic "PDF" |
| 3 | AssetFacts.jsx:99 | PDF | "Upload PDF" | BUTTON_PLAIN | yes: generic |
| 4 | AssetFacts.jsx:141 | Excel/CSV | "Import a file" | BUTTON_PLAIN | yes |
| 5 | AssetMedia.jsx:118 | images | "Add photos" | OTHER (solid blue) | yes: "Add" |
| 6 | AssetMedia.jsx:311 | image | "Upload plan" / "Replace plan" | BUTTON_PLAIN | minor |
| 7 | Benchmarking.jsx:61 | CSV/Excel | "Choose file" | OTHER (solid blue) | yes |
| 8 | BusinessPlan.jsx:310 | CSV/Excel | "Import actuals" | OTHER (solid blue) | yes |
| 9 | CapitalActivity.jsx:77 | Excel/CSV | "Import…" | BUTTON_PLAIN | yes |
| 10 | DataServiceUpload.jsx:100 | Excel | "Choose files (Green Street)" | BUTTON_PLAIN | yes |
| 11 | Delinquency.jsx:110 | CSV/Excel | "Upload aged receivables" | OTHER (solid blue) | no |
| 12 | Delinquency.jsx:112 | CSV/Excel | "Upload tenant ledger" | BUTTON_PLAIN | no |
| 13 | Dispositions.jsx:121 | PDF | "Upload {type}" or "Upload PDF" | BUTTON_PLAIN (tiny) | partly |
| 14 | DistributionAnalysis.jsx:167 | CSV/Excel | "Upload Yardi cash" | OTHER (light-blue fill) | no |
| 15 | Documents.jsx:576 | PDFs | "Choose PDFs…" then "Upload" | OTHER (white, blue text) | yes |
| 16 | FundSummary.jsx:59 | PDF | "Upload PDF" | OTHER (light-blue fill) | yes: generic |
| 17 | FundTermsEditor.jsx:101 | PDF | "Upload {LPA/PPM…}" | OTHER (violet border) | no |
| 18 | FundTermsEditor.jsx:261 | Excel/CSV | "Upload terms (Excel or CSV)" | OTHER (solid blue) | minor |
| 19 | GpPartners.jsx:106 | PDF | "Agreement PDF (optional)" + browser box | **BARE** | yes |
| 20 | IcMemoPage.jsx:284 | images | "Add pictures" | BUTTON_PLAIN | yes |
| 21 | Leases.jsx:327 | PDFs | "Choose PDFs…" + "or drop them here" | DROPZONE | yes |
| 22 | Leases.jsx:661 | PDFs | "+ Add documents" | BUTTON_PLAIN | yes |
| 23 | Leasing.jsx:37 | PDF | "Upload" | BUTTON_PLAIN (tiny) | yes: no document name |
| 24 | Leasing.jsx:212 | Excel/CSV | "Upload CoStar / spreadsheet" | BUTTON_PLAIN | minor |
| 25 | LoanAgreement.jsx:62 | PDF | "Upload cap confirmation" | OTHER (violet border) | no |
| 26 | LoanSetup.jsx:226 | PDF | "⬆ Upload loan document" | BUTTON_DASHED_BLUE | no |
| 27 | MarketData.jsx:57 | Excel | "Upload Excel (CoStar / broker)" | BUTTON_PLAIN | yes: names the format |
| 28 | MarketData.jsx:58 | CSV | "Upload CSV" | BUTTON_PLAIN | yes |
| 29 | NewOffer.jsx:115 | PDF | "⬆ Upload offer letter" | BUTTON_DASHED_BLUE | no |
| 30 | Pipeline.jsx:138 | CSV/Excel | "Upload" | OTHER (light-blue fill) | yes |
| 31 | PropertyMgmt.jsx:54 | PDF | "Upload PDF" | BUTTON_PLAIN (tiny) | yes |
| 32 | QuickUnderwrite.jsx:125 | Excel/CSV (forward curve) | "Choose Excel or CSV file" | OTHER (white, blue text) | yes |
| 33 | Research.jsx:50 | PDF | "PDF (optional)" + browser box | **BARE** | yes |
| 34 | SalesComps.jsx:112 | Excel/CSV | "Choose file…" | OTHER (solid blue) | yes |
| 35 | SndaView.jsx:116 | PDF | "Upload PDF" (per row) | LINK | yes: generic |
| 36 | TenantCredit.jsx:168 | PDF | "Choose PDF…" / file name | BUTTON_PLAIN | yes |
| 37 | TiSpend.jsx:65 | CSV/Excel | "Upload jobs / invoices" | BUTTON_PLAIN | no |
| 38 | UnitRoll.jsx:454 | CSV/Excel | "Import CSV / Excel" (2 buttons) | BUTTON_PLAIN | yes |
| 39 | Valuations.jsx:239 | Excel/CSV | "Choose file…" | OTHER (solid blue) | yes |
| 40 | WorkflowDocs.jsx:85 | PDF | "+ Upload PDF" | OTHER (white, blue text) | yes: generic |

**List 2 counts:**
- **By look:**
  - BARE: 2
  - LINK: 1
  - BUTTON_PLAIN: 17
  - BUTTON_DASHED_BLUE: 2 (LoanSetup and NewOffer, the 1.2.22–1.2.23 work)
  - DROPZONE: 1
  - OTHER: 17 (8 solid blue, 3 light-blue fill, 3 white with blue text, 2 violet, 1 red)
- **By what they upload:** 21 PDF, 16 Excel/CSV, 3 images (plus the JSON restore, counted under PDF/other above).
- **Wording:**
  - 27 break the "Upload <document name>" rule.
  - 4 of those are minor: "Upload plan", "Upload terms (Excel or CSV)", "Upload CoStar / spreadsheet", and Dispositions falling back to "Upload PDF".
  - The main types:
    - "Choose …": 8
    - "Import …": 4
    - "Add …": 4
    - "Upload" alone or "Upload PDF/CSV/Excel": 10

Two things stand out:
- **Upload here, finish elsewhere.** Four screens let the person upload in place but then send them to Documents to have Claude read it: FundTermsEditor, LoanAgreement, AssetFacts and SndaView. Even with a good button, the work still can't be finished where it started.
- **Old names.** "Research → Market Data" still appears in three places, but Market Data now sits under Library.