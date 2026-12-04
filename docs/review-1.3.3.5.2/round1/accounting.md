# Accounting review, release 1.3.3.5.2, round 1

Reviewer: accounting (fund controller). Firm: the fully loaded sample firm (`firm.state.json`), app at
http://localhost:8790/underwriting-calculator/, clock 11/27/2026. Every expected figure below was worked by hand
from `firm.ws.data` (assets, terms, capital activity, valuations, sample documents). Code was read only after a
figure was worked, to find the cause of a difference. The fund-admin checklists (nav-tieout, roll-forward,
gl-recon, accrual-schedule) were followed by hand.

Verdict key: **RIGHT** (arithmetic shown), **WRONG** (a defect), **CHOICE** (accepted methods differ; for the owner).

---

## Findings

### AC1 · WRONG FIGURE · "Fund NAV" leaves out the fund's own debt and cash
- **Where:** Portfolio Return > NAV (all three portfolios), the Valuation top row, the Performance Report's GAV/NAV.
- **Shown:** Model Fund I 2026 Q3 "Fund NAV $36.11M · Value − debt + reserves", with "Sub line $41.13M" in another
  column. JV 2026 Q2 "Fund NAV $63.17M" beside "LP NAV $98.71M".
- **What the books show:** a fund's NAV is all its assets less all its liabilities, the subscription line and fund
  cash included.
  - Model Fund I at 9/30/2026: 88.51 (value) − 52.74 (property loans) + 0.34 (asset cash) − 41.13 (sub line) =
    **−$5.02M** (a deficit: no capital called, $1.92M of fees and line interest paid with the line, and $3.50M of
    closing costs and cap premiums written off). By quarter: Q1 8.21 − 9.51 = −1.30M; Q2 21.48 − 24.58 = −3.10M.
    The roll ties by hand: Q1 −0.455M expenses − 0.86M closing costs and premiums written off + 0.02M cash kept =
    −1.30M. Q2 −0.624M expenses − about 1.28M written off + 0.10M cash kept = −1.80M, so −3.10M.
  - JV at 6/30/2026: the Gateway sale closed that day and its $48,365,272 net was paid out on 7/15. The cash was
    the JV's at the quarter end: 63.17 + 48.37 = **$111.54M**, not $63.17M. LP NAV ($98.71M) does count it, so the
    two NAV figures on one row are on different bases.
- **Size:** Model Fund I −$41.13M at Q3 (36.11 shown, −5.02 by the books); JV +$48.37M at Q2.
- **How to see it:** Portfolio Return > NAV, Model Fund I, then the JV at 2026 Q2.
- **Release:** older (the NAV table). This release made the line balance include the expense draws (E47), which is
  right; the label and basis are older. Either relabel the figure "Asset equity" or deduct the line and add fund cash.

### AC2 · DOES NOT TIE · The sold asset's IRR is 21.8% on five places and 17.5% on two
- **Where:** JV, Portfolio Return > Returns, "Underwritten vs. actual + projected": Gateway "17.54%". Asset Return
  (Gateway) waterfall: "Project IRR 17.5% → LP 70% / GP 30%". The same tab's asset table, Track Record, Cash Flow
  and Asset Return's Gross IRR all say **21.8%**.
- **By hand (XIRR, dated flows):** −23,363,000 on 6/15/2022; −627,345 on 6/15/2023; +113,377 on 6/15/2024;
  +1,372,167 on 6/15/2025; +2,596,370 on 6/15/2026; +48,473,508 on 6/30/2026 → **21.76%**. If the 16-day last
  year is treated as a full year (flows exactly a year apart) the IRR is 17.54%. That is what the two pages do.
- **Effect:** the Asset Return waterfall runs on a year that did not happen. Its hurdles are tested on 17.5%, so its
  "Net LP IRR 14.5%" and "GP promote $5.75M" are also off. Plan vs. actual says Gateway is 1.42 points behind
  underwriting (17.54% against 18.96%). In fact it is 2.8 points ahead.
- **Release:** in this release's own topic ("a closed sale is worked one way on Cash Flow, Asset Return and Track
  Record"). E61b covers only Cash Flow's unlevered IRR.

