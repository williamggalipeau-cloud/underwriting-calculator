# walkD: Dispositions, Library > Documents, Setup > Sample data (release 1.3.3.5.2)

Reviewer with the manual and the running app only (1440 and 390 wide, sample firm, today 11/27/2026).
Scratch work: `/tmp/claude-0/s/518063683056/scratchpad/review/walkD/`.

## Findings

### D1. DOES NOT TIE (in this release's area): Rent Roll header occupancy differs from Sell/Hold and Asset Summary on the JV and separate account assets
- **Where:** Asset Management > Rent Roll, tiles "Leased" and "Occupancy", against Dispositions > Sell/Hold "Occupancy" and Asset Management > Asset Summary "Occupancy".
- **Shown:**
  - Example Summit: Rent Roll 58 of 64, 90%. Sell/Hold 87.0%. Asset Summary 87%.
  - Example Foundry: Rent Roll 53 of 78, 68%. Sell/Hold 74.4%. Asset Summary 74%.
  - Example Orchard: Rent Roll 61 of 68, 89%. Sell/Hold 87.9%.
- **By hand from the Rent Roll's own "Lease" table (units not "Vacant…") over total SF:**
  - Summit 243,600 / 280,000 = 87.0%.
  - Foundry 238,000 / 320,000 = 74.4%.
  - Orchard 255,000 / 290,000 = 87.9%.
  - Sell/Hold and Asset Summary agree with the table. The header tile disagrees with its own table.
  - Summit and Orchard: the tile counts units shown as "Vacant, next lease recorded" as leased (56 + 2 = 58; 60 + 1 = 61).
  - Foundry: the tile says 53 leased, the table above it has 58 units not vacant (78 − 20). Cause not found.
- **Model Fund I assets tie:**
  - Route 9: 36,800 / 42,000 = 87.6%.
  - Harbor Light: 31,500 / 36,000 = 87.5%.
  - Airport: 91.7%.
  - Mill Creek: 90.0%.
- **Cushion:** equals occupancy less break-even on every asset (Summit 87.0 − 38.3 = 48.7 and so on).
- **See again:** open Rent Roll for Example Foundry Flex Park (Sample Industrial Venture I), then Sell/Hold for the same asset.

### D2. WRONG FIGURE (suspected): Track Record "vs. last valuation +6.1%" for Example Gateway
- **Shown:** +6.1% on sale price $85,650,000.
- **By hand:**
  - The last mark before the 6/30/2026 sale on Valuation's "Value change" table is 2026 Q1 $78.95M (Asset Summary's latest valuation column is also $78.95M).
  - 85.65 / 78.95 − 1 = +8.5%.
  - +6.1% implies a mark of about $80.7M, which I could not find on any page.
  - I could not open a valuation history for the sold asset, so this stays "suspected".
- **See again:** Dispositions > Track Record (Sample Industrial Venture I), compare Asset Management > Valuation (JV) "Value change" table.

### D3. MANUAL: the sample asset story table and the "Not changed" note are stale
- USER_MANUAL around line 2738 says Gateway "23.6% IRR against 20.2% underwritten". The app shows 21.8% against 19.0%.
- Same table: Summit "18.8% against 15.9%". Asset Summary shows 18.1%.
- Same table: Foundry "−15.3% against 18.4%, now about 76%". Asset Summary shows −11.9%; occupancy is 74%.
- Around line 6485: "For the sample sale the two read 22.1% and 21.7%". This release says Cash Flow, Asset Return and Track Record now give one figure, 21.8%. Asset Summary also shows 21.8%.

### D4. WORDING/LAYOUT (in this release's area): sample sale dates are out of order
Every date for each sale:

| Sale | BOV | Listed | Offer | IC approval of sale | Broker's tour | P&S | Estoppels | DD ends / hard money | Closing |
|---|---|---|---|---|---|---|---|---|---|
| Route 9 | 11/2 | 11/2 | 11/6 | 11/15 | 11/16 | 11/20 | 12/18 | 12/21 / 12/21 | 1/20/2027 |
| Harbor Light | 11/2 | 11/2 | 11/12 | (approved, no date) | 11/16 | none | none | none | none (memo says 11/27/2026) |
| Mill Creek | 11/2 | 11/2 | 11/18 | (approved, no date) | 11/16 | none | none | none | none (memo says 11/27/2026) |
| Airport (withdrawn) | 9/30 | none | 10/14 | none | none | none | none | none | none |

