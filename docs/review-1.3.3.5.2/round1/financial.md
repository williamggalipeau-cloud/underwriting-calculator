# Financial model review, release 1.3.3.5.2, round 1 (reviewer: financial)

Method: every figure below was first worked from the saved inputs (`firm.ws.data`) or the app's own input tables with my
own scripts (IRR by bisection, XIRR Actual/365, my own waterfall, my own quarterly spreading, my own monthly rent roll),
then compared with the page. Code was read only afterwards, to name a cause. Today in the app is 11/27/2026.
Scripts are in `/tmp/claude-0/s/518063683056/scratchpad/review/financial/` (listed at the end).

Most serious first.

---

## F1. WRONG FIGURE: the interest rate stress does nothing on a capped floating loan

- **Where:** Portfolio Management > Return Stress Testing, Model Fund I, Airport Flex Park (also the whole portfolio).
- **Shown:** "Interest Rate Rise" 50 bp and 200 bp: "31.9% · 31.9% in the plan, 0.0 points". Whole Model Fund I +300 bp:
  33.0% to 32.4%. Joint venture +100 bp and +300 bp: both 11.8%.
- **Should be:** the manual (§7.18) says the bp are "added to the spread (floating)". The cap only covers the index, so
  the all-in strike should rise with the spread. Airport, extra interest = bp × the drawn balance each year
  (4,428,750; 4,677,922; 4,680,000; 4,680,000):
  - +50 bp: 31.4%.
  - +200 bp: 29.8%, with year-1 DSCR 1.32x, not 1.77x.
  - Joint venture portfolio, the same rule on its three loans: +100 bp 11.0%, +300 bp 8.7% (shown 11.8% for both).
- **Cause (read afterwards):** `lib/stress.js:59` adds the bp to `spreadPct`. `lib/calculations.js:500-507` then caps
  the rate at `capStrikeRatesByYear`, which is stored as an all-in rate (SOFR strike + the original spread, 5.91% on
  Airport). So min(SOFR + new spread, old all-in strike) gives back the old rate. A spread typed on the asset would be
  capped the same way unless the stored strikes are rebuilt.
- **How to see it:** `stress.cjs "Model Fund I" "Airport"`.
- **When:** older. Open-list P3 ("barely moves", closes 1.3.3.5.1) describes the effect but not this cause, and it is
  still not fixed.

## F2. WRONG FIGURE: the closed sale's LP/GP split on Asset Return still uses whole years (this release)

- **Where:** Asset Management > Asset Return, Sample Industrial Venture I, Example Gateway Industrial Park. Also
  Portfolio Return > Returns > "Underwritten vs. actual + projected".
- **Shown:**
  - Gross IRR 21.8% (dated, right).
  - Beside it: "Highest promote tier reached: Project IRR 17.5%", LP IRR 14.5%, GP IRR 36.4%, LP multiple 1.92x,
    promote $5.75M.
  - Portfolio Return shows "IRR actual + proj. 17.54%", "−1.42 pts" against underwriting, while the multiple rises
    2.01x to 2.22x and the same page's asset table says 21.8%.
- **Should be:**
  - My annual IRR of [−23,363,000; −627,345; 113,377; 1,372,167; 2,596,370; 48,473,508] is 17.54%. My XIRR with the
    last flow on 6/30/2026 is 21.76%.
  - `computeWaterfall` places the 15-day year 5 a full year after year 4 (`lib/calculations.js:1240`, `addYears`,
    `wholeYears`). That adds 350 days of pref and lowers the promote.
  - Same terms, dated: LP IRR 17.6%, LP 1.90x, GP IRR 47.7%, promote $6.18M.
  - My annual run reproduces the app to the dollar (promote $5,747,890), so the timing is the only difference.