### AC3 · MANUAL / WRONG FIGURE · Asset Return's waterfall for a JV asset is not the JV agreement's
- **Where:** Asset Return, Example Gateway Industrial Park (and the other JV and separate account assets).
- **Shown:** "marginal … to the 18% IRR hurdle", GP promote $5.75M, LP multiple 1.92x. These are the asset's own
  deal terms: LP 90%, 9% pref, 100% catch-up, 12% and 18% tiers.
- **Should be:** the manual (§7.8) says "The LP / GP waterfall is the one the portfolio uses". The JVA says 8% pref,
  no catch-up, 80/20 to a 14% LP IRR, then 70/30. The JVA has no 18% hurdle.
- **By hand:** on the same dated flows under the JVA terms, a stand-alone deal-by-deal promote would be about
  **$3.1M** (LP 80% of the split above the pref), not $5.75M. In fact $0 was paid: the distribution notice says so,
  and that is right under the whole-JV reading of clause 4.1 (members had not yet got their capital and pref back:
  about $52.2M distributed by 7/15/2026 against about $82.5M contributed).
- **Release:** older.

### AC4 · WRONG FIGURE · "LP called %" divides LP calls by LP + GP commitments
- **Where:** Library > Reports, Performance Report (screen "LP called" and "LP capital called" in "Change vs last
  quarter"). The Excel pairs "Commitments 85,000,000" with "LP capital called 74,752,890".
- **Shown:** JV "$74.75M (87.9%)"; separate account "$25.30M (84.3%)".
- **Should be:** LP called ÷ LP commitments. JV 74.75 ÷ 76.50 (90% of 85) = **97.7%**. Separate account 25.30 ÷ 27.00
  = **93.7%**. Or show total called ÷ total commitments: JV 82.91 ÷ 85 = 97.5%, as Portfolio Summary does.
- **Release:** older.

### AC5 · WRONG FIGURE / DOES NOT TIE · GP Partners' "Unfunded" counts capital not yet called
- **Where:** Finance > GP Partners, Model Fund I.
- **Shown:** "Unfunded $2.38M" (committed $5.00M − invested $2.62M); each partner "Invested to date" (firm $1.49M,
  Fictional Capital $1.05M).
- **Books:** unfunded commitment = commitment − capital contributed. Model Fund I has called **$0** from LPs and the
  GP (Portfolio Return: "Called to date $0"; every purchase is on the line). So GP unfunded is **$5.00M** (firm
  $2.92M, Fictional Capital Partners $2.00M, Sample Family Office $0.08M). "Invested" is 5% of the $52.50M purchase
  equity, all of it still owed to the line.
- **JV and separate account:** RIGHT. JV 8.50 − 8.16 = 0.34M; separate account 3.00 − 2.71 = 0.29M. There the
  "invested" figure is capital called by the model.
- **Release:** in this release (E52 set "unfunded = committed less invested").

### AC6 · DOES NOT TIE · GP Economics and Total Economics "By year" put the sold asset's profit in 2027
- **Where:** Finance > GP Economics > By year, and Total Economics > By year, JV.
- **Shown:** 2026 "—"; 2027 promote $2.48M and co-invest profit $4.11M (GP Economics). Total Economics 2027:
  promote $1.86M and co-invest $2.05M. Each page's own note: "promote and co-invest profit in the year of each
  sale". The By asset tab lists Gateway as "Realized" (GP Economics $1.34M promote and $2.22M co-invest; Total
  Economics $1.01M and $1.11M).
- **Books:** Gateway was sold 6/30/2026 and its proceeds were paid 7/15/2026. The GP's co-invest gain on it
  (GP economics $2.22M, the firm's $1.11M) belongs in **2026**. The promote actually paid on it was **$0** (the
  distribution notice). So "Realized" is wrong for a promote never paid: it is projected, and the whole-JV
  waterfall pays it in 2027 Q4.
- **Release:** By year was reworked in this release (sharing by days); the sale-year placement looks older. E6
  covered the three different "realized" figures, not the year.

