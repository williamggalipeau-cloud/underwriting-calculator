// 1.2.6 (user, 11/30): "I like the how this works link in the home page. Can we add that to the following tabs:
// Underwriter, Portfolio Impact; Distribution Analysis, Return Stress Testing, Sell Hold Analysis." and "all the tabs in the
// finance section as well". Each tab's note: one short line, then the rules behind the link. The wording follows the
// user manual's section for the tab (§ in `manual`), and tests/node/release126.test.cjs holds the two together.
// GP Partners and Total Economics already carried the link (components/GpPartners.jsx, components/FirmEconomics.jsx).
// 1.3.2: the Closing Calendar is one page with two tabs (Acquisitions and Dispositions), so both tabs carry the same note.
const CLOSING_CALENDAR = {
  manual: "7.71",
  short: "Every dated milestone of the purchases and sales in process, on one calendar.",
  points: [
    "Purchases are Pipeline deals at LOI or Under contract. Sales come from Assets for Sale, from listing through closing.",
    "Each date is typed on the deal: Pipeline, Contract dates, for a purchase; Assets for Sale for a sale. A blank date is left off.",
    "All, Purchases and Sales choose what shows. Opened from Acquisitions the calendar starts on Purchases; opened from Dispositions it starts on Sales.",
    "Month, List and By deal are three views of the same dates. Export Excel and Export PDF hold what is showing.",
    "Add event adds a date of your own. It must belong to a purchase or a sale.",
    "Under By deal, tick Done on a date. A date that has passed and is not ticked shows past due, unless it records something that happened, such as P&S signed.",
  ],
};
export const HOW_IT_WORKS = {
  quick: {
    manual: "7.2",
    short: "A deal's returns from its NOI, its loan and its sale.",
    points: [
      "NOI: Quick takes year 1 NOI and a growth rate. Detailed builds each year from the rent roll, leasing assumptions and expenses.",
      "Loan: the smallest of the loan-to-value limit and, in Detailed, the debt service coverage and debt yield tests. Floating is SOFR (limited by the rate cap) plus the spread; fixed is the rate you type.",
      "Equity at closing = price + closing costs + loan fees + rate cap + capital plan − the loan.",
      "Sale price = exit NOI (the NOI of the year after the sale) ÷ exit cap rate, less sale costs and the loan payoff.",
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
      "Reset puts the candidates and Compare against back to how the page opened. Saved scenarios are kept.",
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
      "Reset puts Distribute back to 100% of distributable cash. Proposals and paid distributions are kept.",
    ],
  },
  stress: {
    manual: "7.18",
    short: "How the returns move when things go worse than planned.",
    points: [
      "Each slider worsens one input and reruns the asset's model: vacancy, rent or NOI growth, interest rate, exit cap, operating expenses, and construction, tenant and capital costs.",
      "Base case figures are in grey; stressed figures are in colour.",
      "On an asset with a rent roll, added vacancy takes that many points of gross rent each year, on top of the vacancy its leases already produce; on an asset without one it is added to the vacancy rate, and renewals and downtime worsen to match.",
      "A rate increase is a rise in SOFR on a floating loan, or in the rate of a fixed one. A rate cap limits SOFR, not the spread: where SOFR in the plan is already at the cap, or the loan is swapped, a rise does not change the return, and a line under the factor says so.",
      "The page opens on the whole portfolio, the first line of its picker. A factor moved there is the same move on every asset (+3 points of vacancy on each), and the answer is the portfolio's IRR, with each asset in the plan and under the stress listed below.",
      "A year replayed on the whole portfolio uses each asset's own market's history, so one market's 2009 is not another's. Moves that were the same everywhere (rates, costs) show once; the others show their range.",
      "Choose an asset in the picker, or press it in the list, to stress it alone. It carries the whole portfolio's stress, shown in a strip, and its own factors add to that. Each asset is listed once.",
      "The portfolio's IRR is recomputed from every asset's stressed cash flows, dated as on Portfolio Return.",
      "Reset puts every factor back to 0 for what is chosen. Reset all also puts back the typed standard deviations, the risk-free rate and the target, and on the whole portfolio every asset's own stress.",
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
      "For the whole portfolio: 1,000 years are simulated, and in each one every market takes the same draw, sized by that market's own history, so a bad year is bad for every asset at once. That is the cautious reading; if the markets moved independently, bad years would partly cancel out and the same stress would look rarer. The risk-adjusted return of the portfolio is worked from the same 1,000 years.",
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
      "Reset puts every asset back to its base plan, its own exit cap and the starting refinance terms, and the decision date back to today. It asks first. Saved scenarios are kept.",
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
  // 1.3.2 (the owner, 12/3): every page gets the link under its heading. The 33 pages that had none, and Tenant Credit,
  // whose own hand-written note moved here. Each follows the manual section in `manual`, which carries it word for word.
  // ── Acquisitions ──
  pipeline: {
    manual: "7.35",
    short: "Every deal you are watching, from first look to closing.",
    points: [
      "A deal belongs to no portfolio, so every deal shows here whichever portfolio is chosen at the top.",
      "Add deal adds one by hand. Upload pipeline reads a CoStar export or your own spreadsheet; a deal with the same name and address is updated, not added twice.",
      "Each stage sets a default chance of closing, which you can change. A stage's weighted value is each deal's asking price times its chance of closing.",
      "Underwrite opens the deal in the Underwriter. A deal with no underwriting gets its first one from its asking price, NOI and expected close.",
      "Convert to asset shows once a deal is Closed: the deal becomes an asset from the underwriting you choose and joins that underwriting's portfolio.",
      "The Pipeline report at the bottom sets a portfolio's active deals and the equity they need against its dry powder.",
    ],
  },
  research: {
    manual: "7.48",
    short: "The sales comps and outside research behind an asset's underwriting.",
    points: [
      "Everything here is saved with the asset. Acquisition Comps holds its sales comps; Third-Party holds the reports the underwriting relied on.",
      "Import Excel / CSV brings in a file of sales and matches its columns by name. Add comp adds one by hand.",
      "Adjusted $/SF = the comp's $/SF, moved from its sale date to your acquisition date at the market growth rate, then changed by the comp's own adjustment.",
      "The statistics are the median, mean, lowest and highest of the comps that are included and pass the filters.",
      "Value at comps $/SF = the median adjusted $/SF × your square feet. Value at comps cap = your year 1 NOI ÷ the median cap rate.",
      "Set exit cap to comps median + a spread (25 basis points to start) shows the exit cap rate the comps support. Apply to deal writes it to the deal.",
    ],
  },
  acqmemos: {
    manual: "7.80",
    short: "Every investment committee memo for a purchase, by Pipeline deal.",
    points: [
      "The list holds the Preliminary and Final Acquisition IC Memos, each marked Draft or Issued.",
      "Choose a Pipeline deal at the top; the list shows how many memos it has. Open its memos, or start one goes to that deal's memo page.",
      "Open on a listed memo shows the memo itself, where it is read, edited, issued and downloaded as PDF or Word.",
      "A memo is kept on its Pipeline deal. This list shows it; it is not a second copy.",
    ],
  },
  acqdocs: {
    manual: "7.51",
    short: "Every document from buying an asset, by deal stage.",
    points: [
      "It is the same store as Library, Documents: each file is kept once and shows in both places.",
      "To upload, choose the deal or asset and the document, then press Upload document and pick the PDF.",
      "Choose a deal in the Deal filter to see its checklist: every document by stage, ticked when it is in and an open circle when it is missing.",
      "Loan and rate cap documents and insurance certificates are read-only here. They are uploaded on Debt and on Insurance.",
      "The page ends with the purchase IC memos. Open goes to the memo on its deal.",
    ],
  },
  calendar: CLOSING_CALENDAR,
  // ── Asset Management ──
  assets: {
    manual: "7.16",
    short: "One row for each asset in the portfolio: its status, capital, underwriting and latest valuation.",
    points: [
      "Loan, equity, year 1 NOI, cap rates, IRR and multiple come from the asset's model on its current inputs, before the portfolio's fees and promote.",
      "Occupancy = leased square feet ÷ the rent roll's square feet. WALT is the lease term remaining, weighted by rent. Both show a dash without a rent roll.",
      "Fair value, NAV, unrealized gain and TVPI come from the Valuation tab, as of the last completed quarter.",
      "The total row adds up square feet, units and dollars. Its IRR is worked out on all the assets' dated equity cash flows together.",
      "Click a column to sort. Details opens an asset's full breakdown. Export Excel writes every row and the total.",
    ],
  },
  plan: {
    manual: "7.30",
    short: "The asset's business plan by revision, and its budget against what happened.",
    points: [
      "Revision 1 is the plan at closing: seeded from the IC memo and the closing underwriting, with the budget locked from the model. It is never overwritten.",
      "A revision is never edited. Edit plan, then Save as revision, adds the next one with who, when and why.",
      "When the model changes after a revision, a banner says what changed and offers to save a new revision.",
      "Upload actuals brings in the monthly income statement. Variance = actual − budget for the months that have actuals; positive is favorable on every line.",
      "A line is amber when it is unfavorable by more than the threshold (5% unless changed) and red at more than twice that.",
      "The four sub-tabs are Plan, Leasing, Capital, and Photos and map.",
    ],
  },
  units: {
    manual: "7.19",
    short: "The asset's units and leases, one row a unit.",
    points: [
      "Occupancy = leased square feet ÷ total square feet.",
      "WALT is the lease term remaining from today, weighted by annual rent. An expired lease counts as zero years.",
      "In-place rent = annual contract rent ÷ leased square feet. Mark to market shows how far the market rent is above or below it.",
      "Rolling 12 mo is the share of annual rent in leases ending within 12 months.",
      "Generate from settings builds a roster from the asset's settings. You can also import a rent roll file or add a unit by hand; Download template gives the columns.",
      "With no units, the model uses the asset's overall vacancy and rollover assumptions instead.",
    ],
  },
  leases: {
    manual: "7.24",
    short: "Each asset's lease documents, and the abstract of each lease.",
    points: [
      "The answer at the top counts the leases, how many are abstracted and how many wait for an abstract, and the critical dates past or within 90 days.",
      "Add a lease takes the tenant, the rent roll units the lease covers and its PDFs.",
      "Read this lease reads the lease and shows the abstract for you to check. Nothing is saved before you press Save abstract.",
      "An abstract holds the key terms, the rent schedule, the critical dates and the risk flags, each with its clause and quote.",
      "Apply to rent roll compares the abstract with the rent roll field by field. A flag shows where the rent roll differs from the lease.",
      "Critical dates, Risk flags and SNDAs are views of the same leases.",
    ],
  },
  credit: {
    manual: "7.62",
    short: "The credit review of every tenant.",
    points: [
      "Screenings, credit reports, our own assessments and credit-change flags.",
      "Credit is reviewed at renewal (review due = the renewal notice deadline, else the lease end).",
      "Weak: an open credit-change flag, a score below its threshold (portfolio setting: Risk report → Risk thresholds), our own assessment \"Weak\", a declined screening, or rent 60+ days late.",
      "Watch: issues noted or conditions, a falling score, rising leverage or overdue statements on the lease.",
      "Missing: no credit record.",
    ],
  },
  leasing: {
    manual: "7.44",
    short: "The units you can lease now, the prospects for them, and rent comps.",
    points: [
      "Available Units lists every unit able to lease now, longest vacant first: vacant today on the rent roll, in an asset still held.",
      "Choose an asset to add a prospect for a vacant unit, or a renewal for a lease that is ending. All assets shows every asset's prospects.",
      "Net effective rent = rent over the term (with escalations) less free rent and TI, per year.",
      "Each prospect is set against the unit's leasing row in the latest business plan revision. Downtime runs from the lease end (or today, when vacant) to the expected start.",
      "Set market rent from comps sets the model's market rent to the rent comps' average, after asking. The returns update.",
    ],
  },
  valuations: {
    manual: "7.15",
    short: "Each asset's fair value by quarter, and what it does to NAV and returns.",
    points: [
      "For the first 6 months after purchase an asset is held at cost: the price plus the capital spent.",
      "After that, Q2 and Q4 are independent appraisals you enter or import. Q1 and Q3 roll the last mark forward and add the capital spent since.",
      "An appraisal is due for 60 days after the quarter end, then overdue. Until it is entered the asset stays at its rolled-forward value.",
      "Equity NAV = fair value − the loan balance + the asset's cash reserve. Unrealized gain = fair value − cost and the capital spent since.",
      "TVPI = (distributions + NAV) ÷ contributions.",
      "The portfolio's NAV and interim returns are on Portfolio Return.",
      "Under Value by method, Reset puts every rate and setting back to where it starts for the asset. It asks first. The method you chose, values already used for a quarter and appraisals are kept.",
    ],
  },
  debt: {
    manual: "7.6",
    short: "The asset's loan, the tests that size it, and its rate protection.",
    points: [
      "The loan is the smallest that the tests switched on allow: loan to value, debt service coverage, loan to cost and debt yield. A loan agreement that states its own amount replaces them.",
      "DSCR = NOI ÷ debt service. Debt yield = NOI ÷ the loan balance.",
      "A floating rate is SOFR plus the spread, limited by the rate cap's strike while a cap is in force. A fixed loan uses its fixed rate.",
      "Equity = price + closing costs + the rate cap's cost + capital spending − the loan.",
      "All tests pass needs both the DSCR and the LTV to be good. Otherwise the answer names the weak one.",
      "Loan setup holds the loan in force, and the buttons to read a term sheet or loan agreement or to type the terms.",
    ],
  },
  cashflow: {
    manual: "7.7",
    short: "The asset's cash flows by year, from closing to sale.",
    points: [
      "Uses and sources at closing show what is paid at closing and where the money comes from.",
      "Levered figures are on the equity invested. Unlevered figures treat the asset as bought all in cash.",
      "Cash flow to equity each year is NOI less tenant improvement and leasing costs, debt service, rate cap and extension costs, and fees.",
      "Sale value = the final year's NOI ÷ the exit cap rate (the NOI of the year after the sale on a deal underwritten in the Underwriter, since 1.3.3.5.1). Net sale proceeds = sale value − sale costs − the loan balance.",
      "Peak equity is the most cash out at any point. Payback is the first year the cumulative cash turns positive.",
    ],
  },
  returns: {
    manual: "7.8",
    short: "The asset's returns, and how they split between investors and the GP.",
    points: [
      "Gross IRR is worked out on the equity in and each year's cash to equity, sale included, before promote.",
      "Equity multiple = total distributions ÷ equity. Year 1 cash-on-cash = year 1 cash flow before tax ÷ equity.",
      "Going-in cap rate = year 1 NOI ÷ purchase price. DSCR = NOI ÷ debt service.",
      "The LP / GP waterfall is the one the portfolio uses, run on the asset's yearly cash flows.",
      "IRR, equity multiple, year 1 cash-on-cash and DSCR are flagged below 14%, 2.0x, 7% and 1.25x.",
    ],
  },
  sensitivity: {
    manual: "7.18",
    short: "How the asset's return moves when two inputs change together.",
    points: [
      "The grid is 5 by 5 around the asset's own value of each input. The whole model is rerun for every cell.",
      "Choose IRR, equity multiple or year 1 cash-on-cash at the top, then the input for the rows and the input for the columns.",
      "A step is 0.25 points of exit cap rate, $0.50 of rent a square foot, or 5% of the purchase price.",
      "An asset on Direct NOI offers NOI growth (5 points a step) and year 1 NOI (5% a step) in place of rent.",
      "Cells are colored by their difference from the base case.",
    ],
  },
  // ── Property Management ──
  delinquency: {
    manual: "7.70",
    short: "Who is behind on what they owe, from the month's aged receivables report.",
    points: [
      "The figures come from the aged receivables report you upload each month from your accounting system. Baywise does not log in to that system.",
      "The same report feeds the Rent Roll, Portfolio Return and the 60+ days late flag on Tenant Credit, so nothing is entered twice.",
      "The tiles show the total past due, the total net of security deposits, the change from the report before, and the amounts by age.",
      "By charge sorts each charge into Rent, CAM, Taxes, Insurance, Utilities, Late fees, Repairs billed back or Other by its code.",
      "Each tenant has a status, notes and a Next step by date. They follow the tenant from month to month.",
      "One portfolio shows its own report. All portfolios shows each portfolio's latest report and a total.",
    ],
  },
  taxes: {
    manual: "7.46",
    short: "Each asset's parcels, tax bills and appeals.",
    points: [
      "Parcels hold the assessed value and rate. Tax bills hold each installment's amount, due date and paid date. Appeals hold the hearing, the outcome and the savings.",
      "The summary is for the tax year chosen at the top: billed, paid, unpaid and appeal savings, and the business plan's tax budget with the difference when there is one.",
      "Coming up (120 days) lists the unpaid tax bills falling due and the hearings of pending appeals.",
      "Everything is kept on the asset. All assets shows every asset of the portfolio, read-only.",
    ],
  },
  insurance: {
    manual: "7.46",
    short: "The owner's insurance on each asset, and each tenant's proof of its own.",
    points: [
      "Property insurance: the policies with their limit, deductible, premium and renewal date, and a log of claims.",
      "The summary counts the policies, the yearly premium, the property limit and the open claims.",
      "Tenant insurance has one row for each tenant in place today: what the lease requires, the proof on file, when it expires and any shortfall against the lease.",
      "A tenant's status is In place, Expires soon (within 60 days), Below the lease, Proof expired, No proof on file or No lease on file.",
      "Coming up (120 days) lists the policy renewals.",
    ],
  },
  condition: {
    manual: "7.46",
    short: "What the building needs: findings from inspections and reports, and what the work has cost.",
    points: [
      "Each finding has its system, cost, urgency (Immediate, within 1 year, 1 to 5 years, 5+ years) and status.",
      "The summary counts the open findings, their cost and the cost of completed work.",
      "Add to capital plan adds a finding to the asset's business plan as a capital project, in a new plan revision. The asset needs a business plan first.",
      "TI by unit sets each unit's planned tenant improvement cost against what has been committed, invoiced and paid. An overrun over 5% is amber and over 20% is red.",
      "An open finding marked Immediate shows in the Coming up list.",
    ],
  },
  contracts: {
    manual: "7.46",
    short: "Each asset's service contracts, what they cost and when they end.",
    points: [
      "Each contract has its vendor, service, start and end dates, annual cost, whether it renews by itself, and the days of notice needed.",
      "The summary counts the contracts, their yearly cost and how many renew by themselves.",
      "Coming up (120 days) lists each contract's notice deadline, or its end date when no notice is needed.",
      "Everything is kept on the asset. All assets shows every asset of the portfolio, read-only.",
    ],
  },
  // ── Portfolio Management ──
  fundsummary: {
    manual: "7.38",
    short: "One page of key facts about a portfolio: its dates, capital, terms and legal entities.",
    points: [
      "Key dates: launch, final close, the end of the investment period, the end of the term and the outside date with every extension.",
      "Capital: raised, called, deployed in assets, and available (dry powder) before and after the portfolio's reserves. The line beside Called says where that figure comes from.",
      "Legal entities lists the portfolio's companies and who owns each. Only the last 4 digits of an EIN are kept.",
      "Plan vs. actual, further down, sets the portfolio's frozen plan against actuals to date.",
      "Fact sheet (PDF) gives the page on one sheet. Export Excel gives the same figures.",
      "Elsewhere links to the pages that hold performance, valuations, upcoming dates and reports.",
    ],
  },
  fund: {
    manual: "7.10",
    short: "The portfolio's NAV, its returns before and after fees and promote, its capital and its cash flows.",
    points: [
      "The four sub-tabs are NAV, Returns, Capital and Cash flows.",
      "Gross return is worked out on the assets' own cash flows, before the portfolio's reserves, fees and promote.",
      "Net to investors is worked out on the investors' cash flows, after the waterfall, the subscription line and the portfolio's fees.",
      "The waterfall pays the investors' preferred return, then returns capital, then the GP catch-up and the promote tiers set in the portfolio's terms.",
      "Each asset's yearly operating cash is spread across its year and paid at each quarter end. Sale proceeds are paid on the sale date.",
    ],
  },
  funddebt: {
    manual: "7.45",
    short: "Every loan in the portfolio, when each matures, and where the debt is concentrated.",
    points: [
      "The page is built from each asset's Debt inputs and model, and changes nothing. One asset's loan is set on the Debt tab.",
      "The summary gives total debt, the number of loans, DSCR and LTV weighted by loan balance, the share that is floating (capped loans included) and the loans maturing within 18 months.",
      "The maturity ladder shows the balance maturing each year on current terms, and if every extension is taken.",
      "The refinance planner shows the new loan each test allows, which test sets it, the payoff of the current loan, and the cash out or pay-down.",
      "A covenant compliance certificate tests a quarter's DSCR, debt yield and LTV against the loan's covenants.",
      "Reset puts the refinance planner back to the first loan and its starting terms. A refinance planned or closed on an asset is kept.",
    ],
  },
  benchmark: {
    manual: "7.50",
    short: "The portfolio and its assets against outside benchmarks.",
    points: [
      "Benchmark data is licensed, so Baywise never fetches it. Upload benchmark takes the files from your firm's own subscriptions.",
      "Time-weighted return: each quarter's income and change in value, before debt, from the Valuation marks, NOI and capital spent. The quarters are linked together and set beside the NCREIF indexes for the same quarters.",
      "Net returns vs. vintage peers: the investors' net IRR, TVPI and DPI at the last quarter end against the uploaded quartiles for the portfolio's vintage, the year of its first purchase.",
      "Public market equivalent: the investors' dated cash flows as if invested in a listed index instead. Above 1.00 the portfolio beat the index.",
      "Export Excel and Export PDF give every table with its sources.",
    ],
  },
  // ── Dispositions ──
  dispcand: {
    manual: "7.43",
    short: "Owned assets whose business plan says it is time to sell, or soon will be.",
    points: [
      "An asset is listed when its business plan exit falls in the next 12 months, or has passed while the asset is still owned.",
      "The exit is the latest plan revision's target exit date, or the acquisition date plus the hold years.",
      "An asset with no business plan is not listed, and a sold asset drops off.",
      "Months left turns red once the plan's exit has passed.",
      "Sell/Hold decision is the one saved on Sell/Hold Analysis. Sale shows the stage of a sale already started.",
    ],
  },
  forsale: {
    manual: "7.43",
    short: "Every sale in progress, from preparing to closing.",
    points: [
      "A sale is of the whole asset or of chosen units, and carries its reason.",
      "A sale moves by stage: Preparing, Marketing, Offers, Under contract, then Closed, or Withdrawn with a reason.",
      "Broker opinions of value sit side by side. Choose picks one as the broker.",
      "The closing statement takes the date, the price, the selling costs and the loan payoff, and shows the net proceeds. A cost or payoff left blank uses the model's.",
      "A closed sale of the whole asset becomes the asset's realized sale, so Portfolio Return and the valuations use it.",
    ],
  },
  offers: {
    manual: "7.43",
    short: "Every offer on your listings, by sale, with what each would net.",
    points: [
      "Net proceeds = the offer price − selling costs (the model's percent) − the loan payoff (the model's balance at the closing or target date).",
      "IRR if it closes and Multiple are the asset's return since purchase if that offer closed on the sale's closing date.",
      "Select one offer per sale. With more than one priced offer, the best net proceeds is marked.",
      "A new offer starts on an active listing: typed in, or read from the buyer's letter and saved only when you confirm.",
      "Include closed and withdrawn also shows the offers of sales that are no longer in progress.",
    ],
  },
  trackrecord: {
    manual: "7.43",
    short: "Every closed sale, and how it did against the underwriting.",
    points: [
      "Each row gives the purchase and sale price and date, net proceeds, the hold, and the realized IRR, multiple and profit.",
      "For a whole sale, IRR, multiple and profit run through the asset's model with the realized sale.",
      "For a partial sale they cover the part sold: its share of the equity in, and its net proceeds out.",
      "UW is the frozen acquisition underwriting if the asset had one when the sale closed; else the asset's underwriting as it stood when the sale closed (a baseline frozen after the sale does not replace it). A sale closed before 1.3.3.5.1 with no frozen underwriting shows none.",
      "vs. last valuation sets the sale against the last valuation mark before it.",
      "Under the list are the totals for each portfolio and for the firm. Export PDF and Export Excel give the list.",
    ],
  },
  dispmemos: {
    manual: "7.80",
    short: "Every investment committee memo for a sale, by asset for sale.",
    points: [
      "The list holds the Preliminary and Final Disposition IC Memos, each marked Draft or Issued.",
      "Choose an asset for sale at the top; the list shows how many memos it has. Open its memos, or start one goes to that sale's memo page.",
      "Open on a listed memo shows the memo itself, where it is read, edited, issued and downloaded as PDF or Word.",
      "A memo is kept on its sale. This list shows it; it is not a second copy.",
    ],
  },
  dispdocs: {
    manual: "7.43",
    short: "Every document on a sale, an offer or a closed sale.",
    points: [
      "It is the same store as Library, Documents: each file is kept once and shows in both places.",
      "Upload a document where it belongs: on the sale, on its offers, or on its Track Record row.",
      "Filter the list by asset and by type of document.",
      "The page ends with the sale IC memos. Open goes to the memo on its sale.",
    ],
  },
  dispcalendar: CLOSING_CALENDAR,
  // ── Finance ──
  treasury: {
    manual: "7.94",
    short: "A placeholder for the firm's cash and credit. It is not built yet.",
    points: [
      "Treasury is not built yet. This page holds its place in Finance.",
      "It shows no figures and saves nothing.",
      "What it covers will be scoped in a later release.",
      "The Profitability pages beside it (GP Economics, GP Partners, Operator Economics and Total Economics) are not changed by it.",
    ],
  },
  // ── Library ──
  documents: {
    manual: "7.53",
    short: "Every document and lease in your firm's data, in one list.",
    points: [
      "A document shows here whichever page it was uploaded from, and each file is kept once. Photos are not listed.",
      "Each document is attached to a portfolio or an asset by its type.",
      "The answer at the top counts the documents and how many await review. Pressing a count filters the list.",
      "Open shows a document's card under its row: review it, view its abstract and apply its values field by field.",
      "Filed from, the last column, opens the page the document came from.",
      "Upload document asks for the type and where it belongs. Leases are uploaded on Current Leases.",
    ],
  },
  reports: {
    manual: "7.82",
    short: "The Performance Report, the Risk Report and the Custom Report, for a portfolio and a quarter.",
    points: [
      "Choose the report, the portfolio or one asset, and the quarter. Every figure is the app's own: none is worked out a second time for the report.",
      "A Performance Report has four parts: Performance, Operations, Debt and risk, and Activity. Untick a part under Parts of this report to leave it out.",
      "Issue report freezes the figures with who and when. The app never sends anything.",
      "A Custom Report shows the measures you switch on, one row an asset, with a total row. A return has no total.",
      "Save a Custom Report to run it for any quarter. A filed run never changes.",
      "The Risk Report is for owners and editors.",
      "In the Risk Report's TI funding table, Reset removes every scenario action. It asks first. Nothing changes on any asset.",
    ],
  },
  market: {
    manual: "7.47",
    short: "Submarket statistics by quarter, each with its source and date.",
    points: [
      "Upload market data reads a spreadsheet and Upload CSV a comma-separated file, one row per submarket and quarter. The same submarket and quarter is updated in place.",
      "Each figure keeps its source and date. A figure changed by hand is marked (edited).",
      "The answer at the top counts the submarkets held and how many assets are tagged to one.",
      "The five figures are the chosen submarket's latest vacancy, asking rent, small-bay rent, cap rate and net absorption, with their trends.",
      "Tag each asset to its submarket to see its model's market rent, rent growth, vacancy and exit cap rate next to the market's.",
    ],
  },
};
export const HOW_IT_WORKS_TABS = Object.keys(HOW_IT_WORKS);
// The Finance tabs that carried the link before 1.2.6, each in its own component (they keep their own note: tests/e2e/how126.e2e.cjs reads it by its test id).
export const HOW_IT_WORKS_ALREADY = ["gppartners", "firmecon"];
