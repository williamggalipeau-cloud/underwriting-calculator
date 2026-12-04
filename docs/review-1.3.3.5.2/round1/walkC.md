# walkC: Portfolio Management, Finance, Library > Reports (release 1.3.3.5.2, round 1)

Method: opened the loaded sample firm (clock 11/27/2026), read every page in my functions for Model Fund I (MF), Sample Industrial Venture I (JV), Sample Separate Account A (SA) and All portfolios, at 1440 and 390 wide, with the manual only. Capital activity read row by row; stress sliders moved; Pipeline report and Portfolio Impact opened with all candidates ticked.

## Findings

**C1. DOES NOT TIE (changed area: dry powder / capital record). JV and SA: the Capital tab's own card and its capital activity table give different called capital and dry powder.**
- Where: JV and SA, Portfolio Management > Portfolio Return > Capital.
- Shown: card "Called to date $82.91M (98%)", "Dry powder today $2.09M". The table under it ends "Total (19 entries) calls $0 ... Called to date $0, Line balance $0, Dry powder $12.80M". SA: card $28.01M called and $1.99M dry powder; table total reads called $0 and dry powder $4.57M.
- Should be: one figure. The table's $12.80M is 85.00 less the $72.20M purchases. The card's $2.09M is 85.00 less $82.91M called (model). Summary, Pipeline report and Portfolio Impact all use $2.09M, so the table is the odd one. SA the same: $30.00M less $28.01M is $1.99M, against the table's $4.57M.
- See again: open the Capital tab for the JV, press "Show all 19 entries", read the last row against the card above it.

**C2. WRONG FIGURE. JV, Distribution Analysis: "Distributions by quarter" ignores a recorded $48,365,272 "Distribution paid".**
- Capital activity (JV) has "2026-07-15 Distribution paid 48,365,272.11" (2026 Q3). Distribution Analysis says "Recorded distributions from capital activity (type Distribution paid)" but shows 2026 Q2 $0, "Trailing 12 months $0 / 0.00%", and for Q3 only "2026 Q3 proposed $599,199". The trailing 12 months should include the $48.37M. Portfolio Return NAV shows $52.55M gross and $46.93M to LPs distributed.