- **When:** this release (the sale is now dated on Cash Flow, Asset Return's gross and Track Record, but not here).
  E61b covers Cash Flow's unlevered IRR only. That one is also confirmed: 12.8% shown, 15.7% dated.

## F3. DIFFERS / MANUAL: the asset waterfall uses the asset's own default terms, not the portfolio's

- **Where:** Asset Return, LP / GP Waterfall, every asset.
- **Manual:** "The LP / GP waterfall is the one the portfolio uses" (§7.8 How this works).
- **App:** it uses `inputs.waterfall` (`lib/calculations.js:1216`), which on every sample asset is 90/10, 9% pref, 100%
  catch-up, 12%/18% tiers.
  - Model Fund I is 95/5.
  - The joint venture is 10% GP, 8% pref, 0% catch-up, 80/20 to 14%, then 70/30.
- **Size:**
  - Airport on 95/5: GP equity $156,709 (shown $313,418), promote $1.72M (shown $1.63M), GP IRR 94.6% (shown 70.4%).
    The LP IRR stays 24.7%.
  - Gateway on the joint venture's terms and dated: promote $4.52M, LP IRR 18.75%, LP 1.98x, GP IRR 42.1%. Shown:
    $5.75M, 14.5%, 1.92x, 36.4%.
  - The joint venture's own (whole-portfolio) waterfall paid no promote on this sale. That is right, and agrees with
    the distribution notice's 90/10 split (LP $43,528,745, GP $4,836,527). The asset page doesn't say its promote is a
    deal-by-deal illustration.
- **When:** older.

## F4. WRONG FIGURE: entering an untagged capital call raises dry powder (this release's rule)

- **Where:** Portfolio Return > Capital, Sample Industrial Venture I.
- **Hand case (the rule of 12/4):**
  - Commitments $85.00M. Before any entry: called $82.91M (= $72.20M untagged purchases + $10.71M of the model's later
    asset and fee calls), dry powder $2.09M.
  - A $10M call with no purpose, dated today, counts against the untagged purchases first. So called stays $82.91M
    and dry powder stays $2.09M.
- **App, after "Add entry", amount 10,000,000:** "Called to date $10.00M · actual", "+ $62.20M purchases with no entry
  tagged", "Dry powder today $12.80M". Entering a $10M call adds $10.71M of dry powder.
  - $100M entered gives −$15.00M (85 − 100, right).
  - Model Fund I (all purchases tagged): $10M takes 45.00 to 35.00 (right).
- **Cause:** with any call entered the card switches to actuals, and the model's own calls dated before today ($10.71M
  of asset shortfall and fee calls) are dropped. The ledger's running "Dry powder" column already reads $12.80M on every
  row while the card says $2.09M.
- **Related:** N1 (one dry powder figure with and without a record) is related, but N1 covers Uncommitted and IP end,
  not today's dry powder moving up.
- **How to see it:** `dry.cjs`.

## F5. DOES NOT TIE: Lakeshore's Cash Flow statement does not foot (cash appears)

- **Where:** Asset Management > Cash Flow, Model Fund I, Lakeshore Service Center.
- **Shown:** Year 3 "Cash flow before debt 1,329,640; Debt service (493,810); Replacement rate caps –; Cash flow after
  debt service 1,136,830". By the lines it is 835,830.
  - The total column: 4,246,379 − 1,962,397 − 108,552 = 2,175,430, shown 2,476,430.
- **Cause:** the planned refinance's net proceeds have no row. New loan 7,920,000 − old loan 7,540,000 − closing costs
  79,000 = 301,000 exactly.
  - The IRR is right to include them. The statement needs a "Refinance net proceeds" line (Asset Return says they are
    netted into "Caps, fees, other").
- **Footing check:** all 16 asset statements (12 Model Fund I, 3 joint venture, 1 separate account) were footed by
  script. This is the only one that fails.
- **When:** older (1.2.21).

## F6. DOES NOT TIE: LP NAV above fund NAV on the quarter the joint venture sold

