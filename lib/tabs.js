// The app's tabs, by area (moved out of app/page.jsx in 1.1.22 so the sample
// data coverage test can list them: tests/node/coverage1122.test.cjs).

// Tab order. The Change Log opens from the header button (id "changes").
// Tab groups (user, 11/22–23; docs/DEAL_DOCUMENTS_PLAN.md "App name and
// layout"). A group shows only when it has tabs: Dispositions (phase P),
// Property Management (T) and Market (U) join later.
// 1.2.0 (user, 11/30, the design release): the areas follow the life of an
// asset (Dispositions after Portfolio Management); the Research area is gone
// and its one tab, Market Data, sits in Acquisitions beside Comps; Asset
// Management's 11 tabs are in three groups (a tab's `group`).
export const TAB_GROUPS = [
  { label: "Acquisitions", tabs: [
    { id: "pipeline",    label: "Pipeline" },
    { id: "quick",       label: "Underwriter" },
    { id: "impact",      label: "Portfolio Impact" },
    { id: "research",    label: "Comps" },
    { id: "acqmemos",    label: "IC Memos" }, // 1.2.7 (user, 12/1): "viewable in the related functional areas: Acquisitions and Dispositions"
    { id: "acqdocs",     label: "Acquisition Documents" },
    { id: "calendar",    label: "Closing Calendar" }, // 1.2.2 (user, 11/30): purchases and sales; 1.2.5 (user, 11/30): "Move the closing calendar to be the last tab"
  ] },
  { label: "Asset Management", tabs: [
    { id: "assets",      label: "Asset Summary", group: "Overview" },
    { id: "plan",        label: "Asset Business Plan", group: "Overview" },
    { id: "units",       label: "Rent Roll", group: "Leasing" },
    { id: "leases",      label: "Current Leases", group: "Leasing" }, // 1.3.2 (user, 12/3): "let's rename it Current Leases" (it was Leases)
    { id: "credit",      label: "Tenant Credit", group: "Leasing" }, // 1.1.8 (user, 11/26)
    { id: "leasing",     label: "Active Leasing", group: "Leasing" },
    { id: "valuations",  label: "Valuation", group: "Financials" },
    { id: "debt",        label: "Debt", group: "Financials" },
    { id: "cashflow",    label: "Cash Flow", group: "Financials" },
    { id: "returns",     label: "Asset Return", group: "Financials" },
    { id: "sensitivity", label: "Return Sensitivity", group: "Financials" },
  ] },
  { label: "Property Management", tabs: [
    { id: "delinquency", label: "Rent Delinquency" }, // 1.1.37 (user, 11/30): first in Property Management
    { id: "taxes",       label: "Property Taxes" },
    { id: "insurance",   label: "Insurance" },
    { id: "condition",   label: "Property Condition" },
    { id: "contracts",   label: "Service Contracts" },
  ] },
  { label: "Portfolio Management", tabs: [
    { id: "fundsummary", label: "Portfolio Summary" },
    { id: "fund",        label: "Portfolio Return" },
    { id: "stress",      label: "Return Stress Testing" }, // 1.2.41 (user, 12/3): renamed from Stress Testing and moved next to Portfolio Return
    { id: "funddebt",    label: "Portfolio Debt" },
    { id: "distributions", label: "Distribution Analysis" },
    { id: "benchmark",   label: "Benchmarking" },
  ] },
  { label: "Dispositions", tabs: [
    { id: "dispcand",    label: "Disposition Candidates" },
    { id: "sellhold",    label: "Sell/Hold Analysis" },
    { id: "forsale",     label: "Assets for Sale" },
    { id: "offers",      label: "Offers" },
    { id: "trackrecord", label: "Track Record" },
    { id: "dispmemos",   label: "IC Memos" }, // 1.2.7: the sale memos
    { id: "dispdocs",    label: "Disposition Documents" },
    { id: "dispcalendar", label: "Closing Calendar" }, // 1.2.6 (user, 11/30): "yes, show in both places": the same calendar, opened on sales
  ] },
  // Finance (user, 11/24): the firm's own economics.
  { label: "Finance", tabs: [
    // 1.2.2 (user, 11/30): the order and two names. The ids are unchanged.
    // 1.2.23 (user, 12/1): "group the four existing tabs as Profitability and add a second called Treasury,
    // for which will serve as a placeholder now until we scope out treasury in a future release."
    { id: "gpecon",      label: "GP Economics", group: "Profitability" },
    { id: "gppartners",  label: "GP Partners", group: "Profitability" }, // 1.1.10 (user, 11/26)
    { id: "sponsorecon", label: "Operator Economics", group: "Profitability" }, // was Sponsor Economics
    { id: "firmecon",    label: "Total Economics", group: "Profitability" }, // 1.1.9 (user, 11/26); was Total Economics
    { id: "treasury",    label: "Treasury", group: "Treasury" }, // a placeholder until Treasury is scoped
  ] },
  { label: "Library", tabs: [
    { id: "documents",   label: "Documents" },
    { id: "reports",     label: "Reports" },
    // 1.2.14 (user, 12/1): "we may want to move the market data tab into the library as more than acquisitions
    // will use it." It feeds Return Stress Testing, Valuation, the business plan's market check and Dispositions.
    { id: "market",      label: "Market Data" },
  ] },
];
export const TABS = TAB_GROUPS.flatMap((g) => g.tabs);

