# walkA: Home, Acquisitions, Library > Market Data (release 1.3.3.5.2, round 1)

Method: the running app on the fully loaded sample firm (clock 11/27/2026), computer 1440 and phone 390, all three portfolios and All portfolios. Manual only, no source read. Scripts and page dumps are in `/tmp/claude-0/s/518063683056/scratchpad/review/walkA/` (`out/`).

## Findings

### A1. Portfolio Impact, Sample Separate Account A: Example Crossroads Logistics is listed twice and counted twice
- Severity: WRONG FIGURE (and DOES NOT TIE). In what this release changed (A12 / E58 "a deal listed twice on Portfolio Impact").
- Where: Acquisitions > Portfolio Impact, portfolio "Sample Separate Account A" (also All portfolios when it shows this fund).
- Shown: the candidates list has "Example Crossroads Logistics ... underwritten in Model Fund I" first and again at the end, "... underwritten in Sample Industrial Venture I". There are 6 ticks and the compare list has two Crossroads rows (#4 -0.51 pts, #5 -0.58 pts).
- Should be: one row per deal. With every box ticked the page says equity +$54.78M, dry powder -$52.79M, "2751.4% used". Ticking each alone gives +4.60, +3.33, +3.76, +19.82, +18.18 and +5.08 (the second Crossroads). Sum = $54.77M, so Crossroads' equity is counted twice. Without the duplicate it is $49.70M, dry powder -$47.71M.
- It works correctly on Model Fund I and the joint venture (Crossroads once, each underwritten there). The fix covers a portfolio with no underwriting of its own: the deal still appears once per underwriting.
- Again: open Portfolio Impact with the picker on Sample Separate Account A and look at the candidates.

### A2. A portfolio's asset count differs between pages for the joint venture (the sold asset)
- Severity: DOES NOT TIE. In what this release changed (A11, "the same count on every page").
- Where: Sample Industrial Venture I.
  - Home: "Assets 2 across 1 portfolio". Portfolio Summary: "Deployed in assets $48.83M (2 assets)".
  - Portfolio Return > Capital: "3 assets · 900,000 SF · $148.50M total purchase price", and "Assets in this portfolio" lists Gateway Industrial Park (sold).
  - Market Data: "0 of 3 assets tagged"; Comps: "3 assets in Sample Industrial Venture I".
  - IC memo for Ironworks, portfolio impact section: "Assets 3 → 4", "Equity invested $72,197,265". Portfolio Impact's "Equity $72.20M" is the same figure, against Summary's deployed $48.83M.
- All portfolios: Home says 15 assets; Market Data says "9 of 16 assets tagged" (12 + 3 + 1).
- Should be: either every page counts the sold asset or none does, or the page says "3 assets, 1 sold". Model Fund I (12 on every page except the quarter table's 9 at 9/30/2026, which is a past date and fine) and the separate account (1) agree everywhere.
- Again: JV portfolio, compare Home, Portfolio Summary, Portfolio Return > Capital, Market Data and a new IC memo's "Assets" row.

### A3. Closing Calendar: the Month view on a phone does not show the deal's name
- Severity: WORDING/LAYOUT. In what this release changed (E63, "a Month entry shows the deal's name in full").
- Shown at 390 wide: entries read "DD starts", "P&S", "Deposit", "Title", "Phase I", "Loan app", with no deal name; a Done entry reads "✓ IC" cut off. Two purchase deals' dates look the same.
- At 1440 it is right: names wrap in full, and Done shows struck through with a tick (I ticked "Title and survey objection deadline" and LOI signed on Crossroads under By deal; List showed "✓ Done" and Month showed the struck-through entry, and the IC approval done on the workflow shows too).
- Again: phone, Closing Calendar > Month.

### A4. Calendar header counts do not follow the portfolio, and "Purchases" is pre-selected under "All 7"
- Severity: DOES NOT TIE / WORDING (older).
- Closing Calendar says "7 deals in process · 4 purchases · 3 sales · 55 dates" on every portfolio, including the joint venture and separate account. Home on the joint venture says "4 purchases · 0 sales" and on the separate account "4 · 0". The page opens on the "Purchases 4" filter although the header counts all 7, so Month shows no sale dates until "All" is pressed.

### A5. New deal added by hand: the market-data start cannot use the deal's market, and the notes disappear when a submarket is chosen
- Severity: BROKEN / MANUAL. In what this release changed (B3 / B3b).
- Pipeline > Add deal has no market field and the row's Market stays "—". Underwrite gives NOI growth 3.5% and exit cap 6.58%, with notes "Starting figure from your firm's Market Data (Sample data service (fictional), average of 9 markets: ... as of 2026-09-30)". The notes are there as the manual says.
- I then set the Underwriter's Submarket (Market box) to "Henderson Small Bay" and then "Long Beach Small Bay": both notes vanish, and both figures stay at the 9-market average (3.5%, 6.58%), not the submarket's. Firm cap rates differ a lot (Long Beach 7.85, Henderson 6.05).
- Manual §7.2 says the start comes from "the deal's market in the file". A hand-added deal can never have one, and choosing a submarket does not move the figure and silently removes the note.
- I could not check 3.5% and 6.58% against the service file (it is not shown anywhere). The firm's own submarket cap rates for Q3 2026 average 6.68% (6.6, 6.3, 7.85, 6.4, 6.6, 6.6, 6.05, 6.9, 6.85), not 6.58. The service's own series may differ; the page should show it so it can be checked.

### A6. The two source notes sit together under NOI growth, not under each field
- Severity: WORDING/LAYOUT. Quick, "Operations & exit" fold: both paragraphs follow the "NOI growth yr 2+" box; the Exit cap box is further down, after Hold. The date is written "2026-09-30" where the rest of the page writes 9/30/2026 (K1, known).

### A7. Market Data: rounding of half-percent cap rates and an unnamed series
- Severity: WORDING/LAYOUT.
- Long Beach cap 7.85 is shown as "7.8%", Dallas 6.85 as "6.8%", Henderson 6.05 as "6.0%" (tile and the assets table), while the delta beside them uses the exact figure ("6.3% / 6.0% (+0.20)": a reader sees +0.3). Round half up gives 7.9, 6.9, 6.1.
- "Held from data services" lists "NOI growth (9 markets) · (9 rows) · Cap rates by submarket (9 rows) · Cap rates by submarket (9 rows) ..." That is one series with no name and one name twice.
- "Public history ... Snapshot 12/1/2026" is after the app's date (11/27/2026).

### A8. Home on a phone: Asset Watch List is a sideways table
- Severity: WORDING/LAYOUT. Shows "Asset name, Owner, Plan status" then "$374K vs" cut off, "Swipe for 5 more columns". Other Home lists are cards. Fits the width (390), but NOI, IRR and next event cannot be seen without swiping.

### A9. Home: per-portfolio action counts do not add to All portfolios (probably by design)
- Actions Needed: Model Fund I 126, joint venture 76, separate account 45 (sum 247) against All portfolios 195; past due 36 + 17 + 11 = 64 against 54. The difference is the pipeline deals (Ironworks, Crossroads) that every portfolio lists and All counts once. Past due 64 - 54 = 10 = 2 portfolios x 5 pipeline items. Fine, but the page does not say so.

### A10. Smaller
- Underwriter: "The screener's NOI differ from the Pipeline row." (grammar, and known B22) right after first underwriting.
- Portfolio Impact: "Candidates (pipeline deals with no fund or bought after today)" ("fund", B18 known); "2400.9% used" and "2751.4% used" read oddly. Candidate order differs by portfolio.
- Acquisition Documents, joint venture: the deal list omits Example Crossroads Logistics although Pipeline and Portfolio Impact show it underwritten in the joint venture (Model Fund I's list has Canyon, Crossroads, Harbor, correct). Suspected: seen on two runs.
- IC memo on a phone is 477 px wide (B25, known). Pipeline on a phone has no Underwrite button (phones view only, fine).
- Comps for the pipeline deal Canyon Flex: "No comps yet" (B23, known).

## Checked and found right (by hand)
- Pipeline totals: Screening $7.20M x 20% = $1.44M; LOI 6.85 x 40% + 47.8 x 40% = $21.86M; PSA 9.6 x 75% + 52.5 x 75% = $46.58M; sum of asking 123.95M ties.
- Typed probability: Canyon Flex 55 typed, moved to PSA, back to LOI: stays 55; weighted PSA = 7.2 + 39.375 + 6.85 x 0.55 = $50.34M, as shown. An untouched deal follows the stage default (20/40/75).
- Pipeline report: Model Fund I 9.6 + 7.2 + 6.85 = $23.65M, weighted 7.2 + 1.44 + 2.74 = $11.38M, equity 4.6 + 3.8 + 3.3 = $11.7M; joint venture 109.9M, weighted 65.69M, equity 43.08M; each says how many deals belong elsewhere.
- Dry powder agrees on Portfolio Summary, Portfolio Return > Capital, the Pipeline report and Portfolio Impact: Model Fund I $45.00M (100 - 0 - 55 line), joint venture $2.09M, separate account $1.99M. Impact "110.4% used" = 49.70 / 45.00; 7.4% = 3.33 / 45.
- Portfolio Impact: Model Fund I, Canyon alone, matches the IC memo's section: assets 12 → 13, equity $52,496,730 → $55,828,799 (+$3,332,069, the Underwriter's equity), gross IRR 33.0% → 32.1%, net 30.1% → 29.1%, net multiple 2.18x → 2.13x, LTV 59.9%, largest tenant 1.5%. Joint venture memo for Ironworks: equity +$19.82M and net +1.7 pts match Impact. Compare shares sum -5.06 vs -5.07.
- Canyon Flex Detailed: All-in basis per SF = (6,850,000 + 400,000 + 455,000) / 36,000 = $214.03, shown $214 and "$7,705,000: price + closing costs + the capital plan ($455,000)". The Capital sub-tab lists 235k + 90k + 55k + 75k = $455,000 (loan $400,000, equity $55,000). Quick deals: Crossroads (9.6 + 0.4 + 0.8) / 48,000 = $225; Harbor 8.4M / 29,000 = $290. Pressing Detailed with nothing typed leaves the IRR unchanged (0.2% to 0.2%).
- Canyon Flex By year: every row foots within $1 (year 1 452,308 + 117,807 - 0 - 127,550 = 442,565 against 442,564; year 2 481,677 against 481,678; year 3 527,712; year 4 518,626 against 518,625). Year-1 build-up: 479,920 - 27,613 + 117,807 - 127,550 = 442,564; less 5% fee = 420,436. The two Yr-1 NOI figures are labelled before and after the fee.
- Canyon Flex cash flows: each year's net cash flow and the 2,071,476 total profit recompute; DSCR and debt yield recompute; equity $3,332,069 = 7.705M - 4.4525M + 35,044 (cap premium at close) + 44,525 (1% loan fee); sale 5% on year-5 NOI $527,764 = $10,555,279; the 5.27% exit cap for a 10% IRR interpolates from the table.
- Market Data: the count line for Model Fund I ("9 of 12 assets tagged", "3 not tagged") is right; all nine submarkets' tile figures (vacancy change, rent growth, cap change, 4-quarter absorption) recompute from the quarterly rows; the asset-versus-market differences recompute. Singular wording ("1 asset", "1 of 1") is right.
- Closing Calendar: List and Month show Done; names are in full on a computer; today's mark is on Friday 11/27 and November 1 is a Sunday.
- Home: labels pipeline deals "(pipeline deal)"; across the three portfolios AUM $118.5M + $125.7M + $74.7M = $318.9M, SF and tenants add up. Assets 12 + 2 + 1 = 15.
- No "NaN", "undefined" or blank pages on any page in any portfolio, computer or phone; nothing wider than 390 on a phone except the IC memo (known).

## Not done
- The service's own cap rate and NOI growth series are not shown, so the 3.5% and 6.58% starts are unverified.
- Equity cash flows of the Quick deals (Crossroads, Harbor and the others) not recomputed; only the Detailed sample deal.
- No Detailed rent roll was typed into a Quick deal, so a By-year table for another deal was not footed.
- Not walked: Export PDF and Excel files, the Add event dialog, uploading pipeline files, the deal sheets under "Contract dates", Sensitivity and Break-even price on Portfolio Impact.