### AC7 · DOES NOT TIE · On the Capital card, the capital record's dry powder disagrees with the figure at its top
- **Where:** Portfolio Return > Capital, JV and separate account.
- **Shown:** JV top: "Called to date $82.91M · Dry powder today $2.09M". The capital activity table under it: every
  row "Called to date $0 … Dry powder $12.80M"; total "calls $0 … $12.80M". Separate account: top $28.01M called,
  $1.99M dry powder; table $4.57M.
- **By hand:** the table counts only the untagged purchases as called (JV 85 − 72.20 = 12.80; separate account
  30 − 25.43 = 4.57). The top also counts the model's later asset calls and fee calls (JV +$10.71M; separate account
  +$2.58M). One card, two dry powders. The second (2.09 / 1.99) agrees with Portfolio Summary.
- **Release:** in this release (E33's "untagged call against untagged purchases first").

### AC8 · DOES NOT TIE · JV distributions to LPs include $3.40M the record does not hold
- **Where:** Portfolio Return > NAV (Net LP "DPI 0.63x · $46.93M distributed"), the Performance Report
  (DPI, LP NAV movement), against Distribution Analysis ("Distributions by quarter": $0 in 2025 Q4 to 2026 Q2;
  "Recorded distributions from capital activity").
- **By hand:** the JV capital record holds one distribution: 7/15/2026, $48,365,272 (LP $43,528,745). LP total 46.93
  − 43.53 = **$3.40M**. That is the model's income distributions (LP 90% of 2025 Q4 $378,496, 2026 Q1 $557,793 and
  2026 Q2 $2.84M = 0.34 + 0.50 + 2.56). The LP NAV movement for 2026 Q2 shows "Distributions −2,556,380", but no
  such payment is recorded. Calls are the same: $82.91M "called" with no call in the record (the sample record holds
  the sale only).
- **Books:** capital accounts move only on recorded calls and distributions. Either the sample record should carry
  the JV's calls and income distributions (the "everything ties out" rule), or the pages should say these are
  model figures.
- **Release:** older (sample data).

### AC9 · DOES NOT TIE · Distribution Analysis reads one quarter's cash as the balance and skips the reserve policy
- **Where:** Portfolio Management > Distribution Analysis, 2026 Q3.
- **Shown:** separate account "Cash at quarter end $702,058 (projected)", distributable $603,517. Portfolio Return >
  NAV, same asset, same date: "Asset cash reserves **$1.63M**", DPI 0.00x (nothing distributed).
- **By hand:** reserves by quarter on Portfolio Return run 0.93M (Q2) → 1.63M (Q3), +$0.70M = the $702,058. So
  Distribution Analysis's "cash at quarter end" is the quarter's cash flow, not the cash held. It then keeps only
  3 months of opex ($98,541). Portfolio Return keeps the fund's stated reserve ("Keep 1 year(s) of reserves":
  a year of debt service, TI/LC and fees) and distributes nothing. Model Fund I shows the same pattern: reserves
  0.12M → 0.34M = +$0.22M, which equals Distribution Analysis's "$222,161".
- **Books:** distributable cash = cash on hand less the reserve the terms require. One policy, one balance.
- **Release:** older (E9 and E26 are related symptoms, not this cause).

### AC10 · DOES NOT TIE · Airport Flex Park: the sample settlement statement does not tie to the capital record or the cost
- **Where:** the sample "Airport Flex Park acquisition settlement statement", against Portfolio Return > Capital
  (1/30/2026 draw) and Valuation (cost $7.20M).
- **Statement:** price $7,200,000; buyer costs $288,000; seller credit $45,000; prorations $12,350; security
  deposits $26,400; loan proceeds **$4,680,000**; cash from buyer **$2,724,250**.
- **App:** line draw $3,134,180; loan at closing $4,380,000 (the $300,000 holdback undrawn); cost $7,200,000.
- **By hand:** 3,134,180 − 2,724,250 = 409,930 = 300,000 holdback + 26,180 cap premium + 45,000 + 12,350 + 26,400.
  Cost basis from the statement = 7,200,000 − 45,000 credit + 288,000 costs = **$7,443,000**. Prorations are income
  and expense; deposits are a liability. Not cost.
- **Release:** older (sample data). The model validation rule asks for exactly this trace (cost basis to the
  closing statement).

