<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Every release and patch (user, 11/26)

Each release or patch (version bump) updates, in the same pull request:
- `docs/DEAL_DOCUMENTS_PLAN.md`: "Where we left off" (what's live, what's next), the release's row in the Releases table, and what was decided and built.
- `docs/USER_MANUAL.md`: the version line, the tab and calculation sections the change touches, the "What's in x.y.z" notes and the §13 roadmap row.
- `docs/USER_MANUAL.md` §3 (user, 11/27: "the user manual has to be accurate after every update"): the connector table with its "Tools called" column, the skills table, the agents list and the custom agents note (anything added under `.claude/`). Before each release, count what was actually called in the session record (the `tool_use` entries in `~/.claude/projects/*/*.jsonl`: `mcp__*` tools, `Skill` and `Agent` calls) and make §3 match it: add what is missing, remove or correct what the record does not support, and note any change made to the live database at the user's request. Never describe a tool as used on the strength of memory.
- `README.md` and `lib/version.js` / `package.json` when they change.

Keep the design principles at the top of the plan doc in mind for every new feature.

# Everything ties out (user, 11/27: CRITICAL)

All data and all functions in the app must tie.
- Every piece of sample data, test data and every sample document is written from what is in the application (the sample fund and its assets), never with separate made-up figures.
- The same figure agrees everywhere it appears: asset to fund to firm, screens to reports to exports.
- A tie-out test runs with every test run and fails on any difference. A release that adds sample material or a new figure extends that test in the same pull request.

# No manual loading (user, 11/27)

Sample material loads by itself (the automatic load in `app/page.jsx`, `SAMPLE_DATA_VERSION` in `lib/samplePortfolio.js`). A release that adds sample material raises the version and adds the step. Never ask the user to click to load data.
- A load step changes only its own fields on an asset, applied to the asset as it is now (never a copy made earlier).
- Everything a load adds is checked in the browser tests of the load (`tests/e2e/sampleSync*.e2e.cjs`) on what is actually saved, not only in the builder's tests (11/27: 1.1.13 and 1.1.17 each lost data this way).

# Sample data for everything (user, 11/27)

Every tab and every document type has sample data in the sample portfolios, so each screen can be tested without typing anything in.
- `tests/node/coverage1122.test.cjs` lists every tab (`lib/tabs.js`) and every document type and fails when one has no sample data. A release that adds a tab, a data set on a tab or a document type adds its sample data, its load step and its line in that test in the same pull request.
- What is still missing is listed in that test with the patch that closes it. Entries are only ever removed from those lists.
- A sample record that a tab saves (a plan, a proposal, a report, a scenario) is made by the function the tab calls, from the fund as it is. It never carries a figure of its own.

# Consistency (user, 12/3: "We need to focus on consistency throughout the app"; "in future end-to-end tests, I want you to pick up on these UI inconsistencies. I shouldn't be finding them at this stage")

The same thing looks and works the same on every page: headings, the "How this works" link, buttons, cards on a phone, pickers, empty states, wording.
- Every end-to-end test of a release includes a consistency pass over every page (`lib/tabs.js`) at phone width and on a computer, on the sample firm: Claude finds the differences and fixes or lists them before the user sees the release.
- A consistency rule that can be checked by a test is added to the tests, so it fails on the next page that breaks it.
- A new page or box follows the pattern of the ones already there; a new pattern is agreed with the user first.

# Testing finds what the user would find (user, 12/4: "The whole point of the end-to-end test is to identify the user facing gaps"; "Pushing it all back on me is not a good response")

`docs/TESTING.md` says how; these are the rules.
- A figure is checked against something that is not the function that made it (a hand-worked number, a second method, a sum of its parts, the direction it must move). A page is checked on the fully loaded sample firm (`tests/e2e/fullFirm.cjs`), not the cut-down fixture.
- Before asking for the OK to merge a release: job walk-throughs by reviewer agents that have only the manual, on the functions the release touches (all of them when figures change); the picture pass; an independent review of the new tests; a bug hunt on the calculation files touched.
- **The open list (`docs/OPEN_LIST.md`)** holds everything found and not fixed, each entry with the release that closes it. It is shown to the user with every release until it is empty. Nothing is parked "for the end-to-end review".
- A new check is seen to fail once before it is trusted. A "known" list in a test only gets shorter.