**C3. DOES NOT TIE / WRONG FIGURE (suspected cause: the sale's proceeds). JV, NAV table, 2026 Q2: LP NAV above Fund NAV and net DPI far below gross DPI.**
- 2026 Q2: Fund NAV $63.17M (124.30 - 62.97 + 1.84, which I checked), sub line $0, but LP NAV $98.71M. LP NAV cannot exceed the fund's NAV by $35.5M with no line. Same row: Gross DPI 0.65x, Net LP DPI 0.05x. 2026 Q3: gross 0.64x, net 0.63x.
- Likely the sale's proceeds are in LP NAV at Q2 but not in Fund NAV, and gross counts the distribution before the 7/15 payment. The Performance Report carries it: "LP NAV $56.9M against $98.7M last quarter, -$41.8M".
- See again: JV > Portfolio Return > NAV, rows 2026 Q2 and Q3.

**C4. DOES NOT TIE (changed area: asset count / debt). MF, Portfolio Debt omits three loans that other pages count.**
- Portfolio Debt: "Debt $52.53M, Loans 9, LTV 59.3%". The three assets Eastside, Northgate and Riverside are missing from its loan list.
- Return Stress Testing says "9 of the 12 loans are protected" and gives each of the 12 a DSCR (Eastside 1.51x, Northgate 1.64x, Riverside 1.44x). Reports, 2026 Q3, lists Eastside ($8.70M, Commerce Bank) and Northgate ($3.38M) among 9 loans totalling $52.74M, which equals NAV debt. Portfolio Impact "Fund LTV 59.94%" for today's fund.
- Three loan-to-value figures for the same fund: 59.3% (Debt, today), 59.6% (Reports, Q3, 9 assets), 59.94% (Portfolio Impact, 12 assets). Debt must count 12 assets' loans, or say it leaves out snapshots. The asset picker calls those three "saved snapshots".

**C5. DOES NOT TIE. Portfolio Impact lists a deal twice (the release said this was fixed).**
- SA, Portfolio Impact candidates: "Example Crossroads Logistics $9.60M ... underwritten in Model Fund I" and again "... underwritten in Sample Industrial Venture I". 6 ticks for 5 deals. Reports > "Pre-acquisition check: Choose a pipeline deal" lists Crossroads twice on MF, JV and SA.
- Also the candidate list on MF and JV includes deals underwritten in another portfolio, under a heading that says "no fund or bought after today", and then "has no other asset waiting to close".

**C6. DOES NOT TIE (suspected, wording or base). JV Performance Report: "LP capital called 87.9%".**
- LP called is $74.75M. It is 87.9% of the $85M total commitments but 97.7% of the LP's $76.5M. Portfolio Summary says called 97.5% of commitments. Same quantity, two percentages. Name the base.

**C7. WORDING. "-0.0".**
- JV Reports: "Net LP IRR -0.0 pts" in the Change table and in the summary line.
- SA Portfolio Return > Returns property table: CoC Y1 "-0.0%" for Orchard.
- No "-0.0" on the stress page, which is good.

**C8. WORDING. Mixed words for "not meaningful" on MF Performance Report.**
- The change table says "n/a" for Net LP IRR, TVPI and DPI and "$0" for LP NAV, while the tiles beside it say "n/m", "—" and "n/m". The issued line reads "LP NAV n/m". Use one word.

**C9. WORDING. Stress, "Stressed Portfolio IRR —" at no stress (MF).**
- Portfolio impact with all sliders at base: "Base 33.0%, Stressed —, Impact —". The asset rows and the Portfolio row show the stressed value equal to base (33.0% = plan, checked). Show 33.0% or say "no stress". JV with vacancy +30: headline "—", "Foundry: no return under this stress". Understood, but nothing says the portfolio's return is therefore not shown.
- The impact table prints the change as "-3.8%" for an IRR. The headline says "-3.8 points". Use "pts".

**C10. WORDING. "(0 months left)" for an investment period that ended.**
- JV Summary: "Investment period ends 3/31/2025 (0 months left)"; SA: 3/31/2026. Also, Capital tab "Dry powder at IP end $5.77M" (JV) and "$2.13M" (SA), above today's $2.09M and $1.99M, for periods already over. This is the known N1.

**C11. DOES NOT TIE by rounding. All portfolios, GP Partners.**
- This firm: committed $8.67M - invested $6.92M = $1.75M, shown "Unfunded $1.74M".

**C12. Suspected. JV Portfolio Return > Returns, Gateway "Hold 5yr" for 6/15/2022 to 6/30/2026 (4.0 years).**

**C13. Suspected (accounting, older). GP Partners MF "Invested to date $2.62M (52%)" while Portfolio Summary says nothing called ($0, purchases on the sub line).**
- Invested counts the equity bought, not capital paid in. Same open item as "cost basis as capital actually paid".

**C14. Suspected (phone). Every page on a phone shows a grey line "Changes: Sorry - that task is only allowed on a computer."**
- It sits under the blue phone banner. It may come from my test navigation. I could not tell if a person sees it without pressing anything.

**C15. Distribution Analysis, JV asset table: the cash column is empty in every row while the footer says "$351,222 projected".**
- Distributable $599,199 is all on Summit. Summit's distributable plus its working capital ($98,536) is $697,735, which is more than the $351,222 total cash. Distributable cannot exceed the cash less reserves less working capital, which is $172,552 for the three. MF foots: the nine distributable figures add to $109,604, and the cash total works with Southpoint clipped to $0.
- Could be a display of the blank input fields; the footer is the problem. Please check.

## Checked and right (hand arithmetic)
- **Dry powder.**
  - MF: $100.00M - 0 called - $55.00M line = $45.00M. Equal on Portfolio Summary, Portfolio Return > Capital, Pipeline report and Portfolio Impact.
  - JV: $85.00M - $82.91M = $2.09M. SA: $30.00M - $28.01M = $1.99M. All pages agree. Called is below commitments on all three.
- **MF capital activity, row by row.**
  - All 40 running balances recomputed. Quarter ends $9.51M (Q1), $24.58M (Q2), $41.13M (Q3) equal the NAV table's Sub line and Distribution Analysis "balance $41.13M".
  - Final $55.00M equals Summary. Purchases total $52.50M equal Total Equity.
- **NAV roll.**
  - MF 88.51 - 52.74 + 0.34 = 36.11; 52.58 - 31.22 + 0.12 = 21.48; 19.70 - 11.51 + 0.02 = 8.21.
  - SA 74.65 - 30.97 + 1.63 = 45.31 (and Q2). JV Q1 and Q2 checked. Gross asset value equals Home AUM (JV $125.7M, SA $74.7M) and the Reports asset table sum ($88.51M).
- **Quarter lists and IRRs.**
  - Quarter lists begin at the first purchase quarter on all three (MF 2026 Q1, JV 2022 Q2, SA 2023 Q2). IRRs under one year read "n/m".
- **Reports and Debt tie-outs.**
  - Performance Report equals NAV for JV: LP NAV $56.88M, 10.5%, 1.39x, 0.63x. MF Reports is "n/m" as NAV is.
  - Reports leverage 59.6% in both the limits table and the debt section (52.74 / 88.51). Loans add to $52.74M. JV 50.1% (62.97 / 125.70).
  - Issued line "LP NAV n/m", no "$0".
  - Purchases closed total ($34.5M, 135,000 SF); rent past due age buckets add to $7,120.
- **Portfolio Return and Pipeline report.**
  - Capital calls MF: 8.60 + 13.73 + 14.92 + 12.62 = 49.87 (LP), GP $2.62M. Equity-sum 52.49. Distributions by asset add to $154.41M; 154.41 / 52.50 = 2.94x.
  - Pipeline report MF: 3 deals add to $23.65M, weighted $11.38M, equity $11.7M. JV: $109.90M, $65.69M, $43.1M (shows $43.08M). Per-deal IRR change equals Impact (-1.33, -0.98, -1.45).
- **Stress.**
  - Zero stress: 33.0% equals plan. Each asset has a base DSCR. Each of the 6 sliders at its worst setting lowers the return on MF, JV and SA; vacancy +5 with +100 bps gave 29.2% against 33.0%. A fall is red, no "-0.0" on the stress page.
- **GP Partners.**
  - Unfunded = committed - invested for every partner row on MF, JV, SA and All, except the rounding in C11. No partner is over commitment. All 4 outside partners show "1 checked". Totals foot ($16.50M, $13.49M, $3.01M). Promote $33.62M = 28.82 + 2.48 + 2.32.
- **Finance.**
  - Total Economics By year foots (MF 7.58, JV 4.47, SA 2.11, All 14.16), the first year is a part year (MF 2026 $1.68M under 2027's $2.02M), and "earned to date" ($1.62M, $4.01M, $1.80M, $7.43M) sits under the through-2026 sums. GP Economics MF $33.45M equals Portfolio Return GP profit; multiple 13.74x equals; promote $28.82M equals.
- **Benchmarking and JV Distribution.**
  - JV Benchmarking Net IRR/TVPI/DPI equal NAV. Growth of 100 = 1.155^4.25 = 184.4. JV distribution yields 2.89% and 3.79% recompute.
- **Pages.**
  - No page wider than 390 on any of 14 pages x 3 portfolios. No "NaN", "undefined" or "1 assets" on any page I read.

## Not done or not found as expected
- **Benchmarking, MF:** the brief expected a quartile for MF. Peer rows now exist (Preqin top 13.8%, median 7.8%, bottom 2.8%), but the quartile reads "—" because Net IRR is n/m (no LP capital called). The page says why. If the intent is a quartile on the sample, it is not there.
- **All portfolios** on Portfolio Summary, Portfolio Return, Distribution, Benchmarking and Reports asks for one portfolio (it opens Model Fund I), so I could not compare an all-firm figure there. Home, Total Economics, GP Partners and Operator Economics have All views and tie.
- **Treasury:** a "not built yet" placeholder, as the manual says.
- Not done: the PDF and Excel exports, issuing a report, a past-quarter Risk Report, and Custom Report; Plan vs. actual's "model alone" wording and the Cash flows quarter-end balance (the table only lists calendar-year totals plus a 2027+ line balance for MF).