- **Where:** Portfolio Return > NAV, Sample Industrial Venture I, 2026 Q2 row.
- **Shown:** "Fund NAV $63.17M … LP NAV $98.71M … Net LP DPI 0.05x", against "Gross DPI 0.65x".
- **Should be:** the asset sold on the quarter end (6/30/2026) and the proceeds were paid 7/15.
  - Fund NAV (value − debt + reserves) leaves out the $48.37M of proceeds held.
  - The hypothetical liquidation behind LP NAV includes them: (63.17 + 48.37) × ~0.885.
  - Gross counts the proceeds as distributed. So one row has LPs worth $35.5M more than the whole fund.
  - Fund NAV should include fund-held cash, about $111.5M at 6/30/2026.
- **When:** older.

## F7. WRONG FIGURE: a sold asset shown with fair value and an unrealized gain

- **Where:** Asset Management > Asset Summary, Sample Industrial Venture I.
- **Shown:** the sold Gateway row reads "Fair value $78.95M · NAV $49.06M · Unrealized $27.05M · TVPI 2.10x". The totals
  ($125.70M, $65.27M, $21.20M, 1.13x) leave it out, so the column does not add.
- **Should be:** a closed sale has no fair value and no unrealized gain. The gain is realized ($28,565,076, Track
  Record). Also, "TVPI 1.13x" under Latest NAV is the two owned assets only: (48.77 + 16.50) ÷ (26.58 + 31.23). Portfolio
  Return gives the same portfolio on the same date 1.44x.
- **When:** older.

## F8. WRONG FIGURE: the sale year's 15 days are treated as a whole year in ratios (this release's sale)

- **Where and what is shown (Gateway, the sold asset):**
  - Cash Flow "Coverage and yield by year": Y5 "Debt yield 0.7%", "Cash-on-cash 0.5%", "Average 3.0%".
  - Debt covenant table: "Year 5 … 0.69%".
  - Asset Return: "Avg. Cash-on-Cash 3.8%" and, on the same page, "Projected cash-on-cash yield: Average 3.0%".
- **Should be:**
  - Annualized, year 5 debt yield = 222,772 × 365/15 ÷ 32.15M = 16.9%.
  - The 3.0% is a simple mean of five figures, one of them 15 days: (−2.68 + 0.49 + 5.87 + 11.11 + 0.46) ÷ 5.
  - The 3.8% weights by time: 3,562,804 ÷ 23,363,000 ÷ 4.04 years. One page, two averages.
  - Portfolio Return's asset table says "Hold 5yr", Track Record "4.0 yr".

## F9. DIFFERS (small): the sold asset's year-5 interest is capped by a cap that was never paid for

- **Where:** Debt, Gateway.
- **Shown:** "Year 5 6/15/2026 Renewal 2.60% … $0", and Cash Flow Y5 interest rate 4.50%.
- **Cause:** the replacement cost list [1,184,000 ×3, 0] was made for the 4-year plan, where the 0 meant no cap in the
  exit year. When the closing set the hold to 5 years, year 5 became capped for free.
- **Size:** SOFR 4.4% against a 2.6% strike, so 1.8% × $32.15M × 15/365 = about $23,800 of interest left out.
- **Also (a convention to know):** the 15 days past the extended maturity cost a second full $432,000 extension fee
  (in Y4).

## F10. DIFFERS: modelled renewal caps break the loan agreement's maximum strike

- **Where:** Debt, Airport Flex Park and Route 9 Small Bay.
- **Shown:** the page lists "Cap requirement: strike ≤ 4.00%". The schedule renews at SOFR strikes of 4.16, 4.45 and
  4.29% (Airport) and 4.28, 4.45 and 4.29% (Route 9), with no warning.
- **Should be:** renewals at 4.00% or lower. Airport's capped rate would then be 6.00% in years 2 to 4 (6.16, 6.37 and
  6.29% shown), and each cap would cost more. The net effect needs the cap pricer, which I did not rebuild.

## F11. DOES NOT TIE (0.1 pt): the joint venture's gross IRR worked two ways

- **Asset Summary:** "Underwritten 12.2% · 1.58x pooled". My XIRR with each asset's flows at its anniversaries is
  12.17%.