### AC11 · WRONG (treatment) · Interest rate caps are carried at $0
- **Where:** Valuation note "Closing costs and cap premiums are not in fair value"; NAV everywhere.
- **Books:** a purchased rate cap is a derivative asset carried at fair value until it expires. It is not cost of
  the property and not an immediate expense.
- **Size, using unexpired premium as a stand-in for fair value at 9/30/2026:**
  - Summit: $1,204,000 bought 2/28/2026, 5/12 left = $0.50M.
  - Foundry: $1,188,000 bought 11/15/2025, 1.5/12 left = $0.15M.
  - Orchard: $1,199,000 bought 6/30/2026, 9/12 left = **$0.90M**.
  - Model Fund I: about $0.15M across its seven one-year caps.
  - NAV is low by about JV $0.65M, separate account $0.90M, Model Fund I $0.15M. The dealer's mark-to-market
    would replace these estimates.
- **Release:** older. It could be a business-rule decision if the owner prefers to expense caps, but that is not
  GAAP for an investment company.

### AC12 · WRONG FIGURE (known: E42, baseline only) · Cost basis
Not re-reported as new. Baseline for the later fix, at 9/30/2026. App cost = price + the plan's capex schedule.
Paid = price + closing costs + capex spent ("Spent" from the business plan, which is as of today, so it is high for
9/30; Southpoint taken at $0 capex because it closed 9/30). Cap premiums are excluded (see AC11).

| Asset | App cost | Capital actually paid | Difference |
|---|---|---|---|
| Airport Flex Park | 7,200,000 | 7,200,000 + 288,000 + 129,500 = 7,617,500 (statement basis 7,443,000 + 129,500 = 7,572,500) | +417,500 |
| Route 9 Small Bay | 13,500,000 | 12,500,000 + 500,000 + 546,000 = 13,546,000 | +46,000 |
| Harbor Light | 9,983,333 | 9,800,000 + 392,000 + 536,800 = 10,728,800 | +745,467 |
| Ridgeway | 8,595,000 | 8,400,000 + 336,000 + 304,500 = 9,040,500 | +445,500 |
| Canal Street | 5,451,667 | 5,400,000 + 216,000 + 141,750 = 5,757,750 | +306,083 |
| Mill Creek | 14,800,000 | 14,800,000 + 592,000 + 568,750 = 15,960,750 | +1,160,750 |
| Southpoint | 9,100,000 | 9,100,000 + 364,000 = 9,464,000 | +364,000 |
| Eastside | 14,500,000 | 14,500,000 + 398,900 = 14,898,900 | +398,900 |
| Northgate | 5,200,000 | 5,200,000 + 167,660 = 5,367,660 | +167,660 |
| **Model Fund I** | **88.33M** | **92.38M** | **+4.05M** |
| Summit | 53,000,000 | 51,000,000 + 2,040,000 + 2,000,000 = 55,040,000 | +2,040,000 |
| Foundry | 51,500,000 | 48,000,000 + 1,920,000 + 3,500,000 = 53,420,000 | +1,920,000 |
| **JV (held)** | **104.50M** | **108.46M** | **+3.96M** |
| Orchard (separate account) | 52,700,000 | 50,500,000 + 2,020,000 + 2,200,000 = 54,720,000 | +2,020,000 |
| Gateway (sold; basis for realized) | 51,900,000 | 49,500,000 + 1,980,000 + 2,400,000 = 53,880,000 | +1,980,000 |

- **Unrealized gain:**
  - Model Fund I: app +$0.18M; books 88.51 − 92.38 = **−$3.87M**.
  - JV: app +$21.20M; books 125.70 − 108.46 = **+$17.24M**.
  - Separate account: app +$21.95M; books 74.65 − 54.72 = **+$19.93M**.
- **Note for E42:** its text names only capex. The larger part of the difference is the **closing costs** (about
  4% of price), which the app leaves out of cost as well as out of fair value. The fix should include them.
- The loans follow the same plan schedule (AC12a below).

