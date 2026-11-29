# Lease, documents and performance plan (phases A–M)

One plan for everything from lease documents to fund performance: what has
been built, what is scheduled, and what each phase will do. Each phase is
built on the working branch with the user manual, Node and Playwright tests,
and a pull request; nothing merges without the user. CREparser connectors are
used to validate only, staying within the user's free allowance. Nothing
changes the model without the user clicking to apply it.

## Design principles (user, 11/25): apply to every future release

Every feature and release is checked against these before it is scoped. A
feature that breaks one goes back to the user.

1. **A workbench, not a book of record.** Baywise brings everything a CRE
   investment manager needs into one workspace and sits on top of the systems
   of record: property accounting (Yardi / MRI: property GL, tenant billing
   and receivables, payables, CAM), the fund administrator (fund accounting,
   NAV, LP capital accounts, allocations, notices, K-1s), other general
   ledgers, and banks / treasury systems. It reads from them, analyzes,
   plans, decides and reports. It never processes transactions or keeps a
   second set of books.
2. **Not a CRM or an investor portal.** Contacts, relationships and
   fundraising stay in the firm's CRM (Salesforce, DealCloud, Juniper
   Square…); LPs receive documents through the investor portal. Baywise
   reads what it needs from them, as with the books of record. The
   Pipeline's broker and seller names stay deal facts, not a contact
   database.
3. **For use inside the firm.** Only the firm's employees have access
   (account setup and access control: 2.0). Baywise doesn't produce official
   client documents (quarterly statements, capital account statements,
   capital call and distribution notices, annual financial reports); those
   come from the fund administrator and investor relations. For investors it
   produces custom reports for bespoke and ad hoc performance inquiries,
   marked unofficial (the administrator's figures govern).
4. **The database is the middle layer.** Supabase is Baywise's data
   warehouse, not a book of record: it pulls the firm's many sources
   (general ledger, property accounting, fund administrator, CRM, banks,
   spreadsheets) into one clean, consolidated set. It holds two kinds of
   data, kept apart:
   - **Imported copies:** each row carries its source, as-of date and import
     time, and can be refreshed from the source at any time.
   - **Baywise's own work** (underwriting, business plans, Sell/Hold
     decisions, marks, prospects, notes, the audit log): Supabase is its
     only record, so a refresh never overwrites it.
   New features record source and as-of on every imported row; older
   imports are retrofitted over time.
5. **Sources plug in through adapters.** Each kind of data has one standard
   format; each source (manual entry, a file, an API, later a firm's own
   data warehouse) gets an adapter that converts into it, with account /
   entity matching confirmed once and remembered. Screens read only the
   standard format, so adding a source never changes a screen. Credentials
   never go in the browser or the repo (the app has no server; live
   connections run as Supabase Edge Functions). 1.6 Treasury is the first
   full use; 3.0 extends it to the firm's own warehouse.

6. **Everything ties out (user, 11/27: critical).** All data and all
   functions in the app must tie. Sample data, test data and sample
   documents are written from what is in the application; the same figure
   agrees from asset to fund to firm and from screens to reports to exports;
   a tie-out test fails on any difference. Chat answers and filled report
   templates (1.3) use the app's own functions, never their own math.

**Where these already shape the roadmap:** Property Management stays light
on purpose; Treasury (1.6) imports balances rather than keeping a ledger;
1.3 is custom reports for investor inquiries, not official LP statements;
the "Shareable" report versions are removed (1.1.7); access control is 2.0, fund administrator
integration and other data sources 2.1, outside analytics 2.2, and Baywise
on the firm's own data warehouse 2.3.

## Where we left off (end of 11/25)

**End-to-end code review done 11/27** (user asked; four read-only reviewers: calculations, structure, data safety, performance and tests; main findings re-checked by Claude). **The correctness and safety items were built in 1.1.12; the cleanup items moved to 1.1.13.** Findings:
- **Wrong numbers:**
  - (C1) GP catch-up overpays the GP: lib/fundTimeline.js:313 computes the catch-up target on the whole remaining pile, then splits the rest by the tier again; a 50% catch-up equals 100%. Reproduced: −100 / +200 in a year, 90/10, 8% pref, 80/20 → GP profit 34.38 vs 28 expected. Default terms have catch-up 100%, so promote is overstated wherever it shows.
  - (C2) Income dated on or before final close is dropped (lib/fundExpenses.js).
  - (C3) The risk report flags fixed / swapped loans as "floating, no cap" and uses the original loan amount, not the balance (lib/riskReport.js).
  - (C4) Amortization 0 years and LTV 0% break underwrite (lib/calculations.js).
  - (C5) Promote tiers are a cliff on whole-fund IRR, not marginal: needs the user's decision.
  - (C6) Negative amounts print as positive in Capital activity and Pipeline.
- **Data safety:**
  - (D1) A save conflict replaces the second person's whole record (asset or all settings).
  - (D2) Settings may re-save after every open (jsonb key order); not confirmed against the live database, which was unreachable.
  - (D3) firm_records has no version history.
  - (D4) Every deal is rewritten on open (the anchored curve is stored on each deal).
  - (D5) Autosave is a debounce: continuous editing never saves.
  - (D6) Viewers can read tenant credit data and GP agreements.
  - (D7) The abstraction prompts route PDFs to a session with SQL access.
- **Tests:**
  - (T1) Browser tests use the real calendar and fail from 2027-01-01 (phaseL expects "2026 Q3").
  - (T2) xirr and the fund waterfall have no unit tests.
  - (T3) About 8 minutes of CI is waiting on the 20 s legacy autosave.
  - (T4) Lint isn't run in CI.
- **Structure:**
  - app/page.jsx is one 2,400-line component.
  - 22 fmtM / 29 usDate / 27 pct copies that differ.
  - Dead code (CapitalAnalysis.jsx, about 15 unused exports, Pages base path, the legacy workspace save path).
  - 4 lint errors.
- **Performance:**
  - The engines are fine at 100 assets (under 100 ms).
  - The curve object is rebuilt each render, so every memo recomputes.
  - Documents are refetched by 18 components.
- **Sound:**
  - RLS on all tables; workspace isolation; no secrets in code.
  - The GP partner splits add up.
  - Cash is conserved from asset to fund.

**Planned, with 1.1.34: Home's Upcoming Events shorter** (user, 11/29: "the upcoming events section of the home page is too long. Can we display only the upcoming month and have the following two months collapse, with an expandable button under both months?"). The first month in the list is shown open; each of the next two shows its heading and count with a button to expand it. "Show all" (the year ahead) and the past 12 months stay as they are. The design review's finding D17 / E (Home is a very long list) is the same point.

