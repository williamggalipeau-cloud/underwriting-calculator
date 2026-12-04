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

## Fixed in 1.3.3.5.1 (so far)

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

## Open: figures (1.3.3.5.1)

Figures that are wrong or do not tie. Each gets a proof that fails first, then the fix.

| # | What | Found by |
|---|---|---|
| E8 | "By year" tables put a full first year in the purchase year and nothing in the last year Found: a whole hold year is put in the calendar year it starts. The fix moves saved plans, so it goes with the sample load step in 1.3.3.5.2. | E |
| E15 | Plan vs. actual quotes "model only" returns where Portfolio Return quotes returns with actual calls Found: two honest bases; wording only, in 1.3.3.5.3. | E |
| C11 | Business plan budget (joint venture): the plan column does not add to its cash flow ($5,613) Found: fees below NOI are in no line. Saved sample budgets need a load step, so with 1.3.3.5.2. | C |
| A7 | An issued report's line reads "NAV $0" beside "LP NAV $4.45M" Found: the issued sample report covers 9 of the fund's 12 assets. With 1.3.3.5.2 (the sample firm ties out). | A |
| B15 | Rate cap wording contradicts the yearly rates (strike 3.91%, year 2 uncapped at 6.08%) Found: the figures are right; wording only, in 1.3.3.5.3. | B |
| B21 | A deal covering its debt 1.75x is told "Equity must fund shortfalls" (the default construction management fee is 1.5% of value every year) Found: the start is 1.5% of price every year. With B3b in 1.3.3.5.2. | B |
| D2 | Track Record: "UW IRR 150.8% · UW multiple 2.51x" for a whole sale that Offers showed as underwritten at 47.5% and 4.06x. Found: closing a sale cuts the hold and the underwriting is then re-run on the cut hold. The fix keeps the planned hold on the asset, which the sold sample asset needs through a load step, so it goes with 1.3.3.5.2 (a first try in 1.3.3.5.1 left an upgraded firm one field short and was taken out) | D |
| D4 | Loan payoff on a sale is below the loan on Debt and rises with the closing date (to confirm: the holdback being drawn) Found: the rise is the holdback being drawn (right); the balance between anniversaries is a straight line where Debt draws monthly ($117k apart). The fix moves the sample sale documents, so with 1.3.3.5.2. | D |
| D5 | Left from D5 (a sold asset now reads "Sold" on Sell/Hold, 1.3.3.5.1): after a part sale the asset still shows the full SF and loan. Needs a design decision: apply the part sale to the asset at closing, or have each page subtract | D |

## Open: the sample firm ties out (1.3.3.5.2)

| # | What | Found by |
|---|---|---|
| S7 | The made-up sample market data service has no NOI growth series, so a firm using only the sample shows the plain 3% start; add the series (with its load step) so the market-data start is seen on the sample firm | Claude |
| B3b | Left from B3: a new deal still starts at a 4% exit cap (to be read from the firm's market data cap rates), and the sample deals carry NOI growth of 20% to 35% a year, so they show IRRs of 41% to 69% | B |
| S1 | A new firm gets market data, valuations, business plans, prospects, photos and comps only when "Load Model Fund I" is pressed; the automatic load does not add them (the "no manual loading" rule) | Claude |
| C2 | The sample lease for a tenant does not tie to the rent roll (Blue Mesa Fulfillment: abstract ends 4/30/2027 at $17.94; rent roll ends 6/27/2029 at $42.07) | A5, C2 |
| A10 | Sample sale dates are out of order | A |
| A12 | "Example Crossroads Logistics" is in the underwriting list twice (also on the live firm) | A |
| A11 | Asset lists disagree on how many assets a portfolio has (saved deals counted on some pages, not others) | A11, C7, C26, E4 |
| A14 | Pipeline deals are labelled "(portfolio)" in a list | A |
| A15 | Internal tags show as document names ("[fact:phase2] ...", "[sale:sample-sale-2] BOV: ...") | A |
| A16 | "Filed from" is blank for GP agreements | A |
| E21 | Replaying 2008 on Model Fund I improves the return (no vacancy or exit cap history for 2008 in the sample market data) | E |
| E2b | Model Fund I has no peer row for its vintage, so Benchmarking shows no quartile | E |
| C15 | The manual's mark-to-market figures for the sample rent rolls (86–195%) do not match the screen (+34.0%) | C |
| C1 | Business plans missing on Model Fund I assets | C (recheck: seen on the thin test firm; the firm loaded like the user's has them) |
| B23 | No sample acquisition documents, comps or submarket on the five pipeline deals | B |
| D1 | Sample sales are priced at about half the app's own value (Route 9: value now $25.92M, contract $13.15M; the memo asks to approve a loss) | D (with P6) |
| D6 | Choosing a "saved snapshot" in the asset list quietly adds it to the portfolio | D (with A11) |
| D16 | Disposition Candidates and Track Record empty, taxes "no budget" on the sample fund | D (recheck: seen on the thin test firm) |
| D26b | Sample details: every buyer a "Private investor", wrong counties in parcel notes, a $180,000 roof job against a $10,800 finding | D |
| S8 | The sample firm has no closed or withdrawn sale, so "Include closed and withdrawn" on Assets for Sale and Offers shows nothing | control check |
| E30 | Model Fund I's line of credit peaks at $39.71M with no entered capital record and $42.04M with the sample one (fund expenses drawn on the line are added). Both are worked; the sample should carry one figure | 1.3.3.5.1 work |
| E31 | On the loaded sample firm, Portfolio Summary says "Called $0" at the top and "LP capital called, actual $7.89M" in its plan table (Portfolio Return's TVPI tile says $7.89M called too). Found in the browser, 12/4: the test scenario buys two assets a quarter earlier, the sample capital record still draws for them on the old dates, and the valuation reads the gap as called capital. The sample capital record must be rebuilt from the assets as they are when the scenario loads | 1.3.3.5.1 browser check |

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
| C9 | Debt says "Not applied yet: the loan agreement" beside "sized by Loan agreement" | C |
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

## Open: gaps in the tests themselves (1.3.3.5.1)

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
| P1 | Market rent growth by market is far more volatile than the default; should the rent growth factor be measured on something closer to in-place rents? | 1.3.3.5.2 (a question for the user, with a worked example) |
| P2 | A national cost index understates what one project can overrun by (a 5% overrun reads as "Highly unlikely"); a floor or a stated margin. The sample market history should move like a real one | 1.3.3.5.2 |
| P3 | The interest rate stress barely moves the sample assets (floating loans with a cap renewed each year at the same strike; replacement caps are not repriced under the stress) | 1.3.3.5.1 |
| P4 | Design: one upload control for the whole app (39 counted, 8 bare file inputs), label sizes and colours, Loan setup's layout as the pattern | 1.3.3.5.3 (mockup first) |
| P5 | "Start it where you work": every screen that sends a person to another page to begin something (Offers, portfolio limits and terms, the loan agreement card, Track Record) | 1.3.3.5.3 |
| P6 | The sample assets' market rent is about twice their passing rent, so worked values are far above the sample appraisals | 1.3.3.5.2 |
| P7 | The Performance Report at 2026 Q3 shows no LP capital called, an LP NAV of $0 and a gross IRR near -24.5% on the sample portfolio | 1.3.3.5.1 |