### AC12a · WRONG FIGURE (same cause as E42) · Loan balances follow the plan's capex schedule, not the draws
- Debt at 9/30/2026 is the loan at closing plus the holdback "drawn" as the plan's capex schedule spends it. By hand:
  - Airport 4.38M (the $300k holdback excluded: RIGHT).
  - Route 9 8.125M: the whole $1.0M holdback, against $546k spent.
  - Harbor 6.153M = 5.97 + 0.1833 scheduled, against $536,800 spent: $136,800 over the $400k holdback, which only
    equity could have paid.
  - Total $52.74M, which ties to the page.
- **Books:** the lender's balance (actual draws). Route 9's loan is high by up to $0.45M, and because its value is an
  appraisal, NAV is low by the same.
- No draw records exist, so the exact figure cannot be checked (E37 and H4 are related).

### AC13 · WRONG (classification) · The NAV roll-forward's "Change in value" is a plug
- **Where:** Performance Report, "LP NAV movement" (PDF and Excel; not on the screen).
- **Shown (JV):**
  - Q1 2026: 94,892,297 + 305,081 − 502,014 + 3,088,857 = 97,784,222.
  - Q2: 97,784,222 + 308,471 − 2,556,380 + 3,169,444 = 98,705,757.
  - Q3: 98,705,757 + 311,861 − 43,528,745 + 1,389,123 = 56,877,997.
- **RIGHT:** each quarter's opening equals the last one's closing (checked Q4 2025 → Q3 2026).
- **But:** "Change in value" is worked as end − start − contributions + distributions, so it can never fail to tie.
  It lumps income, realized gain (the Gateway sale in Q2), unrealized gain and the promote accrual together. The books
  show net investment income, net realized gain and the change in unrealized gain separately. Until that split
  exists, the roll-forward cannot catch an error.
- Model Fund I's movement is all "n/m" or $0 (see AC1).
- **Release:** older.

### AC14 · CHOICE · Equity multiple nets a year-1 shortfall against distributions
- Track Record and Cash Flow: Gateway 2.22x = 51.93 ÷ 23.36 (the year-1 −$627,345 netted out of distributions).
- Gross contributions basis (ILPA style): (0.113 + 1.372 + 2.596 + 48.474) ÷ (23.363 + 0.627) = **2.19x**.
- Profit $28,565,076 is the same either way (RIGHT).

### AC15 · CHOICE · Management fee basis and who bears it
- **Fee on LP commitments only:** Model Fund I, 1.5% × $95M; the LPA says "Commitments" ($100M). This is the usual
  practice (the GP is not charged on its own commitment), but the LPA wording should say so. If the LPA means all
  commitments, the difference is $75,000 a year in the investment period.
- **No fee for part quarters:** fees are charged quarterly in advance on the opening basis, so an asset bought
  mid-quarter pays nothing until the next quarter. JV:
  - Gateway 6/15–6/30/2022: 21.03M × 0.75% × 16/365 = $6,913.
  - Summit 2/28–3/31/2023: 22.46M × 0.75% × 32/365 = $14,765.
  - Foundry 11/15–12/31/2023: 21.49M × 0.75% × 47/365 = $20,756.
  - About **$42k** never charged. Many agreements charge from the date capital is invested.
- **Who pays:** in the JV and separate account the fee is called from the LP alone (JV 2022 Q3: LP $181,738 =
  90% × 158,125 + fee 39,425; GP $15,813). In Model Fund I the fee and line interest are drawn on the line and
  repaid out of fund income before the waterfall, so the GP's 5% bears about 5% × $4.81M ≈ $0.24M of a fee charged
  only on LP commitments. Pick one treatment; the books charge the fee to the partners it is assessed on.

### AC16 · CHOICE (small) · Line interest to date uses today's forward curve; November's accrual is not counted
- My recompute: rate = 30-day average SOFR + 1.75%, Actual/360 on the daily balance, unused 0.25% on $80M less the
  balance, interest drawn monthly. It gives Q1 interest $50,461 against the app's 45,074 + 5,332 = $50,406 (RIGHT)
  and unused $47,777 against $48,014 (RIGHT, to 0.5%). Months Jan–Oct are within 0.2%.
- **But:** every past day is priced at the 11/21/2026 curve's first point (3.93%), not the SOFR that applied that
  day. The books take the lender's statement.
