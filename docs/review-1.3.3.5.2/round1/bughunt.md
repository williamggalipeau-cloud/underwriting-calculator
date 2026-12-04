# Bug hunt, release 1.3.3.5.2, round 1 (bughunt)

Scope: the calculation code changed on `claude/sample-13352` against `origin/main` (lib/calculations.js realized sale,
lib/dispositions.js, lib/fundTimeline.js, lib/holdYears.js, lib/fundPlan.js, lib/gpEconomics.js, lib/capitalActivity.js,
lib/fundFlows.js, lib/fundImpact.js, lib/portfolioAssets.js, lib/businessPlan.js, and the sample load builders).
Method: read each diff and the whole function, then proved each suspicion with a node script that loads the app's lib
with jiti (the `tests/node/figures13351/_e.cjs` helper, today fixed at 2026-11-27). origin/main's lib is extracted to
`/tmp/claude-0/s/518063683056/scratchpad/review/bughunt/main/lib` and run with `FIG_ROOT=.../bughunt/main` for before/after.
Every script is in `/tmp/claude-0/s/518063683056/scratchpad/review/bughunt/`. Run one as `node <script>`.

The sample's sold asset is "Example Gateway Industrial Park" (`sample-jv-1`, Sample Industrial Venture I): bought
2022-06-15, sold 2026-06-30 for $85,650,000, costs $5,139,000, payoff $32,145,727.89. The model now runs it to hold year 5
(2026-06-15 to 2027-06-15), of which 15 days were held (share 0.0411).

Most of the findings below share one cause: the release made the sold asset's last model year a 15-day part year, but
several other paths still treat the last model year as a whole year that ends on an anniversary.

---

## B1. WRONG FIGURE: a sold asset is "held" on Distributions for a year after its sale (regression)
- **Where**: lib/distributions.js:70 `const exit = addYears(acq, n);` (assetDistributable). Sample Industrial Venture I, Distributions, every quarter from 2026 Q3 to 2027 Q2.
- **Input**: sample-jv-1 (sold 2026-06-30). The model now has n = 5 hold years, so `exit` = 2027-06-15.
- **What the code returns**: status "held" for 2026-09-30, 2026-12-31, 2027-03-31 and 2027-06-30, each with projected $0, working capital $4,228, distributable $0.
- **What is right**: "sold" from the quarter that starts 2026-07-01. origin/main returned "sold" for each of those quarters, because the old hold was 4 years and exit was 2026-06-15.
- **Script**: `s12.cjs` (and `FIG_ROOT=$PWD/main node s12.cjs` for origin/main).
- **Sample affected**: yes. Changed in this release (a regression).
- **Fix direction**: use `exitDate(deal, fund)` from lib/fundTimeline, which already returns the sale date.

## B2. WRONG FIGURE: GP Economics books the sold asset's promote and co-invest in 2027, not 2026 (regression)
- **Where**: lib/gpEconomics.js:53 `const exit = addYears(acq, n);` in assetFees. It is used at lines 78, 80 and 134 and in the by-year promote and co-invest at lines 159-160. lib/firmEconomics.js:94 and :106 read the same `a.exit` (Total Economics capital flows).
- **Input**: sample-jv-1, sold 2026-06-30.
- **What the code returns**: asset exit 2027-06-15. The years table shows promote $0 and co-invest $0 in 2026. In 2027 it shows promote $2,483,710 and co-invest $4,106,044, which includes jv-1's $1,341,677 promote and $2,218,047 co-invest. Two more effects of the same exit date:
  - A disposition fee would land in 2027 and would not count "to date" (`exit <= todayISO` is false). The sample's fee is 0%, so it shows only for another firm.
  - The property management fee to date for the stub year counts 165/365 of the stub's $11,984 ($5,417). All $11,984 was earned by 2026-06-30.
- **What is right**: the sale was on 2026-06-30, so jv-1's promote and co-invest belong in 2026. origin/main showed 2026 promote $1,399,045 and co-invest $2,239,300.
- **Script**: `s11.cjs` (and `FIG_ROOT=$PWD/main node s11.cjs` for origin/main).
- **Sample affected**: yes. Changed in this release (a regression).