- **Portfolio Return:** "Gross 12.1%". My XIRR with quarterly spreading is 12.14%.
- **Why it matters:** two calculations of one figure (the rule: "a second copy of a calculation is a defect").

## F12. MANUAL / CONVENTION: the gross multiple nets later calls against distributions

- **Where:** Portfolio Return, joint venture.
- **Shown:** "Gross … 1.58x".
- **Manual (§7.10):** "Multiple = distributions ÷ contributions". With later asset calls counted as contributions it is
  $110.6M ÷ $72.2M + … = 1.53x (my run, quarterly flows).
- **Same portfolio, NAV tab:** TVPI is on "$81.57M invested", which counts those calls as contributions. Asset-level
  multiples net them the same way (e.g. 2.22x).

---

## Conventions the owner should know (not defects unless you want them changed)

- **C1. Interest day count.**
  - The model charges rate × drawn balance in twelfths (30/360-like). Airport year 2 is 4,680,000 × 6.16% minus a
    half-month on the $50,000 draw = 288,160 (matches).
  - The sample cap confirmation states Actual/360. On Actual/360 a year's interest is 365/360 higher, about +$4,000
    on Airport's year 2.
- **C2. Cap on the year's average SOFR.** The cap is applied to the year's average SOFR (min of the average), not month
  by month. When SOFR crosses the strike inside a year this understates the cap's benefit.
- **C3. Free rent is booked two ways.**
  - Full engine: free rent sits below NOI, inside "TI / leasing commissions" (`lib/calculations.js:414-430`). So NOI,
    DSCR, debt yield and the exit value (priced on NOI) are before free rent.
  - Detailed Underwriter: "Base rent is after free rent".
  - My Airport rent roll puts year-4 free rent at about $20,000, about $0.3M of sale value at 6.75%.
- **C4. Asset-level other income is ignored with units.** The asset's "Other income $0.25/SF" ($6,000 a year on Airport)
  is not used once units exist (the units carry 0).
- **C5. Management fee basis on the joint venture.**
  - The basis "LP invested capital" is the LP share of purchase equity only: 0.75%/4 × 0.9 × 72,197,265 = $121,833 a
    quarter (matches).
  - Later asset calls ($9.37M) are not in it, about $63,000 a year less fee.
  - The basis falls on the sale (7/1/2026 fee $82,408 on $43.95M, matches).
- **C6. Fee calls are capital.** LP fee calls earn pref and are returned before promote. This is the usual LPA reading;
  had they not been, the joint venture's promote would be $0.35M higher.
- **C7. Two sale-pricing conventions.**
  - Portfolio assets price the sale on the final hold year's NOI ("Sale in Year 4 … on Year 4 NOI"), though Airport's
    data carries `exitOnForwardNoi: true`.
  - Underwriter deals price on the NOI of the year after the sale.
- **C8. Detailed Underwriter capex timing.** On Example Canyon Flex, the "Paid from cash flow" LED project ($55,000,
  year 2) is funded in equity at closing.
- **C9. Negative years net against distributions** in asset multiples and Performance Attribution, instead of being
  counted as contributions.

---

## Checked and found right (my figure = the app's unless stated)

### Airport Flex Park (floating loan, rate cap, holdback, Model Fund I)

- **Sources and uses:** $7,814,180 = equity $3,134,180 + loan $4,680,000. Equity = 7,514,180 − loan funded at closing
  4,380,000.
- **Holdback draws:** monthly, mid-month, from the project list. Year 1 $250,000 (roof 36,000 × 5 from month 8, LED
  16,667 × 3, painting 20,000). Year 2 $50,000.
- **Year 1 debt service:** 4,380,000 × 5.91% + 48,750 dollar-years × 5.91% = 261,739.
- **Rates by year:** min(SOFR, SOFR strike) + 2%: 5.91, 6.16, 6.3722 and 6.29%. Debt service in years 2 to 4: 288,160,
  298,219, 294,372.