- Route 9 and Harbor Light: the offer (11/6, 11/12) comes before the broker's property tour (11/16). The sale is "Under contract" with an offer taken 10 days before the tour.
- The calendar's By deal view shows "1 past due" on all three sales, because the 11/16 tour is unticked.
- BOV and listing on the same day is fine. The 4 to 16 days between BOV and offers is already N4.
- Route 9's DD ends 12/21 is 31 days after P&S 11/20 against "DD days 30" on the offer. Closing 1/20 is 30 days after DD ends. Suspected off-by-one.
- Route 9: the calendar shows "✓ IC approval of the sale 11/15 (Approved on the workflow)", but the workflow sits at step 15 "Final IC memo and final approval, waiting for t@example.com" with P&S already signed on 11/20.

### D5. WRONG FIGURE (suspected): the IC memo and Offers use "closing 11/27/2026" for offers that have no contract
- **Where:** Harbor Light and Mill Creek, IC memo section 1 "Closing 11/27/2026" and the Offers line "if the offer closed on 11/27/2026".
- The same memos state "Due diligence 45 days; Closing 30 days after due diligence" (Harbor) and "30 days; 45 days" (Mill Creek). Closing today is not possible under those terms.
- Route 9 uses its contract date (1/20/2027).
- The multiple and n/m are unaffected because the hold is under a year either way. The date is misleading.

### D6. WORDING: IC memo section 9 says "IRR n/a"
- Offers, Track Record and Sell/Hold say "n/m" for a hold under a year. The memo's returns table says "n/a".

### D7. WORDING/LAYOUT (phone): Track Record card, "Documents" label runs into the first document link
- At 390 wide, "Documents" overlaps "Post-closing true-up: example-gateway…".
- Phone Offers cards cut the buyer name ("Example Logistics RE", "Fictional Pacific Indus"). This is already D25 on the open list.

### D8. WORDING: Gateway shows "5-yr hold" on Cash Flow and Asset Summary
- Cash Flow says "5-year hold … Year 5", Asset Summary says "5-yr hold", and Payback is "Year 5".
- Track Record says 4.0 yr (6/15/2022 to 6/30/2026 = 4.04).
- The Year 5 column is a 15-day stub. Its debt service of $88,134 is 22 days of the Year 4 rate (88,134 / 1,447,875 × 365), against NOI for 16 days (222,772 / 5,037,990 × 365). Suspected; the cause could be interest to the payoff date.

### D9. Known or older, seen again (not new)
- Sell/Hold "Value now" does not use the sale in progress.
  - Route 9: $16.55M, net proceeds now $7.74M, against contract $13.15M, broker $13.28M, net $4,387,266.
  - Airport: $9.45M against its valuation and broker opinion of $7.6M.
  - Harbor: $11.27M against offer $10.10M. Mill Creek: $16.29M against offer $15.30M.
  - The fund table's "Sell now" for these three uses the Sell/Hold value (multiples 1.32x, 1.05x, 0.94x), not the offer's (0.76x, 0.79x, 0.81x).
  - Sell/Hold "Year-ahead NOI" for Route 9 is $1.08M. Assets for Sale "forward NOI" is $1,141,902 (and the 8.68% offer cap). This is the sample-pricing item (P6), not in this release.
- BOV table cap typed 6.02% (Route 9), 6.4% (Harbor), 5.92% (Mill Creek) and 6.39% (Airport) against the page's implied 8.60%, 7.73%, 6.85% and 8.39% (E64).
- IC memo "Market and comps: No comparable sales on file" beside 6 comps on the sale (E64).
- Offers at 1440 wide hide columns (D9 on the open list). Sell/Hold "Occupancy" rows are fine.