## B3. WRONG FIGURE: the sold asset's NOI and fees are spread past the sale date into 2027 (Plan vs. actual, GP Economics)
- **Where**: lib/holdYears.js holdYearShares/addByCalendarYear, called from lib/fundPlan.js:172 (fund NOI by calendar year) and lib/gpEconomics.js:61 (PM and CM fees by year). lib/fundPlan.js:157 also reports `exit: addYears(acq, n)` = 2027-06-15 and `holdYears: 5` for the asset.
- **Input**: sample-jv-1. Year 5 holds $222,772 of NOI, which is the 15 days from 2026-06-15 to 2026-06-30.
- **What the code returns**: the code shares hold year 5 over 2026-06-15 to 2027-06-15 by days: 54.8% to 2026 ($122,067) and 45.2% to 2027 ($100,705). So 2027 fund NOI includes $100,705 from an asset sold in 2026. PM and CM fees are split the same way: about 45% of the stub's fees appear in 2027.
- **What is right**: all $222,772 falls in 2026, and 2027 gets $0 from this asset. The last hold year of a realized sale ends on the sale date, as lib/fundTimeline assetQuarterlyEvents already does.
- **Script**: `s3.cjs`.
- **Sample affected**: yes. Changed in this release: holdYears.js is new, and the 15-day stub year is new.

## B4. DOES NOT TIE: Asset Return shows two project IRRs for the sold asset (21.76% and 17.54%)
- **Where**: lib/calculations.js:1216-1217 and computeWaterfall at :1234. The waterfall is run on `irrFlows` placed a year apart (`addYears(base, i)`), so its last flow (the 15-day stub plus the sale) is dated a full year after year 4. components/ReturnsAnalysis.jsx shows "Gross IRR" from `returns.irr` and "Project IRR", "LP IRR" and "GP IRR" from `waterfall`.
- **Input**: sample-jv-1 (its waterfall is on).
- **What the code returns**: Gross IRR 21.76% (dated). The waterfall shows Project IRR 17.54%, LP IRR 14.49%, GP IRR 36.36% and GP carry $5,747,890. The tier reached also differs: the tiers break at 12% and 18%, and 17.5% falls under the 18% tier while 21.8% is above it.
- **What is right**: the waterfall should run on the dated flows that the IRR uses (`returns.realized.flows`). The same engine (computeDatedWaterfall) on those dates gives project IRR 21.76%, LP IRR 17.58%, GP IRR 47.72% and GP carry $6,179,514. The pref accrues 4.04 years, not 5. I checked 21.7638% with my own XIRR on the dated flows (equity -23,363,000 on 2022-06-15; -627,345; 113,377; 1,372,167; 2,596,370 on the anniversaries; 48,473,508 on 2026-06-30).
- **Script**: `s16.cjs`, `s2.cjs`.
- **Sample affected**: yes. Changed in this release. In origin/main both read 18.96%: consistent with each other, but on a whole year 5.

## B5. WRONG FIGURE: a closing statement's $0 selling costs or $0 loan payoff is ignored
- **Where**: lib/calculations.js:1079 (`inputs.realizedSellingCosts > 0`) and realizedPayoffOf at :629-633 (`Number(cl.loanPayoff) > 0`, `typed > 0`). These are reached from closeSale and from realizedReturns (Track Record, Offers).
- **Input**: sample-jv-1 closed with costs $0 and payoff $32,145,727.89 (script case a). Separately, a closing with payoff $0 because the loan was repaid before the sale (case b).
- **What the code returns**:
  - (a) Equity reversion is $48,365,272, because the model's default selling costs of $5,139,000 are used. The statement's net is $85,650,000 - 0 - 32,145,727.89 = $53,504,272. Track Record would show net proceeds $53.50M (cl.net) beside a profit and IRR worked on $48.37M.
  - (b) The payoff used is $32,145,728, not $0.