- **Sale and payoff:** sale 901,686 ÷ 6.75% = 13,358,312; sale costs 801,499; payoff 4,680,000.
- **Levered return:** IRR 31.91%, 2.89x, NPV at 8% $3.60M. Cash-on-cash 2.9, 8.3, 11.5 and 15.2%.
- **Unlevered return:** 19.16%, 1.93x on $7.788M.
- **Coverage and sizing:**
  - DSCR 1.77, 2.34, 2.81 and 3.06x. Debt yield 9.88% (full loan) and 9.99% (year-end).
  - LTV 65%; LTC 60.1% (4.68 ÷ 7.788).
  - Sizing maxima: DSCR $6.26M, LTC $5.84M, DY $5.78M.
  - Monthly payment $23,049. Extension fee $62,000 in year 3.
- **Asset waterfall (its own terms, annual):** promote $1,626,233, LP $6.53M, LP IRR 24.69%, GP 70.4%, 8.08x, GP ROE
  708%.
- **Rent roll (my own monthly sim):**
  - Vacancy 33,461, 34,481, 28,350 and 58,436, the same to the dollar.
  - Gross rent within 0.25%. Credit loss, EGR, management fee and the $9,600 fees/reserves are exact.
- **Stress:**
  - The base case is returned exactly.
  - Exit cap +50 bp: my 28.60%, app 28.6%. +100 bp: 25.5%.
  - Vacancy +2 / +5 pts: my 30.57% / 28.51%, app 30.6% / 28.5%.
  - Every other factor lowers the IRR, except rate (F1).

### Example Gateway Industrial Park (the closed sale)

- **Sale and returns:** net proceeds 85,650,000 − 5,139,000 − 32,145,727.89 = 48,365,272. Dated XIRR 21.76%, 2.22x,
  profit 28,565,077, NPV 8% dated $14.66M.
- **Year 5 is 15/365 of the year:** NOI 222,772 → 5.42M full year.
- **Payoff:** about the formula (25-year amortization at 4.5%, 15 days of principal about $29,300, against $29,272).
- **Sizing:** LTV binds. Next test (debt yield) $33.05M, cushion 2.7%. DSCR $47.00M, LTC $40.41M.
- **Agreement across pages:** Track Record, Cash Flow and Asset Return agree on 21.8%, 2.22x, $28,565,076 and
  $48,365,272.

### Other assets

- **Summit, Foundry, Orchard:** loans sized by DSCR at the capped rate. Summit 2,820,008 ÷ (7.1% × 1.25) = $31,774,735.
  Orchard $30,971,222. Foundry LTV $31.2M.
- **Cushions:** Summit 4.3% and Foundry 28.4% match Asset Summary.
- **Every asset statement foots** except Lakeshore (F5).

### Underwriter

- **Quick, Example Crossroads Logistics:**
  - NOI 614,000 × 1.03^(y−1) less 5%.
  - Sale on year-5 NOI: 656,509 ÷ 5% = 13,130,186.
  - Interest-only debt service; CM fee $144,000.
  - IRR 7.87%, 1.35x, profit $1,619,825. Going-in 6.08%, DSCR 1.65x, debt yield 9.3%.
  - The whole exit cap table (4.0% to 7.0%) matches.
- **Detailed, Example Canyon Flex:**
  - Expenses 75,350 (reassessed tax at 1.1% of price) + 12,600 + 39,600 = 127,550.
  - Year-1 base rent and free rent within 0.3% by my rent roll. Each "By year" row foots.
  - Sale 555,541 × 0.95 ÷ 5% = 10,555,279.
  - Equity includes the 1% origination: $3,332,069.
  - IRR 12.70%, 1.62x.

### Waterfall engine

- **Hand cases** (worked by hand first, then run through `computeWaterfall`):
  - A: $100 in, $150 at 3 years, 8% pref, 100% catch-up, 80/20. LP 140, GP 10.
  - B: $120 back. LP 120, GP 0.
  - C: 50% catch-up. LP 140, GP 10.
  - D: tiers 80/20 to 12%, then 70/30, $200 back. LP 175.0616, GP 24.9384.
  - E: 10% GP co-invest. LP 126, GP 24, promote 9.
  - F: yearly income 10/10/120. LP 132, GP 8.