- Interest accrued 11/1–11/27 (about 55.0M × 5.68% × 27/360 ≈ **$0.23M**) is not deducted from dry powder until it
  is drawn on 11/30.

### AC17 · DOES NOT TIE · Two definitions of LP yield
- Distribution Analysis (JV 2026 Q3): "2.89% annualized, on contributed capital" = 539,279 × 4 ÷ 74.75M. The capital
  base still includes the $43.53M returned to LPs on 7/15/2026.
- Portfolio Return defines "LP yield = quarter's LP income × 4 ÷ LP capital outstanding": about 539,279 × 4 ÷
  (74.75 − 43.53) ≈ **6.9%**.
- One definition should be used; the books measure yield on unreturned capital.

### AC18 · WORDING/LAYOUT (small) · A sold asset in a later quarter's distribution table
- JV Distribution Analysis 2026 Q3 lists "Example Gateway Industrial Park … Working capital $4,228" three months
  after its sale.

### AC19 · CHOICE · The leverage limit leaves out the subscription line
- Reports > Portfolio limits: "Aggregate leverage 59.6% (property loans ÷ value)" against LPA 6.3(a) "Aggregate
  leverage may not exceed 65% of aggregate gross asset value".
- With the line: (52.74 + 41.13) ÷ 88.51 = **106%**. Many LPAs carve sub lines out, but this excerpt does not.
  For the owner, with the agreement.

### AC20 · CHOICE (presentation) · Budget lines below NOI
- **Airport, year to date to 2026-10:** NOI 346,809 − TI, leasing and capital 58,106 − rate caps and extension
  fees 20,389 − construction and asset management fees 3,852 − debt service 196,304 = 68,158. Shown $68,157:
  **RIGHT, foots.**
- **Summit:** 4,196,662 − 985,508 − 136,917 − 9,757 − 1,514,513 = 1,549,967: **RIGHT.**
- **Classification:**
  - TI, leasing and capital: capital. RIGHT.
  - Rate caps and extension fees: financing. RIGHT.
  - Debt service: financing. RIGHT.
  - "Construction and asset management fees" mixes a capital item and an operating item. The books capitalize the
    1.5% construction management fee with the project; the asset management fee is an expense. Cash flow is the
    same either way.
  - The rate cap line spreads the cap bought at the end of the hold year (Airport $27,186, for year 2) ÷12 across
    year 1. That is neither cash (a lump on 1/30/2027) nor accrual (the year-1 cap, $26,180, amortized: 9/12 =
    $19,635 against $20,389 shown).
  - "Refinance proceeds, net" and "Other items below NOI" appear on no sample asset; not checked.
- **PM fee basis:** the 5% property management fee is on revenue before expense recoveries (Summit 225,789 ÷
  (5,134,118 − 618,333) = 5.00%). The JVA and SMA say "5% of each property's revenue". Including recoveries would add
  about $37k a year on Summit. CHOICE.

---

## Treatment by treatment

**1. Cost basis.** WRONG (known: E42). Baseline in AC12. Closing costs are left out as well as the capex timing.
The Airport settlement statement gives $7,443,000 before capex (AC10).

**2. NAV.**
- Model Fund I Q3, asset level, by hand: 88.51 − 52.74 + 0.34 = 36.11 (RIGHT as asset equity).
  - GAV = 7.60 + 13.28 (appraisals) + 9.8 + 0.1833 + 8.4 + 0.195 + 5.4 + 0.0517 + 14.8 + 9.1 + 14.5 + 5.2 = 88.51.
  - Debt = 4.38 + 8.125 + 6.1533 + 5.055 + 3.3117 + 8.42 + 5.215 + 8.70 + 3.38 = 52.74.
- Q1: 19.70 − 11.505 + 0.02 = 8.21. Q2: 52.58 − 31.22 + 0.12 = 21.48.
- JV: Q1 2026 201.80 − 95.15 + 3.44 = 110.09; Q3 125.70 − 62.97 + 2.54 = 65.27 (RIGHT as asset equity).
- Separate account Q3: 74.65 − 30.97 + 1.63 = 45.31 (RIGHT as asset equity).
- As the fund's NAV: WRONG (AC1). Loans: holdbacks not yet scheduled are excluded (RIGHT), but the schedule is the
  plan's, not the lender's (AC12a).
