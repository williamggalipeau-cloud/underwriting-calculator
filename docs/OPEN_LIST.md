# The open list

Started with 1.3.3.5, the testing overhaul (the user, 12/4: "The whole point of the end-to-end test is to identify
the user facing gaps."). Everything a test, a reviewer or the user has found that is not yet fixed is on this
list, with the release that closes it. It is shown to the user with every release until it is empty. Nothing is
parked anywhere else ("for the end-to-end review" notes in the plan were moved here).

Rules:
- A finding leaves the list only when it is fixed and a test or a second look confirms it.
- Each entry names the release that closes it. A release that slips an entry says so in its notes.
- "Recheck" means the reviewer saw it on the older, thinner test firm; it is looked at again on the firm loaded like
  the user's before it is called a defect.

Where each finding came from: **A** to **E** are the five job walk-throughs of 12/4 (reviewers with only the manual:
A Home, Setup and Library; B Acquisitions; C Asset Management; D Property Management and Dispositions; E Portfolio
Management and Finance), **H** is the bug hunt on the calculation files, **W** the new every-page walks, **P** the
notes parked in the plan before 1.3.3.5.

## Fixed in 1.3.3.5

| # | What | Found by |
|---|---|---|
| W1 | Disposition Documents listed another portfolio's sale documents under an internal name ("sample-jv-1 removed sale") | W |
| W2 | GP Partners wider than a phone | W, E23 |
| W3 | Six pages wider than a phone when a name is long (Pipeline, Portfolio Impact, IC Memos, Acquisition Documents, Portfolio Debt, Reports) | W |
| W4 | "$-0.28" on the business plan's budget table and "$-1.00" on Return Sensitivity (the sign belongs before the $) | W, C11 |
| W5 | Track Record totals wider than a phone on a joint venture | W |
| H3 | Stress: "Operating expenses" and "Construction / TI" changed nothing on an asset with a rent roll | H |
| H2 | An investment period of 2.5 years was read as 2 years (management fee basis changed half a year early) | H |
| H11 | A stress draw could take vacancy below 0% and renewals above 100% | H |
| H12 | A 0% exit cap showed an IRR of 1,000% | H |
| H13 | Monthly payment of a loan with no amortization showed Infinity | H |
| H14 | An empty distribution amount was read as $100 | H |
| E1 | Net fund IRR above gross with nothing to say why: the reason is now written under the figures | E, the user |
| E29a | "1 assets" (Portfolio Summary, Total Economics, the asset question) | E |
| C21 | Old page names in instructions ("Leases →", "Documents tab", "Capital tab") | A18, C21, C18 |
| W6 | Property Condition "Remaining $-13,248", Market Data "($-1.46)", and the business plan's market check wider than a phone (found once the test firm was loaded like the user's) | W |

## Fixed in 1.3.3.5.1