## What I checked and found right
- **Track Record, Example Gateway (sold 6/30/2026):**
  - Price $85,650,000 − costs $5,139,000 (6.0%) − payoff $32,145,728 = $48,365,272, as shown.
  - LPs $43,528,745 + GP $4,836,527 = net proceeds (10% GP).
  - Profit: −23,363,000 − 627,345 + 113,377 + 1,372,167 + 2,596,370 + 48,473,508 = $28,565,076, as shown.
  - IRR on the dates (equity 6/15/2022, year ends 6/15, last cash 6/30/2026) = 21.76%, shown 21.8%.
  - Multiple (28,565,076 + 23,363,000) / 23,363,000 = 2.2227, shown 2.22x.
  - Cash Flow, Asset Return and Asset Summary show the same 21.8%, 2.22x, $28,565,076 and $48.37M equity reversion.
  - LP 41.55M + GP 11.00M = 52.55M distributions.
  - Hold 4.0 yr is right.
  - The UW 19.0% and 2.01x columns agree with the note under the table.
  - Phone Cards and Table both show it.
  - Firm and portfolio totals equal the one row.
- **Offers and Sell/Hold, net proceeds by hand:**
  - Route 9: 13,150,000 − 789,000 − 7,973,734 = 4,387,266.
  - Harbor: 10,100,000 − 606,000 − 6,201,075 = 3,292,925.
  - Mill Creek: 15,300,000 − 918,000 − 8,764,969 = 5,617,031.
  - Airport (withdrawn): 7,200,000 − 432,000 − 4,586,023 = 2,181,977.
  - Costs are 6.0% each. "If accepted" names the selected offer (Route 9). Harbor and Mill Creek have no selection and say "If accepted" for their only offer.
  - IRR reads "n/m" with "held under a year", and the multiple is shown on all four offers.
  - Offer net proceeds, multiple and profit on the IC memos equal Offers (Route 9 0.76x, Harbor 0.79x, Mill Creek 0.81x; sale price, payoff and the investors/GP split add up to net proceeds).
- **Airport withdrawn sale:**
  - The offer $7,200,000 equals the price paid: Valuation shows fair value $7.60M and unrealized $400,000 against cost, so cost is $7.20M.
  - The broker opinion $7,600,000 equals the 9/30/2026 valuation.
  - It shows with "Include closed and withdrawn" on Assets for Sale and Offers.
  - The closed Gateway sale shows on Assets for Sale with "0 offers", and the Closed line repeats the figures above.
- **Sale reason and buyer types:**
  - Reason reads "Opportunistic" on the three sales in progress.
  - Buyer types fit their names: REIT, Institutional fund, and Private investor for Demo Flex Owners LLC. Airport's is User / owner-occupier.
- **Disposition Candidates:**
  - All portfolios 3, JV 2, Separate Account 1, Model Fund I none (it says why and names Airport 1/30/2030 as next).
  - Months left are right: 3, 7 and 12.
  - Break-even 38.3%, 37.9% and 39.1% equal Sell/Hold.
  - Basis/SF $197, $189 and $167 equal Sell/Hold.
  - Value/SF $279 and $149 equal valuation ÷ SF.
- **Sell/Hold occupancy:**
  - Equals the rent roll's leased SF ÷ total SF on Route 9, Harbor, Mill Creek and Airport, and the lease table on Summit, Foundry and Orchard (see D1 for the tile).
- **Library > Documents and Disposition Documents:**
  - No bracketed tag appears on any page or portfolio.
  - "Filed from" is filled on all 118 rows.
  - Headings tie: 118 = 8 + 110, and 105 + 10 + 3 = 118 across the portfolios. "N of N shown" matches.
  - Disposition Documents lists 12, and the Library shows the same 12 "Dispositions →" rows.
- **Closing Calendar:**
  - "7 deals · 4 purchases · 3 sales · 55 dates". The Month and List views render, and "Done" is on the legend and the By deal rows.
- **Phone (all 9 pages × 4 portfolio choices):**
  - No horizontal overflow (scroll width 390), and no NaN, undefined or Infinity.
  - No plural slips ("1 sale", "1 asset with documents", "1 offer").
- **Setup > Firm > Sample data (test):**
  - Read only. It lists Load Model Fund I and the add-on loads, Load test scenario and Clear test data (not pressed).
  - It describes only Model Fund I assets. It does not mention the joint venture, the separate account or the sold and withdrawn sample sales (minor wording).

## Not reached
- Phone pictures of Sell/Hold, Assets for Sale, Disposition Documents and the calendar (overflow and bad-text checks passed, but I did not look at them).
- A computer-width screenshot review.
- A valuation history for the sold asset, to settle D2.
- Exports (PDF and Excel) of Assets for Sale and Track Record.