**Planned: version 1.1.35, pipeline deals belong to no portfolio** (user, 11/29: "The pipeline deals should be portfolio agnostic. All deals should show up as options for all accounts. The user should define what account they want to model in it when they select one for underwriting." "If that's not the case add that to one more patch in v1.1").
- **Today (from the code, 11/29):** each pipeline deal has a Target fund (`targetFund`). With a portfolio selected in the header, the Pipeline tab shows only deals targeted at it (an untargeted deal disappears: `app/page.jsx` passes `pipeline.filter((d) => !scope || d.targetFund === scope)`), the Underwriter's picker shows that portfolio's deals plus untargeted ones (`lib/screenerPicker.js`), and Home's counts, the pipeline report (`lib/pipelineReport.js`) and Acquisition Documents (`lib/acquisitionDocs.js`) follow the same field. Portfolio Impact pre-selects the deal's target. The sample pipeline deals are each given a sample portfolio.
- **To build:** no filtering of pipeline deals by portfolio anywhere; the portfolio is chosen when a deal is picked for underwriting ("model this deal in…") and drives Portfolio Impact and the portfolio the asset joins on conversion.
- **Answered by the user 11/29:** "The pipeline deal should be assigned to a portfolio during underwriting. That underwriting should be saved with the portfolio it was assigned to. You should be able to underwrite the same deal in multiple portfolios, with each underwriting saved individually. They don't all need to be underwritten at the same time, only for the portfolio chosen by the user." So: a deal has no portfolio until one is picked in the Underwriter; one saved underwriting per deal and portfolio (today there is one per deal), done one at a time; the Target fund column becomes a display of the portfolios the deal has been underwritten in.
- **Proposed by Claude and confirmed by the user 11/29 ("yes to your follow on points"):** a second underwriting starts as a copy of the deal's most recent one; on conversion the user chooses which portfolio's underwriting becomes the asset, and the others stay on the deal as history. **A mockup before building** (the stored shape of a deal's underwriting changes).
- **Patch order (user, 11/29: "patch order is fine as you recommend"):** 1.1.32 loan holdback, 1.1.33 definitions, 1.1.34 manual and tidy-up, 1.1.35 this.

**In review: version 1.1.33, one definition per figure** (the user's eleven decisions of 11/28, "yes to all"; built 11/29; `SAMPLE_DATA_VERSION` 17; no database change for the release; **not to be merged until the user says OK**).
- **What's live:** 1.1.32. **What's next after this:** 1.1.34 (manual, names, dead code, rest of security, Upcoming Events), 1.1.35 (pipeline deals, mockup first), then the design release, then v1.2 in a new session.
- **One definition each** (manual §7.68): occupancy `leaseHistory.occupancyAt` (leases in effect on the screen's date); WALT by rent (`leases.leaseAnalytics`); cost on a date `calculations.costAt` (price plus capex spent; lender-funded capex as drawn); value for LTV `fundDebt.valueAt` (the valuation row, else that cost) and `fundLtvPct` (total debt over total value); covenants `lib/covenants.js covenantsOf` (loan document, then Debt tab, never sizing limits); gross multiple `fundPlan.grossMultipleOf` (the model's own); hold year `fundTimeline.holdYearOn`; sizing NOI = the cash flow's year-1 NOI (unit credit loss; a fee on equity by repeating the sizing); a closed sale's return on its dates `dispositions.realizedReturns`; three cost names.
- **A consequence the user did not spell out, decided by Claude and stated in the manual:** an asset held at cost is carried at price plus capex SPENT (not the whole budget). It follows from 1.1.32: the loan balance leaves out the undrawn holdback, so NAV at cost was overstated by the undrawn amount. Capex paid by equity counts from closing (the cash was contributed). No sample document changed (each was re-made and its text compared).
- **Tests:** `screenTieOut1133` (170 screen-to-screen checks on the three sample portfolios), `defs1133` (38), `format1133` (29), `coverage1133` (37, maths that had no test), tie-out extended for the two sample files, `sampleUpgrade1133.e2e` (a firm as 1.1.32 left it against a fresh one; the person's plan revision, imported actuals and capital activity survive), `sampleLoadFail1133.e2e` (a failed upload and the next open).
- **Sample files (C1, C2):** `docs/sample-yardi/income-statement-2026.csv` is each asset's sample actuals; `cash-balances-2026-09.csv` is generated from the app's projected cash. The sample actuals' lines now add up to NOI to the cent.
- **The load (C3, C4, C5):** a changed sample limit is kept (`sampleFundTermsPatch` `addMissing`); the add-only-where-none steps are gated on `fromVersion < 17`, so removed sample items stay removed from the next release on (the two sample portfolios themselves are not gated yet); the removal of superseded documents is recorded separately (`sampleDocsRemovedFor`). C4 was "not reproduced" in the review: it is now reproduced against the 1.1.32 build (14 documents deleted and uploaded again at the second open) and fixed.
- **Formats (H1), partly done:** `lib/format.js`; all 22 short-money copies replaced; six buggy copies fixed. Left for 1.1.34: the other copies of money, percent and date formats, `monthsBetween` (four formulas), `addYears` on a February 29, `num` parsing of "(1,234)".
- **Model Fund I's capital activity on the live data (user, 11/29: "sample data"):** eight hand-typed rows no longer tie since 1.1.32. `supabase/model_fund_capital_activity.sql` clears them (the user runs it; tested on a local database); the version 17 load then adds the sample's rows. After the user opens Baywise on 1.1.33, read the live data back and confirm the rows are `sca-…` at each asset's equity.
- **Open, for the user or 1.1.34:** H8 (a default screening copy added when the live rate feed answers); a sold asset's return on Asset Summary and in the portfolio flows is the annual model's (whole-year timing, the model's payoff) while Track Record is on the sale date (22.1% against 21.7% on the sample sale); per-asset IRR on Portfolio Plan (dated quarterly flows) against Asset Summary (annual model); the Debt tab's LTV by year is on implied value.

**Live: version 1.1.32, the loan holdback** (merged and published 11/29 on the user's OK; version 16 read back on the live data 11/29) (user, 11/28, answering finding B13; mockup `docs/review-1.1.30/loan_holdback_mockup.html`; the user said "yes to all" to assumptions A to D on 11/28; built 11/29; `SAMPLE_DATA_VERSION` 16; no database change; **do not merge without the user's OK**).
- **The user's rule:** "The loan is typically made in the full amount, with TI dollars held back unless certain NOI and occupancy metrics are not met. TI dollars are then drawn down as needed to fund construction projects." And: "The capex doesn't add to the amount of the loan, but those dollars are held back at closing."
- **Confirmed by the user (11/28, "1 yes, 2 yes, yes"):** (1) the loan is the smallest of the test amounts; lender-funded capex is inside it, held back at closing (today it is added on top), so the loan falls and equity rises by the capex budget; (2) interest runs only on dollars drawn, with each capital project's start month and length giving the draw timing; (3) all 13 sample assets move to the rule and their documents are regenerated (sample data version 16).
- **Base case and documents (user, 11/28):** "This is the base case example we'll use for the sample data. Different loans could have different terms. All of them will be in the loan term sheet and final contract, which will be uploaded in the app and should be used for the final underwriting and IC memo." So the abstract of a term sheet or loan agreement carries the full loan, the capital and TI holdbacks, interest on undrawn dollars and the release conditions, and applying it replaces the base case for that asset.
- **Claude's assumptions, in the mockup, confirmed by the user 11/28 ("yes to all"):** (A) the TI reserve is inside the full loan too (today it is on top); (B) the Underwriter tab follows the same rule; (C) a single capex figure with no project list is treated as drawn at closing; (D) origination fees and the rate cap are sized on the full loan.
- **Built:** `lib/calculations.js` (the loan is the binding test's amount; `capexHoldback`, `tiHoldback`, `initialFunding`, `capexDrawSchedule` from the project list, interest on the drawn balance, `loanBalanceEarly` for the first year; LTC cost includes the capital budget); `lib/quickUnderwrite.js`; the Debt tab (`loan-holdback`); loan agreement and term sheet fields (`capital_holdback`, `ti_holdback`, `interest_on_undrawn`, `holdback_release_conditions` → `loanTerms.*`), the term sheet now applied like the loan agreement.
- **Sample data (version 16):** 15 documents regenerated from the fund; `lib/sampleTermChanges.json` and `lib/sampleDocChanges.json` list the restated figures and rewritten documents; `lib/sampleRefresh.js` rebuilds the sample records that were saved with the old loan (venture assets' one sample plan revision and the sold asset's loan payoff; each portfolio's sample capital activity, original plan and targets, issued report, proposals and impact scenario), by id or author only.
- **How the stale records were found (keep doing this for any change that moves saved sample figures):** the released version was built in a worktree and its load run on a starting firm; the new version then loaded that firm, and separately a fresh one; the two results were compared field by field. `tests/e2e/sampleUpgrade1132.e2e.cjs` is that comparison, with the 1.1.31 firm as a fixture (`tests/fixtures/upgrade`), and also checks a person's own edits survive. This closes review finding C5 for this version.
- **Numbering:** this is a modelling change, so it ships alone as 1.1.32. The definitions patch becomes 1.1.33 and the manual and tidy-up patch 1.1.34.

**Live: version 1.1.31, the safety patch from the end-to-end review of 1.1.30** (merged 11/28 as `97e3136`, published by the user; `supabase/release_1_1_31.sql` run by the user 11/28 and confirmed on the live database's rules, read-only).

_Detail of 1.1.31 as built:_ **In review: version 1.1.31, the safety patch from the end-to-end review of 1.1.30** (review run 11/28, seven read-only reviewers; the user said "Yes to all of your decisions and patch release plan" and gave the OK to merge 1.1.31 when its tests are green; no sample data change; **one database script for the user to run: `supabase/release_1_1_31.sql`**).
- **The review:** `docs/review-1.1.30/FINDINGS.md` is the ranked list (A data safety, B figures, C sample data and tests, D design problems, E design suggestions, F security, G manual, H tests and dead code); the seven reports and a mockup of Home are beside it. Claude re-checked the main findings against the code, ran the security checks on the live database's rules and settings (read-only: 10 tables protected, no open rule, three private file stores, 3 confirmed accounts), and reproduced the empty Hold Period failure.
- **The plan the user agreed (three patches before any v1.2 work, then a design release):** 1.1.31 safety (this one); 1.1.32 one definition per figure, a screen-to-screen tie-out test, one set of number and date helpers; 1.1.33 the manual, names and wording, dead code and the old save mode, the rest of security, the IC memo / PDF capital projects and trimming this document. D2, D5, D6, D13 to D15, D17 and all of E wait for a design release, with a mockup first.
- **The user's eleven decisions (11/28, "yes to all"):** (1) occupancy = leases in effect on the screen's own date; (2) WALT weighted by rent; (3) LTV = balance over the latest valuation, else price plus capex spent, one definition everywhere including the lender's certificate; (4) gross multiple = the model's own; (5) GP promote = the waterfall's carry everywhere (built in 1.1.31); (6) covenants from the loan document, then the Debt tab, never the sizing limits; (7) three cost figures, named differently; (8) "All portfolios" on a portfolio screen shows "Choose a portfolio"; (9) an empty Hold Period reads as 1 year (built in 1.1.31); (10) the 11/22 to 11/25 database changes were at the user's request (manual §3 to say so in 1.1.33); (11) expected downtime stays rounded to whole months, said in the manual.
- **Built in 1.1.31:** A1 to A8; F1 to F3, F5a, F8 and the archived-firm part of F9; B1 to B5, B7, B9, B15, B17 to B21, B24 (fee pro-rating and the fund card's asset count); D1, D3, D4, D7 (wording only), D8, D11, D12; H2 (today from the person's own clock, 92 places, `lib/today.js`) and H3. Tests: `tests/node/review1131.test.cjs` (61) and `tests/e2e/review1131.e2e.cjs` (22). The SQL was run on a local Postgres with every other script, in order, and its rules exercised.
- **Held back, for the user to decide (B13):** counting lender-funded capex against the DSCR, debt yield and loan-to-cost tests. It would cut the loans on three sample assets by $1.5M to $2.2M, change their sample documents, and change the loan on any real asset with lender-funded capex and no loan agreement applied. Lenders commonly size the initial loan on in-place NOI and fund capex on top, so the present behaviour may be intended.
- **Moved to 1.1.33:** F4 (the database writing its own change-log row per save), which needs the Change Log screen to group those rows first; a real first-run screen for a firm with no assets (D7).
- **Found while building:** an emptied Hold Period still stopped the screen after the model was fixed (other parts of the page read the raw value); it is now never stored below 1. The reviewers' "8 places" for the UTC date was 92.

**Live: version 1.1.30, capital projects and the office / industrial mix** (agreed with the user 11/28 with a mockup of each; built 11/28; `SAMPLE_DATA_VERSION` 15; no database change; no return figure moves).
- **Built:** `lib/capitalProjects.js` (`setProjects` keeps `capexBudget` equal to the list's total; `planCapitalFromInputs` seeds the plan; `capitalRows` gives each row its source, jobs, spent and status; `capitalTieOut`; `capitalOverBudget` for the Dashboard, kind `capital`), `components/CapitalProjects.jsx` in the asset inputs, the Capital plan section of `components/BusinessPlan.jsx`. `lib/unitMix.js` (`mixOf`, `officeTie`, `mixCompare`, `portfolioMix`, targets), `components/UnitMix.jsx` (the editor on the Rent Roll, the comparison in the plan, the table on Portfolio Summary), a line on Asset Summary. `office_use_pct` and `office_buildout_pct` are measured limits (`lib/fundLimits.js`, `LIMIT_KEYS`).
- **Sample data (version 15):** `lib/sampleCapital.js`. `withSampleCapital` splits each asset's own Capex Budget into projects (in the closing model too) and turns the plan's single line into them; `withSampleMix` gives every unit a use and an office SF adding up to the building's, with targets. `sampleCapitalJobs` feeds `scripts/sample-yardi/generate.cjs`, so Model Fund I's capital jobs are named after the projects and the plan reads their invoices; `lib/sampleConstructionLoad.js` adds only the capital jobs an asset does not hold.
- **Decided by Claude, confirmed by the user 11/28 ("Ok on the choices you made"):** (1) a project with no construction job keeps the figure entered, marked "entered" (the mockup said $0; this keeps what live plans already hold); (2) the user's "no" on D is read as: a saving cannot be moved between projects without the tie-out showing it; (3) "at purchase" is the closing model's rent roll (`uwBaseline`), else the rent roll on the acquisition date, with no typed snapshot.
- **Sample figures that changed:** the three Model Fund I assets bought after 8/31/2026 show no capital spent (35% before, with no invoice behind it). The others keep their earlier totals, now as invoices.
- **Not built:** the projects in the IC memo and the business plan PDF (the mockup listed them under "Where else it shows").
- **Tests:** `capitalMix1130` node suite (43) and browser suite (26); tie-out and coverage extended; `sampleSync` and `sampleSyncRecords` check version 15 on what is saved.
- **As scoped with the user:**
- **Capital projects (user, 11/28: "Capital projects should all be defined during underwriting and included in the asset business plan").**
  - Underwriting: a list of capital projects (project, type, scope, budget, start, months, expected return) where Capex Budget is today. The Capex Budget is the list's total; an asset with no list keeps its single figure as one line. The model still funds the whole budget at purchase.
  - Asset Business Plan: the Capital plan carries the list project by project, tagged Underwriting, and ties to the underwritten budget; a project added later is tagged **Unbudgeted** and counted. Spent comes from the construction invoices booked to the project's jobs.
  - A Property Condition finding that is a capital item is referred to the asset manager and enters the Capital plan as Unbudgeted. Capital projects are the asset manager's and construction manager's, not the property manager's (user, 11/28).
  - **Decisions (user, 11/28):** A. types: Roof, Parking lot / paving, HVAC, Electrical, Plumbing, Structure, Fire / life safety, Interior, Demise / Combine, Painting, Landscaping, Signage, Site, Contingency, Other. B. Contingency is its own line. C. Tenant improvements for new leases stay per unit in the leasing assumptions. D. "no": read by Claude as a saving on one project cannot be moved to another without counting as unbudgeted (stated to the user, not contradicted).
  - **Later:** the approval of an unbudgeted project comes with Workflow (v1.2); portfolio-wide views by project, status and construction manager come with the Construction Management tab (v1.5) (user: "Let's also plan to have views of this when we build the construction management tab").
- **Office / industrial mix (user, 11/28: "both, in 1.1.30").**
  - On each unit: its use (Industrial, Flex, Office, Other) and its office SF. The units' office SF must add up to the building's Office SF, and Baywise flags a difference.
  - Underwriting: the mix at purchase by units, SF and rent, and the target mix at the end of the plan.
  - Asset Business Plan: the mix today against the target.
  - Asset Summary and Portfolio Summary: the mix, so it can be checked against an agreement's restriction.
  - Sample data on every sample asset, tied out.
- **After 1.1.30, before any v1.2 code (user agreed 11/28): an end-to-end review of the whole app.** Correctness (calculations, the automatic load, every saved figure), a tie-out audit for figures the test does not cover, security (read-only on live data), test coverage, the manual against the screens, dead code. One ranked findings list; fixes in a clean-up patch (1.1.31) with nothing new in it. Claude asks for the user's go-ahead before starting (a large job).

**Live: version 1.1.29, New Portfolio Setup and the Insurance tab's two sections** (built 11/28 at the user's request, after 1.1.28 was to be the last 1.1 patch; merged 11/28 as PR #135, `ec0491f`, with the user's OK and green tests; GitHub Release v1.1.29 published by the user and checked 11/28; live data read back 11/28: sample data version 14, the setup terms on both portfolios, both agreements replaced, nine tenants' insurance dates; `SAMPLE_DATA_VERSION` 14; no database change; no return figure moves).
- **Why (user, 11/28):** "It just provides for funds. We need to be able to setup and edit the three different types of Portfolios. Label the Button New Portfolio Setup and build it out." The setup window was the fund form with a Type drop-down. Design agreed with the user before coding (a mockup): type first and then fixed; a few steps; the investor; the target return (IRR, multiple and cash yield); restrictions, the unmeasurable ones listed for reference; the term of the agreement; a fund's investors stay in the CRM; a separate account's approval per deal recorded only, the approval step in 1.2.
- **New Portfolio Setup / Edit Portfolio:** `lib/portfolioSetup.js` (steps, words and starting terms by type; `targetReturn` / `withTarget`; `restrictionsOf` / `addRestriction` / `removeRestriction`; `agreementTerm` / `agreementEvents`; `reviewSections`; `investorSummary`) and `components/FundTermsEditor.jsx` rebuilt as a type chooser, six step pills and a review page. A new portfolio is created from the review page; an edit saves from any step.
  - **One set of targets:** the target return is `fundPlanTargets` (the portfolio plan's), with `cashYieldPct` added; `lib/fundPlan.js` gains `returns.avgCashYield` and a "Cash yield (average year)" row in `planCompare`.
  - **Restrictions are the portfolio's limits** (`terms.limits`): measured kinds against actual on Portfolio Limits, the rest listed for reference. `compareDoc` keeps several limits of the same kind apart (`other`, `other_2`).
  - **Agreements:** `FIELDS.lpa / jva / sma` gain the target return; the JVA the investor type, agreement date, outside sale and buy-sell dates; the SMA the investor type, authority, agreement date and termination notice (`TERM_TARGETS`, `authorityOf`, `investorTypeOf`, `setTermPath`). Applying a term marks it in `termSources`.
  - **Shown on:** Portfolio Summary (a "Capital partner / Client and agreement" box); Upcoming Events (the venture's outside sale and buy-sell dates).
- **Insurance tab (user, 11/28: property insurance is the sponsor's; tenant liability is the tenant's, with proof):** `lib/tenantInsurance.js` and a Tenant insurance section in `components/PropertyMgmt.jsx`. One row per tenant in place today; the lease's requirements, the certificate, its expiry and shortfall are the Risk Report's existing check (`insuranceGaps`); `inputs.tenantInsurance` keeps the requested and received dates and a note.
  - **A rent-roll-only tenant** (user: "Agree on the rent roll. It should also trigger an action to upload the lease") has a row marked "No lease requirements on file", and the Dashboard raises the action.
  - **Dashboard (`lib/home.js`, kind `tenantins`):** upload leases, get proof and cover below the lease as one action per asset; each certificate's expiry as a dated event. Only when signed in (the leases and certificates are the firm's documents).
- **Sample data (version 14):** `sampleSetupTerms` / `withSampleSetupTerms` in `lib/sampleVentures.js` (each term only where the portfolio has none); the JVA and SMA rewritten by `venture_docs.cjs` and replaced by the load (`lib/sampleDocChanges.json` "14"; `supersededSampleDocs` now also matches the two portfolios' own agreements); `lib/sampleTenantInsurance.js` adds the requested and received dates for the nine tenants with a sample lease, from the sample certificate's own date.
- **Decided by Claude, confirmed by the user 11/28 ("I agree with your choices in v1.1.29"):** (1) Dashboard actions are one line per asset, not per tenant; (2) the setup target is the portfolio plan's targets, one set; (3) a separate account's fee on value (shown as a choice in the mockup) is not built, because it would change the fee calculation.
- **Tests:** new `setup1129` (28) and `tenantIns1129` (19) node suites; new `portfolioSetup1129` (30) and `tenantIns1129` (15) browser suites; `sampleSync` checks what is saved for version 14 and that the earlier JVA is replaced; the coverage and tie-out tests extended; seven browser suites updated for the new buttons and steps.
- **Next:** 1.1.30 (above), then the end-to-end review, then version 1.2, Workflow.

**Live: version 1.1.28, the sample joint venture's and separate account's remaining tab data** (built 11/28; merged 11/28 as PR #134, `1d7b8e9`; GitHub Release v1.1.28 published by the user and checked 11/28; live data read back 11/28: version 13, business plans on all four assets, leasing and property management on the three held, proposals and aged rent on both portfolios; `SAMPLE_DATA_VERSION` 13; no database change; no figure of Model Fund I or of the four assets' models moves).
- **Module:** `lib/sampleVentureData.js`. `withSampleVentureData(inputs, dealId, { todayISO })` adds each piece only where the asset has none; `sampleVentureFundData(name, deals, terms, …)` the portfolio's records; `sampleVenturesFull` wraps `sampleVenturesToAdd` for a firm that has neither portfolio yet.
- **Business plans (all four assets):** the plan and closing budget are the closing model's (`uwBaseline` through `seedPlan` and `budgetFromModel`); the monthly actuals are the asset's model today (with the leases signed since), from the first full month to last month, or to the sale. So plan against actual is underwriting against what happened. Since closing (test copy): Gateway +1.6%, Summit +2.3%, Orchard +1.7%, Foundry −44.7% of budgeted NOI, with Foundry's lease-up milestones late and a risk noted.
- **Leasing (the three held assets):** prospects on the units vacant today (`sampleLeasingFor` on the rent roll as of today: 8, 23 and 10) with a renewal each, screenings on those at LOI or lease out, a leasing manager, and Vacant since on a unit vacant since purchase.
- **Tenant credit (one story per held asset, on a tenant in place today):** Summit an open flag (asked to defer rent), Foundry a conditional screening, Orchard no record on file. Each portfolio gets two months of aged receivables for those tenants (`delinquency`), mapped to their units.
- **Property Management (the three held assets):** a parcel, this year's two tax bills (paid) and next year's first, three policies in force, four property condition items from the building and site facts, four service contracts in force; one tax appeal (Foundry) and one closed claim (Summit). Amounts are the asset's own tax, insurance and repairs assumptions.
- **Distribution Analysis:** last quarter's proposal for each portfolio, from the tab's own `distributable` and `chooseDistribution` (test copy: $569,960 and $571,355, split 90 / 10 by capital).
- **The sale's proceeds, distributed per the waterfall (user, 11/28: "sale proceeds should be distributed to the capital partners per the waterfall").** `lib/distributions.js` `splitSaleProceeds(fundEvents, terms, date, amount)`: as `splitDistribution`, on the portfolio's events before the quarter of the sale, with the proceeds added as kind `capital` on the sale date. `sampleSaleDistribution` gives the joint venture's: net proceeds $45,967,456, LP $41,370,710, GP $4,596,746 (test copy; no promote, because capital and the preferred return are not yet returned, so it is 90 / 10). It is recorded as the tab records a paid distribution: a paid proposal (`dp-sample-sale-sample-jv-1`, Q2 2026, paid 7/15/2026) and a capital activity entry of type `distribution` (`sca-sale-sample-jv-1`). The distribution notice is regenerated with the same amounts and replaces the 1.1.27 copy (`lib/sampleDocChanges.json` sales "13"; `supersededSampleSaleDocs` now also covers the two portfolios' assets). Checked: the joint venture's fees, promote, co-invest profit and IRR are unchanged by the record.
- **Decided by Claude, for the user to confirm:** (1) nothing but the business plan is added to the sold asset (the user asked what this meant, 11/28; explained, awaiting an answer). (2) A unit carrying a sample credit story is marked `sampleCreditStory` so the load adds the story once.
- **Tests:** `ventures1128` node (60); +6 checks in `sampleSync` on what is saved; the coverage and tie-out tests extended.
- **After this:** v1.2 (Workflow).

**Live: version 1.1.27 (release published by the user and verified 11/28), the sample joint venture's and separate account's documents; a tenant that moved out; Model Fund I's construction management fee on construction spending** (built 11/28; merged 11/28 as PR #133, `0d44bb3`, with the user's OK and green tests; the user will publish GitHub Release v1.1.27 when back on a good connection, then the live load is read back; `SAMPLE_DATA_VERSION` 12; no database change).
- **Documents (13, `scripts/sample-deal-docs/venture_docs.cjs` → `docs/sample-deal-docs/ventures/`, published by `copy_public.cjs`):** the JVA and the SMA (each on its portfolio), the two outside GP partners' agreements, the sold asset's closing statement, post-closing true-up and distribution notice (on its closed sale), a Phase I and a Phase II on Example Foundry Flex Park, and the 12/31/2025 appraisal behind each of the four assets' marks. Every figure is read from `buildSampleVentures`; `--check` fails when they are stale. The coverage test's pending list is now empty (every tab data set and every document type has a sample).
- **What the documents read, added to the builder and the load:** building and site facts on the four assets (`sampleVentureFacts`, `withSampleVentureFacts`: only where the asset has none); Foundry's Phase I recognized a condition and its Phase II came back clean.
- **Decided by Claude, for the user to confirm:** (1) a clean Phase II now closes the condition its Phase I recognized (`lib/assetFacts.js` `environmentalOpen`; before, a recognized Phase I stayed open whatever the Phase II said). (2) A separate account agreement can carry a preferred return and promote (`FIELDS.sma`), because the sample one does. (3) The distribution notice states the amount (the sale's net proceeds) and that it is allocated under the JVA; it gives no split between the partner and the sponsor, because the app holds no distribution record for it yet (1.1.28). (4) No BOV, offer or P&S for the sold asset: the sale record holds none, so a document would state figures the app does not. (5) No sample leases for the four assets (Model Fund I has nine).
- **A tenant that moved out with no replacement (user, 11/27: "fix in 1.1.27"):** `unit.moveOut` `{ date, tenantName, reason, note, by, at }` (`lib/leaseHistory.js`: `recordMoveOut`, `removeMoveOut`, `moveOutOf`, `moveOutMonth`). The lease running that day ends then (early, or after holding over); `leaseToday` gives `vacant` with `movedOut`; it is not flagged as an ended lease. The model (`lib/calculations.js` `simulateUnit`) vacates the unit the next month with no renewal chance, and re-lets it after the unit's downtime as a new lease; a lease recorded afterwards takes over. Rent Roll → open a unit → **Tenant moved out**. Sample: one on Foundry (unit 002, 8/31/2026), `withSampleMoveOut` (only where the asset has no move-out).
- **Model Fund I's construction management fee (user, 11/27: "switched in whatever next patch you think is best"):** `cmFeeBasis: "spend"` in `sampleDealFrom`; the load's `withSampleCmFeeBasis` switches an asset (and its screening copy) only where it still holds the earlier sample fee (1.5%, on asset value). Returns rise (Airport Flex Park 31.0% → 33.7%; the fund's fee over the holds $5,184,000 → $121,068, test copy). The IC memo and IC presentation are rewritten and replaced by the load (`lib/sampleDocChanges.json` "12"); the IC approval's return follows (`lib/sampleTermChanges.json` "12"). With the lower fee the fund now has cash to distribute last quarter, so `sampleFundData` adds a distribution proposal (about $10,700), which clears the last pending data set.
- **Load (version 12):** the two portfolios are now added and saved before the document uploads (their documents are filed against them in the same pass, also for a firm that has neither yet); `sampleDocPlan` takes the firm's portfolios (a portfolio's own document only when the firm has it) and files a closed sale's documents on that sale by id; each outside GP partner's agreement document is linked to the agreement already on the list.
- **Also fixed:** leases and move-outs entered on the Rent Roll now record who entered them (the email was not passed to the form in 1.1.24).
- **Tests:** `ventures1127` node (39), `moveout1127` browser (13), +11 checks in `sampleSync` on what is stored and saved; `expected.json` updated for the fee basis (intended).
- **Followed by 1.1.28** (above).

**Live: version 1.1.26, the sample joint venture and separate account: terms, assets and figures** (built 11/27; merged 11/27 as PR #132, `e5255c7`, with the user's OK and green tests; GitHub Release v1.1.26 published by the user and checked 11/27; the load read back from the firm's live data 11/27: version 11, both portfolios, four assets, 234 leases, marks, GP partners and pipeline deals; Model Fund I's figures do not move; `SAMPLE_DATA_VERSION` 11).
- **Builder:** `lib/sampleVentures.js` `buildSampleVentures({ baseInputs, gp, todayISO })` → `{ deals, valuations, funds, gp, pipeline }`. Each asset is built at purchase with `sampleDealFrom` (extracted from `buildSampleDeals` in `lib/samplePortfolio.js`; Model Fund I's output is unchanged, the tie-out test confirms it), frozen as `uwBaseline` (`freezeBaseline`), then given the leases signed since purchase (`addLaterLease`), the sale (`makeSale`, `closeSale`) and, for the asset behind plan, long downtime on the still-vacant units, a 7.0% exit cap and market rent at 97% of underwritten. Fixed ids (`sample-jv-1..3`, `sample-sma-1`, units `<id>-u<name>`, leases `<unit>-l<n>`), fixed rate path per asset (`sofrCurveSource: "manual"`), manual cap costs.
- **Fees:** the asset management fee is the portfolio's `mgmtFeePct` on invested equity (0.75% / 1.25%), not an asset-level fee, so it is the sponsor's revenue in GP and Firm Economics (decided by Claude: an asset-level `amFeePct` is not counted as a fee there). Property management 5% and construction management 1.5% are the assets' own.
- **GP partners:** two partners and two fund-wide agreements (`gpa-sample-jv`, `gpa-sample-sma`: 50% of the GP capital, 25% of the GP side's promote), saved checked through `saveAgreement`; `applyAgreements` builds each portfolio's GP parties. Their agreement documents come in 1.1.27.
- **Load:** `sampleVenturesToAdd(have, …)` returns only what is missing; `app/page.jsx` `addSampleVentures` applies it from the automatic load and from Load Model Fund I. The two pipeline rows are screened with `pipelineToDeal` like the other sample rows.
- **Figures (test copy, 11/27/2026):** Gateway 23.6% IRR / 2.35x realized against 20.2% underwritten, sold for $85,650,000; Summit 18.8% against 15.9%; Foundry −15.4% against 18.4%, 76% leased, marked $47,650,000 against a $51,500,000 cost; Orchard 18.0% against 15.4%. Joint venture: fees $4,265,645, promote $2,697,568. Separate account: fees $2,012,246, promote $2,461,760. Firm: fees $6,277,891, promote $3,869,496, co-invest profit $3,101,706.
- **Construction management fee basis (user, 11/27: "1.5% on construction spending"):** new input `cmFeeBasis` (`value`, the default and the behaviour before; `spend`). `spend` charges `cmFeePct` on the capital budget in year 1 and on each year's tenant improvements (`tiOnly`, a new per-unit accumulator in `lib/calculations.js`; commissions and free rent are not construction). The quick model charges it on the capital budget in year 1. The two sample portfolios use `spend`; Model Fund I and the user's assets are unchanged (`value`). The user's first review of the figures showed the fee on asset value at $11,940,000 for the two portfolios; on spending it is $248,138. Whether Model Fund I should move to `spend` is the user's to decide (it would move its figures and its documents).
- **Found while building, to fix in 1.1.27 (user, 11/27):** a tenant that has moved out with no replacement cannot be recorded (a unit whose last lease ended reads as "ended, no lease recorded" and is treated as occupied). The behind-plan asset's vacancy is therefore units that were vacant at purchase.
- **User's review of the figures (11/27):** construction management on construction spending (done here); the joint venture's small promote is acceptable; the asset management fee as the portfolio's fee is acceptable.
- **Sold assets (found when GitHub's full run failed three older browser suites, 11/27):** nothing had ever been sold in the sample data, and only Dispositions knew an asset could be. New `lib/assetStatus.js` (`isSold`, `notSold`, `saleDateOf`, from `inputs.realizedSaleDate`). Applied in `lib/home.js` `held` (Dashboard, watch list, vacant units), `creditRows`, `riskReport`, `limitInputs` (with a date), `fundLoans`, `endedLeases` and the Leases tab's SNDA list. Not applied to the return screens. Still open for a later patch: the per-asset tabs still open a sold asset as if operating, and nothing locks it (the user's Dispositions workflow step 25).
- **Tenant credit on the new assets:** `withScreenings` gives each tenant in place a clean screening in its own name (a record with the fields `recordFrom` saves), so Tenant Credit does not list 240 tenants as missing. `creditRows` now counts, on a new tenant's lease, only the records naming that tenant and the flags dated since its lease began.
- **Older browser tests updated:** `acq116` (five sample pipeline deals), `samplePlans` (the watch list now also shows the asset behind plan). `credit118` (flags a Model Fund I tenant for that fund's risk report).
- **A closed sale's dates stay on the Dashboard Calendar** (`lib/home.js`: the sale events read every bought asset, sold or not; `phaseP` caught it).
- **The sample fund no longer depends on the computer's date (found 11/28 UTC, when the tie-out test failed overnight):** `withSampleComps` was called without the build date, so the mock rent comps (and the rent survey dated from them) were dated from the real day whatever `todayISO` the fund was built for. `buildSampleDeals(baseInputs, { todayISO })` and `sampleDealFrom` now pass it; `buildSampleFund` passes its own; the two sample portfolios pass their fixed date. `fund.json` and the sample documents are unchanged.
- **Coverage test:** "leases signed since purchase" and "sold assets" are no longer pending; the pending documents now point at 1.1.27 and the distribution proposals at 1.1.28.
- **Tests:** `ventures1126` node (59) and browser (6); `sampleSync` (+11 checks on the saved data) and `sampleSyncRecords` (+3).

**Before: version 1.1.25, the lease in effect today on the remaining screens; Deal Screener renamed Underwriter** (built 11/27; merged 11/27 as PR #131, `0c08de4`, with the user's OK and green tests; GitHub Release v1.1.25 published by the user and checked 11/27; Model Fund I's figures do not move; no sample data, `SAMPLE_DATA_VERSION` stays 10; Vercel Web Analytics switched on by the user in Vercel 11/27).
- **Reads switched to `unitsToday` / `inputsToday`:** `lib/riskReport.js` (each asset's `units` as of the report date), `lib/fundLimits.js` (`limitInputs(..., { todayISO })`: tenants only; passed by the risk report, `components/FundLimits.jsx`, `lib/quarterlyReport.js` at the quarter end and `lib/fundImpact.js`), `lib/creditReview.js` (`creditRows` at `asOf`), `lib/assetReport.js` (at the quarter end, occupancy included), `lib/businessPlan.js` (`assetKpis`), `lib/home.js` (`vacantUnits`), `lib/delinquency.js` (`aggregate`, at the month's `asOf`), `lib/leasing.js` (`vsPlan`) and the Leasing tab's in-place rent against comps. `underwrite` is never given the transformed units.
- **`unitToday` additions:** `leaseTodayKind`, `leaseTodayStart`, and `vacantSince` for a unit vacant between leases.
- **SNDAs (`lib/snda.js`):** every reader takes `{ todayISO }`. `unit.snda.tenant` is recorded when a status is set on a new tenant's lease; on such a lease a record with no matching tenant is the former tenant's and is ignored (`formerTenant` on the row). Existing records are not rewritten, so the sample SNDAs are unchanged.
- **Leases tab:** `MismatchFlag` compares the abstract with the purchase lease and with today's lease and takes the better match. Applying an abstract still edits the rent roll at purchase.
- **Rename:** "Deal Screener" → "Underwriter" in `app/`, `lib/`, `components/` and `tests/` (text only; the tab id stays `quick`), and in the manual's current sections. History notes keep the old name.
- **Decided by the user 11/27:** the rename goes in this patch; **1.1.28 is the last 1.1 patch** (1.1.26 to 1.1.28: the sample joint venture and separate account).
- **Vercel Web Analytics (user, 11/27):** `@vercel/analytics` 2.x, `<Analytics />` in `app/layout.jsx` beside Speed Insights. The user switches it on in the Vercel dashboard (Project → Analytics → Enable); there is no tool here to do it.
- **Tests:** `leasetoday1125` node (31) and browser (10).

**Earlier: version 1.1.24, leases signed after purchase** (built 11/27; merged 11/27 as PR #130, `08de56f`, with the user's OK and green tests; GitHub Release v1.1.24 published by the user and checked 11/27; Model Fund I's figures do not move; no sample load).
- **Why (found starting the sample joint venture, 11/27):** the model is anchored at the purchase date (`analysisStart`; `unit.monthsRemaining` counted from it) and a unit held one lease. On a $50,000,000, 70-unit test asset: bought 6/2026, 0 of 63 leases ended by 11/27/2026; bought 3/2023, 60 of 63; bought 6/2022, 63 of 63. `signProspect` copied only the credit screening. The user chose to fix the model first (option 1), then approved the mockup: lease history (not a full re-forecast from today); Signed adds the lease automatically; an ended lease is flagged on the Rent Roll and the Dashboard.
- **Data:** `unit.laterLeases` (`lib/leaseHistory.js`): `{ id, kind, tenantName, start, end, rentPSF, escalationPct, rentSteps?, freeMonths, tiPSF, lcPct, source, prospectId? }`. `leaseToday`, `unitToday` / `inputsToday`, `endedLeases`, `leaseHistory`, `addLaterLease` (refuses a start by the purchase date and overlaps), `laterLeaseMonths` for the model.
- **Model** (`lib/calculations.js`, the unit loop): a later lease's months earn its rent; the gap before it is vacant at market; its TI, commission and free rent are charged in its first month; the last later lease's final month hands back to the rollover code; the purchase lease's end is not rolled when a later lease is recorded. A unit with no later leases takes none of these branches.
- **Screens:** `components/LeaseHistory.jsx` (`LeasesToday`, `UnitLeaseHistory`) on the Rent Roll; the row badge; lease analytics on the Rent Roll and Asset Summary read `inputsToday`; `lib/home.js` lists one `leaseended` action per asset and no longer lists an ended lease as "expires".
- **Active Leasing:** `signProspect` adds `prospectLease(p)` to the unit and returns `lease` or `leaseError`.
- **Left for 1.1.25 (done there):** the risk report, Tenant Credit, the SNDA list, the Leases tab and the asset report.
- **No sample data:** adding a later lease to Model Fund I would move its figures and documents; the coverage test lists "leases signed since purchase" for the sample joint venture and separate account.
- **Numbering:** 1.1.25 the remaining screens; the sample joint venture and separate account from 1.1.26 (terms confirmed by the user 11/27: JV asset management 0.75%, separate account 1.25%, property management 5.0% and construction management 1.5% in both, 8% preferred return then 20% promote to a 14% IRR and 30% above in both, outside GP partner funding 50% of the sponsor's co-invest; the user confirmed the assets and dates).
- **Tests:** `leasehist1124` node (36) and browser (19); `credit118` browser (signing adds the lease).

**Earlier: version 1.1.23, a sample document for every document type that had none** (built 11/27; merged 11/27 as PR #129, `fef9a60`, with the user's OK and green tests; GitHub Release v1.1.23 published by the user and checked 11/27 1:02 PM Pacific; the live load ran 1:17 PM and was read back: version 10, 97 documents, the fixed prospect, the research items).
- **Generator:** `scripts/sample-deal-docs/more_docs.cjs` → `docs/sample-deal-docs/more/` (23 documents, `--check`). It reads the fund through `buildSampleFund` on the fixed date and the sample leases' index. `copy_public.cjs` puts each into the list it belongs to: `manifest.deals` (billing), `manifest.dispositions`, `manifest.propertyMgmt`, and the new `manifest.acquisition` and `manifest.leasing`; `manifest.research` gains the zoning report, the rent comp report and five copies of documents the fund already has.
- **Finding:** the sample prospects (names, stages, terms) depend on the day they were added, so the firm's live prospects are not the ones the code builds today. A fixed document cannot tie to them. Hence `sampleDocProspect` (`lib/sampleLeasing.js`): one prospect with fixed terms on Airport Flex Park's vacant unit, added by `withSampleDocProspect` where missing. The rent comps keep the same ids, addresses, tenants, sizes and rents whatever the day (only signing dates move), so the rent comp report lists them without dates and is filed only when the asset holds exactly those comps.
- **Research items of the remaining types** (`sampleResearchExtra`, `withSampleResearchExtra`: added by id where missing).
- **Loader** (`lib/sampleDocs.js`): kinds `acq` (`[acq] <type>: <file>`) and `leasingdoc` (`[leasing:<prospect or comps>] …`); research files are de-duplicated by title, because a research copy is a file the asset already has under another title.
- **Acquisition Documents** (`lib/acquisitionDocs.js`, `FILED_ELSEWHERE`): `[fact:pcr]`, `[fact:phase1]`, `[fact:survey]` and `[snda:…]` documents count as the checklist's property condition report, Phase I, title and survey, and SNDA (read-only rows).
- **The load (sample data version 10):** the two asset steps run with the others in `withDocs`; the documents go through `addSampleDocuments`.
- **Live data read (read-only, 11/27):** Airport Flex Park's unit 012 is vacant at $39.64 and its six rent comps have the ids and rents the report lists, so every 1.1.23 document should file on the firm's live data.
- **Still listed in the coverage test, for 1.1.24:** `closing_disp`, `post_closing`, `distribution_notice`, `jva`, `sma`, `phase2`.
- **Tests:** `docs1123` (83); the earlier suites are scoped to their own document sets; `sampleSync`, `sampleSyncRecords` and `sampleDocs` browser tests check what is saved.

**Live: version 1.1.22, fund-level sample data and the coverage test** (built 11/27; merged 11/27 as PR #128, `1755d6c`, with the user's OK and green tests; GitHub Release v1.1.22 published by the user and checked 11/27 12:04 PM Pacific; the live load ran 12:06 PM and was read back: version 9, the user's own eight capital activity entries untouched, Sell now on three assets, the Original plan and targets, the 2026 Q3 issued report, one Portfolio Impact scenario, the benchmark series).
- **Correction (11/27):** the "Portfolio Summary called $34.0M → $0" change was measured on the test copy. The firm's live fund already had a capital activity ledger the user entered (seven sub line draws and a $30,000,000 call), so no sample ledger was added and that figure did not change on live.
- **Verified gap list.** The survey's list was checked by code, not by reading: `tests/node/coverage1122.test.cjs` lists every tab (`lib/tabs.js`, moved out of `app/page.jsx`) with the data sets it shows, and every document type list (library, acquisition checklist, disposition, leasing, fact, research, Property Management sections), against the sample fund and `public/sample-docs/manifest.json`. Corrections to the survey: marks only on two assets is by design (an asset is held at cost for six months).
- **Fund-level records** (`lib/sampleFundData.js`, `sampleFundData`): capital activity (one sub line draw per purchase), the original plan (`freezePlan(fundProjection)`) and targets, Sell now decisions on the assets being sold, last quarter's internal report (`buildQuarterlyReport` → `issueReport`, with the benchmark section), a Portfolio Impact scenario (`fundImpact` → `saveScenarioVersion`) for the screened sample pipeline deal. Each only where the fund has none.
- **Benchmark series** (`withSampleBenchmarks`, `lib/sampleBenchmarks.json` from `scripts/sample-benchmarks/make_benchmarks.cjs`, which runs the app's parsers on `docs/sample-benchmarks`; `--check` in the test).
- **Figure that moves:** Portfolio Summary "called" was the model's purchase equity to date when there was no ledger ($34,042,042 on the test copy); with the ledger it is $0 called and that amount on the sub line. Returns, the quarterly projection, deployed capital and dry powder are identical (tested).
- **Not sampled on Model Fund I, by its nature:** a distribution proposal (nothing distributable) and Track Record (nothing sold). Both come with the older vehicles.
- **The load (sample data version 9):** the fund step runs after the asset steps, inside the same `setFunds` that records the version; the Load button adds the same records.
- **Still missing, listed in the test:** 37 document types with no sample document. Several are a document the fund already has under another list (property condition report, Phase I, survey, SNDA, appraisal, BOV), so part of 1.1.23 is filing or linking, not writing.
- **Numbering (Claude, 11/27; to confirm with the user):** **1.1.23** sample documents for the remaining types; **1.1.24** sample joint venture and separate account (was 1.1.23).
- **Rule added to AGENTS.md:** "Sample data for everything".
- **Tests:** `fund1122` (55), `coverage1122` (255); both browser tests of the load check the saved records.

**Live: version 1.1.21, sample Property Management data, third-party research and the lease rent steps** (built 11/27; merged 11/27 as PR #127, `82fa417`, with the user's OK and green tests; GitHub Release v1.1.21 published by the user and checked 11/27 11:23 AM Pacific; the live read-back waits for the user to open Baywise).
- **Split decided by Claude 11/27:** the test-data patch was cut in two after a read-only survey of every tab and document type (an Explore agent) found far more gaps than the audit of 11/27. 1.1.21 is what is built here; **1.1.22** is the rest with the coverage test and the AGENTS.md rule; **1.1.23** is the sample joint venture and separate account.
- **Property Management** (`lib/samplePropertyMgmt.js`, `withSamplePropertyMgmt`): parcels, bills, appeals, policies, claims, findings and contracts on all nine sample assets, derived from the asset (budget lines through `budgetMonth`, purchase price, building and site facts). Fills only empty sections. Documents: `scripts/sample-deal-docs/pm_docs.cjs` writes nine (three assets) from `fund.json`, filed as `[pm:<section>]`.
- **Third-party research** (`lib/sampleResearch.js`, `withSampleResearch`): a market report (the submarket's 2026-Q3 statistics) and a rent survey (`rentCompStats` of the asset's rent comps) per asset. `scripts/sample-deal-docs/research_docs.cjs` writes three market reports, filed as `[research:<id>]`; the Third-Party table now shows a file found by that title. The load skips a report whose research item is not on the asset.
- **Lease rent steps** (`lib/sampleLeaseSteps.js`, `lib/sampleLeaseSteps.json` from `scripts/sample-leases/make_steps.cjs`): applied first in `buildSampleFund`. Regenerated: `fund.json`, the Airport Flex IC memo, the Harbor Light and Mill Creek broker opinions and offers, `lib/sampleDocTerms.json`, the sample Yardi income statement. Figures as measured in the 1.1.20 entry below.
- **The load (sample data version 8):** `withSampleLeaseSteps`, `withSampleResearch`, `withSamplePropertyMgmt` add only what is missing. `withSampleTermChanges` (`lib/sampleTermChanges.json`, eleven figures) writes a new sample figure only where the asset still holds the old one. `lib/sampleDocChanges.json` lists the five rewritten documents for replacement.
- **Live data read (read-only, 11/27):** the nine sample assets hold six rent comps and a plan each, the firm holds 72 market statistics whose 2026-Q3 figures are the ones the market reports state, Airport Flex's IC NOI is $462,176 and the Harbor Light and Mill Creek sales hold the earlier sample values, so every step applies.
- **Tests:** `pmdata1121` (110), `research1121` (33), `steps1121` (46); both browser tests of the load check the saved rows, research and steps.
- **Gaps for 1.1.22 (from the survey; each to be verified when built):** tabs: capital activity (Portfolio Return, Distribution Analysis history), distribution proposals, saved Portfolio Impact scenarios, Sell/Hold decisions, issued reports, portfolio plan versions and targets, benchmarks (sample files exist in `docs/sample-benchmarks`, nothing loads them), valuation marks beyond two assets. Document types with no sample: billing, closing statement (sale); acquisition types such as current leases, title and survey, zoning, lender appraisal, IC presentation, loan term sheet, deed; sale types such as listing agreement, marketing, post-closing, distribution notice; leasing proposal, LOI, lease draft, approval memo, broker report, comps; tenant credit kinds; research types beyond the market report. Also noted: the pipeline, market data, plans, leasing and construction come only from Load Model Fund I, not from the automatic load; the tab list in `app/page.jsx` is not exported and the coverage test needs it.

**Live: version 1.1.20, Deal Screener fund summary line and housekeeping** (built 11/27; merged 11/27 as PR #126, `683641b`, with the user's OK and green tests; GitHub Release v1.1.20 published by the user and checked 11/27 4:32 AM Pacific).
- **Deal Screener (user, 11/27, option 1):** the "Model in fund" panel duplicated Portfolio Impact. `components/ScreenerFundImpact.jsx` now renders one line (fund, net LP IRR without → with, equity needed, dry powder after, new limit breaches) and a button that calls `preloadImpact` and opens Portfolio Impact. Percentages use two decimals, as Portfolio Impact does; `tests/e2e/phaseM.e2e.cjs` checks the line's net LP IRR is the one Portfolio Impact shows. No figure changes.
- **Housekeeping built:** lint runs in CI and fails on errors (`.cjs` files may use `require`); one real error fixed (the Fund Plan chart reassigned a variable during render); six unused imports removed. Browser tests run with today fixed at 2026-11-27 (`tests/e2e/clock.cjs`, loaded by `tests/run-e2e.cjs`; `E2E_TODAY` overrides it): the date is shifted, not stopped, in Node and in every page.
- **Housekeeping not built (left open):** shorter save waits in browser tests (risk of unreliable tests for little gain); duplicated formatters; splitting `app/page.jsx`; the performance notes above (curve object rebuilt each render, documents refetched by 18 components). 56 lint warnings remain (unused variables, hook dependencies).
- **Lease rent steps: decided by the user 11/27 (option 1): folded into the test-data patch.** Measured 11/27 (not built): the model already follows a unit's `rentSteps`; the gap is that the nine sample leases' steps are not on their units. With them, year-one NOI moves −$432 to +$505 per asset (+$1,958 on $5,440,891 for the fund), hold-period operating cash flow +$1,694, IRR by at most 0.005 points (unchanged at the precision shown), going-in cap by 0.01 on three assets; loans, equity, exit values and marks do not move. Ripple: the Airport Flex IC memo's year-one NOI ($462,176 → $462,412), and the Harbor Light and Mill Creek broker opinions and offers, which move $50,000 because the opinion rounds to the nearest $50,000 (Harbor Light most likely $10,150,000 → $10,200,000, offer $10,050,000 → $10,100,000; Mill Creek $15,400,000 → $15,450,000, offer $15,250,000 → $15,300,000). Those sale figures are saved on two sample sales in the firm's live data, so the load must update them only where untouched and replace five documents. Design tried: `lib/sampleLeaseSteps.json` written from the lease abstracts (`scripts/sample-leases/make_steps.cjs`), applied first in `buildSampleFund`; then `export_fund.cjs`, the deal and sale documents, `make_terms.cjs`. The user sees the figures again before that patch merges.
- **Numbering (final, 11/27):** **1.1.21** complete test data for every tab plus the lease rent steps; **1.1.22** sample joint venture and separate account. This replaces the numbering in the 1.1.19 entry below and in the older list further down.

**Earlier: version 1.1.19, property management fee paid asset by asset** (built overnight 11/27; merged 11/27 as PR #125, `e184db3`, with the user's OK ("Ok to merge") and green tests; GitHub Release v1.1.19 published by the user and checked 11/27 3:07 AM Pacific; no sample load, so no live read-back).
- **Decided:** each asset's property management fee is paid to whoever manages that asset (`propertyManagementFirm.type` in the asset inputs: this firm or a named third-party servicer). The fund's "who is paid" setting is the default for an asset with nothing set. The fee itself, NOI, investor returns and the promote do not change; only who receives the fee.
- **Built:** `pmPayeeOf`, `pmServicerOf`, `feePaidTo`, `pmPayeeText` in `lib/gpEconomics.js`; `assetFees` and `fundGpEconomics` carry `pmThird` (the part paid to a servicer) by year, to date and by asset; `partyEconomics` and `lib/firmEconomics.js` split the fee with it; Sponsor Economics → By asset shows a servicer's fee in grey; the asset-inputs flag became a grey note (`pmFeeNote`); a note on the fund terms row says it is the default.
- **Before and after (test copy):**

  | Figure | Before | After | After, with Ridgeway Trade Center at a servicer (worked example, not saved) |
  |---|---|---|---|
  | Property management fee the assets pay | $1,897,355 | $1,897,355 | $1,897,355 |
  | of it, to this firm | $1,897,355 | $1,897,355 | $1,702,088 |
  | of it, to a servicer | $0 | $0 | $195,267 |
  | All fees, Model Fund I | $11,211,481 | $11,211,481 | $11,211,481 |
  | Firm fee income, life | $11,211,481 | $11,211,481 | $11,016,215 |
  | Firm fee income, to date | $2,035,503 | $2,035,503 | $2,023,337 |
  | Promote, investor returns | | unchanged | unchanged |

  Model Fund I does not move because all nine sample assets are managed by this firm.
- **Tests:** `tests/node/pmfee1119.test.cjs` (22 checks); tie-out section 14 (firm share + servicer share = fee paid, asset to fund to firm); `pm1113` node and browser tests updated.
- **No database change, no new sample data** (`SAMPLE_DATA_VERSION` stays 7).
- **Numbering (final, 11/27):** the rent steps were split out at the user's suggestion: **1.1.20** lease rent steps (review before merge; the lease wins where it disagrees with the unit's escalation); **1.1.21** housekeeping and the Deal Screener summary line; **1.1.22** complete test data for every tab (Claude may merge when green); **1.1.23** sample joint venture and separate account. The list further down shows earlier numbers: add two to its 1.1.19 and 1.1.20 entries.
- **1.1.23 scope (user, 11/27; scoped, not built):** new assets loaded into the same sample dataset as Model Fund I. A **separate account** set up in 2023 with one owned asset. A **joint venture** set up in 2022 with two owned assets (one well behind its targets), one asset bought before 2023, held its four-year plan and sold in 2026 (the Track Record example), and two pipeline deals. Each asset about $50,000,000 with 60 to 80 units; four-year hold plans; fixed dates in the past. A complete document set for each, with lease and credit documents for the ten largest tenants. Each portfolio has its agreement with abstract and its own new outside GP equity partner (two different partners, not Model Fund I's). Promote, incentive terms and the Firm / GP Economics treatment are decided at build.

**Earlier: version 1.1.18, fix to the automatic sample load** (built 11/27; merged 11/27 as PR #124, `c0c6045`, with the user's OK and green tests; GitHub Release v1.1.18 published by the user; live read-back 11/27 2:20 AM Pacific: sample data version 7, two leases signed and two requested on each of the two assets with a loan rule, facts on nine assets, credit on 123 units, comps on three sales, 55 documents).
- **Found by the live check after 1.1.17 (read-only, 11/27 1:47 AM Pacific):** version 6, building and site facts on nine assets, the SNDA rule on two loans and all 16 documents with abstracts were saved (55 documents), but no lease had an SNDA status.
- **Cause (reproduced in a unit test):** `syncSampleData` applies its per-asset step twice (1.1.14). `addSampleCredit`'s update carries the whole unit list as it was at the start; the second pass put it back over the units the first pass had given statuses, and `withSampleSnda` then skipped the asset because `loanTerms.sndaRule` was already set.
- **Fix:** `mergeCreditUpdate` (lib/sampleCredit.js) takes only the credit fields onto the asset as it is now, in the load and in the Add sample tenant credit action; `withSampleSnda(..., { repair })` fills the statuses for a version-6 firm with the rule and no statuses; `SAMPLE_DATA_VERSION` 7.
- **Why the tests missed it, and what changed:** they checked the builder, and that the load saved documents, but not that the load saved the statuses. Now `tests/node/facts1117.test.cjs` runs the load's steps twice (and reproduces the loss), and both browser tests of the load check the statuses and the facts in what is saved.
- **Lesson for the standing rules:** a load step must change only its own fields; every new thing a load adds gets a check in the browser tests of the load, not only in the builder's tests.
- **Numbering:** the planned patches move up one: **1.1.19** lease rent steps and the property management fee per asset; **1.1.20** housekeeping and the Deal Screener summary line; **1.1.21** complete test data for every tab; **1.1.22** the sample joint venture and separate account (the list below still shows the earlier numbers).

**Earlier: version 1.1.17, industrial characteristics and SNDAs** (built 11/27; merged 11/27 as PR #123, `c43b2b8`, with the user's OK and green tests; GitHub Release v1.1.17 published by the user and checked 11/27 1:45 AM Pacific; live read-back 1:47 AM: everything loaded except each lease's SNDA status, fixed in 1.1.18).
- **Decided by the user (11/27):** the twelve characteristics, entered by hand or imported; range hints shown, never a flag or a block; roof life 20 years and asphalt paving 15, editable per asset; SNDAs: with no rule in the loan agreement, none is assumed until set; sample facts on all nine assets, source documents and SNDAs on three; manual upload only in this release (linking and importing in 2.1); no database change.
- **Built:** `lib/assetFacts.js`, `lib/snda.js`; `components/AssetFacts.jsx` in asset setup (Building; Location and site; import, export, source documents with Apply); `components/SndaView.jsx` on the Leases tab; SNDA coverage on Portfolio Debt and in its Excel; four columns on Asset Summary; the asset report's Excel. Manual §7.66.
- **Storage:** facts in `inputs.building` / `inputs.site`; SNDA status on the unit (`unit.snda`), the loan's rule in `loanTerms.sndaRule`; documents as type "other" with a tag in the title (`[fact:<kind>]`, `[snda:<unit>]`).
- **Sample data:** `lib/sampleAssetFacts.js` (footprint = the asset's SF, lender = the asset's own); `scripts/sample-deal-docs/asset_facts.cjs` writes 16 documents from `fund.json`; `SAMPLE_DATA_VERSION` 6. SNDAs are on the two assets with a sample loan agreement (Harbor Light has no lender named in a document, so it has the four source documents and no SNDA). The sample loan agreements are silent on SNDAs; the "all leases" rule is entered in the app.
- **Tie-out:** section 13 of the tie-out test and `tests/node/facts1117.test.cjs`: every fact a document states is the asset's, every quote is in its document, every signed lease has its SNDA and the reverse.
- **Known limits:** the facts don't feed the model or the risk report yet; a roof or paving flag checks the hold period, not the lines of the capital plan; drayage and population figures are typed or imported (no outside data source until 2.1).
- **After merge:** the user opens Baywise once; Claude reads the live data back (facts on nine assets, SNDA statuses on two, 16 more documents, version 6).

**Live: version 1.1.16, Dispositions comps, price per SF, break-even occupancy** (built 11/27; merged 11/27 as PR #122, `95e14fa`, with the user's OK and green tests; GitHub Release v1.1.16 published by the user and checked 11/27 12:59 AM Pacific; live read-back 1:01 AM Pacific confirmed: load at version 5, each of the three sample sales holds its own six comps).
- **Decided by the user (11/27):** two sets of sales comps per asset (acquisition = today's comps; disposition = per sale); lease comps only in Active Leasing; Valuation uses neither set ("the asset valuation will evolve as the asset goes through its capital improvement plan; the comps are only useful during acquisition and disposition, and for open leases"); price per SF in all three places; break-even occupancy on the current loan's debt service, amber under 10 points of cushion, red under 5.
- **Built:** `lib/assetMetrics.js` (one library for every screen); `components/SaleComps.jsx` in the sale card; columns on Disposition Candidates; tiles on the Deal Screener and Sell/Hold; a column on Portfolio Debt; the sales Excel; Research's section renamed Acquisition Comps. Manual §7.65.
- **Sample data:** each sample sale's comps are copied from the asset's acquisition comps (`withSampleSaleComps`); `SAMPLE_DATA_VERSION` 5. The sample broker opinions list no comps, so nothing in a document changes.
- **Tie-out:** section 12 of `tests/node/sampleTieOut.test.cjs` (basis and SF against `fund.json`, value and basis per SF, break-even occupancy against the model, the sample sales' comps and the comps view against the Offers view).
- **Note:** a sale's cap rate is on the forward NOI at the sale's closing date, as in the Offers view (so it is not the broker opinion's stated cap rate).
- **Standing rule added (user, 11/27):** the manual is updated after every release, including §3's table of connector tools called (now in `AGENTS.md`). §3 was missing Vercel and the individual tool names; fixed in this patch.
- **After merge:** the user opens Baywise once; Claude reads the live data back (three sample sales with comps, version 5).

**Live: version 1.1.15, correctness** (built 11/27; merged 11/27 as PR #121, `9bedc85`, with the user's OK and green tests; GitHub Release v1.1.15 published by the user and checked 11/27 12:21 AM Pacific; the database script's save rule is in place on the live database, checked).
- **Access, decided by the user (11/27):** "View only readers can read credit reports. This will only be used by employees of the firm that need access. We'll deal with access controls in a later release." So viewers read every document, GP partner agreements included, and the credit records and GP partner terms inside the firm's records stay as they are. A first draft of the script restricted credit documents and GP agreements for viewers; the user ran it (11/27), then decided against it. The final `supabase/release_1_1_15.sql` puts the two read rules back as `deal_documents.sql` has them and removes the draft's functions; the user runs it once more. Access controls belong to 2.0.
- **Saving.** `save_records` refuses an item with no version when a live record exists (it used to replace it); the app merges and retries, also when this browser has no earlier copy. The browser test mocks follow the same rule and fail if any save tries it.
- **Rate cap replacements.** `capReplacementCostAt`: a year with no cost entered uses the flat cost (an empty or short list made renewals free). Model Fund I unchanged (regression and tie-out tests pass).
- **GP partners.** `agreementsOver`: outside partners can't pass 100% of the GP capital or of the GP's promote between them (fund-wide, per deal, from each effective date); older data over 100% is scaled back in the split.
- **Moved out:** property management fee payee per asset goes to 1.1.18 (it changes Firm Economics and GP Economics figures in many places; shown before and after first, with the lease rent steps).
- **Tests:** `tests/node/review1115.test.cjs` (new); 58 Node suites; regression.

**Live: version 1.1.14, fix to the automatic sample load** (built 11/27; merged 11/27 as PR #120, `81a1eed`, with the user's OK and green tests; GitHub Release v1.1.14 published by the user and checked 11/26 11:37 PM Pacific: tag `v1.1.14` on `81a1eed`).
- **Live read-back (read-only, 11/26 11:38 PM Pacific), confirmed:** the load ran on the user's next open. Fund at sample data version 4 with 11 entities; all nine sample assets saved with a property manager (sponsor firm); the asset with the full document set holds its IC approval, contract date, lender and executed cap; the second holds its loan terms and cap; three assets each hold one sale in progress; 39 documents.
- **Found by the live check after 1.1.13 (read-only, 11/27 07:02 UTC):** the fund record was saved (sample data version 3, 11 entities, 8 limits; 39 documents; 9 new leases) but none of the 20 asset records changed: no property managers, no document terms, no sales in progress.
- **Cause (reproduced):** `syncSampleData` set the asset changes, then uploaded documents for about a minute before saving. Moving to another tab in that minute showed the unsaved-changes box; Discard changes reloaded the firm and removed them, and the load carried on and saved the fund with the version. The same weakness existed in 1.1.12's load.
- **Fix:** the asset changes are saved before the uploads, and applied again (functional update, fills only what is empty) before the version is recorded. `SAMPLE_DATA_VERSION` 4 re-runs the steps for the firm.
- **Test:** `tests/e2e/sampleSyncRecords.e2e.cjs` (record-by-record mode, production autosave timing, tab change mid-load). It failed on the 1.1.13 build exactly as the live data did and passes now.
- **Lesson for the standing rules:** a load is not "done" until the live data has been read back; the first report of 1.1.13's load said so only after that check.
- **Order of the remaining version 1 patches (set by Claude at the user's request, 11/27: "put them in whatever patch you think is best"). The notes further down were taken earlier and still say 1.1.14 / 1.1.15 for the feature patches; this list is the one that counts.**
  - **1.1.15 Correctness:** (viewer access to credit and GP documents was dropped by the user's decision, see above) first save with no version check; an empty `capReplacementCosts` list gives free renewals; GP promote shares over 100%. (Built 11/27; the property management fee payee per asset moved to 1.1.18.)
  - **1.1.16:** Dispositions comps (two sets per asset: acquisition and disposition; lease comps only in Active Leasing), price per SF (Deal Screener, Disposition candidates, Sell/Hold), break-even occupancy on the current loan's debt service (Deal Screener, candidates, Sell/Hold, Portfolio Debt). Mockup first.
  - **1.1.17:** the twelve industrial asset characteristics (Building; Location and site; entered by hand or imported), SNDAs, sample documents written from the fund. Users upload further documents by hand; linking and importing from other repositories waits for 2.1. Same mockup as 1.1.16. Open for the mockup: which comps set the Valuation market check uses; keep or drop the range hints.
  - **1.1.18:** lease rent steps in the model, and the property management fee paid asset by asset (both change numbers, so before and after are shown first).
  - **1.1.19:** housekeeping (clock freeze in browser tests, shorter save waits, lint in CI, tidy-up), and the Deal Screener's "Model in fund" section becomes one summary line with a button to Portfolio Impact (user, 11/27: it duplicates Portfolio Impact; option 1 chosen; no numbers change).
  - **1.1.20: complete test data for every tab** (user, 11/27: "All tabs/functions need a complete set of test data, including documents"). Claude may merge it when tests are green. Scope from the audit of 11/27 (Model Fund I as built, after 1.1.17):
    - *Nothing today:* Property Management (taxes: parcels, bills, an appeal; insurance: policies, a claim; condition findings read from the 1.1.17 property condition and Phase I reports; service contracts), rows on all nine assets and documents on three, each tied to the model (tax bills to the tax expense, premiums to the insurance expense, contract costs to maintenance, findings to the capital plan); third-party research items and their documents.
    - *Partial today:* acquisition documents (a full set only on Airport Flex Park); valuation marks and appraisals (two assets); loan agreement and rate cap documents (two assets); Active Leasing documents (only credit screenings: add a proposal, LOI, lease draft, approval memo, broker report, rent comp report); tenant billing, estoppels, CAM reconciliations.
    - *To verify when building:* capital calls and distributions, saved Portfolio Impact scenarios, Sell/Hold decisions, issued reports, covenant certificates.
    - *A coverage test* lists every tab and document type and fails when one has no sample data or no sample document; it becomes a standing rule in `AGENTS.md`. Track Record, the joint venture agreement and the separate account agreement are covered by the patch below, not by Model Fund I (user: no closed sale in Model Fund I).
  - **1.1.21 (number to confirm): a sample joint venture and a sample separate account** (user, 11/27; scoped, not built). They load into the same sample dataset as Model Fund I, with NEW assets, so Model Fund I's figures do not move.
    - *Separate account:* set up in 2023; one asset it owns.
    - *Joint venture:* set up in 2022; two assets it owns, one sold asset (bought before 2023, held its full four-year plan, sold in 2026: the Track Record example), two pipeline deals.
    - *Every asset:* about $50,000,000 acquisition price, many units and tenants (roughly 150,000 to 200,000 SF, 60 to 80 units), a four-year hold plan, dates in the past and FIXED (they do not move with today's date).
    - *One joint venture asset underperforms its targets by a large margin* (income, occupancy, value below basis, thin coverage; on the Asset Watch List and in the risk report).
    - *Documents:* the complete set for all of them, with lease and credit documents for a representative set of tenants (the ten largest per asset); each portfolio's agreement (joint venture agreement, separate account agreement) with its abstract; the pipeline deals' and the sold asset's own documents (through the closing statement).
    - *An outside GP equity partner for each:* two different, new partners, each with its agreement and abstract.
    - *Decided at build:* promote and incentive terms; how Firm Economics and GP Economics show the two portfolio types.
  - Then 1.2 Workflow; 1.3 Chat and custom reports; 1.4 Demo firm (with a closed-sale example) and Yardi; 1.5 Construction; 1.6 Treasury (Kyriba first); 1.7 side letters and REIT tests, then the side-letter effect on the waterfall and fees (MFN).
  - **v1.2 scope (user, 11/28: "add all the candidates you suggested to 1.2, and lock a sold asset from further editing").** These are now part of the v1.2 workflow release, no longer candidates: the IC Memos tabs, the closing calendar (its milestone list still to be reviewed with the user first), the home page's deals in process, the two quarterly reports, and locking a sold asset from further editing (step 25 of the Dispositions workflow; today nothing locks it). They sit beside the Acquisitions and Dispositions workflows below and the approvals, reminders and gating of phase V. Nothing is scoped in detail or coded.
  - **IC Memos tabs (user, 11/27; in v1.2 by the user's decision of 11/28; nothing scoped or coded):** a new tab **IC Memos** in Acquisitions, right after Comps, and a new tab **IC Memos** in Dispositions, right after Sell/Hold Analysis.
  - **Two quarterly reports (user, 11/27; in v1.2 by the user's decision of 11/28; nothing coded):** in Library → Reports → Quarterly Reports. (1) **Quarterly Asset Performance**: one report with every owned asset, grouped by portfolio, showing every asset-level performance metric the app holds. (2) **Quarterly Portfolio Performance**: one report per portfolio (fund, joint venture and separate account), with every portfolio-level performance metric at the portfolio level and for each held asset. Neither has an investor letter: the report only. To settle when scoped: the list of metrics for each, the release, and how they sit beside the existing quarterly report.
  - **Closing calendar (user, 11/27; in v1.2 by the user's decision of 11/28; nothing scoped or coded):** a new tab in Acquisitions with a closing calendar for each deal in process. Shown as a calendar view, with an entry for every critical milestone once an offer is accepted. **The milestone list is to be reviewed with the user before anything is built.** Starting point for that review: the dates the app already holds on a pipeline deal and its contract (PSA date, deposit due, due diligence start and deadline, hard date, loan closing, expected close) and the PSA abstract (title and survey objection dates, extension).
  - **Home page: deals in process (user, 11/27; in v1.2 with the closing calendar, by the user's decision of 11/28; nothing scoped or coded):** a section on the home page that shows every acquisition deal and every disposition deal in process.
  - **Rename Deal Screener to Underwriter (user, 11/27; done in 1.1.25 at the user's request):** rename the tab and update every reference to the existing name: the app (tab label, buttons, messages, statuses such as "Deal Screener" on Acquisition Documents), the manual, the plan and the tests.
  - **Acquisitions workflow (user, 11/27; for the v1.2 workflow release; nothing scoped or coded).** The user's steps with their corrections of the same day, plus the steps Claude proposed and the user accepted ("add all"), marked **[added]**, and the user's later addition of the bank account and the portfolio accounting system. This replaces the 14-step list recorded in 1.1.25.
    1. The asset is identified and enters the pipeline.
    2. **[added]** Confidentiality agreement signed and the offering memorandum received.
    3. Draft underwriting created. Comps found and updated.
    4. Lender term sheets obtained for financing; draft underwriting updated.
    5. Portfolio impact assessed.
    6. **[added]** Site tour.
    7. Offer made. If accepted, go to step 8. If rejected, mark it so and go back to step 3.
    8. Preliminary Investment Committee (IC) memo drafted and the IC meeting scheduled.
    9. The IC votes; **[added]** for a joint venture or separate account deal, the partner or investor approves as well. If approved, go to step 10. If not, the deal is marked Passed and removed from the pipeline.
    10. The underwriting and the preliminary IC memo are locked.
    11. **[added]** The buying entity is set up (property-owning LLC, tax ID) and the asset's bank account opened (bank account: user, 11/27).
    12. **[added]** Equity for the deposit arranged (capital call or credit line draw, with its notice period).
    13. Soft, refundable deposit made to begin due diligence, usually 14 to 30 days.
    14. Due diligence begins. **[added]** Third-party reports ordered (appraisal, Phase I, property condition, survey, title, zoning); leases reviewed and abstracted; tenant estoppels requested; tenant credit checked; insurance quoted.
    15. **[added]** Loan: lender selected and application signed; the lender's appraisal and diligence run alongside.
    16. When due diligence concludes, the Final IC memo is created and an IC meeting set for final approval (**[added]** with the partner's or investor's approval where required). If approved, drafting of the Purchase and Sale Agreement begins.
    17. **[added]** If not approved, or diligence finds a problem: renegotiate price or terms and return to step 16, or terminate before the deposit goes hard, recover the soft deposit and mark the deal Passed.
    18. After the P&S is executed, a hard, non-refundable deposit is made and the closing process begins.
    19. The time from P&S to close is usually 60 days. Key milestones: title work, insurance setup, loan closed, deal closed.
    20. **[added]** Loan commitment received, rate cap purchased, loan documents negotiated, SNDAs obtained where the lender requires them.
    21. **[added]** Equity for closing called or drawn.
    22. **[added]** Property manager engaged; tenant notification letters prepared.
    23. **[added]** Closing statement reviewed and approved.
    24. The loan closes and the deal closes.
    25. **[added]** Onboarding: the deal becomes an owned asset in Baywise, final documents filed, rent roll and leases loaded, the asset set up in the portfolio accounting system (user, 11/27), the post-closing true-up settled.
    26. The final asset business plan is created from the deal's final underwriting and the final closing statement.

    Placed by Claude, to confirm when the workflow is built: the site tour before the offer (step 6) and the entity before the soft deposit (step 11). It ties to the IC Memos tab, the closing calendar (step 19's milestones), the home page's deals in process, Portfolio Impact and the Underwriter.
  - **Dispositions workflow (user, 11/27; for v1.2; nothing scoped or coded).** The user's 16 steps with their two corrections (the Final IC memo comes before the P&S and hard deposit; "uploaded and saved"), plus the steps Claude proposed and the user accepted, marked **[added]**, and the user's later addition of the bank account and legal entities.
    1. The asset enters the final year of its business plan, or the portfolio owner (separate account or joint venture) decides to sell.
    2. Sell / Hold analysis completed.
    3. **[added]** Broker opinions of value obtained from two or three brokers.
    4. Preliminary IC Disposition memo created.
    5. **[added]** Where the joint venture or separate account agreement requires it: the partner's or investor's consent, or their right of first offer.
    6. If the IC approves the disposition, the sale process begins.
    7. Broker selected, broker agreement signed and the listing created.
    8. **[added]** Data room prepared (offering memorandum, rent roll, T-12, leases, reports).
    9. The broker actively markets the asset.
    10. Offers are received; **[added]** a best-and-final round where used.
    11. The IC Disposition memo is updated with the offers received and an IC meeting scheduled.
    12. If the IC votes to accept an offer, go to step 13. If not, the broker's marketing continues.
    13. Offer letter signed and soft deposit received. Buyer due diligence begins and the P&S is negotiated. **[added]** The lender's payoff letter is requested (prepayment cost, or the buyer's assumption of the loan; ending the rate cap).
    14. **[added]** If the buyer withdraws, or asks for changes the IC declines: the soft deposit is returned and the asset goes back to marketing (step 9).
    15. When due diligence concludes, a Final IC memo is created noting any concessions or changes made because of buyer due diligence **[added]** and the net proceeds after the loan payoff; an IC meeting is set for final approval. If approved, the P&S is executed.
    16. The P&S is final and the buyer makes the hard, non-refundable deposit.
    17. The closing process starts. The closing agent / title insurer is selected.
    18. **[added]** Tenant estoppels and SNDAs collected for the buyer.
    19. Final closing statements are available.
    20. The deal funds; **[added]** the loan is paid off or assumed and the rate cap ended; the title work is finalized.
    21. **[added]** Operations hand-off: tenant notification letters, security deposits transferred, the property management agreement, service contracts and insurance ended.
    22. **[added]** Proceeds distributed: waterfall and promote calculated, distribution notice sent, distribution made.
    23. **[added]** Post-closing true-up: prorations settled, any holdback or escrow released.
    24. The asset's bank account is closed and its related legal entities are retired (user, 11/27).
    25. The asset is added to the Dispositions Track Record, and once all documents have been uploaded and saved (**[added]** and the true-up is complete) the asset is locked down and prevented from further editing.

    Placed by Claude, to confirm when the workflow is built: the broker opinions before the preliminary memo (step 3).
  - **Leasing workflow: Unit Lease Up (user, 11/28; for v1.2; nothing scoped or coded).** The user's 15 steps, in their words and order:
    1. Tenant notification received.
    2. Type of event: Planned Roll, Lease Expiration, Abandonment, Surrender, Dark, Eviction.
    3. Unit inspection and security deposit review.
    4. Unit vacated.
    5. Demise and rebuild: start and complete.
    6. Asking rent determined (PSF).
    7. Unit available for rent.
    8. Listing agreement executed.
    9. Unit listed.
    10. Unit shown.
    11. Offers received.
    12. Effective rent.
    13. Tenant screening: documents received, credit analysis performed.
    14. Lease executed.
    15. Tenant move-in.

    **What Baywise holds today for these steps (11/28, from the code):** a move-out with its reason (1.1.27: expired, terminated, defaulted, bought out, other; not the user's six event types); Vacant since on a unit; prospects by stage (inquiry, tour, proposal, LOI, lease out, signed, lost) with asking, proposed and effective rent; tenant screening and credit review (1.1.8); a lease signed after purchase (1.1.24); construction jobs and TI spend. Not held: the notification and its date, the inspection, the security deposit review, the make-ready as a dated step, the listing agreement and listing dates, showings as events, move-in.

    **[added] Proposed by Claude and accepted by the user (11/28: "Ok with your recommendations for leasing"):**
    - **Before step 1:** the renewal decision. The lease's renewal notice date is already a critical date; if the tenant renews, the workflow ends with a lease amendment and none of the steps below run.
    - **With step 3:** the security deposit statement and refund, due within the state's deadline.
    - **Before step 5:** the make-ready scope and budget approved, tied to the asset's capital plan.
    - **With step 6:** a check of the asking rent against the business plan's rent and the submarket; an approval when a deal's effective rent is below the plan.
    - **Between steps 11 and 14:** the letter of intent negotiated and signed.
    - **Before step 14:** approvals the deal needs (the joint venture partner or client where the agreement requires it; the lender where the loan does).
    - **Before step 15:** the tenant's certificate of insurance on file (the Insurance tab's Tenant insurance, 1.1.29), the first month's rent and deposit received, the tenant's work complete.
    - **After step 15:** the lease uploaded and read in, the rent roll updated, the leasing commission paid, rent commencement recorded, and the listing closed.
  - **Property Management workflows (user, 11/28; for v1.2; the steps of each are defined "when we finalize scope for 1.2"):**
    1. Tenant Onboarding.
    2. Tenant Offboarding.
    3. Rent collection and delinquency.
    4. Tenant requests needing consent (assignment, sublease, alterations and the like).
    5. Repairs and maintenance. A repair that is a capital item is handed off: "refer to the asset manager". Capital projects are not property management (user, 11/28).

    There is no separate in-between "Tenant" workflow (user confirmed 11/28).

    **Draft steps (Claude, 11/29, at the user's request; `docs/mockups/pm_workflows_mockup.html`; awaiting the user's mark-up):** proposed steps for each of the five, the hand-offs between them and Leasing, where an approval sits, and five questions (the steps themselves, the delinquency day counts, the repair approval limit, who approves a deposit deduction or a consent, and whether steps send reminders). The "In Baywise today" tags on the mockup are from memory of the tabs and must be checked against the code when v1.2 is scoped.
- **After merge:** the user opens Baywise once; Claude reads the live data back.

**Live before it: version 1.1.13, sample data that ties out** (built 11/27; merged 11/27 as PR #119, `4746fd9`, with the user's OK and green tests; GitHub Release v1.1.13 published by the user and checked 11/27: tag `v1.1.13` on `4746fd9`).
- **Decided by the user (11/27):** "Change the docs to match what is already in the fund." "From here forward, every bit of test data and every test doc needs to be written to match what's in the application, and should tie out when you run checks." Sale documents: keep the three sales in progress and remove the closing statements (no asset is sold). Property manager and firm are set at asset setup, no mockup.
- **Built:** `lib/sampleFund.js` builds Model Fund I in one place (Load Model Fund I and the tests both call it; `DEFAULT_INPUTS` moved to `lib/defaultInputs.js`). `scripts/sample-deal-docs/export_fund.cjs` writes `fund.json`; the document, lease, sale and Yardi generators read it. `make_terms.cjs` reads each abstract with the app's own apply functions into `lib/sampleDocTerms.json` (the document-only facts the fund now holds) and refuses to write if a document disagrees with the app or moves a loan, equity or return. `tests/node/sampleTieOut.test.cjs`: 111 checks, no exceptions list. 9 leases for rent-roll tenants; estoppel, tenant certificate and CAM for the same tenants; 7 sale documents for three sales in progress; construction jobs name rent-roll tenants; Yardi files generated from the fund. Earlier document sets are frozen under `tests/fixtures` for the compare-and-apply tests. Model Fund I legal entities (fund, GP, nine property companies). Property manager and firm in asset setup, on Asset Summary, Property Management, the asset quarterly report and the business plan PDF, owner of tax / insurance / contract items on the Home calendar, flagged against the fee payee. Lender reporting deadlines and entity annual reports on the Home calendar. Prospect screening reports for every screened prospect. Automatic load version 3 (replaces the earlier sample documents and leases by their old file names in `lib/sampleDocChanges.json`).
- **Model Fund I did not move** (test copy): promote $20.05M, net LP multiple 2.112x, gross IRR 32.41%, the same before and after.
- **Known limits:** a lease's annual rent steps are not copied onto the unit (the model escalates monthly; the test checks the schedule agrees with the unit's rent, escalation and end date). The T-12's base rent and recoveries have no app figure to compare with. Reading a sale closing statement has no sample document (tests use fixtures). Leases dated before 2026 name the fund's property company as landlord.
- **After merge:** the user opens Baywise once (version 3 load); then a read-only check of the firm's live data against the app.
- **Next: 1.1.14 and 1.1.15 (user, 11/27; mockup first, one mockup for both).** Notes as taken:

  > # 1.1.14 Dispositions comps (user, 11/27) - to write into the plan when the 1.1.13 job finishes
  > - Comps section in Dispositions, tied to the asset once a sale is started. Approved as proposed: comps list, implied value / $/SF / cap rate, side by side with BOV, asking price and offers, add/edit there, in the sale's Excel.
  > - TWO sets of sales comps per asset (user): one for acquisition, one for disposition. Existing asset comps (Research -> Comps, inputs.salesComps) = the acquisition set. Disposition set starts when the sale starts; offer "copy from the acquisition set" as a starting point. To settle in the mockup: which set the Valuation market check and marks use (proposal: acquisition set until a sale starts, then the disposition set), and labels so the two are never confused.
  > - Lease comps apply only to Active Leasing (user). No lease comps in Dispositions.
  > - Mockup first. Sample disposition comps for Model Fund I sale assets written from the fund's data; tie-out test extended.
  > - User confirmed 11/27: today's asset comps become the acquisition set.
  >
  > # Version 2 scoping addition (user, 11/27) - nothing to build yet
  > - Once multi-firm capability exists: tools for new client onboarding and for loading a firm's existing data into the app.
  > - To cover at scoping: creating a firm and its first owner; firm settings (branding, fee and waterfall defaults, roles); import templates and a guided import for funds, assets, rent rolls, leases, loans, capital activity, marks and documents; mapping the firm's own names and account codes once (the adapters of 2.1); validation and a tie-out report before go-live (imported totals vs the firm's source); a trial / sandbox copy before go-live; keeping each firm's data fully separate (row-level security per firm, already the model); the Demo firm of 1.4 as the starting template; who does the onboarding (the client, or us for them).
  > - Where it sits: with 2.0 access control (multi-firm depends on it) and 2.1 data sources (the same adapters load history).
  >
  > # 1.1.14 additions (user, 11/27)
  > - Price per SF: Deal Screener (purchase price / SF and all-in basis / SF), Disposition candidates (current value / SF and basis / SF), Sell/Hold (sale price / SF next to basis / SF). User: "add all three", 1.1.13 or 1.1.14 either way -> 1.1.14 with the comps section.
  > - Break-even occupancy: not in the app today (only breakeven exit cap in Sell/Hold and break-even price in Portfolio Impact). Proposed, awaiting user's yes.
  > - User 11/27: YES to break-even occupancy in 1.1.14: (operating expenses + debt service) / potential gross income, debt service = the CURRENT loan payment; cushion = occupancy - break-even, flagged when thin; shown in Deal Screener, Disposition candidates, Sell/Hold and Portfolio Debt next to DSCR. Stressed version in the stress test was my suggestion, not confirmed.
  >
  > # Version 3.0 (user, 11/27) - future scoping only, nothing to build
  > - Today Baywise is industrial only. 3.0: asset types industrial, single family, multi-family, retail and office. The type is chosen at asset setup; the asset's characteristics differ by type. (3.0 is free again since the warehouse idea moved to 2.3.)
  > - To cover at scoping: what differs by type (units and lease structure: multi-family unit mix, short leases, loss-to-lease, concessions, turnover; single family scattered homes and portfolios; retail percentage rent, co-tenancy, anchors, CAM pools, sales reporting; office full-service gross leases, base years, TI/LC weight, parking); rent roll shape per type; underwriting inputs and defaults per type; comps and benchmarks per type (NCREIF subindices); LPA "permitted property types" limit; reports; sample data and documents per type (tie-out rule); funds holding mixed types; whether the app name "Industrial Real Estate Management" changes.
  >
  > # Industrial building characteristics on each asset (user, 11/27) - version 1 (1.1.14 proposed); entered by hand or imported
  > User's list so far (message cut off after item 5):
  > 1. Clear height (ft).
  > 2. Dock-to-square-foot ratio: SF / dock-high doors; plus grade-level drive-in doors.
  > 3. Truck court depth (ft) and trailer parking stalls.
  > 4. Site coverage ratio: building footprint / land parcel.
  > 5. Power capacity: amps, voltage, phase. (text cut off: "Heavy power is critica…")
  > Checked 11/27: none of these exist on the asset today; only sales comps carry year built and clear height.
  > Design: store raw facts (dock doors, drive-in doors, land acres, footprint SF, amps, volts, phase), calculate ratios (SF per dock door, site coverage). Set in asset setup; shown on Asset Summary / reports / exports; importable (asset import file) and readable from an OM or appraisal; compare against comps; sample values on Model Fund I matching the documents (tie-out).
  > - User 11/27: 'add' -> the five building characteristics are approved for 1.1.14 as designed. The list was cut off after item 5; any further items to be confirmed at the mockup.
  > Rest of the user's list (11/27), all approved for 1.1.14:
  > 6. Floor slab thickness (inches) and reinforcement; floor flatness FF and levelness FL ratings.
  > 7. Column spacing / bay size (e.g. 50' x 50'), speed bay depth.
  > 8. ESFR sprinkler system (yes / no; else the system type).
  > 9. Office-to-warehouse ratio: office SF entered -> % of total calculated (5-15% typical for bulk distribution).
  > Complete field list: clear height (ft); dock-high doors; drive-in doors -> SF per dock door; truck court depth (ft); trailer stalls; land acres; footprint SF -> site coverage %; power amps / volts / phase; slab thickness (in), reinforcement, FF, FL; column spacing W x D, speed bay; sprinkler type (ESFR y/n); office SF -> office %.
  > Optional reference ranges from the user's notes (clear height 32-40'+ Class A vs 18-24' older; truck court 130-180'; site coverage 30-50%; office 5-15%; slab 6" standard, 7-8"+ heavy) could be shown as hints, never as hard rules.
  > 10. Remaining useful life of roof and paving (user, 11/27): roof membrane type (TPO / EPDM / other), year installed, warranty expiry, expected life -> remaining useful life calculated; paving / truck court surface (asphalt / concrete), year resurfaced, expected life -> RUL; heavy-duty concrete dolly pads yes/no. Link to Property Condition findings and the capital plan (flag when RUL falls inside the hold period and no capital is budgeted). User's message ended with an empty bullet: more may follow.
  > 11. Drayage and last-mile proximity (user, 11/27): nearest port and distance / drive time; drayage round trips per shift; nearest intermodal rail and airport; freeway access (name, distance); population within a 30- and 60-minute drive. Entered or imported (no outside data service in v1; a market data source could fill it later through an adapter).
  > 12. Environmental and zoning buffer (user, 11/27): Phase I / II ESA dates and result (clean / recognized environmental condition / remediation), open items (link to Property Condition findings, which already has Phase I / Phase II / Zoning sources); zoning designation, industrial use by right yes/no; residential adjacency / truck route restrictions; freeway arterial access without residential cut-through yes/no.
  > Total: 12 characteristic groups. Suggest two sections in asset setup: "Building" (1-10) and "Location and site" (11-12).
  >
  > # SNDA (user, 11/27: yes, in 1.1.14)
  > Today: lease abstract reads the SNDA clause and response period (Leases critical dates); acquisition checklist has an SNDA slot; lease files accept one under "Other"; PSA field "Estoppels and SNDAs". Missing: the signed SNDA is not read, no status per lease, no coverage per loan.
  > Build: (1) SNDA document type read by Claude, filed on the lease, linked to the loan (tenant, lender, landlord, loan, date, non-disturbance conditions, attornment, lender cure rights, lender liability limits); (2) status per lease: required / requested / signed, with dates; (3) Portfolio Debt coverage per loan: % of rent and SF covered by signed SNDAs vs the loan agreement's requirement, flagged when short; (4) a sample SNDA for Model Fund I written from the fund's lease and loan (tie-out).
  >
  > # User, 11/27 (later)
  > - 1.1.14 may be split as needed: 1.1.14 = Dispositions comps, price per SF, break-even occupancy; 1.1.15 = the twelve asset characteristics and SNDAs. One mockup covers both.
  > - Source documents for the new data (SNDAs; OMs / appraisals / PCAs / Phase I-II reports / surveys / roof warranties that the characteristics are read from): a user can upload them, OR link one that lives in another repository and bring it into the app. 1.1.15: attach by link (the file's address in the other repository, kept with the document) and import the file; automatic connections to document repositories (SharePoint / OneDrive, Box, Dropbox, Google Drive, Egnyte, data rooms) are adapters in 2.1 -> add "document repositories" to the 2.1 list.
  > - Sample ("mock-up") documents for Model Fund I assets for every new document type, written from the existing fund data, covered by the tie-out test and the automatic load.
  > - Manual and plan updated in the same pull request (standing rule).
  > - CORRECTION (user, 11/27): NO link / import in this release. 1.1.15: the sample documents are loaded automatically (the automatic load), and users upload additional documents by hand. Linking to and importing from other repositories is addressed in version 2 (2.1, document repositories). Drop the "attach by link" item above.

**Live before it: version 1.1.12, correctness and safety** (built 11/27 from the code review; merged 11/27 as PR #118, `662b25c`, with the user's OK; GitHub Release v1.1.12 published by the user and checked 11/27: tag `v1.1.12` on `662b25c`).
- **Decided by the user (11/27):** promote tiers are marginal by default, apply to Model Fund I and are stated in the mock-up LPA; a new fund's tiers read from its LPA. Leaving a tab with unsaved changes must offer a discard option. Sample material must load with no manual steps ("doing this manually is NOT an option"); the service_role key stays unused.
- **Built:** one waterfall engine (GP capital pro rata; pref, catch-up and marginal tiers on the LPs' share; `tierMethod` in fund terms, read from the LPA); the leave dialog with Discard changes; three-way merge of saves (`mergeData`), no settings re-save when nothing changed, a cap on the autosave wait, the curve anchor race; `supabase/firm_record_versions.sql` (**the user runs it once**); risk report, credit review, fund expense and sign fixes; **automatic sample-data sync** (`SAMPLE_DATA_VERSION` = 2, `syncSampleData` in app/page.jsx: an owner's open adds missing sample credit, aged rent, documents with credit reports and GP partners, then records the version on Model Fund I's terms). Raise `SAMPLE_DATA_VERSION` whenever a release adds sample material.
- **Model Fund I, test copy, before → after:** promote $28.43M → $20.05M; net LP multiple 1.893x → 2.112x; net LP IRR 23.72% → 28.02%; firm total $44.08M → $35.71M. Gross IRR 32.41% unchanged.
- **User, 11/27 (later):** "Switch them on. All data in the app needs to match the sample documents we created. That should be part of the end-to-end code check." Done in 1.1.12: the sync saves the two sample GP agreements as checked and rebuilds Model Fund I's GP parties. **Not done yet, next patch (1.1.13):** a first comparison (app's own compare functions, every sample abstract against a freshly built Model Fund I) found the documents were written as stand-alone examples and do not match the fund: the 9 lease tenants are not on the rent rolls, the Airport Flex rent roll and T-12 show different rents and expenses, and loan, cap, PSA, closing, IC memo and LPA-limit terms are not in the app (87 differences). Fix: one source of truth, with a permanent test that fails on any difference.
- **1.3 rescoped by the user (11/27): Chat and custom reports, one release.** A Chat section for plain-English requests: answers, analytics and custom reports. Decided: read-only (never changes data); Claude is the AI and the firm's data may be sent to it per question; chats are saved; everyone at the firm for now, each limited to what they may see; needs a Supabase Edge Function for the AI key. **Report templates:** upload a custom Excel, PowerPoint or PDF template to build reports into; templates are filed by function (the app's areas); Chat can fill a template on request. **Two template types:** standard recurring (created once and reused unless a user edits it) and bespoke (Claude reads an uploaded report, proposes what each spot is, the user confirms; typed placeholders as the fallback). **Open for scoping:** where the chat box lives (own tab, side panel on every tab, Home, or a combination); how standard templates are mapped; PDF limits (fillable fields or export from PowerPoint / Excel). Mockup first.
- **1.3, more from the user (11/27):** work done for a bespoke report (which figure goes where, any calculation or layout) applies to that report only and never becomes a lasting rule; lasting rules exist only for standard reports. A bespoke report becomes standard only when a user saves it as one. **The reports area has five actions:** Create → new bespoke report; Create → new standard report; Edit → standard report template; Run a standard report (pick one and a period); Save a bespoke report as standard.
- **Version 2 reshaped (user, 11/27; ideas to discuss when scoping, nothing coded):** 2.0 and 3.0 are combined under version 2 and shipped in steps: 2.0 access control (SSO or another method the firm defines, and roles), 2.1 data sources (fund administrator plus RealPage, PeopleSoft, Argus, Microsoft Dynamics and others, each through an adapter), 2.2 calculated results saved to the database with a Power BI / Tableau connection, 2.3 Baywise on the firm's own data warehouse (the old 3.0). The order can change at scoping. Roles are worth sketching before 1.3, since Chat shows each person only what they may see.
- **Scope check against a typical CRE manager (user asked, 11/27).** Checked in the manual and code: budgets and re-forecasts, fund limits, Portfolio Debt, benchmarking and attribution, stress tests, insurance, property taxes, the Home calendar (Upcoming Events: leases, loans, caps, extensions, covenant tests, appraisals, taxes, insurance, contracts, construction, milestones, sales, acquisitions, fund dates) and legal entities with an ownership chart (Portfolio Summary) are all built. **Added to version 1 by the user:** side letters (terms and obligations by investor) and REIT tests (where a fund uses that structure); release number set at scoping. **Placeholder, to be scoped in a later patch (user, 11/27):** how side letters affect the waterfall and fees (for example a reduced management fee or carry for one investor, fee breaks by commitment size, most-favoured-nation rights, co-investment rights); today the waterfall treats all LPs alike. **MFN to be considered at scoping (user, 11/27):** some side letters carry a most-favoured-nation clause, so a term granted to one investor can pass to others who hold MFN rights (often limited to investors of equal or larger commitment, with carve-outs and an election window); the scope must cover which terms each MFN holder may elect, which they have elected, and the knock-on effect on fees and the waterfall. **Not yet:** property manager scorecards. **To do in 1.1.13:** sample legal entities and an ownership chart for Model Fund I (none in the sample data today), and confirm lender reporting deadlines and entity annual-report dates appear in the Home calendar.
- **User, 11/27:** Kyriba is OK as the first source for 1.6 Treasury (it does not wait for 2.1). The investor and CRM systems (Juniper Square, DealCloud, Dynamo, Salesforce, Allvue, Investran) are in the plan and are scoped when version 2 is reached; read-only, since Baywise is not a CRM or investor portal.
- **After merge:** the user opens Baywise once; Claude then checks the live data (read-only) for the credit records, 8 credit report PDFs and 2 GP agreements.
- **Next: 1.1.13 (user, 11/27).** Rewrite every sample document from Model Fund I's data and add the permanent tie-out test over all sample material; sample legal entities and ownership chart for Model Fund I, matching the documents; **Property manager and property management firm** (this firm or a third-party servicer, with its name) set in asset setup (the Property section of the asset inputs, under Leasing Manager), shown elsewhere read-only, owner of property management items on the Home calendar, flagged when it disagrees with who the property management fee is paid to, no mockup; then a read-only check of the firm's live data against the app.
- **Left for 1.1.13 (cleanup):** freeze the clock in browser tests and shorten the autosave waits; 4 lint errors and lint in CI; viewers can read tenant credit and GP agreements; first-save overwrite with a null expected version; `capReplacementCosts: []`; GP party promote over 100%; duplicated formatters, page.jsx size, dead code, performance. Then 1.2 Workflow (needs scoping).

**Live before it: version 1.1.11, UI polish** (merged 11/26 as PR #117, `a5c6af8`, with the user's OK; GitHub Release v1.1.11 published and checked 11/26). The user said "do all of the UI enhancements" and answered "a phone is for quick looks and use" (11/26); mockups for items 1, 4 and 5 were sent (scratchpad ui1111.png). All 13 review items are built:
1. Rent Roll: unit table first, Unit and Tenant sticky, full names, "e.g." hints only on focus, expense columns on request, supporting sections collapsed with headlines, Regenerate / Clear all in ⋯ with a confirm. Rent delinquency stays open (it has the upload controls).
2. Phone: tables in scroll boxes keep 40rem and fix the first column; 40px tap targets outside tables; the ☰ Menu button; Home's first 5 actions.
3. Grey text: text-gray-400 → 500 (408 places).
4. Portfolio Return: components/PageIndex.jsx "On this page" (sticky, highlights the section in view); capital activity shows the latest 10.
5. Red only on status chips, with counts; rule paragraphs behind components/InfoNote.jsx "ⓘ How this works" (Home, Tenant Credit, Firm Economics, GP Partners).
6. Deal Screener: a pick list of the active Pipeline deals when an owned asset is selected.
7. One highlighted area (a dot for where you are); Dashboard → Home.
8. Sample data moved to Setup & Maintenance; Restore from backup last in ⋯, with a warning.
9. Header figures open their tabs.
10. Title-case table headers.
11. Find… box in the asset picker (more than 8 assets).
12. NAV figures in one unit ($M).
13. The empty Asset Watch List links to the Asset Business Plan.

Manual "What's in 1.1.11"; version 1.1.11.

**Before (1.1.10):** version 1.1.10 (merged 11/26 as PR #116, `56364f8`, with the user's OK; GitHub Release v1.1.10 published and checked 11/26). **1.1.10** contains: Finance → **GP Partners** (lib/gpPartners.js, components/GpPartners.jsx; manual §7.64) as mocked up and answered: partners by legal name (settings.gpPartners); agreements read by Claude (an abstract `doc_type: "gp_agreement"` on the PDF, filed as a fund document titled `[gp-agreement:<partner id>] <file>`) or entered by hand, checked before saving; saving rebuilds the portfolio's GP parties (the partner with dated terms, the firm the rest); deal-level agreements and amendments from their effective date, asset by asset (lib/gpEconomics.js gpPartySplit / partnerTermsAt: capital at acquisition, promote at sale); committed capital by partner with the firm's row. The firm is always the sponsor (no outside-sponsor option, no sponsor co-invest, no fees to the GP; older terms read as the firm / sponsor); Firm Economics covers every portfolio and is asset by asset; GP Economics drops its GP-fee columns; Sponsor Economics' outside-sponsor toggle is gone; the Parties editor picks outside partners from the list. Sample data → Add sample GP partners (two fictional agreements, scripts/sample-deal-docs/gp_agreements.cjs; not in Load Model Fund I). Version 1.1.10. Found while finishing: the new Sample data item pushed the More menu past the window (phaseT3); the menu now scrolls. **UI ease-of-use review done 11/26** (user asked for usability, not testing; ui-design-review skill on screenshots at 1440 / 768 / 375 px, test copy): must fix 1 Rent Roll unit table (truncated names, placeholder hints that look like data, buried under the SIC table), 2 phone/tablet tables squeezed (decide what a phone is for), 3 low-contrast grey text; should fix 4 Portfolio Return one 6,400 px page (add an on-page index, collapse long tables), 5 too much red and long rule text (move to ⓘ), 6 Deal Screener dead end on an owned asset, 7 two areas highlighted / Home vs. Dashboard naming, 8 ⋯ menu mixes risky and everyday actions (move Sample data to Setup & Maintenance), 9 header chips look clickable, 10 inconsistent headers and buttons; nice 11–13 (searchable pickers, number formats, empty states). Recommended: a UI polish patch 1.1.11 with 1, 3, 4, 5, 7, 8 (mockups for Rent Roll and Portfolio Return first). **Waiting for the user to pick.**

**Before (1.1.9):** version **1.1.9** at **https://baywise.baysidecre.com** (merged 11/26 as PR #115, `8d85e9c`, with the user's OK; GitHub Release v1.1.9 published and checked; v1.1.8 was PR #114). **1.1.9** contains: Finance → **Firm Economics** (lib/firmEconomics.js, components/FirmEconomics.jsx; manual §7.63) as mocked up and answered (below), and the **sample credit report PDFs** (lib/sampleCreditReports.json drives both the PDFs, printed by scripts/sample-deal-docs/tenant_screening.cjs into docs/sample-deal-docs/tenant-screening/, and the sample credit records in lib/sampleCredit.js; Add sample documents uploads them, tenant reports tagged to the tenant `[leasing:tenant:<slug>]`, prospect screenings on the prospect; Tenant Credit shows **View report**; manual §7.62). Also: Speed Insights listed in manual §4; version 1.1.9. Next: **1.1.10 GP Partners** (OK'd by the user 11/26; mockup first). Answered (user, 11/26): (1) the sponsor's co-invest **is** its share of the GP capital commitment, not a separate amount; firm equity = the firm's share of the GP capital; (2) **no fees are paid to the GP**: the GP only has rights to its share of the promote; every fee goes to the sponsor or a third party. The live data already matches (Model Fund I: no sponsor co-invest, no fee to the GP; checked 11/26). Proposed for 1.1.10: remove the separate sponsor co-invest field (Fund terms → Parties, Sponsor Economics) and the "GP" fee payee choice; older terms that used them read as the sponsor. Decided while building 1.1.9: the sample providers and people are fictional names (no real screening companies or bureaus), so the 1.1.8 records' "TurboTenant" / "D&B" provider names became Keystone Tenant Screening and Meridian Business Credit (fictional); the story tenants' report dates are fixed in the file instead of counted back from today; a sample prospect screening exists for every sample prospect name, because their names change with the date. 1.2 and later are scoped at a future date. Standing rule (user, 11/26, in AGENTS.md): every release updates this plan and the user manual.

**1.1.8 released 11/26 (PR #114):** risks first (Leasing Risks, Debt Risks, Valuation Risks, Limit Checks; reference tables collapsed; thresholds per portfolio as terms.riskThresholds), Tenant Credit (Asset Management tab after Leases; lib/creditReview.js; screenings on prospects required before Signed and copied to the unit; unit credit records and flags in inputs.units[].credit; lease credit documents read from lease_credit_documents; thresholds terms.creditThresholds), Aged Rent (lib/agedRent.js from terms.delinquency, latest upload; 60+ = 61 days and older; the Dashboard alert corrected, it counted 31–60 before), Internal-only reports (shareable copies already issued shown as retired), sample tenant credit and aged receivables (lib/sampleCredit.js, Load Model Fund I and a Sample data item). Manual §7.32b, §7.32d, §7.62. No database change. Found while building: the quarter's risk report only includes assets held at the quarter end, so Aged Rent for an asset bought later shows from the next quarter's report.

**Next session, in this order:**

**Released 11/25 as v1.1.6 (PR #110):** everything listed under 1.1.6 below, as mocked up (scratchpad mockup acq116.png). Decided while building: screening happens on pick, no confirmation (user); passed deals are changed by moving them back to an active stage on the Pipeline (user); a closed deal's **Open asset →** opens its Asset Business Plan (the app's convention for owned assets; the mockup said Asset Summary, which lists every asset); pipeline rows now keep `stageDate` (the date the stage was set) to date and sort History; Load Model Fund I removes only sample assets' lease records with a blank tenant before uploading the named sample leases; automated browser tests keep a 1-second autosave (navigator.webdriver). Manual §7.61.

**Test fund loaded and verified (11/25, live data):** the user ran Load Model Fund I on 1.1.6; Claude checked the database before and after. All areas present: sample plans and actuals, prospects, asset managers, photos, sales comps, submarket tags, construction jobs (5 assets), 9 submarkets / 72 stats, Q3 2026 marks (Airport Flex, Route 9; the rest still at cost), 3 pipeline deals screened, portfolio manager Taylor Brooks, 9 tenant-named leases replacing the 9 unnamed ones, 32 documents with abstracts, a "Sample sale (fictional)" on Route 9, Harbor Light and Mill Creek. The test deals (Riverside, Eastside, Northgate) were untouched. **Fix for 1.1.7:** the sample sales are created after the documents upload, after the user's save, so they waited for autosave (saved 23:46:44); Load Model Fund I should save on its own once its documents finish.

**1.1.7 built (11/25, night):** the user set up Vercel (Pro plan). `next.config.js` picks the base path by host (root on Vercel via `VERCEL=1`, `/underwriting-calculator` on GitHub Pages), passed to the browser as `NEXT_PUBLIC_BASE_PATH` (lib/assetPhotos.js `BASE_PATH`); the save-after-documents fix; manual §10 Hosting, §12.1; `tests/node/hosting.test.cjs`. Done with the user (11/26): repository imported into Vercel (production `https://underwriting-calculator-nine.vercel.app`, Standard build machine, no Supabase integration: the service_role key stays out of Vercel); the firm's domain **baysidecre.com** registered through Vercel, with **https://baywise.baysidecre.com** on the project (valid); Supabase Redirect URLs for the domain, the .vercel.app address and the preview pattern `https://*-williamggalipeau-clouds-projects.vercel.app/**` (previews' host names shorten the project name). Preview checked by the user (sign-in, saving confirmed in the database, documents, photos); **1.1.7 merged 11/26 (PR #111, `c27d471`) and live at https://baywise.baysidecre.com** (user checked). Switch-over: Supabase Site URL → `https://baywise.baysidecre.com/` and the .vercel.app address redirected to it (user); follow-up PR retires `.github/workflows/deploy.yml` and changes the live-site address in README and manual (§10 Hosting rewritten, §12.1); the user unpublished the old site 11/26 (GitHub → Settings → Pages → the ⋯ menu on the "Your site is live" box → Unpublish site; it isn't under Build and deployment). The old GitHub Pages address was removed from Supabase Redirect URLs (user, 11/26). The move to Vercel is complete.

**Decided (user, 11/25): move hosting to Vercel as its own patch, right after 1.1.6 → patch 1.1.7** (the risk report becomes 1.1.8, Firm Economics 1.1.9). Code stays on GitHub. What it adds: a preview link per pull request (review each later patch live before merging), the option to put the whole site behind a login (fits "only the firm's employees"), server functions, one-click rollback. Steps: (1) the user creates a Vercel account (team plan for a firm) and imports the GitHub repository (Claude can't create accounts); (2) Claude's patch: drop the `/underwriting-calculator` base path for Vercel, Vercel build settings, the GitHub Pages deploy workflow retired once Vercel is live, browser tests on the new path, manual §10 / §12 updated; (3) the user adds the Vercel address (and the preview pattern) to Supabase → Authentication → URL configuration; (4) check sign-in, saving and documents on the Vercel site, then GitHub Pages is switched off. Releases and tags work as now.

1. **Patch 1.1.6: Acquisitions flow and complete test fund**
   - **Deal Screener** dropdown reads the Pipeline directly:
     - Active (under contract, LOI, screening, watching) and History (closed, passed/lost).
     - Picking an unscreened deal builds its model from the pipeline figures and links it.
     - Passed/lost deals open read-only (decided); closed deals point to the asset they became.
   - The deal selected in the Screener **pre-loads Portfolio Impact** as the candidate (in its target fund) and **opens Comps** on it.
   - **Load Model Fund I** builds the complete test fund in one click:
     - the sample pipeline deals, pre-screened;
     - the sample documents (LPA, PPM, asset and sale documents), with the 9 leases replaced by tenant-named ones;
     - construction test data;
     - portfolio manager Taylor Brooks.
   - **Portfolio Return:** Fund terms moves to the top of each fund card, under the fund name.
   - **Autosave every 2 minutes** (user, 11/25), instead of about 1 second after each edit. Leaving a tab or page still asks to save first, the save bar's Save changes saves at once, the browser warns before closing with unsaved edits, and tests keep a short delay.
   - **Manual:**
     - a one-line pointer at the top of §7 (no connector or skill feeds the calculations);
     - §3 updated with the Supabase reads and the requested writes (stamped "Claude (sample data, on request)"), the CREparser Deal Review validators, and the pre-approved Supabase tools.
   - **Then, together:** check the live data, click Load Model Fund I (it replaces the business plans on the sample assets with sample plans), and Claude verifies every area in the database.
2. **Patch 1.1.8 (was 1.1.7): risk report "risks first"** (mockup sent 11/25; answers needed):
   - Is the direction right? Leasing Risks, Debt Risks, Valuation Risks and Concentration Limit Checks, with the reference tables collapsed. Drop any Valuation row inside its threshold.
   - Weak-credit tenant expiring: keep it or drop it?
   - "Near limit" = within 10% of a limit: OK?
   - Already decided: the five leasing risks; thresholds per portfolio; schedules kept collapsed; Debt Risks as proposed.
**Firm Economics mockup approved (user, 11/26, scratchpad fe119.png), with answers:** (1) ROE, IRR and multiple on **capital only** (promote + co-invest profit on firm equity), "with fees" as a second line for ROE and multiple; fees are measured by Revenue Yield. (2) **Firm equity** = all of the GP capital when there is no outside GP partner; with one, only the firm's share of the GP capital commitment (plus any sponsor co-invest, usually 0%; Claude's addition, to confirm). Co-invest profit and any fee paid to the GP follow the firm's capital share. (3) The **promote split follows the agreements** (user): the GP side vs. the sponsor, and within the GP side the firm's promote % in its agreement with the outside GP partner, not its capital share.

**1.1.10 GP Partners mockup approved (user, 11/26; scratchpad gpp1110.png):** (1) a deal-level agreement gives the partner its capital and promote share on that deal only; the rest of the portfolio is the firm's; (2) an amendment applies from its effective date, earlier periods keep the old terms; (3) the firm's own row stays in the committed capital table, so it adds up to all GP capital. **The firm and the sponsor are the same entity** (user): the firm's row is "This firm (sponsor)"; the promote splits between the firm and the outside GP partners. Asked: remove the outside-sponsor option from Fund terms → Parties and Sponsor Economics (recommended; the live data has none).

**Proposed patch 1.1.10 (user, 11/26; OK'd, mockup after 1.1.9): Finance → GP Partners.** One list of outside GP capital partners; upload each partner's agreement and Claude reads its terms (capital share, promote share, any fee share, fund-wide or per deal; checked before saving); tag each partner to the portfolios and deals it is in, which fills Fund terms → Parties (a per-deal override where an agreement covers one deal); **total committed capital by partner** (user), with each portfolio / deal commitment, invested to date, unfunded and share of the GP capital; per partner, its promote share and what it has earned with the firm. Firm Economics, GP Economics and the risk report read from it. Open questions for the mockup: per-deal overrides, and terms changing mid-fund.

3. **Patch 1.1.9 (was 1.1.8): Finance → Firm Economics** (decided): its own tab in Finance, shown only when the firm is both GP and sponsor in a portfolio, never in the risk report.
   - **Cards:** equity (GP capital plus sponsor co-invest), fees counted once (to date and over the fund's life), co-invest profit, promote from both sides, total, ROE, IRR, multiple, Revenue Yield.
   - **Detail:** by portfolio (with the firm's role) and by year.
   - **Exports:** PDF and Excel.
   - Starts with its own mockup.

**Parked:** a true four-quarter KRI Trending; 1.5 Construction Management (scope recorded below).

**1.1.8 answers (user, 11/26):** (1) direction approved: Leasing Risks, Debt Risks, Valuation Risks and Concentration Limit Checks first, reference tables collapsed; a Valuation row inside every threshold is dropped. (2) "Weak-credit tenant expiring" becomes its own section, **Tenant Credit**: flag tenants with weak credit. Import the credit check done when the tenant is screened (as a prospect on Active Leasing) and note any issues; it carries to the tenant when the lease is signed; a user can flag a tenant whose credit changes (date, reason, who). Builds on the existing lease credit documents (lib/tenantCredit.js: credit reports, statements, score / leverage / overdue-statement flags) and the unit's Credit rating. (3) "Near limit" = within 10% of a limit (at 90% of it or more). **New section: Aged Rent** (user, 11/26): rent payments by age (1–30, 31–60, 61–90, 91–180, over 180 days), from the Yardi aged receivables upload that already exists (lib/delinquency.js, per fund), risks first (e.g. 60+ days flagged). Answered (user, 11/26): (1) the screening record can come from a third-party tenant-screening app (e.g. TurboTenant), a credit agency report, or, when neither exists, the user must record their own credit assessment (it can't be left blank); (2) a tenant is flagged both when a user notes an issue / sets the credit-changed flag and automatically below a score threshold (default per score type, editable per portfolio); (3) Aged Rent lists everything past due and highlights 60+ days; (4) fictional screening records, credit flags and an aged receivables report are added to the Model Fund I test data (Load Model Fund I). Mockup sent 11/26 (scratchpad credit118.png). Confirmed (user, 11/26): a credit screening is **required before a prospect can move to Lease signed**; default weak-credit thresholds (consumer 650, D&B Paydex 70, Experian Intelliscore 40, own assessment "Weak"), editable per portfolio later. Proposed: an Asset Management → **Tenant Credit** tab (after Leases; one asset or all; a row per tenant with source, score vs. threshold, status, flags, statements due, 60+ days rent, rent share, lease end, next review due; actions to add reports, record an assessment, flag / clear; a review queue). Decided (user, 11/26): the **Tenant Credit tab is in 1.1.8**; a tenant's credit is **reviewed only at renewal** (next review due = the lease's renewal decision: its renewal notice deadline, else its expiration; no annual or flag-triggered review dates, though flags and 60+ days late rent still show on the tab and in the risk report at once). **Mockup approved (user, 11/26; scratchpad credit118.png, with the Tenant Credit tab)**: 1.1.8 is fully scoped and is next to build; 1.1.9 Firm Economics stays as planned after it.

**Added to the risk report patch (now 1.1.8; user, 11/25): remove the "Shareable" report versions.** Baywise is internal and doesn't produce official client documents, so Reports keeps only the Internal version of the fund quarterly report and the per-asset investor report (components/Reports.jsx, components/AssetReportPanel.jsx, lib/quarterlyReport.js, lib/quarterlyReportPdf.js, lib/assetReport.js; the benchmark "Include in the shareable version" setting goes too; the risk report's "never part of the shareable report" note is reworded). Shareable copies already issued stay viewable as history, labelled retired. Decided (user, 11/25): viewers (signed-in members with the Viewer role) see issued Internal versions; only the firm's employees have access to the app. Signed-out visitors still see only the bundled sample deals, never the firm's data or reports.

## Releases (user, 11/25)

The code is frozen as **version 1.0** (everything through PR #101; tag
`v1.0.0`, GitHub Release "Baywise 1.0"). From here, work is planned by
version:

| Version | Scope | Status |
|---|---|---|
| 1.0 | Everything built through 11/24 (the phases below marked built) | ✅ Released 2026-11-25 |
| 1.1 | Claude reads BOVs, LOIs, PSAs and closing statements into Dispositions (the "Later" item in phase P); market data on the Valuation tab and the Asset Business Plan (the "Later" item in phase U), with flag levels per portfolio; Add sample documents; sample pipeline deals load with Model Fund I | ✅ Released 2026-11-25 (manual §7.56–7.58). Decided 11/25: an LOI updates that buyer's offer and keeps the earlier terms in its history; market check on both Valuation and the Business Plan; flag levels per portfolio (defaults 50 bp, 10%, 2 pts, 1 pt; red at 1.5×), chosen by the user for live data. Patch 1.1.1 (user, 11/25): Setup & Maintenance becomes the last Functions area, its actions on the row it opens; the separate bar is removed. Patch 1.1.2 (user, 11/25): Sample data → Add sample business plans (plans and actuals for the Model Fund I assets; on a plan someone made without actuals, only the actuals are added; Route 9 At Risk, Harbor Light Off Plan on the Asset Watch List; manual §7.59); Watch List goals compared at the precision shown; Vacant Units on the Dashboard (moved to Active Leasing in patch 1.1.3, user 11/25: the first section there, for one asset or all, with + Prospect / Open asset →; patch 1.1.4 adds a Prospects column, Load Model Fund I adds the sample plans and prospects, and blank comp rows no longer block sample comps; patch 1.1.5: Dispositions → Disposition Candidates (user, 11/25: a screener of assets whose business plan exit falls in the next 12 months or has passed; the saved Sell/Hold decision shows an asset held past plan; 1.2 workflow will require a fresh sell/hold analysis for each); Add sample marks and market data (also in Load Model Fund I); risk report: KRI Trending with a KRI column, issued reports at the bottom, Environmental and climate removed (not critical); next, 1.1.6: the risk report in "risks first" form, with Leasing Risks (rollover, large tenant, notice window, vacancy, fund cliff; per-portfolio thresholds; schedule collapsed) and Debt Risks (maturity, DSCR, no cap, cap expiring, LTV, debt yield, rate shock, refinance gap, extension conditions); also in 1.1.6: Load Model Fund I builds the complete test fund (sample documents, construction data, portfolio manager, replacing the blank-tenant leases) and Portfolio Return shows Fund terms at the top of each fund card; patch 1.1.9 (user, 11/25; was 1.1.8): Finance → **Firm Economics**, a tab shown only when the firm is both GP and sponsor in a portfolio, consolidating its fees (counted once), co-invest profit, both promote shares, equity, ROE / IRR / multiple and Revenue Yield, by portfolio and by year, with PDF and Excel. Open for 1.1.6 (mockup sent 11/25): drop a Valuation row inside its threshold; keep or drop "weak-credit tenant expiring"; "Near limit" = within 10% of a limit; Valuation Risks and Concentration Limit Checks added to the risks-first form; manual §7 gets a pointer (no connector or skill feeds the calculations) and §3 the Supabase reads and requested writes, CREparser Deal Review validators and the pre-approved Supabase tools. After 1.1.6 is live: load the complete test fund together with the user and verify it in the database. Revised order (user, 11/25): **1.1.6** = Acquisitions flow (the Deal Screener dropdown reads the Pipeline directly, Active and History groups; picking an unscreened deal builds its model from the pipeline figures; the selected deal pre-loads Portfolio Impact as the candidate and opens Comps on it; passed/lost deals read-only, closed deals point to their asset; sample pipeline deals pre-screened), complete Load Model Fund I, Fund terms at the top of Portfolio Return, the manual §3 / §7 fixes, then the data load with the user; **1.1.7** = Vercel hosting (decided later, 11/25); **1.1.8** (was 1.1.7) = risk report "risks first" (after the mockup answers); **1.1.9** (was 1.1.8) = Firm Economics) (every vacant unit by asset, with days vacant (Vacant since, a past lease end, or the acquisition), leasing manager, asking rent, plan target, the asset's rent comps (comps belong to the asset, whatever unit is leased), best prospect and next step); a Leasing manager field (asset, with a unit override); Sample data → Add sample prospects (a leasing pipeline and leasing managers for every Model Fund I asset, and rent comps where an asset has none; manual §7.60) ; patch **1.1.9** (user, 11/26): Finance → Firm Economics (shown when the firm is both GP and sponsor; firm equity = its share of the GP capital; promote by the agreements; ROE / IRR / multiple on capital only) and sample credit report PDFs that the sample credit records are read from, linked from Tenant Credit; proposed **1.1.10**: Finance → GP Partners (outside GP capital partners, their agreements, tags to portfolios and deals, committed capital by partner) ; patch **1.1.10** (user, 11/26): Finance → GP Partners (agreements read by Claude, deal-level and dated terms, committed capital by partner with the firm's row); the firm is always the sponsor, no sponsor co-invest, no fees to the GP ; patch **1.1.11** (user, 11/26): UI polish, all 13 items of the ease-of-use review ; patch **1.1.12** (user, 11/27): correctness and safety from the code review (waterfall, Discard changes, merged saves, record history, sample material loads by itself) ; patch **1.1.13** (user, 11/27): sample documents rewritten from Model Fund I with a tie-out test, sales in progress, legal entities, property manager in asset setup ; patch **1.1.14**: fix to the automatic sample load ; patch **1.1.15**: correctness (saves can't replace a new record, rate cap replacement cost, GP partner shares capped at 100%) ; patch **1.1.16**: Dispositions comps with two sets, price per SF, break-even occupancy ; patch **1.1.17**: twelve industrial asset characteristics, SNDAs and their sample documents ; patch **1.1.18**: fix to the automatic sample load (SNDA statuses) ; patch **1.1.19**: property management fee paid asset by asset ; patch **1.1.20**: Deal Screener fund summary line, housekeeping ; patch **1.1.21**: sample Property Management data and documents, third-party research, lease rent steps (in review) ; planned **1.1.22** (remaining test data gaps and the coverage test), **1.1.23** (sample joint venture and separate account) |
| 1.1.29 | New Portfolio Setup and Edit Portfolio for the three portfolio types (type first, five steps, review; investor, target return, restrictions, term of the agreement); the Insurance tab in two sections, property and tenant, with Dashboard actions (user, 11/28) | Done |
| 1.1.30 | Capital projects itemized at underwriting and carried into the Asset Business Plan, tied out; the office / industrial mix by unit (use and office SF), at purchase, target and today (user, 11/28) | Live (merged 11/28, `8d4bc70`) |
| 1.1.31 | Safety patch from the end-to-end review of 1.1.30: data safety, security, wrong figures that needed no decision; `supabase/release_1_1_31.sql` run by the user | Live (merged 11/28, `97e3136`) |
| 1.1.32 | The loan holdback (user, 11/28): the loan is the smallest of the tests; lender-funded capex and TI dollars are held back inside it and drawn on the projects' schedule; terms from the term sheet and loan agreement replace the base case; sample data version 16 | Released 2026-11-29 |
| 1.1.33 | One definition per figure (the user's decisions of 11/28), a screen-to-screen tie-out test, one set of number and date formats, the sample files written from the app, sample data version 17 | In review |
| 1.1.34 | The manual, names and wording, dead code and the old save mode, the rest of the security items; capital projects in the IC memo and the business plan PDF; this document's shipped-release detail moved to an archive file; Home's Upcoming Events shows the first month open and the next two collapsed (user, 11/29) | Planned |
| 1.1.35 | Pipeline deals belong to no portfolio (user, 11/29): every deal shows for every portfolio selection; the portfolio to model a deal in is chosen when the deal is picked for underwriting | Planned; three questions open |
| 1.2 | Workflow: approvals, reminders and gating (phase V; the five scoping questions); the Acquisitions (26 steps) and Dispositions (25 steps) workflows, with Leasing and Property Management to come from the user; and, by the user's decision of 11/28: IC Memos tabs, the closing calendar, the home page's deals in process, the two quarterly reports and locking a sold asset | Next |
| 1.3 | **Chat and custom reports (rescoped 11/27: a read-only Chat section for plain-English answers, analytics and reports, using Claude; uploaded Excel / PowerPoint / PDF report templates, standard recurring and bespoke, filed by function; work done for a bespoke report applies to that report only, lasting rules only for standard reports; five actions: new bespoke report, new standard report, edit a standard template, run a standard report, save a bespoke report as standard; where the chat box lives is decided at scoping). Custom investor reports** (rescoped by the user 11/25): a report builder for bespoke and ad hoc investor performance inquiries (fund, assets, period and measures such as IRR, TVPI, DPI, NAV, cash flows, by vintage or property type; PDF and Excel), each marked unofficial ("prepared for [investor] in response to an inquiry; unaudited; the fund administrator's figures govern"), plus internal reports. Dropped: LP capital account statements, ILPA report and annual report (official documents come from the administrator). ESG / GRESB parked to 2.0 (user, 11/25). The existing "Shareable" versions are removed in patch 1.1.8 (user, 11/25) | Planned |
| 1.4 | Demo firm; Yardi API connection | Planned |
| 1.5 | Construction Management (user, 11/25): capital project budgets, costs to date and change orders; schedules and milestones; contractor bids and contracts; draw requests and lien waivers; the status of each project underway. Imported from Yardi Construction Manager (extending the phase T job / invoice import) or entered and updated by hand. A new Construction Management button in the Functions row; its landing page lists every project underway, tied to its asset and, where it applies, its unit (decided 11/25; designed with the rest of 1.5). Builds on the existing construction jobs and invoices (lib/construction.js) | Planned |
| 1.6 | **Treasury Management** (user, 11/25; its own release, not a patch; scoped, nothing coded). Finance → Treasury tabs (no new button; see Layout). **Fund and asset bank accounts only** (no firm/GP cash). **Generic by design:** one standard treasury format (accounts with external-ID slots per outside system; daily balances, transactions and forecast items, each row tagged with its source), filled by adapters (detect → parse → match accounts, confirmed once and remembered, as with the Yardi mapping). Built in 1.6: manual entry, CSV (column mapping), BAI2, CAMT.053 / MT940 and the Yardi cash report (these cover Kyriba file exports). Later: API adapters (Kyriba first; GTreasury, Trovata…) as Supabase Edge Functions holding the credentials, writing the same format, plus outbound forecast export; a Connections page shared with the 1.4 Yardi API pull. No money movement; no credentials in the browser or repo; last-4 account numbers only. New record type via supabase/*.sql for the user to run. **Sections:** (1) cash position: balance and as-of date, unrestricted vs. restricted, by asset, fund and portfolio; (2) bank concentration: cash by bank, $ and %, flag above **25%** at one bank (editable; also on the risk report); (3) above FDIC limits: uninsured cash, tested **per depositor entity per bank** ($250K), insured-deposit programs (IntraFi/ICS) marked covered; (4) cash yield: each account's effective rate (entered, or interest ÷ average balance), weighted by asset / fund / portfolio vs. a benchmark (3-month T-bill); (5) cash drag: excess cash (above the minimum, excluding restricted) × (return − cash yield), in $ and bp, against **both the fund's target IRR and its actual IRR**; (6) debt link: each loan's required accounts at the lender (deposit, lockbox, DACA), flagged when held elsewhere; (7) **Lender Cash Sweep** (name chosen to avoid confusion with bank insured sweeps): per loan none / springing / active, trigger date, failed covenant (DSCR, debt yield…), amount swept this quarter and to date, cure test; swept accounts flagged on Treasury, the risk report and Portfolio Debt; swept cash is not distributable; (8) forecast **by quarter, rolling four quarters**: opening cash, inflows, outflows, closing vs. minimum, shortfalls flagged. **Minimum cash is firm policy, not a loan covenant** (user, 11/25: asset loans test DSCR / NOI / debt yield, not a cash balance). Lender reserves (tax and insurance escrow, replacement, TI/LC, interest) are shown as restricted cash; a guarantor's minimum liquidity / net worth covenant, where the fund is the guarantor, is tracked on the debt link. **Minimum cash (decided 11/25) = 3 months of planned expenses (firm policy: operating expenses, debt service, planned capex and the lender's monthly reserve deposits) + lender-required reserves**, tested against total cash including the reserve accounts (so reserves aren't counted twice): operating cash must cover 3 months, and each reserve must be funded to its required level; Treasury shows the two parts separately. The months are a setting labelled as firm policy. Distribution Analysis uses the same rule from 1.6 on (today 3 months of opex per asset, 6 months per fund). **Loan setup (Debt tab) gains:** required reserves, one row each (type, funded at closing, monthly deposit, cap, held at lender escrow or a borrower account, release conditions), and the guarantor (name, entity type fund / sponsor / individual, guaranty type nonrecourse carve-out / completion / payment / partial recourse, minimum net worth and liquidity covenants and test frequency; a fund that is guarantor is tested against its own cash and flagged when close). The loan agreement reader fills these (reviewed before applying), replacing today's free-text "Reserves and holdbacks"; the existing TI reserve (holdback) becomes one reserve row. **Layout (decided 11/25):** no new Functions button; Treasury goes **inside Finance**, which becomes the CFO's area, Treasury tabs first: Finance → **Treasury** (one page of sections: cash position, bank concentration, above FDIC limits, cash yield and cash drag, Lender Cash Sweep, accounts required at the lender) · **Bank Accounts** (register, imports, account matching, later connections) · **Cash Forecast** (four rolling quarters vs. the minimum) · GP Economics · Sponsor Economics · Firm Economics. Distribution Analysis stays in Portfolio Management but reads balances from Treasury (its cash entry and Yardi upload move to Bank Accounts, so cash is entered once); Portfolio Debt gets Lender Cash Sweep and guarantor-liquidity flags linking to Treasury; the risk report gets the concentration, FDIC and sweep flags; the **Dashboard alerts on Lender Cash Sweeps** (decided 11/25). **Also in 1.6 (decided 11/25):** (a) fund liquidity view: cash + subscription line availability + uncalled capital vs. the next four quarters' needs (capex, TI, loan paydowns at maturity, fund expenses); (b) subscription line availability: drawn, room left, borrowing base (eligible LP commitments), LPA limits (% of commitments, days to repay), maturity; (c) earnings credit rate (ECR) per account, counted in cash yield and cash drag; (d) tenant security deposits as restricted cash, flagged where a state requires a separate account or interest to the tenant; (e) lender compliance calendar: covenant test dates, compliance certificates and required financial statements, with due dates; (f) bank health: a rating or watch flag per bank, shown with concentration. **Later (not 1.6):** account signers and dual approval, capital call / distribution notice status (1.2 Workflow; LP side 1.3); monthly bank reconciliation status (possible 1.6.x patch); investing idle cash (later patch). **Currency:** all funds are US-only for now, but future funds may be offshore: accounts carry a currency (default USD) and deposit insurance is a per-country rule (FDIC $250K for the US) rather than hard-coded, so non-US funds can be added later without a redesign; no FX conversion in 1.6. Sample accounts, balances and a forecast for Model Fund I. Starts with a mockup | Planned |
| 1.x | **Side letters and REIT tests** (user, 11/27; release number set at scoping): side letter terms and obligations by investor; REIT income and asset tests where a fund uses that structure. **Placeholder for a later patch:** how side letters change the waterfall and fees, including most-favoured-nation (MFN) clauses that pass one investor's terms to others | Planned, to scope |
| 2.0 | **Access control and client onboarding** (ideas for scoping, user 11/27; nothing coded): once multi-firm exists, tools for new client onboarding and loading existing data; sign-in through SSO (Microsoft, Google, Okta or another method the firm chooses) and roles for what each person may see and do (by fund, function or asset). First, because every later step depends on who may see what | Idea, to scope |
| 2.1 | **Data sources**: fund administrator integration (import the quarterly NAV package, capital accounts and capital activity and tie them out against Baywise: NAV, called capital, distributions, fees, accrued promote; each fund marked self-administered or administered) and further back-end sources, one adapter each. Candidates by kind (user, 11/27; which come first is decided at scoping): **property accounting and management** Yardi (1.4), MRI, RealPage, Entrata, AppFolio, Sage 300 Construction and Real Estate; **valuation and cash flow** Argus Enterprise; **general ledger and finance** PeopleSoft, Microsoft Dynamics 365, NetSuite, SAP, Oracle, Workday; **treasury and banking** Kyriba (first source for 1.6 Treasury, user 11/27); **direct bank connections** for a sponsor with no treasury platform (user, 11/27): balances and transactions straight from the banks, through a bank data aggregator (for example Plaid or Finicity), the banks' own corporate APIs, or scheduled bank files (BAI2, CAMT.053); read-only, never payments; **investment management and investor relations (read-only; scoped at version 2, user 11/27)** Juniper Square, DealCloud, Dynamo, Salesforce, Allvue, Investran; **lease administration** VTS, Visual Lease, CoStar Real Estate Manager; **debt** Chatham (hedging and debt valuation), loan servicer reports; **construction** Procore; **market data** CoStar, MSCI Real Capital Analytics, Green Street, Moody's CRE; **budgeting** Anaplan, Adaptive; **document repositories** (link and import: SharePoint / OneDrive, Box, Dropbox, Google Drive, Egnyte, data rooms; user 11/27) | Idea, to scope |
| 2.2 | **Saved results and outside analytics**: Baywise saves its calculated results (IRR, NAV, waterfalls) to the database so Power BI, Tableau and similar tools read the same figures the screens show, never their own math | Idea, to scope |
| 2.3 | **Baywise on the firm's own data warehouse** (was 3.0): where a firm has one, Baywise reads from it instead of keeping its own copies; firms without one keep using the Baywise database | Idea, to scope |
| 3.0 | **More asset types** (user, 11/27; future scoping): industrial, single family, multi-family, retail and office; the type is chosen at asset setup and the characteristics differ by type | Idea, to scope |

**The 2.0 and 3.0 rows before 11/27, kept for their scoping detail:**

> | 2.0 | **Fund administrator integration** (user, 11/25; a major version because it changes where a fund's numbers come from). Each fund marked self-administered or third-party administered (SS&C, Citco, Alter Domus, Juniper Square…). For administered funds: import the administrator's quarterly NAV package, LP capital accounts and capital activity; **tie-out** against Baywise's figures (NAV, called capital, distributions, management fees, accrued promote), with differences flagged for review. Files first, administrator APIs later, using the 1.6 adapter design (standard format + adapters + account / fund matching + Connections page). Baywise never produces official LP statements (1.3 is custom reports for investor inquiries), even for self-administered funds. Also parked here (user, 11/25): **ESG / GRESB** (scope to be set then); **user accounts and access control** (user, 11/25: only the firm's employees use the app; account setup, roles and permissions to be scoped in 2.0) | Planned |
> | 3.0 | **Baywise on the firm's own data warehouse** (user, 11/25; idea, to be scoped): where a firm already has a warehouse (e.g. Snowflake, Databricks, BigQuery, Microsoft Fabric), Baywise reads from it instead of keeping its own imported copies. Needs: screens reading through one data-source layer (Supabase or the firm's warehouse), a server-side connection for credentials (the app has no server), mapping the firm's tables to Baywise's standard formats, and a decision on where Baywise's own work is stored (Supabase, or written back to the warehouse). Firms without a warehouse keep using Supabase | Idea |

Release process (user, 11/25):
- **Option A.** Each version is built on its own branch; the live site stays on the current release until the user approves the next, then it goes live in one step.
- **One live version.** Only the current release is on the site. Each release is tagged and kept as a GitHub Release, so reverting means redeploying an earlier tag.
- **Patch releases.** Bug fixes to the live release ship as 1.0.x and are carried into the version in progress.
- **Compatible database changes.** Each version's database changes keep the previous release working.
- **The version number** is in `lib/version.js` and `package.json`, and shows in the app's header and Change log.

## Status

| Phase | Scope | Status |
|---|---|---|
| A | Lease documents: upload, store, open | ✅ Done, live (PR #43) |
| B | Lease abstraction with Claude: prompt, save, viewer | ✅ Done, live (PR #53); sample abstracts PRs #54–#57 |
| C | Review and apply abstracts to the rent roll; rent steps; renewal options; mismatch flags | ✅ Live (PR #69); 24 Node + 18 Playwright checks |
| D | Fund lease views: critical dates, risk flags, exports, Asset Summary; tenant credit documents | ✅ Live (PR #70); 34 Node + 25 Playwright checks |
| E | Documents tab: OM, rent roll, T-12, LOI, PSA, IC memo, closing statements, insurance certificates; fund LPA and PPM (terms and limits, also from New fund) | ✅ Live (PR #71); 45 Node + 22 Playwright checks |
| F | Loan agreement → Debt tab; executed rate cap confirmations → cap schedule | ✅ Live (PR #71); 27 Node + 12 Playwright checks |
| G | Appraisal → Valuations tab | ✅ Live (PR #71); 14 Node + 8 Playwright checks |
| H | Estoppels, CAM reconciliation, billing and rent delinquency (Yardi); LPA/PPM fund picker | ✅ Live (PR #72); 32 Node + 23 Playwright checks |
| I | Asset business plan (revisions, PDF, photos, map, floor plan, demising) and budget vs. plan | ✅ Part 1 live (PR #73); part 2 built 11/23 (photos, map, floor plan, demising / combining, actual NOI to Valuation and Sell/Hold; 43 Node + 22 Playwright checks) |
| J | Underwritten vs. actual performance | ✅ Built 11/23 (pulled forward into window 1): frozen baseline, actual + projected, IRR gap by cause, fund ranking, Excel and PDF; 29 Node + 16 Playwright checks |
| K | Fund plan vs. actual; Sell/Hold hold-period impact on the fund (added 11/23) | ✅ Built 11/23 (window 2): Fund Plan tab before Fund Return (lib/fundPlan.js, components/FundPlan.jsx, lib/fundPlanPdf.js): frozen plan v1 + re-forecasts on the fund record; since-inception plan vs. actual (called, deployed, assets, distributions, DPI; NAV and TVPI actual); projected plan vs. forecast vs. targets; cumulative chart; by quarter; NOI and cash yield by year; attribution by asset and cause; Excel and PDF. Sell/Hold: all-asset hold change, capped-hold note, past-term flags, TVPI, DPI by term end, GP promote. Tests: 39 Node + 22 browser checks; all earlier suites pass; regression identical. Not built: plan NAV (the plan has no marks), leverage plan vs. actual (with phase S) |
| L | Performance reporting (shareable and internal) and internal risk report (concentration by SIC, geography, lender and cap counterparty; LPA limits; TI funding heat map; insurance; delinquency; environmental and climate risk); mock sample-asset images; full Asset Business Plan PDF; Asset Return GP ROE and projected fee revenue (added 11/23) | ✅ Built (finished 11/24): done: Asset Return additions (lib/assetFees.js), full business plan PDF (lib/businessPlanExtras.js), drawn sample photos and plans (lib/sampleMedia.js, public/sample-media, scripts/sample-media/generate.cjs; Sample data → Add drawn photos). Reports tab with the quarterly performance report (lib/quarterlyReport.js, lib/quarterlyReportPdf.js, components/Reports.jsx): shareable and internal, editable letter, issued versions frozen, PDF and Excel. Fund limits (lib/fundLimits.js, components/FundLimits.jsx): LPA / PPM and internal limits, actual vs. limit, near at 90%, pre-acquisition check, in the internal report. Risk report (lib/riskReport.js, lib/riskReportPdf.js, components/RiskReport.jsx): watch list, leasing, tenants, SIC, geography, debt, lenders and cap counterparties with HHI, valuation, execution, environmental and climate; sample risk test data (lib/sampleRiskData.js, Sample data menu). TI funding heat map (lib/tiFunding.js) with made-up TI facilities and a planned re-tenanting (lib/sampleRiskData.js), stress tests, insurance certificates and lease risk flags. TI actions on the heat map (postpone, cut, plan a call; terms.tiScenario) and change vs. last quarter. State map of assets sized by value in the risk report (components/StateTileMap.jsx, 11/23 window 3). Finished 11/24: insurance vs. loan requirements (the loan abstract now reads the lender's insurance terms; lenderInsuranceGaps in lib/dealDocApply.js; in the risk report) and per-asset quarterly investor reports (Report on: portfolio or asset; lib/assetReport.js, lib/assetReportPdf.js, components/AssetReportPanel.jsx) |
| M | Fund impact modeling and a Pipeline tab (Deal Screener and Full Underwrite candidates, pipeline assets, versioned scenarios); pipeline report with top 10 assets; Deal Screener stays as its own tab with Send to Fund Impact (decided 11/23); Deal Screener fund picker with acquisition impact, pipeline assets only (added 11/23) | ✅ Built 11/23 (leftovers done 11/23; marked complete 11/24). Started 11/23 (window 2, extra time): Pipeline tab (lib/pipeline.js, components/Pipeline.jsx; saved in the firm's settings as data.pipeline; CoStar and internal uploads with remembered column maps, update-not-duplicate, stages with probabilities, totals, filters, Screen, Convert to asset, Excel, change log); fictional files in docs/sample-pipeline. Deal Screener pipeline-only with Model in fund (lib/fundImpact.js, components/ScreenerFundImpact.jsx); app opens on Asset Summary. Fund Impact tab (components/FundImpact.jsx): candidates, with vs. without, compare with shares, break-even price, sensitivity, scenarios saved as frozen versions on the fund record (terms.impactScenarios, not a separate table), Add to fund, Send to Fund Impact from the Pipeline, Excel. Pipeline report (lib/pipelineReport.js): by stage, probability-weighted, closings vs. dry powder, combined effect, top 10 with summaries, PDF / Excel, dated versions. Leftovers done 11/23 (window 3): Fund Impact PDF (lib/fundImpactPdf.js), Update pipeline row from the screener (the screener edits the deal itself, so no separate copy), Add to pipeline from an OM |
| N | Fund Summary tab: key dates, key terms, capital raised / deployed / available (added 11/23) | ✅ Built 11/23 (window 3): lib/fundSummary.js, components/FundSummary.jsx, lib/fundSummaryPdf.js: key dates, capital, all key terms (key person / removal entered), legal entities (EIN last 4 only) with an ownership chart and annual-report dates on the critical-dates list, legal document uploads (deal_documents type other, title-tagged by category: no SQL), links, one-page fact sheet, Excel. Tests: 15 Node + 15 browser checks |
| O | Asset and fund setup workflow: New / Edit asset and New / Edit fund buttons; the left inputs panel opens only from them (added 11/23) | ✅ Built 11/23 (window 3): header setup buttons (New asset, Edit asset…, New fund, Edit fund…), asset inputs as a slide-over with Done / Escape (the left panel and its deal tabs are gone; the Asset picker above the tabs remains), tabs at full width. Tests: 14 browser checks; phaseQ / phaseI2 updated to open the slide-over |
| Q | One firm, saved record by record: no workspaces to choose; every change saved within about a second; screens update live from the database (added 11/23; moved ahead of J–O at the user's request) | ✅ Built 11/22 night (PR #80). Database part done with the user (supabase/firm_records.sql; 12 deals, 1 fund, 247 log entries migrated and verified identical; the 11/21 workspace renamed Baywise; two others archived). App: lib/records.js; sign-in opens the firm (no workspace picker, no browser import); each change saved about 1 s later as its own record with a version check; conflicts reload that record with a notice; live updates; one-time import of old-app saves. Tests: 19 Node checks + 13 browser checks; all earlier suites pass, regression identical |
| P | Dispositions group: Assets for Sale, Offers, Track Record, Documents; whole and partial sales; uploads in each tab; Excel and PDF exports (added 11/23) | ✅ Built 11/23 (window 3, extra time). Part 1: lib/dispositions.js, components/Dispositions.jsx; sales stored on each asset (inputs.dispositions; no new table); Assets for Sale (whole / partial, reason, target, stage incl. Withdrawn, BOVs and chosen broker, listing, marketing, contract dates and logged price changes, closing statement → realized sale), Offers (net proceeds after costs and loan payoff, best marked, select one, buyer's earlier offers), Track Record (realized vs. UW and last mark, fund / firm totals), Excel; Home lane. Tests: 24 Node + 18 browser checks. Part 2 built 11/23 (window 3, extra time): lib/dispositionDocs.js (uploads on sales, offers, closed sales; sale / offer / type in the title; new types fall back to "other" until supabase/dispositions_doc_types.sql is applied), Sale Documents tab, lib/dispositionsPdf.js (Assets for Sale, Track Record), saleDistribution (LP / GP split through the fund waterfall), Start sale on Sell/Hold. Tests: +10 Node, +14 browser checks. Later: read BOV / LOI / PSA / closing statement terms in with Claude and apply. SQL to apply: supabase/dispositions_doc_types.sql |
| R | Leasing tab (Asset Management): leasing pipeline and rent comps, with uploads (added 11/23) | ✅ Built 11/23. Part 1 (window 3, extra time): lib/leasing.js, components/Leasing.jsx; stored on each asset (inputs.leasing; no new table); prospects and renewals with stages incl. Lost, net effective rent, rent and downtime vs. the latest plan revision; stage counts; whole-fund view; rent comps by hand or CoStar / internal upload (columns matched and remembered, update-not-duplicate), filters, SF-weighted stats, in-place and market vs. comps, Set market rent from comps; Excel. Tests: 20 Node + 18 browser checks. Part 2 built 11/23 (window 4): lib/leasingDocs.js (uploads on prospects and the comps section, "other" with a [leasing:…] title prefix; no SQL), lib/leasingPdf.js, Home attention (next steps due within 7 days) and lane count. Tests: +5 Node, +4 browser checks |
| S | Fund Debt tab (Portfolio Management): every loan in the fund, maturities, rate exposure, covenant certificates (added 11/23) | ✅ Built 11/23. Part 1 (window 4): lib/fundDebt.js, components/FundDebt.jsx; read-only from each asset's debt inputs and model; summary, loans (rate type, maturity / fully extended, extensions left, DSCR / debt yield / LTV on the latest mark), extension tests at the next maturity (sizing constraints or entered covenants), maturity ladder, rate exposure and caps, lender concentration with HHI, refinance planner (LTV / DSCR / debt-yield sizing), Excel; Home lane link. Tests: 21 Node + 14 browser checks. Part 2 built 11/23 (window 4): covenantCertificate / certificates (quarter end, DSCR / debt yield / LTV with calculations, compliance, signature block), certificates Excel and PDF (lib/fundDebtPdf.js, one page per loan), tab PDF, Home alerts (covenant breach now; extension test failing within 18 months). Tests: +10 Node, +8 browser checks |
| T | Property Management group: Property Taxes, Insurance, Property Condition, Service Contracts; linked to Yardi Construction Manager; TI spend by unit with mock TI actuals (added 11/23) | ✅ Built 11/23. Part 1 (window 4): lib/propertyMgmt.js (sections described as tables; stored on the asset as inputs.propertyMgmt; no new table), components/PropertyMgmt.jsx (four tabs, one asset editable / whole fund read-only, summaries incl. tax vs. plan budget, coming-up dates, Excel), Home attention (tax bills, hearings, renewals, contract notice deadlines within 60 days; immediate repairs first) and lane; Home "Show all". Tests: 19 Node + 16 browser checks. Part 2 built 11/23 (window 4): lib/pmDocs.js (uploads per section, "[pm:section]" title prefix, "other"; no SQL), addToCapitalPlan (new plan revision; budget = cost, timing by urgency; finding keeps planProjectId), lib/pmPdf.js (tab PDF); tests +8 Node, +4 browser checks. Part 3 built 11/23 (window 4): lib/construction.js (job / invoice exports parsed by column name, matched to assets and units, update by job code, TI by unit vs. the plan with amber > 5% / red > 20%, capital jobs linked to findings / contracts by job code, Excel), components/TiSpend.jsx (Property Condition, and the table on Asset Business Plan), lib/sampleConstruction.js + Sample data → Add construction test data. Tests: 17 Node + 12 browser checks. Later: a Yardi API connection (automatic pull) |
| U | Market group: Market Data tab, submarket statistics; stress tests in standard deviations with a simulation (added 11/23) | ✅ Built 11/23. Part 1 (window 4): lib/market.js, components/MarketData.jsx; stored with the firm's comps settings (comps.market) and inputs.submarketId (no new table); submarkets, quarterly statistics with source / date, CoStar / broker upload (columns matched and remembered, update in place), trends with sparklines, asset vs. market (rent, growth, vacancy, exit cap), Excel, Home Market lane; fictional docs/sample-market. Tests: 13 Node + 14 browser checks. Part 2 built 11/23 (window 4): lib/stressSigma.js (volatility from Market Data yearly changes where ≥ 3, else editable defaults; σ per shock and combined (Mahalanobis); Cholesky-correlated, seeded simulation of 2,000 one-year paths through the asset model; "1 year in N"), Stress Testing panel, lib/marketPdf.js. Tests: 20 Node + 7 browser checks. Later: market figures on Valuation / business plan; SOFR history from the NY Fed for the rate volatility | 11/24: Market Data **Upload CSV** button and a CSV template (user).
| V | Automated workflow: approvals and reminders (added 11/23) | ⏳ Version 1.2 (user, 11/25). Scoping started 11/24; five questions asked (what needs approval, approvers, thresholds, reminders, gating) |
| X | Distribution Analysis tab (Portfolio Management, after Fund Return): quarterly distribution planner from asset (Yardi upload or manual) and fund cash, 3 / 6-month reserves, sub line per term sheet, LP / GP split per LPA, yield on contributed capital and NAV, rolling 4-quarter history (added 11/23) | ✅ Built 11/23 (window 2): lib/distributions.js, components/DistributionAnalysis.jsx, lib/distributionPdf.js; mock docs/sample-yardi/cash-balances-2026-09.csv (Southpoint has no balance, Mill Creek overdrawn). Capital activity gains a "Distribution paid" type (history only; doesn't switch the fund to actual calls). Tests: 34 Node + 23 browser checks. Lender reserves and committed TI / capex are entered by hand for now (read from loan terms and the business plan later) |
| Revert | Revert button on change-log entries, restore a deal or fund as of a date, Recently deleted list (added 11/23; workspace buttons removed the same day) | ✅ Built 11/23 (window 3, ahead of Z): lib/revert.js; Revert only while the field still holds the logged value (never overwrites a later edit), logged as a revert (never merged away); Restore as of a date rebuilds one record from the log with a preview (database log when signed in); Recently deleted reads firm_records rows marked deleted and restores them as they were. No SQL. Tests: 26 Node + 13 browser checks, phaseQ +4 |
| Z | Home page: today's attention list, workflow lanes matching the tab headers, fund cards, quick actions (incl. New fund setup), recent activity (added 11/23) | ✅ Built 11/23 (window 3): lib/home.js, components/Home.jsx; the app opens on Home; attention (leases ≤ 90 d from the unit roll, loans ≤ 18 mo, caps ≤ 12 mo, missing last-quarter marks, rent 60+ days late, NOI red vs. budget) each opening its tab on the asset; recent activity (last 10); fund cards with type badge; lanes for Acquisitions, Asset Management, Portfolio Management, Library; 7 quick actions; follows Working on. Later: option deadlines from lease abstracts (Leases tab has them), Dispositions / Property Management / Market lanes when those headers exist, lane order by role. Tests: 17 Node + 17 browser checks |
| Picker | "Working on" fund picker in the header (All funds / each Fund, SMA, JV): filters every tab, remembered per person; also on the Home page (added 11/23) | ✅ Built 11/23 (window 3, ahead of Z): lib/workingOn.js; header Working on dropdown (All funds, each fund / SMA / JV with its type); header figures labelled with the fund; every tab gets the fund's assets and terms; asset list = the fund's assets + pipeline deals screened for it + drafts; Pipeline tab starts filtered to it; remembered in the person's sign-in metadata (browser when signed out); nothing saved to the firm. Edit asset / Edit fund / Documents still list everything. Home page lanes wait for Z. Tests: 13 Node + 20 browser checks |
| Demo | Separate Demo firm for the sample fund and test deals, so the real firm holds only real assets (added 11/23) | ⏳ Version 1.4 (user, 11/25) |
| Comps | Mock comps for each Model Fund I asset: fictional sales comps on Research → Comps and lease (rent) comps for phase R's Leasing tab, near each sample address (added 11/23) | ✅ Built 11/24 (user: "proceed to Mock comps"): lib/sampleComps.js; 6 sales + 6 rent comps per asset, loaded with the sample portfolio and from Sample data → Add sample comps (manual §7.54) |
| External reports | A few more external (LP-facing) reports, to choose: e.g. LP capital account statements, an ILPA-template quarterly report, an annual report with audited figures, property-level investor updates, ESG / GRESB data (added 11/24) | ⏳ Version 1.3 (user, 11/25). Earlier (11/24): only quarterly performance reporting for investors was needed, by portfolio and asset (built, phase L) |
| Y | Benchmarking tab (Portfolio Management): NCREIF, Preqin and Cambridge Associates uploads, plus a public market equivalent; time-weighted returns added (added 11/23) | ✅ Built 11/24 (manual §7.50); feeds the quarterly report since 11/24: Benchmarks section, PDF page and Excel rows, internal always, shareable when ticked (licensing) |
| AcqDocs | Acquisition Documents tab (Acquisitions): documents by deal stage (screening, contract, approval, financing, closing) agreed with the user 11/24; current leases and broker listing agreement in screening; loan, rate cap and insurance read-only; per-deal checklist (added 11/24) | ✅ Built 11/24 (manual §7.51): lib/acquisitionDocs.js, components/AcquisitionDocs.jsx, supabase/acquisition_doc_types.sql (run by the user 11/24; uploads fall back to Other with an [acq] title before it). Also 11/24: Sale Documents renamed Disposition Documents; GP Economics moved last in Portfolio Management |
| Portfolios | Joint ventures and separate accounts set up like funds with their own terms from the JVA / SMA; consolidated GP Economics by type; navigation renames (Finance, Research, Comps, Portfolio …, Select Portfolio, Dashboard) (added 11/24) | ✅ Built 11/24 (manual §7.52): JVA / SMA doc types (supabase/portfolio_doc_types.sql, run by the user 11/24), acquisition and disposition fees (GP income, net of investor returns), SMA incentive fee waterfall, consolidated GP Economics, Reports portfolio dropdown, Deal Screener pipeline-only picker, sample pipeline deals |
| W | GP Economics tab (Portfolio Management, after Fund Return): the firm's fees, promote and co-invest returns in one page and report (added 11/23) | ✅ Built 11/24 (manual §7.49). 11/24: discount rate and fee present value removed (user: "remove discount rate from GP economics"); Revenue Yield (fee income ÷ committed capital, LP + GP or LP only from the LPA / JVA / SMA or the user; per year, to date; mockup approved); fee income kept apart from capital gains (promote and co-invest profit, counted in the year each asset sells; By year shows them beside fee income) |
| Save | Save bar (Save changes, Saved, conflict and error states), prompt before leaving tabs / Home / portfolio with unsaved changes, header save label removed; autosave kept as a safety net (added 11/24) | ✅ Built 11/24, merged (PR #98) |
| Library | Firm-wide Document Library (Library → Documents): every portfolio- and asset-level document and lease, grouped by portfolio, filters and counts, upload by type (portfolio or asset), Workflow tab column last; Documents panels on Portfolio Debt, Valuation, Leases, Insurance, Portfolio Summary and Asset Summary (added 11/24) | ✅ Built 11/24 (manual §7.53; lib/docLibrary.js, components/Documents.jsx, components/WorkflowDocs.jsx) |
| Sponsor | Finance area split into **GP Economics** (the capital partner: returns on invested capital, its promote share, fund-level fee) and **Sponsor Economics** (the operator: property-level fees and its promote share), with a combined view when they are the same company (added 11/24) | ✅ Built 11/24 (user: "Work on this now"; mockup approved with: outsourced PM / CM fees as nobody's revenue; parties, fees and promote from documents only for the sponsor and fee payees; multiple GP parties with capital and promote shares entered by hand; GP Economics shows the total then splits by party). Manual §7.55 |
| UI | Baywise name, grouped tab bar, tab renames, fund NAV to Fund Return, firm-wide header strip , fund type tag, Asset Return target warnings, SOFR panel on Debt (decided 11/23; see "App name and layout") | ✅ Built 11/23 |

**Built outside the phases on 11/22** (live): Valuations quarter-over-quarter
value change with exit cap and a PDF of valuation adjustments and their
effect on returns (PR #65); the rate cap moved from Quick Underwrite to the
Debt tab with a cap provider per cap (PR #66); Quick Underwrite renamed
**Deal Screener**.

Each finished phase is marked here (and in the user manual's §13 Roadmap)
with what was built and how it was tested; the user gets a progress note in the Claude session after each one.

## Phase A: lease documents (done)

- **Leases tab**: add a lease per asset with tenant, the
  rent roll unit(s) it covers, and its PDFs in order (base lease, then
  amendments; drag to reorder; each marked Lease, Amendment or Other).
- Stored privately in Supabase: the `lease_documents` table and a private
  `leases` storage bucket. Workspace members read; owners and editors write;
  every change goes to `audit_log`. Documents open through one-hour links.
- Lease cards list their documents, with + Add documents, Edit tenant /
  units and Delete lease.
- **This asset / Whole fund** views; asset locations (street address, city,
  state, ZIP) for each Model Fund I asset.
- 14 fictional sample leases (12 assets, three with a first amendment) in
  `docs/sample-leases/` for testing.

## Phase B: lease abstraction (done)

- **Abstract with Claude** makes a prompt for a Claude session with the
  CREparser Lease Abstraction connector: one-hour document links, the
  Model Fund I light-industrial template (67 fields incl. tenant business and
  SIC code), rent schedule, critical dates and risk flags. The session
  validates (never opens the connector viewer, which would use a free
  document) and saves through `save_lease_abstract` (status "abstracted").
- **Save abstract** (paste) and **View abstract**: key terms by group, rent
  schedule, critical dates and risk flags, each with clause, quote, status
  and a link to the PDF page; amended terms show their earlier value.
- Validated sample abstracts in `docs/sample-leases/abstracts/`: all 12,
  attached to their leases in the app (the last nine and Lakeshore at the
  start of phase C).

## Phase C: review and apply (built 11/22)

**Built**: all 12 sample abstracts attached (Lakeshore abstracted with its
amendment, validated, SIC 7538); `lib/leaseApply.js`; Apply to rent roll
panel with before → after effect; rent steps and renewal options in
`simulateUnit`; mismatch flags on lease cards and Unit Roll rows; each
applied field logged with its source. Tested: 24 Node checks (engine steps,
abatement, options exercised / not exercised / exhausted, field mapping on
the samples, apply and flags), the 12 sample deals' results unchanged, and
18 Playwright checks on a workspace copy (Airport Flex as a new unit,
Route 9 existing unit, change log, database save).

Scope as planned:

- First: attach the nine remaining sample abstracts to the uploaded leases
  and abstract Lakeshore (lease + amendment).
- **Apply to rent roll**: side-by-side comparison of the rent roll unit(s)
  and the abstract (tenant, SF, dates, rent, escalation, lease type,
  deposit, guarantor, options, rights, rent schedule); tick fields and
  apply, replacing a unit or creating a new one prefilled from the abstract.
  Vacancy, occupancy, WALT and mark to market update immediately; every
  change is logged as from the abstract; the lease is marked "applied".
- **Rent steps** from the abstract's rent schedule drive the cash flow while
  the lease runs (rent-roll NOI deals).
- **Renewal options** drive renewals: a tenant renews on its option when the
  option rent is at or below market, with no downtime; otherwise the usual
  renewal probability and re-leasing apply.
- **Mismatch flags** on the Unit Roll and Leases tab where the rent roll
  differs from the lease.
- The sample leases' tenants are not on the generated rent rolls; the user
  applies them after reviewing C.

## Phase D: fund lease views (built 11/22)

**Built**: Critical dates and Risk flags views (asset / fund, filters,
Excel), the PDF abstraction report, the Asset Summary column and Details
line, and Tenant credit (`supabase/tenant_credit.sql`: owners-and-editors
table and storage folder; figures with checks, Claude read-in, flags,
statements-due dates, apply rating to the unit) with fictional sample
credit documents in `docs/sample-deal-docs/tenant-credit/`. Reminders:
proposal only (a weekly Claude scheduled task with a phone notification),
not set up. Tested: 34 Node checks (all 12 sample abstracts, the credit
samples' expected flags, a statements clause), 22 Playwright checks as an
owner and 3 as a viewer (credit hidden and never requested).

Scope as planned:

- **Critical dates**: every deadline from the abstracts (expirations,
  renewal and termination notices, option and allowance deadlines,
  SNDA/estoppel periods), with the action required; amber within 90 days,
  red when past; filter by asset and type.
- **Risk flags**: every flagged clause with its clause and quote; filter by
  type and asset.
- **Exports**: Excel for each view; a printable lease abstraction report per
  asset or for the whole fund.
- **Asset Summary**: "Leases abstracted" column and a leases section in each
  asset's Details (WALT, next critical date, risk-flag count).
- Reminders before notice dates: proposal only; nothing that sends messages
  without the user's go-ahead.
- **Tenant credit documents** (added 11/22): on each lease, a *Tenant
  credit* section for credit reports (e.g. D&B, Experian, a rating agency or
  bank reference) and tenant (and guarantor) financial statements (balance
  sheet, income statement, tax returns, audited or not), each with its
  type, source, period or report date and who uploaded it. Stored in the
  same private bucket as the lease, but **owners and editors only** (viewers
  can't open them, since they're confidential). Key figures entered by hand
  or read by Claude from the PDF and checked locally (credit score or
  rating, revenue, net income, EBITDA, current ratio, debt to equity, rent
  as % of revenue). The latest rating fills the unit's Credit rating on the
  Unit Roll when applied. Flags: statements older than 12 months, a lease
  clause requiring periodic statements (from the abstract) with its next
  due date added to critical dates, and a falling score or rising leverage.
  Feeds the tenant section of phase L's risk report.

## Phases E–H: deal documents

Uses the CREparser **Deal Review** connector the same way the Leases tab uses
the Lease Abstraction connector: the app makes the prompt, the session
abstracts and validates, the result is saved to the database, and the user
reviews and applies it field by field.

### Shared foundation (built in phase E, used by F–H)

- **Database:** a `deal_documents` table and a private `deal-docs` storage bucket,
  set up like `lease_documents`: workspace members read, owners and editors
  write, every change goes to `audit_log`. Columns: `doc_type` (om, rent_roll,
  t12, loi, psa, ic_memo, closing_acq, closing_disp, lpa, ppm, insurance_cert,
  loan,
  appraisal, estoppel, cam, billing, other); `deal_id` is empty for fund-level
  documents (LPA, PPM), `deal_id`,
  `files` (in order), `status` (uploaded, abstracted, applied), `abstract`,
  `applied_fields`, and who and when for each step.
  `save_deal_abstract(doc, abstract)` mirrors `save_lease_abstract`. Leases stay
  in `lease_documents`.
- **Documents tab** (after Leases), with This asset / Whole fund views. It holds
  uploads, a **Review with Claude** button that makes a prompt per document type
  naming the Deal Review tools to use, **Save abstract**, a viewer that shows
  each value with its quote, page link and status, and **Apply**.
- **Apply:** a side-by-side comparison of app value and document value per
  field. You tick the fields to accept, every change is logged as "from
  <document>", and the mismatch badge stays on fields you chose not to take.
- **Critical dates:** every dated deadline from every document flows into
  phase D's fund-wide critical dates.

### Phase E: acquisition documents (OM, rent roll, T-12, LOI, PSA, IC memo) — built 11/23

**Built**: the shared foundation (`supabase/deal_documents.sql`:
`deal_documents`, `save_deal_abstract`, the `deal-docs` bucket, audit log;
fund documents without an asset), the Documents tab (upload, Review with
Claude, Save abstract, viewer with quotes and local checks, Apply with
field-by-field ticks and a mismatch badge), every type below, document
deadlines in Critical dates, IC approved vs current (Documents and Asset
Summary), the IC conditions checklist, an LPA / PPM panel in New fund /
Edit all terms, the engine's realized sale, and fictional samples in
`docs/sample-deal-docs/deals/`. Not yet: the Portfolio Return roll-up of
approved vs current (the fund view of the Documents tab lists each asset's
instead); premiums compared with insurance expense; showing what changed
in an amended LPA beyond the field comparison. Tested: 45 Node checks
(every sample abstract against its PDF text, each type's mapping, rent
roll merge / replace, insurance gaps, IC variance, realized sale in the
engine, limits, deadlines, prompts) and 22 Playwright checks.

Scope as planned:

| Document | Connector tools | Applies to |
|---|---|---|
| Offering memo | `om_validate` / `om_show` | **New deal from OM**: name, address, SF, units, year built, asking price, in-place NOI, cap rate, occupancy, each with its source |
| Rent roll | `rentroll_validate` / `rentroll_show` | **Unit Roll**: preview new, changed and removed units, then replace or merge; SIC suggested from each business; lease dates, options and recoveries carried over |
| T-12 | `t12_validate` / `t12_show` | **T-12 vs underwriting**: income and each expense line in $ and $/SF beside the deal inputs, variances flagged; apply chosen lines (taxes, insurance, utilities, repairs, management, other income) |
| LOI | `loi_validate` / `loi_show` | **Deal terms**: price vs underwritten price, deposit, due diligence and closing periods, financing contingency; dates to critical dates |
| PSA | `cre_read_document` + `cre_search_text` (no PSA validator) | **Deal terms and critical dates**: price, deposits and when each goes hard, due diligence expiry, closing and extension notices, title and survey objection dates, estoppel and SNDA delivery, reps and warranties survival and cap, assignment, default remedies. The app's own PSA template is checked locally (every quote must be in the PDF) and shown as "not connector-validated" |
| Final IC memo | `cre_read_document` + `cre_search_text` (no IC memo validator; uses no free documents) | **As-approved baseline**: approval date and approvers, approved price and total cost, sources and uses, debt terms, business plan (capex, lease-up), projected IRR, multiple, cash-on-cash, hold, going-in and exit cap, key risks, and conditions of approval. Checked locally and shown as "not connector-validated" |
| Fund LPA and PPM (fund-level, not per asset; also uploadable from **New fund**) | `cre_read_document` + `cre_search_text` (no validator; uses no free documents) | **Fund investment limits**: each restriction with its clause and quote: single-asset and single-tenant limits, geography (state, metro, region), property type and non-core/development, leverage (fund and per-asset LTV, total borrowing), investment period and hold limits, other caps. Reviewed and applied one by one to become the fund's limits (phase L checks actual vs. limit). Also reads the **fund terms** for the New fund / Edit fund terms window: commitments, GP commitment, management fee and basis, preferred return, catch-up, promote tiers, investment period, term and extensions, subscription line, distribution policy; shown beside the form and applied field by field. Checked locally, "not connector-validated" |
| Insurance certificates (asset level; ACORD 25/28 or carrier certificates) | `cre_read_document` + `cre_search_text` (no validator; uses no free documents) | **Insurance on file**: for the owner's policies on each asset (property / all-risk, general liability, umbrella, flood, earthquake, wind, builder's risk, loss of rents) and each tenant's certificate (linked to its lease): insurer and rating, policy number, coverage type, limits and deductibles, effective and expiry dates, named and additional insureds, mortgagee / loss payee, waiver of subrogation. Checked against the tenant's lease requirements (phase B abstract) and, once phase F is built, the loan's insurance covenants; gaps and missing certificates flagged. Expiry dates go to critical dates (amber 60 days before, red when lapsed). Premiums can be compared with the asset's insurance expense. Checked locally, "not connector-validated" |
| Closing statement, acquisition (settlement statement / ALTA) | `cre_read_document` + `cre_search_text` (no validator; uses no free documents) | **Actual cost basis**: contract price, credits and prorations (rent, taxes, CAM, security deposits transferred, TI/LC and repair credits), closing costs by type (title, escrow, transfer tax, legal, lender fees), loan proceeds, and equity actually funded; closing date. Replaces the underwritten price/closing costs as the asset's actual basis (shown side by side, applied by choice). Checked locally, "not connector-validated" |
| Closing statement, disposition | same | **Realized sale**: sale price, credits and prorations, selling costs (commission, transfer tax, legal), loan payoff and prepayment, and net proceeds to equity; closing date. Marks the asset sold, records the actual exit in the cash flows, and fixes realized IRR and multiple (Portfolio Return, Sell / Hold). Checked locally, "not connector-validated" |

**LPA and PPM in New fund:** the New fund window (Fund Analysis) gets an
*Upload LPA / PPM* step. The files are stored with the fund; Claude reads
them (Review with Claude, as on the Documents tab), and the window shows each
term and limit with its clause and quote beside the form, to accept one by
one before the fund is created. Edit fund terms offers the same for an
existing fund (e.g. Model Fund I) or an amended LPA, showing what changed.

**IC memo in the app:**
- **Approved vs current:** for each asset, the IC-approved figures beside the
  current model (price, total cost, loan, equity, year-1 NOI, exit cap, IRR,
  multiple, cash-on-cash, hold), with variances. Shown in the asset's Details
  panel in the Asset Summary and as a fund-level roll-up on Portfolio Return.
  It is a reference snapshot: applying it does not change the model.
- **Conditions of approval:** a checklist per asset (e.g. "Phase I clean",
  "lender term sheet at 65% LTV or better"), each ticked off with who and when
  in the change log, and open items shown on the Documents tab.
- **Dates:** the approval date and any condition deadlines go to critical dates.

### Phase F: loan agreement to the Debt tab — built 11/23

**Built**: loan agreement and rate cap confirmation types on the Documents
tab (no database change: the table already allowed them); loan terms and
covenants applied to the Debt inputs, the actual loan amount in the engine,
the Debt tab's loan panel with covenant tests by year; executed caps in the
cash flows and the rate cap schedule ("executed", provider), checked
against the loan's cap requirement (strike, notional, rating, term,
maturity); upload of confirmations from the Debt tab; maturity, extension
notice, cap expiry and replacement deadlines in critical dates; fictional
loan agreements and cap confirmations for Airport Flex Park (clean) and
Route 9 Small Bay (BBB+ provider and short notional, flagged). Not yet:
loan insurance covenants in the insurance check; the index floor in the
engine (stored for reference); amortizing cap notionals. Tested: 27 Node
and 12 Playwright checks (all earlier suites still pass).

Scope as planned:

- Loan abstract (`loan_validate_abstract` / `loan_show_abstract`) compared with
  the Debt tab inputs: loan amount, index, spread and floor, term and extensions
  (conditions and fees), IO period and amortization, rate cap (strike, term,
  replacement), prepayment, reserves and holdbacks, covenants (DSCR, debt yield,
  LTV) with test dates and cure terms.
- Apply chosen fields, flag mismatches, and set the covenant tests to the loan's
  actual levels.
- Critical dates: maturity, extension notice windows, cap expiry, covenant test
  dates, reporting deadlines.
- **Rate cap confirmations** (added 11/22, user's request): upload the
  executed cap confirmation (the trade confirmation under the ISDA, with
  the counterparty) for each cap, the initial cap and each renewal, on the
  Debt tab's rate cap schedule (also listed on the Documents tab). Read with
  `cre_read_document` + `cre_search_text` (no connector validator; checked
  locally, "not connector-validated"; uses no free documents): counterparty
  (the institution that wrote the cap) and its rating, trade date,
  effective and termination dates, notional (and any amortizing schedule),
  index (e.g. 1-month Term SOFR or 30-day average SOFR), strike, premium
  and payment date, reset and payment dates, day count, calculation agent,
  and any assignment to the lender. Shown beside the schedule row and
  applied field by field: once applied, that cap row uses the executed
  terms (provider, strike, dates, notional, premium) instead of the modeled
  ones, marked "executed", with a link to the PDF page; renewals not yet
  bought stay modeled. Checks: strike, notional and term against the loan
  agreement's cap requirement (e.g. strike at or below the required level,
  notional at least the loan balance, term to maturity or the next
  extension), and the cap provider's rating against the loan's minimum
  counterparty rating; mismatches flagged. The cap's expiry and the
  replacement deadline go to critical dates. Made-up sample confirmations
  for Fund I's caps are added to the test documents.

### Phase G: appraisal to the Valuations tab — built 11/23

**Built**: the appraisal type (`appraisal_validate`, never `appraisal_show`);
Apply sets the quarter's mark (value, source appraisal, appraiser, cap
rate, note and document link, with a PDF page link on the Valuations tab),
warns inside the cost hold, shows which mark it replaces, and compares NOI
and cap rate with the underwriting and the value with the price. Fictional
appraisals: Airport Flex Park Q3 2026 ($7,650,000, 6.25%) and Route 9 Small
Bay Q2 2026 (inside the cost hold). No database change. Tested: 14 Node and
8 Playwright checks; earlier suites still pass.

Scope as planned:

- Appraisal abstract (`appraisal_validate` / `appraisal_show`): value, effective
  date, cap rate, NOI, approaches, appraiser.
- Apply it to the quarter's mark as source "appraisal", with appraiser, cap rate
  and a link to the PDF page. It warns when the quarter is inside the 6-month
  cost hold, where the value isn't used.
- Compares the appraisal's NOI and cap rate with the underwriting.

### Phase H: estoppels, CAM reconciliation, billing and rent delinquency

**Built 11/23.** Estoppel, CAM reconciliation and billing are document types on
the Documents tab with a **Check** panel (nothing to apply): the estoppel is
compared row by row with the lease abstract and the rent roll unit (expiration,
commencement, monthly rent on the estoppel date from the rent schedule,
deposit, renewal options, amendments, tenant and landlord defaults, prepaid
rent), and a difference shows as **⚠ Estoppel differs** on the lease card and
**⚠ estoppel** on the unit in the Unit Roll. CAM: recoverable = lease share ×
(expenses − management fee above the lease's cap) − base year amount, vs billed,
flagging a wrong share or a fee over the cap. Billing: billed base rent vs the
lease's rent for that month. Rent delinquency: **Upload aged report** (Yardi
aged receivables, CSV or Excel) on the Unit Roll tab, one per month-end, with
property and tenant codes mapped to assets and units (kept for later months);
asset and fund totals by bucket, % of monthly rent, trend, tenants with default
and cure terms from the lease and deposit cover, a red **$ late** badge on the
unit, a fund card on Portfolio Return, and collections from a tenant ledger vs
each asset's credit-loss assumption. Stored on the fund
(`funds[name].delinquency`). Also: the LPA and PPM upload has an **Assign to
fund** picker, and each LPA/PPM card can be moved to another fund (logged).
Samples: `docs/sample-yardi/` (three month-ends, ledger, income statement for
phase I) and the Desert Aero estoppel, Lakeshore 2025 CAM reconciliation and
Riverside billing in `docs/sample-deal-docs/deals/`.

**Follow-ups (user, 11/23; to scope with the user, not started):**
- *Workflow and reporting for H need improving.* Today an estoppel, CAM or
  billing issue shows as a badge on its document card (added in phase I),
  in the Check panel, and for estoppels on the lease card and unit. There is
  no fund-wide list of open issues, no way to mark one resolved, and no report.
- *Linking leases to tenants.* Leases link to rent roll units with **Edit
  tenant / units** or **Apply to rent roll**. The user found this hard to use.
  Idea on hold: suggest the unit whose tenant name matches ("Link to unit 104
  (Desert Aero Parts)?") and put a unit picker on the card.

- **Estoppel** (`estoppel_validate` / `estoppel_show`) compared with the lease
  abstract and the rent roll unit: rent, dates, deposit, options, defaults,
  amendments. Differences show as mismatch flags on the lease and the unit.
- **CAM reconciliation / billing** (`cam_validate`, `billing_validate`): billed
  share and amounts checked against each lease's terms (pro rata share, expense
  caps, management fee cap, base year, exclusions), showing recoverable vs
  billed and any under- or over-recovery.
- **Rent delinquency from Yardi** (added 11/22): the user's property
  accounting is in Yardi Voyager. Monthly upload of Yardi's aged
  delinquency (aged receivables) report as Excel or CSV; a one-time map of
  Yardi property and tenant codes to the app's assets and units, and of
  its columns, so real exports load the same way as the test files.
  - Arrears by tenant and charge type (rent, CAM, taxes, insurance, other)
    in aging buckets (user's choice, 11/22): current, 1–30, 31–60,
    61–90, 91–180 and over 180 days, with prepayments and credits. Each
    bucket shown in $ and as % of monthly rent, by tenant, asset and fund.
  - **Fund total** (user asked 11/22): a fund-level delinquency summary with
    the total $ owed across all assets, the total in each aging bucket, the
    total as % of the fund's monthly rent, the number of tenants
    delinquent, total net of security deposits held, and change vs. last
    month, with a click-through to each asset and tenant. Shown on the
    Unit Roll's Whole fund view and on Portfolio Return, and in the phase L
    reports (fund total in the internal performance report; the detail in
    the risk report).
  - A delinquency badge on each unit in the Unit Roll; delinquency as a %
    of monthly rent per asset and for the fund, and the month-to-month
    trend.
  - From the lease abstract: the default and cure terms (when the tenant can
    be put in default), and how much of the arrears the security deposit
    and any guarantor cover. A notes field per tenant for collection
    actions.
  - Actual collections compared with each asset's credit-loss assumption.
  - Feeds the tenant section of phase L's risk report. A direct Yardi
    connection (which needs Yardi's licensed interface) is not planned;
    the same export approach supplies phase I's monthly actuals from
    Yardi's income statement / GL.
- **Mock Yardi test data** (added 11/22): `docs/sample-yardi/` holds
  fictional exports in the layout of Yardi Voyager reports (generic
  columns, not a copy of Yardi's templates), marked as samples, for Model
  Fund I's assets with made-up property codes (e.g. mf1-02) and tenant
  codes (e.g. t0000102): an aged delinquency report for three consecutive
  months, a tenant ledger (charges, payments, credits) for a few tenants,
  and a monthly income statement per asset for phase I. Scenarios: most
  tenants current; a few 30 and 60 days late; one 91–180 days late and in
  default; one over 180 days (written off or in legal); a partial payment; a prepaid tenant with a credit balance; one
  tenant with disputed CAM charges; and one that catches up after a late
  month. Totals tie to the sample rent rolls.

## Phases I–K: performance tracking (after H)

Decided 11/22: three new phases, run in order after phase H
(E → F → G → H → I → J → K). They need phase E's IC memo and closing
statements for their baselines; J uses I's actuals and K rolls up I and J.
Scheduled (11/22): each starts as soon as the previous phase is complete,
following H.

### Phase I: asset business plan and budget vs. plan (added 11/22)

**Part 1 built 11/23.** New **Asset Business Plan** tab: revision 1 seeded from the
IC memo and closing model with the budget locked; edits and model changes
saved as new revisions (never overwriting), compared side by side; leasing
plan by unit, capital plan (spent vs budget), operating / financing / exit,
milestones (late flagged; open ones on Leases → Critical dates), KPIs vs
target, risks and recommendation. Actuals imported from a monthly income
statement for the whole fund; budget vs plan vs actual by month, quarter,
year to date and since closing, in $ and $/SF, amber / red flags with a
comment per variance; PDF per revision (with changes since the previous
one) and Excel; fund NOI vs budget card on Portfolio Return.
**Part 2 built 11/23:** asset photos (caption, date, order, cover) in the
private `asset-photos` bucket; a Google Maps location map (keyless embed
from the address, map or satellite, Open in Google Maps; coordinates can be
entered by hand; user chose this 11/23, with the Maps Embed API and a
site-restricted key as a later upgrade); a floor plan (uploaded image with unit boxes drawn by hand,
colored by lease status, or a schematic by SF); demising and combining
vacant units, which update the rent roll and the plan's boxes; actual NOI
(trailing 12 months of the imported actuals) shown as a cap rate on
Valuation and as a tile on Sell/Hold Analysis (display only; the model is
unchanged). Manual §7.31.

**TI spend by unit (user, 11/23; scheduled in phase T).** As the
value-add plan is carried out, record TI dollars actually spent against the
unit they were spent on. Each entry has a date, unit, amount, vendor or
description, and an optional invoice PDF. Three ways in (user, 11/23):
- **Manual:** add or edit a job (unit, category, budget, committed, status)
  and its invoices or payments by hand on the business plan.
- **Upload:** CSV or Excel job summaries and invoice detail, with columns
  matched like the other imports (property and unit mapped once, then kept).
  The format is the mock export below.
- **Yardi Construction Manager, auto-import (future):** when a Yardi
  connection is set up, jobs and invoices are pulled automatically on a
  schedule and matched to assets and units. Manual entries and uploads stay
  editable, and each row shows its source (manual, file, Yardi).

Mock data for Model Fund I (fictional, generic columns, not Yardi templates):
`docs/sample-yardi/construction-jobs-2026-10.csv` (11 jobs: TI by unit and
two capital projects, with budget, revisions, committed, invoiced, paid,
retainage and status) and `construction-invoices-2026-10.csv` (their
invoices), from `scripts/sample-yardi/generate.cjs`; totals in
`expected.json` → `construction`. Cases: Airport Flex unit 001 re-tenant
7.8% over budget; Ridgeway unit 014 34% over (red); jobs complete, in
progress and not started; a roof and a paving project not tied to a unit.

The business plan would show:
- for each unit in the leasing plan, TI spent vs. planned (TI/SF × SF), with
  the remaining balance and an overrun flag;
- the asset total vs. the TI/LC budget and the TI reserve or lender-funded
  TI draws, and spend vs. the budget's TI/LC line in budget vs. actual;
- each entry, logged and shown in the plan PDF and Excel export.
Later this could feed phase L's TI funding coverage heat map.

**A fuller sample plan (user, 11/23; scheduled: images in phase L, TI in phase T).** So
the Asset Business Plan can be seen fully filled in on the test data:
- **Mock TI actuals:** load the mock construction jobs and invoices above into
  Model Fund I when the sample portfolio or test scenario is loaded, so each
  sample asset's leasing plan shows TI spent vs. planned by unit, overruns
  flagged (Airport Flex unit 001 amber, Ridgeway unit 014 red), and the TI/LC
  line in budget vs. actual. **Phase T**, with TI spend by unit.
- **Mock images:** made-up pictures for the sample assets, never real photos
  of real buildings: a few drawn exterior and interior images per asset
  (captions, dates and a cover photo) and a drawn floor plan with the units
  already boxed and coloured by lease status. Shipped with the app as sample
  files (no database upload needed), marked as samples, and loaded with the
  sample portfolio; real assets keep using uploads. **Phase L**, so the
  report's page per asset shows a photo on the test data.

At closing, each asset gets a business plan for its whole hold, with a
budget (the financial side of the plan). The plan, the current budget and
actual results are then tracked against each other.

- **Business plan** (added 11/22, user's request), one per asset, seeded
  from the IC memo and closing underwriting:
  - *Thesis and strategy*: why the asset was bought (core-plus, value-add,
    lease-up, repositioning) and what must happen for it to work.
  - *Leasing plan*, unit by unit: renew or re-tenant, target rent vs.
    market, downtime, concessions, TI/LC, target tenant mix (from the Unit
    Roll and lease abstracts).
  - *Capital plan*: capex projects with scope, budget, timing and expected
    return (roof, HVAC, paving, docks, unit splits, ESG).
  - *Operating plan*: expense targets, recovery improvements, property
    management, tax appeals and insurance.
  - *Demising and combining units* (added 11/22, user's request): a plan
    item that splits a unit into smaller units (or combines units), entered
    once and reflected in both sections:
    - Capital plan: the demising project with its scope and cost
      (demising walls, separate HVAC, electrical and metering, doors, docks
      or grade-level doors, restrooms, fire and life safety, permits, soft
      costs, contingency), timing and the unit's downtime during the work.
    - Leasing and operating plan: the new units with their SF (and any
      area lost to corridors or walls), market rent per SF (small bays
      often lease higher), downtime, concessions and TI/LC for each, and
      lease-up dates; recalculated pro rata shares and recoveries; the
      operating effects (more meters, separately metered utilities passed
      to tenants, added management and leasing cost per unit, repairs).
    - Returns: the project's cost, added NOI, yield on cost and payback,
      and the effect on the asset's IRR and multiple.
    - In the model: the cash flow runs the original unit until the work
      starts, then downtime, then the new units from their lease-up dates.
      Until the work is done the new units are *planned* (shown that way on
      the Unit Roll and floor plan); once done, the user marks the split
      complete and the rent roll gets the new units (a new plan revision).
  - *Financing plan*: current loan, rate cap, covenants, refinance or recap
    (from the Debt tab and phase F).
  - *Exit plan*: target hold, exit timing and cap rate, sale or refinance
    triggers (from Sell / Hold).
  - *Milestones*: dated milestones with an owner and status (e.g. "lease
    Units 4 and 7 by Q3 2027", "roof by Q2"); due dates go to critical
    dates and late ones are flagged.
  - *KPIs*: NOI, occupancy, rent per SF, WALT, capex vs. budget and returns
    vs. underwriting, each with its target.
  - *Risks and mitigants*, and a hold / sell / refinance recommendation at
    each annual review.
- **Photos, map and floor plan** (added 11/22, user's request):
  - *Asset photos*: upload photos per asset (exterior, aerial, docks,
    interior, capex before/after), each with a caption, date and order;
    one marked as the cover photo. Stored in the private storage bucket;
    owners and editors upload, viewers see them.
  - *Location map*: a map of the asset from its address (Phase A asset
    locations, geocoded once and saved), with a pin, the street map around
    it, and optionally the fund's other assets nearby. Uses an open map
    source with its attribution; the map is saved as an image with each
    plan revision so the PDF does not depend on a live map.
  - *Floor plan*: upload the building's floor or site plan (image or PDF),
    then mark each unit on it (draw a box or outline and pick the unit);
    the app labels every unit with its number, size (SF), tenant and lease
    expiry, and colours it by status (leased, vacant, expiring within 12
    months, under renovation). Where no plan is uploaded, the app draws a
    simple schematic of the units sized by SF from the rent roll. Updates
    as the rent roll changes (a new plan revision).
  - Included in the business plan screen and its PDF (cover photo, photo
    page, map, floor plan with the unit table), and reused for the asset
    pages of phase L's performance report.
- **Revisions:** the plan at closing is **revision 1** and is never
  overwritten. While the asset is held, any change to the asset that
  affects the plan creates a **new revision** rather than editing the last
  one: a plan edit, an applied lease (phase C), a capex or budget change,
  a new or changed loan, a changed exit or hold, or the annual review. Each
  revision records who, when, what changed (a list of changes from the
  previous revision) and an optional note. Edits made in one sitting are
  saved together as one revision. Every revision stays readable and
  revisions can be compared side by side; the current revision is the one
  shown in the app and used for budget vs. plan, with revision 1 kept as
  the original baseline.
- **PDF export** (user's request): the business plan for any revision as a
  PDF: cover (asset, fund, revision number and date, author), summary,
  each section above, the budget, milestones and KPIs vs. target, and a
  "changes since the previous revision" page. Exported PDFs always match
  their revision. Excel export of the budget and milestones.

- **Lock the budget at closing:** snapshot the closing underwriting as the
  asset's budget, by year and month: rental income, recoveries, other income,
  vacancy and credit loss, each operating expense line, NOI, capex, TI/LC,
  debt service and cash flow. Leasing assumptions are included per unit
  (downtime, new rent, renewals). The IC-approved figures (phase E) can seed
  it. The locked budget never changes; a re-forecast is saved as a new
  version (e.g. "2027 budget", "Q2 reforecast") and is part of a new plan
  revision.
- **Actuals:** monthly or quarterly actuals by line, entered by hand or
  imported from Excel/CSV (a T-12 or GL export; the phase E T-12 reader can
  help map lines).
- **Reports:** plan vs. current budget vs. actual, by line for the month,
  quarter, year to date and since closing, in $ and $/SF with variances and
  %. Amber/red flags over a threshold, with a comment per variance.
  Leasing vs. plan (units leased, rents achieved, downtime vs. plan) and
  capex spent vs. plan.
- **Roll-up:** whole-fund view on Portfolio Return; feeds the Valuations
  tab (NOI used in marks) and Sell / Hold (current vs. plan returns).
- **Exports:** Excel and a printable asset-management report.
- Every change logged; owners/editors edit, viewers read.

### Phase J: underwritten vs. actual performance (added 11/22)

**Built 11/23** (manual §7.32). The baseline is frozen on click (Asset Summary
→ Details), stored as `inputs.uwBaseline`; occupancy by year is the model's
except the current year (rent roll today); capital and debt service are from
the model because the income statement import has no such lines.

Builds on phase I. Phase I tracks the operating budget line by line; this
tracks the deal against what was underwritten to buy it.

- **Underwritten baseline:** the acquisition underwriting (IC-approved
  where there is an IC memo, else the model as of closing), frozen per asset:
  price and total cost, loan terms, year-by-year NOI, occupancy and leasing,
  capex, cash flow, exit cap and value, and returns (levered and unlevered
  IRR, equity multiple, cash-on-cash by year, DSCR and debt yield).
- **Actual and projected:** actual results to date (from phase I's actuals,
  the rent roll and the Debt tab) joined to the current model for the
  remaining hold, giving "actual + projected" returns, with the latest
  valuation mark from the Valuations tab for value to date.
- **Comparison:** underwritten vs. actual by year (NOI, occupancy, rent per
  SF, capex, cash flow, cash-on-cash, DSCR) and for returns (IRR, multiple,
  value, exit cap), with variances.
- **Attribution:** splits the gap in returns into its causes: rent and
  leasing, expenses, capex, financing (rate, proceeds), timing, and exit cap
  or value.
- **Views:** per asset (Asset Summary Details) and whole fund (Portfolio
  Return), with a table of assets ranked by return shortfall or outperformance.
  Excel export and the printable asset-management report.

### Phase K: fund-level plan vs. actual (added 11/22)

**Built 11/23 (window 2).** See the status table and manual §7.33. Deferred: a planned NAV path and leverage plan vs. actual (with phase S, Fund Debt).

**Also in K (user, 11/23): Sell/Hold hold-period impact.** On Sell/Hold
Analysis, a "change the hold to X years" control per asset and for all
assets at once, with a before / after table for the fund: net LP IRR,
TVPI, DPI, GP promote, and a flag when a sale would fall past the fund's
term or extensions.

The fund's own plan (from the fund model at launch or final close) tracked
against what the fund actually does, using phases I and J for each asset.

- **Fund plan, frozen:** commitments and capital call schedule, deployment
  pace (assets and equity by quarter), target asset count and mix, leverage,
  fund NOI and cash yield by year, distributions, fees and expenses, exits
  and timing, and target net and gross returns (IRR, TVPI, DPI, RVPI,
  multiple), plus the GP promote / waterfall. Re-forecasts are saved as new
  versions; the original stays.
- **Actuals:** capital called and distributed to date, assets acquired
  (when, price, equity), fees and fund expenses, the latest marks
  (Valuations tab), and each asset's actual + projected cash flows (phase J).
- **Comparison:** plan vs. actual by quarter and since inception: capital
  deployed vs. plan, called vs. plan, distributions and DPI, NAV, fund NOI
  and yield, leverage, and projected net/gross IRR and multiple vs. target,
  with the GP promote under each.
- **Attribution:** the gap to target returns split by asset (which assets
  are adding or costing return) and by cause (deployment pace and timing,
  pricing, operations, financing, exits, fees).
- **Views:** a fund dashboard on Portfolio Return (or a new Fund Plan tab),
  charts of plan vs. actual over time, Excel export and a printable
  quarterly fund report suitable for LP updates.

## Phase L: performance and risk reporting (added 11/22, revised 11/22)

**Also in L (user, 11/23): Asset Return additions.**
- **GP ROE** at the bottom of the LP / GP waterfall summary: GP profit ÷ GP
  equity invested, i.e. (GP distributions − GP equity) ÷ GP equity (total,
  not annualised; the GP IRR already shows the annual rate).
- **Relabel "GP Promote" to "GP profit"**, sub-line "GP upside above
  capital returned" = GP distributions − GP equity invested; and add a
  **GP promote** row, sub-line "GP upside above its pro-rata share" = GP
  distributions − (GP share of equity × total distributions) (user, 11/23).
  Example: GP 10% of equity ($1.0M), deal distributes $20M, GP receives
  $2.6M → GP profit $1.6M, GP promote $0.6M.
- **Projected fee revenue** section: the firm's fee income from the asset
  over the hold, by year and in total: property management fee (the PM fee,
  % of revenue) and construction management fee (the CM fee, % of price),
  with a total and its present value. The asset management fee is the
  fund's management fee (one fund-level fee, not per-asset fees; user,
  11/23), so it is not repeated per asset here; it is on Fund Return and
  GP Economics. Promote is shown separately below, never in the fee
  revenue total (user, 11/23). Excel export.

**Also in L (user, 11/23): the full Asset Business Plan PDF.** The
business plan's PDF button prints the whole plan in one file: everything it
has today (plan, KPIs, leasing / capital / operating / financing / exit,
milestones, risks, budget, budget vs. actual, changes since the previous
revision) plus the cover photo and a page of captioned photos, the floor
plan with units coloured by lease status (or the schematic), the location
(address, coordinates and a Google Maps link; no map image, since the
keyless map can't be printed), actual NOI, and underwritten vs. actual
(phase J: returns, IRR gap by cause, by-year table).

**Also in L (user, 11/23): mock images for the sample assets** (drawn
exterior / interior photos with captions, dates and a cover, and a drawn
floor plan with units boxed), shipped as sample files and loaded with the
sample portfolio, so each asset's report page shows a photo; see phase I
"A fuller sample plan".

Investor administration (investor records, commitments, capital accounts,
call and distribution notices, statements and the investor portal) stays in
the user's CRM and investor portal (Juniper); the app does not duplicate it.
Phase L produces reports from the app's own figures, built on phases D and
I–K.

- **Quarterly performance report**, in two versions from the same figures:
  - *Shareable*: suitable to post to the investor portal or send to
    investors: fund summary, net and gross returns (IRR, TVPI, DPI, multiple)
    since inception and for the quarter, NAV and its movement, capital
    called and distributed, portfolio table, one page per asset (photo or
    map, business plan status, occupancy, leasing, NOI vs. plan, valuation),
    plan vs. actual from phase K, debt summary, and an editable letter
    drafted for the user.
  - *Internal*: the same plus underwritten vs. actual by asset (phase J),
    budget variances with comments (phase I) and notes the user marks
    internal.
  - PDF and Excel; each report saved as an issued version (who, when),
    figures frozen once issued. The app never sends anything; the user
    uploads to Juniper.
- **Fund limits, actual vs. limit** (added 11/22): the investment limits
  applied from the fund's LPA / operating agreement and PPM (phase E), plus
  any internal limits the user adds, each shown with its source (document,
  clause and quote), the actual figure, headroom and status (within, near
  at 90% of the limit, breached). Covers every limit the documents set:
  geography, industry, single asset and tenant, property type, leverage,
  investment period and others. A **pre-acquisition check** shows whether a
  deal in the pipeline would breach a limit if bought. Included in the risk
  report and summarised in the internal performance report.
- **Risk report (internal only)**, watermarked "Internal — not for
  distribution", never included in the shareable report:
  - *Environmental and climate* (added 11/23, user): per asset, Phase I /
    Phase II reports and findings (recognized environmental conditions,
    remediation, no-further-action letters), tenants' hazardous-material
    use from leases and estoppels, FEMA flood zone, wildfire and extreme
    heat exposure; documents uploaded per asset (as on the Leases tab);
    fund roll-up and flags for open items.
  - *Leasing*: lease expirations by year (% of SF and rent) by asset and
    fund, near-term rollover, renewal and termination options, mark to
    market, vacancy and downtime vs. plan.
  - *Tenants*: largest tenants by rent and SF, credit (ratings, scores and
    financials from phase D), personal guaranties, defaults and arrears.
  - *Industry (SIC) concentration*, at **both levels**: for each asset
    (share of the asset's rent and SF by SIC code and 2-digit industry
    group, building on the Unit Roll's industry mix) and for the fund
    (rolled up across all assets, weighted by rent, SF and NOI). Limits at each
    level (from the LPA/PPM or set by the user) (e.g. no industry above 40% of an asset's rent or
    20% of fund rent), breaches flagged, and change vs. last quarter.
  - *Lease risk flags* (phase D): relocation, termination rights, uncapped
    expenses, environmental duties, exclusives.
  - *Insurance* (added 11/22): expired or expiring certificates, missing
    tenant certificates, and coverage below lease or loan requirements.
  - *Debt*: maturities and extension dates, covenant cushions (DSCR, debt
    yield, LTV) vs. tests, floating-rate exposure and rate cap expiries,
    refinance risk at current rates.
  - *Debt concentration by lender* (added 11/22, user's request): fund
    debt grouped by lender (the loan's issuer: the deal's Lender field,
    and the lender named in the loan agreement once phase F reads it):
    outstanding balance and % of total fund debt, number of loans and
    assets, weighted rate and spread, maturities and extension dates by
    lender (the refinancing that falls on one lender in one year), any
    recourse or guaranty to each lender, and cross-default or
    cross-collateral links. Limits from the LPA/PPM or set by the user
    (e.g. no lender over 35% of fund debt), with breaches flagged, change
    vs. last quarter, and a concentration index (HHI) across lenders.
  - *Rate cap counterparty exposure* (added 11/22, user's request): every
    cap in force grouped by the institution that wrote it (the Debt tab's
    Provider, and the counterparty from the executed confirmation once
    phase F reads it): notional and % of total capped notional, number of
    caps and assets, strike and expiry, and the **exposure**: the cap's
    current market value (what the fund would lose if that counterparty
    failed), from the cap pricer on today's curve, rising as SOFR nears or
    passes the strike. Shows each counterparty's rating against the loans'
    minimum counterparty rating (from phase F: a downgrade below it usually
    requires replacing the cap), caps expiring in the next 12 months by
    counterparty, and caps with no provider entered. Limits (e.g. no
    counterparty over 50% of capped notional or of total cap value) with
    breaches flagged, and an HHI across counterparties.
  - *Geographic concentration* (added 11/22), at the **fund level** (each
    asset sits in one place, so it is a fund measure): exposure by state, metro
    area (MSA), city and submarket, as % of fund value (NAV), equity, NOI,
    rent, SF and asset count, using each asset's address (Phase A asset
    locations; ZIP mapped to its MSA). Limits from the LPA/PPM, or set by
    the user (e.g. no more than 30% of NAV in one state or 25% in one metro) with breaches flagged,
    change vs. last quarter, and a map of the assets sized by value. Also
    shows lease rollover and debt maturities by state and metro, so
    clusters of risk in one market stand out.
  - *Valuation and market*: marks vs. cost and underwriting, cap rate
    sensitivity.
  - *TI funding coverage* (added 11/22, user's request): whether each asset
    can fund its coming TI/LC, quarter by quarter, and from what:
    - *Need*: TI and leasing commissions due each quarter for the next 8
      quarters (from the leasing plan, applied leases and the rent roll).
    - *1. Loan TI facility*: the facility left (the model's TI reserve /
      lender holdback today; the loan's actual draw conditions once phase F
      reads the loan agreement) and whether the asset passes the draw test
      that quarter (e.g. DSCR at or above the minimum, plus debt yield or
      occupancy where the loan requires them), with the headroom: how far
      NOI could fall before draws stop.
    - *2. Asset cash flow*: cash left after debt service and required
      reserves.
    - *3. Fund subscription line*: available only while the line is active
      (within its term) and has capacity (size less drawn), within its
      maximum days outstanding, shared across all assets that quarter.
    - *4. Capital call*: whatever is left.
    - **Heat map**: assets down the side, quarters across, each cell
      coloured by how its TI is covered: green (facility, test passed),
      light green (asset cash flow), amber (needs the sub line), red (needs
      a capital call, or the draw test fails), grey (no TI due). Hovering
      shows the need, each source and the shortfall. A fund total row shows
      the capital call needed per quarter.
    - **Test data for Model Fund I** (user's request, 11/22): Fund I's
      sample loans don't have TI facilities yet (the TI reserve is off on
      every deal), so phase L adds made-up ones, like the earlier SIC and
      loan-sizing test data: each asset gets a TI/LC facility on its loan
      (a $/SF holdback, some larger and some none), a draw test (DSCR
      minimum 1.10x–1.25x, a few with a debt yield test), and quarterly TI/LC
      needs from its expiring leases. The mix is set so the heat map shows
      every colour: most assets covered by their facility; two covered by
      their own cash flow; two that need the sub line; one that fails its
      draw test in a later quarter; and one quarter where the sub line is
      full or has expired and a capital call is needed. Fund I's existing
      sub line terms are used as they are. The same update gives Fund I's
      loans made-up lenders (several assets per lender, one lender over a
      35% limit) and made-up cap providers (one provider writing most caps,
      one asset with none entered), so the debt and cap counterparty
      concentration sections show breaches to test. Added through a one-time,
      logged workspace update to the Model Fund I sample data (flag
      "tiFacility-v1"), and as Node test fixtures.
    - **Actions** (modeling only, saved as a phase M-style scenario, never
      changing actual data): postpone a TI to a later quarter, cut a TI or
      LC budget line, or plan a capital call; the heat map updates to show
      the effect, and the chosen actions can be carried into the business
      plan (a new revision) by the user.
  - *Execution*: budget and capex variances (phase I), assets behind
    underwriting (phase J), fund plan gaps (phase K).
  - *Stress tests*: fund and asset results under rent, vacancy, exit cap
    and interest rate shocks, with covenant breaches flagged.
  - *Watch list*: assets ranked by risk score with the reasons, and a
    comment per item.
  - Shown on a Reports tab (owners and editors; viewers do not see the
    risk report), with PDF and Excel, saved as issued versions.

## Phase M: fund impact modeling (added 11/22)

**Also in M (user, 11/23):**
- **Deal Screener: choose the fund** the asset would be held in, and see the
  impact of acquiring it on that fund: projected gross and net IRR and
  multiple before / after, dry powder used, concentration (tenant,
  industry, location), and any LPA limit it would breach.
- **Deal Screener lists pipeline assets only**, never owned assets; owned
  assets appear only in the Asset Management tabs.

Model what adding a new asset would do to a fund before buying it, without
changing the fund.

- **Add a candidate:** pick a fund and add one or more candidate assets:
  from a saved or pipeline deal, from Deal Screener, or from an OM read in
  phase E. Each candidate has its price, closing date, equity and loan,
  business plan and exit, using the same underwriting as any deal. Nothing
  is added to the fund until the user chooses **Add to fund**.
- **Pipeline tab** (added 11/23, user's request; Acquisitions group, before
  Deal Screener and Fund Impact): every deal being watched, one row each:
  - *Fields:* name, address and market, SF, asking price, $/SF, cap rate or
    NOI, broker or source, date added, owner, stage, next step and date,
    target fund, notes, and a link to its OM on the Documents tab.
  - *Stages:* Watching → Screening → LOI → Under contract (PSA) → Closed,
    plus Passed / Lost with a reason.
  - *Adding deals:* entered by hand, or uploaded from **CoStar** exports or
    an **internal spreadsheet** (CSV or Excel). Columns are matched like the
    Sales Comps import, the map is remembered per source, and a blank
    template can be downloaded. A deal can also come from an OM read on the
    Documents tab. Re-uploads update matching deals (by name and address)
    instead of duplicating them.
  - *Actions:* **Screen** (opens it in Deal Screener with its inputs filled),
    **Send to Fund Impact** (adds it as a candidate) and **Convert to asset**
    once closed.
  - *Views:* filter by stage, fund, market or owner; totals by stage (count,
    SF, value); Excel export. The pipeline report's top 10 comes from this
    list. Every change is logged.
- **Pipeline assets in Deal Screener** (added 11/22, user's request): the
  Deal Screener has a **Model in fund** picker listing the fund's pipeline
  assets (acquisition date after today) and any saved deals not yet in a
  fund. Picking one loads its inputs into the screener as a candidate copy,
  so price, NOI, loan, cap or closing date can be changed for the scenario
  without changing the pipeline deal itself (an explicit **Save to deal**
  writes the changes back, logged). The fund impact view then shows the
  fund with vs. without that asset. Because the app already counts
  pipeline assets in fund figures, the comparison lets the user choose the
  base: **owned assets only**, or **owned plus the other pipeline assets**
  (the default), and the candidate is always left out of the "without"
  side. Several pipeline assets can be picked at once to see their
  combined effect and each one's share of it.
- **Fund with vs. without:** side by side for the fund as it is, the fund
  with the candidate(s), and the difference:
  - Returns: net and gross IRR, TVPI, DPI, equity multiple, cash-on-cash by
    year, GP promote and LP net (through the fund waterfall).
  - Capital: equity required, capital calls by quarter, dry powder left,
    deployment pace vs. the fund plan (phase K), subscription line use.
  - Income and value: fund NOI and cash yield by year, NAV, leverage (fund
    LTV, DSCR, debt yield), debt maturities.
  - Portfolio mix: industry (SIC), geographic and tenant concentration, WALT
    and lease rollover, all before and after.
  - Limits: every fund limit from the LPA/PPM and internal limits (phase L),
    actual before and after, with any breach the candidate would cause.
- **Pipeline report** (added 11/22, user's request): a summary of the
  fund's pipeline, exported as PDF and Excel and saved as dated versions:
  - *Pipeline status* fields on each pipeline deal: stage (screening, LOI,
    PSA signed, in due diligence, closing), probability of closing,
    expected close date, seller and broker, and a short note.
  - *Summary*: number of deals and total price, SF, equity and debt
    needed, by stage and probability-weighted; expected closings by
    quarter against the fund's dry powder and sub line capacity (is there
    enough capital, and when); the combined effect of the whole pipeline on
    fund returns, mix and limits (phase M's fund impact, owned assets as
    the base), and any LPA/PPM limit the pipeline would breach.
  - *Top 10 assets*, ranked by price by default (or by fund IRR impact,
    deal IRR, equity required or expected close; the user chooses): asset,
    market, SF, price and $/SF, going-in and exit cap, deal IRR, equity
    multiple and cash-on-cash, equity required, stage, probability and
    expected close, the change it makes to fund net IRR and multiple, and
    limit flags. A one-paragraph summary for each, with the key risks.
  - The rest of the pipeline listed in a short table after the top 10.
- **Compare candidates:** several candidates against each other and in
  combination, ranked by their effect on fund net IRR and multiple.
- **Break-even pricing:** the highest price at which the candidate still
  meets a target (e.g. fund net IRR stays at or above the fund plan, or no
  limit is breached).
- **Sensitivity:** fund IRR impact across the candidate's price, exit cap
  and rent growth, and its timing (closing quarter).
- **Modeling only (user confirmed 11/22):** scenarios never change actual
  data: deals, fund terms, rent rolls, valuations, actuals and reports stay
  as they are. Scenarios are stored separately (their own table), work on a
  copy of the fund, and are labelled "Scenario — not actual" on screen and
  in every export. Adding a candidate to the fund for real is a separate,
  deliberate step (Add to fund, which creates a normal deal and is logged),
  never a side effect of saving a scenario.
- **Named, saved, versioned:** each scenario has a name (e.g. "Q1 2027:
  Reno + Boise"), the fund, the candidates and their inputs, who saved it
  and when. A saved version is **frozen**: its inputs, results and reports
  are never overwritten. Any change saves a **new version** (v1, v2, …) with
  an optional note on what changed; earlier versions stay readable, can be
  compared side by side, and can be copied as the start of a new scenario.
  Results are stored with the version, so they don't shift later when the
  fund's actuals change; a "re-run on today's fund" creates a new version.
- **Reports for each scenario version:** Excel (inputs, fund with vs.
  without by year, returns, capital, mix, limits, sensitivity, break-even)
  and PDF (a summary page for the IC memo plus the detail pages), both
  stamped with the scenario name, version, date, author and "Scenario — not
  actual". An exported report always matches its version.
- Reuses phase L's pre-acquisition limit check.
- **Deal Screener stays a tab** (11/23; reverses the 11/22 decision to fold it
  into phase M and retire it). The candidate screen still offers two ways
  to add a candidate: **Deal Screener** inputs (price, closing costs, year-1
  NOI and growth, hold, exit cap, loan, SOFR and spread, fees, with the
  forward curve) or **Full Underwrite** (a full rent-roll deal), and a
  screened candidate can later be converted to a full deal. The Deal
  Screener tab itself is not retired and stays first under Acquisitions
  after Pipeline.

## Phase N: Fund Summary (added 11/23, after M)

**Built 11/23 (window 3).** See manual §7.38.

**Also in N (user, 11/23):**
- **All key terms** from the LPA / PPM already in the app: fund type,
  commitments and GP commitment, pref, catch-up and promote tiers,
  management fee and basis, investment period, term and extensions,
  distribution policy, investment limits, the sub line's main terms, and
  key-person / removal clauses where the LPA has them.
- **Legal entities:** the fund, GP, manager and each asset's property-owning
  company: state, formation date, EIN (last 4 digits only), registered
  agent, annual-report due date (on the critical-dates list) and the asset
  it owns; a simple ownership chart drawn from those links (fund → asset
  companies; GP / manager).
- **Uploads:** legal org charts, formation documents, operating agreements,
  good-standing certificates and the like (as on the Leases tab).
- **Exports:** a one-page fund fact sheet (PDF) and Excel.

A new **Fund Summary** tab: one page of key facts about the selected fund.

- **Key dates** (user): launch date, final close date, investment period
  end; suggested: end of term and the outside date with extensions, time
  left in the investment period.
- **Key terms** (user): commitments (LP / GP), management fee and basis,
  preferred return, catch-up, promote tiers, term and extensions,
  subscription line, distribution policy.
- **Capital** (user): raised (commitments), deployed (capital called and
  invested in assets) and available (dry powder); suggested: % called,
  dry powder after reserves, sub line drawn vs capacity.
- Not repeated here (user, 11/23): performance (Valuations, Portfolio
  Return), the portfolio snapshot (Asset Summary) and upcoming dates
  (Leases → Critical dates); the page links to those tabs instead.
- Kept (not shown elsewhere yet): end of term and outside date with
  extensions; % of commitments called; sub line drawn vs capacity.
- **Exports** (user confirmed 11/23): the summary as a one-page PDF and as
  Excel.

## Phase O: asset and fund setup workflow (added 11/23, after N)

**Built 11/23 (window 3).** See manual §7.39.

The left inputs panel is always open today, with a tab per open deal. The
user found this clunky. Instead:

- Four buttons in the header: **New asset**, **Edit asset**, **New fund**,
  **Edit fund**. Edit asset and Edit fund pick from the existing assets and
  funds.
- The asset inputs panel opens only from New asset or Edit asset, as a
  slide-over with **Done**. The result tabs use the full page width
  otherwise. The asset picker above the tabs still chooses which asset the
  tabs show.
- New fund and Edit fund open the fund terms editor (as today from
  Portfolio Return). New fund keeps the LPA/PPM upload.
- Assets are never deleted from this panel (the ✕ on the deal tabs was
  removed in phase H). Taking an asset out of a fund stays on Portfolio Return.
- Tests: open, edit and close the panel; a new asset appears in the picker
  and the fund; nothing opens the panel by itself; earlier suites still pass.

## App name and layout (decided 11/23, built with phase I part 2)

**Name:** **Baywise**, tagline *Industrial Real Estate Management (renamed from "Industrial Real Estate Management", user 11/23)*
(internal use only; checked 11/23 that no real-estate or fund software uses
the name). Shown in the header, the browser tab ("Baywise · Industrial Fund &
Asset Management"), report covers, footers and export titles, the manual and
the README. The repository name and site URL stay as they are.

**Tab bar:** grouped, with a small header over each group:

| Group | Tabs (left to right) | Later additions |
|---|---|---|
| **Acquisitions** | Deal Screener | Pipeline (M) first, Fund Impact (M) last |
| **Dispositions** | (none yet) | Assets for Sale · Offers · Track Record · Documents (P) |
| **Asset Management** | Asset Business Plan · Asset Summary · Unit Roll · Leases · Valuation · Sales Comps · Debt · Cash Flow · Asset Return · Return Sensitivity · Sell/Hold Analysis | Leasing (R), right after Leases |
| **Property Management** | (none yet) | Property Taxes · Insurance · Property Condition · Service Contracts (T) |
| **Portfolio Management** | Fund Return · Stress Testing | Fund Summary (N) first, Fund Plan (K, its own tab) second, Fund Debt (S) after Fund Return |
| **Market** | (none yet) | Market Data (U) |
| **Library** | Documents | Reports (L) |

Group order (user, 11/23): Acquisitions · Dispositions · Asset Management ·
Property Management · Portfolio Management · Market · Library. A header
shows only once its group has tabs. Sales Comps stays in Asset Management;
rent comps live on the Leasing tab. (11/24: Sales Comps moved to
Acquisitions → Research, see "Research tab" below.) The live SOFR panel moves from the top of
the page to the top of the Debt tab (user, 11/23; built with phase I part 2).
Tab names keep "Fund" (Fund Return, Fund Summary, Fund Plan,
Fund Impact); only the group header says Portfolio Management.

**Fund type tag** (user, 11/23; a label only, no change to any
calculation): each fund is tagged **Fund**, **Separate Account** or **Joint
Venture**. The tag is chosen in New fund and editable in the fund's terms
(`funds[name].type`), and existing funds default to Fund. It shows as a
small badge next to the fund's name in the fund pickers, Asset Summary, Fund
Return, Valuation and report covers. Fund lists can be filtered by it. The
header strip shows consolidated figures only, with no split by type (user,
11/23).

**Renames:** Sensitivity → Return Sensitivity; Sell / Hold → Sell/Hold
Analysis; Valuations → Valuation; Portfolio Return → Fund Return; Return
Stress Testing → Stress Testing (everywhere the user sees them).

**Fund figures move to Fund Return:** fund NAV by quarter, gross and net LP
interim returns, and the fund totals of quarter-over-quarter value change.
Asset marks, the appraisal schedule, asset NAV and interim returns, and
mark editing stay on Valuation; its PDF stays there, linked from Fund Return.

**Deal Screener is not retired** (reverses the 11/22 phase M decision): it
stays a standalone quick screen in Acquisitions with **Send to Fund
Impact**; Fund Impact can also add quick-screen candidates itself.

**Header strip:** the six per-asset chips (IRR, multiple, CoC, cap rate,
DSCR, equity) are removed; their red warnings move to Asset Return (IRR <
14%, multiple < 2.0x, year-1 CoC < 7%, DSCR < 1.25x, with the threshold on
hover). In their place, firm-wide figures, the same on every tab, each with
its definition on hover:

| Figure | Definition |
|---|---|
| **AUM** | Sum of each owned asset's latest fair value (Valuation mark on or before today); purchase price while in the 6-month cost hold or with no mark |
| **Square feet** | Total SF of owned assets |
| **Assets** | Owned assets, "across N funds" |
| **Tenants** | Occupied units on the rent rolls, each tenant counted once per asset |
| **Occupancy** | Leased SF ÷ total SF |

Scope: every fund in the workspace, owned assets only (acquired by today;
not sold; no pipeline, Deal Screener or unassigned deals). No committed
capital figure.

## Phase P: Dispositions (added 11/23, after O)

A **Dispositions** group, right after Acquisitions, with four tabs. It covers
whole and partial sales (selected units or buildings), and uses the work
already built: Sell/Hold Analysis (the decision to sell), Sales Comps,
valuation marks, the disposition closing statement (realized price and
proceeds in the model) and the fund waterfall.

- **Assets for Sale:** every sale in progress, one row each.
  - *What's sold:* the whole asset, or chosen units or buildings with
    their SF and rent roll. For a partial sale, the rest of the asset is
    re-modeled without them.
  - *Why and target:* reason (business plan complete, hold reached, fund
    term, opportunistic), target price, cap and $/SF, and target close date.
    A sale can be started from Sell/Hold Analysis.
  - *Stage:* Preparing → Marketing → Offers → Under contract → Closed, plus
    Withdrawn with a reason.
  - *Broker:* BOVs side by side (price, cap, fee), the broker chosen, and
    the listing agreement (fee, term, exclusions).
  - *Marketing:* CAs signed, tours, and the call-for-offers date.
  - *Under contract:* PSA date, deposits and hard dates, and due diligence
    and closing deadlines (also on Critical dates). Price changes and
    credits are logged.
  - *Closing:* the closing statement's price, costs, loan payoff and net
    proceeds, with the distribution to LPs and GP through the fund
    waterfall.
  - *Documents:* an upload area on each sale, as on the Leases tab: BOVs,
    listing agreement, offering memo, marketing materials, PSA and
    amendments, estoppels and the closing statement. Each can be reviewed
    with Claude, checked and applied.
  - *Exports:* Excel and PDF of every active sale (stage, target, broker,
    key dates, and each sale's offers side by side with net proceeds), for
    one sale or all.
- **Offers:** every offer received, across all sales.
  - Buyer, buyer type and broker; date and round (initial, best and final);
    price, $/SF and cap; deposit; due diligence and closing days; financing
    contingency; notes.
  - Net proceeds after costs and loan payoff for each offer, compared side
    by side per sale; one offer can be marked selected.
  - A buyer's earlier offers on other assets show with them.
  - Documents: an upload area on each offer for its LOI or offer letter.
    Its terms can be read in to fill the offer.
- **Track Record:** every closed sale, with fund and firm totals.
  - Purchase vs. sale price and date, hold period, realized IRR, multiple
    and profit, each against the acquisition underwriting and the last
    valuation mark. For partial sales, the figures cover the part sold.
  - Documents: an upload area on each closed sale for its final closing
    statement, post-closing true-ups and distribution notice.
  - Exports: Excel and PDF, by fund and firm-wide.
- **Documents:** every disposition document across all sales, filterable by
  asset, sale and type. It is the same store as Library → Documents (each
  file kept once).

Needs new document types (BOV, listing agreement, offer letter, post-closing
true-up, distribution notice) added to the `deal_documents` check
constraint. Prepare that SQL and have the user apply it before the phase P
build starts, so the overnight run needs no approvals.

## Phase Q: workspace storage (added 11/23, after O; attended)

Today the whole workspace (deals, funds, valuations, comps, the change log,
business plans, actuals) is saved as one JSON record. As data grows
(photos, actuals, pipeline, offers) and more people edit, this gets slower
and two people saving at once can overwrite each other. This phase:
- moves deals, funds, valuations and the change log into their own tables
  (`deals`, `funds`, `valuations`, `audit_log` already exists), each row
  saved on its own, with the same workspace-member access rules;
- saves per row with a version check, so concurrent edits to different
  assets never clash, and an edit to the same asset asks the second person
  to reload instead of overwriting;
- loads only what a tab needs where that helps;
- keeps the app's behaviour and numbers identical; the regression check
  and every test suite must pass unchanged.
Run with the user present, at a time they choose, not overnight. It needs
several database changes, and it migrates the live workspace:
1. back up the workspace record;
2. migrate;
3. compare every deal's inputs and results before and after;
4. keep the old record as a fallback until the user is satisfied.

## Phase R: Leasing tab (added 11/23)

One **Leasing** tab in Asset Management, right after Leases (one asset,
with a whole-fund view):
Two sections (user, 11/23): **Leasing Pipeline** (leasing prospects, not the
deal Pipeline of phase M) and **Rent Comps**.
- **Leasing Pipeline:** prospects by unit, with source and broker. Stages: Inquiry →
  Tour → Proposal → LOI → Lease out → Signed, plus Lost with a reason. It
  also covers renewal negotiations, lease approval memos and broker
  reports, and compares downtime and achieved rent with the business plan's
  leasing targets.
- **Rent Comps:** lease comps entered by hand or uploaded (CoStar or an
  internal spreadsheet, columns matched like Sales Comps), with filters,
  asking and achieved rent vs. the comps, and a way to set a unit's market
  rent from them.
- **Uploads:** each prospect or deal (proposals, LOIs, lease drafts,
  approval memos, broker reports) and the rent comps section.
- **Exports:** Excel and PDF.

## Phase S: Fund Debt tab (added 11/23)

A **Fund Debt** tab in Portfolio Management, after Fund Return. The Debt tab
in Asset Management stays for one asset's loan. Fund Debt shows every loan
in the fund:
- a maturity ladder;
- extension tests and a refinance planner;
- total rate exposure (floating, capped, fixed) and cap expiries;
- lender concentration;
- quarterly **covenant compliance certificates** for lenders (Excel and
  PDF).

## Phase T: Property Management group (added 11/23)

**Also in T (user, 11/23): TI spend by unit and mock TI actuals**, built
together with the Yardi Construction Manager link: TI jobs and invoices by
unit (manual, CSV / Excel upload, Yardi later), spent vs. planned on the
business plan's leasing plan with overrun flags, and the mock construction
files loaded into Model Fund I; see phase I "TI spend by unit" and "A
fuller sample plan".

A **Property Management** header after Asset Management, with four tabs.
Each tab shows one asset, with a whole-fund view, uploads in each section
(as on the Leases tab) and an Excel export:
- **Property Taxes:** parcels, assessed values, bills and due dates (on
  Critical dates), appeals (filed, hearing, outcome, savings), tax vs.
  budget.
- **Insurance:** policies by type, carrier, limits, premium and renewal date
  (on Critical dates), and a claims log (date, cause, amount, status,
  recovery). Builds on the insurance certificates already on Documents.
- **Property Condition:** PCA, Phase I/II and zoning reports as document
  types. Their findings become items with cost, urgency and status, which
  can be added to the business plan's capital plan.
- **Service Contracts:** vendor contracts (landscaping, HVAC, roofing…),
  with term, cost and renewal date.
- **Yardi Construction Manager:** condition projects and service contracts
  link to their jobs, contracts and invoices. For now this works by
  CSV/Excel upload (the format of `docs/sample-yardi/construction-*.csv`)
  or by hand; once a Yardi connection exists, it is pulled automatically.
  This is the same link as the planned TI spend by unit.

## Phase U: Market group (added 11/23)

**Also with U (user, 11/23): stress tests in standard deviations.** On
Stress Testing, each shock is labelled in standard deviations from the base
case (e.g. "+150 bp exit cap = 1.8σ"), using each factor's historical
volatility (SOFR from the NY Fed history the app already reads; cap rates,
rent growth and vacancy from the Market Data history; editable defaults
until then). A simulation (thousands of random paths, with factors moving
together as they have historically) shows where the stressed case falls in
the range of outcomes, e.g. "this outcome or worse ≈ 1 year in 20".

A **Market** header before Library, with a **Market Data** tab:
- **Submarket statistics** by quarter: inventory, vacancy and
  availability, net absorption, asking rent (small-bay and overall),
  deliveries and under construction, sales volume and cap rates, with
  trend charts.
- **Sources:** CoStar or broker report uploads (CSV or Excel, columns
  matched), or entered by hand. Each figure keeps its source and date.
- **Links:** each asset is tagged to its submarket, so underwriting,
  Valuation and the business plan can show the asset's assumptions next to
  the market's (e.g. rent growth vs. the asking-rent trend, exit cap vs.
  market cap rates).
- **Exports:** Excel and PDF market summaries.
Sales Comps stays in Asset Management, and the live SOFR panel is on the
Debt tab.

## Phase X: Distribution Analysis (added 11/23; built right after K, before L)

**Built 11/23 (window 2).** See the status table and manual §7.34.

A **Distribution Analysis** tab (named by the user 11/23) in Portfolio Management, after Fund Return: a model
for each quarter's fund distribution. Decided with the user 11/23:
- **Distributable cash** for a fund and quarter:
  - cash at each asset (operating accounts), **uploaded from Yardi** (cash or
    bank balance report, mapped once like the other Yardi imports) **or
    entered by hand**; when an asset has no balance for the quarter, the
    **model's projected cash is used as a fallback** (user, 11/23), clearly
    labelled "projected, no balance entered", and the total shows how much
    of it is projected vs. actual;
  - less lender-required reserves (loan terms) and committed TI / capex not
    yet paid (business plan);
  - less an asset working-capital minimum of **3 months of projected
    operating expenses** (from the asset's budget / model);
  - plus fund cash, less a fund minimum of **6 months of projected fund
    expenses** (management fee and sub line costs; matches the existing
    2-quarter fund cash reserve);
  - less any sub line repayment required by the **sub line term sheet**
    (e.g. clean-down or repay-before-distribution terms; entered from the
    term sheet or read from it like the LPA).
- **Choose the distribution:** an amount or a % of distributable cash. The
  LP / GP split follows the **LPA terms** (the fund's waterfall and income
  treatment, already read from the LPA). Shows what stays in reserve.
- **Projected distribution yield:** annualized distribution ÷ LP contributed
  (called) capital, and the same on **NAV** (Fund Return's latest NAV).
- **History:** the last 4 quarters of actual distributions (capital
  activity) with each quarter's yield and the trailing-12-month yield,
  next to the proposed quarter.
- Save a proposal; when paid, record it as a distribution in capital
  activity. No approval step now (that comes with phase V's workflow).
  PDF and Excel export.

## Phase Y: Benchmarking (added 11/23, after L)

A **Benchmarking** tab in Portfolio Management: the fund's and each asset's
returns against outside benchmarks. The benchmark data is licensed, so it is
uploaded each quarter from the user's subscriptions (CSV / Excel exports,
columns mapped once), never fetched by the app; each figure shows its source
and "licensed data" (check each license before using benchmark figures in
LP reports).
- **NCREIF** (NPI, NPI Industrial, ODCE): property-level, unlevered,
  quarterly time-weighted returns (income and appreciation). Compared with
  each asset's and the fund's unlevered quarterly time-weighted return, which
  the app adds (it uses IRR today) from NOI, capex and the quarterly marks.
- **Preqin**: private real estate funds by vintage year and strategy
  (closed-end, value-add / industrial): net IRR, TVPI and DPI quartiles. The
  fund's net figures shown with its quartile.
- **Cambridge Associates**: real estate fund benchmark statistics by vintage
  year (IRR, multiples) and its quarterly index; same fund-level comparison
  as Preqin, as a second source.
- **Public market equivalent (PME)** (user, 11/23): the fund's LP cash flows
  invested in public industrial REITs instead, as a Kaplan-Schoar ratio and
  an index-equivalent IRR, against:
  - **main: FTSE Nareit Industrial index**, total return (monthly returns
    Nareit publishes free);
  - **second line: small-bay peer basket**, EastGroup, Rexford, Terreno and
    STAG, equally weighted, total return (monthly returns uploaded);
  - optional: FTSE Nareit All Equity REITs and the S&P 500.
  Note on the tab: listed REITs carry less leverage (about 25–35%) than a
  value-add fund (about 60%), so part of any gap is leverage.
- Views: since inception and trailing 1 / 3 / 5 years; charts; Excel and
  PDF; feeds phase L's reports (internal by default because of licensing).

**Built 11/24** (`lib/benchmarks.js`, `components/Benchmarking.jsx`,
`lib/benchmarkPdf.js`; the tab sits after Stress Testing):
- Uploads (quarterly index, vintage quartiles, monthly returns) with the
  columns found shown before import; kept in `comps.benchmarks` with source,
  file, who and when; one summary line per benchmark in the change log.
- Unlevered NCREIF-style TWR for each asset and the fund from the
  quarterly values, NOI and capex; chain-linked since inception and trailing
  1/3/5 years against NPI, NPI Industrial and ODCE; growth-of-100 chart;
  assets vs. NPI Industrial.
- Net IRR / TVPI / DPI quartiles for the vintage (year of first
  acquisition), with a strategy filter.
- PME: KS-PME and fund IRR vs. index-equivalent (Long-Nickels) IRR, since
  inception and trailing (NAV at the window start as the opening flow),
  against Nareit Industrial, the equal-weight peer basket, All Equity REITs
  and the S&P 500. The LP flows are the same as the quarterly report's net
  IRR (lib/valuations now keeps the last quarter's dated LP flows).
- Fictional sample files in `docs/sample-benchmarks/`. Tests:
  `tests/node/phaseY.test.cjs`, `tests/e2e/phaseY.e2e.cjs`.
- **Not yet:** feeding the quarterly report (internal version) with the
  benchmark comparison.

## Revert from the change log (added 11/23; with the backups item, after Z)

Revision control the user can use (user, 11/23: "everything saves to the
database with revision control and auditing; what more do I need?"):
- A **Revert** button on each change-log entry puts that field back to its
  earlier value (saved and logged as a revert, by whom and when).
- **Restore a deal or fund as of a date:** rebuild one record from the change
  log (and the database's earlier record versions), preview the differences,
  then apply; nothing else is touched.
- Deleted deals and funds (kept in the database, marked deleted) can be
  brought back from a "Recently deleted" list.
Done 11/23 ahead of this: the workspace buttons were removed: Reset is gone,
Export is **Download backup**, Import is owner-only **Restore from backup**
with an automatic backup first.

## Phase Z: Home page (added 11/23, after O)

**Reworked 11/24 (user) into the Operational Dashboard (USER_MANUAL §7.42):**
Actions Needed (urgent: overdue, due within 30 days or an issue now; Done
tracking), Upcoming Events (a rolling year back and ahead: leases and lease
abstract dates, debt, appraisals, property management, construction, plan
milestones, purchase and sale contract dates, fund dates), and the Asset
Watch List (plan performance only: NOI or IRR under plan, At Risk over 10%
under, Off Plan up to 10%). Both lists show Asset name, Due date, Action
type, Owner (asset manager or portfolio manager) and Status (Past Due, Due
now, Upcoming, Completed). Home moved to the header and saves edits before
leaving; Functions became one button per area, showing that area's tabs;
Setup & Maintenance sits under Functions (from 1.1.1, as the last Functions area). The Workflows lanes, fund cards and
recent activity below were removed. The original 11/23 plan follows.

A **Home** page the app opens on, organised by workflow (user, 11/23):
- **Today:** the firm-wide figures, and an attention list (lease
  expirations and option deadlines in 90 days, overdue appraisals, loan
  maturities and covenant tests coming due, rent 60+ days late, rate caps
  expiring, budget lines in the red), each opening the tab that handles it.
- **Workflow lanes, one per tab header**, in the tab bar's order, each with
  a few live numbers and links to its tabs (a lane appears once its header
  has tabs):
  - **Acquisitions:** pipeline by stage, deals in screening, dry powder.
  - **Dispositions:** assets for sale, offers received, sell / hold flags.
  - **Asset Management:** occupancy, leases expiring this year, NOI vs.
    budget, open capex / TI, appraisals due.
  - **Property Management:** tax and insurance due dates, open condition
    items, service contracts renewing.
  - **Portfolio Management:** NAV and net IRR vs. target, loans maturing in
    18 months and covenant headroom, sub line used, distributable cash and
    last distribution yield, next report due.
  - **Market:** latest submarket vacancy and rent for the firm's markets.
  - **Library:** recently added documents and reports.
- **Fund cards:** one per fund / Separate Account / JV with its type badge,
  NAV, net IRR vs. target, % called, dry powder and next key date.
- **Quick actions:** New deal, **New fund setup**, Upload rent roll, Upload
  Yardi actuals, Import marks, Record capital activity, New report.
- **Recent activity:** the last 10 changes from the change log.
- Later: lane order by role; "My approvals" once phase V exists.

## Fund picker: "Working on" (added 11/23, with Z)

User, 11/23: "in the homepage can we add a drop down to load whatever
portfolio you want to work on?" The data is already all loaded (one firm,
saved record by record), so this is a **filter**, not a load:
- A **Working on** dropdown in the header: All funds, then each fund, SMA
  and JV with its type badge.
- Every tab follows it: the deal list, Fund Return, Valuation, Asset
  Summary, critical dates, the firm strip (which then shows that fund's
  figures, labelled), and the Home page's lanes and fund cards.
- Remembered per person (on their sign-in, not the browser), so each person
  reopens on the portfolio they last worked on.
- Pipeline deals with no fund show under All funds and under the fund they
  are being screened for (phase M).

## Quarterly report summary (added 11/24, built 11/24)

User, 11/24: "Watch lists, change, and reports should be summarized on top
of every report" (done first for the risk report), then "Yes to the
quarterly report as well."

- Three cards above the quarterly report: **watch list** (from the risk
  report; internal, so it appears in the internal PDF and Excel only),
  **change vs. last quarter** (LP NAV, net LP IRR, TVPI, DPI, % called,
  occupancy, LTV, assets) and **issued reports** for the quarter.
- The same summary heads the PDF's first page and the Excel; an issued
  version freezes its summary (`issueReport(..., { summary })`).
- `quarterSummary` in `lib/quarterlyReport.js`; tests
  `tests/node/quarterSummary.test.cjs` and `tests/e2e/phaseL.e2e.cjs`. Manual §7.32b.

## Research tab (added 11/24, built 11/24)

User, 11/24: "Create a new tab under acquisitions called Research. Move
Comps under that section. Add a new section called Third-Party. Allow the
team to be able to upload or link, and summarize any third-party research
that was used. All of this should be tied to the asset, not a fund."

- **Tab:** Acquisitions → Research, after Fund Impact, with the Asset
  dropdown. Two sections: **Comps** and **Third-Party**. Sales Comps leaves
  Asset Management.
- **Comps per asset** (`inputs.salesComps`): an asset with none starts from
  the firm comps list (shown with a note); its first edit saves a copy to
  the asset. The firm list and the firm market data are unchanged.
- **Third-Party** (`inputs.research`): type, title, provider, date, link
  (http/https only), PDF (deal_documents, type "other", title
  "[research:<id>] <file>"; no new database type), assumptions supported,
  key figures and summary. Summary cards (count, assumptions with and
  without support), this asset or all assets in view, Excel and PDF.
- **Tests:** `tests/node/research.test.cjs`, `tests/e2e/research.e2e.cjs`;
  layout order updated. Manual §7.48.

## More external reports (added 11/24, future release)

User, 11/24: "For a future release let's consider adding in a few more
external reports." The Reports tab has one external report today (the
shareable Quarterly report, phase L) next to the internal Risk report.
Candidates to choose from (decide which before planning):
- **LP capital account statements:** per investor, by quarter (commitment,
  contributions, distributions, fees, allocated income and NAV). This needs
  investor-level records, which don't exist yet.
- **ILPA-template quarterly report:** fees, expenses and carried interest in
  the ILPA reporting template layout.
- **Annual report:** the year in review with the audited financial
  statements attached (uploaded) and the valuation policy.
- **Property-level investor updates:** one page per asset (photos, leasing,
  business plan progress), for LPs or JV partners.
- **ESG / GRESB data:** energy, water, certifications and climate risk by
  asset, using the environmental and climate fields already on the risk
  report.
- Each would follow the Quarterly report's pattern: a view, PDF and Excel,
  issued versions frozen with who issued them and when, never showing
  internal-only data.

## Mock comps for the sample assets (added 11/23, future release)

User, 11/23: "add mock comps for each asset in Fund I in a future release."
- **Sales comps:** 5–8 fictional sales per sample asset (same metro and
  property type, sized near the asset, dated over the last 24 months) with
  price, $/SF, cap rate, buyer / seller, so the Sales Comps tab, the
  Valuation tab's comp support and the reports show what a full set looks
  like.
- **Lease (rent) comps:** fictional recent leases near each asset (size,
  $/SF, term, TI, free rent) for the Leasing tab (phase R) and mark to
  market.
- Fictional names and addresses only; loaded with the sample portfolio and
  from the Sample data menu (edits kept), like the drawn photos.

## Demo firm (added 11/23, after the fund picker)

Keep sample data out of the real firm:
- A separate **Demo** firm holding Model Fund I and the test deals, opened
  from the firm switcher by anyone with access; the real firm then holds only
  real assets.
- The **Sample data** menu (owners only, built 11/23) moves into the Demo
  firm; the real firm loses it.
- Tests and demos run against Demo; nothing in Demo touches real records.

## Phase W: GP Economics (added 11/23, after L)

A **GP Economics** tab in Portfolio Management, right after Fund Return: what
the firm makes, in one place. Projected, with actuals where the app has them.
- **Fee revenue by year:** the **asset management fee**, which is the fund's
  management fee (one fund-level fee, e.g. 1.5%; there are no separate
  per-asset AM fees; user, 11/23), plus property management and construction
  management fees from each asset. Total and present value.
- **Promote**, by fund and by asset, projected and realized (sold assets);
  kept separate from fee revenue, never in its total (user, 11/23). Uses
  phase L's definitions: GP promote = GP distributions − GP share of equity
  × total distributions.
- **GP co-invest:** equity in, GP profit, GP ROE, GP IRR and multiple.
- **Totals:** total GP income by year and life of fund (fees, promote,
  co-invest profit shown side by side, with each as a share of the total).
- **Views:** firm-wide across all funds, then by fund and by asset, with the
  fund-type filter.
- **Report:** internal PDF and Excel.
Builds on phase L's Asset Return additions (GP ROE, GP profit / promote,
projected fee revenue), which roll up here.

**Built 11/24** (`lib/gpEconomics.js`, `components/GpEconomics.jsx`,
`lib/gpEconomicsPdf.js`): the fund fee comes from the fund expense engine
(the same quarterly charges as Fund Return), promote and co-invest from the
fund waterfall's distribution rows by year; co-invest profit = GP profit −
promote, so the three parts never double count. Asset promote is the fund's
promote allocated by share of gross profit (the waterfall is fund-level).
Tests: `tests/node/phaseW.test.cjs` (promote matches Fund Return's,
by-year sums, shares add to 100%), `tests/e2e/phaseW.e2e.cjs`.

## Phase V: automated workflow (added 11/23; later, to be scoped)

Approvals (sign-offs for leases, capex over a threshold, budgets and sales)
and reminders before critical dates. On hold until the user scopes it.

## Bundles for phases Q–U (user, 11/23: "no rush; bundle so I don't get crushed on cost")

Each bundle fits one 5-hour usage window. Nothing runs on its own after the
I → O windows. Bundle 1 starts when the user picks a time to be present.
After that, each bundle starts only when the user says "next bundle", so
they set the pace. A bundle that runs over is finished at the start of the
next one, never in an extra window of its own.

| Bundle | Phases | Notes |
|---|---|---|
| 1 (attended) | Q Workspace storage | The user present (confirmed 11/23) for the database changes and the live-data check; first, so later phases are built on it. The user picks the time |
| 2 | P Dispositions | The largest: four tabs, uploads, exports. Its document-type SQL is prepared ahead and applied in bundle 1 |
| 3 | R Leasing + S Fund Debt | Two single tabs |
| 4 | T Property Management | Four tabs and the Yardi Construction Manager uploads |
| 5 | U Market Data | One tab, with room to catch up |
| — | V Automated workflow | Not scheduled until scoped |

## Build rules: tests in the repository (user, 11/23)

From tonight's build on, every phase commits its tests:
- **Location:** Node checks and Playwright browser tests live in `tests/`
  (e.g. `tests/node/phaseH.test.cjs`, `tests/e2e/phaseH.spec.cjs`). They
  are run by `npm test`, `npm run test:e2e` and `npm run test:regression`.
- **CI:** a GitHub Actions workflow (`.github/workflows/tests.yml`) runs
  them on every pull request and push to main. It builds the site, serves
  `out/` and runs Playwright with mocked database routes, so it needs no
  secrets. A red ✗ on a PR means a test failed.
- **Fixtures:** test data comes only from the fictional sample portfolio
  and sample documents, never from a copy of the user's workspace. Earlier
  phases' tests (C–I) are moved in first, with any workspace-copy fixture
  rebuilt from `buildSampleDeals`.
- **Each phase** adds its tests in its own PR, and a PR isn't ready until CI
  is green.

## Save bar and leave prompt (user, 11/24; built)

User: "A save button should appear every time a user makes a change. If
they attempt to leave without saving their changes, it should prompt them.
… remove the header button." Autosave stays as a safety net (user's choice).
Built in `app/page.jsx`: a bottom save bar (Unsaved changes / Save changes,
✓ Saved, conflict and error states); switching tab, Home or portfolio asks
first; the header save label is removed and **Database and people…** moved
to ⋯ More. Tests: phaseZ, phaseQ.

## Firm-wide Document Library (user, 11/24; built)

Library → Documents lists every fund- and asset-level document firm-wide,
with upload. Each document type attaches to a fund or an asset; documents
are viewable and uploadable in each related workflow tab. Leases included,
photos excluded. Mockup approved 11/24 with: workflow-tab panels as recommended (Portfolio Debt, Valuation, Leases, Insurance, Portfolio Summary, Asset Summary), grouped by portfolio by default, the Workflow tab column moved last.

## Sponsor Economics (user, 11/24; parked, to be scoped)

User: "Under the finance functions, we should consider two tabs: one for GP
Economics, and one for Sponsor Economics. In CRE, the GP is sometimes just a
source of capital. The operator manages the assets and earns fees. The GP
makes money on gains from invested capital. The sponsor, also called an
operator, makes money off of fees. If the GP and sponsor are not the same
company, they often split the promote."
- **GP (capital partner):** returns on invested capital (co-invest profit,
  its promote / carry share; a fund-level management fee when it runs a
  fund). Mostly capital gains.
- **Sponsor / operator:** property-level fees (PM, CM, acquisition,
  disposition, leasing, development) and its promote share. Mostly fee income.
- Different companies: the promote is split (a fixed share, or the operator's
  own promoted interest at the JV level; fund carry on top = "double
  promote"). Same company: the two tabs add up to today's GP Economics, so a
  combined view stays.
- To decide: who the sponsor is per portfolio (the firm or a named outside
  operator, e.g. from the JVA); which fees go to which party (the asset
  management fee is the grey area); how the promote is split (share vs.
  tiers per layer); each party's co-invest; whether the firm is the GP, the
  sponsor or both; Revenue Yield likely moves to Sponsor Economics, with a
  capital-gains measure (e.g. GP ROE / multiple) on GP Economics.
- **Answers (user, 11/24):**
  1. **Sponsor per portfolio:** defined for each portfolio. If the sponsor is
     the firm itself, all fees accrue to the firm.
  2. **Parties and fees at setup:** portfolio setup defines the parties and
     which fees belong to whom. The asset management fee generally goes to
     the sponsor.
  3. **External GP and promote split:** defined per portfolio or per asset:
     whether there is an external GP, and the promote split between the GP
     and the sponsor.
  4. **Co-invest by party:** defined at setup; usually the sponsor has none.
  5. **The firm's role:** not fixed. Some firms are operators (sponsors),
     some are not, so the firm can be the GP, the sponsor, or both.
  6. **Measures:** Revenue Yield moves to Sponsor Economics (fees). GP
     Economics shows the GP's return on invested capital and its share of
     the promote.
- Built 11/24. Further answers: outsourced property / construction
  management is an expense of the asset but nobody's revenue; the promote
  split may be in a side agreement, so the GP parties, their capital shares
  and the promote split are entered by hand at setup; several GP parties can
  exist, each with its share of GP capital and of the promote; GP Economics
  shows total GP economics, then splits it by party.

## Order and review

A → B → C → D → E → F → G → H → I → J → K → L → M. Each phase starts as soon as the
previous one is complete (no review in between), is built on the working
branch with the manual and Node + Playwright tests, and goes into one open
pull request; nothing is merged without the user. If a session ends before
M, the work is pushed and resumes about 15 minutes later at the next phase.

## Decisions (all made 11/22)

1. **Documents tab:** separate from the Leases tab.
2. **PSA:** abstracts checked locally and labelled "not connector-validated"
   (no connector validator). The same applies to the IC memo and closing
   statements.
3. **Scheduling:** first "E after the user reviews C and D"; changed the same
   night to E starting when D is complete, then extended to every phase:
   each of E–K starts as soon as the previous one is complete.
4. **CREparser allowance:** stay within the free allowance. One account
   covers Lease Abstraction and Deal Review (Free plan, 3 documents left on
   11/22). A document counts only when its abstract is shown in the
   connector's viewer; validating does not. Prompts validate and save
   without opening the viewer; the app's own viewer is used instead.
5. **IC memo** in phase E: as-approved baseline, approved-vs-current
   variances and a conditions checklist.
6. **Closing statements** in phase E: acquisition (actual basis) and
   disposition (realized sale), the baselines for phases I–K.
7. **Rent steps and renewal options drive the cash flow** (phase C).
8. **Sample lease tenants** reach the rent rolls through phase C's apply
   step, done by the user, not by editing the sample rent rolls.
9. **Phases I–K** (budget vs. plan, underwritten vs. actual, fund plan vs.
   actual) are their own phases after H.
10. **Phase L, performance and risk reporting** (added 11/22, revised the
    same night): investor administration stays in Juniper (CRM and investor
    portal); L builds a quarterly performance report (shareable and internal
    versions) and an internal-only risk report. The app never sends
    anything.
11. **Tenant credit documents** (added 11/22) in phase D: credit reports and
    tenant/guarantor financial statements on each lease, owners and editors
    only, with key figures, staleness and delivery-due flags, feeding the
    Unit Roll credit rating and the phase L risk report.
12. **Geographic concentration** (added 11/22) in phase L's risk report:
    fund level, by state, metro, city and submarket, with user-set limits
    and a map.
13. **Industry (SIC) concentration** (added 11/22) in phase L's risk
    report: at the asset and the fund level, each with its own limits.
14. **Fund limits from the LPA and PPM** (added 11/22): uploaded as
    fund-level documents in phase E (from New fund, Edit fund terms or the
    Documents tab; the same read also fills the fund terms), each restriction reviewed and applied;
    phase L shows actual vs. limit, headroom and breaches, and checks
    pipeline deals before purchase. Reading these is legal interpretation, so
    every limit shows its clause and quote and is applied only by the user.
15. **Made-up sample documents for test data** (user confirmed 11/22): each
    phase adds fictional sample documents in `docs/sample-deal-docs/`,
    like `docs/sample-leases/`: every page marked "SAMPLE – FICTIONAL – FOR
    TESTING ONLY", invented parties and addresses, and figures consistent
    with Model Fund I's assets (prices, loans, NOI, dates) so they apply
    cleanly. The set: a fund LPA and PPM for Model Fund I; per asset where
    useful an OM, rent roll, T-12, LOI, PSA, IC memo, acquisition closing
    statement, loan agreement, appraisal, estoppels and a CAM
    reconciliation; a disposition closing statement for one test sale; and
    tenant credit reports and financial statements for the sample tenants.
    A README lists each file with its asset and what it tests, and the
    validated abstracts are saved beside them, as with the sample leases.
16. **Insurance certificates** (added 11/22) in phase E: asset-level
    document type covering the owner's policies and each tenant's
    certificate, checked against lease (and loan) requirements, with expiry
    dates in critical dates and gaps in the phase L risk report.
17. **Rent delinquency** (added 11/22) in phase H: imported monthly from
    Yardi's aged delinquency report (no direct Yardi connection), with mock
    Yardi exports in `docs/sample-yardi/` for testing. Yardi income
    statements also supply phase I's actuals.
18. **Phase M, fund impact modeling** (added 11/22): after L; add candidate
    assets to a fund as a what-if and see the fund-level effect on returns,
    capital, income, mix and limits, with break-even pricing. Modeling
    only: it never overwrites actual data. Scenarios are named and saved;
    a saved version is frozen and any change makes a new version; each
    version exports to Excel and PDF.
19. **Asset business plan** (added 11/22) in phase I: thesis, leasing,
    capital, operating, financing and exit plans, milestones, KPIs and risks
    per asset; revision 1 at closing, and any change to the asset while held
    creates a new revision (never overwritten); each revision exports to
    PDF.
20. **Photos, map and floor plan** (added 11/22) in phase I: uploaded asset
    photos, a location map from the address, and a floor plan with each
    unit marked (number, SF, tenant, expiry, status), all in the business
    plan and its PDF, and in the phase L asset pages.
21. **Demising and combining units** (added 11/22) in phase I: a plan item
    that splits or combines units, with its capex, downtime, new units'
    rents and lease-up, operating effects and yield on cost, modelled in
    the cash flow as planned units until the user marks it complete.
22. **TI funding coverage** (added 11/22) in phase L's risk report: per asset
    and quarter, TI/LC need vs. the loan's TI facility (and its draw test),
    asset cash flow, the fund sub line (while active and with capacity) and
    capital calls, shown as a heat map, with what-if actions (postpone TI,
    cut TI, capital call) that don't change actual data.
23. **Rate cap confirmations** (added 11/22) in phase F: the executed cap
    confirmation for each cap is uploaded on the Debt tab, read for
    counterparty, dates, notional, index, strike and premium, and applied to
    that cap's row (executed terms replace modeled ones); checked against
    the loan's cap requirement; expiry to critical dates.
24. **Deal Screener stays a tab** (11/23, reversing 11/22): Deal Screener
    is one of the two ways to add a candidate (with Full Underwrite), and
    the Deal Screener tab is not retired.
25. **Debt concentration by lender and rate cap counterparty exposure**
    (added 11/22) in phase L's risk report: fund debt and capped notional
    and cap market value grouped by lender and by cap counterparty, with
    maturities, ratings vs. loan requirements, limits, breaches and HHI.
26. **Pipeline assets in Deal Screener** (added 11/22): a Model in fund
    picker loads a pipeline asset (or unassigned saved deal) as a candidate
    copy for phase M's fund impact view, with a choice of base (owned only,
    or owned plus other pipeline); edits stay in the scenario unless saved
    back to the deal.
27. **Pipeline report** (added 11/22) in phase M: pipeline status fields
    per deal; a summary by stage with capital needs vs. dry powder and the
    pipeline's fund impact; the top 10 assets (ranked by price by default,
    user-selectable) with deal returns and fund impact; PDF and Excel,
    saved as dated versions.

