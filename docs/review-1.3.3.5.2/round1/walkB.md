# walkB: Asset Management and Property Management walk-through, round 1 (release 1.3.3.5.2)

Method: manual only plus the running app (today = 11/27/2026), 1440 wide and 390 wide, all three portfolios, many assets.
"All portfolios" on these pages shows "Choose a portfolio" (one portfolio at a time), so those pages were walked per portfolio.

## Findings

**B1 DOES NOT TIE (occupancy), older but visible on the 1.3.3.5.2 occupancy work.**
Where: Sample Industrial Venture I, Example Foundry Flex Park and Example Summit Business Center; Sample Separate Account A, Example Orchard Commerce Center. Rent Roll, Asset Summary, Asset Business Plan.
Shown: Foundry Rent Roll "Leased 53 of 78, Occupancy 68%"; Asset Summary 74%; Business Plan "Occupancy 74.38 %". Summit Rent Roll "58 of 64, 90%"; Summary 87%; Plan 87.00%. Orchard Rent Roll "61 of 68, 89%"; Summary 88%; Plan 87.93%.
Should: one figure. My count of rows: Foundry 53 occupied (25 rows read Vacant) = 68%, so the Summary and Plan 74% (58/78) are the odd ones, or the reverse. Summit: the Rent Roll counts the 2 units labelled "Vacant, next lease recorded" as leased (58); the Summary's 87% = 56 units x 4,350 SF / 280,000. The Model Fund I assets all agree (Airport 11/12 = 91.7% on all pages).
See again: Rent Roll vs Asset Summary for those three assets.

**B2 DOES NOT FOOT (Cash Flow), BROKEN.**
Where: Model Fund I, Lakeshore Service Center, Cash Flow, Year 3.
Shown: unlevered 1,329,640, debt service (493,810), no other line, "Cash flow after debt service 1,136,830".
Should: 1,329,640 - 493,810 = 835,830. The $301,000 difference is the refinance net proceeds (Debt page: "net proceeds to equity $301,000") and is not a row on the statement. The Total column is off the same $301,000. Cumulative and cash-on-cash (20.8%) use the 1,136,830. Needs a "Refinance proceeds" line. All other 22 assets' statements foot; Example Canyon Flex has a "Capital reserve" row that explains its 5,400 a year.
Release: the footing rule of 1.3.3.5; refinance case, probably older.

**B3 DOES NOT FOOT BY $1 (Business plan budget).**
Where: Model Fund I, Airport Flex Park, Plan (rev. 1) and Current budget columns: NOI 346,809 - 58,106 - 20,389 - 3,852 - 196,304 = 68,158; shown "Cash flow $68,157". Southpoint Flex: sum 7,679, shown 7,678. Cash Flow page Y4 also: 901,686 - 129,456 - 984 = 771,246, shown 771,247. Rounding only, but the standing rule is that tables foot after rounding. In this release's changed table.

**B4 WRONG FIGURE (vacant since before purchase).**
Where: Model Fund I, Active Leasing. Granite Ave Industrial unit 012 "137 d, since 7/13/2026" (bought 10/15/2026); Southpoint Flex unit 015 "since 9/18/2026" (bought 9/30/2026); Lakeshore Service Center units 017/018 "since 5/15/2026" and "5/21/2026" (bought 11/13/2026). A unit vacant at purchase should read vacant since the purchase date (as Airport, Route 9, Harbor Light, Mill Creek, Ridgeway, Canal, Foundry, Summit and Orchard do). Their Rent Roll rows are plain "Vacant". Changed area (1.3.3.5.2 "vacant since").

**B5 DOES NOT TIE (market rent).**
Where: Model Fund I, Airport Flex Park, Rent Roll. Header "Market rent $39.64/SF, Mark to market +113.3%" but each unit's "Mkt Δ" is -20% to -22% (unit rent $17.74 at -21.90% implies market about $22.71). The header market rent is the vacant unit's lease-up rent. Same on Route 9 (+160.1%). Sample in-place rents are about half the lease-up/market rent on the Model Fund I assets, which looks like sample realism (rent $18 against market $38).

**B6 SAMPLE REALISM / suspected WRONG FIGURE.**
Foundry Flex Park: the 10 "At purchase" leases carry $4.52 to $5.00/SF while the same building's new leases are $18.18 (Business Plan "Average rent per SF target 4.75"). Rate caps: Foundry plan "Rate caps and loan extension fees -$1,351,667" for 10 months on a $31.2M loan; Gateway "Replacement rate caps (1,184,000)" a year for three years plus a $1,658,000 premium on a $32.2M loan. Cap cost of about 16% of the loan is not plausible. Suspected, not traced.

**B7 DOES NOT TIE (LTC wording), changed item.**
Debt, Airport Flex Park. Top "LTC ... purchase price + closing costs + the capital budget = 60.1%" is right (4.68M / 7.788M). The covenant table column "Loan ÷ cost to date" shows 62.1%, 62.4%, 62.4%, 62.4%: this is loan / (price + capex), no closing costs (4.68M / 7.5M), and the header does not say so. Two LTC-type figures on one page on different bases; state the basis in the column header.

**B8 WORDING (sold asset).**
Gateway Industrial Park (sold 6/30/2026): Cash Flow says "5-year hold ... Year 5"; Track Record says "Hold 4.0 yr", the sale is 4.04 years after purchase. Year 5 is a 15-day part year (NOI 222,772 = 15/365 of about 5.4M, right) but the Y5 "Debt yield 0.7%" divides that 15-day NOI by the balance (should be annualized or n/a).