# What is at stake (user, 12/4: "Billions of dollars could be decided based on what this app will provide. It has to be accurate. I need you to keep that in the forefront of your mind all the time. While I want to move fast, I'm not willing to do that at the cost of quality.")

Every figure this app shows may be the basis of an investment decision. A figure not proven right is not shipped. When speed and accuracy pull apart, accuracy wins, and Claude says so before it is asked.

# Quality before speed (user, 12/4, after a night of rework: "I expect better quality than this"; "I just don't always want to be the quality control checker of your work"; "I'm also ok slowing down the development process if it helps us get everything right up front")

The user is not the tester. What Claude asks of the user is decisions on business rules, never checking of Claude's work. These rules bind every session and come before speed.
- **Done means seen where the user would see it.** A fix or a feature is reported as built only after it has been seen on the page, report or export itself, on the fully loaded sample firm. A calculation that is right in a function and not shown on the page is not done (12/4: the Pipeline report's total was worked out and never printed).
- **Independent review before reporting, not after.** Before telling the user that something is built: a bug hunt on each calculation file changed, and a reviewer agent with only the manual on each page changed. What they find is fixed or put on the open list first. Claude's own tests do not count as this check: they share Claude's blind spots.
- **A figure shown on more than one page is checked page against page in the browser**, not each page against itself (12/4: Portfolio Summary and Portfolio Return were said to agree; each page's own figures added up and the two differed). One calculation feeds every page that shows the figure; a second copy of a calculation is a defect.
- **The whole test run passes here before any push**: every node test and every browser test, on a fresh build of the commit being pushed. GitHub confirms; it does not find (12/4: four failures were found by GitHub at 45 minutes a round).
  - **A change to the notes alone after a full run (user, 12/4: "god no let's not rerun every browser test"):** when the only files changed since the last full run that passed are notes (`docs/`, `README.md`, `AGENTS.md`), rerun every node test, a fresh build, and the browser tests that read the manual or the open list; not every browser test. Any change to code, tests, sample data or `supabase/` still gets the full run.
  - The browser tests run here in parts at once (`E2E_SHARD`, each part on its own `E2E_PORT`), from 1.3.3.5.2.1: the same tests, in about half the time.
- **Small releases.** One topic each. A release that changes a rule finds and updates every test of the old rule in the same commit (search the tests for the old behaviour first).
- **No new features while figures are wrong.** The 1.3.3.5 series is finished first, and two review passes in a row must come back with no wrong figure before a new feature (the logo, or anything after it) is started.
- **Say plainly what is not done.** A release is described to the user by what was verified and how, and what was not. No "built" for something not yet seen working.

# Accounting review (user, 12/4: "I thought we were doing an accounting review in the end-to-end test. Seems like a pretty basic thing. Add it as a standing rule.")

Every release that touches a figure, and every end-to-end test, includes an accounting review: one reviewer whose only job is whether each figure is worked the way the books would work it, not whether pages agree with each other.
- It checks, on the loaded sample firm: cost basis (capital actually paid, not the plan's schedule; the user, 12/4: "That's the correct accounting treatment"), NAV and its roll-forward from the last quarter, capital accounts (commitments, called, distributed, unfunded; calls never above commitments), the credit line and dry powder, accruals and fees, realized against unrealized gain, sale proceeds and loan payoff, and that every statement ties to the one before it.
- It works from the fund accounting checklists installed in the session (NAV tie-out, roll-forward, reconciliation, accruals, variance) where they are there, and by hand where they are not.
- A treatment that is wrong is a defect of the release, fixed before the merge or listed on the open list with the release that fixes it. A treatment that is a choice between accepted methods goes to the user as a business-rule decision.
- It is on top of the walk-throughs, the bug hunt and the test review, never in place of them.

# Model validation (user, 12/4: "This is a financial analysis app - the financial and accounting treatments have to be correct."; "Please make that a standing rule for all future releases that have financial modeling changes.")

Every release that changes a financial model (returns, performance, stress testing, debt, the waterfall, valuations) adds model validation tests for what it changes, in the same pull request. Pages agreeing with each other is not enough: a treatment wrong everywhere the same way passes every tie-out.
- The expected answer is worked outside the app: by hand, with a textbook formula, or as a spreadsheet would work it. The person or agent writing the expected answer does not read the function under test.
- Returns: IRR, equity multiple and the promote split (preferred return, catch-up, carried interest) on known-answer cases; loan amortization against the formula; sources equal uses; cash in equals cash out in every period.
- Performance: the NAV roll-forward (opening + contributions - distributions + gain = closing), capital accounts summing to the fund, realized against unrealized gain, fees and accruals recomputed.
- Stress: a zero shock returns the base case exactly; a worse input never improves a return; one scenario with a hand-worked result.
- Also part of the set (user, 12/4: "we have to be very thorough that every number ties out, the accounting treatment is correct, and financial modeling is proper"):
  - As-of dates: a report for a past date uses only what existed on that date.
  - Source documents: each sample lease, loan agreement and closing statement traced into the model (rent roll to lease, loan terms to agreement, cost basis to closing statement).
  - Footing after rounding: every table foots on the page, the PDF and the Excel; shares add to 100%.
  - Awkward cases: no debt, negative NOI, a sale inside the first year, a part sale, a refinance, calls above commitments, an IRR with no sign change.
  - Agreement terms: fees and the promote as the fund agreement says (fee basis after the investment period, compounding of the preferred return, clawback); covenants as the loan agreement defines them.
  - Day count and timing: the interest accrual convention, stub periods, leap years, quarter ends, an evening in Pacific time against the next day in UTC.
  - A second model: one asset and the fund rebuilt independently, the way a spreadsheet would, and compared with the app.
  - Reference figures: the sample firm's headline figures are pinned; a release that moves one says why in its notes.
  - Old data: a firm saved by an earlier version gives the same figures after the upgrade.
- The tests live in `tests/node/modelValidation/` and run with every test run. The first release of this rule starts with an inventory: for each model, which of these it has. A model or a kind of test that is missing is listed on the open list with the release that adds it.

# Cost before intensive work (user, 12/4: "we should discuss the most cost efficient model to use before we start intensive tasks. I don't want to skimp on quality, but I don't want to use Fable time for tasks other, cheaper models could perform.")

- Before starting an intensive task (several agents, a review round, a bug hunt, a long rewrite), Claude tells the user, unasked: what it is about to start, roughly what it costs, and which model it recommends for each part. The user says yes or changes it. Claude raises this itself; the user should not have to ask.
- Use the cheapest model that does the part well. Walk-throughs of the app with the manual, picture passes, searches and routine checks go to a cheaper model. The top model is kept for what needs it: tracing a wrong figure to its cause, calculation fixes, the bug hunt on calculation code, and putting the work together.
- Test runs and builds cost nothing from the allowance; they are never a reason to wait.
- Quality rules above still hold: a cheaper model is not a reason to skip a review.

# Working rules (user, across sessions)

- **Check before claiming.** Nothing is reported as done or correct until a test or a read of the live data confirms it.
- **The user reads on an iPhone, on Pacific time (user, 12/3).** Keep messages short and easy to read on a phone: the answer first, short lists, no wide tables. Write to the user only when a decision is needed, when something is wrong or a figure has moved, or when a release is merged (user, 12/4: "do you need to list everything you do in this window? Doesn't that increase token usage and cost? I don't need to see most of what you show."); no running commentary or repeated status during long work (this replaces the 12/3 rule to send short progress notes). Send mockups in the style of the earlier ones in `docs/mockups`: phone-width pictures for what is used on a phone, and computer-width pictures for features used on a computer (user, 12/4: "Send computer-width mockups for computer features from now on."). A phone views every page and does a few actions; it does not edit figures, so editing is not built, mocked up or tested on a phone, but every page is still checked to read properly on one. Give times and dates in Pacific time.
- **No coding of a new version before its plan is agreed (user, 12/3: "Don't code v1.3 until we've agreed the plan").** Scope it with the user first and record what is agreed in the plan.
- **Plain English** in everything written to the user. Say "your firm's data", not "workspace". Label figures as live data or test copy.
- **Data and security.** Fictional sample data only. Never commit the user's firm data, any key, or the Google API key. Never use the Supabase service_role key, with one exception the user made on 12/3 ("Go with option 2"): the Edge Function `supabase/functions/backup-files` reads it from its own environment to copy uploaded files to the backup folder at night (first built for Google Cloud; kept inside Supabase since "do it in supabase"). It is never written in the repository, the app, a test or a chat, and no other function or code may use it. Database changes go in `supabase/*.sql` for the user to run. Live data is read-only unless the user asks for a change.
- **Market data from a service (user, 12/4: "I can't resell their data. I can use it for my own purposes"; "You can't hard code their data, but you can ABSOLUTELY use it in a test case here"; "Use the Green Street Market Data I uploaded EVERYWHERE you can"; "Any firm that licenses the software will have their own market data subscriptions to upload. This is just test data on a BETA app.").** The Green Street files the user uploaded on Market Data are the test case for this firm: use them wherever a figure can come from market data (market rent, rent and NOI growth, cap rates, comps, the sample firm's assumptions), read from the firm's upload when the app runs, with the source shown. A service's figures are never written into the repository (code, sample data, tests, documents): the tests in the repository use a made-up file in the same layout, and the real check is a read-only look at the user's firm. Where a firm has no market data the app falls back to a plain default and says so. Market data is never fixed in the code (user, 12/4: "We should never hard code market data, right? It can be referenced in a report or used for analysis, but market data is not static. It changes constantly."): every use reads the firm's latest upload and shows its source and date; only an issued report keeps the figures it was issued with.
- **Release link and notes (user, 11/27: "you keep forgetting to send the link and notes").** Right after a merge, the reply to the user ends with the release link and the notes to paste, and nothing else follows them in that reply: no further work is started until that message has been sent. Text written in the middle of a working turn is easy for the user to miss.
- **Releases.** A mockup before bigger features. Tests, manual and plan updated in the same pull request. No merge without the user's OK and green tests; merge commit, then the release link.
- **While waiting on GitHub (user, 12/3: "You can proceed coding the next release every time you're waiting on github").** When a release is in GitHub's tests or waiting for the OK to merge, start the next release on its own branch on top of it. Never push the new work onto the branch under test. The merge of the waiting release, with its release link and notes, still comes first the moment it is green and OK'd.
- **Recommend a new session (user, 12/3: "if it ever makes sense to start a new session and I don't ask, can you recommend it?").** Say so, unasked, at a natural break (the end of a release series, the start of a new version's planning) or when the session has grown long enough to be summarised. Before recommending it, make sure the plan document holds everything the next session needs.
- **Long work runs in the background (user, 12/3: "Don't interupt test runs!!!").** The user brainstorms while work runs, and a message arriving during a foreground command stops it. Start every test run, build and wait as a background task. If a short step is cut off, say so in one line and redo it at once.
- **A message from the user never stops work in progress (user, 12/4: "should never pause or stop a work in progress because of me ... otherwise my whole brainstorming process goes to pieces").** When the user writes during a run, a review round or a fix, answer in a line or two, record the idea in the plan if it is one, and carry on with the same work in the same turn. Work stops only when the user says to stop it, or a decision only the user can make blocks every remaining step.
- **Ideas during a release (user, 12/1: "I brainstorm as we go and throw out ideas. Can you train yourself to not stop the current run when I do that? Everything I'll ask for can come in a future release. I don't want to slow things down.").** While a release is in GitHub's tests or waiting for the OK to merge, do not push a new idea onto its branch: a push restarts the 45-minute run. Record the idea in the plan for a later release and tell the user which release it will be in. Push to a branch under test only to fix a failing test or a real defect in that release.