export const TAB_COUNT_TITLES = { pipeline: "Active pipeline deals", forsale: "Sales in progress", offers: "Offers on sales in progress" };

// Tabs that show one deal: they get the Asset dropdown.
export const DEAL_TABS = new Set(["quick", "units", "leases", "credit", "leasing", "taxes", "insurance", "condition", "contracts", "plan", "debt", "cashflow", "returns", "sensitivity", "research", "sellhold"]);
// 1.2.39: the single-asset tabs that can also show every asset; All assets is the first choice of the asset list on them.
export const ALL_TABS = new Set(["leases", "credit", "taxes", "insurance", "condition", "contracts", "research", "sellhold"]);

// 1.2.0 (user's decision of 11/28, built in the design release): screens that
// show ONE portfolio. With "All portfolios" chosen and more than one portfolio
// in the firm they show "Choose a portfolio" and no figures.
export const ONE_PORTFOLIO_TABS = new Set(["assets", "valuations", "fundsummary", "fund", "funddebt", "distributions", "stress", "benchmark", "reports"]);

// 1.3.2 (the user, 12/3: with "All portfolios" chosen "nearly all tabs are inconsistent. Every asset-level tab should
// open like Asset Summary"; Claude's four proposals agreed the same day): ONE rule, in one place.
// - PORTFOLIO_FIRST_TABS: every Asset Management and Property Management page, the Portfolio Management pages,
//   Sell/Hold Analysis and Reports. With "All portfolios" chosen, in a firm with more than one portfolio, the page
//   asks "Choose a portfolio" and shows no figures. The Underwriter and Comps are left out: a pipeline deal belongs
//   to no portfolio (1.1.35). Home and each function's home page show all portfolios.
// - ONE_ASSET_TABS: of those, the pages that show ONE asset and have no "All assets" view. Once a portfolio is
//   chosen they ask "Choose an asset"; the app never picks one quietly. A page with an "All assets" view (ALL_TABS,
//   and Active Leasing) opens on all the assets of the chosen portfolio.
const OWNED_ASSET_TABS = [...DEAL_TABS].filter((id) => id !== "quick" && id !== "research");
export const PORTFOLIO_FIRST_TABS = new Set([...ONE_PORTFOLIO_TABS, ...OWNED_ASSET_TABS, "delinquency"]);
export const ONE_ASSET_TABS = new Set(OWNED_ASSET_TABS.filter((id) => !ALL_TABS.has(id) && id !== "leasing"));
