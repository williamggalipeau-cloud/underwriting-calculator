// 1.2.6 (user, 11/30): "I like the how this works link in the home page. Can we add that to the following tabs:
// Underwriter, Portfolio Impact; Distribution Analysis, Return Stress Testing, Sell Hold Analysis." and "all the tabs in the
// finance section as well". Each tab's note: one short line, then the rules behind the link. The wording follows the
// user manual's section for the tab (§ in `manual`), and tests/node/release126.test.cjs holds the two together.
// GP Partners and Total Economics already carried the link (components/GpPartners.jsx, components/FirmEconomics.jsx).
export const HOW_IT_WORKS = {
  quick: {
    manual: "7.2",
    short: "A deal's returns from its NOI, its loan and its sale.",
    points: [
      "NOI: Quick takes year 1 NOI and a growth rate. Detailed builds each year from the rent roll, leasing assumptions and expenses.",
      "Loan: the smallest of the loan-to-value limit and, in Detailed, the debt service coverage and debt yield tests. Floating is SOFR (limited by the rate cap) plus the spread; fixed is the rate you type.",
      "Equity at closing = price + closing costs + loan fees + rate cap + capital plan − the loan.",
      "Sale price = exit NOI ÷ exit cap rate, less sale costs and the loan payoff.",
      "IRR and equity multiple are worked out on the equity in and each year's cash to equity, sale included.",
      "Returns by exit cap rate reruns the whole model at each cap rate from 4.0% to 7.0%; the deal's own exit cap is the Base case row.",
    ],
  },
  impact: {
    manual: "7.37",
    short: "What a portfolio looks like with a pipeline deal in it, before you buy it.",
    points: [
      "Choose the portfolio and tick the candidates: pipeline deals not yet in a portfolio. Nothing changes the portfolio until you press Add to fund.",
      "With vs. without: the portfolio's IRR and multiple (gross and net to investors), GP promote, equity, dry powder, largest tenant and state shares, loan to value, and each limit before and after. New breaches are in red.",
      "Compare candidates ranks each deal alone by its effect on the net investor IRR.",
      "Break-even price is the highest price at which the portfolio's net investor IRR stays at or above its target with no new breach.",
      "A saved scenario is frozen with its inputs, results, who saved it and when.",
    ],
  },
  distributions: {
    manual: "7.34",
    short: "How much the portfolio can distribute for a quarter, and how it splits.",
    points: [
      "Asset cash: each asset's cash at quarter end (uploaded from Yardi, typed, or the model's projection), less lender reserves, committed tenant and capital costs, and 3 months of operating expenses kept back.",
      "Portfolio cash: the portfolio's own cash less 6 months of its expenses, then any repayment the subscription line requires.",
      "Distributable cash = asset cash + portfolio cash available − the subscription line repayment.",
      "The distribution (a percent of distributable cash or an amount) is split between investors and the GP by the portfolio's waterfall.",
      "Yield = the investors' distribution × 4 ÷ their contributed capital, and ÷ their net asset value.",
    ],
  },
  stress: {
    manual: "7.18",
    short: "How the returns move when things go worse than planned.",
    points: [
      "Each slider worsens one input and reruns the asset's model: vacancy, rent or NOI growth, interest rate, exit cap, operating expenses, and construction, tenant and capital costs.",
      "Base case figures are in grey; stressed figures are in colour.",
      "On an asset with a rent roll, added vacancy takes that many points of gross rent each year, on top of the vacancy its leases already produce; on an asset without one it is added to the vacancy rate, and renewals and downtime worsen to match.",
      "A rate increase is added to the spread (floating) or to the fixed rate.",
      "The portfolio effect reruns the stressed asset's cash flows inside its portfolio and recomputes the portfolio's IRR.",
    ],
  },
  // 1.2.12 (user, 12/1: "make sure you add a how this works to the How unusual is this stress section"): a section's note, not a tab's.
  dataservice: {
    manual: "7.86",
    short: "Bring in the files of a paid data service, and what Baywise does with them.",
    points: [
      "Choose one or more files as they came from the data service. Baywise reads Green Street's Standardized Downloads (cap rates, growth, grades) and its sales comps, rent comps and grades downloads, and says what each file holds before anything is kept.",
      "Each of your submarkets is paired with the service's market, suggested by name. You confirm it and it is remembered. Figures are kept for matched markets only, with the service's own averages.",
      "What is kept is saved with your firm's data only, marked with the service, the file's name and its \"as of\" date. Licensed figures never ship with Baywise and no other firm sees them. The file itself is not stored.",
      "Forecasts are kept apart: a period that had not ended on the file's \"as of\" date is never used to measure history.",
      "The Return Stress Testing odds use the service's history for the asset's market as a rung of the ladder, after your own submarket and metro history and before the national public series: cap rates for the exit cap rate, rent growth for rent growth.",
      "Green Street's files have no vacancy series, so vacancy is worked out: supply growth less demand growth stands in for the year's change in vacancy, and the table says so.",
      "Market rents move far more from year to year than the rents in your leases, so read the rent growth figure with care. You can type your own figure in the Return Stress Testing table.",
      "Sales comps, rent comps, grades and cap rates by submarket and zip code are held for the comps, leasing and asset screens that follow.",
    ],
  },
  markethistory: {
    manual: "7.85",
    short: "Where the Return Stress Testing odds get their history, and how to check it.",
    points: [
      "Public history ships with Baywise: the last published figure of each finished quarter, as received from its source. Overnight interest rates come from the New York Fed; construction cost, operating cost and industrial rent indexes come from the Bureau of Labor Statistics, and the card shows which are loaded. These are real public figures, the same for every firm.",
      "The overnight rates refresh by themselves once a quarter has finished and someone who can edit opens Market Data. What a refresh brings in is kept with your firm's data and never replaces a figure already held.",
      "Every figure is measured the same way: the yearly change at each quarter end, and one standard deviation of those changes.",
      "The Return Stress Testing tab takes each factor's standard deviation from the best history there is: the asset's submarket, then its metro (all your submarkets there), then its market from a data service you have uploaded, then a national public series, then a stated default.",
      "It is blended by years of data: each year of history takes a tenth of the weight still unassigned, so ten years stand alone and two years count for a fifth. A history that barely moves is set aside.",
      "No free public source has vacancy or cap rates by market, so those rest on your uploads and the defaults.",
      "Export to Excel gives one file: every figure as received with its source and date, and the working down to each standard deviation as live formulas.",
    ],
  },
  stressodds: {
    manual: "7.47",
    short: "How likely a stress like this is in any one year.",
    points: [
      "Each factor you move shows the odds of a move that large or larger in one year, in the direction that hurts: its size is divided by that factor's standard deviation (a typical one-year move) and read off a bell curve.",
      "Up to 1 standard deviation is Plausible (about 1 year in 6, or more often); over 1 and up to 2 is Unlikely (down to about 1 year in 44); over 2 is Highly unlikely.",
      "A return this bad or worse: 2,000 years are simulated with the factors moving together as they tend to, the asset's model is run for each, and the odds are the share of those years whose IRR is as bad as the stressed case or worse. It is worked out again by itself when you move a factor.",
      "These moves all together: the share of 100,000 simulated years in which every factor you moved is at least as far out as you set it. One move alone shows its own odds.",
      "The two answers often differ by a lot: the exact stress can be rare while many other mixes of moves do the same damage to the return.",
      "A standard deviation comes from the best history there is: the asset's submarket in your Market Data, then its metro, then its market from a data service you have uploaded, then a national public series, then a default, blended by years of data (Market Data, History for stress testing). You can change any of them in the table.",
      "The odds assume moves follow a bell curve. Property markets have bad years more often than that, so read them as a guide.",
    ],
  },
  sellhold: {
    manual: "7.23",
    short: "Sell now, hold, or refinance and hold, compared on the same footing.",
    points: [
      "Value on the decision date = NOI over the next 12 months ÷ the cap rate. Net proceeds = value − sale costs − the loan balance.",
      "Sell now: the net proceeds today.",
      "Hold to year n: the cash flows after the decision date, then a sale valued the same way.",
      "Refinance and hold: a new loan sized to the lower of loan to value and debt service coverage repays the old one; any cash out is paid on the decision date.",
      "Forward IRR treats today's net proceeds as the money invested by holding. It is compared with the portfolio's hurdle.",
    ],
  },
  gpecon: {
    manual: "7.49",
    short: "What the GP side earns: its return on invested capital and its share of the promote.",
    points: [
      "Promote: what the portfolio's waterfall pays the GP beyond its capital's own share. It is a capital gain, counted in the year each asset is sold.",
      "Co-invest profit: the GP's return on its own capital at its share, also counted when an asset is sold.",
      "Shown in total, then split by GP party, using each party's share of the GP capital and of the promote.",
      "The parties, fees and promote split come from each portfolio's terms (Edit Portfolio, step 2, Parties and economics).",
      "Where a portfolio has actual capital activity, actuals are used to date and the model after that, as on Portfolio Return.",
    ],
  },
  sponsorecon: {
    manual: "7.55",
    short: "The operator's fee revenue, fee by fee and portfolio by portfolio.",
    points: [
      "One row a portfolio: asset management, property management, construction management and acquisition / disposition fees, then Total fees.",
      "The last row, All portfolios, totals each fee.",
      "A fee paid to an outside provider (outsourced property or construction management) is nobody's revenue here and is shown separately.",
      "Revenue Yield = fee income over the portfolio's life ÷ committed capital.",
      "The operator's share of the promote is on Total Economics, not here.",
    ],
  },
};
export const HOW_IT_WORKS_TABS = Object.keys(HOW_IT_WORKS);
// The Finance tabs that carried the link before 1.2.6, each in its own component.
export const HOW_IT_WORKS_ALREADY = ["gppartners", "firmecon"];