| # | What | Found by |
|---|---|---|
| H1 | Sub line interest and unused fees for the months before final close are charged to nobody ($750,606 on the sample fund), so net returns are a little high | H |
| H4 | NAV is high by lender-funded capital drawn after year 1, until the loan's next anniversary | H |
| H5 | The split of sale proceeds drops capital calls made in the two months before the sale | H |
| H6 | Portfolio stress leaves out the portfolio's acquisition and disposition fees (does not tie to Portfolio Return when they are set) | H |
| H7 | A GP co-invest loss on a portfolio of losses is in no asset, no year and not in the firm total | H |
| H8 | Income held by the waterfall is never paid when no later capital event comes | H |
| H9 | GP parties whose promote shares add to more than 100% are each paid in full | H |
| H10 | The sub line cost of the last part month is not charged | H |
| H15 | The vacancy stress's longer downtime is not read on an asset with no rent roll (or the manual is wrong) Fixed in the manual: such an asset has no downtime of its own. | H |
| H16 | The asset waterfall counts leap days from 2001 (pref off by a few hundred dollars) | H |
| B3 | A new deal's first underwriting starts at 35% NOI growth and a 4% exit cap; sample deals show IRRs of 41% to 69% (sample realism, with P6) The start is now the firm's market data for the deal's market (a plain 3% with none), with its source shown; the sample deals' own figures follow in 1.3.3.5.2. | B |
| T7 | An open bug hunt proof counted as "still failing" for any failure. Closed another way: no proof is open any more, all sixteen must pass | review |
| E2 | Benchmarking shows a net IRR of -88.7% for Model Fund I where Portfolio Return shows "n/m" Benchmarking shows "n/m" under one year, as Portfolio Return does. | E |
| E3 | Benchmarking, separate account: the public market table shows 42.6% vs 14.7% on every index (the two sides look swapped) The closing value was counted twice; the separate account now reads 14.7% against each index's own figure. | E |
| E6 | Realized promote on the joint venture: $1.40M, $0.35M and $0 on three pages An outside partner's realized promote is its share of what the waterfall has paid. The by-year and by-asset tables keep their documented convention. | E |
| E7 | GP Economics' "both GP and operator" total ($68.22M) is above Total Economics ($37.86M) The sentence uses the firm's own share of the GP side. | E |
| E10 | Distribution Analysis 2026 Q2 pays LPs $0 with LP capital outstanding Capital called during the quarter is in the split. | E (recheck) |
| E11 | Performance Attribution does not add to its total on the joint venture and the separate account A row nets a later capital call, as the total does. | E |
| E16 | Sub line "peak balance" is below today's balance The peak includes the fund expense draws; the table's total sums the rows it lists. | E |
| E17 | Operator Economics, all portfolios: 0.90% a year is below each portfolio's own figure The combined yield is the parts' yearly fees over the commitments (1.31% on the sample firm, by hand). | E |
| C3 | Debt, rate protection (two amortizing sample assets): premium on the fold differs from the schedule's total; "all-in strike 9.50%" where strike + spread is 6.41% The cap table shows the cap the deal has (typed in the asset model), not the default cap. | C (recheck) |
| C4 | Debt: loan constant and monthly payment are on the full loan, annual debt service on the drawn balance; the labels do not say so Labels now say which basis each figure is on. | C |
| C5 | Two "year 1 debt yields" (18.38% and 18.58%) and two LTVs on one page Labels now say which balance; "LTV on price" renamed "Loan ÷ cost to date". | C |
| C8 | Debt, rate cap inputs mix what is typed with the executed cap in one table An executed cap is the first cap, for its own term; the next cap is bought when it ends. | C |
| C10 | Asset Return's yearly row does not add up (construction management fees are left out of the row) The column is now "Caps, fees, other" and the row adds up. | C |
| C24 | Cash Flow: unlevered multiple quoted on a basis that differs from price + closing costs on an amortizing asset The line says the loan's own costs are left out of an all-cash basis. | C |
| A1 | Home's "Actions needed" count is 127, then 135 once the leases are read Home reads the leases again when the sample load ends. Still to be seen in the browser test of the load (T14). | A |
| B1 | The IC memo's "Portfolio impact" section does not match the Portfolio Impact page (equity $52.5M vs $39.7M, gross IRR 48.4% vs 53.7%) The memo reads the same assets as Portfolio Impact and prints the two concentration figures. | B |
| B4 | "Break-even occupancy" shows two figures on one page (95% and 152.0%) An asset on a typed NOI shows no break-even occupancy from the model. | B |
| B5 | Comps: the exit value shown before "Apply to deal" is not the one applied on a Detailed deal ($7.19M vs $7.70M) The preview uses the NOI the sale is priced on. | B |
| B13 | Impossible inputs are accepted (price 0 gives "Infinity%", price -5, LTV 150%, hold 0) No cap rate without a price; the loan is held between 0 and the price; warnings name the input. | B |
| B17 | Pipeline report "for Model Fund I" counts deals underwritten only in the joint venture Totals, closings and the effect on the portfolio count only its own deals and deals not yet underwritten. | B |
| D3 | Closing statement "Net ≈" ignores the selling costs and loan payoff typed in (the saved line is right) The form's net and the saved closing are one sum. | D |
| D12 | An offer with no price shows "—0" and Assets for Sale says "best net $-6,201,075" An offer with no price has no net and ranks last. | D |
| C6 | The lease apply screen's "Months remaining" and WALT count from today, as the Rent Roll does | C |
| D5 | A sold asset is no longer analysed on Sell/Hold | D |
| E5 | Portfolio Summary and Home take "called", the line and dry powder from the same sum as Portfolio Return (your answer 1). Model Fund I: nothing called, purchases on the line | E |
| E18 | Stress test "lowest DSCR" reads the hold year today falls in, and says which (your answer 5) | E |
| C6 | Decided (your answer 8: "Set the business plan as of acquisition close date"): the first plan stays as of the acquisition closing date, and the page now says so above its targets | C |
| A8 | A Risk Report for a past quarter reads the aged rent report as of that quarter end (your answer 2) | A |
| A9 | The leverage limit counts the loan drawn so far, so it agrees with the report's own "loans / value" line (your answer 3) | A |
| B2 | Quick prices the sale on the NOI of the year after the sale, as Detailed does: pressing "Detailed" with nothing typed no longer moves the return (your answer 4) | B |
| B6 | Going-in cap is the first year's NOI after the management fee over the price, on every page (your answer 6) | B |
| B9 | Underwriter: "Capex funded by" is gone (it moved no figure there); the flat SOFR box shows only when no forward curve is in use (your answer 7) | B |
| D10 | Sell/Hold "Term (yrs)" is gone: it moved no figure (your answer 7) | D |
| D15 | An approval on the deal's or the sale's workflow marks the calendar's IC approval done (your answer 9) | D |
| D20 | Sell/Hold "Change each hold by" counts from what is showing and keeps a refinance decision (your answer 10) | D |
| W1 | Portfolio Summary read 9 of Model Fund I's 12 assets: line $42.04M and dry powder $57.96M against Portfolio Return's figures. Both read the same 12 | review of 1.3.3.5.1 |
| W2 | The credit line's peak balance missed a draw made inside a quarter | review of 1.3.3.5.1 |
| W3 | The Pipeline report's sentence, stage table and totals counted another portfolio's deals | review of 1.3.3.5.1 |
| W4 | Asset Summary loan sizing room "+467999900.0%" | review of 1.3.3.5.1 |
| W5 | A past quarter's credit report included records dated after the quarter end | bug hunt of 1.3.3.5.1 |
| W6 | The calendar's IC approval was marked done on one yes of two, after "Not approved", or after a reopened approval; not shown on a line with no date; Home still said "Due now" | bug hunt and reviewers of 1.3.3.5.1 |
| W7 | Sell/Hold "Change each hold by" turned "Sell now" into a hold; 1.5 years left every multiple blank; the "Adjusted" note stayed after a later change | bug hunt and reviewers of 1.3.3.5.1 |
| W8 | Track Record "UW IRR" and "UW multiple" for a sale closed with no saved baseline were a one-year hold (-48.2%, 0.52x against 34.0%, 3.09x) | reviewers of 1.3.3.5.1 |
| W9 | A capital row with no date or amount counted as entered; a stress on an asset with no purchase date used the wrong hold year | bug hunt of 1.3.3.5.1 |
| W10 | The four sample venture assets lacked the new sale-pricing setting in a firm upgraded from an older sample (sample data version 34) | GitHub's upgrade tests |
| W11 | Second review of the fixes above: an evening assessment hidden until the next day; a flag cleared after a past quarter not shown as open then; the line peak on a purchase day; Portfolio Summary's PDF and Excel not footing; a deal in no portfolio in nobody's Pipeline totals; Home "Past Due" for an approved deal not yet on the calendar; an approved date that could not be unticked with no word why; re-closing a sale storing a one-year underwriting; "+-9.1% room"; a test pinned to sample version 33 | second review of 1.3.3.5.1 |
| W12 | Third review: loan sizing read "9.1% over this test" where the loan was 10.0% over; Track Record's note on UW said the opposite of the page; four fixes of the second review had no test that fails without them (proof W2, `tests/e2e/approved13351.e2e.cjs`) | third review of 1.3.3.5.1 |

## Fixed in 1.3.3.5.2

Each has a proof in `tests/node/figures13352` (run by `tests/node/investigated13352.test.cjs`) that failed before the fix, unless it says otherwise.