- **Reserves:** the model's retained operating cash at each asset, up to a year of debt service, TI/LC and fees.
  Cash belongs in NAV (RIGHT to include), but it should be the cash actually held. It is a projection, and
  Distribution Analysis uses a different figure for the same cash (AC9).
- Rate caps are missing (AC11).

**3. Roll-forward.**
- LP NAV movement ties quarter to quarter (RIGHT), but only by a plug (AC13).
- My own asset-level roll, Model Fund I Q2 → Q3: 21.48 + 15.71 new purchase equity (Canal, Mill Creek, Northgate,
  Southpoint) − 1.48 closing costs and premiums written off + 0.40 Airport appraisal + 0.60 Route 9 appraisal over
  its Q2 carrying value − 0.82 Route 9 holdback drawn + 0.22 cash kept = 36.11. RIGHT.
- Fund level: AC1.

**4. Capital accounts.**
- Model Fund I: commitments LP $95M / GP $5M; called $0 / $0; distributed $0; unfunded $95M / **$5M** (GP Partners
  shows $2.38M: AC5).
- JV: LP $76.5M / GP $8.5M; called LP $74.75M + GP $8.16M = $82.91M (Portfolio Summary $82.91M, RIGHT); unfunded LP
  $1.75M + GP $0.34M = $2.09M = dry powder (RIGHT).
- Separate account: LP $27M / GP $3M; called $25.30M + $2.71M = $28.01M (RIGHT); unfunded $1.70M + $0.29M = $1.99M
  (RIGHT).
- Calls never above commitments: RIGHT, in total and by LP and GP. No term makes distributions recallable; the app
  does not add them back (RIGHT).
- The JV's "actual" calls and income distributions are the model's (AC8). LP called % is wrong (AC4).

**5. Credit line (Model Fund I).**
- Balance 11/27 = purchase draws $52,496,730 + expense draws (4 fees × 356,250 + interest Jan–Oct $1,076,331 =
  $2,501,331) = $54,998,061 → $55.00M. RIGHT.
- 9/30 balance $41.13M with the expense draws: RIGHT (E47 fixed).
- Rate, day count and unused fee: RIGHT (AC16).
- Who bears it: the fund (all partners), CHOICE (AC15).
- Facility within the LPA's 80% of unfunded commitments (80M against 55M): RIGHT.
- Dry powder = 100 − 0 − 55.00 = **$45.00M**: RIGHT. Not double counted: a later call repays the line, so called
  rises and the line falls by the same amount (2027 Q1 call $9.05M, line 56.69 → 47.64).
- JV 85 − 82.91 − 0 = 2.09; separate account 30 − 28.01 = 1.99: RIGHT (but see AC7).
- Left out: November interest accrued, about $0.23M.

**6. Fees.**
- **Model Fund I management fee:** 1.5% × $95M ÷ 4 = $356,250 a quarter from 1/1/2026. To date 4 × 356,250 =
  $1,425,000 ("$1.43M"): RIGHT. After 12/31/2027 the basis is invested capital, 95% × 52.50 = 49.875M → $187,020 a
  quarter, falling after each 2030 sale: RIGHT.
- **JV:** 0.75% × LP invested 64.98M ÷ 4 = $121,833; after the sale 43.95M → $82,408 from 7/1/2026. To date
  $1,746,008 ("$1.75M"): RIGHT.
- **Separate account:** 1.25% × 22.886M ÷ 4 = $71,516: RIGHT.
- Acquisition and disposition fees 0% by the terms, $0 shown: RIGHT.
- Construction management 1.5% of spend: Gateway Y1 42,369 = 1.5% × (2.4M capex + about $425k TI): RIGHT.
- Property management 5%: Gateway Y1 145,464 = 5% × EGR 2.91M: RIGHT (basis CHOICE, AC20).
- **By year shared by days:** accrual-correct for fees earned evenly over a hold year (RIGHT), and applied the same
  way to NOI (Portfolio Summary: "NOI is shared between the calendar years it crosses, by days"). The sale-year
  placement is wrong (AC6).