**B9 WORDING/DOES NOT TIE (Valuation).**
Sample Industrial Venture I, Valuation: "9 appraisals overdue" in the headline and "Appraisals 9 done" in the card; the schedule lists 9 overdue including a 2023 Q2 appraisal on the sold Gateway. Separate Account A: "3 appraisals overdue" and "3 done". Contradictory to read.

**B10 WORDING.**
- Business Plan and similar tables: "-$0" with "-0.0%" (management fee, other operating expenses, every asset). Negative zero.
- Property Condition: mixed minus signs in one table ("−$13,248" next to "-5.0%", "-100.0%").
- Rent Roll: typing -3 in Mo. Left shows 0 (typing 18 shows 18, 0 shows 0). A lease end of 8/30/2026 results but the figure typed is not shown.
- Foundry, Summit, Orchard (sample JV and separate account) have no submarket, so the business plan's market check says "tag this asset to a submarket". Foundry also shows "The model changed since revision 1: Hold or exit cap. Save a new revision" on a fresh sample.
- Property Taxes, Gateway (sold): "2026: billed $0 ... budget $150,000 (-100.0%)".
- The asset list on the joint venture's pages includes "Eastside / Northgate / Riverside ... · Model Fund I" (and the reverse), with "3 pipeline underwritings" in the header; confusing next to "0 pipeline" on Asset Summary.
- Return Sensitivity axis "Rent / SF / yr $39.64" is the lease-up rent, while the asset's in-place rent is $18.58.

**B11 SUSPECTED (outside my pages, seen on the way).**
Portfolio Return, Sample Industrial Venture I, 2026 Q2: "Fund NAV $63.17M" but "LP NAV $98.71M" and Net LP DPI 0.05x, while the Gateway sale distributed $48.4M on 6/30.

## Checked and found right (by hand)

- Budget vs. plan vs. actual, columns Plan, Current budget and Actual: cash flow = NOI less each line below NOI, for Airport, Harbor Light, Southpoint (Model Fund I), Foundry, Summit, Gateway (venture), Orchard (account). Rate caps sit on their own line "Rate caps and loan extension fees" under financing, not in "TI, leasing and capital". Gateway (no caps) correctly has no cap line. Assets with no actuals (Granite etc.) show no budget table, which is by design. The Month, Quarter and YTD buttons were not each footed.
- WALT: Airport 1.62 at closing less 301 days (0.82) = 0.8, actual 0.8, "on plan"; Granite 1.63 less 43 days = 1.5; Foundry closed 11/15/2023, 3.03 years, expected 0.0 (never below 0), shown 0.0; Route 9 1.66 less 0.7 = 1.0. All correct. The Home page and the quarterly asset report were not reached (no WALT-versus-plan line appears on Home).
- Milestones vs Rent Roll: Airport and Route 9 have no lease signed since purchase and no milestone reads "done"; Foundry "done" milestones match its 48 signed-since-purchase units.
- Rent Roll: Mo. Left matches months to lease end (rounded) on every row of 21 assets; ended leases read 0 and are labelled "Ended, no lease recorded"; counts and occupancy for the Model Fund I assets equal my row counts (Airport 11 of 12, 22,000/24,000 SF = 91.7%; Harbor Light 14/16, 87.5%; Mill Creek 20/22, 90.0%); typed Mo. Left shows the figure typed.
- Current Leases: Apply to rent roll opens on the linked unit (Airport 005, Harbor Light 005, Route 9 005); no "[sale:...]" tags in leases, critical dates, risk flags, SNDAs or any other page text swept.
- Debt (Airport): LTC 4.68M / (7.2M + 0.288M + 0.3M) = 60.1% correct; debt service 261,739 on drawn balance, loan constant 5.91% on full loan, monthly 23,049 x 12 / 4.68M = 5.91%; debt yield 9.88% = 462,412 / 4.68M; the cap table's year costs add to $125,297 and Cash Flow's replacement caps to 99,117 + 26,180 premium; the year rates agree with Cash Flow.
- Sold asset Gateway: Cash Flow, Asset Return and Track Record all show 21.8%, 2.22x, profit $28,565,076; loan payoff $32,145,728 equals the sale's closing line; net proceeds 85,650,000 - 5,139,000 - 32,145,728 = 48,365,272 agrees; last year is a part year to 6/30/2026.
- Cash Flow statements foot (unlevered and after debt service and net) for 21 of 23 assets (exceptions B2 and Canyon's capital reserve row); Airport Y1 to Y4 recomputed by hand; DSCR, cash-on-cash and debt yield recomputed.
- Valuation: Model Fund I fair value sums to 88.51M, loans 52.74M, reserves 0.34M, NAV 36.11M, equal to Portfolio Return; per asset value - loan + reserves ties (for example Airport 7.60 - 4.38 + 0.06 = 3.28). Venture NAV 65.27M and account NAV 45.31M also tie to Portfolio Return.
- Property Taxes: Airport budget $28,800 = business plan 21,600 for 9 months; Airport shows a budget. Rent Delinquency: charges, ages, managers and tenants each sum to $13,710; change $6,590 = 13,710 - 7,120.
- Phone (390): no page wider than the screen on any page in my functions (Model Fund I three assets, venture two assets, account one asset); no "NaN", "undefined", "Infinity", "[object", "$-" or singular-plural slip found in the text sweep of all 16 pages. The business plan was viewed as a picture and reads properly.

## Not reached

Month, Quarter and Since-closing budget views footed by hand; Home and the quarterly asset report's WALT figure; Property Taxes budget on every asset (only Airport and Gateway); SF-weighted market-check recomputation (every asset's lease-up rows share one rent, so a weighted average cannot differ from a simple one); Insurance, Property Condition, Service Contracts content beyond Airport.