| # | What | How |
|---|---|---|
| S1 | A new firm gets market data, valuations, business plans, prospects, photos and comps only when "Load Model Fund I" is pressed; the automatic load does not add them (the "no manual loading" rule) | The automatic load adds what only the "Load Model Fund I" button added: market data, valuations, business plans with actuals, prospects, jobs, photos, comps and the three pipeline deals, each only where the firm has none. Checked on what is saved (`tests/e2e/sampleUpgrade13352.e2e.cjs`) |
| S7 | The made-up sample market data service has no NOI growth series, so a firm using only the sample shows the plain 3% start; add the series (with its load step) so the market-data start is seen on the sample firm | The made-up data service holds a yearly NOI growth series per sample market |
| B3b | Left from B3: a new deal still starts at a 4% exit cap (to be read from the firm's market data cap rates), and the sample deals carry NOI growth of 20% to 35% a year, so they show IRRs of 41% to 69% | A new deal's exit cap starts from the firm's uploaded cap rates for its market, with the source under the field. The sample deals' own growth figures go with the sample market data release (below, B3c) |
| A10 | Sample sale dates are out of order | A sample sale starts the day of its first document; its listing date and tour follow |
| A12 | "Example Crossroads Logistics" is in the underwriting list twice (also on the live firm) | Portfolio Impact lists a deal once per portfolio, with the underwriting made there |
| A11 | Asset lists disagree on how many assets a portfolio has (saved deals counted on some pages, not others) | One rule for a portfolio's assets (`lib/portfolioAssets.js`); every page counts the same |
| A14 | Pipeline deals are labelled "(portfolio)" in a list | Reads "(pipeline deal)" |
| A15 | Internal tags show as document names ("[fact:phase2] ...", "[sale:sample-sale-2] BOV: ...") | The filing tag is not shown in a document's name |
| A16 | "Filed from" is blank for GP agreements | "Filed from" is filled for a GP partner's agreement |
| E21 | Replaying 2008 on Model Fund I improves the return (no vacancy or exit cap history for 2008 in the sample market data) | The made-up history has a 2008 to 2010 downturn; each market factor of the replay now hurts |
| E2b | Model Fund I has no peer row for its vintage, so Benchmarking shows no quartile | Sample peer rows for the 2025 and 2026 vintages |
| C1 | Business plans missing on Model Fund I assets | Plans come with the automatic load (S1) |
| D6 | Choosing a "saved snapshot" in the asset list quietly adds it to the portfolio | A saved snapshot is an asset of its portfolio whether open or not; opening it changes no total |
| D16 | Disposition Candidates and Track Record empty, taxes "no budget" on the sample fund | With S1: taxes show the plan's budget; candidates and the track record are filled |
| S8 | The sample firm has no closed or withdrawn sale, so "Include closed and withdrawn" on Assets for Sale and Offers shows nothing | One withdrawn sale on Airport Flex Park (an unsolicited offer at the price paid), from the asset's own valuation and price |
| E30 | Model Fund I's line of credit peaks at $39.71M with no entered capital record and $42.04M with the sample one (fund expenses drawn on the line are added). Both are worked; the sample should carry one figure | One figure: the sample capital record is rebuilt from the assets as they are |
| E31 | On the loaded sample firm, Portfolio Summary says "Called $0" at the top and "LP capital called, actual $7.89M" in its plan table (Portfolio Return's TVPI tile says $7.89M called too). Found in the browser, 12/4: the test scenario buys two assets a quarter ear | The capital record covers the test scenario's assets, rebuilt when the scenario loads or is cleared |
| E32 | Sample data: the two smaller sample portfolios have called more than their commitments. Sample Industrial Venture I: purchases $72.20M + later asset calls $9.38M + fund expense calls $1.24M = $82.81M called on $80M (dry powder -$2.81M); Sample Separate Account | Your answer: commitments $85M and $30M; the two sample agreements regenerated; "called is never above commitments" is in the proofs. Still true and listed below (E32b): the separate account's later calls |
| E33 | Answered 12/4 ("I agree with you"): an untagged call counts against the untagged purchases first, in 1.3.3.5.2; the cash-based dry powder and "liquidity available now" come with 1.3.8 Treasury (plan, "Dry powder, agreed 12/4"). The question was: With capital c | Built as answered: an untagged call, and a repayment entered, count against the untagged purchases first |
| E34 | The Pipeline report and Portfolio Impact work dry powder their own way (commitments less purchase equity, sold assets included): Model Fund I $60.29M against Portfolio Summary's $57.96M; the joint venture $7.80M against -$2.82M (lib/pipelineReport.js:91, lib/f | One dry powder figure on Portfolio Summary, Portfolio Return, the Pipeline report and Portfolio Impact |
| E35 | With no capital record entered, the credit line and dry powder leave out the fund expenses the model drew on the line ($39.71M and $60.29M, against $42.04M and $57.96M with the sample record): the cause of E30 (lib/fundPlan.js fundCapital, model branch; compon | With no capital record the line and dry powder include the fund expenses drawn on the line |
| E36 | Rent Roll "Mo. Left": typing 10 can show 11 (the months are rounded once to store and once to show), when today's day of the month is about 15 from the purchase day (lib/leases.js:52) | The months typed are the months shown |
| E38 | Sample business plans: the WALT target is lowered to today's actual (lib/samplePlans.js:92), so it is not "as of the closing date" as the page now says (Airport Flex Park shows 0.8 yrs; counted from closing it is 1.6). A plan a person makes is seeded as of clo | Your answer: the target stays as set at closing and is compared less the time since closing, never below 0 (the business plan, Home, the asset report) |
| E39 | Opening a saved snapshot from the asset list changes the portfolio's NAV with nothing edited ($35.98M to $36.10M on Eastside; the counter goes from "12 assets, 3 saved snapshots" to "13 assets, 2 saved snapshots") | With D6 |
| E40 | Asset Business Plan, Budget vs. plan vs. actual: "Cash flow" is not NOI less the two lines above it (Airport $68,157 shown, $72,009 by the lines): the construction management fee has no line, and "TI, leasing and capital" holds the replacement rate caps | Four lines added below NOI so cash flow is NOI less the lines shown; rate caps are under financing |
| E41 | Asset Business Plan market check compares the average of the renewal targets with market rent ("Target lease-up rent $20.85 against $38.49, -45.8% Below market"; the one lease-up target is $39.64), and disagrees with Valuation's market check on the same asset | The market check uses the plan's lease-up rows only |
| E43 | Sample plans: milestones are "done" for leases never signed (Airport "Renew unit 001/002/003 done", "Lease unit 012 done" with 012 vacant); Active Leasing says 012 is vacant "since 8/29/2026" though it was vacant at purchase | A milestone is done only for a lease signed; "vacant since" is no later than the purchase |
| E45 | Current Leases: sample leases read "Not linked to a rent roll unit" though the tenant is on the rent roll at that unit; "Apply to rent roll" opens on "+ New unit" | Each sample lease is linked to the unit its abstract names |
| E46 | Debt: LTC is labelled "Loan / (purchase price + closing costs)" and worked with the capex in (Route 9 58.0% shown, 62.5% by the label); "Not applied yet: the loan agreement" beside "sized by Loan agreement"; the effective rate range ignores the cap in year 2 ( | The LTC label says the cost it uses; the rate range uses each year's cap; one basis for the loan constant. The "Not applied yet" line now says the documents are in the Document Library and not on the asset (C9) |
| E47 | Quarter-end sub line balance on NAV, Cash flows and Distribution Analysis leaves out the fee and interest draws ($30.90M against the capital record's $32.56M at 9/30/2026); LP NAV is worked on $32.56M and labelled "after $30.90M sub line" | The quarter-end line balance includes the expense draws on all three pages |
| E48 | The quarter list of the Risk Report and Performance Report offers quarters before the first purchase (2025 Q2 to Q4) and shows 2026 Q3's figures under them | The quarter list starts at the first purchase |
| E49 | "By year" tables put a full first hold year in 2026 and nothing in 2030 (Plan vs. actual fund NOI 2026 $8.01M; Total Economics property management 2026 $0.46M against $0.16M to date); Portfolio Return's calendar years are right | A hold year is shared between the calendar years it crosses, by days |
| E8 | "By year" tables put a full first year in the purchase year and nothing in the last year Found: a whole hold year is put in the calendar year it starts. The fix moves saved plans, so it goes with the sample load step in 1.3.3.5.2. | With E49 |
| C11 | Business plan budget (joint venture): the plan column does not add to its cash flow ($5,613) Found: fees below NOI are in no line. Saved sample budgets need a load step, so with 1.3.3.5.2. | With E40 |
| E50 | Performance Report: "Net LP IRR -97.0%" and "Gross IRR -24.1%" where NAV says "n/m" for the same quarter; the issued line reads "NAV $0"; leverage 60.3% in its limits table and 59.6% in its debt section | "n/m" under a year on the Performance Report; the limits table is as of the quarter end; the issued line reads "LP NAV n/m" |
| A7 | An issued report's line reads "NAV $0" beside "LP NAV $4.45M" Found: the issued sample report covers 9 of the fund's 12 assets. With 1.3.3.5.2 (the sample firm ties out). | With E50: the issued line is the LP NAV and reads "n/m" while no LP capital is called |
| E51 | Plan vs. actual "Forecast" (net LP 30.3%, 2.19x) differs from Portfolio Return and GP Economics (28.0%, 2.21x) without saying it is the model-only forecast | The page says the forecast is the model alone |
| E52 | GP Partners, All portfolios: "Unfunded $2.38M" where committed less invested is $2.01M; two partners invested above their commitment; "No agreement yet" beside "1 checked" | Unfunded is committed less invested ($16.50M less $13.49M = $3.01M on the full sample firm); "No agreement yet" only with no agreement |
| E55 | A closed sale does not tie between Track Record and the asset's Cash Flow and Asset Return: Route 9 reads (27.3%), 0.76x, loss $1,406,921 on Track Record (right by hand) and (25.9%), 0.74x, loss $1,535,684 on Cash Flow, which pays off the whole loan instead of | Your answer (the hold runs to the sale date): one calculation for a closed whole sale on Cash Flow, Asset Return and Track Record (the sold sample asset: 21.8%, 2.22x on each) |
| E56 | Underwriter, Detailed: "All-in basis per SF" adds the Quick Capex box ($800,000) instead of the capital plan ($455,000): Canyon Flex shows $224 / SF, should be $214 | All-in basis uses the capital plan |
| E57 | Detailed Summary "By year" does not foot: rent + recoveries less expenses is above the NOI shown by $5,865, $9,976 and $19,348 in years 2 to 4 (no vacancy column). Two figures both labelled "Yr 1 NOI" in one fold (before and after the management fee) | A general vacancy column; the row foots |
| E59 | Model Fund I asset count: Home 12, the IC memo's portfolio impact "9 to 10", Market Data "9 of 9 assets tagged", Sell/Hold 12 (the three assets with a sale in process are left out on some pages, unsaid). The Pipeline report's "equity needed" for Model Fund I i | With A11. The NAV table still says "9 assets" at 9/30/2026 for a 12-asset portfolio because three were bought after that date |
| E60 | Break-even occupancy: the Exit sub-tab says 61%, the "Loan and equity figures" fold says it needs the rent roll. Sell/Hold "Occupancy 92.3%" for Route 9 against a rent roll 87.6% let | Sell/Hold shows the rent roll's occupancy; the Underwriter's two break-even figures agree |
| E63 | Closing Calendar: List and Month views do not show Done; Month entries are cut so the deal cannot be told. A stage change on Pipeline overwrites a typed probability | A typed probability is kept; List and Month show Done and the deal's name |
| D26b (part) | Sample details: every buyer a "Private investor", wrong counties in parcel notes, a $180,000 roof job against a $10,800 finding | Buyer types are read from the buyer's name; the sample sales are "Opportunistic" |
| E53 (part) | Stress Testing, Portfolio impact: base DSCR is blank for every asset; a cash yield that rose is printed in red; "-0.0 points". Distribution Analysis: proposes $104,124 to LPs with fund cash $1.92M under its minimum, a different minimum from Portfolio Return ($ | Stress, Portfolio impact: base DSCR shown, colour by direction, no "-0.0" |
| E58 (part) | Portfolio Impact lists Crossroads twice under one label with different results; "$-12.02M" dry powder with "No new limit breaches" and no warning; "vs. owned assets only" changed nothing on two candidates | Crossroads is listed once |
| E61 (part) | Offers and Track Record annualise an IRR for a hold under a year; Sell/Hold shows "n/m" for the same assets. Sell/Hold's fund table shows net IRR above gross with no explanation | Offers, Track Record and Sell/Hold read "n/m" under a year; Sell/Hold says why net can be above gross |
| E62 (part) | Sample sales: all three lose money with the reason "Business plan complete" (Route 9 under contract at $13.15M, below its $14.00M basis and its $16.55M value); sample REIT and fund buyers typed "Private investor"; Ironworks has no workflow though the manual sa | Reasons and buyer types fixed (D26b) |
| C9 | Debt says "Not applied yet: the loan agreement" beside "sized by Loan agreement" | With E46: the line says where the documents are and that the terms on the page are the asset's own |
| W13 | Found on the pages of the full sample firm before the review: "1 assets" beside Portfolio Return and "1 of the 1 loans" on a one-asset portfolio, "1 of 1 assets tagged" on Market Data, an issued report line "NAV $0"; a firm at 1.3.3.5.1 kept its sample sales' old listing date and tour after the load | Fixed; a count of one in the plural now fails the every-page walk (`tests/e2e/fullFirm.cjs`) |
| R1 | Review round (nine reviewers, 12/4): the sold asset's last year (15 days) was counted as a whole year on Distribution Analysis, GP Economics (its 2026 row), Fund Plan's NOI by year and the business plan's June 2026 budget ($18,564 against $452,041 actual); the asset waterfall worked a sold asset's LP, GP and project IRRs on whole years (Asset Return beside Track Record's 21.8%); a sale under a year was found by hold years, not dates; Track Record's "vs. last valuation" took a mark after the sale (+6.1%, now +8.5%) | Every one of them reads the sale date (`exitDate`), the waterfall takes the cash flows' dates. Proof R1 (29 checks, 18 failed before) |
| R2 | Capital Activity: with no call or draw entered, the record's running called, line and dry powder columns disagreed with the card above them | The running columns show "—" and a note says the card's figures are the model's (`tests/e2e/review13352.e2e.cjs`) |
| R3 | Rent Roll's Leased and Occupancy tiles counted leases that had not started or had ended (Foundry 76% against Sell/Hold's 74%) | The tiles count the rent roll as of today, as Sell/Hold does; checked page against page on four assets (`tests/e2e/review13352.e2e.cjs`) |
| R16 | Found by the second upgrade test: on a firm that pressed "Load Model Fund I" before 1.3.3.5.2, the three sample pipeline underwritings and the Portfolio Impact scenario kept the old 4.00% exit cap (the sample's is 5.00%) | A version 35 step moves them to 5.00%, only where still 4.00%; checked on what is saved (`tests/e2e/sampleUpgrade13352b.e2e.cjs`) |
| R4 | The manual's sample asset table still gave the figures from before this release (Gateway 23.6% against 20.2%, Summit 18.8%, Foundry −15.3%) | Updated to what the pages show (21.8% against 19.0%, 18.1%, −11.9% and 74%) |

## Fixed in 1.3.3.5.2.1

Each has a proof in `tests/node/endedLeases133521.test.cjs` (E44, R14, R19) or `tests/node/saveBrake133521.test.cjs` (R17), each seen to fail with its fix taken out, and the load's records are checked on what is saved (`tests/e2e/sampleUpgrade13352b.e2e.cjs`).

| # | What | How |
|---|---|---|
| E44 | Rent Roll: a lease that has ended with none recorded after it still counts as leased and occupied with no label (Airport "Leased 11 of 12"); a fold header gives a "next" date that has passed | A lease that ended with nothing recorded leaves the unit vacant from the next day on every page that reads the rent roll today (`lib/leaseHistory.js` unitToday); a lease with no term never ends. The sample firm records what happened to each lease ended by 11/27/2026 (`lib/sampleEndedLeases.js`, version 36: three renewals, one new tenant, one move-out on Model Fund I). The fold header's passed "next" date was fixed in 1.3.3.5.2. |
| R14 | Found by the second upgrade test: "Load Model Fund I" pressed on a firm the automatic load has already brought to this version builds the sample plans before the asset's document terms (loan amount, capital projects), and freezes the fund-level sample records from them: on that path the fund plan gives Airport Flex Park 4.2% (32.6% on your firm), Portfolio Impact's fund alone a net LP IRR of −9.5% (31.0%), the sample distribution proposal $14,538 ($52,369); one plan budget's debt service $276,588 against $261,739. Wrong figures on the button path only: a firm like yours is upgraded, and the upgrade builds them from the finished asset. With N9 | Both paths build the sample plan with one function on the finished asset (`lib/samplePlans.js` sampleFundPlanFor): the button at the end of the build, the load in version 36. The closing budget is the model at closing; the plan's capital carries no spent of its own (the construction invoices). The button also makes the sample's own fund records again from the assets it rebuilds (fund plan, issued report, the Custom Report's filed run, Portfolio Impact, distribution proposal, capital record), as the upgrade does; the upgrade test's allowance for this difference is taken out, so the two paths must now agree record for record |
| R17 | Found on the live firm 12/4 (read only, at the user's question about database CPU): a save of the firm's settings was refused about 127 times a second from 12/3 1:30am Pacific to 12/4 5:59am Pacific. **The cause (found 12/4 6am):** `save_records` refused the stale save with code 40001, which the API layer (PostgREST) takes as a serialization failure and retries without end, inside Supabase, with no browser involved; it moved to another connection when its own was closed. **Stopped 12/4 5:59am Pacific** by the user's run of a script that gives the refusal code PT409 (HTTP 409, not retried). Owed in 1.3.3.5.2.1: that script saved in `supabase/`, a test that no save function refuses with a retried code, the app's brake on saves that keep failing (a second guard), and the app's conflict check reading PT409 too | A stale save is refused with PT409 (not retried) in every save function and the app's conflict check, and the app brakes repeated refusals (`lib/records.js`). The space the loop left: `supabase/release_1_3_3_5_2_1_vacuum.sql`, optional, for the user to run. |
| R19 | Follow-up review (N2-5, 12/4): the joint venture's two sample pipeline underwritings (Ironworks, Prairie) still have a 4.00% exit cap (24.0% and 26.9% IRRs); the version 35 step only reaches the ones named sample-uw-. A first fix (the step also reaching Screen's underwritings of sample rows) was taken out 12/4: the upgrade test found it moved an upgraded firm to 5.00% while a fresh firm's Screen underwriting stays at 4.00%; both paths need the same figure | A new firm's Screen underwritings of the sample pipeline deals start on 5.00% (`lib/sampleVentures.js`), and an upgraded firm's are moved to 5.00% (`lib/samplePipelineUw.js`): both paths give the same figure. |

## Not a fault

| # | What | Why |
|---|---|---|
| C2 | The sample lease for a tenant does not tie to the rent roll (Blue Mesa Fulfillment: abstract ends 4/30/2027 at $17.94; rent roll ends 6/27/2029 at $42.07) | Seen only on the cut-down test firm: on the real sample the abstract and the rent roll agree (proof E45 reads both) |
| C15 | The manual's mark-to-market figures for the sample rent rolls (86–195%) do not match the screen (+34.0%) | Seen only on the cut-down test firm: the figures match the manual on the real sample |

## Open: left from 1.3.3.5.2

| # | What | Closes in |
|---|---|---|
| D26c | Sample details left from D26b: wrong counties in parcel notes; a $180,000 roof job against a $10,800 finding | the sample market data release |
| E53b | Left from E53, Distribution Analysis: the sample proposal for a quarter ($52,369 on the full sample firm) differs from what the page now proposes for it ($109,604); the fund cash minimum differs from Portfolio Return's | 1.3.3.5.3 |
| E58b | Left from E58, Portfolio Impact: negative dry powder with "No new limit breaches" and no warning; "vs. owned assets only" changed nothing on two candidates | 1.3.3.5.3 |
| E61b | Left from E61 (found by the sales fix): Cash Flow, Asset Return, the sale memo, the dispositions PDF, the chat and report parts still annualise or dash an IRR under a year; Cash Flow's unlevered IRR is yearly for a sold part year | the model validation release |
| E62b | Left from E62: Ironworks has no workflow though the manual says each sample purchase has one (price: D1) | 1.3.3.5.3 |
| E37 | Suspected, not reproduced: on a quarter end that is a purchase anniversary, the loan drawn so far misses the month-12 holdback draw by a day (lib/valuations.js:187, lib/fundLimits.js:58; sample asset 1 on 1/30/2027: $4,574,000, a day later $4,630,000) | the model validation release |
| E42 | Valuation: unrealized gain against cost uses the whole capex budget on one asset and none on another (Route 9 cost $13.50M with "Spent $546,000 of $1,000,000"; Airport $7.20M with $129,500 spent); the notes say "price + capex budget", the manual "budget spent by the quarter end" | the model validation release (your answer: cost basis is capital actually paid) |
| E54 | Wording, format and phone items from the two reviewers: an internal tag "[sale:sample-sale-2]" in critical dates; "$462,412.09 | 1.3.3.5.3 |
| E64 | Wording, format and layout from the last two reviewers: losses as "$-1,406,921" on Track Record; "$6.85M" shown as "$6.8M" in three places; the sale memo says "No comparable sales on file" beside 6 comps; one BOV with two unlabelled cap rates; "If accepted:" names the best offer after another is selected; Market Data's blank "(9 rows)" item, a duplicate line and an unrounded difference; "under contract (psa)", "loi" and "2027-01-21" in the Pipeline report; stale "left panel", "Debt below" and "market view below" wording; Offers and Pipeline answer columns off the screen at 1280; phone: Portfolio Impact shows nothing, a minus sign wraps on the Underwriter | 1.3.3.5.3 |
| E65 | Suspected by the second review, not reproduced: the first completed approval step of any workflow on a deal counts as its IC approval (a custom approval, or the preliminary vote before the final one); the credit line's peak after an expense repayment is low by the interest folded in at each repayment (small); the manual's sample sale reads "23.6% IRR against 20.2% underwritten" where the app gives 21.8% against 19.0% | the model validation release |
| E66 | The chat's calendar does not know a date ticked Done or an approval given on a workflow (`lib/chatTools.js` calls the calendar with neither), so it can say "not done" beside a page that says done | 1.3.3.5.3 |
| E67 | Home's "Completed" for an approval given on a workflow does not say it is undone on the workflow (the calendar does); a sale closed after a sale date was typed on the model keeps no underwriting for Track Record; a hand-entered line draw for a fund expense can be counted twice in the line's peak | the model validation release |
| E68 | Track Record's note on "UW" is not true for a part sale: nothing is kept at the closing of a part sale, so its UW is read from the baseline or the model as they are today and moves when the model is edited after the sale. To settle with the part-sale rule. Also: a loan $1 over a test reads "0.0% over this test"; Home's "approved on the workflow" words have no browser check | with the part-sale rule (its own item, designed with you) |
| B23 | No sample acquisition documents, comps or submarket on the five pipeline deals | the sample market data release |
| D1 | Sample sales are priced at about half the app's own value (Route 9: value now $25.92M, contract $13.15M; the memo asks to approve a loss) | the sample market data release (your answer 12/4: later) |
| D5 | A sold asset is no longer analysed on Sell/Hold | with the part-sale rule |
| B21 | A deal covering its debt 1.75x is told "Equity must fund shortfalls" (the default construction management fee is 1.5% of value every year) Found: the start is 1.5% of price every year. With B3b in 1.3.3.5.2. | the model validation release |
| D2 | Track Record: "UW IRR 150.8% · UW multiple 2.51x" for a whole sale that Offers showed as underwritten at 47.5% and 4.06x. Found: closing a sale cuts the hold and the underwriting is then re-run on the cut hold. The fix keeps the planned hold on the asset, which the sold sample asset needs through a load step, so it goes with 1.3.3.5.2 (a first try in 1.3.3.5.1 left an upgraded firm one field short and was taken out) | the model validation release (not re-seen in this release; E55 changed how a closing sets the hold) |
| D4 | Loan payoff on a sale is below the loan on Debt and rises with the closing date (to confirm: the holdback being drawn) Found: the rise is the holdback being drawn (right); the balance between anniversaries is a straight line where Debt draws monthly ($117k apart). The fix moves the sample sale documents, so with 1.3.3.5.2. | the model validation release |
| E15 | Plan vs. actual quotes "model only" returns where Portfolio Return quotes returns with actual calls Found: two honest bases; wording only, in 1.3.3.5.3. | 1.3.3.5.3 |
| B15 | Rate cap wording contradicts the yearly rates (strike 3.91%, year 2 uncapped at 6.08%) Found: the figures are right; wording only, in 1.3.3.5.3. | 1.3.3.5.3 |
| MV1 | Model validation (the standing rule of 12/4): an inventory of each model (returns, the promote, debt, NAV and capital accounts, stress) against the rule's list, then the missing tests, with answers worked outside the app | right after 1.3.3.5.2 |
| B3c | Left from B3b: the sample pipeline deals carry NOI growth of 20% to 35% a year, so they show IRRs of 41% to 69% | the sample market data release |
| E32b | The separate account's and joint venture's later capital calls in the first year look high ($9.38M on the joint venture); to check against the assets' capital plans | the model validation release |
| N1 | Dry powder: "Uncommitted capital" and "Dry powder at IP end" differ by whether a capital record is entered ($57.96M / $57.96M with one, $60.29M / $54.40M without). Your answer 12/4: one figure, the record first | 1.3.3.5.3 |
| N2 | TI funding reads the sub line room from the purchases' draws only (`lib/tiFunding.js`); the chat does not pass the under-a-year note for an IRR | the model validation release |
| N3 | The sample pipeline has the joint venture under contract for $52.5M with $2M of dry powder | the sample market data release |
| N4 | A10 leftover: sample offers are dated 4 to 16 days after a broker opinion that says 8 to 10 weeks | the sample market data release |
| N5 | Portfolio Debt's cushion uses the model's occupancy, not the rent roll's (as Sell/Hold did before E60) | the model validation release |
| N6 | Sample loan and cap documents read "abstracted" while their terms are applied with no link to the document (the Debt page's line now says so in words; the status itself is still to fix) | 1.3.3.5.3 |
| N7 | Months held are floored: 1/30 to 9/30/2026 is 7.98 months, counted as 7, so Airport's month-8 capital draw is not in the 9/30 cost; with E42 | the model validation release |
| N8 | The Debt sub-tab of the Underwriter has no project list; "inputs on the left" wording (with B18); the Pipeline report prints "psa" and ISO dates (with E64) | 1.3.3.5.3 |
| N9 | A sample plan's stored budget is built before the document terms are applied (debt service $276,588 in the budget, $261,739 in the model on one asset) | the model validation release |
| N10 | A firm at sample version 17 to 34 that never pressed "Load Model Fund I" gets the sample prospects but no credit screening on them | the sample market data release |
| N11 | The part sale of an asset: seven questions (the loan, the basis, the units, the budget, the valuations, the frozen share, the cash). Your answer 12/4: later, as its own item | its own item, designed with you |
| N12 | Stress Testing tiles are still coloured by a fixed level (the per-asset table is by direction since E53) | 1.3.3.5.3 |
| R5 | Review, accounting (AC1, C3): Fund NAV leaves out the credit line and the fund's cash (Model Fund I 9/30: $36.11M against −$5.02M by the books; the joint venture at 6/30 leaves out $48.37M of sale cash); LP NAV $98.71M above Fund NAV $63.17M | 1.3.3.5.3 |
| R6 | Review, accounting: the asset waterfall uses the asset's own terms, not the portfolio's (AC3, F3); "LP called %" is on two bases, 87.9% and 97.7% (AC4); GP Partners' unfunded counts equity bought, not capital called ($2.38M against $5.00M, with E42) (AC5); the joint venture's $3.40M of LP distributions are not in its capital record (AC8); Distribution Analysis cash and reserve (AC9); rate caps carried at $0 (AC11); the roll-forward's "change in value" is a plug (AC13); cost basis leaves out closing costs ($4.05M Model Fund I, $3.96M joint venture, $2.02M separate account; with E42) | the model validation release |
| R7 | Review, financial: an interest rate stress moves nothing on a capped floating loan (Airport +200bp reads 31.9%, worked 29.8%) (F1); an untagged $10M call on the joint venture raises its dry powder from $2.09M to $12.80M (F4); Lakeshore's Cash Flow year 3 is out by the $301,000 refinance proceeds, which have no row (F5); sold Gateway still shows a fair value and an unrealized gain (F7); part-year ratios (debt yield 0.7%, average cash on cash), the year-5 cap, renewal strikes, gross IRR two ways (12.2% and 12.1%), the gross multiple netting later calls (F8 to F12) | the model validation release |
| R8 | Review, bug hunt on cases the sample does not have: $0 closing costs or payoff are ignored (B5); a refinance in the sale year is dropped (B6); Asset Return works an IRR for a sale under a year (B7); a future-dated tagged call drops its purchase (B10); a hand-entered expense draw is counted twice (B11); B13, B14 | the model validation release |
| R9 | Review, walk-throughs: Crossroads counted twice in Portfolio Impact's combined equity (+$54.78M against about $49.70M) and twice in the Reports "Pre-acquisition check" picker (A1, C5); the joint venture's asset count 2 or 3 by page, All portfolios 15 or 16 (A2, the sold asset); Portfolio Debt 9 loans against 12 elsewhere and LTV 59.3%, 59.6%, 59.94% (C4); Distribution Analysis' trailing distributions leave out the 7/15/2026 $48.37M (C2) | 1.3.3.5.3 |
| R10 | Review, wording and layout: phone calendar Month entries without the deal's name and the header counts (A3, A4); Add deal has no market field and a changed submarket does not re-seed (A5); "-0.0" (C7); "n/a" beside "n/m" (C8, D6); "Stressed IRR —" at zero stress (C9); "(0 months left)" (C10); $0.01M rounding on GP Partners (C11); Gateway "5-yr hold" for a 4.0-year hold (D8); sample sale dates out of order and Route 9's DD 31 days (D4); "closing 11/27/2026" on offers with no contract (D5); phone Track Record cards overlap (D7); $1 between the budget and Cash Flow, the market rent tile +113% beside a unit −21%, the covenant "loan ÷ cost to date" without closing costs (walk B3, B5, B7); "to the 18% IRR hurdle" beside a 21.8% project IRR; the Excel export of the capital record still works running dry powder from the record alone | 1.3.3.5.3 |
| R11 | Review, pictures P1 to P14: two opening sentences, the "How this works" link's place, export button order, pills that wrap, empty-state patterns, Treasury "not built yet", mixed money formats on Rent Roll cards, phone boxes that look editable and "Sorry – that task is only allowed on a computer", phone tables cut off, All portfolios opening on Model Fund I with no notice | 1.3.3.5.3 |
| R12 | Review, tests: lease links (`unit_ids`) not checked on what is saved in `sampleSync` (T4); loosened checks to tighten (calendar122 needs a numeric or n/m case, figures13351's band 2.6 to 3.0, a phase-I self-compare, comps1217 and data1214 regexes that still accept the old version) (T7); a stale header and control (T8); the reasons for the LEFTOVER list (T9); the scan's plural list with a node test of its pattern (T10) | the model validation release |
| R15 | The detailed sample underwriting (Example Canyon Flex) on a firm that pressed "Load Model Fund I" at 1.3.3.5.1 keeps that version's inputs (NOI $466,000, capex $800,000; this version makes $442,564 and $455,000) | the sample market data release |
| R18 | Follow-up review (N2-2, 12/4): budget against actual compares unlike periods when the actuals run past the closing budget (the sold asset's budget ends May 2026, its June actual is counted against no budget: year to date +25.5% against +3.3% like for like; the venture's NOI vs budget −7.2% against −11.6%) | 1.3.3.5.3 |
| R20 | Follow-up review (P2, 12/4): pictures and wording: the hold read "4.0 yr" on Track Record and "5-yr hold" on Asset Summary and Cash Flow, and the 15-day Year 5 column is not marked as a part year; on a phone the Closing Calendar's Done tick refuses though the manual allows it, Month entries are cut and carry no deal name, the Rent Roll's leases table hides its last columns; a sold asset's rent roll is counted as of today, not its sale date; Track Record is cramped at computer width; the calendar's scope and view buttons run together | 1.3.3.5.3 |
| R21 | Owner decision (found building E44, 12/4): a lease ended with nothing recorded shows the unit vacant on the rent roll, while the cash flow model's months after the end still use the rollover assumptions (renewal probability, downtime, market rent). Either keep it (the model is a forecast until something is recorded) or model the unit vacant too until a lease is recorded | the debrief (a business rule for the user) |
| R22 | To check in the review round: the sample asset's market rent differs by where it is read. In the app it comes from the firm's market data (Airport Flex Park about $24.77 a foot on the 7/31/2026 renewal, against $17.74 to $18.20 in place); without market data (the node tests, the sample documents) it is the plain default of $39.64, which more than doubles the rent. The sample renewals of 1.3.3.5.2.1 and the model's rollover both use the asset's market rent as read | 1.3.3.5.2.1's review round decides: sample data or a defect |
| R23 | Distribution Analysis's projected cash for a quarter is the hold year's operating cash shared by days (`lib/fundTimeline.js` assetQuarterlyEvents), so an event after the quarter end moves it (Harbor Light's 10/30/2026 move-out moved its 9/30/2026 projected cash, $25,885.73 to $22,030.96) | the model validation release |
| R13 | Owner decisions from the accounting and financial reviews (each a choice between accepted methods): the fee basis and who bears it; no fee for a part quarter; the multiple netting a shortfall year; the leverage limit leaving out the sub line; where budget lines below NOI are classed; and the financial reviewer's nine conventions | your answers |

## Open: consistency and wording (1.3.3.5.3)

| # | What | Found by |
|---|---|---|
| K1 | Dates in six formats ("1/30/2026", "2029-01-30", "09/30/2026", "1/30/26", "April 30, 2027", "(2026-11-21)") | A17, C20 |
| K2 | Negative money two ways: "($1,500)" and "−$175,647" | Claude |
| K3 | Number formats on the business plan ("91.67 %", "39.89 $/SF", "SOFR + 2%") | C22 |
| K4 | Two opening sentences under the heading on some pages, one on others | A19, E29 |
| K5 | "the fund" used for a joint venture and a separate account | E29 |
| K6 | Export file names: some carry the portfolio's name, some do not | E29 |
| A3 | Reports: an earlier quarter still shows 2026 Q3 | A |
| A4 | New asset: "Done" saves an "Unnamed deal"; there is no Cancel | A |
| A20 | Setup: the hover box stays open | A |
| A21 | "now 100000000" with no commas | A |
| A22 | "Developer" and "Admin" used for the same thing | A |
| C13 | Valuation: tapping a method to read its working makes it the asset's method, with no way back | C |
| C14 | Valuation says "Appraisals 0 done" while two appraisals wait in the fold below | C |
| C16 | Active Leasing opens on all assets while its first line names one asset | C |
| C17 | Debt labels that do not match their figures (LTC, covenant occupancy 98.1% vs rent roll 92%) | C |
| C19 | Cash Flow's statement starts at one expense line and NOI: no revenue or expense lines to check NOI | C |
| C23 | "Occupancy 88% · Vacancy 13%" (rounding adds to 101%) | C |
| C25 | Valuation: value − loans ≠ NAV on the top row (reserves are only in the small print) | C |
| C27 | Phone: Rent Roll and Debt rate cap fields look and act editable | C27, E30 |
| E9 | Distribution Analysis proposes more than the cash it projects (one asset's overdraft is floored at $0) | E |
| E12 | Net cash yield above gross with no note | E |
| E13 | Waterfall "LP yield (ann.)" of 22,353.9% | E |
| E14 | Waterfall rows cannot be added across (GP capital in "return of capital"; GP profit in no column) | E |
| E19 | Portfolio Debt: original and current loan amounts on one page with no labels | E |
| E20 | Stress, portfolio impact fold: DSCR column shows no base and no change | E |
| E22 | GP Partners: a firm-wide count in one portfolio's row | E |
| E24 | Portfolio Debt caps table: headings run together at computer width ("NotionalStrike") | E |
| E25 | Distribution Analysis: Reset puts back only the %; a paid distribution still shows as proposed | E |
| E26 | Separate account: "capital call needed for fund expenses" beside distributable cash of $603,517 | E |
| E27 | Finance type filter with one portfolio chosen gives an empty page | E |
| E28 | Manual and app disagree (§7.120 all portfolios on stress; key dates empty; Return Sensitivity lists five inputs, the page three) | C15, E28 |
| A23 | Smaller wording and cosmetic notes from walk-through A (A13, A23 to A28) | A |
| B7 | Underwriter at computer width: typed figures are cut off in their boxes ("4,000,", "400,0(") | B |
| B8 | Pipeline report PDF prints one line over another | B |
| B12 | Pipeline at computer width: Underwrite, IC memo and Send to Portfolio Impact are behind "Scroll for 4 more columns" | B |
| B14 | "committee&apos;s" printed on an issued memo | B |
| B16 | Portfolio Impact: "— → —" rows and "$-0.43M" dry powder; the PDF drops % and x | B |
| B18 | Old names: "screener", "Add to fund", "Fund impact", "inputs on the left" | B |
| B20 | Instructions with no link ("set on the Debt tab", "on the Comps tab") | B |
| B22 | "The screener's NOI differs from the Pipeline row" right after the first underwriting | B |
| B24 | Acquisitions home: the "LOI" tile opens Pipeline unfiltered; a row opens the list, not the deal | B |
| B25 | Phone: Underwriter with a deal (484 px) and an IC memo (477 px) slide sideways; Pipeline stage and calendar chips cut off | B |
| B26 | Smaller notes from walk-through B (negative multiples, stage filters and totals, manual 7.2 and 7.37) | B |
| D7 | Rent Delinquency on All portfolios says "Choose a portfolio"; the manual promises a roll-up | D |
| D9 | Offers at computer width hides Net proceeds, IRR, Multiple and Select behind "Scroll for 9 more columns" | D (with B12) |
| D11 | No way to remove an offer or a sale started by mistake; a new offer opens with the first listing already chosen | D |
| D13 | Stage → Withdrawn makes the sale vanish before its reason can be typed | D |
| D14 | A contract price change asks for its reason twice, in a browser pop-up | D |
| D17 | "Add to capital plan" refusal has no link, stays on screen for other assets, and is offered on done and $0 findings | D |
| D19 | Sell/Hold for an asset outside a portfolio is a dead end | D |
| D21 | Instructions with no link (Track Record, New offer, the capital plan message) | D (with B20, P5) |
| D22 | A listing with no offers is not on the Offers page | D |
| D23 | Dollar boxes without commas on the four Property Management pages and the broker opinion price | D (with A21) |
| D24 | Rent Delinquency: "Trend (2.4%)" and "2.9 months of rent" do not say of what | D |
| D25 | Phone: Sell/Hold assumptions box scrambled; Offers card cuts the buyer's name | D |
| D27 | The sale memo's "Returns: sell now or hold" section has no hold figure | D |
| K27 | Two lists show nothing when a choice is made until a button beside them is pressed ("Memo deal", "Memo sale" on IC Memos); "Compare against" on Portfolio Impact changes nothing until another pipeline asset is ticked, with no words saying so | control check |

## Open: gaps in the tests themselves (the model validation release)

From the independent review of 1.3.3.5's new tests and fixes (12/4). The other points it raised were closed in 1.3.3.5.

| # | What | Found by |
|---|---|---|
| T3 | A figure that cannot be worked prints as "—", which the page walk does not count; a page of dashes passes. Count dashes per page on the full sample firm against a recorded number that only goes down | review |
| T6 | The walk's list of internal record names is short; build it from every id in the firm's data (and the awkward firm's) | review |
| T8 | (A hand-worked waterfall, with and without catch-up, was added in 1.3.3.5.1.) Still open: a hand-worked two-unit deal with a lease expiring | review |
| T11 | The awkward firm is not shown to be on screen (the long name on a page, the asset count in the list) | review |
| T13 | The control check passes a slider that moves anything outside its own row; on Stress it should require the answer (the IRR) to move | Claude |
| S2 | A missing or 0% exit cap now shows on the stress page as "no return under this stress", and the portfolio's IRR is worked without that asset's sale; it should say the exit cap is missing | review |
| S4 | A part-year loan, cap or swap term now moves the maturity by months on Home, Portfolio Debt and the risk report while the cash flow model works in whole years | review |
| S5 | Simulated years with no IRR are dropped from the odds without a count | review |
| S6 | A sale document whose asset was deleted is no longer listed anywhere on Dispositions | review |
| T14 | The fixes of 1.3.3.5.1 that are on a screen only (B1, B17 on the loaded firm, A1, C4, C5, C24 labels, the "Sold" line) have node proofs or none; each needs a look in the browser tests before the release | Claude |
| T15 | The control check uses each page in Model Fund I only; the GP Economics box "Show portfolios with an outside GP" needs "All portfolios" | control check |

## From the plan's parked notes (P)

The seven notes the plan had parked "for the end-to-end review", each now with a release.

| # | What | Closes in |
|---|---|---|
| P1 | Market rent growth by market is far more volatile than the default; should the rent growth factor be measured on something closer to in-place rents? | the sample market data release (a question for you, with a worked example) |
| P2 | A national cost index understates what one project can overrun by (a 5% overrun reads as "Highly unlikely"); a floor or a stated margin. (The sample history now has a downturn: E21.) | the sample market data release |
| P3 | The interest rate stress barely moves the sample assets (floating loans with a cap renewed each year at the same strike; replacement caps are not repriced under the stress) | 1.3.3.5.1 |
| P4 | Design: one upload control for the whole app (39 counted, 8 bare file inputs), label sizes and colours, Loan setup's layout as the pattern | 1.3.3.5.3 (mockup first) |
| P5 | "Start it where you work": every screen that sends a person to another page to begin something (Offers, portfolio limits and terms, the loan agreement card, Track Record) | 1.3.3.5.3 |
| P6 | The sample assets' market rent is about twice their passing rent, so worked values are far above the sample appraisals | the sample market data release |
| P7 | The Performance Report at 2026 Q3 shows no LP capital called, an LP NAV of $0 and a gross IRR near -24.5% on the sample portfolio | 1.3.3.5.1 |