- **Joint venture fund waterfall,** rebuilt from the app's quarterly flows with my own engine: LP capital $74.76M, LP
  distributions $107.90M, LP IRR 10.70%, GP IRR 16.9%, promote $2.48M. All match.
- **Model Fund I,** same rebuild (call dates approximated): LP distributions $108.87M against $108.92M, LP IRR 30.2%
  against 30.1%, promote $28.87M against $28.82M. Matches within the dating.
- **GP Economics:** joint venture split 75/25 promote and 50/50 capital ($1.86M, $0.62M, $2.05M each). Model Fund I
  party split reproduced. Totals match Portfolio Return.

### Fund level

- **Gross IRRs (my quarterly spreading by days):** joint venture 12.14% (12.1%); Model Fund I 32.99% (33.0%).
- **Joint venture calendar-year flows:** match the page's "Combined Cash Flows by Calendar Year" to the dollar.
- **Interim IRRs:**
  - Separate account: 2026 Q3 17.40% (17.4%) and Q2 16.84% (16.8%).
  - The one-year cut-off falls on the right dates: joint venture 2023 Q1 n/m, Q2 shown; separate account 2024 Q1 n/m,
    2024 Q2 (exactly 366 days) shown; Model Fund I all n/m.
- **By year:** Model Fund I's fund NOI by calendar year (each asset's hold year shared by days) is 3.642, 9.400, 12.124,
  13.866 and 7.865 ($M), which matches the Portfolio Summary forecast column. The calendar years sum to the hold-year
  total of $46,896,462.
- **Fees:** Model Fund I fee 1.5%/4 × $95M LP commitments = $356,250 a quarter. Joint venture fees as in C5.

---

## Not done

- **Cap prices** (the Bachelier caplet strip) were not rebuilt; cap costs were taken as given.
- **Sub line interest and unused fees,** day by day, were not rebuilt.
- **Model Fund I net LP / net fund** were rebuilt only through the waterfall, from the app's own quarterly table (not
  from the sub line upward).
- **The separate account's waterfall** was not rebuilt.
- **Full rent-roll NOI** was checked on one asset only (Airport). TI and leasing commissions by unit were not
  rebuilt.
- **Not opened:** as-of reports for past dates, PDF and Excel footing, the leap-day and Pacific-evening cases (the
  waterfall's pref accrues on days/365, so a leap year accrues a day more than a year, which is an accepted
  convention), Distribution Analysis, Benchmarking's PME figures, and the realized/unrealized split on Valuation (E42
  is already open).
- **Rate stress** was rebuilt on Airport and on the joint venture (approximated balances) only.

## Scripts (`/tmp/claude-0/s/518063683056/scratchpad/review/financial/`)

Run browser scripts with `node -r /home/user/underwriting-calculator/tests/e2e/clock.cjs <script>`.

- **`fin.py`:** IRR, NPV, XIRR, XNPV.
- **`wf.py`:** my waterfall.
- **`kat.cjs`:** the six known-answer cases through the app's function.
- **`fundgross.py`:** quarterly spreading and joint venture gross.
- **`mfund.py`:** Model Fund I gross and NOI by calendar year.
- **`jvwf.py`, `mfwf.py`:** fund waterfalls from the page tables.
- **`rr.py`:** Airport rent roll.
- **`parsecf.py`:** footing.
- **`dump.cjs`:** page dumps (`airport.txt`, `gateway.txt`, `more1.txt`, `mfcf.txt`, `pr_jv.txt`, `pr_mf.txt`,
  `jvmore.txt`, `uw.txt` via `uw.cjs`).
- **`stress.cjs`, `stress_rate.cjs`:** stress pages.
- **`dry.cjs`:** dry powder entry test (F4).