- **What is right**: a closing statement figure of 0 is a figure. Use "given" (not null and not empty), not "> 0". Before this release, Track Record's IRR used `closing.net`, so (a) is new there. The payoff path is new in this release.
- **Script**: `s4.cjs` (cases a, b).
- **Sample affected**: no (the sample's costs and payoff are both above 0).

## B6. WRONG FIGURE: a refinance that closed before the sale, in the sale's model year, is dropped, and with the statement payoff the refinance proceeds are lost
- **Where**: lib/calculations.js:844 `const refi = _refi && _refi.year < holdPeriodYears ? _refi : null;`, together with the new stated payoff (:1086-1088). lib/refinance.js refinanceYear rounds the refinance date to the nearest year end.
- **Input**: sample-jv-1 inputs with a refinance closed 2026-12-20 to a $40,000,000 interest-only loan (old balance $32,175,000), then sold 2027-03-01 for $85,650,000, costs $5,139,000. refinanceYear = 5, and the model years = 5.
- **What the code returns**: year 5 refinance proceeds $0, payoff at sale $31,669,568 (the old loan, straight line). With the closing statement's real payoff of $40,000,000 entered, total distributions are $45,834,438.
- **What is right**: by hand the total is $53,659,438. That is operating cash plus all of the $7,825,000 refinance proceeds, plus price, less costs, less $40,000,000. The run is short by exactly the $7,825,000 of proceeds. Before this release the payoff was always the model's own (old-loan) balance, so the error roughly cancelled. With the statement payoff now used, it does not.
- **Script**: `s4.cjs` (case e).
- **Sample affected**: no.

## B7. WRONG FIGURE: a sale under one year shows an annualized IRR on Asset Return, or a one-period return when XIRR fails, while Track Record says n/m
- **Where**: lib/calculations.js:1128-1130. `returns.irr` is the XIRR, and when the XIRR bisection (bounded at 1000%) returns NaN it falls back to `calcIRR(irrFlows)`, which treats the stub as a full year. `returns.realized.underOneYear` is set, but no page reads it: there is no consumer of `realized` or `partYear` in components/ or app/.
- **Input**: sample-jv-1 inputs sold 2022-09-15 for $70M (3 months), and sold 2022-07-15 (1 month).
- **What the code returns**:
  - 3 months: `returns.irr` = 645.22%. Track Record gives null ("n/m").
  - 1 month: the XIRR is about 52,077% (above the bound), so the fallback gives 67.25%. That is the simple one-period return, labelled IRR. A sale the day after purchase gives 7.95% the same way.
- **What is right**: by the release's own rule (E61), "n/m" wherever the hold is under a year. At the least, never show the undated fallback for a dated sale. The Cash Flow table also labels the 15-day stub "Year 5" with no part-year mark.
- **Script**: `s4.cjs` (case c), `s15.cjs`.
- **Sample affected**: no (the sample sale is 4.04 years).

## B8. DOES NOT TIE: a part sale on the first anniversary is "under one year" (IRR n/m), while a whole sale on the same day is not
- **Where**: lib/dispositions.js partReturns (`yearsBetween(acq, date) < 1`, days/365.25) against lib/calculations.js realizedSaleTiming (whole years by the calendar).
- **Input**: bought 2022-06-15, sold 2023-06-15 (365 days, no Feb 29 between).
- **What the code returns**: whole sale underOneYear false, IRR 60.00%. Part sale underOneYear true, IRR null. The Track Record part row shows holdYears 0.9993.
- **What is right**: one rule for both: whole calendar years (`addYears(acq, 1) <= date`). The same 365.25 measure also makes a whole sale's `lastShare` slightly off: 15/365.25 = 0.04107 against 15/365 = 0.04110. That difference is immaterial.
- **Script**: `s5.cjs`.
- **Sample affected**: no. The rule is new in this release (E61).

## B9. WRONG FIGURE: the sold sample asset's sale month (June 2026) actual NOI is $18,564, about 1/22 of a month
- **Where**: lib/businessPlan.js budgetMonth divides each model year by 12. lib/sampleVentureData.js sampleVentureActuals builds the actuals from `budgetFromModel` of the sold model, whose year 5 is the 15-day stub. The month is added by this release (lib/sampleRefresh.js refreshSampleActuals `addMissing`, page.jsx step35).
- **Input**: sample-jv-1, actuals month 2026-06.
- **What the code returns**: June 2026 actual NOI $18,564, which is $222,772 (15 days) / 12. May 2026 is $419,833.
- **What is right**: the asset was held all of June, so about one month of NOI. By hand: 14/365 × $5,037,990 (year 4) + $222,772 (the 15 days of year 5) = $415,999. The same rule hits any re-forecast budget made after a sale: the stub year's lines are spread over 12 months that run past the sale.
- **Script**: `s7.cjs`.
- **Sample affected**: yes. Added in this release.

## B10. WRONG FIGURE: a purchase whose tagged capital entry is dated after today drops out of the fund's capital entirely
- **Where**: lib/capitalActivity.js untaggedPurchases (the `funded` set is built from every entry, whatever its date) and actualCapital `funded`. In lib/fundFlows.js, `funded` covers every activity row, but only `past` entries are turned into calls.
- **Input**: Model Fund I with sample-deal-9 (bought 2026-11-13, equity $5,466,179). Its tagged entry is a call dated 2026-12-05, a call scheduled after today.
- **What the code returns**: dry powder today is $63,424,233 against $57,958,054 when it is a draw on the purchase day: $5,466,179 higher. The LP and GP capital called over the fund's life falls by $5,466,179. The asset is owned and its equity is never called.
- **What is right**: by hand, the purchase was made on 11/13. Until its tagged entry's date it is an untagged past purchase, so the purchase stays an untagged purchase (or a model call) until the entry's date. Only entries dated by the day should mark a purchase funded.
- **Script**: `s13.cjs`.
- **Sample affected**: no. The logic is older; this release moved it into the new shared untaggedPurchases.

## B11. WRONG FIGURE: a fund-expense line draw entered by hand (or imported from a lender statement) is counted twice in "the line" and dry powder
- **Where**: lib/fundFlows.js:225 lineWithExpensesAt = actualLineAt (manual draws, including a draw with purpose "fees") + expenseDrawsOn (the engine's own draws for the same quarter). lib/fundPlan fundCapitalFrom/actualCapital do the same: manual rows plus autoActivity. lib/fundFlows withExpenses replaces the engine's figure only for hand-entered expense *calls* (expenseCallQuarters) and stored *expense* rows, never for hand-entered expense *draws*.
- **Input**: Model Fund I. The Oct 2026 automatic draws are fees $356,250 (10/01) and line interest $180,613 (10/31). The same two are entered as type "draw" with the same purposes.
- **What the code returns**: the line today goes from $42,041,946 to $42,580,501 (+$538,554), and dry powder falls by the same amount.
- **What is right**: the line is unchanged, because the same draws are recorded once. A hand-entered expense draw for a quarter should replace that quarter's automatic draw, as a hand-entered expense call does.
- **Script**: `s14.cjs`.
- **Sample affected**: no. The card's double count is older; lineWithExpensesAt (on Distributions and the fund waterfall's line balance) is new in this release.

## B12. DOES NOT TIE: the capital activity table's running dry powder differs from the dry powder card when the portfolio has no capital calls entered
- **Where**: lib/capitalActivity.js withRunningTotals (`dryPowderOf({commitments, called, line, untagged})` from the entries only). In model mode the card (lib/fundPlan fundCapitalFrom `model`) also counts the model's later asset calls and fund-expense calls. The release comment in components/CapitalActivity.jsx:27 says "as on the card above".
- **Input**: Sample Industrial Venture I. Its one entry is the 2026-07-15 sale distribution, so the card is in model mode.
- **What the code returns**: the table row shows dry powder $12,802,735 ($85,000,000 - $72,197,265 of untagged purchases). The card above shows $2,089,847 ($85,000,000 - $82,910,153 called, which includes $9,375,364 of later asset calls and the fund expense calls).
- **What is right**: one figure. Either the table's column takes the same model calls when no capital call or draw is entered, or the column is hidden in that case.
- **Script**: `s6.cjs`, `s6b.cjs`.
- **Sample affected**: yes. Model Fund I agrees ($57,958,054 on both).

## B13. Suspected, minor: a sold asset with no purchase date
- lib/fundTimeline.js realizedExit falls back to the fund's final close as the purchase date. lib/calculations.js realizedSaleTiming then does not run, because it needs `inputs.acquisitionDate`. The model keeps whole years with a full last-year cash flow, while the fund timeline ends that last year on the sale date. The last year's full cash flow is then squeezed into the stub.
- Shown by reading the code only, not by a script. Sample: no.

## B14. WORDING/LAYOUT, minor: dispositionApply buyerTypeOf guesses from common words
- `\bexchange\b` marks any buyer named "... Exchange ..." as a 1031 exchange. "insurance" marks "Acme Insurance Agency" (an owner-occupier) as an institutional fund. The row is only a ticked suggestion on a new offer.
- Read only. Sample: no.

---

## Checked and found sound (with the figures verified)
- **Unsold assets unchanged.** underwrite() on all 12 sample assets, origin/main against HEAD: every figure in `annualCashFlows`, `returns`, `debt`, `irrFlows` and `waterfall` is identical for the 11 unsold assets. The only addition is the new `returns.loanPayoff`, which equals the year-end balance (e.g. sample-deal-1: $4,680,000). Script `s1.cjs`.
- **Cash in = cash out (sample-jv-1).**
  - Price less costs less payoff equals the reversion exactly: $85,650,000 - $5,139,000 - $32,145,727.89 = $48,365,272.11.
  - Loan $32,175,000 less the stub's principal $29,272 equals the payoff.
  - Total distributions $51,928,076 / equity $23,363,000 = 2.2227x, which matches the app.
  - NPV at 8% matches my own dated discounting: $14,659,832.
  - Script `s2.cjs`.
- **Dated IRR = my XIRR.** 21.7638% both. Script `s2.cjs`.
- **Track Record = Asset Return for the sold asset.** IRR 21.7638%, multiple 2.2227x, profit $28,565,076, net $48,365,272. Script `s17.cjs`.
- **realizedSaleTiming.** Checked on an anniversary, on Feb 29 (bought 2024-02-29, sold 2027-02-28 reads exactly 3 whole years), the day after purchase, with no debt, and on losses. Nothing throws, and no return figure becomes NaN other than the IRR of an all-negative loss. Script `s15.cjs`.
- **fundTimeline.** realizedExit, datedFlows, exitDate and assetQuarterlyEvents all end the last year on the sale date.
- **Dry powder, Model Fund I.** Card, table, Portfolio Impact (dryPowderToday) and Pipeline report all read $57,958,054 (line $42,041,946 = purchases $39,710,158 + expense draws $2,331,788). Script `s6.cjs`.
- **Two expense-draw sums agree at quarter ends.** fundExpenses.expenseDrawsAt and fundFlows.expenseDrawsOn agree on every quarter end 2022-2031 on all three portfolios; they differ only mid-quarter. valuations reads only quarter ends. Script `s8.cjs`.
- **Sample capital record.** sampleCapitalRows and withSampleCapitalRecord: the nine sample draws total $39,710,158, the same as the model's purchase calls, so no figure moves. Script `s9.cjs`.
- **untaggedCover arithmetic** on: an untagged draw repaid by a "line-repay" call; an untagged call that repays a tagged draw; and calls above the untagged purchases (never below zero).
- **Other functions read and found sound:**
  - fundImpact.dryPowderToday and side(); pipelineReport.
  - portfolioAssets, assetsIn, impactCandidates; reportQuarters (the quarter step and its first quarter).
  - businessPlan budgetLines/shownLines (the cash flow rows foot to pretax cash flow), waltExpected/waltVsPlan.
  - leases.monthsRemainingFromShown; marketCheck.planLeaseUpRent; pipeline.probabilityOnStageChange.
  - stressPortfolio changeTone/signedChange/baseDeals; quarterlyReport irrTooEarly/irrCell; dealDefaults.exitCapStart (cap rates are fractions, ×100 is right).
  - dispositionCandidates.breakEvenToday; assetMetrics underwriterBasis/underwriterBreakEven.
  - sampleSales withSampleWithdrawnSale/withSampleSoldAsClosed; sampleVentures withSampleCommitments; closingCalendar.withSampleSaleStartMoved; valuations lineBalance; distributions lineWithExpensesAt.

## Not done
- No browser check (B1-B4 and B9 were shown on the functions the pages call, not on the pages themselves).
- app/page.jsx `syncSampleDataNow` was read, not run, on an old saved firm.
- lib/sampleRefresh withSampleLoadAssets/withSampleLoadMarket and lib/sampleVentures were read, not stress-tested.