**7. The sold asset.**
- Closing statement: 85,650,000 − 5,139,000 (6.0%) − 32,145,728 = 48,365,272. It ties to the app and to the
  distribution notice: RIGHT.
- Payoff: 32,175,000 less about half a month of amortization in year 5 (about $29k): RIGHT within D4's known
  straight-line issue.
- **Realized gain (books):** 80,511,000 net of selling costs − 53,880,000 cost = **$26.63M**. The app shows no
  realized gain line; its basis would give 80.511 − 51.90 = $28.61M (AC12). Track Record's "Profit $28,565,076" is
  equity profit (income, financing and sale), a different measure: RIGHT as labelled.
- Left NAV and unrealized at 6/30/2026: RIGHT (Q2 GAV 124.30 = 76.25 + 48.05). But the cash is missing from Fund NAV
  (AC1).
- Distribution split LP 43,528,745 / GP 4,836,527 = 90/10, promote $0: RIGHT under the whole-JV waterfall.
- Realized promote: $0 RIGHT on GP Partners; "Realized" $1.34M / $1.01M on the By asset tabs is wrong (AC6).
- Track Record IRR **21.8%** (my XIRR 21.76%): RIGHT. Multiple 2.22x: CHOICE (AC14). It shows 17.5% elsewhere
  (AC2).
- Last year's income to the sale date only: year 5 NOI 222,772 = 5,081,986 × 16/365: RIGHT. Debt service 88,134 is
  about 15 days: the day count differs from the NOI by a day (immaterial).

**8. Realized against unrealized, in total (books, 9/30/2026).**
- Model Fund I: realized $0; unrealized **−$3.87M** (app +$0.18M).
- JV: realized **+$26.63M** (Gateway, Q2 2026), with its Q1 unrealized of 78.95 − 53.88 = $25.07M reversed in Q2;
  unrealized on the held assets **+$17.24M** (app +$21.20M).
- Separate account: realized $0; unrealized **+$19.93M** (app +$21.95M).
- Each statement ties to the one before it (LP NAV movement; NAV table quarter to quarter): RIGHT. No page shows
  realized and unrealized separately (AC13).

**9. Distributions (separate account, 2026 Q3, by hand).**
- 702,058 − 98,541 working capital = 603,517. Split 90/10 = 543,165 / 60,352: RIGHT, because the LP pref accrued
  since 2023 is unpaid, so everything is still in the pro rata tier.
- But the cash is the quarter's flow, not the balance, and the fund's 1-year reserve policy is not applied (AC9).
  The fund minimum ($143,031 = 2 × 71,516) is not held back (E26, known).
- Model Fund I: $109,604 "held by the waterfall" because LPs have funded nothing: RIGHT under the LPA.

**10. Budget lines below NOI.** RIGHT footing; classification CHOICE (AC20).

---

## What I checked and found right (short)
- Asset-level NAV arithmetic for all quarters shown.
- Purchase equity draws against price + costs + premium − loan at closing for the seven sample assets (for example,
  Airport 7.2 + 0.288 + 0.02618 − 4.38 = 3.13418).
- Sub line balance, interest and unused fees.
- Dry powder for all three portfolios.
- Management fee arithmetic for all three portfolios.
- The sale's closing figures and distribution split, and the sold asset's IRR (XIRR) and profit.
- LP NAV movement continuity.
- The capital account totals for the JV and separate account.
- Budget footing on two assets.
- The JV's 6/30 sale removed from GAV and unrealized gain.

## What I could not check, and why
- **Actual loan draws and holdbacks:** no lender statements or draw records in the sample.
- **Actual SOFR history:** the app has only the 11/2026 forward curve.
- **Rate cap fair values:** no dealer marks.
- **Capex spent at 9/30:** the business plan's "Spent" is as of today and mostly undated; invoices exist for a few
  jobs only.
- **Settlement statements:** none for any purchase except Airport, and none for the JV and separate account assets.
- **Loan sizing:** the JV and separate account loans are below 65% LTV (Summit $31.77M, Orchard $30.97M) and there
  is no loan agreement to trace them to.
- **Refinance and other below-NOI lines:** no sample asset has them.
- **Performance Report PDF:** I read the Excel export only.
- **Clawback:** no clawback terms in any agreement excerpt.
