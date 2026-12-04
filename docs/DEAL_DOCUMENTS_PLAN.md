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

**Consistency (the user, the night of 12/3): "We need to focus on consistency throughout the app"; after publishing 1.3.1: "in future end-to-end tests, I want you to pick up on these UI inconsistencies. I shouldn't be finding them at this stage."** Now a standing rule in `AGENTS.md`. With 1.3.2: a browser test that walks every page of `lib/tabs.js` on the sample firm at phone width and on a computer and fails on the differences that can be measured (a page wider than the screen, a heading and its buttons that do not wrap, a table that is not cards on a phone, a card button in another style, a page with no "How this works" link once the list is confirmed, a page that opens empty on the sample firm).

**1.3.1.2, uploaded files backed up: first to Google Cloud, then reworked to stay in Supabase (the user, the night of 12/3).** How it came up: "when we upload a file to the library, where is it stored?"; "is it a quick review? if yes let's do it now". Checked with the user on their Supabase screens: the project is on the Pro plan in US East; the database is backed up daily (about 3:11 am Pacific) with a Restore button; Supabase's own page says "Storage objects are not included"; the three folders (`deal-docs`, `leases`, `asset-photos`) are private with versioning off. So the firm's data was covered and the PDFs were not. The user: "can we back it up to google cloud since I already have an account?" (iCloud ruled out: Apple gives a server no way in). Claude offered (1) a copy that runs when an Admin is signed in, keeping the "never use the service_role key" rule, or (2) a fully unattended copy that needs that key inside the function. **The user: "ok. Let's do google now. Go with option 2".** The rule is lifted for this one use only and AGENTS.md says so. Built as 1.3.1.2, ahead of 1.3.2: the Edge Function `backup-files` (add-only, Storage Object Creator on one bucket, nightly at 10:30 UTC by `pg_cron`, not weekly, because it costs nothing more and loses at most a day), `supabase/release_1_3_1_2.sql`, the row in Setup → Firm with Back up now, the warning on Home for Admins, `tests/node/backup1312.test.cjs`, the manual's §7.114 and §12.10 (setup and how to restore a file). The script, the function and the two secrets are the user's to add; Claude walked the user through Google Cloud step by step ("I've never done this before"). **Paused at about 3:05 am Pacific (the user: "let's pick this up in the morning. This is way more complicated than I had hoped").** Done in Google Cloud by the user: the bucket `baywise-file-backup-wgg` (multi-region US), the service account `baywise-backup`, and Storage Object Creator on the bucket. Blocked at the key file: the organisation (`williamggalipeau-org`) enforces `iam.disableServiceAccountKeyCreation`, and Manage policy stayed greyed out after the user added a role. **Google dropped, about 3:15 am Pacific.** The user: "is there anything else easier to use? box? Anything?"; "is it easier to do in supbase, notwithstanding the single point of failure issue you noted?"; "to hell with google"; "do it in supabase"; and "yes" to Claude's reading of that: (1) the nightly add-only copy goes to a second private folder inside the same Supabase project (`file-backups`, no access rule, so nobody signed in to the app can change or delete it), and (2) a **Download all files** button in Setup → Firm gives an Admin a zip to keep outside Supabase, because a copy in the same project does not survive the loss of the project. 1.3.1.2 was reworked that way overnight on the same pull request: the function copies inside Supabase (still the one agreed use of the service_role key; no Google key, no secret to enter); the script also makes the folder, the list for the download and the record of each download; the zip is made in the browser, in parts of about 200 MB; the download is noted only when complete, and an Admin is reminded after 31 days (Claude's choice of "monthly", said to the user). Setup is now one script and one function. **Set up 12/3, about 3:20 am Pacific:** the user gave the OK to merge, ran the script ("sql ran successfully") and asked Claude to add the function ("you add the backp files functino"); Claude added `backup-files` (Verify JWT off) and checked, read-only: the folder is private with no access rule, the nightly job is scheduled, a call with no sign-in is refused (403), and 125 files were waiting for the first copy. The Google bucket and service account are unused: delete or leave (free while empty). **Later, if wanted:** a second copy outside Supabase that runs by itself (Google Cloud once the key policy is sorted, or Backblaze); not planned. The two Google Cloud dates seen that night (free trial ends February 21, 2027; 2-step verification required by a date in December 2026) only matter if Google Cloud is ever used; the December 2-step date also applies to opening the Google console for sign-in settings. Still open: the first real run on the live project; one restore tried on a throwaway copy of the database; the "Point in time" tab not yet looked at; whether Supabase's alpha "Storage Object Versioning" is ever wanted (Claude advised not yet).

**Google's sign-in screen will not show the Baywise name and logo yet (the user, the night of 12/3, from Google Cloud's branding page).** Google's three reasons: the home page address is not verified as the firm's, the privacy policy at that address has too little content, and the home page is behind a sign-in. Sign-in with Google works without it. The user: "should I care?" Claude: not today; yes before people outside the firm sign in. To do with the Sales and marketing release (1.3.4), before the first outside demo: a public home page, a privacy policy page (Claude drafts, the user reviews) and proof of the domain in Google.

**Scoping while GitHub runs (12/4, about 9:15 pm Pacific; the user: "yes to all", then "I accept your recommendations; let's work on the ones where you need my input").** Agreed: **1.3.3.5.2** a part sale changes the asset itself at closing (its square footage and loan), no page subtracts; the sample capital record is rebuilt from the assets whenever sample data loads (closes E30 and E31). **1.3.3.5.3, mockup sent at computer width, six questions waiting** (`docs/mockups/consistency_13353_*.png`): A one upload control (button, drop area, what it accepts, the file's row after with Read / Not read, Replace, Remove); B "start it where you work" as a side panel on the same page (Offers, Portfolio Risk limits, the loan agreement card on Debt, Track Record); C Valuation: opening a method only shows its working, "Use this method" is its own button with Undo; D Cash Flow's statement starts at gross revenue (vacancy, credit loss, effective gross revenue, the expense lines, NOI). **1.3.3.6 logo, Claude's recommendation, waiting for the answer:** top bar plus the cover of every report, memo and PDF export, the firm's name in text on Excel exports; PNG, JPG or SVG up to 1 MB, at most 40 px high in the bar. Nothing of these is coded.

**Quality rules, agreed 12/4 (about 10:45 pm Pacific).** The user, after the night's rework: "Tonight was a disaster... my confidence is Claude is extremely low right now"; "I'm fine with your proposed changes, and anything else you need to do to improve quality control. I'm also ok slowing down the development process if it helps us get everything right up front. I just don't always want to be the quality control checker of your work." The rules are in AGENTS.md ("Quality before speed"): done means seen on the page; independent review before reporting; page-against-page checks and one calculation per figure; the whole run passes locally before any push; small releases; no new features until two review passes in a row find no wrong figure; say plainly what is not done. **State of 1.3.3.5.1 that night: NOT ready.** GitHub failed four tests (fixed locally, not pushed); the bug hunt found nine faults (five fixed locally, the Pipeline report totals still open); the reviewers found that answer 1 is not met (Portfolio Summary line $42.04M / dry powder $57.96M, Portfolio Return card $41.91M / $45.30M, capital activity total $41.91M / $58.09M) and more (reports: `/tmp/.../walk2/*/findings.md` are in the session's scratch space and will not survive it; what matters from them is on docs/OPEN_LIST.md).

**Dry powder, agreed 12/4 (about 10:15 pm Pacific).** The user: "a capital call could be used to fund portfolio fees, sub line pay downs, acquisitions, or for working capital in the portfolio (for capital projects, etc), or a combination of them. A capital call debits uncalled commitments, and credits portfolio cash. Dry powder should = (uncalled capital + unencumbered cash + available sub line capacity) - the total amount of outstanding liabilities." Claude agreed except for adding sub line capacity (the line is secured by uncalled commitments and repaid from calls: $100M of commitments and an $80M line would read $180M); the user: "I agree with you". **Two figures:** dry powder (what can still be invested) = uncalled capital + unencumbered cash - sub line balance - other outstanding liabilities and amounts already promised (a deal under contract, committed capital projects, fee reserves); liquidity available now = unencumbered cash + available sub line capacity, with uncalled capital shown beside it (a call takes a notice period). **When:** 1.3.3.5.2 makes the small fix only (a call not tagged to a purchase counts against the untagged purchases first, open list E33; every page reads the one dry powder figure, the Pipeline report and Portfolio Impact included). **1.3.8 Treasury** brings the portfolio cash account (a call credits cash and can be split across fees, a line paydown, a purchase and working capital) and the two figures as defined here.

**1.3.3.5.3 and the logo are scoped (12/4, about 9:30 pm Pacific; the user on the six questions: "yes to all your picks").** **1.3.3.5.3:** (1) one upload control on every page, as picture A; (2) "start it where you work" is a side panel on the same page; (3) Valuation: opening a method only shows its working, "Use this method" is a separate button with Undo, and Reset goes back to the method the asset started the quarter with; (4) Cash Flow's revenue and expense lines always show above NOI. **1.3.3.6 logo:** in the top bar and on the cover of every report, memo and PDF export; the firm's name in text on Excel exports; PNG, JPG or SVG, up to 1 MB, at most 40 px high in the bar, a file that is too big or the wrong type refused with the reason; and the test firm's name (TCP) in the top bar in the same yellow as its logo, the colour read from the logo file itself (the user, 12/4, confirming the earlier note in the release order). Coding of each starts on its own branch in order (1.3.3.5.2 first), after 1.3.3.5.1's owed pre-merge work.

**Where we left off (12/4, afternoon Pacific; this paragraph is the current one, the ones below are earlier states).** Live: **1.3.3.5.2**. **1.3.3.5.2.1 is built** on `claude/sample-133521` (draft pull request #204): E44 (ended leases vacant; the sample's 60/30/10 records, version 36), R14, R17, R19, the documents that move with them (Harbor Light's sale), the manual and this plan (the Releases row has what was decided and built). **Next on it:** the full node and browser runs on a fresh build, then its review round with accounting and financial reviews, after the user's OK on the cost and models (the user, 12/4: "Tell me the cost and models before the review round"); the merge follows green tests and the review (the user's OK to merge is given once everything is green). **Then the debrief** (scope below) with the written list it asks for, before any other code; the user has ideas for it, some "very direct and critical", to be taken seriously and each recorded with what changes. **Decisions waiting for the user:** R21 (the model's months after an unrecorded lease end), at the debrief. **Agreed 12/4 for 1.3.3.6 (the user):** the test firm's name (TCP) in the top bar in the logo's own yellow. A new session is recommended after the merge, before the debrief. **The debrief's scope, widened by the user (12/4):** "a ground up review of the architecture, what skills and plugins you are using to execute the work, your QA, integration, and regression testing protocols, your lack of proactive thinking, planning, and recommendations"; "This agile process doesn't work over a coding agent or chat. Looking back a SUMMIT-D SDLC would have been better." The written list covers each of these, with the change each leads to. **SUMMIT-D, as the user described it (12/4):** a 1990s enterprise method with five phases in order, each ending in a signed-off deliverable before the next starts: (1) project plan and initiation (charter, governance, scope, resources, who is responsible for what); (2) requirements analysis (the to-be processes, functional specifications, logical data model); (3) solution definition (architecture options, build or buy, the system delivery specification); (4) build and test (technical design, database, code, unit and integrated system tests against the approved specifications); (5) transition (user acceptance testing, data migration, training, cutover, handoff). It had tracks for custom builds and for buying a package, and templates for every deliverable. The debrief maps this onto how work is done here: which gates and documents to adopt (for example a signed-off specification and test design per release before code, and a formal acceptance step), and what to drop from the current release-by-release way of working. **The user's point (12/4):** "unlike agile, where we brainstorm and develop on the fly and test with mock ups, summit D required detailed upfront business requirements, system design specification, integration and UAT testing protocols, and the such" (the user learned to code in 1994, in C and Perl, this way). The debrief's forward plan starts from this: written business requirements, a design specification and the integration and acceptance test protocols, agreed before code, in place of ideas built as they come and checked against mockups. **And (user, 12/4):** "I'm not saying we have to do [SUMMIT-D] - but the lesson here is should be planning is invaluable and periodic 'how are we doing' self evaluations are critical. This is becoming a complex financial analysis and investment tool." The forward plan includes a standing self-evaluation, raised by Claude unasked at a set point (proposed: the end of each release series, and after any release with a defect found after it was called done): defects found after "done" and who found them, what each cost, whether the process caught what it should, and what changes.

**Where we left off (12/4, 7:30am Pacific; an earlier state).** Live: **1.3.3.5.2** (pull request #203 merged as `a51d49e`, green here and on GitHub; the user publishes the GitHub release from the link sent, as this session may not). **1.3.3.5.2.1** is in progress on `claude/sample-133521` (main merged in; not yet a pull request). **Done on it:** the save brake (R17, `lib/records.js`, `tests/node/saveBrake133521.test.cjs`); a stale save refused with PT409 (HTTP 409, not retried) in every database script and the app's conflict check, the live firm's fix script the user ran 12/4 (`supabase/release_1_3_3_5_2_1_conflict.sql`), the advisor fixes the user ran (`supabase/release_1_3_3_5_2_1_rls.sql`), the sign-in check the user ran that was not the cause (`supabase/release_1_3_3_5_2_1.sql`), and the browser mocks refusing with PT409; the browser suites run here in parts at once (`npm run test:e2e:parts`, 3 parts in about 40 minutes). **Still to do on it:** R19 (a first try, `withSampleExitCap` reaching sample pipeline deals underwritten by Screen, was taken out: the upgrade test `sampleUpgrade13352b` found an upgraded firm moved to 5.00% while a fresh firm whose Screen underwriting is made the same day stays at 4.00%; the fix has to give both paths the same figure, the Screen underwriting of a sample row included); the version 36 load step (E44, the 60/30/10 sample ended leases as real lease records made by the builder), E44 itself, R14, manual (§3 recount, "What's in 1.3.3.5.2.1", version line) and plan, the browser checks of what the load saves, and its own review round with accounting and financial reviews (tell the user the cost and models first). **Then the debrief** (scope below), before any other code. A new session is recommended for this work. **Ideas recorded 12/4 (user, during 1.3.3.5.2.1), for 1.3.3.5.3:** (1) take the version number out of the app's footer ("Baywise v1.3.3.5.2 looks embarrassing and I don't want prospective clients to see that"); (2) take the roadmap out of the user manual ("I don't want potential customers to see the shit show that's been going on the past two days"), and keep the roadmap and the plan up to date outside the app, where only the user sees them ("I want a full record of the development process"). The AGENTS.md release rule (the manual's version line, "What's in x.y.z" notes and §13 roadmap row) changes with it; the user's answer (12/4): the manual's "What's in x.y.z" release notes move out of the app too ("Yes - remove them and put them into the offline roadmap document"). **And (user, 12/4): "I don't want any of this history to be shared with the outside world."** Found 12/4: the GitHub repository is public (and has GitHub Pages switched on), so the plan, the open list, AGENTS.md, every pull request, commit message and published release note can be read by anyone; no forks or stars. Making it private is the user's setting (GitHub → the repository → Settings → General → Danger Zone → Change visibility); told to the user 12/4 with what to check first (what GitHub Pages serves, and that Vercel's GitHub app still reaches a private repository). The in-app items (footer version, roadmap, release notes) are 1.3.3.5.3 as above.

**Where we left off (12/4, morning Pacific; an earlier state).** **1.3.3.5.2** is finished on `claude/sample-13352` (pull request #203): the review round's figure faults fixed (open list R1 to R4, R16), everything else it found on the open list (R5 to R15, mostly 1.3.3.5.3 and the model validation release), owner decisions listed in R13. A follow-up review of the fixes (three reviewers: numbers, pages, tests) found the sold asset's June 2026 business plan month and its actual plus projected return still worked on a whole year, and four untested fixes: fixed, with proofs seen to fail without them; its other findings are R18 to R20. **The live firm's database CPU (12/4):** one save of the settings record, refused as stale with code 40001, was retried by Supabase's API layer itself about 127 times a second from 12/3 1:30am to 12/4 5:59am Pacific (R17); the plan's size is not the cause. Stopped by the user's run of a script that gives the refusal code PT409 (not retried). 1.3.3.5.2.1 (`claude/sample-133521`) saves the scripts the user ran, adds a test that no save function refuses with a retried code, and keeps the app's brake (wait 1 to 30 s after a failed save, stop after 8 refused in a row and say so) as a second guard. **A debrief before any other code (user, 12/4: "once the work items in you queue are finished and merged let's do a debrief on what went wrong before we code anything else. the last 24 hours have been miserable."):** after 1.3.3.5.2 and 1.3.3.5.2.1 are merged, nothing new is coded until Claude and the user have gone through what went wrong over 12/3-12/4 (Claude brings a written list: each problem, its cost in time, its cause, and the change that prevents it) and agreed what changes. **Its scope (user, 12/4, same morning):** the whole development and testing process, not only the last day: "I'm frustrated that we're just coming up with running the browser tests in three parts. I'm far more frustrated with how poorly designed the end-to-end testing was. That cannot happen again. I need a forward looking plan to get ahead of issues like this. I'm also quite taken back by the amount of bugs and defects in the code, and that we have to keep re-patching the patches." Claude brings: (1) the record (each release since 1.3.3.4: what was found after it was called done, by whom, and the fix of a fix it needed); (2) why the end-to-end testing was designed as it was and where it fell short (it checked pages against themselves, ran on a cut-down firm, ran one file at a time); (3) why defects get in (where in the work each kind was made, and why the checks before "done" missed it); (4) a forward plan: how work is designed, built and checked so a figure is right the first time, the test design reviewed before code, speed of the test runs, and a measure the user can see each release (defects found after "done") to know whether it is working. The user switched this session to Opus at the end of the release (12/4); a new session is recommended at its merge. **Next, in order:** 1.3.3.5.2.1 on its own branch (E44: an ended lease with none after is vacant from its end date; sample ended leases 60% renewed, 30% new lease after downtime, 10% vacant, real lease records made by the builder; SAMPLE_DATA_VERSION 36; also open list R14: "Load Model Fund I" pressed on a firm already at the current version freezes the fund plan, Portfolio Impact and the distribution proposal from assets built before their document terms (wrong figures on that path only); its own review round with accounting and financial reviews; the user's OK to merge it is given), then the model validation release (MV1, E42 cost basis, R5 to R8, R12), the sample market data release, 1.3.3.5.3 (consistency, R9 to R11), and only after two review passes in a row find no wrong figure: 1.3.3.6 (logo) and on. **Recorded ideas:** the Pipeline table card redesign (to scope); the Quarterly Valuation Committee Memo and Valuation (1.3.3.8); Maintenance Expenses (with 1.3.6). **Working rule added 12/4:** a message from the user never stops work in progress.

**Where we left off (12/4, early morning Pacific; an earlier state).** Live: **1.3.3.5.1** (merged and published). **1.3.3.5.2** is built on `claude/sample-13352` (pull request #203): the five fix agents' work wired into `app/page.jsx`, the load steps at sample version 35, the E32 commitments and regenerated agreements, the proofs' runner (`tests/node/investigated13352.test.cjs`, 39 proofs), and a browser test of a firm saved by 1.3.3.5.1 opened in this version against a fresh one (`tests/e2e/sampleUpgrade13352.e2e.cjs`, fixtures made by `tests/fixtures/upgrade/make.cjs` on a build of the release). See its row in the Releases table for what moved out and why. **The user's answers this session:** E44 an expired lease is vacant from its end date (its own release, 1.3.3.5.2.1, with one question owed: how the sample's expired leases read); E55 the hold runs to the sale date; sample sale prices and the part sale later; dry powder one figure, the record first (1.3.3.5.3). **Ideas recorded this session:** the Quarterly Valuation Committee Memo and Valuation under Finance (1.3.3.8); Property Condition renamed Maintenance Expenses, tracking unplanned maintenance spend (with 1.3.6). **Order after 1.3.3.5.2:** 1.3.3.5.2.1 (expired leases), model validation with the cost basis (E42, MV1 and the figures left on the open list), the sample market data release (written design first), 1.3.3.5.3 (consistency), and only after two review passes in a row find no wrong figure: 1.3.3.6 (logo), 1.3.3.7, 1.3.3.8, 1.3.4. A new session is recommended at the merge of 1.3.3.5.2.

**Where we left off (12/4, about midnight Pacific; an earlier state, see the paragraph above).** Live: **1.3.3.5** (merged and published). **1.3.3.5.1** (pull request #202) has had three reviews; the third found one wrong figure in a fix (loan sizing "over" a test), a note that contradicted the page and four fixes without a test, all fixed (open list W12), so a short fourth check of just those is owed, then the whole suite on a fresh build, push, GitHub and merge (the user's OK is given). **1.3.3.5.2 is half built** on branch `claude/sample-13352` by five fix agents (capital, sales, Underwriter and lists, plans and leases, sample load); their reports are in `docs/review-1.3.3.5.2/` and say exactly what the lead still has to wire (`app/page.jsx`, the load steps at sample version 35, the patch to `lib/fundTimeline.js`, a runner for `tests/node/figures13352`, the browser checks of what is saved). **Decided by the user tonight:** E32 sample commitments go to $85M (joint venture) and $30M (separate account) and the sample agreements are regenerated; E33 a repayment entered is taken off the untagged cover first; E38 the WALT target stays as set at closing and is compared less the time since closing; E42 cost basis is capital actually paid (its own item after 1.3.3.5.2); the sample market data rebuild is its own release after 1.3.3.5.2 with a written design first; a fourth review is skipped only when the third finds no wrong figure. **New standing rules (`AGENTS.md`):** accounting review, cost before intensive work, model validation (open list MV1: right after 1.3.3.5.2). **Owed by the user:** E44 (is a lease past its end with none after still occupied?), the labels of E40's new budget lines, the sample load rules agent E chose, D1 (which value a sample sale is priced on), the part-sale rule (seven questions in the sales report), the hold of a sold asset (the year the sale fell in), "Uncommitted capital" against "Dry powder at IP end". **Order after that:** 1.3.3.5.2, model validation with E42, the sample market data release, 1.3.3.5.3, then as below. A new session starts at the merge of 1.3.3.5.1.

**Where we left off (12/4, night Pacific; an earlier state, see the paragraph above).** Live in the code: **1.3.3.4**. **1.3.3.5** (pull request #201) is green on GitHub and waits only for the user's OK to merge. **1.3.3.5.1** (pull request #202, `claude/figures-13351`) went through the review the quality rules ask for (`AGENTS.md`, "Quality before speed"): four reviewers with only the manual, a bug hunt, a review of the tests and a pass that made the tests harder. They found that the user's answer 1 was not met in the browser (Portfolio Summary read 9 of 12 assets) and about ten other faults in the release's own items; those are fixed, each with a proof (open list W1 to W10, and "What's in 1.3.3.5.1" in the manual), and sample data is version 34. **Before asking to merge 1.3.3.5.1:** the whole node and browser suite passes locally on a fresh build (the rule: nothing is pushed before that); Portfolio Summary, Portfolio Return and the capital activity total are seen to agree in the browser; a second independent review pass. **Not fixed, on the open list for 1.3.3.5.2** (the next release, fixes only): E32 to E64, among them a closed sale that does not tie between Track Record and Cash Flow (E55), the Underwriter's all-in basis (E56), a by-year table that does not foot (E57), the asset counts 9 and 12 (E59), and the untagged capital call rule the user set (E33). **One business rule is owed by the user** (E38): how a WALT target fixed at closing should read as leases burn off. **Order after that:** 1.3.3.5.2, 1.3.3.5.3 (mockups in `docs/mockups/consistency_13353_*`), and only after two review passes in a row find no wrong figure: 1.3.3.6 (logo), 1.3.3.7, 1.3.4; 1.3.8 Treasury carries the cash account and the two liquidity figures. A new session is recommended at the merge of 1.3.3.5.1.

**Where we left off (12/4, late evening Pacific; an earlier state, see the paragraph above).** Live in the code: **1.3.3.4**. **1.3.3.5** (the testing overhaul) is pull request #201, waiting on GitHub's tests and the user's OK to merge. **1.3.3.5.1 (figures) is built on top of it in pull request #202** on `claude/figures-13351`: three investigators traced the reviewers' figure faults to their causes (about thirty real faults); the fixes and the user's ten answers ("yes to all except 8. Set the business plan as of acquisition close date.") are in, each with a proof in `tests/node/figures13351/` run by `tests/node/investigated13351.test.cjs`. **Owed on 1.3.3.5.1 before asking to merge:** the browser checks of the screen-only fixes (open list T14) and the test gaps T3, T6, T8, T11, T13, S2, S4, S5, S6; the manual's §3 recount; reviewer walk-throughs with only the manual, the picture pass, an independent review of the new tests and a bug hunt on the calculation files touched (`docs/TESTING.md`). **Moved to 1.3.3.5.2 because they need a sample load step:** C11, A7, E8, D2, D4, B21, S7, S8, B3b, E30. **Wording to 1.3.3.5.3:** E15, B15, K27. **Not designed yet:** the part sale of an asset (D5), reading a planned hold from a document (D2), T15. **Market data rule (the user, 12/4):** the app reads the firm's latest upload each time with its source and date; nothing from a data service is written in the repository (code, sample data, tests, documents); the repository's tests use made-up files; the real check is a read-only look at the user's firm.

**Where we left off (12/4, evening Pacific; an earlier state, see the paragraph above).** Live in the code: **1.3.3.4** (PR #200 merged as `597e1a9`). **1.3.3.5, the testing overhaul, is built in pull request #201** on `claude/dazzling-shannon-06l1hj` (the user, 12/4: "Read the plan and start 1.3.3.5"; the plan left the order to Claude). What it is, in the Releases table row. **What the next session needs:** (1) `docs/TESTING.md` is how every release is now tested; `AGENTS.md` has the rules. (2) `docs/OPEN_LIST.md` is the list of everything found and not fixed (about ninety entries from five reviewer walk-throughs, a bug hunt of sixteen proven calculation defects, the new walks and the plan's seven parked notes); it goes to the user with every release. (3) **Next, before the logo (1.3.3.6): three patches that empty the list**, in this order: **1.3.3.5.1 figures** (the ten open bug hunt proofs in `tests/node/bughunt1335.test.cjs`, each moved from OPEN to FIXED as it is fixed; the figures that do not tie across Portfolio Summary, Portfolio Return, Benchmarking, GP and Total Economics, Debt); **1.3.3.5.2 the sample firm ties out** (the automatic load must add everything "Load Model Fund I" adds: market data, valuations, business plans, prospects, photos, comps; sample leases tie to the rent roll; sample realism P1, P2, P6); **1.3.3.5.3 consistency and wording** (one date format, one negative style, one upload control with a mockup first, "start it where you work"). No plan agreement is needed for a fix to a defect; anything that changes how a page works (C13, C19, P4, P5) gets a mockup and the user's OK first. (4) The reviewers ran on a thinner test firm than the user's; entries marked "recheck" are looked at again on the firm `tests/e2e/fullFirm.cjs` now opens (it presses "Load Model Fund I" and "Load test scenario", as the user did on the live firm). (5) Not done in 1.3.3.5 and owed: the Snagly and QA My App plugins were not tried; the picture pass compares against 1.3.3.4 only from this release on.

**Where we left off (12/4, afternoon Pacific; an earlier state).** Live in the code: **1.3.3.3**. **1.3.3.4, stress testing on a portfolio basis, is built in pull request #200** on `claude/zealous-hawking-877nzm` after the user's "Yes to all six questions" (the row in the Releases table has what was agreed and built). **Decided by Claude while building, to tell the user:** the portfolio's odds take a few seconds and show a percentage while they are worked; a single market's standard deviations and "Has the bell curve held up?" stay on an asset's page; on a phone the whole portfolio can be replayed but not moved by hand (the sliders are a computer's, as before); Reset all on the whole portfolio also clears every asset's own stress. **The testing discussion of 12/4** is recorded in the new 1.3.3.5 row: the user is losing confidence in the end-to-end testing; Claude took the decision that **the next release is a testing overhaul (1.3.3.5)**, with the firm's logo moving to 1.3.3.6 and Setup and Administration apart to 1.3.3.7; the user added the plugins QA My App, Snagly and QA Bug Hunter ("added"; "I also added QA Bug Hunter"), and asked for a usage credit, which only Anthropic support can give. **The order (changed 12/4: Sales and marketing moved to last at the user's question, so its materials show the tested product):** 1.3.3.4, 1.3.3.5 testing overhaul, 1.3.3.6 logo (and the test firm's name in the logo's yellow), 1.3.3.7 Setup and Administration apart, 1.3.4 New firm setup and onboarding (with History and Undo), 1.3.5 Brokers, 1.3.6 Maintenance Requests, 1.3.7 Capital Raising, 1.3.8 Treasury, 1.3.9 End-to-end test, 1.3.10 Sales and marketing. **The independent test reviewer (pr-test-analyzer) on 1.3.3.4 found four defects, all fixed before the user saw the release:** an asset with no return left out of "Lowest asset IRR"; a portfolio return that cannot be worked read as "Highly unlikely"; a standard deviation typed on one asset's page carried to every market in the portfolio's odds; an asset whose market lacks a year's history left unmoved without saying so. It also found the tests compared the code with itself; added: pinned figures of the sample fund (34.0%, 28.6%, 11.5%), each factor alone in the right direction, two routes to one figure, the common draw against markets drawn apart, and a tie to Portfolio Return's own page. **Also added from it:** a note on the whole portfolio saying how many loans have a cap or swap (a +100 bp rise moves the sample portfolio by 0.03 points, which would otherwise look broken). **Mockups from now on (the user, 12/4):** "Send computer-width mockups for computer features from now on." (in AGENTS.md; a phone still gets a reading check of every page). **Next:** green tests and the user's OK to merge 1.3.3.4, with its link and notes; then scope 1.3.3.5 with the user before any code. **A new session is worth recommending once 1.3.3.4 is merged** (this one has been summarised twice); this paragraph and the 1.3.3.5 row hold what it needs.

**Where we left off (12/4, morning; an earlier state).** Live in the code: **1.3.3.3** (PR #198 merged). **1.3.3.4, stress testing on a portfolio basis: the phone mockup is sent, nothing is coded** (`docs/mockups/stress_1334_*.png`, figures worked from Model Fund I with `lib/stress.js`, `lib/stressSigma.js`, `lib/backtest.js` and `lib/fundTimeline.js`: plan 34.0%; +3.0 pts vacancy, +100 bp, +0.50 exit cap on all nine assets gives 28.6%; a replay of 2009 gives 11.5%). **Six questions wait for the user's answers** (Claude recommends yes to each): (1) "Whole portfolio" is the first line of the page's own picker and the page opens on it; (2) the same move for every asset, not the same number of standard deviations; (3) a replay uses each asset's own market history; (4) the portfolio's odds assume the markets move together (one draw a year, sized by each market's history: about 1 year in 4 for the stress above, against 1 in 71 if independent); (5) an asset's own stress adds to the portfolio's; (6) one portfolio at a time, the firm-wide stress later. Not in 1.3.3.4 unless the user says so: saving a named scenario, the portfolio stress in a report. The bars of the histogram in picture C are drawn by hand; every figure is worked. **Next:** the user's answers, then record the scope here, then code on `claude/zealous-hawking-877nzm`.

**Where we left off (12/3, about 5:15 pm Pacific; an earlier state).** Live: **1.3.3.3**. The user, 12/3: "ok to merge", then "both". **1.3.3.2** (PR #197) merged as `d840476` and **1.3.3.3** (PR #198, pointed at main after #197) merged as `0664fdb`, each with a merge commit and GitHub's tests green on its head; the release links and notes for v1.3.3.2 and v1.3.3.3 were sent. Neither has a database script or a sample data change. **Next: 1.3.3.4, stress testing on a portfolio basis** (the user: "all scenarios should be able to run on an asset and portfolio basis"): a phone mockup first, then the scope agreed with the user, then code. After it: 1.3.3.5 the firm's own logo, 1.3.3.6 Setup and Administration apart. **Still to tell or ask the user:** in the detailed inputs the all-in cap strike does not follow a spread changed by hand there (the Underwriter's own cap schedule does). **A new session is recommended for 1.3.3.4** (this one has been summarised once; this paragraph and the Releases table hold what it needs).

**Where we left off (12/3, evening Pacific; an earlier state of the same day).** Live: **1.3.3.1**. **1.3.3.2** (PR #197) is in GitHub's tests, waiting for green and the user's OK to merge. **1.3.3.3 is built on its own branch `claude/release-1-3-3-3`, on top of 1.3.3.2, not yet in a pull request.** The user, 12/3 evening: "Rate cap should be SOFR Only. Commitments used - whatever release you think is best. Stress testing path - whenever you think best", then "ok" to Claude's order: **1.3.3.3 the figure fixes, 1.3.3.4 stress testing on a portfolio basis (a phone mockup first, then scope), 1.3.3.5 the firm's own logo, 1.3.3.6 Setup and Administration apart.** **A correction Claude owes the user (made in the same reply as the build):** Claude had said the model caps the all-in rate. On reading `getEffectiveRate` with the sample loans it does not: the strike is kept all-in as SOFR strike + spread (`toMainInputs` in `lib/quickUnderwrite.js`), so the rate is already min(SOFR, strike) + spread. The cap IS on SOFR only and no return figure changes. What 1.3.3.3 does instead: a line under Interest Rate Rise saying when the cap or a swap keeps a rise from the borrower (`rateRiseNote` in `lib/stress.js`, from the model's own yearly rates), the field named "Cap Strike (all-in: SOFR strike + spread)", the chosen asset listed once on Return Stress Testing (`activeId` from `app/page.jsx`) so the Portfolio IRR moves, and the parts of "Commitments used incl. plans" as amounts (`commitmentsUsedParts` in `lib/capitalActivity.js`). **Known and left for later (tell the user):** in the detailed inputs the all-in strike does not follow when the spread is changed by hand there; the Underwriter's own cap schedule does. **Next:** the user's OK to merge 1.3.3.2 when green, with its link and notes; then the pull request for 1.3.3.3; then the mockup for 1.3.3.4. **A new session is worth recommending after 1.3.3.3 merges** (this one has been summarised once).

**Where we left off (12/3, early evening Pacific; an earlier state of the same day).** Live: **1.3.3.1**. **Built, in its pull request (#197), not merged: 1.3.3.2, Reset on the pages where figures are tried out, and Property Use Mix.** Scoped with the user first (four answers: "All six", "Leave it out", "Ask first", "Replace both"; the row in the Releases table has the pages and what "default" means on each). Built: `lib/reset.js` (the one list), `components/ResetButton.jsx`, the button on Sell/Hold Analysis, Value by method, Portfolio Impact, the Refinance planner, Distribution Analysis and the Risk report's TI scenario; "Reset to base plan" and "Put every rate back to where it starts" removed; "Office and industrial mix" renamed Property Use Mix on its three pages; `tests/node/reset1332.test.cjs`, `tests/e2e/reset1332.e2e.cjs`, a Reset rule in the consistency walk; manual §7.118. No database script, no new sample data (the sample fund already has what each page tries). **Decided by Claude while building, to tell the user:** (1) the question before a Reset is the browser's own OK / Cancel box, as "Use for Qx" on Value by method already is; (2) on a phone no Reset is shown, since a phone cannot change the figures either, except on Return Stress Testing, where a replay of a year works on a phone and moves the factors, so its Reset stays (found by the consistency pass, which first flagged the button for its 40px phone height; the rule now expects 40px on a phone); (3) on the three pages that save nothing, a Read Only person can press Reset; (4) on Portfolio Impact the portfolio chosen at the top is not put back (it chooses what is shown); (5) Sell/Hold counts a decision date other than today as a change, so a date kept from an earlier day lights Reset. **Three things the user raised while it was being built, each in a paragraph below and none coded:** the four parts of "Commitments used incl. plans" shown on the Capital & dry powder card (proposal waiting for the user's yes, and whether it rides with 1.3.3.2); stress testing on a portfolio basis (its own patch, to scope); the name Property Use Mix (decided, built here). **Next:** the user's OK to merge 1.3.3.2 once GitHub's tests are green; then, in the order the user chooses: the Capital & dry powder card, portfolio-level stress testing, 1.3.3.3 the firm's own logo, 1.3.3.4 Setup and Administration apart.

**Where we left off (12/3, late afternoon Pacific; an earlier state of the same day).** Live: **1.3.3.1**, who else is on this asset or portfolio (PR #196 merged as `f06e41c`). The user, 12/3: "1.3.3.1 is live: I ran supabase/release_1_3_3_1.sql and the two-person check with Ed passed." So the one thing Claude could not test, the live channel with two signed-in people, is confirmed by the user. Nothing of 1.3.3.1 is open. **Next: 1.3.3.2, Reset on modelling pages** (the user, the same message: "scope it with me before coding"): started in a new session; nothing is coded until the pages and the meaning of "default" on each are agreed and written in its row of the Releases table. **Noted for a patch (the user, 12/3: "in portfolio summary, change the card 'Office and industrial mix' as we now show multiple uses. Any recommendations on what we change it to?"):** the card lists five uses (Industrial, Flex, Office, Retail, Other) and the office build-out, so its name is out of date. **Decided (the user, 12/3: "Property Use Mix. Use it everywhere."):** the name is **Property Use Mix**, written with those capitals, on Portfolio Summary, Rent Roll and Asset Business Plan → Leasing, in the manual, in How this works and in the tests that read it (`phone121`, `capitalMix1130`); no figure changes. Claude had recommended "Mix by use". It goes in 1.3.3.2 (Claude's placement, told to the user twice with no objection). Not coded yet. **1.3.3.2 is scoped (the user's four answers, 12/3): its row in the Releases table holds the pages, what "default" means on each and the rules.** **Noted for a patch (the user, 12/3, while 1.3.3.2 was being built: "In portfolio return, under Capital & dry powder, the called to date $ is not adding up to the commitments used. Is that because assets have been purchased on the sub line, and the sub line hasn't been paid down yet?"):** read in the code and answered: yes, in part. "Commitments used incl. plans" = called to date + the sub line outstanding + purchases no entry is tagged to + needs after today (`actualCapital` in `lib/capitalActivity.js`: `projectedCalls`); the small line under the figure says so but shows only the future needs as an amount, so the card does not visibly add up. No figure is wrong. Claude's proposal, waiting for the user's answer: show the four parts as amounts under "Commitments used incl. plans" (called, on the sub line, untagged, future needs) so the sum can be checked on the card, with a tie-out check that they add to the total; placed in 1.3.3.2 if the user agrees, else its own patch. Not coded. **Noted for a patch of its own (the user, 12/3, while 1.3.3.2 was being built: "In portfolio management return stress testing, all scenarios should be able to run on an asset and portfolio basis. Right now the system just allows asset level testing. Make sense?"):** read in the code and confirmed: `components/StressTest.jsx` moves the factors of ONE chosen asset; the portfolio figures on the page ("Portfolio impact", the Portfolio IRR tile) are the portfolio with only that asset stressed. There is no way to apply a stress, a replayed year, the odds or the risk-adjusted return to every asset of the portfolio at once. Claude's answer: yes, it makes sense; it is a feature, not a wording fix, so it is its own patch and is scoped with the user first (how "All assets" is chosen, whether one set of factors applies to every asset or each keeps its own, replay a real year across the portfolio with each asset's own submarket, the odds and the risk-adjusted return at portfolio level, and what Reset does there). Its place in the order is the user's to choose (Claude's suggestion: right after 1.3.3.2, before the logo). Not scoped, not coded. **Found on Return Stress Testing at the user's question (12/3 evening: "In the stress testing card, the IRR doesn't change regardless of what risk factor adjustment I make. Why is that? Seems wrong."); tried in a browser on the sample firm, each factor on three assets, not coded:** (1) **A defect.** The page's own asset list starts with the asset chosen at the top of the app (value `active`) and then lists every asset of the portfolio, so that asset is there twice. With the first entry chosen (how the page opens), the factors move the asset's own figures but the **Portfolio IRR** tile and the Portfolio impact fold never move (49.0% base, 49.0% stressed for every factor): `stressedSavedDeals` in `components/StressTest.jsx` applies `factorsById[deal.id]` and the factors are kept under `active`. Chosen by its second entry the portfolio does move (49.0% to 48.2% at +15 points of vacancy). (2) **Not explained on the page.** Interest Rate Rise moved nothing on any sample asset (IRR, DSCR, cash-on-cash all the same at +150 bps): every sample loan is floating with a rate cap that is renewed through the hold, and `getEffectiveRate` in `lib/calculations.js` limits the rate to the strike, so a rise does not reach the borrower. The model is doing what it was built to do, but the page should say "this loan is capped at x%: a rate rise above it does not change the return". To confirm with the user: whether the cap should limit SOFR only (the strike is a SOFR strike, the spread is paid on top) rather than the all-in rate, which would be a change to the model and to every return figure of a capped loan. (3) The risk-adjusted return fold does not move with the factors by design (1.2.19: it is the spread of outcomes with no factor moved). (4) Even when it works the portfolio figure moves little, because one asset of twelve is stressed: the portfolio-basis patch above. The asset's own IRR does move for vacancy, rent, exit cap, operating expenses and construction (Airport Flex Park 49.0% to 37.9% at +15 points of vacancy). Claude's placement: (1) and (2) go in the portfolio-basis stress patch, which then needs scoping. After it: 1.3.3.3 the firm's own logo (to scope), 1.3.3.4 Setup and Administration apart (agreed; mockup first).

**Where we left off (12/3, mid-afternoon Pacific; an earlier state of the same day).** Live: **1.3.3** (PR #195 merged as `921f17c` on the user's "Ok to merge" with GitHub's tests green; the user published the release, ran `supabase/release_1_3_3.sql` and checked a phone: "phone looks good"). **Built, in its pull request: 1.3.3.1, who else is on this asset or portfolio** (the user: "ok to start coding if you can"; scope answered the same afternoon: **"Same asset or portfolio"**, **"Ask before saving"**, **"Yes, one script"**). What it does: an amber badge beside "Working on:" names a colleague of the firm who is on the same asset (any of its pages) or the same portfolio, with their page; while it shows, a save the app starts by itself waits and the badge asks "… Save anyway?"; one answer holds for that asset and those people; if they leave first the change is saved. Only who and where is sent, nothing is stored; the channel is private and `supabase/release_1_3_3_1.sql` (one function, two policies on Supabase's channel table) lets only the firm's people join. **Decided by Claude while building, to tell the user:** (1) the answer holds while the same people stay on that asset, since the app saves a moment after every change and asking each time would stop work; (2) the question is in the badge, not the top bar, because in the bar it covered the firm's name; (3) Save changes in the top bar and Save in the leave box count as the same answer; (4) a name is the one the sign-in gives, otherwise the email. **Found in this release's screenshots and fixed:** at 1280px with the save box showing, the firm's name ran under the "User manual" link (there since 1.3.3); with the save box showing it is now centred only from 1536px, and `presence1331` checks it is clear of the bar's links. The consistency test (`consistency132`) gained the rule "working alone, no page shows the badge". **Not tested against the live channel** (needs two signed-in people after the script is run; manual §12.12 says how to check). **The user needs to:** OK the merge, then run `supabase/release_1_3_3_1.sql`, then check with Ed on two computers. **Next:** 1.3.3.2 Reset on modelling pages (pages and the meaning of "default" to agree first), 1.3.3.3 the firm's own logo (to scope), 1.3.3.4 Setup and Administration apart (agreed; mockup first). A new session is recommended for those.

**Where we left off (12/3, afternoon Pacific; an earlier state of the same day).** In the code: **1.3.3**, the phone "view and act", Report a problem, "Working on:" and the firm's name in Georgia (PR #195; the user's "ok to merge when ready" was given 12/3 while it was being built, so it merges once the tests here and on GitHub are green). **The user has one script to run in Supabase: `supabase/release_1_3_3.sql`** (until then Report a problem says it is not set up yet; nothing else changes). **Next, in order, each agreed with the user before coding:** 1.3.3.1 (the editing badge), 1.3.3.2 (Reset on the modelling pages), 1.3.3.3 (the firm's own logo), 1.3.3.4 (Setup and Administration apart: a mockup first). A good point for a new session: the 1.3.3 row of the Releases table and manual §7.116 hold everything the next one needs.

**Where we left off (12/3, early afternoon Pacific; an earlier state of the same day).** In the code: **1.3.2.3**, the top bar tidied (PR #194 merged as `7397359`). **1.3.3 started in a new session** (the user, 12/3: "Read the plan and start 1.3.3"). Nothing of 1.3.3 is coded yet: the session first confirms the scope with the user, including how "Report a problem" sends and where reports are kept. **Two items added to 1.3.3 by the user in the same message (in the 1.3.3 row of the Releases table):** (1) "rename Portfolio Picker to 'Working on:' everywhere, including the manual and How this works": the label beside the picker, its `aria-label`, the "How the Portfolio Picker works" box, every sentence in the app and in `docs/USER_MANUAL.md` that names it, and the tests that read the label (`picker1239`, `flow1222`, `delinquency1137`, `phaseZ`, `design120`); it replaces the 1.2.39 name (the user then: "I like Portfolio Picker"). Notes in this document written before today keep the old name. (2) "set the firm's name in the bar in a serif typeface (Georgia style, matching the initials on the firm's mark) so it stands out from the rest of the app": the `firm-name` span in `app/page.jsx` takes the same font family as the letters in `components/FirmMark.jsx` (Georgia, then Times New Roman, then serif), on a computer and on a phone; the size and the place in the bar stay as built in 1.3.2.3. Claude's placement, told to the user: both go in 1.3.3 itself, not a patch of their own, because they were asked for with it and touch the same bar and manual sections. The consistency walk gets a rule for each (no page says "Portfolio Picker"; the firm's name is in the mark's typeface).

**Where we left off (12/3, about noon Pacific; an earlier state of the same day).** Live: **1.3.2.2**. **Built, waiting for GitHub's tests and the user's OK: 1.3.2.3, the top bar tidied** (the user, 12/3: "Moved the saved button in the footer. Move the Setup Button to the right side of the header. Leave User Manual and Change Log where it is. When someone hovers over the setup button have a dialogue box appear that explains how they setup function works."). Built first with Setup last on the right; the user, on seeing it: "I want to move the setup button somewhere where it catches the users eye. I thought the the right side of the header, after the logo box, was best, and move the firm name to the center of the page in bold letters". So: Setup sits right after the logo (`setupButton` in `app/page.jsx`); the firm's name is in bold in the middle of the bar on a computer (beside the logo on a phone; in line beside Setup while the save bar shows under 1280px, where the middle has no room), at 18px (the user: "make the firm use larger font"); and a mark for the firm right of its name (the user: "Come up with a ficticious logo and add it to the right of the firm's name. Make the logo noticeably different than Baywise's logo, and use colors other than blue."): `components/FirmMark.jsx`, a round green seal with a gold ring and the firm's initials from `lib/firmMark.js` (TCP), drawn from the name so every firm gets one; a firm's own uploaded logo is row **1.3.3.3**; a box under it on hover or keyboard focus says how Setup works (the first hover box in the app; it replaces the browser's tooltip on that button); the saved time is in a footer on every page (`page-footer`; on Home it follows the version number), on a phone too (it left the menu's first line). Claude's reading, told to the user: "the footer" is at the bottom of every page, not only Home, so the saved time can be seen wherever you are. Tests: `setup124`, `firstopen132`, `design120`, `phaseZ` updated; `consistency132` has a new rule (the saved time only in the footer, the footer last on every page). The user's question on the bar: the word right of the logo is the firm's name as saved in the firm's record (1.3.2); on the live site the firm is named "Baywise", so it reads the same as the logo. The user then asked for the rename ("Let's call this firm Test Capital Partners"): done 12/3 on the live database by Claude at that request, one row, the name only, then "LLC" added at the user's next request ("add LLC after the firm name"): the firm is **Test Capital Partners LLC** (recorded in the manual, §3). **New idea recorded (the user, 12/3: "on each page that has a modeling tool, didn't we discuss adding a Reset button to return the page to it's default?"):** what exists today is **Reset view** beside the picker on every page (1.2.22) and **Reset** / **Reset all** on Stress Test (1.2.12, 1.2.20); a Reset on every other modelling page was not built. It is row **1.3.3.2** below, to be scoped with the user (which pages, and what "default" means on each) before coding. The three earlier ideas stay placed: "Report a problem" in 1.3.3, the editing badge as 1.3.3.1, History and Undo in 1.3.5. **Next after 1.3.2.3: 1.3.3, the phone "view and act"**, in a new session ("Read the plan and start 1.3.3"); it confirms the scope with the user before coding. Parked: Apple sign-in setup. **Done by the user 12/3 ("I downloaded all files and asked baywise a question. they both work"):** Download all files, and a real Ask Baywise question. Google sign-in does not return to a preview (the preview's address is not on Supabase's redirect list); the user: "I don't care about google sign on for previews - I'll just login" (email and password on previews; nothing to change). Still with the user, none blocking: one real upload; a restore on a throwaway copy; the "Point in time" tab of Supabase's backups.

**Where we left off (12/3, about 11:20 am Pacific; an earlier state of the same day).** Live: **1.3.2.2** (Continue with Apple greyed out; PR #193 merged as `73f7fb6` on the user's OK with GitHub's tests green; release link and notes sent). **The three ideas left over from 1.3.2 are placed (Claude's suggestion, the user: "ok. Do that"):** "Report a problem" button in **1.3.3**; the "someone else is editing this" badge as **1.3.3.1**, right after it; History and Undo per record in **1.3.5**. The Releases table has all three. **Next: 1.3.3, the phone "view and act"**, in a new session ("Read the plan and start 1.3.3"): it is agreed in principle with a mockup (`docs/mockups/phone_rule_*.png`), so the new session confirms the scope with the user, including how "Report a problem" sends, before coding. Parked at the user's choice: Apple sign-in setup. Still with the user: press Download all files once (it clears the red box on Home), one real upload and one real Ask Baywise question; a restore tried on a throwaway copy; the "Point in time" tab of Supabase's backups.

**Where we left off (12/3, about 11:15 am Pacific; an earlier state of the same day).** Live and published: **1.3.2.1** (headings the same size; PR #192 merged as `20afbd1` on the user's "Ok to merge" with GitHub's tests green; the user: "Published"). **1.3.2.2, in its pull request, not merged** (the user, 12/3: "Grey out the Apple Sign-in button for now and we'll come back to that later"): Continue with Apple is grey, marked "coming soon" and cannot be pressed (`ready: false` on Apple's line in `lib/signIn.js`; remove it once Apple's side is set up). Apple sign-in setup is therefore parked, at the user's choice. **Next: 1.3.3, the phone "view and act"** (agreed, mockup `docs/mockups/phone_rule_*.png`, not built), in a new session the user said they will start shortly. Open items are in the paragraph below.

**Where we left off (12/3, about 8:15 am Pacific; an earlier state of the same day).** Live and published: **1.3.2 Navigation** (PR #191 merged as `17a9b5d` on the user's "1.3.2 is ok" with GitHub's tests green; the user: "Published", release v1.3.2 read back on GitHub). A colleague, Ed, signed in on the live site as an Admin (the user: "Ed's access is correct"). **The user's answers to the four open questions (12/3: "Keep, ok, change to be consistent, ok"):** (1) Rent Delinquency keeps "Choose a portfolio" first; its all-portfolios table stays unreachable in a firm with several portfolios, by choice. (2) Opening an item from Home moves the Portfolio Picker to that asset's portfolio and it stays: fine. (3) The headings of the Underwriter and Portfolio Return become 22px like every page: **1.3.2.1**, in its pull request, not merged; `tests/e2e/consistency132.e2e.cjs` has the new rule "every page's name is the same size". (4) The red "never been downloaded" box on Home stays as it is until an Admin presses Download all files. **Next:** 1.3.3, the phone "view and act" (agreed, not built), best started in a new session. Still not built from 1.3.2, to place with the user: History and Undo per record, the "someone else is editing this" badge, the "Report a problem" button. Still with the user: Download all files once, Apple sign-in setup, one real upload and one real Ask Baywise question; a restore tried on a throwaway copy.

**Where we left off (12/3, about 6:45 am Pacific; an earlier state of the same night).** Live and published: **1.3.1.2**, the backup of uploaded files (PR #190 merged on the user's "ok to merge" with GitHub's tests green; the user: "Published"). Its setup is done on the live project: the user ran the script, Claude added the function at the user's request, and at the user's "run it now" the first copy ran: 125 of 125 uploaded files in the backup folder, none failed. **Left for the user on backups:** press Download all files once in Setup → Firm and keep the zip outside Supabase. **1.3.2 Navigation is built, green here (133 Node suites, 104 browser suites, the consistency walk clean) and in its pull request; it is NOT merged: it waits for the user's look and OK.** Three things in it are Claude's or the helper agent's calls for the user to confirm: (1) Rent Delinquency is under the "Choose a portfolio" rule like every Property Management page, so in a firm with more than one portfolio its side-by-side table for all portfolios is no longer reachable (taking `delinquency` out of `PORTFOLIO_FIRST_TABS` in `lib/tabs.js` brings it back); (2) an item opened from Home, a function's home page or the Closing Calendar moves the Portfolio Picker to that asset's portfolio so the page opens without asking, and the picker stays there until changed; (3) the new headings on Underwriter and Portfolio Return are the smaller size those two pages already used, not the 22px of most pages. Not built in 1.3.2: History / Undo per record, the "someone else is editing this" badge, "Report a problem" (to place with the user). **Next, in order:** the user's review of 1.3.2; then 1.3.3, the phone "view and act" (agreed, not built). **Still with the user:** Apple sign-in setup ("we will fix it tomorrow"), the two added people signing in, one real upload and one real Ask Baywise question. A new session is recommended once 1.3.2 is merged: this one has been summarised more than once.

**Where we left off (12/3, about 3:30 am Pacific; this paragraph is the current one, the next is the earlier state of the same night).** Live: **1.3.1.1** (1.3.1 Setup merged as PR #188; 1.3.1.1 layout findings merged as PR #189, `190c463`; the user published both and confirmed the live site). **In its pull request, not merged: 1.3.1.2, the backup of uploaded files (PR #190)**, reworked overnight to stay in Supabase with a Download all files button (the paragraph "1.3.1.2, uploaded files backed up" above). It needs from the user: the OK to merge; `supabase/release_1_3_1_2.sql` run in Supabase; the function `backup-files` added with Verify JWT off (the user adds it, or tells Claude to); then Back up now and one Download all files on the live site. **Built on its own branch, not merged: 1.3.2 Navigation** (the side menu, a home page per function, the consistency walk `tests/e2e/consistency132.e2e.cjs`); its first full browser run found a page that would not load (`savedClock` used before it was defined, and a local `savedAt` hiding the imported one, in `app/page.jsx`) and a build error (a second `tab` in `components/ClosingCalendar.jsx`), both fixed; it goes on top of 1.3.1.2 (its manual section becomes §7.115) and merges only with green tests, a clean consistency walk and the user's OK ("ok to merge whatever you an tonight" was for that night and that condition). **Agreed, not built: the phone "view and act" as 1.3.3, which moves Sales and marketing to 1.3.4 and the releases after it down one (the lists below still show the earlier numbers; the renumbering is written with 1.3.2's plan changes on its branch and lands with it).** **Sign-in, found and fixed live with the user that night:** email worked; Google and Apple answered "Unsupported provider: missing OAuth secret". Google: the user added a client secret (client "BayWise") and the redirect address in Google Cloud, made the consent screen External and published it, and confirmed "google login worked!!!!". Google will not show the Baywise name and logo on its screen until the branding is verified (the paragraph on Google's sign-in screen above). Apple: nothing is registered on Apple's side yet; the user: "leave the apple button; we will fix it tomorrow" (steps were given in chat: an App ID, a Services ID, a key, then the values in Supabase; the key file is never sent to Claude). **Still with the user from the v1.2 walk-through:** Apple sign-in, one real upload, one real Ask Baywise question, and what the two added people see when they sign in. **Backups still open:** one restore tried on a throwaway copy of the database; the "Point in time" tab.

**1.3.2, the mockup's five questions: agreed (the user, the night of 12/3, on `docs/mockups/nav_132_*.png`: "yes to all of your questios").** (1) Finance and Library have a home page too, the same page as the other functions. (2) On a phone the saved time and Sign out are at the top of the ☰ menu; the bar keeps the logo, the firm's name and ☰. (3) A function's home page always shows all portfolios and says so under its title; the picker is left as it is for the other pages. (4) The way back to a function's home is the blue pill above the title, on every page of a function. (5) Home's groups: assets with past-due items first, then by number of items; five groups, then "Show more". All five are what was built overnight.

**1.3.2, the first full browser run and what it changed (12/3).** The first full run of the browser tests on 1.3.2 had 21 failing suites. Most were older tests still looking for the old navigation (the functions in the top bar, Home in the header, Sign out beside the picker, "Leases", three choices on Upcoming Events, ten rows on Actions Needed); each now checks the same thing on the new navigation, none was removed or loosened. The rest were real and are fixed in the app: (1) on a phone with unsaved changes the Save box pushed ☰ off the bar (it now takes the room of the firm's name and the subtitle); (2) the ✕ in the bar was under the grey behind the open phone menu; (3) Underwriter (on an owned asset) and Portfolio Return (on NAV) had no page heading; (4) ten small tables on a phone were neither cards nor in a scrolling box (Valuation, Debt, Cash Flow, Portfolio Summary, Portfolio Debt, Reports); (5) an item opened from Home, a function's home page or the Closing Calendar stopped on "Choose a portfolio" instead of opening its asset: the Portfolio Picker now moves to the asset's own portfolio, as it does for a report opened from the Library. **For the user to confirm:** under "All portfolios" Rent Delinquency now asks for a portfolio first, as the rule agreed on 12/3 says for every Property Management page, so its table of all portfolios side by side shows only in a firm with one portfolio; if the user wants that table back, Rent Delinquency comes out of `PORTFOLIO_FIRST_TABS` in `lib/tabs.js`. Two new checks so a page that will not load is caught at once: `tests/node/load132.test.cjs` (nothing read before the line that defines it; no local name hiding an import) and `tests/e2e/firstopen132.e2e.cjs` (the app opens with no page error signed out, on a computer, on a phone and as a viewer). The consistency walk counts its pages from `lib/tabs.js` (45 pages and 7 function home pages, 52; the test had asked for 53).

**Open question, for future consideration only (the user, the night of 12/3): "is the phone version getting too convoluted? Should we consider not included all app functionality in a future release? don't do anything yet".** Nothing built, nothing decided. Claude's view, given the same night: keep every page viewable on a phone, but consider making the heavy pages (wide tables, long input forms, the workflow editor) read-only there with a "best on a computer" note, so the phone is for Home, the function home pages, looking things up, approvals, Ask Baywise and a quick upload. To ask before deciding: which pages the user opens on a phone, and how the firm's other people work.

**The phone, proposal awaiting answers (the user, the night of 12/3): "Users are almost always on a computer. The phone should be to view things and address items that need immediate attention only. What do you suggest?"** Claude's proposal, not built and not agreed: the phone is "view and act". On a phone: Home, the function home pages, every page readable (answer and key figures first), and acting on what is urgent (a workflow step or approval, marking an item done, opening a document, Ask Baywise). Not on a phone: editing (underwriting inputs, Loan Setup, rent roll, plans, scenarios, Setup, the workflow editor); those pages say "To change this, open Baywise on a computer." One rule in one place, a mockup first, and the consistency test checks every page follows it. Open: keep a quick upload on the phone; keep Ask Baywise on the phone (Claude: yes); when (Claude suggests right after 1.3.2, since it makes every later release cheaper).

**The phone: agreed in principle (the user, the night of 12/3: "no upload on phone. one rule in place as you describe. Whenever you think is best.").** The phone is "view and act": every page readable, urgent items acted on (a workflow step or approval, marking an item done, opening a document); no editing and no upload on a phone; one rule in one place. Claude's timing: the release right after 1.3.2, mockup first (the mockup also shows Ask Baywise on the phone for the user to confirm; not yet answered). The releases after 1.3.2 move back one place; the new order is shown to the user before the Releases table is renumbered. Until then no further work goes into phone editing screens. Not built.

**The phone, Ask Baywise: agreed (the user, the night of 12/3): "ask baywise should be on the phone, but it should only be able to act on what we decided... It shouldn't override the rules."** On a phone Ask Baywise answers, shows figures and opens a page or a document; it does not change data, read a document into the app or save a draft that edits something, and answers in these words (the user, the same night): "Sorry - that task is only allowed on a computer". The pages use the same sentence where a phone cannot edit (the user: "yes"), in place of the earlier "To change this, open Baywise on a computer." It is held by the same single phone rule as the pages, and the consistency test checks that it cannot be a way around the rule. Not built; in the phone mockup.

**The phone mockup: agreed (the user, the night of 12/3, on `docs/mockups/phone_rule_*.png`: "yes to all questions... Approvals should be allowed in addition to what we defined").** (1) A phone is a screen under 640 wide; tablets and narrow computer windows keep editing. (2) The portfolio and asset pickers work on a phone. (3) Approvals are allowed on a phone: Approve, Send back, and a short note with either; nothing else is typed. (4) Sign-in and Sign out unchanged. **Telling people what a phone allows (the user: "Should we also tell the user what is allowed from a phone?"); agreed (the user: "yes"):** a link in the phone's ☰ menu, "What you can do on a phone", to the Yes / Computer list; one line the first time Baywise opens on a phone, with Dismiss; Ask Baywise answers "what can I do here?" from the same list; the manual has the list. All read the one rule. Not built.

**Five decisions (the user, the night of 12/3: "yes to all").** (1) "How this works": one link per page, under the heading, on all 33 pages that lack it (not one per box); the three pages with a note of their own move onto the standard link. In 1.3.2. (2) New Loan Setup keeps its place, just below the Debt page's answer and four figures (answer first is the pattern on every page); the rename stands. (3) Home's Upcoming Events stays in date order, not grouped by asset. (4) A page about one asset opened from the menu asks which asset; a page that lists things across assets (Current Leases, Tenant Credit, Property Taxes, Insurance and the like) opens on all assets, as built. (5) The phone release is 1.3.3 and the releases after it each move back one (Sales and marketing 1.3.4, New firm setup 1.3.5, Brokers 1.3.6, Maintenance Requests 1.3.7, Capital Raising 1.3.8, Treasury 1.3.9, End-to-end test 1.3.10). Notes in this document written before that night use the old numbers.

**1.3.1 checked live by the user (the night of 12/3, after publishing): "signed in successfully. Looks right".** Still with the user: what the firm's two other people see when they sign in (the user: "the other users will need to wait until tomorrow").

**Where we left off (the night of 12/3): 1.3.1, Setup, is live in the code (merged 12/3 as PR #188, `f15db0d`, on the user's OK with GitHub's tests green; the user ran `supabase/release_1_3_1.sql` and publishes the release). 1.3.1.1, the layout findings patch, is built and in its pull request (#189), to merge when green (the user's OK given 12/3). Next: 1.3.2 Navigation, built overnight on its own branch from the mockup, not to merge until the user has reviewed it and answered the mockup's questions. The short v1.2 walk-through was run by Claude by script on 12/3 at the user's "go" (findings below); sign-in with Apple and Google, one real upload, one real Ask Baywise question and what the two added people see stay with the user.** The v1.3 session started 12/3 (a new session). Live: 1.2.41 (release v1.2.41; PR #186 after it was paper and tests only, no version change). The user's standing rules for the session are in `AGENTS.md` (added 12/3: reads on an iPhone, Pacific time, short messages, mockups as phone-width pictures). First steps, in the user's order: (1) the user runs the v1.2 walk-through (`docs/WALKTHROUGH_1_2.md`), and each line not ticked becomes a fix; (2) the v1.3 placement below is confirmed and the v1.3 plan made final.

**The v1.3 plan is FINAL (the user, 12/3: "yes to all" to Claude's five questions). The Releases table carries it. The order and the numbers, which replace the numbers of the recast wherever the older notes below use them:**
- 1.3.1 Setup (roles, users, workflows): unchanged.
- 1.3.2 Navigation: unchanged, plus the version number in a Home footer, the firm's name in the top header right of the logo, the saved time and Sign out beside Setup, a "How this works" link on the Portfolio Picker, and the "All portfolios" rule below.
- 1.3.3 Sales and marketing (was 1.3.7), moved up so demos on the sample firm can start after 1.3.2: the storyline with the user first, then the demo script.
- 1.3.4 New firm setup and onboarding (was 1.3.3).
- 1.3.5 Brokers, with underwriting at closing (was 1.3.4).
- 1.3.6 Maintenance Requests (new; its own small release).
- 1.3.7 Capital Raising, with the fee scenarios (was 1.3.5).
- 1.3.8 Treasury (was 1.3.6); its own mockup and scoping first.
- 1.3.9 End-to-end test (was 1.3.8); testing with real users follows it.
- **The "All portfolios" rule, agreed in full (points 1 to 4 below).**
- **Next:** a phone-width mockup of 1.3.1 for the user before any code; the v1.2 walk-through is with the user, and each line not ticked becomes a fix.

**1.3.1 mockup CONFIRMED (the user, 12/3: "yes to all your 7 questions"); 1.3.1 can be built to it.** `docs/mockups/setup_131_mockup.html` with nine phone-width pictures (`setup_131_A-people.png` to `_H-inuse.png`, `_Q-questions.png`). Screens: A Setup, People (one role per person; the last Admin cannot be removed); B Setup, Roles (one table of what Developer, Admin, User and Read Only can do); C the grey "Set up a new portfolio" button with its reason for a User; D Setup, Workflows (Baywise defaults and the firm's own, Edit and Copy, "Set up a new workflow", "Put back the Baywise default"); E a new workflow from a template or blank; F the step list (drag to reorder; four fixed kinds of step: Task, Document, Approval, a check Baywise does); G one step (approvers all or any one, if not approved, due, reminder, tell when done); H the workflow on a deal with Approve and Do not approve. Seven questions, each DECIDED as Claude recommended: (1) Developer is Admin plus sample data and diagnostics, held only by the user; (2) Administrator becomes Admin, Editor becomes User, Viewer becomes Read Only; (3) what a role can do is fixed per role in the first cut; (4) approvers are named people, all or any one, never Read Only; (5) reminders on Home first, email in a later patch; (6) Claude drafts a Leasing step list in 1.3.1, Property Management comes with 1.3.6; (7) Asana gets its own mockup after the workflows run.

**The short v1.2 walk-through, run by Claude by script (12/3; the user: "go with you test and proceed coding").** On a copy of the live code (1.2.41) with the fictional sample firm, signed in as an Admin, on a computer (1440 wide) and a phone (390 wide): Home and all 45 tabs, a Performance Report exported to PDF, and a sale's IC memo. The script looked for blank pages, error messages, broken values (NaN, undefined), anything wider than the screen, and errors behind the scenes; Claude then read every phone picture.
- **Passed:** every page opened on both sizes with figures; no error, no blank page, no broken value; no page wider than the phone screen; the asset list at the top changed Rent Roll, Leases and Debt; the Performance Report exported (15 pages, none cut off); the sale's IC memo has Market and comps after Returns.
- **Findings, all layout, to be patched (the user, 12/3: findings are patched "in this release"; they go in a 1.3.1 follow-up patch or with 1.3.2 Navigation, whichever the user chooses):** (1) Acquisition Documents on a phone: the "Deal or asset" list runs off the right edge. (2) Disposition Documents on a phone: a table that runs off the side with file names cut, where the other pages have cards. (3) Phone headings where the title or description is squeezed beside buttons, a tick box or the portfolio's name: Offers, Assets for Sale, Track Record, Portfolio Summary, Distribution Analysis, Portfolio Return. (4) Asset Return has a second asset list beside its title (the rule since 1.2.39 is one asset list, at the top). (5) Valuation and Rent Delinquency show no asset list at the top; Rent Delinquency has its own "All assets" filter. Decide: add the top list or leave them portfolio pages and take them off the walk-through line. (6) Document Library cards show the file's internal tag in the title (for example "[gp-agreement:gpp-…]") and the status badge sits over it on a phone. (7) Active Leasing's Total card on a phone shows two numbers with no labels. (8) The small outlined buttons on phone cards (Open, Valuations, Add prospect) do not look like the app's other buttons.
- **To check, not confirmed as faults (the test firm is the browser tests' cut-down sample firm, so these may be its doing):** Disposition Documents under Model Fund I lists a joint venture's closing statement with the raw id "sample-jv-1 · removed sale"; Portfolio Summary shows capital called $0 where Portfolio Return and the report show $7.89M called, and deployed $39.71M against $39.21M invested; Comps, Market Data, Track Record, Disposition Candidates, the acquisition IC Memos list and Airport Flex Park's business plan were empty.
- **Decided by the user (12/3, before going to bed: "1 whatever you think is best, 2 go with your suggestion, 3. go with your suggestion"):** the findings are patched in their own small release right after 1.3.1, numbered **1.3.1.1**, so 1.3.2 stays Navigation; Valuation and Rent Delinquency stay whole-portfolio pages with no asset list at the top, and the walk-through's line is reworded (finding 5 closes that way). **Overnight, with no merge and no change to live data (the user: "I want you to continue everything you can overnight"):** finish 1.3.1's tests to green; check the three unconfirmed items against the full sample; build 1.3.1.1 on its own branch on top of 1.3.1; draw the 1.3.2 Navigation mockup (pictures only, no 1.3.2 code); keep the plan and manual current.
- **(9) Found by the user on the live site (12/3: "there is not upload feature on the document library for me to test"):** the Document Library's upload is in a closed fold ("Upload document · Open") and is easy to miss. Fix: a plain Upload document button at the top of the page.
- **The user's part:** Ask Baywise worked on the live site (the user, 12/3: "ask baywise worked"). The two added people sign in on 12/4 ("two people logging in will happen tomorrow"). The upload worked (the user uploaded a test document to Canal Street Workshops on 12/3, Claude confirmed it in the live data read-only, the user deleted it with the card's Delete button and Claude confirmed it gone; Supabase refuses a file deletion through the database connection, so Claude could not delete it). Still open: sign in with Apple, Google and email.

**The user's go-aheads of the night of 12/3 (Pacific), recorded as given:** "ok to merge 1.3.1 when ready then continue coding 1.3.2"; "you can also merge the small findings patch 1.3.1.1 when ready"; "ok to your note on 1.3.2" (a mockup first, and only what this plan lists as agreed is built; anything needing a judgment call is left out and listed for the morning; 1.3.2 stays unmerged in its own pull request). `supabase/release_1_3_1.sql` was run by the user that night ("sql ran successfully"); a read of the live data confirmed the Developer mark is on the user's row in each of the user's three firms and that nobody else's role changed. On work beyond 1.3.2 (the user: "if there is anything you can start coding beyond 1.3.2 tonight go ahead so we don't lose time tommorrow"): nothing after 1.3.2 is agreed in enough detail to code, so the rule of 12/3 holds ("Don't code v1.3 until we've agreed the plan"); if time is left Claude draws the 1.3.4 New firm setup mockup with its questions and drafts a storyline for 1.3.3, for the user to answer in the morning.

**Also for 1.3.2 (the user, the night of 12/3, while 1.3.1 was in GitHub's tests): "in the home landing page, make the default display show items one month out, and create an additional option to display 3 months out".** Read as Home's Upcoming Events: it opens on the next month; a second choice shows the next three months (today's default); the 12-month and past views stay. Built in 1.3.2 with the rest of Home's changes.

**Also for 1.3.2 (the user, the night of 12/3): "in the debt section of asset managment, new loan setup should be the first tab and be renamed New Loan Setup".** On Asset Management, Debt, the loan setup tab is first in the row and is called New Loan Setup. Built in 1.3.2 (the findings patch, 1.3.1.1, stays what the user OK'd).

**Idea, to scope (the user, the night of 12/3): "each section should get a how this works link".** Not built. To ask first: every page (some have the link today, `components/HowThisWorks.jsx`), or every box within a page; then where the words come from (the manual's section for that page, as today). Claude lists the pages that have the link and those that do not, for the user's answer.

**The user's answer (the night of 12/3): "every section needs it for consistency. Note the boxes that don't have it and we will confirm in the morning. We need to focus on consistency throughout the app."** Every page gets the link; not built until the list below is confirmed. Consistency across the app is a standing aim: the same thing looks and works the same on every page.
- Pages that have the link today (10 through `lib/howItWorks.js`, 3 with a note of their own): Underwriter, Portfolio Impact, Return Stress Testing (and its odds and the data service upload and Market history boxes), Distribution Analysis, Sell/Hold Analysis, GP Economics, Operator Economics; Tenant Credit, GP Partners, Total Economics. Home has it on Actions Needed, Watch List and Upcoming Events.
- Pages without it (33), to confirm: **Acquisitions** Pipeline, Comps, IC Memos, Acquisition Documents, Closing Calendar; **Asset Management** Asset Summary, Asset Business Plan, Rent Roll, Current Leases, Active Leasing, Valuation, Debt, Cash Flow, Asset Return, Return Sensitivity; **Property Management** Rent Delinquency, Property Taxes, Insurance, Property Condition, Service Contracts; **Portfolio Management** Portfolio Summary, Portfolio Return, Portfolio Debt, Benchmarking; **Dispositions** Disposition Candidates, Assets for Sale, Offers, Track Record, IC Memos, Disposition Documents, Closing Calendar; **Finance** Treasury; **Library** Documents, Reports, Market Data. Also without it: the new function home pages, Setup's tabs, and the three pages whose note is not built the standard way (to move onto `lib/howItWorks.js`).
- Still to confirm in the morning: one link per page under its heading (as today), or one per box inside a page as well.

**Also for 1.3.2, Navigation (the user, 12/3, while 1.3.1 was being built): in the Leasing section, the Leases tab is renamed "Current Leases".** First asked as "Active Leases", then changed the same day ("Sorry - let's rename it Current Leases"), which also keeps it clear of the "Active Leasing" tab beside it. Recorded, not built.

**1.3.1 BUILT (12/3, on the user's "proceed coding"; PR #187, the mockup and the seven decisions, merged 12/3 on the user's "ok to merge").** What was built, to the confirmed mockup:
- **Setup in tabs:** Setup, People, Roles, Workflows, Chat, Firm (`components/SetupPage.jsx`). A person who is not an Admin sees Setup and Roles.
- **Four roles, one table** (`lib/roles.js`, `components/SetupRoles.jsx`). The database roles are unchanged (owner, editor, viewer); they are shown as Admin, User and Read Only. A Developer is an Admin with the new `developer` mark on their row, set only in the database (`supabase/release_1_3_1.sql`), so an Admin cannot give it out. The table of eleven things a person can do is the same list the buttons ask (`can(role, what)`), so the table and the app cannot disagree. The sample data menu is the Developer's; until the script is run nobody signed in sees it.
- **People** (`components/SetupPeople.jsx`): the firm's people with their roles; add a person, change a role, remove. The last Admin cannot be removed or changed (the screen and, with the script, the database).
- **Only an Admin sets up a new portfolio:** the button is grey for others, with the reason naming the firm's Admins (Setup and Portfolio Return).
- **Workflows as data** (`lib/workflows.js`, `components/SetupWorkflows.jsx`, `components/WorkflowCard.jsx`). A workflow is a name, what it runs on and a list of steps; four fixed kinds of step (task, document, approval, check). Three defaults: Acquisitions (26 steps), Dispositions (25) and Leasing: unit lease-up (15, the user's steps of 11/28). An Admin edits, copies, adds and deletes; a default can be put back. Approvals name people, all or any one, never Read Only; with no approver named any Admin can approve. Checks read the app's own figures (preliminary memo issued, final memo issued, asset locked). The card runs on a pipeline deal and on a sale; the approvals show on the IC memo; what waits on a person shows on Home. Saved with the firm's data under `workflows` (`defs`, `runs`).
- **Sample data:** version 33. Each sample purchase and each sample sale gets a run of the default workflow, advanced to the step its stage implies, made by the same functions the card calls (`lib/sampleWorkflows.js`). Checked on what is saved (`tests/e2e/sampleSyncRecords`), and in `coverage1122`.
- **Tests:** `tests/node/setup131.test.cjs`, `tests/e2e/setup131.e2e.cjs`; the suites that read role words or open Setup updated.
- **Where the build differs from the mockup, for the user to know:** people are shown by email (Baywise holds no names); there is no "send the invitation again" (Baywise sends no email; the person signs in with that email); steps are reordered with arrows, and by dragging on a computer; a workflow that is running keeps the steps it started with, and an edit applies to the next run; the "Database and people…" button is now "Database…" since people have their own tab; reminders show on Home (email is a later patch, as agreed); Leasing's default is the user's 15 steps and no draft was needed; Property Management's comes with 1.3.6.
- **Found by the new browser test and fixed before release:** the Developer mark was dropped when the firm's data opened, so a Developer was treated as an Admin.

**Decided for 1.3.2 (first recorded as "to scope with the user"; Claude's four proposals below were agreed 12/3, "yes to all") (the user, 12/3: with "All portfolios" chosen "nearly all tabs are inconsistent. Every asset-level tab should open like Asset Summary ('Choose a portfolio' with the portfolio buttons), not drop straight into an asset like Rent Roll does"):**
- **How it is today (read in `lib/tabs.js` and `app/page.jsx`, 12/3), three behaviours:** (a) "Choose a portfolio" with the portfolio buttons (`ONE_PORTFOLIO_TABS`): Asset Summary, Valuation, the six Portfolio Management pages and Reports; (b) straight into one asset, picked quietly (`DEAL_TABS` not in `ALL_TABS`): Asset Business Plan, Rent Roll, Active Leasing, Debt, Cash Flow, Asset Return, Return Sensitivity, and the Underwriter; (c) every asset of the firm in one list ("All assets", `ALL_TABS`): Leases, Tenant Credit, Property Taxes, Insurance, Property Condition, Service Contracts, Comps, Sell/Hold Analysis.
- **Decided:** the pages in (b) that show an owned asset open on "Choose a portfolio", as Asset Summary does.
- **Proposed by Claude 12/3 and agreed by the user 12/3:** (1) the pages in (c) follow the same rule, so every Asset Management and Property Management page opens the same way, and "All assets" then means all assets of the chosen portfolio (firm-wide lists stay on Home and on the function home pages of 1.3.2, which open on all portfolios); (2) the Underwriter and Comps are left out, because pipeline deals belong to no portfolio (1.1.35); (3) once a portfolio is chosen, a page that shows one asset asks "Choose an asset" with the asset buttons in the same style, never picking one quietly; (4) one rule in one place in the code (one list in `lib/tabs.js`), with a test that walks every tab under "All portfolios".

**v1.3 scoping of 12/3. The three questions below are DECIDED as Claude suggested (the user, 12/3: "for the three decisions on v1.3 you listed, I agree with all of them!"); the placement was proposed alongside and is to be confirmed in the v1.3 session (the user: "hold off, as we'll start a new session for v1.3"):**
- Placement proposed: into 1.3.2 Navigation, the version number in a Home footer, the firm's name at the top of the landing page, the saved time and Sign out in the top header beside Setup, and a "How this works" link on the portfolio picker; into 1.3.5 Capital Raising, the fee scenario modelling (economics and portfolio impact under different fees); Maintenance Requests (a tab under Property Management listing active maintenance items by asset) as its own small release after Brokers.
- Decided: (1) the firm's name: Claude suggests the top header, right of the logo, so it shows on every page; (2) Maintenance Requests: items typed in by the team with an Excel upload first, a property manager's system (Yardi) later; (3) fee scenarios: fees (asset management fee, acquisition fee, promote and its hurdle, placement fee, and, added by the user 12/3, property management fees and construction fees) and results (the investor's net IRR and multiple, GP economics, Operator Economics (the user, 12/3: "results should also affect operator economics"), the change against today's terms).

**For 1.2.42 (the user, 12/3: "go with 8"):** GitHub's browser tests run in eight parts on eight machines (four since 1.2.23), expected to bring a run from about 45 minutes to about 25. Done on this branch in `.github/workflows/tests.yml`, `tests/run-e2e.cjs` and `tests/node/start1223.test.cjs`; the time is to be measured on its first run.

**Noted 12/3 for a later release (the user: "I don't have real documents to run against now. I'll need to source them and we can run later"):** the first real lease reading and the first real PDF rent roll reading on the live site wait until the user has sourced documents. Until then the reading is proven on sample documents and stand-in answers only.

**Live 12/3 (PR #185, `07ae822`, on the user's "Ok to merge when ready" with GitHub's tests green on the first run): version 1.2.41, leases and rent rolls read in the app, viewers, and the notes of 12/3** (built 12/3 on top of 1.2.40 while it was in GitHub's tests; one script, `supabase/release_1_2_41.sql`, run by the user 12/3 ("SQL ran successfully") and read back as in place; the Chat function deployed by Claude 12/3 (its version 5) on the user's "go ahead an update the chat function in supabase"; `SAMPLE_DATA_VERSION` stays 32).
- **Built, the function:** `supabase/functions/chat/readDoc.ts`: `READ_TYPES` adds `lease` and `rent_roll`; `LEASE_GROUPS` (the app's template), `LEASE_PARTS` (three parts, so an answer fits the time a function may run), `LEASE_PROMPT`, `RENT_ROLL_PROMPT`, `buildWideParams` (the last file carries a cache mark; the instructions are the same for every part), `leaseFrom`; `core.ts` passes the part, `VERSION` 1.2.41, `ERRORS.viewer`.
- **Built, the app:** `lib/leaseRead.js` (`readLease`: part 1, then 2 and 3 together; `joinLease`, `readSummary`); `components/Leases.jsx` (Read this lease, the review, Save; the old way in a `Fold`); `lib/loanRead.js` reads `rent_roll`; `components/RentRollRead.jsx` on `components/UnitRoll.jsx` (a PDF is filed, read, compared by `rentRollDiff`, ticked, applied by `applyRentRollPicked`).
- **Built, viewers** (the user, 12/3: "view only access should not be allowed to submit AI requests", "yes", and "I'd like view only user to be able to see that the function exists, just not use it"): `supabase/release_1_2_41.sql` (`chat_gate` answers a viewer no, reason `viewer`, before the Chat list); `ChatBox viewer`, `lease-read-viewer`, `rr-read-viewer` show it greyed with one line.
- **Built, the notes of 12/3:** Home's Upcoming Events has its choices under the header (`calendar-tabs`: next, year, past), as Actions Needed ("I like the navigation of actions needed better"); Stress Testing is Return Stress Testing, right after Portfolio Return (`lib/tabs.js`).
- **Tests:** `tests/node/leaseread1241.test.cjs` (34), `tests/e2e/leaseread1241.e2e.cjs` (29); eight older Node suites and two browser suites updated for the new names.
- **Live data, 12/3, at the user's request:** two people added to the firm (an owner with Chat; a viewer without). Recorded in the manual's §3.
- **Not yet confirmed on the live site:** a first real lease and a first real rent roll read end to end (the readings in the tests are stood in for). To do with the user after the merge, on a fictional or the user's own document.
- **For v1.3, the user's ideas of 12/3 (scoping only):** the version number moves to a footer on the Home page (with 1.3.2, Navigation); the firm's name at the top of the landing page (where, to be discussed); a new tab under Property Management, Maintenance Requests, listing all active maintenance items by asset (to be scoped); a "How this works" link on the portfolio picker; the saved time and the Sign out button move to the top header, next to Setup; in the Capital Raising tab, a modelling function that lets a user run the economics and the portfolio impact under different fee scenarios (to be fully scoped in v1.3).
- **Next:** the v1.2 walk-through and the first real readings; then v1.3 as recast.

**Live 12/3 (PR #184, `d7fafee`): version 1.2.40, comparable sales in the disposition IC memo** (built 12/3 on top of 1.2.39 while it was in GitHub's tests; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **Asked:** the user, 12/3: "did we add comps to the disposition IC memo?" (no: only the acquisition memo had them), then "please add them", and "Yes" to the plan (a "Market and comps" section after Returns; the acquisition memo's comps; one line setting the sale against them; a plain line when there are none).
- **Built:** `lib/icMemo.js` `DISP_SECTIONS` has `market` after `returns` (thirteen sections); `lib/icMemoSale.js` `buildDispositionMemo({ comps })` builds the section (this sale's row from `netProceeds`, then the comps; the wording with the comps' average and range per SF and cap rate; open with no comps); `components/IcMemoPage.jsx` passes `compsNear` for the asset (its state, city, submarket). No sample step: the memo is built when opened, and a saved sample memo keeps its own edits only.
- **Tests:** `tests/node/memocomps1240.test.cjs` (12 checks); `tests/e2e/memo126.e2e.cjs` (two more checks, 37).
- **Numbering:** leases and rent rolls read inside the app, planned as 1.2.40, is now 1.2.41: it needs a mockup and the user's OK before it is built, and the comps were ready. Nothing else in the v1.2 plan moves.
- **1.2.41 mockup, confirmed 12/3** (`docs/mockups/leaseread_1241_*`; the user: "yes to all your recomendations"): (1) the copy-and-paste way stays, folded away; (2) a PDF rent roll shows its changes unit by unit and the user ticks what to apply, while Excel and CSV keep replacing the whole roll; (3) Read is for the people Chat is turned on for, under the same monthly limit, as with loan documents; (4) all of a lease's files are read together, in order, so an amendment overrides the lease. The Chat function needs its update deployed with the user's OK.
- **Access check, 12/3 (live data, read only):** the firm has one member, the owner. Two other people have confirmed accounts (email sign-in) but are in no firm and have no invitation; the Members log has no entry for them. The user will add them on Setup, People. No one has signed in with Google or Apple yet.
- **Next:** 1.2.41, leases and rent rolls read inside the app (mockup confirmed); then the v1.2 walk-through and the access check; then v1.3 as recast.

**Live 12/3: version 1.2.39, design step 3 (the last part) and the notes of 12/3** (merged 12/3 as PR #183, `60cde49`, on the user's "Ok to merge 1.2.39 when ready" with GitHub's tests green; built 12/3 on top of 1.2.38 while it was in GitHub's tests; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **Built, one asset picker:** `lib/tabs.js` `ALL_TABS` (leases, credit, taxes, insurance, condition, contracts, research, sellhold); `app/page.jsx` holds `allHere` and offers All assets in `AssetPicker` on those tabs; `components/ShowingLine.jsx` replaces the switch on Leases, Active Leasing, PropertyMgmt, Research (third party), SellHold and TenantCreditTab, which take `all` and `onAll`.
- **Built, empty pages:** `components/EmptyStart.jsx` on Pipeline, SalesComps, Research (third party), Leasing, Documents, Leases and MarketData. The other empty messages are answers (nothing matches, nothing due), not places to start, and are unchanged; any the user finds wanting a start button is added on request.
- **Built, the rest:** `components/SndaView.jsx` as a card list (its terms panel is no longer a table inside a table); the labels Ask Baywise (`CHAT_LABEL`, with the hint the user said yes to) and Portfolio Picker (the user: "I like Portfolio Picker"); Home's line names All portfolios (the user, 12/3: "Should be consistent").
- **Built, the notes of 12/3:** `DEFAULT_METHOD` is `dcf10` (the first of each four sample assets keeps the starting method, so the sample now shows DCF (10yr), term, initial, hardcore; no sample step, since nothing is saved for the starting method); the market check's Source column; the mix after the plan on Portfolio Summary; `ownedUnassigned` on Portfolio Return.
- **Closed 12/3:** "the box current at the bottom has no title". The user named it: the quarterly table on Distribution Analysis (Quarter, Distributed, Yield). It now has the title "Distributions by quarter" (`dist-history-title`).
- **Sale offers** already had cards (1.2.28), so only the SNDA list needed them.
- **Tests:** `tests/node/picker1239.test.cjs`, `tests/e2e/picker1239.e2e.cjs`; `FX.allAssets` and `FX.oneAsset` in `tests/e2e/fixture.cjs` for the older suites that pressed a page's own switch.
- **Next:** 1.2.40, leases and rent rolls read inside the app, and comparable sales in the disposition IC memo (the user, 12/3: "did we add comps to the disposition IC memo?", then "please add them": the acquisition memo has "Market and comps", `lib/icMemoSale.js` has none; the same comps list, with the sale's price per SF and cap rate set against it); then a short walk-through of v1.2 on the live site before v1.3 starts (the user, 12/3: "should perform another end-to-end test on v1.2 given all the changes we made, or should we let it wait", then "ok. Plan that"): a phone checklist written by Claude when 1.2.40 is live (sign in; each menu area once on a phone and on a computer; one upload; one report), about an hour, with what it finds fixed in v1.2 patches; the full end-to-end test stays at 1.3.8. With it, a check of who has access (the user, 12/3: "should we retest all user access since we updated the app to allow sign in's via apple and google?", "I gave access to two other people"): a read-only look at the firm's members and roles, and that a Google or Apple sign-in with the same email is the same person, reported before anything is changed; then v1.3 as recast.

**Live 12/3: version 1.2.38, design step 3 (seventh part): Market Data and Operator Economics open on the answer** (merged 12/3 as PR #182, `85c6f96`, on the user's "merge" with GitHub's tests green; built 12/3 on top of 1.2.37 while it was in GitHub's tests; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **Built:** `components/MarketData.jsx`: the answer card (`market-answer`: the submarkets held, the latest quarter, the assets tagged; the chip `market-answer-tagged`), then the submarkets and the five figures as before, the quarterly table as a `Fold` (`market-fold-quarters`, open when the submarket has no quarter). `components/GpEconomics.jsx`, Operator Economics only: the answer card (`op-answer`: fee revenue, Revenue Yield, what is outsourced) and four tiles (`op-tiles`: the fee table's totals); the fee table and the summary cards stay as in 1.2.2.
- **Decided while building:** the five submarket figures stay in view (they are the page's figures already, so no second row of tiles); an asset tagged to a submarket that was removed counts as not tagged; GP Economics is left alone, since it already opens on its totals.
- **Tests:** `tests/node/answerfirst1238.test.cjs`, `tests/e2e/answerfirst1238.e2e.cjs` (35), whose firm holds the fictional market export in `docs/sample-market`.
- **Next:** 1.2.39 (one asset picker at the top, a start button on every empty page, the SNDA list and sale offers as phone cards, and the tidy-up notes of 12/3); then 1.2.40, leases and rent rolls read inside the app.

**Live 12/3: version 1.2.37, design step 3 (sixth part): Leases and the Document Library open on the answer** (merged 12/3 as PR #181, `0b8f282`, on the user's "ok to merge" with GitHub's tests green; built 12/3 on top of 1.2.36 while it was in GitHub's tests; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **Built:** `components/Leases.jsx`: the answer card (`leases-answer`: the count, abstracted and waiting, dates past or within 90 days), four tiles (`leases-tiles`), the views, Add a lease as a `Fold` (`leases-fold-add`, open when there is no lease). `lib/leaseViews.js`: `upcomingDates`, the one filter the Critical dates view and the answer both use. `components/Documents.jsx`: the answer card (`docs-answer`), the five counts moved up (`docs-counts`), Upload as a `Fold` (`docs-fold-upload`), the filters as a `Fold` (`docs-fold-filters`) whose line gives shown of total, the filters on and the grouping.
- **Decided while building:** the Document Library's five count buttons serve as its figures (no second row of tiles saying the same thing); the answer counts the whole portfolio and does not move with the filters, the fold's line does; the "This asset / Whole fund" switch on Leases stays until the one-asset-picker release.
- **Working rule added to `AGENTS.md`** (the user, 12/3: "You can proceed coding the next release every time you're waiting on github").
- **Tests:** `tests/node/answerfirst1237.test.cjs`, `tests/e2e/answerfirst1237.e2e.cjs` (46). The shared filter helpers in `tests/e2e/fixture.cjs` open the filter fold first.
- **Next:** step 3 in the confirmed order (Market Data and Operator Economics next); the tidy-up notes of 12/3; the lease and rent roll release.

**Live 12/3 (PR #180, `47ffd10`): version 1.2.36, design step 3 (fifth part): the Underwriter opens on the answer** (built 12/3 on top of 1.2.35; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.35 (merged 12/3 as PR #179, `e5d9220`, on the user's "Ok to merge when ready" with GitHub's tests green on the first run; the user: "published").
- **Built:** `components/QuickUnderwrite.jsx` reordered: the answer card (`uw-answer`: the IRR, the multiple and profit on the equity, the count of warnings), four tiles (`uw-tiles`), the warnings, a `mid` slot (the page passes the term sheet card and the market card into it, so they sit under the answer), the build-up, the four input groups as `Fold`s (`uw-fold-acq`, `-ops`, `-loan`, `-cap`; open at the start only on a deal with no price), returns by exit cap, then `Fold`s for the loan and equity figures, the cash flows and the forward curve.
- **Decided while building:** the inputs are folded as the mockup said, but start open on a new deal, since typing them is the first thing to do; the exit cap table stays in view (the user asked for it on 11/30); the term sheet and market cards moved under the answer after the first picture showed the answer below the first screen of a computer.
- **Also in this release (paper only):** the Releases table is rewritten to the recast of 12/3 (1.3.1 to 1.3.8, real-user testing after 1.3.8, the items after v1.3); v1.2 is unchanged. Notes for the tidy-up release are recorded under the v1.3 roadmap below.
- **Tests:** `tests/node/answerfirst1236.test.cjs`, `tests/e2e/answerfirst1236.e2e.cjs` (38). Three older browser suites open the folds first.
- **Next:** step 3 in the confirmed order (Leases and the Document Library next); the tidy-up notes of 12/3; the lease and rent roll release.

**Before it: version 1.2.35, design step 3 (fourth part): Stress Testing opens on the answer** (built 12/3 on top of 1.2.34; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.34 (merged 12/3 as PR #178, `42a5d17`, on the user's "ok to merge then proceef" with GitHub's tests green on the first run; the user: "published").
- **Built:** `components/StressTest.jsx` reordered: the answer card (`stress-answer`: the stressed IRR, the plan's IRR and the change, the odds of a return this bad), four tiles (`stress-tiles`: equity multiple, cash on cash, DSCR, portfolio IRR), the replay and the factors (open: they are the tab's actions), then `Fold`s for the odds (`stress-fold-odds`), the risk-adjusted return (`stress-fold-risk`) and the portfolio (`stress-fold-portfolio`), all closed.
- **Decided while building:** the IRR tile gave way to the portfolio IRR, since the IRR is the answer; the replay and sliders are not folded (the user's rule: actions at the top, information below); the odds chip uses the simulation's own words.
- **Tests:** `tests/node/answerfirst1235.test.cjs`, `tests/e2e/answerfirst1235.e2e.cjs` (38). Seven older browser suites open the folds first, with a new `openFolds` in `tests/e2e/fixture.cjs`.
- **Next:** step 3 in the confirmed order (the Underwriter next); the plan recast, with the user's v1.3 roadmap below; the lease and rent roll release.

**The user's v1.3 roadmap (12/3, "Discussion item only: when all v1.2 work is done I want to recast the roadmap"). Recorded here as given; it is placed and scoped at the recast, and it replaces the earlier meaning of 1.3 in this document then.**
- **To discuss, raised 12/3 (the user: "next to the chat box, we need a label so users see it. What should we call it? Also, Select Portfolio needs more explanation. Should we say 'Select the Portfolio you want to Work on'. It's not self evident now."):** confirmed by the user 12/3 ("yes"): the label **Ask Baywise** in front of the chat box with the hint "Ask a question or say what you want to do"; the label **Portfolio Picker:** in front of the portfolio picker (the user, 12/3: "I like Portfolio Picker"; "I like it better"), with "Select the portfolio you want to work on" as its hint. Built with 1.2.39.
- **For a future patch (the user, 12/3): "valuation should default to 10DCF."** The valuation method starts on DCF (10yr) where a method is chosen. Placed with the tidy-up release of v1.2 (1.2.39) unless the user says otherwise. Also with it (the user, 12/3: "in portfolio summary, office and industrial mix should be moved the bottom. And, the box current at the bottom has no title."): on Portfolio Summary the office and industrial mix moves to the bottom, and the box now at the bottom gets a title. And (the user, 12/3: "on portfolio return, whey are there six assets not tied to a portfolio?"; "Exclude pipeline deals from this page. It should only show owned assets."): Portfolio Return shows owned assets only. As read on the live firm 12/3 (read only): the six are the sample pipeline deals' underwritings, stored with no portfolio by design; the page's figures already leave them out, so the fix is wherever the page lists them (to be found on screen first). With it (the user, 12/3: "in Valuation market check, please note the source"): the market check on Valuation names where each market figure comes from and its date.
- **1.3.1 Setup** (the user's 1.3.2). Only administrators can set up a new portfolio. Set up application users and assign roles. Roles: Developer, Admin, User, Read Only, with access permissions. A tab under Setup to build a custom workflow (task assignment and notifications), with links to outside apps such as Asana. Moved to first on 12/3 (the user: "Should we just reorder 1.3.2 to come first?"; yes): the home pages and new firm setup depend on roles.
- **1.3.2 Navigation** (the user's 1.3.1). Each function gets a Home Summary page: view only, no data entry. At its top a box asks what the person wants to work on, with a button to each sub tab; the summary is below. Every sub tab has a button back to its function's home page, clearly different from the Home button that goes to the site's landing page. The function home pages open on all portfolios. Content:
  - Acquisitions: acquisitions-only actions needed, pipeline summary, deals in progress, closing calendar.
  - Asset Management: actions needed, active leasing.
  - Property Management: actions needed.
  - Portfolio Management: actions needed.
  - Dispositions: dispositions-only actions needed, assets for sale, closing calendar.
  - The user, 12/3, on the content: "Only summary plus the what do you want to work on link that brings them to the sub functional tab."
- **1.3.2, the menu (the user, 12/3: "the phone view shows the sub menus for each function on the right hand side of the screen. That's seems easier to user than the dropdown we have now. Should we make them consistent. Don't code - let's discuss first."):** mockup sent 12/3 (`docs/mockups/sidemenu_132_A.png`, `_B`, `_C`, `_Q`, `sidemenu_132_mockup.html`; made-up figures) with four questions; the user, 12/3: "yes to all your recomendations". **Decided, to build in 1.3.2:** (1) on a computer a side menu that stays open on the left (the functions, each with its pages and groups, the current page marked in blue) in place of the dropdowns; (2) only the function the person is in starts open, the others fold, and pressing a function's name opens its home page and unfolds its pages; (3) a small button hides the menu on a computer to give wide tables the full screen, and the choice is remembered; (4) on a phone the same menu moves from the right to the left, behind the menu button. On a narrow window the menu folds behind that button too. The user asked (12/3) whether to do it before v1.2 is final; answered: discuss now, build in 1.3.2 with the function home pages and the return-to-home button, and the user agreed ("Ok").
- **1.3.2, Home (the executive summary), added 12/3:** under Action Needed and Upcoming, group the items by asset. Each asset's group shows its number of items and the function each belongs to (Acquisitions, Asset Management, Portfolio Management and so on). A **Show all** link under each group opens every task for that asset, with all the fields shown today. The user: "This should simply the executive dashboard." Items with no asset go in a group per portfolio (the user, 12/3: "Agree on items not assigned to an asset. Most Portfolio Management related tasks will be by portfolio.").
- **Saving (asked 12/3, and agreed: "I AGREE"; "2. yes, 3. ok, 4. yes to the badge").** The user asked for a "save unsaved work?" prompt on the function Home button. As work is saved about a second after a change, the prompt is replaced by: a small **Saved / Saving…** indicator; a **History / Undo** button per record (see earlier versions and restore one; the database already keeps them in `firm_record_versions`, but nothing in the app restores one); and a **someone else is editing this** badge (today two people's changes to one record are merged field by field, and the notice is easy to miss).
- **1.3.3 New firm setup and onboarding (Developers only).** Set up a new firm whose data is separate: firm name; first roles and permissions; new back-end accounts (Supabase, GitHub, Claude chat, Vercel) or links to the firm's own; identify and link every outside data source; load existing accounts and outside data from a CSV or file. A new function, **Administration**, where a firm's administrators see usage and usage against license limits for every billable service.
- **1.3.4 Brokers.**
  - Acquisition Underwriter: which broker and why (several of: Asset Expertise, Market Coverage, Price). The commission carries through every later step and into IC memos.
  - Active Leasing: which broker and why (Experience with Asset, Market Coverage, Price). The fees carry through every later step.
  - Dispositions Underwriter: which broker and why (Acquisition Broker, Asset Expertise, Market Coverage, Price). The commission carries through and into IC memos.
  - Finance: a new tab, Broker Commissions: all commissions paid, grouped by broker or by asset with totals, with the line items behind each.
- **1.3.5 Capital Raising** (a new function, to be scoped). A pipeline of prospects. For each: new or existing investor; new portfolio or additional commitment; sourced inside (the person) or outside (the firm, with its fee structure); investor name and contact; target commitment in USD; target timeline; status (Active Discussion, Term Sheet Delivered, Term Sheet Executed); confidence (high, medium, low); next step. A preliminary term sheet, and a final one if it closes, must be uploaded for each commitment. An IC memo approves the investor. The summary page shows the active pipeline.
- **1.3.6 Treasury** (a tab under Finance). A link to the firm's own system (Yardi, MRI, Kyriba or a bank) for cash by asset and portfolio; payables and receivables by asset and portfolio; pulled cash reconciled to Yardi; total cash and unencumbered cash (cash less payables, accrued fees and reserves).
- **1.3.7 Sales and marketing items** (the scope agreed 12/1, brought here on 12/3 at the user's request; the timing, then "after every v2.0 release is final", is settled at the recast).
  - Step 1: define the sales storyline with the user. Everything else is built from it.
  - Step 2, from the storyline: a teaser video of 60 to 90 seconds for cold outreach and the website; a guided tour video of 3 to 5 minutes in chapters, cut from the same script; a run-of-show for a salesperson to drive the live demo.
  - For demos on the sample firm (the beta line of 12/1): a demo script, and no data service figures in anything a prospect sees.
  - For design partners on their own data: a one-page security answer.
  - Still open from 12/1: a lock on the site at the host, and whether there is a public demo (the user: "choice - not yet").
- **1.3.8 End-to-end test,** last (the user, 12/3: "Numbering: you are correct"). The same review as `docs/review-1.1.30` and `docs/review-1.2`: calculations and tie-out (asset to fund to firm, screens to reports to exports); saving and loading (two people at once included); security and each firm's data kept apart, with the new roles; every page against the page template, on a phone and a computer; the manual against the app; tests and dead code; and, new for 1.3, a walk-through of the demo script and Chat's limits.
- **The recast, as suggested by Claude and confirmed by the user (12/3: "confirmed"). The Releases table was rewritten to match in 1.2.36. The user, 12/3: "everything I'm talking with you now is for scoping only. I don't want to change any of our v1.2 plan. I'm just brainstorming.":**
  - Where the first showing falls: demos on the sample firm after v1.2 plus 1.3.2 (navigation) and 1.3.7 (the demo script); design partners on their own data after 1.3.1 and 1.3.3. Brokers, Capital Raising and Treasury could then come while the app is in market.
  - Sales material was placed on 12/1 after every v2.0 release is final; as 1.3.7 it comes earlier. To confirm.
  - Earlier items folded in: the workflow each firm defines, approvals, reminders and IC memo approval into 1.3.1, with the Acquisitions (26 steps) and Dispositions (25 steps) workflows as starting templates; new client setup, conversion and the go-live checklist into 1.3.3, with each firm's data kept separate (was 2.0).
  - Earlier items that need a home: underwriting at closing (suggested with 1.3.4); simulation from history (after 1.3); the host's lock and the public demo question (with 1.3.7); reading other document kinds in the app (after the lease and rent roll release, as customers ask).
  - The rest of v1.2 first: the Underwriter, Leases and the Document Library, Market Data and Operator Economics, one asset picker and start buttons, then leases and rent rolls read in the app.
  - After v1.3: Construction Management (1.5), side letters and REIT tests, then 2.0 (single sign-on, the Yardi connection, the demo firm, billing), 2.1, 2.2, 2.3.
- **Treasury and Asana** each need a live link to an outside system, so each gets its own mockup and scoping first (the user: "yes").

**Before it: version 1.2.34, design step 3 (third part): Distribution Analysis opens on the answer** (built 12/3 on top of 1.2.33; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.33 (merged 12/3 as PR #177, `0134f51`, on the user's "Ok to merge then proceed" with GitHub's tests green on the first run; the user: "Published").
- **Built:** `components/DistributionAnalysis.jsx` reordered: the answer card (the page's total, the proposed split, whether balances are projected), four tiles (the total's three parts and the LP yield), the proposal box (renamed "Propose a distribution"), history and proposals, then the asset cash table in a `Fold` (open while a balance is projected) and the fund cash and sub line in a `Fold` (closed). The distribution history is cards on a phone.
- **Decided while building:** the proposal box sits right under the answer, since it is the page's action; the asset fold opens by itself while a balance is projected (the user's rule of 12/1: open tasks in view); the box no longer repeats the total as a heading.
- **Tests:** `tests/node/answerfirst1234.test.cjs` (13), `tests/e2e/answerfirst1234.e2e.cjs` (29, with the arithmetic on screen). `phaseX.e2e` reads the total from the answer and opens the fund fold.
- **Next:** step 3 in the confirmed order (Stress Testing next); the plan recast; the lease and rent roll release.

**Before it: version 1.2.33, design step 3 (second part): Valuation opens on the answer** (built 12/3 on top of 1.2.32; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.32 (merged 12/3 as PR #176, `bebf8f1`, on the user's "Ok to merge then proceed as planned" with GitHub's tests green on the first run; the user: "Published. Proceed").
- **Built:** `components/Valuations.jsx`: the answer card (the sums of the asset rows at the quarter shown: value, change against cost, assets, appraisal status), four tiles (cost, loans, equity NAV, appraisals), the appraisal schedule as a `Fold`, then the assets. `components/Fold.jsx`: the fold of 1.2.32 in its own file, with `defaultOpen`.
- **Decided while building:** the schedule fold opens by itself when an appraisal is overdue or due (the user's rule of 12/1: open tasks at the top of a page); the top figures are summed from the rows on screen, not read from the fund's quarter totals, so they cannot differ from the list; the equity NAV tile is labelled "the assets' equity" (it is not simply value less loans).
- **Tests:** `tests/node/answerfirst1233.test.cjs` (13), `tests/e2e/answerfirst1233.e2e.cjs` (22, which adds the rows up on screen).
- **Next:** step 3 in the confirmed order (Distribution Analysis next); the plan recast; the lease and rent roll release.

**Before it: version 1.2.32, design step 3 (first part): Debt opens on the answer** (built 12/3 on top of 1.2.31; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.31 (merged 12/3 as PR #175, `f1c9117`, on the user's "Ok to merge" with GitHub's tests green on the first run). Design step 2 is finished.
- **The mockup** (`docs/mockups/step3_A-today.png`, `step3_B-answer.png`, `step3_C-picker.png`, `step3_D-empty.png`, `step3_Q-confirm.png`, `step3_mockup.html`; made-up figures). The user, 12/3: "Ok to build as recommended". Confirmed: the answer first with the inputs folded and a one-line summary on each fold; one asset picker at the top (the second switch under the title goes away); a plain line and start buttons on every empty page; the order Debt, Valuation, Distribution Analysis, Stress Testing, the Underwriter, Leases and the Document Library, Market Data and Operator Economics.
- **Built:** `components/DebtSizing.jsx`: the answer card, four tiles, Loan setup (unchanged, passed in as `top`), then a `Fold` (`<details>`, closed, with a summary line) for the loan figures, the sizing tests with the covenant tests, the rate cap and the TI reserve. `components/LoanSetup.jsx`: the loan history is a card on a phone.
- **Decided while building:** Loan setup stays open under the answer, not folded: it holds the page's actions, and the user asked on 12/1 (1.2.22) for it near the top; the two green DSCR and LTV boxes and the "Sized by" pill are replaced by the answer; the live-rates line stays above the asset picker, as the user asked on 12/1 (the mockup drew it as a note at the foot; the earlier request stands).
- **Tests:** `tests/node/answerfirst1232.test.cjs` (21), `tests/e2e/answerfirst1232.e2e.cjs` (29).
- **Next:** step 3 in the confirmed order (Valuation next); the plan recast; the lease and rent roll release.

**Before it: version 1.2.31, design step 2 (last part): the remaining lists as cards on a phone** (built 12/3 on top of 1.2.30; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.30 (merged 12/3 UTC as PR #174, `45170d5`, on the user's "Ok to merge" with GitHub's tests green on the first run; the user: "Published. Proceed").
- **Built:** `card-list` (always, no switch) and `data-card` on thirteen tables: `AcquisitionDocs`, `FundSummary` (entities), `FundLimits`, `Research`, `SellHold` (options), `TiSpend` (units and jobs), `CapitalProjects`, `PropertyMgmt` (tenant insurance), `RentDelinquency` (by portfolio), `UwVsActual`, `LeaseViews`, `ChangeLog`. `app/globals.css`: a card's label can shrink and wrap (`flex: 0 1 auto`). Four tight half-cells from 1.2.28 to 1.2.30 given a full line (Tenant Credit, Portfolio Debt, Distribution Analysis, Sell/Hold).
- **Decided while building:** no switch where every column fits on the card; year and quarter grids stay tables; the SNDA list (a table inside each row) and the offers inside a sale card are left for step 3.
- **Tests:** `tests/node/phonecards1231.test.cjs` (32), `tests/e2e/phonecards1231.e2e.cjs` (every tab on a phone: no empty card, no figure past its card, no page wider than the screen).
- **Step 2 is finished.** Next: design step 3 (the answer first; one asset picker; start buttons; upload here, finish here), a mockup first; the plan recast; the lease and rent roll release.

**Before it: version 1.2.30, design step 2 (fourth part): Valuation, Dispositions and GP Partners as cards on a phone** (built 12/2 on top of 1.2.29, while 1.2.29 was in GitHub's tests, on its own branch; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.29 (merged 12/2 as PR #173, `7f148f4`, on the user's "Ok to merge" with GitHub's tests green on the first run; the user: "Published. Proceed").
- **Built:** `card-list` and `data-card` on `components/Valuations.jsx` (the assets table; its valuations row a plain block), `components/DispositionCandidates.jsx`, `components/Dispositions.jsx` (closed sales on Track Record, on the page's existing `cardView`), `components/GpPartners.jsx` (`card-1col`; the total row a card).
- **Decided while building:** "every other list" is 58 wide tables, so it is two releases, not one; the year and quarter grids stay tables with their sideways scroll (a grid cut into cards loses the reading across); GP Partners puts one figure to a line because its labels are long.
- **Tests:** `tests/node/phonecards1230.test.cjs` (14), `tests/e2e/phonecards1230.e2e.cjs` (18).
- **Next:** step 2, the last lists (one more release); design step 3; the plan recast; the lease and rent roll release.

**Before it: version 1.2.29, design step 2 (third part): the money pages as cards on a phone** (built 12/2 on top of 1.2.28; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.28 (merged 12/2 as PR #172, `4e58045`, on the user's "Merge and continue" with GitHub's tests green on the first run).
- **Built:** `card-list` and `data-card` on `components/FundDebt.jsx` (loans, recourse, SNDAs; one `CardSwitch` for the page; summary tiles two across), `components/DistributionAnalysis.jsx` (the assets table and its total row) and `components/CapitalActivity.jsx` (automatic and typed entries; `runCell` takes the cell's card label).
- **Decided while building:** one switch for Portfolio Debt's three lists, not three; the lender, rate and LTV take a full line on a loan's card (the rate carries a tag, the LTV says where its value comes from); the tables that already fit a phone are left alone (rate exposure, lender concentration, distribution history).
- **Tests:** `tests/node/phonecards1229.test.cjs` (17), `tests/e2e/phonecards1229.e2e.cjs` (22).
- **Next:** step 2, the rest (every other list); design step 3; the plan recast; the lease and rent roll release.

**Before it: version 1.2.28, design step 2 (second part): the Leasing pages as cards on a phone** (built 12/2 on top of 1.2.27; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.27 (merged 12/2 as PR #171, `9df3ea2`, on the user's "Ok to merge" with GitHub's tests green on the first run; the user: "Published. Proceed").
- **Built:** `card-list` and `data-card` on the tables of `components/TenantCreditTab.jsx`, `components/VacantUnits.jsx` (Available Units) and `components/Leasing.jsx` (Leasing Pipeline), each with `CardSwitch` (phone only, cards by default) and its detail row as a plain block; `components/Leases.jsx`: an abstract's rent schedule and critical dates always cards on a phone. `app/globals.css` (phone block): a card's title is its first line wherever its column sits. Active Leasing's scope switch moved to the one toggle (missed in 1.2.26).
- **Decided while building:** the list of leases is already a block per lease, so it is left alone; Available Units is the first list on Active Leasing and was cut after four columns, so it is included though the mockup did not name it; the short read-only tables in a lease abstract get no switch.
- **Tests:** `tests/node/phonecards1228.test.cjs` (18), `tests/e2e/phonecards1228.e2e.cjs` (18).
- **Next:** step 2, third part (Portfolio Debt, Capital, Distribution Analysis), then every other list; design step 3; the plan recast; the lease and rent roll release.

**Before it: version 1.2.27, design step 2 (first part): the Rent Roll as cards on a phone** (built 12/2 on top of 1.2.26; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.26 (merged 12/1 as PR #170, `a9d1c66`, on the user's "Ok to merge" with GitHub's tests green on the first run; the user: "Published. Continue").
- **The mockup** (`docs/mockups/step2_A-today.png`, `step2_B-cards.png`, `step2_C-tiles.png`, `step2_Q-confirm.png`, `step2_mockup.html`; made-up figures). The user, 12/2: "I confirm all of your suggestions." Confirmed: cards are the default on a phone and a computer keeps the table; the four figures on a Rent Roll card are SF, rent / SF, lease end and annual rent; tiles two across on every page; the order (Rent Roll; Leases, Tenant Credit, Active Leasing; Portfolio Debt, Capital, Distribution Analysis; every other list).
- **Built:** `components/UnitRoll.jsx`: the Cards / Table switch (`CardSwitch`, phone only, cards by default), `card-list` on the grid itself, `data-card` on the cells a card shows (the arrow as its actions, unit as title, tenant as sub, status as chip, SF, Rent / SF, Lease ends, Annual rent), the detail row and the totals row as plain blocks, summary tiles two across. `app/globals.css` (phone block only): a card's actions at its foot, a card-only word (`card-label`), a full-line cell (`data-card-wide`), the unit's name in bold.
- **Decided while building:** the cards are the grid drawn another way, not a second list, so the figures cannot differ and every box stays editable (the mockup's "Edit" link is not needed: the boxes are already live); the lease end and annual rent each take a full line because a date does not fit in half a card; the main-total tile at full width (mockup C) comes with the pages that have one main total, not the Rent Roll.
- **Tests:** `tests/node/phonecards1227.test.cjs` (21), `tests/e2e/phonecards1227.e2e.cjs` (19, on a phone and a computer).
- **Next:** the rest of step 2 in the confirmed order; design step 3; the plan recast; the lease and rent roll release.

**Before it: version 1.2.26, design step 1 (second half)** (built 12/1 on top of 1.2.25; nothing to run in Supabase; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.25 (merged 12/1 as PR #169, `70a7c4d`, on the user's "ok to merge" with GitHub's tests green on the first run).
- **Built:** `app/globals.css`: `.upload-btn` (one upload button), `.tog` and `.tog-group` with `data-on` (one toggle), all outside Tailwind's layers so they win over a screen's own classes. `upload-btn` and the wording "Upload" plus what is uploaded on 29 controls in 24 components; `tog` on 21 toggles in 17 components (the phone-only Cards / Table switch keeps its own row class, so the rule cannot show it on a computer). Colour: 21 blue notes and figures to dark text on grey; purple, indigo, sky, teal and cyan classes removed from every component (blue where the thing is pressed, grey where it is a label); Total Economics' total card and Distribution Analysis' LP totals in dark text; `components/GpEconomics.jsx` formats a percentage with the thousands comma, as Total Economics does.
- **Decided while building:** the two-step forms (choose a file, then press Upload) are left for step 3, where the upload moves to where the work is; the tabs inside a page keep their underline (they are not toggles); the shading on Return Sensitivity and red on a multiple below 1.00x stay, since they are gains and losses; the small dot in the top bar that marks the area you are in stays.
- **Tests:** `tests/node/design1226.test.cjs` (16), `tests/e2e/design1226.e2e.cjs` (21, measured on real pages).
- **Next:** design step 2 (phone tables as cards, Rent Roll first; tiles two across); design step 3 (the answer first; one asset picker; start buttons; upload here, finish here); the plan recast; the lease and rent roll release.

**Before it: version 1.2.25, design step 1 (first half), with the end-to-end review of v1.2** (built 12/1 on top of 1.2.24; one database script, `supabase/release_1_2_25.sql`, for the user to run; nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.24 (merged 12/1 as PR #168, `a707876`, on the user's "Ok to merge" with GitHub's tests green; the user: "Published"). Its first run on GitHub failed in the quick checks: the new Node test read `public/USER_MANUAL.md`, a copy only a build makes; the check was removed and the run passed.
- **The end-to-end review of v1.2** (the user, 12/1: "Let's get 1.2 wrapped up!"; "Start now"; "I want this review to give a lot of thought to UI, user experience, design consistency, etc. we have the data and functionality, but the app still looks and feel a little wonky at times."). Done on 1.2.24; in `docs/review-1.2/` (`REVIEW.md` and four detailed reports). Eight causes of the "wonky" feel; only one page of 46 follows the template in full; the database's access rules are sound, with one permission to take away (D1) and one Supabase setting to switch on (D2). The user on the plan: "Yes on the 3 step process."
- **Built (step 1, first half; the user on the trial pictures: "Yes - looks good. Continue"):** `app/globals.css` (the two palest greys darkened for the whole app; small text 13px; one heading scale inside a page, written outside Tailwind's layers so it wins, with `data-own-heading` to opt out; a grey look for a disabled button), `app/page.jsx` (the menu in three levels; a calm line when live rates cannot be reached), `components/DebtSizing.jsx` (the title), `ReturnsAnalysis.jsx`, `SensitivityTables.jsx`, `CashFlowAnalysis.jsx` (titles as their tabs), twelve button lines that were green, plain words in four empty pages, "Library → Market Data" in three places. `supabase/release_1_2_25.sql` and `supabase/setup.sql` (no signed-in account makes a firm of its own).
- **Done by the user, 12/1:** "Script ran successfully. leaked password protection enabled". A read of the live project confirmed both: a signed-in account can no longer call `create_workspace`, and Supabase's security advice no longer lists the password setting. D1 and D2 of the review are closed.
- **Decided while building:** to set the greys, the small size and the headings once, at the level of the whole app, not page by page, so a page cannot drift; to ship step 1 in two halves so the user sees the result sooner (the second half: upload buttons, toggles, colour). Two things the pictures' reviewers questioned stay as the user asked for them: the Refinance planner under the Portfolio Debt summary, and Treasury in the menu.
- **Tests:** `tests/node/design1225.test.cjs` (20), `tests/e2e/design1225.e2e.cjs` (23, measured on real pages). All 82 earlier browser suites passed with the larger text; three checks that read the menu's group names now read them as written (they are shown in capitals).
- **Next:** 1.2.26 (step 1, second half); design step 2 (phone tables); design step 3 (the answer first); the plan recast; the lease and rent roll release.

**Live 12/1: version 1.2.24, a sign-in screen in front of the app** (built 12/1 on top of 1.2.23; no database change, nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.23 (merged 12/1 as PR #167, `e3e2b88`, on the user's "Ok on all 3" with GitHub's tests green; the user: "Published"). The Chat function was updated to version 4 on that OK; a check with the public key showed it accepting an offer letter. **Not yet confirmed:** a first real reading by a signed-in person. GitHub's run in four parts took 18 minutes (it was about 52).
- **The user's "Ok on all 3" also moved** the reading of a lease and a rent roll in the app to its own release, after this one.
- **Built:** `components/SignInGate.jsx` (three states: loading, the sign-in form, No access yet), `components/CloudPanel.jsx` (a `page` form of the panel, with no backdrop and no Close), `app/page.jsx` (`authReady`, `appShown`, the gate before the app is drawn; the table-hint watcher started when the page is drawn and after Reset view).
- **Decided while building:** an account in no firm no longer sees the sample portfolio (it saw it read-only under a red line); the No access page uses the panel's own words (who to ask, Apple's hidden address, a different account). The sample portfolio still loads by itself for a firm's own people (the demo and test firm data), and the public files (`public/USER_MANUAL.md`, `public/sample-docs`) stay where they are until the host's lock is decided.
- **Tests:** `tests/e2e/signin1224.e2e.cjs` (19), `tests/node/signin1224.test.cjs`; `tests/e2e/signin128.e2e.cjs` updated. Only two of the 81 browser suites had relied on getting in without a sign-in.
- **Next:** the plan recast of 12/2 (the host's lock and the demo question among its items); the end-to-end review; the lease and rent roll release.

**Live 12/1: version 1.2.23, start it where you work** (built 12/1 on top of 1.2.22; no database change; one function to update in Supabase, with the user's OK; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.22 (merged 12/1 as PR #166, `a6a4a07`, on the user's "ok" with GitHub's tests green; the user: "published").
- **Built:** `lib/newOffer.js` and `components/NewOffer.jsx` (a new offer on the Offers tab: active listings only, typed or read from the buyer's letter, the preview from the offers table's own function); `components/Dispositions.jsx` (New offer, Add offer on a listing, the empty state, Open offers on Assets for Sale, an offer's letter found by the offer's `docId`); `supabase/functions/chat/readDoc.ts` (an offer letter: `OFFER_FIELDS`, `OFFER_PROMPT`, the key terms in the answer's shape) and `core.ts` (`VERSION` 1.2.23); `lib/loanRead.js` (`readDocument`, `READABLE_ALL`); `lib/home.js` (`executiveEvents`, each lease date's share of its portfolio's rent) and `components/Home.jsx`; `lib/tabs.js` and `components/Treasury.jsx` (Finance in two groups, the placeholder); `app/page.jsx` (Chat above the portfolio bar); `lib/docLibrary.js` and `components/Documents.jsx` (Filed from); `components/LoanSetup.jsx` (the button's words); `components/IcMemoPage.jsx` (a To do box on top, the memo below, no Memos box); `tests/run-e2e.cjs` and `.github/workflows/tests.yml` (four parts).
- **Decided while building:** an item marked Completed stays in Upcoming Events' past 12 months whatever its kind (that row is where it is reopened); the large-lease line is 10% of the portfolio's rent today; Assets for Sale keeps its read-only comparison of offers and loses the link that added an empty one; New offer on a buyer who already has an offer on that sale updates that offer and keeps the earlier terms in its history (the existing rule for an offer letter).
- **Found while building, for the user to decide:** Leases and the Rent Roll already have their upload on their own tabs. What they lack is the reading in the app (a lease still takes the copy-and-paste step). A lease is a different job from a loan or a letter: about 65 terms, a rent schedule, critical dates and risk flags, checked today by the CREparser connector, and held in its own table and file store, which the reading function would have to be allowed to open. Claude's advice: do the lease and the rent roll as their own release (after the sign-in screen) with their own mockup and tests, not at the end of 1.2.23. The user had confirmed leases and the rent roll for 1.2.23 ("yes to 1-7"), so this is asked, not assumed.
- **Tests:** `tests/node/start1223.test.cjs` (48), `tests/e2e/start1223.e2e.cjs` (31); older tests updated for the moves (design120, gpPartners, phaseW, phaseZ, phaseP, memo126, calendar122, coverage1122, chat1210, flow1222).
- **Before reading a letter works on the live firm:** the Chat function has to be updated in Supabase. Claude asks the user's OK at that moment. Until then the page says reading is not set up and the typed form is open.
- **Next:** the user's answer on leases and the rent roll; the plan recast of 12/2; the end-to-end review of v1.2 against the page template; one design release.

**Live 12/1: version 1.2.22, screens that flow and Reset view** (built 12/1 on top of 1.2.21; no database change, nothing to deploy; `SAMPLE_DATA_VERSION` stays 32).
- **What's live:** 1.2.21 (merged 12/1 as PR #165, `05b721a`, on the user's "ok to update and ok to merge" with GitHub's tests green; the user: "published"). The Chat function was updated in Supabase on that OK (three files); a check with the public key showed the new path answering. **Not yet confirmed:** a first real reading by a signed-in person (the user has no real loan document at hand; the sample term sheet `public/sample-docs/more/airport-flex-loan-term-sheet.pdf` on Airport Flex Park is the suggested test).
- **Green Street on the live firm, done (read only by Claude):** all 14 files are kept whole; the user removed the sample service and set the matches; all nine of the firm's submarkets are on the service.
- **Built:** `components/FundAnalysis.jsx` (Returns as returns only; setup controls on the Capital inner tab; the warnings and the unassigned note as lines that open), `app/page.jsx` (the comparison with underwriting below the returns; `resetView` and the Reset view button; the Debt tab's order; the planner's button to an asset's Loan setup), `components/FundDebt.jsx` (the Refinance planner under the summary; planned refinances listed), `components/DebtSizing.jsx` (Loan setup under the asset's heading), `components/LoanSetup.jsx` (the upload button), `lib/sampleDataService.js` (a sample with no mark of who loaded it steps aside), `lib/logo.js` and `app/layout.jsx` (the headline).
- **Tests:** `tests/node/flow1222.test.cjs`, `tests/e2e/flow1222.e2e.cjs`, a check in `tests/node/data1220.test.cjs`; older browser tests updated for the moved controls.
- **Next:** 1.2.23, upload where you work and start it where you work (below), mockup first, placed in the plan recast of 12/2; then the end-to-end review of v1.2.

**Live 12/1: version 1.2.21, Loan setup** (built 12/1 on top of 1.2.20; no database change; one function to update in Supabase, with the user's OK; `SAMPLE_DATA_VERSION` 32).
- **What's live:** 1.2.20 (merged 12/1 as PR #164, `4825258`, on the user's "ok to merge" with GitHub's tests green; the user: "Published"; the user ran `supabase/release_1_2_20.sql` once, "query ran successfully", and a read of the live database's structure confirmed the table, its access rule and both functions).
- **Still to do by the user for 1.2.20:** upload the 14 Green Street files once more on Market Data (kept whole now) and set the five matches (Henderson to Las Vegas, Kent and Everett to Seattle, Long Beach to Los Angeles, Fontana to Inland Empire); Claude then reads the counts back (read only).
- **Built:** `lib/refinance.js` and the refinance inside `underwriteOnce` (`lib/calculations.js`): at the end of the refinance's hold year the first loan is paid off, the net proceeds go into that year's cash flow, and the new loan's rate, interest-only period and amortization set the payments from the next year; with no refinance every figure is unchanged. `lib/fundDebt.js`, `lib/home.js`, `lib/riskReport.js` and `lib/assetReport.js` read the loan in force on their date. `components/LoanSetup.jsx` (from a document, typed, a refinance; the Underwriter's variant), `components/DealInputs.jsx` (`section="financing"`, `onLoanSetup`), `lib/loanTerms.js`, `lib/loanRead.js`. `supabase/functions/chat/readDoc.ts` and a `read_document` mode in `core.ts`: the same gate, the same meter, the PDF fetched as the person, fixed instructions, a fixed answer shape, no tools. `lib/sampleRefinance.js` and the version 32 load step.
- **Decided while building:** reading is a mode of the existing Chat function, not a second function (one deployment, one key, one gate, one meter). The new loan carries no cap or swap and no extensions in this version. The first loan's holdbacks end at the refinance. The average cash-on-cash leaves the proceeds out.
- **Tests:** `tests/node/loan1221.test.cjs` (61), `tests/e2e/loan1221.e2e.cjs` (35), the sample load's check in `tests/e2e/sampleSync.e2e.cjs`, the coverage line in `tests/node/coverage1122.test.cjs`.
- **Before it works on the live firm:** the Chat function has to be updated in Supabase (three files). Claude asks the user's OK at that moment. Until then the app says reading is not set up, and everything else in the release works.
- **Next (as written then; now 1.2.23):** upload where you work (below), to be placed in the plan recast of 12/2; then the end-to-end review of v1.2.

**Live: version 1.1.34, the manual and tidy-up** (built 11/29 on the user's "start"; merged 11/29 as PR #140, `026114b`, on the user's "ok to merge when green"; published and verified; the user ran `supabase/release_1_1_34.sql` and the trigger and the credit rule were read back on the live database; no sample data change, `SAMPLE_DATA_VERSION` stays 17). **Next: 1.1.35 pipeline deals (mockup first), then 1.1.36.**
- **What's live:** 1.1.33 (merged 11/29 as PR #139, `1d50366`, on the user's "Ok to merge"; published and verified; the user ran `supabase/model_fund_capital_activity.sql`; live data read back 11/29: version 17, `sampleDocsRemovedFor` 17, Model Fund I's capital activity is nine `sca-` line draws totalling $39,742,042, each equal to its asset's equity).
- **Built:** Home's Upcoming Events (first month open, each later month a heading, a count and a button; `components/Home.jsx`); H8 (`applyCurveToDeals` skips a deal with no screening copy); D9 and D16 wording in the screens, reports and PDFs; H6 (one screen, 19 exports, 6 files deleted); F4 and F5 (`supabase/release_1_1_34.sql`, tested on a local database; `lib/audit.js splitDbOwnLines`, the tick box on the Change Log), F6 (tick wording), F9 (relay notice in `lib/sofr.js`, formula-safe terms CSV, Next 16.4.6 and `npm audit fix`, the firm ids out of `firm_records.sql`); the business plan PDF's Capital plan (`capitalProjects.capitalPdfTable`); the rest of H1 (`format.parseNumber` in six import readers, 23 `usDate` copies, one `addYears`, `fundTimeline.monthsHeld` and `leases.monthsBetween` named once); G1 to G12 in the manual (a helper agent, checked); this document's entries for 1.1.6 to 1.1.30 moved to `docs/DEAL_DOCUMENTS_PLAN_ARCHIVE.md`.
- **Decided by Claude while building; the user's word, 11/29: "the old save move and new IC memo can go into 1.1.36":**
  - **H4 and H7 (the old one-file save mode) are not in 1.1.34.** 50 of the 56 browser suites mock the old mode (the review said about 26). Removing it means moving all of them to record-by-record saving. It goes into 1.1.36, after pipeline deals.
  - **The sample IC memo keeps its one capex line.** Listing the projects in that one fictional document would mean a sample-document reload on the live firm. It goes into 1.1.36 too, with that reload (a new sample data version).
  - **The lint rules stay at their 16.2.4 behaviour** (`eslint-config-next` 16.2.4, `eslint-plugin-react-hooks` pinned to 7.0.1 in `overrides`): the newer rules report 19 errors in existing screens, which is a change of its own.
  - **Portfolio Debt's month counts.** Months held (loan balance, holdback, cost) stays days over 30.4375, now `fundTimeline.monthsHeld`, because the valuation counts the same way and the tie-out test fails otherwise; months to a cap's expiry or a maturity is calendar months (`leases.monthsBetween`).
- **Open, recorded:** the sample assets' rate cap premium on the live firm is higher than in a freshly built sample (Airport Flex $27,858 against $26,180), so each asset's equity is $1,400 to $6,700 higher than the sample documents state. Likely the live rate curve re-pricing the cap; not traced. The carried items from 1.1.33 (a sold asset's return on two screens; per-asset IRR on Portfolio Plan against Asset Summary; the Debt tab's LTV by year on implied value) are unchanged.
- **Tests:** `tests/node/tidy1134.test.cjs` (94); `phaseZ.e2e` (the collapsed months); wording updated in `phaseL`, `phasePicker`, `phaseM`, `tenantIns1129`, `samplePlans`, `phaseG` browser suites; `phaseQ` (no database script names a firm).

**Built in 1.1.34: Home's Upcoming Events shorter** (user, 11/29: "the upcoming events section of the home page is too long. Can we display only the upcoming month and have the following two months collapse, with an expandable button under both months?"). The first month in the list is shown open; each of the next two shows its heading and count with a button to expand it. "Show all" (the year ahead) and the past 12 months stay as they are. The design review's finding D17 / E (Home is a very long list) is the same point.

**Built, on its own branch on top of 1.2.16: version 1.2.17, comps, grades and local cap rates from the data service** (built 12/1 overnight, branch `claude/v1.2.17-comps-grades`; no database change; `SAMPLE_DATA_VERSION` 30).
- **The user on the picture (`docs/mockups/comps_1217_*`, sent 12/1):** "yes to all 6": sales comps on the Comps tab, read-only, with one tap to copy a sale into the deal's comps; rent comps on Active Leasing and one line on the Rent Roll; the market view on Asset Summary (and the Underwriter); the submarket found from the zip code; forecasts beside the plan, never used; matched markets only.
- **Built:** `lib/serviceComps.js` (`serviceLocation`, `salesComps`, `salesSummary`, `rentComps`, `rentSummary`, `rentLine`, `marketView`, `heldFor`: readers only); `components/ServiceComps.jsx` (`ServiceSalesComps`, `ServiceRentComps`, `ServiceMarketView`, `serviceRentLineFor`, `compFromSale`); wired into `Research.jsx`, `Leasing.jsx`, `AssetSummary.jsx`, `UnitRoll.jsx`; `lib/comps.js` keeps a comp's `source`; the sample service's five new tables and `SAMPLE_ZIPS` (`lib/sampleDataService.js`), the version 30 step.
- **Checked on the user's real files, outside the repository:** the readers on the sales comps, grades, submarket grades and local cap rate files for two matched markets (counts, dates, and every cap rate inside a sensible range; a zip code from a sale finds its submarket). The rent comps file held no lease in those two markets, so the rent reader is checked on its column names and on made-up rows only.
- **Not done, to tell the user:** the market view on the Underwriter (a pipeline deal has no submarket tag or zip of its own); the browser suite and the full browser run; phone pictures; §3 from the session record.
- **Tests:** `tests/node/comps1217.test.cjs` (67), `tests/e2e/comps1217.e2e.cjs` (15).

**Built, on its own branch on top of 1.2.15: version 1.2.16, the logo, the subtitle and the report header** (built 12/1 overnight, branch `claude/v1.2.16-logo-report-header`; no database change; no sample data change).
- **The user's words** are under "Next after 1.2.14" below ("go with B"; the subtitle; the logo, the date created and the version in the header of the IC memos and reports).
- **Built:** `lib/logo.js` (one drawing, `logoSvg`, `TAGLINE`, `logoSignature`), `components/LogoMark.jsx`, `app/icon.svg` and `app/apple-icon.png`, the top bar and the tab title (`app/page.jsx`, `app/layout.jsx`); `lib/pdfHeader.js` (`stampPdf`, `headerLine`) and `lib/logoData.js`; one `stampPdf` call before each of the 28 files the 23 PDF makers return, with the band height where page 1 has a dark band and the document's own version where it has one. The business plan's cover photo moved down 14 points.
- **One icon (user, 12/1, on seeing a white version of the logo on a dark-banded report beside the dark one on an IC memo):** "I want the icon from the IC memo to be consistent throughout the app. I'm going to copyright it."; "don't switch the mock ups"; "I trust you. Just make the change". So there is one icon, the dark blue B with blue slats on white: the white version is gone, a dark band gets a white tile behind the icon, and the tab and phone icons are the same icon on a white tile. Earlier mockups are left as they were. And on the top bar pictures: "header mark ups look good".
- **Decided by Claude while the user slept, to be confirmed:** the header sits in the top right corner of every page (no report writes there, so no layout had to move but the business plan's photo); what "version" is for each document (the manual's table in §7.87; each is a version the document already had); one-off exports show the date only; the README and the manual's title still say "Industrial Real Estate Management".
- **Still to do before its pull request:** see each of the 23 PDFs as a picture with the header on it (the browser suites download them); the full browser run; §3 from the session record; a phone picture of the top bar.
- **Tests:** `tests/node/header1216.test.cjs` (69); `layout.e2e` updated.

**Built, on its own branch on top of 1.2.14: version 1.2.15, DCF (10yr) beside DCF (Remaining Hold)** (built 12/1 overnight while 1.2.14 was in GitHub's tests; no database change; no new sample data, `SAMPLE_DATA_VERSION` stays 29).
- **The user, 12/1, as 1.2.14 went into GitHub's tests:** "ok to merge 1.2.14 when ready. We'll go through the rest tomorrow. Will you code each section, to the extent you can, while I sleep? I don't want to lose time." So each later release is built on its own branch from its picture's proposals; nothing but 1.2.14 is merged without a further OK.
- **The user on the picture (`docs/mockups/dcf_1215_*`, sent 12/1):** "1. from value date, 2. yes, 3. ok, 4. one rate, 5. 10 year is the start, followed by Remaining old and the other methods in the order they are in, 6. yes. One thing to keep in mind about the 10 DCF - it is widely used for vale add real estate strategies as cash flows over the first couple years can be volatile as the asset is repositioned. The 10 year DCF smoothens it out and is the way most buyers will value it. There is no intention of holding the asset for 10 years. make sense?" Claude first read answer 5 as making DCF (10yr) the method an asset starts on, and said so; the user: "Assets should show all figures. the 10 year DCF should just be atop of the list. Get it?" So: the order shown is DCF (10yr), DCF (Remaining Hold), initial yield, term and reversion, hardcore; `DEFAULT_METHOD` stays `dcf`; no asset's worked value moves and no sample data changes (the change to version 30 was taken out again).
- **Built:** `lib/valuationMethods.js` (`dcf10`, `dcf10Value`, `extendedPlan`: the same underwriting with only `holdPeriodYears` lengthened to ten years past the date plus one, cached per basis; `terminalCapPct`, starting at the plan's exit cap rate; `methodWords`; the Excel column and working); `components/ValueByMethod.jsx` (the ten-year working, years past the plan shaded); `lib/valuationPdf.js` (a column for each).
- **Checked while building:** lengthening the hold leaves every year the plan holds identical, on all nine sample assets, which is what makes the tie-out to the Cash Flow tab possible.
- **Tests:** `tests/node/dcf1215.test.cjs` (89), `tests/e2e/dcf1215.e2e.cjs` (14); `value1211` updated for five methods. Still to do before its pull request: the full browser run, §3 from the session record, and the status lines once 1.2.14 is live.

**In review: version 1.2.14, market data from a data service, and Market Data in the Library** (built 12/1 while 1.2.13 was in GitHub's tests, and put up after 1.2.13 went live; no database change; `SAMPLE_DATA_VERSION` 29; **not to be merged without the user's OK**).
- **What's live:** 1.2.13 (merged 12/1 as PR #157, `2279b8b`, on the user's "ok to merge" with green tests; the user: "published"; release v1.2.13 read back on GitHub). **In GitHub's tests:** 1.2.14 (PR #158; GitHub's security check flagged the tag-stripping in `lib/xlsx.js`, fixed by reading the text by capture, tests restarted), then this release and the two after it, each in its own pull request on top of the one before. The user, 12/1: "ok to merge 1.2.14 when ready", then "ok to merge every release tonight" (each still only on green tests, each followed by its release link and notes). **Next:** 1.2.15 (DCF 10yr), 1.2.16 (logo, subtitle and report header), 1.2.17 (comps, grades and local cap rates), 1.2.18 (back-test and replays), then the end-to-end review of v1.2, then v1.3.
- **Found by the full browser run on this release and corrected (tests, not the app):** the layout suite still listed Market Data under Acquisitions; the records load suite expected version 28; the load suite's firm had no sample market, so the new step had nothing to match (it now starts with the sample submarkets as a firm held them before 1.2.14, and its research-file check allows the market reports that follow). The live firm was read (read-only) and holds the nine sample submarkets, so the step applies there.
- **Phone layout, found from the as-built pictures:** since 1.2.13 the Stress Testing table's standard deviation box sat past the right edge of a 390-pixel phone (reachable by swiping; 1.2.13 was not restarted for it, and the user was told). Fixed here (the factor column is held to 9.5rem on a phone) with a browser check; the upload card's market choices now stack under each submarket's name.
- **The user on the mockup (12/1, `docs/mockups/service_1214_*`):** "yes to 1-5, and yes to 6. Let's upload every one of these to the Market Data tab. I also think we may want to move the market data tab into the library as more than acquisitions will use it. What do you think?" Claude agreed and proposed the split below; the user: "I agree with your split." The "yes to 6" is the user's confirmation that Green Street's terms allow the firm to keep its figures in Baywise for its own use.
- **Before it, the same day:** "I just realized I have access to Greenstreet. Should we build that in?", "there seems to be a lot of available data", and 14 of its files attached to the chat. The files were read to learn the layout and are not in the repository; no figure from them is either (the mockup's note was reworded before it was copied in).
- **Green Street's layout, as read:** "Standardized Downloads" workbooks have a contents sheet (each series with its sheet, units, frequency and source, and an "as of" line) and data sheets that are wide: under a title, a header row starting "Market" and then one column per period ("1Q05", "2026", "4Q26*") or attribute, one row per market, a blank row, the next title; figures as fractions. One file for several hundred smaller markets holds a single sheet of about 100 MB with each series repeated per forecast scenario ("... - Baseline"). The downloads from its screens (Sales Comps Transactions, Rent Comps Transactions, Grade Metrics) are a "Date Download:" line, a header row and one row per record. There is no vacancy series and no rent in dollars per square foot.
- **Decided:** one upload point on Market Data that recognises each file; Green Street first, other services when a firm supplies a real export (never a guessed layout); figures kept for matched markets only, in the firm's data only; forecasts kept apart from history by the file's "as of" date; vacancy worked out as supply growth less demand growth and marked; the service as a rung of the ladder after the firm's own submarket and metro and before the national series; Market Data moved to the Library; Comps stays in Acquisitions for now.
- **Built:** `readXlsxSheets` (every sheet, a row at a time, so the 100 MB sheet reads in about a second) and `writeXlsxBook` in `lib/xlsx.js`; `lib/dataService.js` (`readServiceFile`, `describeFile`, `sameMarket`, `suggestMatches`, `importServiceFile`, `removeServiceFile`, `serviceChanges`, `serviceFigure`, `serviceSummary`, `fullSourceDataRows`); the `service` rung in `volatility()`; `components/DataServiceUpload.jsx`; `lib/sampleDataService.js` (a made-up service and its workbook; version 29 step in `app/page.jsx` and in `addSampleMarketAndMarks`); `lib/tabs.js` (Market Data in the Library).
- **Found by the browser test and fixed:** bringing in a second file that lacked a matched market un-matched it. A file without the market now leaves the match alone, and the screen says "the match is kept".
- **Checked against the real files, outside the repository:** all 14 are recognised; the cap rate figure for one market equals the one worked by hand in a separate script.
- **For the end-to-end review:** market rent growth by market is far more volatile than the default (the release notes say to read it with care); consider whether the rent growth factor should be measured on something closer to in-place rents.
- **Tests:** `tests/node/data1214.test.cjs` (44), `tests/e2e/data1214.e2e.cjs` (23); `design120`, `acqdocs`, `phaseU`, `history1213`, `stress1212` and the sample-version checks updated.

**Next after 1.2.14 (the user's split of 12/1, renumbered when the 10-year DCF was put first):**
- **1.2.15, two discounted cash flows on Value by method.** The user, 12/1: "in the valuation tab, do we use 10 years for the DCF?" (no: the remaining hold of the business plan, then a sale). Then: "yes to a later release. Clearly label that DCF (10yr) and the existing one DCF (Remaining Hold)", and on whether it could go into 1.2.14: Claude advised its own release right after; "ok". The existing method is relabelled DCF (Remaining Hold); DCF (10yr) discounts ten years from the valuation date with the projection carried past the plan's sale date; a choice per asset beside the others.
- **1.2.16, the logo, the subtitle and the report header (user, 12/1).** The user: "for inclusion in v1.3: add a subtitle under Baywise in the upper left hand corner that reads: \"CRE Intelligence and Analysis\""; "We also need a better logo. Any suggestions?"; on four sketches (`docs/mockups/logo_options_1201.png`: A rising bays, B the B of two bays, C warehouse and trend, D bay door with a spark): "go with B"; then "can we also include that logo in the header of the IC memos and reports we generate. Each report should also have the date created in the header and what version the document is"; and "Is that big change? Should we make it 1.2.15 or wait until 1.3?" Claude's answer: medium (the top bar, the browser-tab icon and the sign-in screen are small; the 23 PDF makers each draw their own header, so one shared header is built and all 23 moved onto it), and proposed one release right after 1.2.15, the later ones each moving down one; the user: "ok", so this is 1.2.16 and comps, grades and the back-test are 1.2.17, 1.2.18 and 1.2.19. To settle on the mockup (a phone-width picture first): what "version" means on each document. Claude's default: an IC memo shows its stage and saved version; a saved report its own count, raised each time it is saved again; a one-off export the date and time created and no version number. Logo B is a sketch, to be drawn as final artwork in that release.
- **1.2.17, comps, grades and local cap rates from the data service, in one release.** The user, 12/1: "can we bundle all or any of 1.2.17, 1.2.18, and 1.2.19? If you think they are better split out that is fine." Claude's answer, recorded as the plan: comps and grades are bundled (both show the uploaded data beside the firm's own figures, with no new math: one mockup, one test run, one merge); the back-test stays apart (new math, its own mockup). The sales comps in Comps; the rent comps beside Active Leasing and the rent roll (the user: "should also help with leasing comps"); grades and local cap rates beside each asset; the service's forecasts beside the firm's own assumptions. May need its own record kind if all markets' comps are to be kept, which would be a database script, and the whole bundle would wait on it (told to the user).
- **1.2.18, the back-test and replays** (pictures C and D of the history mockup), with cap rate history by market behind them.
- **Also in 1.2.18: value that rides on the sale (user, 12/1).** The user asked where the app shows how much of an asset's return comes from the exit price (Valuations, Value by method, the line under a DCF working: "85% of the value is the sale"), then: "Not now, but in a future build Bold that number in a future release. Also add a section to the risk report highlighting all assets where 75% or greater of the value is at sale." To build: the share in bold in both DCF workings; a section of the risk report listing every asset whose sale is 75% or more of its DCF value, from the same `salePct` the Valuations tab shows (tie-out test). Then (user, 12/1): "in the risk return group the assets by portfolio and total the % of the portfolio's value is at sale. Any portfolio over 85% should be in red text." So the section groups the assets by portfolio, each portfolio with a total line (the portfolio's sale value over its whole DCF value, value-weighted, tying to the asset rows), in red text when over 85%. Claude proposed listing all of a portfolio's assets and marking those at the asset line, so the total means something; the user: "Ok. 75% on asset and 85% on portfolio should be the default, with an option for the user to modify". So both lines are settings of the firm, starting at 75% and 85%. Which DCF the test uses: the user, 12/1: "10yr DCF" (so the section needs 1.2.15's DCF (10yr)).

**Live: version 1.2.13, history for stress testing** (merged 12/1 as PR #157, `2279b8b`; published; built 12/1 while 1.2.12 was in GitHub's tests, and put up after 1.2.12 went live; no database change; no new sample data; `SAMPLE_DATA_VERSION` stays 28).
- **The user on the mockup (12/1, `docs/mockups/history_1213_*`):** "yes to 1-6. for 7, since this the app is going to be licensed to different firms that may use different paid data sources, we should be able to pull from all the sources you listed." Before it, on the source data: "Can we save a snapshot of whatever data we screen scrape or bring into the stress test so we can reconcile the app calculations to the source data?" then "ok. Make it simple."
- **Decided:** three parts. 1.2.13: the public history, the measured figures, the ladder and the source data export (pictures A, B, E). 1.2.14: the Market Data upload reads each paid service's export (CoStar, CBRE, Green Street, MSCI, NCREIF) with a column-matching step. 1.2.15: the back-test and the replays (C, D). The app is to be licensed to other firms: design for many firms.
- **Green Street (user, 12/1, after 1.2.12 was merged):** "I just realized I have access to Greenstreet. Should we build that in?" and "there seems to be a lot of available data." Yes, in 1.2.14, and first among the paid services since a real export can be tested. Asked and not yet answered: how the data comes out (downloads from their site, or a data feed), and whether their terms allow the figures to be stored in an app licensed to other firms. The 1.2.14 mockup is to list what to pull first: cap rates, and rent and occupancy history by market, which the free sources do not have.
- **Built:** `lib/publicHistoryData.js` (generated by `scripts/build-public-history.cjs` from the sources' own answers: the last published figure of each finished quarter); `lib/publicHistory.js` (`publicSeries`, `yearlyChanges`, `nationalFigure`, `refreshDue`, `fetchRefresh`, `withRefresh`, `historySummary`, `sourceDataRows`); the ladder in `volatility()` (`lib/stressSigma.js`: submarket, metro, national, default; `min(1, years / 10)` of the weight still unassigned; returns `rungs` too); `components/MarketHistory.jsx` on Market Data; `writeXlsx` writes a `{ f, v }` cell as a live formula.
- **Measured on the 12/1/2026 snapshot:** interest rates 150.05 bp from 101 yearly changes of the effective federal funds rate at quarter ends (Q3 2001 to Q3 2026); the default was 120. (The mockup said 149 from 102 changes: it counted the unfinished fourth quarter.)
- **The Bureau of Labor Statistics series, loaded 12/1 with the user's key:** warehouse construction PCU236221236221; insurance PCU9241269241265, janitorial PCU561720561720, property managers PCU531312531312, commercial power PCU22112222112242, CPI CUUR0000SA0; industrial leasing PCU5311205311203. Measured: construction 6.50% (84 yearly changes, 22 years; default 8), opex 1.92% (the average of the five, 88 changes, 23 years; default 5; alone they run from 1.6 for insurance and CPI to 4.3 for property managers), rent growth 4.00 points (120 changes, 31 years; default 2; the "rough" national rung below the firm's own history). The warehouse index's December figures match the ones read separately for the mockup.
- **How the key was handled (user, 12/1: "I can create an API with the BLS. Would that help?"):** the unkeyed API allows 25 requests a day from one address and this cloud address was over it all day. The key goes in the request's body, so it cannot be a network secret; the user registered, stored it as the environment variable `BLS_API_KEY` in the cloud environment's settings (never in chat), and a short helper session started on that environment (a running session does not see a new variable) ran `scripts/fetch-public-history.cjs` and `scripts/build-public-history.cjs` and pushed only `lib/publicHistoryData.js`. The key is not in the app or the repository. If a series is ever missing the card says "Not loaded yet" and the factor keeps its default.
- **For the end-to-end review:** a national cost index understates what one project or one building can overrun by (opex is now 1.9% where the default was 5%, so a 5% overrun reads as Highly unlikely); consider a floor or a stated margin over the measured figure. The manual and the release notes say to read the cost figures with care. The sample market history should move like a real one (it is a straight line, so the ladder sets it aside).
- **Tests:** `tests/node/history1213.test.cjs` (53), `tests/e2e/history1213.e2e.cjs` (28); `phaseU2`, `stress1212` and `phaseU.e2e` updated to the ladder.

**For a later release (user, 12/1): outside services that will need a subscription or a registration to handle volume.** "Let's note all the connectors, services, and other plugins we're using that will need a subscription to handle volume." Then: "what we are doing is good for now. we'll deal with third party subscriptions in a later release." The list as of 1.2.13 (what the app calls is from a search of the code; plans and prices are to be confirmed with each provider when this is taken up):
- **The app itself, for every firm that uses it:**
  - Supabase (the database, sign-in, file storage and the Chat function): one project today. To confirm: the plan's limits on storage, sign-in emails and function calls, and whether each licensed firm gets its own project.
  - Vercel (hosting the site): to confirm that the plan in use allows commercial use.
  - Anthropic (Chat): paid by use, with the $20 monthly limit set on 12/1 and a key that expires. To decide: one key for all firms or each firm's own.
  - Google (sign-in with Google; the map on an asset, which works without a key today and is billed by use once a Google key is set) and Apple (sign-in with Apple): each needs its developer account kept current.
  - Sign-in and invitation emails: sent by Supabase's built-in mailer, which is limited; a mail service is the usual step.
- **Market and rate data:**
  - New York Fed (overnight rates; today's SOFR): free, no key. Its terms ask for a notice of the source.
  - Bureau of Labor Statistics (cost and rent indexes): free; 25 requests a day without a key, 500 with a free registration key. The user registered on 12/1 and the key is stored in the cloud environment; it is used when a snapshot is built. If the app is ever to refresh these itself, the key would also go into Supabase.
  - Pensford (the SOFR forward curve, read from its public page): to confirm its terms for commercial use.
  - A market rate quote read from Yahoo Finance through two free web relays (`lib/sofr.js`: `query1.finance.yahoo.com`, `corsproxy.io`, `api.allorigins.win`): free and unsupported; to replace with a supported source before other firms rely on it.
  - Paid market data (CoStar, CBRE, Green Street, MSCI, NCREIF): each firm's own subscription, loaded by upload (1.2.14). To confirm with each: whether their terms allow the figures to be stored in the app.
- **Used by Claude to build and check the app (not by the app):** GitHub (the 45-minute test runs use its Actions minutes), Claude Code, and the connectors named in manual §3 (Context.dev for reading public pages, CREparser for lease and deal abstracts, the Supabase and Vercel connectors).

**Live: version 1.2.12, odds on the Stress Testing tab** (PR #156, merge commit `a8fc282`, on the user's "ok to merge" with GitHub's tests green; published 12/1; built 12/1 while 1.2.11 was in GitHub's tests, and put up after 1.2.11 went live; no database change; no new sample data).
- **The user's idea (12/1, "for discussion only"):** "in the portfolio management stress testing tab, I'd like to be able to add a probability when different factors are adjusted and scenarios are modeled. Anything within one standard deviation of the mean should have a probability assessment of Plausible; greater than 1 STD but less than 2 STD Unlikely, and greater than two Highly Unlikely." Then: "Instead of words like Highly unlikely should we show the computed probability?" and "proceed with all of your recommendations"; on the mockup (`docs/mockups/stress_1212_*`): "yes to all of your recomendations".
- **Decided:** the number leads ("about 1 year in 44"), the word is a tag; the user's bands on standard deviations, and the same bands as odds for a whole stress; two answers for a stress, the return (from the simulation) as the headline and the moves together beside it; the simulation reruns by itself; the adverse direction only.
- **Built:** in `lib/stressSigma.js`, `tailProb`, `bandOfSigma`, `bandOfProb`, `oddsText`, `factorOdds`, `jointOdds` (100,000 fixed draws with the tab's correlations; one move is exact); in `components/StressTest.jsx`, the odds line under each factor, the two boxes, the automatic rerun keyed to the stress, and a heading that wraps on a phone (it overflowed once a factor was moved; found by the new phone check).
- **The user (12/1): "yes, fix in 1.2.12. Also make sure you add a how this works to the How unusual is this stress section."** Done: `lib/stress.js` sets `stressVacancyPct` on an asset with units, and the rent-roll path of `lib/calculations.js` takes it as points of gross revenue lost each year (zero unless a stress sets it, so nothing else moves; an asset without units is stressed as before). The section carries `<HowThisWorks tab="stressodds" />` (`lib/howItWorks.js`, word for word in the manual). The finding, as first written:
- **Found while building:** on an asset with a rent roll whose units carry their own renewal probability and downtime (every sample asset), the **vacancy stress has no effect on the return**: `lib/stress.js` adds the points to the asset-level vacancy and adjusts the asset-level renewal and downtime, and the rent-roll path of `lib/calculations.js` reads none of the three. Vacancy +3 and +10 points both leave the sample assets' IRR unchanged. The Risk Report's "Vacancy +10 pts" stress uses the same function. Proposed fix: on a rent-roll asset, take the points as extra vacancy on gross rent each year (what the slider says: "Added to base vacancy rate").
- **The user (12/1): "In the stress testing section add a button on the top of the adjust factors to reset everything to their default levels of 0".** Then: "Just name it Reset". Done: a **Reset** button at the top of Risk Factor Adjustments, always shown, resting when nothing is moved; the small Reset beside the asset picker is gone.
- **For the end-to-end review:** the interest rate stress barely moves the sample assets' returns because each sample loan is floating with a rate cap renewed every year at the same strike, and the cost of the replacement caps is not repriced under the stress. Check whether that is the behaviour wanted.
- **At the user's request (12/1):** `.claude/settings.json` now also pre-approves web search and read-only fetches of thirteen named public data hosts (New York Fed, FRED, BLS, Census, Treasury, Federal Reserve Board).
- **Found 12/1 while starting the next release, and fixed on this branch 13 minutes into its GitHub run (a real defect in this release's odds):** `volatility()` took a standard deviation from any Market Data history with three yearly changes, however flat. The sample submarkets climb in a straight line, so vacancy came out at 0.000000000000001 points and rent growth at 0.01, and on the sample assets every move in those two factors read as "Highly unlikely" with the joint odds at zero. A measured figure under a tenth of the default is now set aside (`MIN_MEASURED_SHARE`, `TOO_FLAT`) and the default used, with the reason in the table. The ladder of the next release (blending by years of history) replaces this guard. For the end-to-end review: the sample market history should move like a real one.
- **Tests:** `tests/node/stress1212.test.cjs` (42), `tests/e2e/stress1212.e2e.cjs` (21).

**Agreed 12/1, and now split into 1.2.13, 1.2.14 and 1.2.15 (above): market history and back-testing** (user, 12/1: "Let's grab whatever free and public data we can... is there a default proxy we could use if market data is limited? I'm ok with the split you suggest."). To be scoped with a mockup. What the source check of 12/1 found (a research agent reading the providers' own pages; only the New York Fed's API was called directly):
- **Interest rates:** the New York Fed's Markets Data API needs no key and a browser can call it (tested): SOFR from 04/02/2018 and the effective federal funds rate from 07/03/2000. Its terms allow business use with a required notice.
- **Costs and rents (Bureau of Labor Statistics, public domain, cite BLS):** producer price indexes for new warehouse building construction (PCU236221236221, from 12/2004) and new industrial building construction (PCU236211236211, from 06/2007); for operating costs, CPI and the indexes for commercial property insurance, janitorial services, commercial electric power and nonresidential property managers; for rents, leasing of manufacturing and industrial buildings (PCU5311205311203, from 12/1995; noisy). The BLS API works without a key (25 queries a day; 500 with a free key); whether a browser can call it directly was not confirmed, so plan for the Supabase function.
- **Treasury yields:** the Treasury's daily yield curve feed (from 1990), no key. Its Fiscal Data API is open and free for commercial use but has no daily yield curve.
- **FRED** holds most of these in one place but its terms forbid storing or caching its data, and it needs a key: use the original sources for anything kept.
- **Not free:** no free national series for industrial vacancy or cap rates. Nareit's quarterly tracker (listed REITs' industrial occupancy and implied cap rate) is the nearest; its terms were not confirmed. So vacancy, rents and cap rates by market stay the user's uploaded history, with the proxy ladder (submarket, market, national, stated default, blended by years of data).
- **Not verified:** direct browser access to BLS and Treasury; the Nareit file's contents and terms; NCREIF.

**Live: version 1.2.11, value by method** (PR #155, merge commit `c813ff4`, published 12/1; built 12/1 while 1.2.10 was in GitHub's tests, and put up after 1.2.10 went live; no database change; `SAMPLE_DATA_VERSION` 28).
- **The user's yes (12/1):** "1.2.11 is a yes", then on the five-picture mockup (`docs/mockups/value_1211_*`): "Yes to all 8 questions. HOWEVER does that override anything in the lease roll or change external valuations provided by an appraiser? this should be an addition - I don't want to completely revamp the existing logic." So: nothing in `lib/valuations.js` changed; the methods only read; an appraisal is never touched; the one way to the value carried is the Use button for Q1 or Q3 (the entry the screen always had), undoable. A test compares every valuation, NAV and return with and without the settings.
- **The user's framing (12/1):** "there are 3 different way to calculate cash flows: model from the asset business plan, actual to date, and implied using the new models". Agreed with one refinement: the methods make no projection; each reads income the app holds. From it: initial yield shows two values, on the plan's NOI and on actual NOI ("I think that makes sense"; "perfect"). And: "Let's just make sure we lay it out in way that isn't confusing to the user, and that all numbers tie out."
- **Built:** `lib/valuationMethods.js` (the four methods, where the rates start, the range, using and taking off, the table the exports and Chat read), `components/ValueByMethod.jsx` (the card), `lib/cashFlowStatement.js` (the Cash Flow tab's statement, moved unchanged out of the component so both screens read one), a Worked value column, the Excel export, a PDF page, Chat's asset figures, `lib/sampleValueMethod.js` (version 28). The eight choices as recommended: four methods; one per asset with all four side by side; beside the appraisal, Use for Q1/Q3 only; rates per asset starting from the last appraisal and the plan; market rent from the asset; the discounted cash flow's period = the years left in the plan; no buyer's costs unless set; shown on the Valuation screens, their PDF and Excel, and Chat.
- **Decided while building:** the card is as of the quarter chosen at the top of the screen (not today), so the worked value and the value carried are of the same day and "Use" uses exactly the figure shown. The discount rate starts at the exit cap rate plus the plan's rent growth (the first try, the plan's unlevered IRR, gave a 28% rate on the sample; that IRR is shown for comparison instead). Using a worked value over a value typed by hand keeps the typed value so it can be put back.
- **Also in 1.2.11 (user, 12/1: "Remove Internal from screens you mentioned"):** the "Internal: not for distribution" notes are off GP Economics, Operator Economics and Total Economics; exports keep "INTERNAL".
- **Chat's setup, 12/1:** the user ran script 17; Claude checked it read-only and, at the user's request, added the Edge Function `chat` (Verify JWT on; identical to the repository's files); the user created the key (Default workspace, their own account), saved the secret and set the $20 limit. After 1.2.10 went live (12/1) the user turned Chat on and its first real question ("Which leases expire in the next 12 months?", all three portfolios) was answered: one question, two requests, about 4 cents recorded. Still to try together: a question from a document (the Library has the Airport Flex Park loan agreement as a PDF), and the boundary tests in the end-to-end review.
- **For 1.2.19 (user, 12/1): a data service's markets on demand.** The user: "If a deal is added to the aquisition pipelline in a new submarket the app should load the corresponding market data from the GreenStreet file." Today (1.2.14) an upload keeps only the markets matched to the firm's submarkets and drops the rest, so a new submarket has nothing to draw on until the files are uploaded again. To build: an upload keeps every market of the service's files (likely its own record kind, which is a database script for the user to run; the size was the reason 1.2.14 kept matched markets only); a pipeline deal gets a submarket and zip code; when a deal or asset arrives in a submarket with no match, the app pairs it with the service's market by name, shows the match for a yes, and the history, comps, grades and local cap rates for it are there at once; the market view on the Underwriter (left out of 1.2.17 for want of a submarket on a deal). Also (user, 12/1, on the license: "I can use their data for illustration purposes or for my own firm. I just cannot sell their data, which I am not. It will all be removed when we onboard new clients"): a button to remove a data service's data from the firm's data. A mockup first. The Green Street files are loaded into the user's firm's data at the user's request ("Use as much of it as we can"), never into the repository.
- **Placed by the user, 12/1, before the end-to-end review** ("lock the sold asset valuation markets in whatever release is best. does 1.2.19 make sense? Remove all \"internal\" notes from the entire app. Outside services can come in release 2.0."):
  - **1.2.19 also carries the sold-asset lock left over from 1.2.7:** a sold asset's valuation marks, uploaded files and lease documents are locked like the rest of its figures (same rules as 1.2.7: starts at the closed sale, administrators unlock with a reason for 24 hours, a partial sale locks the units sold, the lock is in the database too). Claude's answer: yes, 1.2.19, because that release already needs a database script, so the user runs one script, not two.
  - **1.2.18 removes the "internal" notes across the app:** the "(internal)" in screen and report titles (GP Partners, Total Economics, GP Economics, benchmarking, the performance report), "Internal." at the end of screen notes, and "INTERNAL - not for distribution" on reports. To confirm on the mockup, with the full list: the words stay where "internal" is a value and not a note (a valuation's source "Appraisal / Internal"; a fund's "internal limits" beside the LPA's), and whether "not for distribution" and the risk report's watermark go too.
  - **Outside services and subscriptions: release 2.0.**
- **Where the beta line is (user, 12/1: "I agree with all your comments").** The first beta is v1.2 after the end-to-end review, plus a thin slice of 2.0. Stage 1, demos on the sample firm: v1.2 as reviewed, the marketing material and a demo script, no data service figures in anything a prospect sees. Stage 2, two or three design partners on their own data: each firm's data kept separate, setting up a new firm and inviting its people, loading their existing data from files, a one-page security answer. Workflow (1.3), Construction (1.5), Treasury (1.6), side letters and REIT tests, single sign-on, the Yardi connection and billing come while the app is in market, in the order customers ask.
- **Workflow that each firm defines (user, 12/1, for 1.3 scoping): "Perhaps we architect workflow capability to allow the customer to define their own workflow - aside from what's already in the app- as it will likely differ among firms."** Agreed direction: one workflow engine, where a workflow is data, not code: steps, the order, who approves, what each step needs before it is done, reminders. The Acquisitions (26 steps) and Dispositions (25 steps) workflows ship as starting templates a firm copies and edits (add, remove, rename and reorder steps; set approvers), never as fixed screens. Kept fixed: the small set of step types and the checks that read the app's own figures (an IC memo approved, a budget saved), so everything still ties out. The first cut is a step list editor, not a drawing tool; branching and conditions wait for a customer to ask. To be mocked up when 1.3 is scoped, with the design partners' real processes as the test.
- **New client setup, conversion and implementation (user, 12/1: "New client setup, conversion, and implementation will also be important."), part of the 2.0 slice that comes before the design partners.** Three parts to scope: (1) setup: a new firm, its people, its funds, portfolios and settings (approval lines, limits, assumptions), from a short guided checklist; (2) conversion: loading the firm's existing assets, rent rolls, loans, budgets, valuations and history from its own files (Yardi and MRI exports, Excel models), with a tie-out report after each load showing totals in the file against totals in the app, and a trial load that can be thrown away and redone; (3) implementation: a go-live checklist with a status the client can see, and a parallel period where the app's figures are compared with the client's current reports. The first two or three conversions are done by hand with the client, and what repeats becomes the import tools. Mockup first.
- **Recast the plan after v1.2 (user, 12/1: "We're good through the end of v1.2. I'm happy where we are. Let's recast the plan tommorrow to reprioritize the items we just discussed. Once those are addressed I can start showing it.").** To do with the user on 12/2: re-order the Releases table so the items before the first showing come first (the beta line, the 2.0 slice with setup, conversion and implementation), and the rest follows in the market. Nothing in v1.2 changes.
- **The user on the 1.2.18 mockup (12/1, `docs/mockups/backtest_1218_*`): "yes to all six, but in 2. have replay years include the previous 5 years (roll the years so it's always) so we capture an entire recent market cycle."** So: back-test and replay as drawn; the replay buttons are the named years (2005, 2008, 2009, 2020) and the five calendar years before the current one, rolling with the date (in 2026: 2021 to 2025), each year once, then "Other"; the sale share in bold in both DCF workings; the risk report section by portfolio on DCF (10yr), with the 75% asset line and the 85% portfolio line as firm settings; the profit split (income after loan payments, sale above what was paid, loan paid down) on Valuations and Asset Summary; every "internal" note of picture E removed, the watermark included, and the four other uses kept.
- **Simulation from history (user, 12/1, a question: "Is it worth running a monte carlo simulation with all years back to 2008 to come up with a truly random sample?"), for a release after 1.2.19, placed when the plan is recast.** Draw real years at random, each with everything that happened together in it, beside the bell curve simulation there is today. It keeps the bad years as bad as they were and the real links between factors. Proposal: every year with history, not only since 2008 (18 years repeat the same 18 outcomes); shown beside the bell curve result; the named replay years stay. Also on 12/1: "add a brief how this works line to the replay years noting why they were chosen" (built in 1.2.18).
- **1.2.18 as built (12/1).** `lib/backtest.js` (a factor's history of yearly moves, the longest of the submarket, the data service and the national series; history odds from 15 years; the held-up table; the replay of a year, the named years and the five before this one), `lib/saleShare.js` (the DCF (10yr) sale share by portfolio, value-weighted; the profit split), `components/ProfitSplit.jsx`, the replay card and its "How this works" line on Stress Testing, the Value at sale section of the Risk Report with its two lines (saved in the portfolio's `riskThresholds`: `saleShareAssetPct` 75, `saleSharePortfolioPct` 85; the mockup said firm settings, told to the user in the notes), the "internal" notes removed, titles and §1. No new sample data. Tests: `tests/node/backtest1218.test.cjs` (43) and `tests/e2e/backtest1218.e2e.cjs` (28). **Also 12/1: 1.2.16's tests failed in GitHub on "the bar is still one row"** (just after a save the bar shows the Saved tick; the subtitle had widened the name block about 30 px and the bar wrapped at 1440 px). Fixed on 1.2.16 and carried into 1.2.17 and here: tighter spacing beside the logo and a 10 px subtitle; tests restarted. **What's live at this point:** 1.2.15 (PR #159, `fedcce2`; before it 1.2.14, PR #158, `3397ea5`; the user: "published" for both).
- **1.2.19, risk-adjusted return for each asset (user, 12/1).** The user: "do you know of a way to calculate a sharpe ration on a real estate asset? If not, is there any other measure of risk adjusted return?", then "Let's mock up your suggestion and see how it looks" (`docs/mockups/riskadj_*`), then "I only want to do this for each asset. The first of the four slides you sent me", "Yes on 1-6. On 7, wherever you prefer, but ahead of the end-to-end run." Built: `lib/riskAdjusted.js` and a card on Stress Testing (expected IRR, spread, Sharpe, Sortino, chance of missing the target, chance of losing money, worst 5%, a chart), from the simulation's outcomes with no factor moved; the risk-free rate starts at the forward curve's average over the hold (the app holds no Treasury yield: told to the user), the target at the business plan's IRR target; both typed for the visit, not saved. No portfolio table, no information ratio (picture B was dropped). Tests: `tests/node/riskadj1219.test.cjs` (24), `tests/e2e/riskadj1219.e2e.cjs` (11). The user, 12/1: "Ok to merge" (1.2.18, when green). **Renumbered 12/1: this release took 1.2.19 because it was built first. What every note above calls 1.2.19 (a data service's markets on demand, the remove button, the sold-asset lock, exit cap against the market, the source on borrowed figures) is now 1.2.20, the last release before the end-to-end review.**
- **1.2.20 mockup sent 12/1 (`docs/mockups/dataservice_1220_*`), eight questions open.** An upload keeps every market (needs one database script, a table of its own for the service's files; the alternative is matched markets only, as today); a button to remove a service's data; submarket and zip code on a pipeline deal; a new submarket matched to the service's market by itself and used after a yes; the market view on the Underwriter; an exit cap rate below the market's flagged on the asset and in the Risk Report (amber below, red more than 0.50 points below, a risk threshold); the sold-asset lock for valuations, files and lease documents with the 1.2.7 unlock; the source and date on every borrowed figure, with a test. The counts in the pictures are made up. **Green Street upload to the firm's live data:** the match list was sent 12/1 (nine submarkets to six markets; read-only read of the submarket names); nothing is written until the user's "ok", and only after the user has opened the app on 1.2.17 so the made-up sample service has loaded first (it would otherwise overwrite the figures). The user, 12/1: "both published" (1.2.16 and 1.2.17).
- **The user on the 1.2.20 mockup (12/1): "yes to all your questions".** So all eight as proposed: every market kept (one database script, a table of its own), the remove button, submarket and zip code on a pipeline deal, a new submarket matched by itself and used after a yes, the market view on the Underwriter, the exit cap flag (amber below the market, red more than 0.50 points below, a risk threshold), the sold-asset lock with the 1.2.7 unlock, and the source on every borrowed figure with a test.
- **1.2.20 as built (12/1).** The user: "do have to write the db script more than once?" (no: once), "ok. then keep all markets". `supabase/release_1_2_20.sql` (table `service_files`, `save_service_parts`, `remove_service_files`), `lib/serviceStore.js` (split, join, save in calls, load, `extendServices`, `ensureSubmarket`, `matchFromHeld`, `withoutServices`), the upload card (kept whole, match later, the script notice, remove), `components/UnderwriterMarket.jsx`, the pipeline zip code, `exitCapCheck` and the Risk Report section (threshold `exitCapBelowMarketPts` 0.5), `guardValuations`, `assertUnlocked` and `runUnlocked` in `lib/soldLock.js`, the source line on every card. Sample data version 31. Tests: `tests/node/data1220.test.cjs` (56), `tests/e2e/data1220.e2e.cjs` (20), and the sample load's browser tests check the zip codes on what is saved. **Added on the user's words the same day:** "can you add a button to the stress test to reset all values?" (Reset all, beside Reset; "ok"); "on the home page, move the asset watch list section ahead of upcoming events" ("not now!!", "don't stop anything": done as the last item); "we need to add a link or something to make it easy for the user to know how to setup the loan" (the Loan setup card on the Debt tab). **Green Street in the firm's live data:** not written through the connector (it takes data only as typed text); the user uploads the 14 files on Market Data and sets five matches by hand (Henderson to Las Vegas, Kent and Everett to Seattle, Long Beach to Los Angeles, Fontana to Inland Empire); the counts are read back afterwards. The user, 12/1: "published" (1.2.18).
- **The firm's Green Street upload, read back 12/1 (the user: "greenstreet upload is done").** All 14 files were brought in on 1.2.18, but only four of nine submarkets were on Green Street (Las Vegas, Dallas, Fort Worth, Houston): the other five had stayed matched to the made-up sample service's markets, and the sample's figures sat beside real ones under names both use. Counts kept: 79 sales, 3 market grades, 24 submarket grades, 24 cap rates by submarket, 358 by zip code, 0 rent comps. Fixed in 1.2.20 (`sampleGivesWay`, `pruneMapping`, and `withSampleService` no longer adds the sample beside a real service). **Next for the user, once 1.2.20 is live and its script is run:** upload the 14 files once more (they are then kept whole) and set five matches on Market Data (Henderson to Las Vegas, Kent and Everett to Seattle, Long Beach to Los Angeles, Fontana to Inland Empire); the counts are read back again (expected 194 sales, 6 and 48 grades, 44 and 830 cap rates).
- **1.2.21, Loan setup (user, 12/1).** "where is the underwriter pulling that from? Does it have to be manually entered, or can you upload from a term sheet. In the Debt tab, how would set one up? For example, if we refinanced, we'd need to create a new loan. There needs to be easier way to setup a loan." As found: the Underwriter's loan terms are typed; a term sheet is read only through Documents; the Debt tab shows results and the terms are in the asset's inputs; an asset holds one loan, so a refinance overwrites it. Proposed and agreed ("I like your suggestion. go with it"): a Loan setup on the Debt tab and the Underwriter with three ways in: from a document read there, by hand in one form, and a refinance as a new loan from a date with the old loan kept in the history (payoff, prepayment cost, net proceeds), every calculation following the right loan on each date. Mockup first. Whether it comes before the end-to-end review is decided in the plan recast of 12/2 (proposed: before).
- **The user on the 1.2.21 mockup (12/1, `docs/mockups/loansetup_1221_*`): "all confirmed".** So all eight as proposed: (1) "Set up a loan" at the top of the Debt tab and on the Underwriter; (2) from a document, read on the spot, each term beside what is held with its page, nothing changed until confirmed, the file put in Documents by itself; (3) by hand in one form, in a term sheet's order, the terms moving out of the asset's general inputs so there is one place; (4) a refinance as a new loan from a date, the old loan paid off and kept, with payoff, prepayment cost, closing costs and net proceeds; (5) a planned refinance can be changed and shows in the business plan, a closed one is the record; (6) Cash Flow, returns, Portfolio Debt, covenants, the Risk Report and Sell/Hold use the loan in force on each date; (7) one loan on an asset at a time, a second loan alongside (mezzanine) left for later; (8) built as 1.2.21, before the end-to-end review.
- **The user on reading documents (12/1): "a".** Claude had found that documents were not read in the app (a prompt, then the abstract pasted back) and offered (a) real reading in the app through a function in the firm's Supabase project using the Chat key and limit, or (b) the paste step inside Loan setup. Built as (a), for loan documents.
- **1.2.22, screens that flow (user, 12/1).** Portfolio Return, Returns: "It doesn't flow at all. there is also a big yellow box in the middle of the page"; "yes" to the proposal and "yes to all your questions" on the mockup (`docs/mockups/returns_1222_*`). Decided: Returns holds returns only (headline, by asset, attribution, then the comparison with underwriting); every setup control moves to Capital; warnings are one line that opens. **This supersedes the 1.1.6 placement of the fund terms at the top of the card on Returns.** Portfolio Debt: "move the debt refinancer tool be just below the Portfolio Debt Summary", "ok to fix as you suggest": the planner second, with a line and a button for each refinance planned on an asset. Asset Debt: "move the live rates to the top", "a" (above the asset picker), and "ok with airport flex" (the asset's heading above Loan setup): this supersedes the 1.2.20 order (Loan setup right under the live rates, above the heading). Reset view: "Could we add a refresh button to every page to bring the user back to the default view? Keep the prompt to ask them to save their work"; "Your read is correct" (first inner tab, filters and sorts cleared, panels closed, top; no data change; the tab, portfolio and asset stay). Headline: "I want to change the Headline under Baywise to CRE Intelligence and Analytics". Fix: the sample data service with no mark of who loaded it steps aside (found on the firm's upload).
- **For the end-to-end review, a design section (user, 12/1).** "In the loan setup, something to note for the design section of the end to end review. The font colors and sizes... I had no idea that was file upload function." And: "I love the loan setup layout. Very nice". To review: one upload control for the whole app (39 upload controls were counted, 8 of them bare file inputs; Loan setup's is fixed in 1.2.22), label sizes and colours, and Loan setup's layout as the pattern to follow.
- **For the end-to-end review, "start it where you work" (user, 12/1).** On Offers: "They should be able to enter a new offer in the offers section. That's need to be consistent throughout the app, so highlight in the end-to-end". The review lists every screen that sends a person to another tab to begin something. Found so far: Offers (start on Assets for Sale), portfolio limits and portfolio terms (upload on Documents), the loan agreement card (Documents), Track Record (closing statement on Assets for Sale), the asset summary's valuations (Valuation).
- **For the recast of 12/2, navigation (user, 12/1).** "debt in asset management? I dont' see it": the Debt tab sits behind the Financials group and was missed. Tabs behind a group are easy to miss; options to weigh: all tabs visible on wide screens, a tab search.
- **1.2.23, decisions of 12/1 made after the 1.2.22 branch went into tests.**
  - **Upcoming Events (user).** "we have to trim the number of upcoming events in the Executive Dashboard. This should only tag executive level items, like launching a new portfolio, or buying/selling assets, loan document execution, or other meaningful events". "yes to the list of events to capture. 1. no, 2 yes"; on rate caps and covenant tests, "both out". Kept: a portfolio's dates, purchases, sales, loans (closing or refinance, maturity, extension notice), construction completion, and a very large lease expiration (Claude's line: 10% of the portfolio's rent, told to the user).
  - **Chat first (user).** "I also don't like the select portfolio bar on the homepage sitting above the Chat box. I thought we put chat on top."; "I want chat first."; "every tab". The order since 1.2.2 had been bar, picker, Chat.
  - **One page template (user).** "We need to have a consistent design layout on each page." "Should we wait until the end-to-end reivew is run?" Claude: draw the template now (the review needs a standard), fix the older pages after the review. "go". Mockup `docs/mockups/template_*`: "yes to all, but I don't like the green." The green was the mockup's own "Proposed" label, not part of the template. Colour rule agreed: blue for what you can press and where you are ("I thought it was things you can press and where you are?" Yes); green and red for gains, losses and status ("keep that in the app"); navy for neutral labels. Order agreed: template, 1.2.23 built to it, end-to-end review against it, one design release.
  - **The 1.2.23 mockup (user).** `docs/mockups/start_1223_*`: "yes to 1-7". On the button "Upload the offer letter to read": "funny word... what does that mean?" So a button says only what you do ("Upload offer letter"), with the next step in a line under it.
  - **Faster tests (user).** "do you write the browser test scripts GitHub runs, or do they have their own." Claude writes them; GitHub supplies the machine. "Does git have to rebuild the entire app everytime?" The build is two minutes; the forty are the suites run one after another. "we have to speed up these github browser tests." Four parts side by side.
  - **For the design section of the end-to-end review (user).** "I find text color and headings hard to follow. Particularly the grey font. I find the Functional areas sub-menus very hard to follow. The headings are different and the font just blends it all". And, half in jest: "be generous in inserting the Baywise logo whenever we can get away with it." To list: where the logo shows today (top bar, sign-in, browser tab, report headers) and where it could go (Excel exports, the loading screen, empty pages, the phone's home-screen icon).
  - **The IC memo page (user).** "the loan quotes section of the aquisitions IC memo should be inside the tab. Or this the place to enter quotes. It's very confusing. If Loan quotes is meant to input new quotes, label it to catch the users eye. Call it Critical Items list or whatever else. box sitting below loan quotes is confusing. Let's just jump into the memo". Claude proposed moving the quotes into the memo's financing section; the user chose otherwise: "I think the Loan Quote Entry should stay at the top because it's an open workflow items critical the memo. I jump into the memo after that. The top of the page is action oriented. Should focus the user on tasks that need to get done. The bottom is information in the memo." "yes!" Built in 1.2.23: a To do box on top (Enter loan quotes, the sections to finish, the committee's decision, Issue and the exports), the memo below, no Memos box, a picker for other versions. **A rule for the page template: actions and open tasks at the top of a page, information below.**
  - **Who can see the site (user).** "if anyone on the internet pulls up the site what will they see? The entire app? Should we layer a login screen in front of it?" Today (`REQUIRE_SIGN_IN` in `lib/cloud.js`): signed out, every screen shows read-only on the made-up sample portfolio held in the browser; the firm's data loads only after sign-in, under the database's access rules; the manual, the sample PDFs and the program's code are public files. Advice: a sign-in screen in the app first (small; it does not hide the code, since the site is plain files), and a lock at the host as the real one (may need a paid plan or a change in how the site is built). The user: "choice - not yet" (no public demo for now) and "ok on your suggestion": the sign-in screen is the next small release (1.2.24); the host's lock and the demo question go to the recast of 12/2. A check of the access rule on every table goes into the end-to-end review.
  - **For the recast of 12/2: underwriting at closing (user).** "what happens to the acquisitions underwriting when a deal closes? can I go back and export or look at the final underwriting at closing?" Today: the chosen underwriting becomes the asset's live model at conversion; nothing is frozen by itself (Freeze underwriting baseline is a button on the asset); the comparison Underwritten vs. actual and the Final IC memo are what can be exported; the closing underwriting itself cannot be opened. Proposed and added to the recast list ("add it"): freeze at conversion by itself, a read-only "Underwriting at closing" on the asset with Excel and PDF, and a plain note on assets with no baseline.
- **1.2.23, offers start on Offers (user, 12/1).** "How do I initiate entering a new offer? I think have have to go back one tab to assets for sale and upload the Offer Letter. That's not how people will user it." Agreed ("yes to your suggestion"): a **New offer** button at the top of Offers (pick the sale; type the offer in, or upload the offer letter and have it read; the letter is filed in the library by itself); each sale's group on Offers gets Add offer; Assets for Sale keeps a count and a link. **Active listings only** (the user: "offers should only be allowable for active listings"): New offer does not start a sale. Part of 1.2.23, mockup first.
- **1.2.23, Finance in two groups (user, 12/1).** "In the finance tab, group the four existing tabs as Profitability and add a second called Treasury, for which will serve as a placeholder now until we scope out treasury in a future release."; "Can that go in 1.2.23?" Yes. Finance gets two groups: **Profitability** (the four tabs there today, unchanged) and **Treasury** (one placeholder screen that says what is coming; scoped in a later release). The placeholder needs its line in the coverage test's list of tabs.
- **1.2.23 (was 1.2.22), upload where you work (user, 12/1).** "the workflow across the app is clunky. for example, it seems to start in the document library. That's weird. The documents library is meant to be just that - a repository of documents. It was never intended to be a key component of the workflow. The documents should be uploaded in functional tab they are related to. It should be upload doc - read doc and nourish baywise - store the doc in the library." Agreed. 1.2.21 does this for loan documents. 1.2.22 does it for every other kind: each document type gets its upload on the tab it feeds (lease on Leases, rent roll on Rent Roll, T-12 and budget on the asset's operations, closing statements on the asset, appraisal on Valuation, rate cap on Debt, insurance certificate on Insurance, estoppel on Leases, portfolio agreements on the portfolio's terms, offering memo and letter of intent on the Pipeline and Underwriter), read in the app by the same function (its list of readable types widened type by type, each with its own term list checked against the app's), shown beside what is held, used after a confirmation, and filed in the library by itself. The library keeps search, the file, the abstract and the audit of what was applied; its upload stays for documents with no tab. Mockup first. Its place before or after the end-to-end review is decided in the recast of 12/2 (Claude's view: before, since it changes how every tab is entered).
- **Three additions Claude proposed for v1.2, the user, 12/1: "yes to all 3".** Each goes on a mockup first.
  - **Where the return comes from (1.2.18, beside the sale-share section of the risk report):** each asset's profit split into income, the sale and debt paydown, from the asset's own model, tying to its profit elsewhere. (The user had looked for the share of return driven by the exit price; the app only had the share of value.)
  - **Exit cap rate against the market (1.2.19, since it reads the data service's cap rates):** flag any asset whose exit cap rate is below the service's cap rate for its market, on the asset and in the risk report.
  - **The source on every borrowed figure (1.2.19):** wherever a screen, report or export uses a figure from a data service, "Green Street, as of [the file's date]" beside it; a test that no such figure prints without its source.
- **For 1.2.18 (user, 12/1): the titles and the manual's section 1.** On whether the README and the manual's title change from "Industrial Real Estate Management": "title changes all to the new subtitle" (done on the 1.2.18 branch: README's first line and the manual's title now read "CRE Intelligence and Analysis"). On the rewrite of section 1: "show me your mock up of the new What the app is section of the manual" (the draft below, brought up to date, was sent again; it goes in on the user's OK, with no mention of industrial since the title no longer has one). The user on the draft: "i like it", so section 1 and the README's first line are written in on the 1.2.18 branch. On 1.2.18 waiting for its mockup: "ok on 1.2.18".
- **Asked for a later release (user, 12/1), not yet built:** the manual's §1 "What the app is" still describes an underwriting model; the user wants a description of a full workbench for CRE investment managers across the life of an asset, shown before it is written in. A draft was sent 12/1; waiting for the user's view of the wording (and whether to say "built first for industrial property"). README's first line to match.
- **For the end-to-end review:** the sample assets' market rent is about twice their passing rent, so worked values that count the uplift are far above the sample appraisals; check the sample's realism.
- **Tests:** `tests/node/value1211.test.cjs` (156), `tests/e2e/value1211.e2e.cjs` (26), plus a line in `coverage1122`, the saved-data check in `sampleSync.e2e`, and the sample tie-out's upgrade path.

**Live: version 1.2.10, Chat; all reports internal only** (merged 12/1 as PR #154, `1d908f0`, on the user's "ok to merge" with GitHub's tests green; the user: "published") (built 12/1 on top of 1.2.9; one database script, `supabase/release_1_2_10.sql`, a Supabase function and a key for the user to set up; `SAMPLE_DATA_VERSION` stays 27).
- **What's live:** 1.2.12 (PR #156, `a8fc282`). Before it, 1.2.11 (PR #155, `c813ff4`). **Next:** 1.2.13 (history for stress testing, above, in review), then 1.2.14 (market data from a data service, built), 1.2.15 (DCF 10yr), 1.2.16 (logo, subtitle and report header), 1.2.17 (comps, grades and local cap rates), 1.2.18 (back-test and replays), then the end-to-end review of v1.2, then v1.3.
- **What the user decided for Chat (12/1), in order:**
  - "will the chat box be limited to data within the app? How about plugins, connectors, and skills? I dont want it randomly searching the internet." then "I agree with all of your recomendations": the app's data only, through the app's own functions; no web search; no connectors, plugins or skills; any outside source later is its own decision, one at a time, off by default, mockup first. Every figure from the app with its screen named; general knowledge labelled; no guessing; stays on the subject.
  - The model: Haiku first, then "Go with Sonnet then" (Claude Sonnet 5.5; a setting, changeable without a rebuild). "I should be the only person who can use it for now. We will add others as we build out the app."
  - The limit: $20 a month "for now", kept after Claude said one person on Sonnet could reach it. At the limit Chat stops until next month with a plain message ("1").
  - Context: "Im still developing the app - no one is acutally using it yet nor will be for a while. I just want the functionality to work so I can show it to prospective customers." So Chat must show well on the sample portfolios.
  - Cards: Chat reads "What the asker can see (Recommended)"; "Read the documents too".
  - The mockup (`docs/mockups/chat_1210_*`, sent 12/1, eight choices): "yes to all". Opens over the current screen from the box; questions to try; each answer names its screen as a link; a document answer gives name, page and a short quote; drafts with Copy and a button to put them in the letter or memo on the person's own tap; past chats kept until deleted, private; the month's cost shown to administrators on Setup; the key in the user's own hosting account.
  - Where the key lives: the mockup said Vercel. Finding: the site is a static export with no server part, and Vercel's own functions folder is for projects that are not Next.js; changing how the site is hosted was a risk. Claude proposed a Supabase Edge Function; the user: "Supabase is ok, but I'll need your help configuring it. I increased effort to high."
  - Told before the pull request, and the user's answer "Ok to all. Keep going when ready": (1) reading documents costs more than estimated (about 3,000 to 4,500 tokens a PDF page: a 30-page lease about 20 to 27 cents on first read, an 80-page loan agreement about 50 to 70 cents, follow-ups about a tenth); (2) "Put it in the memo" is not built, to come in a later release; (3) filling uploaded Excel and PowerPoint templates is not part of Chat and becomes its own release.
- **Then, during the build (user, 12/1):** "to be included in a 1.2 release: remove the letter section from the quarterly performance report. this is internal only. Also, remove the internal warning box from the risk report. As of this release all reports are internal only." Put in 1.2.10, which was not yet in GitHub's tests. So:
  - The Performance Report has no letter, for the portfolio and for one asset: the box and "Redraft from the figures" on screen, the letter in the PDF and in Excel, and `draftLetter` / `draftAssetLetter` are gone. `issueReport` no longer stores a letter. A report issued earlier keeps its `letter` in the firm's data, and nothing shows it. "Internal notes" is now "Notes". The issue prompt no longer says to upload the PDF to the investor portal.
  - The Risk Report's red "Internal — not for distribution" box is replaced by one plain line (its date, and where the Performance Report is). Claude also removed the matching amber line on the Performance Report (portfolio and asset), for the same reason, and told the user. PDFs and Excel files keep "INTERNAL - not for distribution". The GP Economics and Total Economics screens keep their own internal note (not reports; asked the user).
  - Chat: "Put it in the letter" (built that morning from the mockup) is removed with `putChatDraft`; a draft has Copy, and a memo draft Open IC Memos. `propose_draft` takes `ic_memo_text` or `other`. The fifth question to try is "Summarize the latest Performance Report in a few paragraphs". The page hands Chat nothing that writes.
- **Built:**
  - `supabase/release_1_2_10.sql`: `chat_settings`, `chat_access`, `chat_usage` (no direct writes), `chat_threads` (private per person), their access rules, `chat_gate(ws)` and `chat_add_usage(...)`, which works out the cost in the database from the list prices. Tried on a throwaway Postgres on Claude's machine: an outsider, a viewer, an editor, an administrator and someone not signed in each get what the rules say; costs exact; usage add-only; chats private.
  - `supabase/functions/chat/core.ts` and `index.ts`: the function. It verifies nothing by a service key (none is used): the gate is asked as the person. It owns the instructions, the model and the four tools; fetches documents as the person; calls Claude with Anthropic's SDK (`@anthropic-ai/sdk` 1.15.0: adaptive thinking, the top-level cache marker, server-side fallback for a declined request, and the setting that lets a conversation continue if the instructions change between releases); records usage; maps every error to plain words. The project's public key is the one the app sends, else the one Supabase gives the function (current projects: `SUPABASE_PUBLISHABLE_KEYS`).
  - `lib/chatTools.js`: the four tools answered in the browser; sixteen topics, each by its own screen's function. `lib/chatTalk.js`: the conversation (append-only; at most eight rounds a question; a refusal or cut-off answer never runs a half-written tool call) and what the person sees. `lib/chatClient.js`: calls to the function and the database.
  - `components/ChatPanel.jsx` (the box and the panel; the panel stays in place while closed, so a chat survives going to look at a screen), `components/ChatSetup.jsx` (Setup → Chat), wiring in `app/page.jsx` and `components/SetupPage.jsx`.
  - `eslint.config.mjs`: the function's file is let through the "no untyped value" rule, since it passes on JSON in Anthropic's shape.
- **Checked against current sources on 12/1:** Anthropic's list prices (their pricing page; they match the script); Supabase's documentation on function secrets and keys (the function reads the publishable key the current way, and falls back to the older one).
- **For the user to do, with Claude's help (manual §12.2, step 3):** run script 17; make an Anthropic key with a $20 monthly limit; add it as the secret `ANTHROPIC_API_KEY` in Supabase; add the function `chat` (Claude can deploy it with the Supabase connector on the user's go-ahead); then Setup → Chat → Turn Chat on for me. The key is never pasted in chat.
- **Not built, recorded for later:** "Put it in the memo"; filling uploaded Excel and PowerPoint templates (its own release); Chat on the app's data when nobody is signed in (it needs a firm).
- **Tests:** `tests/node/chat1210.test.cjs` (118), `tests/e2e/chat1210.e2e.cjs` (45); the letter and the banners in `phaseL`, `assetReport`, `phaseL.e2e`, `phaseY.e2e`; the chat box in `calendar122`, `release127`, `design120.e2e`; `phaseQ` now reads the function's files too.
- **Idea, discussed 12/1, proposed as 1.2.11; the user said yes the same day and it is built (the 1.2.11 block above):** "in the cash flow section of the Asset Management section, I presume this feeds valuations correct? What method do we use? Could we choose between discounted cash flows and traditional capitalisation valuations (such as Hardcore Valuations, Term and revision, and initial yield?" Answer given: the Cash Flow tab does not set a value today (cost for six months; the appraisal in Q2 and Q4; rolled forward in Q1 and Q3); the app holds what each method needs. Then: "Should we make that it's own version. Is it a big build? Would it make sense to add it after 1.2.10?" Claude: yes, as 1.2.11, before the end-to-end review so the review covers it; medium, about like the loans release; a mockup first (for example, whether the value is shown beside the appraisal only or can also be used as the Q1 or Q3 value).
- **For the end-to-end review, noticed while testing:** on the sample portfolio at 2026 Q3 the Performance Report shows no LP capital called and an LP NAV of $0 (the sample buys on its credit line), with a gross IRR near -24.5%. Check that this reads right when the app is shown.

**Live: version 1.2.9, reports** (built 12/1 on top of 1.2.8; merged 12/1 as PR #153, `861dd4f`; no database change; `SAMPLE_DATA_VERSION` 27).
- **What's live:** 1.2.8 (merged 12/1 as PR #152, `60fd980`, on the user's "ok to merge" with GitHub's tests green). **Next:** Chat (1.2.10), the last release of v1.2, then the end-to-end review.
- **What the user decided (12/1), in order:** the two quarterly reports are the portfolio's and one asset's; for the firm only; a builder first, templates with Chat; saved reports run again and each run filed in the Library; the four parts (Performance, Operations, Debt and risk, Activity); draft, then issue. On the mockup's eight questions: "1. yes to add, buy we can remove the old quarterly report. 2. good for now, 3 ok 4. good for now, 5. Group by asset, 6. ok, 7. yes 8. no"; then "then leave reports that already exist in the test data". Then the names and layout: "Do we still need separate tabs for the reports? Let's call the Quarterly report the Performance Report, and keep the Risk Report name as is." And: "I agree with dropping 'internal' with your overlap suggestion."
- **Built:**
  - `lib/reportParts.js`: the Operations, Debt and risk, and Activity parts for a portfolio and for one asset, each a list of tables read from the function its own screen uses (the table in manual §7.82); `withParts` attaches them to a report, less any left out; `partsPdf` and `partsXlsx` print them. One shape of table for the screen, the PDF and Excel.
  - `components/Reports.jsx`: no inner tabs; the Report chooser; the parts with their ticks (`components/ReportPartsView.jsx`); the list of issued reports and custom runs. `components/AssetReportPanel.jsx` shows the asset's parts.
  - `lib/customReport.js`, `lib/customReportPdf.js`, `components/CustomReport.jsx`: twelve measures, a row per asset, totals (a return has none), one chart, PDF and Excel, saved definitions (`terms.reports.custom`) and filed runs (`terms.reports.customRuns`).
  - `lib/reportFiles.js`, `components/ReportFiles.jsx`: issued reports and filed runs in the Document Library; Open goes to the Reports screen on that portfolio, report, quarter and run (`app/page.jsx` `openReport`).
  - Names: Performance Report and Risk Report on screen, in the Excel titles and on the PDF covers. The PDF footer's "INTERNAL - not for distribution" stays, as on every Baywise PDF.
  - Sample data version 27: two saved Custom Reports and one filed run on Model Fund I, made in `lib/sampleFundData.js` by the Custom Report's own functions, only where the fund has none. The load step is the fund-records step that already runs (`sampleFundData`); it touches `reports.custom` and `reports.customRuns` only.
  - The sign-in form's "Create an account" link is gone (user, 12/1, card: "Remove the link"): new sign-ups are off, so it could not work.
- **Different from the mockup, told to the user:** no "saved stress cases" (the Stress Testing tab saves none; the Risk Report keeps its fixed shocks); leasing spreads and cash flow are not Custom Report measures (no screen holds a single figure for either).
- **Not changed:** any report already issued; the Risk Report's contents; who can see what.
- **Tests:** `tests/node/release129.test.cjs` (60), `tests/e2e/reports129.e2e.cjs` (33), three lines in `tests/node/coverage1122.test.cjs`, the load on what is saved in `tests/e2e/sampleSync.e2e.cjs`.
- **Answers of 12/1 while 1.2.8 was in test (question cards and messages):**
  - Locking a sold asset's valuation marks, uploaded files and lease documents: "Leave for v1.3".
  - Chat reads "What the asker can see"; Chat reads the uploaded documents too ("Read the documents too"), so a revised cost estimate is owed before setup; at the monthly limit Chat stops until next month with a plain message ("1"). Chat's scoping is complete; its mockup comes next.
  - The user asked whether all of v1 by the end of the week and v2 on the weekend is realistic. Claude: no, two to three weeks of building. The user: "it's not, stick to the plan".
  - Then: "Let's move v1.4 to a future release in v2.0 as I won't have Yardi access setup this week. We then can add 1.x as the last release of v1.0." The demo firm too: "Move it to v2.0." So v1 from here: 1.2.10 (Chat), the end-to-end review, 1.3 (workflow), 1.5, 1.6, then side letters and REIT tests last.
  - "We will need to scope and define new client setup and onboarding in a future release, at which time we can decide how to make the app multi company capable." Recorded on the 2.0 row; nothing is decided about it before that scoping.
  - Effort: the user asked whether to raise the model's effort. Agreed: medium for reports; high for Chat (1.2.10) and for the end-to-end review. Claude reminds the user at each.

**Live: version 1.2.8, sign in with Google or Apple** (built 12/1 on top of 1.2.7; merged 12/1 as PR #152, `60fd980`; no database change; `SAMPLE_DATA_VERSION` stays 26).
- **What's live:** 1.2.7 (merged 12/1 as PR #151, `82a94d2`, on the user's "ok to merge" with GitHub's tests green; the user: "1.2.7 published" and "supabase script ran successfully"). **Next, renumbered 12/1:** reports (1.2.9), Chat (1.2.10, the last release of v1.2).
- **What the user asked for (12/1):** "I want to allow users to sign into the app with their Apple or Google account. I already setup it up in Supabase". Claude proposed a small release of its own before the reports; the user: "Ok", then "I'm good with your plan."
- **Mockup:** `docs/mockups/signin_128_*`, sent 12/1. Four choices; the user: "yes to all four of your recomendations". (1) Email and password stay beside the two buttons. (2) An unknown email gets no firm. (3) Apple's Hide My Email: a note asking the person to share their email. (4) The account panel lists the ways a person signs in.
- **Found before building (read from the project's public sign-in settings, 12/1):** Google and Apple are on; GitHub is on too (the app does not offer it); new sign-ups are off, as the security review left them (11/30). So a Google or Apple email with no account is sent back by Supabase; the app says why. The redirect addresses already cover the live site and the previews (manual §12.1), since the password reset uses the same ones.
- **Built:**
  - `lib/signIn.js`: the two providers, `signInWays` (from the person's own account), `isHiddenAppleEmail`, `returnError` (what a failed sign-in says) and `withoutReturn` (tidies the address).
  - `lib/cloud.js` `signInWithProvider`: Supabase's own OAuth sign-in, coming back to the app's address. No Google or Apple secret is in the app.
  - `components/CloudPanel.jsx`: the two buttons above email and password (not on the reset-link form); **How you sign in**; the no-firm message with the email, the Apple note and **Sign in with a different account**.
  - `app/page.jsx`: a sign-in that comes back with a reason opens the form with the message and tidies the address; signing in with a different account signs out and opens the form again.
- **Not changed:** who can open a firm's data (People with access), the database, the sample data.
- **Not checked by a test:** a real Google or Apple sign-in on the live site. The user tries it after the release.
- **Tests:** `tests/node/release128.test.cjs`, `tests/e2e/signin128.e2e.cjs`.
- **Mockups filed with this release:** `signin_128_*`, and the reports mockup of 12/1 as `reports_129_*` (it was drawn as 1.2.8 and called `v128_*`; drawn before the names and layout the user chose afterwards, which are in the notes below and win).
- **A working rule the user set on 12/1, now in `AGENTS.md`:** "I brainstorm as we go and throw out ideas. Can you train yourself to not stop the current run when I do that? Everything I'll ask for can come in a future release. I don't want to slow things down." While a release is in GitHub's tests or waiting for the OK to merge, a new idea is recorded and placed in a later release; nothing is pushed to that branch but a fix.
- **Chat's boundaries (user, 12/1):** "will the chat box be limited to data within the app? How about plugins, connectors, and skills? I don't want it randomly searching the internet." Then: "I agree with all of your recomendations". So: the app's data only, through the app's own functions; no web search; no connectors, plugins or skills attached; any outside source later is its own decision, one at a time, off by default, with a mockup first. Every figure comes from the app with its screen named; a statement from general knowledge is labelled as such; where the app does not hold the information Chat says so and does not guess; it stays on the app's subject.
- **After v1.2 (user, 12/1):** "if 1.2.9 is the last patch in v1.2, I want to stop there, unless we find issues we need to correct in another release. When that is done I think we should run the same end-to-end check that we did on v1.1, including user interface and usability checks." With the renumbering the last release is 1.2.10. Then the same end-to-end review as `docs/review-1.1.30`, with the screens and ease of use; Claude proposed adding a walk-through of the demo and tests of Chat's boundaries. Fixes ship as further 1.2.x releases; then v1.3.
- **Sales material (user, 12/1; not scoped, not to be raised before then):** after every v2.0 release is final ("we'll be building core functionality as we go"). Step 1: define the sales storyline with the user ("Add defining the storyline as the first task we need to do on that workflow. The[n] we can build the materials off that."). Step 2, built from it: "Teaser video, 60–90 seconds, for cold outreach and the website. Guided tour video, 3–5 minutes in chapters, cut from the same script. Run-of-show for a salesperson to drive the live demo."
- **Still open:** whether locking a sold asset's valuation marks, uploaded files and lease documents goes into the reports release. Asked twice; not answered.

**Live: version 1.2.7, a sold asset is locked; Active Leasing across the portfolios; IC memos with the documents** (built 12/1 on top of 1.2.6; merged 12/1 as PR #151, `82a94d2`; one database script, `supabase/release_1_2_7.sql`, run by the user on 12/1; `SAMPLE_DATA_VERSION` 26).
- **What's live:** 1.2.6 (merged 12/1 as PR #150, `ebf3e36`, on the user's "ok to merge" with GitHub's tests green). 1.2.7 is built on it. **Next:** the quarterly and custom investor reports (1.2.8), Chat (1.2.9).
- **What the user asked for, in their words (12/1):**
  - "in the Active Leasing the default view should be all available units across evert portfolio. In the Asset Selection Drop down there should be an option to display all." Then: "sort by longest vacant first. Available means able to lease now. yes to adding it to 1.2.7".
  - On IC memos in the document tabs and the Library: "yes, all documents should be stored in the library". On a printed map picture (a paid Google key): "leave as is".
  - On the mockup (`docs/mockups/v127_*`, six pictures) and its seven choices: "yes to all your questions. Ok on 7."
  - After the first build: "The IC memos should be viewable in the related functional areas: Acquisitions and Dispositions." Built as an **IC Memos** tab in each area (`acqmemos`, `dispmemos` in `lib/tabs.js`, 44 tabs; `components/IcMemosTab.jsx`), just before the area's documents tab: the area's memos, and a deal or sale to pick to open or start its memos. Back on the memo page returns to the tab it was opened from.
- **The seven choices, as agreed:** (1) the lock starts by itself when the sale is closed with its closing date; (2) administrators only unlock, with a reason, for 24 hours, every unlock kept in the asset's history; (3) a partial sale locks only the units sold; (4) the lock is in the database too, one script for the user to run; (5) sold assets are last in the asset lists, under "Sold", with a lock; (6) Active Leasing's "All" follows the portfolio chosen at the top; (7) "able to lease now" is vacant today in an asset still held, and a unit with a signed lease not yet started is left out.
- **What was built:**
  - `lib/soldLock.js`: `lockInfo` (sold, open, locked, the units of a partial sale), `unlockAsset` (reason required, 24 hours), `relockAsset`, `lockHistory`, and `guardDeals`, which every change a person makes to the assets passes in `app/page.jsx` (`setDeals`); the sample load and clearing sample data use `setDealsOpen`. `components/SoldLockBar.jsx` on every asset tab. The asset tabs' edit switches follow the lock (`lockedHere`).
  - `supabase/release_1_2_7.sql`: a before-update trigger on `firm_records` for a deal whose whole sale has closed and that is not unlocked. It keeps the record as it was (never fails the save), writes a "Turned away" line in `audit_log`, accepts an administrator's unlock, and leaves sample assets and partial sales alone. Run on a local Postgres after `setup.sql`, `firm_records.sql`, `release_1_1_31.sql` and `release_1_1_34.sql`, twice, and exercised.
  - `lib/home.js` `availableUnits` (vacant, no signed lease waiting, longest vacant first; `signed` counts those left out); `components/VacantUnits.jsx` `available`; Active Leasing's All held by the page (`leasingAll`), with an "All" choice and a "Sold" group in `components/AssetPicker.jsx`.
  - `lib/icMemoFiles.js` and `components/MemoFiles.jsx`: the IC memos listed under the Document Library, Acquisition Documents and Disposition Documents; Open goes to the memo (`IcMemoPage` takes `target.memoId`).
  - Sample data version 26: `lib/sampleSoldLock.js` `withSampleLockHistory` on the sold sample asset (in the builder and as a load step), made by `unlockAsset` and `relockAsset`.
  - Tests: `tests/node/release127.test.cjs` (50), `tests/e2e/lock127.e2e.cjs` (40), the load in `tests/e2e/sampleSync.e2e.cjs`, two lines in `tests/node/coverage1122.test.cjs`.
- **Known limits, said to the user:** the lock covers the asset's own record. Valuation marks, files in the document store and lease documents are kept elsewhere and are not covered by the guard or the database rule. The database rule covers whole-asset sales only. A memo is listed with the documents, not copied into the document store.
- **Also in 1.2.7 (user, 12/1):** "Can add the following text in the chat box: 'What can I help you with today?'" The placeholder's words are changed (`chat-prompt`); Chat itself is 1.2.9.
- **Deferred from 1.2.7 (user, 12/1, question card): "Later release".** Locking a sold asset's valuation marks, uploaded files and lease documents. Claude suggested 1.2.8; the user has not placed it yet.
- **Reports, scoped with the user on 12/1 as 1.2.8; now 1.2.9** (renumbered 12/1 when sign in with Google or Apple took 1.2.8; mockup `docs/mockups/reports_129_*`, sent 12/1 as `v128_*`). Where the lines below say 1.2.8, read 1.2.9:
  - Finding told to the user: both quarterly reports already exist (phase L: `lib/quarterlyReport.js`, `lib/assetReport.js`, Library → Reports, draft then issue, PDF, Excel). 1.2.8 adds the parts they lack and the custom report.
  - Names (user): "Let's call the Quarterly report the Performance Report, and keep the Risk Report name as is. Since they are all expected to be produced quarterly, there is no need for the naming convention." And: "I agree with dropping 'internal' with your overlap suggestion." So: **Performance Report**, **Risk Report** (no "(internal)"), **Custom Report**.
  - One Reports screen with no inner tabs: choose the report, a portfolio or one asset, and the quarter; saved and issued reports listed underneath.
  - The four parts (user, card): Performance, Operations, Debt and risk, Activity; the asset report mirrors the portfolio report. New in Operations: leasing in the quarter, rent delinquency, capital projects. New in Activity: purchases and sales, IC decisions, the Closing Calendar's next 90 days. A part can be left out of a report.
  - Overlap (agreed): the Performance Report carries a short debt and risk summary (loans, maturities, the watch list); the Risk Report carries the detail, including recourse and crossed loans, the stress test, tenant credit and rent delinquency by tenant. Each points to the other.
  - For the firm only (user, cards: "Inside the firm only"; custom reports "Internal only too"): nothing is formatted for an investor.
  - Custom Report: portfolio, assets, period, measures as drawn; **group by asset only** (user: "5. Group by asset"); a table with totals and one chart; PDF and Excel; saved to run again; each run filed in the Library. Uploaded Excel and PowerPoint templates wait for Chat.
  - Draft, then issue (frozen for the quarter), filed in the Library with each run of a saved custom report.
  - No firm-wide report across portfolios (user: "8. no").
  - Existing reports: the user first said the old quarterly report could be removed, issued ones too; after Claude's caution about saved data: "then leave reports that already exist in the test data". So nothing already issued is removed; the expanded layout applies to new reports.
- **Chat, scoped with the user on 12/1 as 1.2.9; now 1.2.10** (the last release of v1.2; mockup to come; its boundaries are in the 1.2.8 block above):
  - Context (user): "I'm still developing the app - no one is actually using it yet nor will be for a while. I just want the functionality to work so I can show it to prospective customers." So Chat must show well on the sample portfolios: suggested questions under the box, and each answer says where its figures come from.
  - Read-only; drafts the written parts of IC memos and report commentary; numbers always from the app's own functions (cards: "Yes to both"). Fills uploaded report templates (moved from 1.2.8).
  - Who: "I should be the only person who can use it for now. We'll add others as we build out the app." A short list of who may use Chat, holding the user's sign-in. Past chats kept, private to each person.
  - Model: Claude Sonnet 5.5 (user: "Go with Sonnet then", after first choosing Haiku), kept as a setting so it can change without a rebuild.
  - Cost: the user asked to see the cost first; an estimate was sent on 12/1 from Anthropic's list prices as read that day (to be re-checked before setup). Monthly limit: "$20 for now", then "keep $20". The limit is set by the user in their own Anthropic account when the key is made; Claude gives the steps then.
  - Still to scope: what Chat may see; whether it reads uploaded documents; what happens at the limit.

**Live: version 1.2.6, IC memos made by the app** (built 11/30 to 12/1; no database change; `SAMPLE_DATA_VERSION` 25).
- **What's live:** 1.2.5 (merged 11/30 as PR #149, `6f62f11`, on the user's "ok to merge"; the user: "Published"). **Next after 1.2.6:** locking a sold asset (1.2.7), the quarterly and custom investor reports (1.2.8), Chat (1.2.9).
- **What the user asked for on 11/30 and 12/1, in their words:**
  - The memo's contents (answers to Claude's three questions before the mockup): "1 correct [a purchase memo and a sale memo], 2 yes to all the above, plus the capital pan, pictures, a map, tenant roster with SIC code, and current owner. 3. yes [PDF and an editable Word file]". Then: "also the diagram of all the units"; "In the IC memo, and the expected cash flows"; "oh, we also need to add the planned rent roll to the acquisitions memo."
  - After the mockup (`docs/mockups/ic_memo_126_*`): "The memo should have clear heading at the top. There will be: Preliminary Acquisition IC Memo, Final Acquisition IC Memo, Preliminary Disposition IC Memo, Final Disposition IC memo." "yes to your recommendations on the 10 choices. Note we already have google maps plugged into the Asset Business Plan." On whether the Preliminary has the same sections as the Final: "Same. Call out the sections that are not finalized. The Preliminary Acquisition memo should display the various loan quotes received and make a suggestion on which to pursue."
  - The Closing Calendar: "the closing calendar sits under acquisitions, even though it covers acquisitions and dispositions. any recommendations?" Claude: one calendar on two tabs. "yes, show in both places"; "we can add it to 1.2.6 so we don't interrupt the run?"
  - The sample exit cap (Claude had noted the sample base case sat at 4.00%, the bottom of the new table): "yes to a more typical figure". Claude proposed 5.50%, then 5.00% (at 5.50% the sample deal's IRR is 7.7%); accepted with the ten choices.
  - "I like the how this works link in the home page. Can we add that to the following tabs: Underwriter, Portfolio Impact; Distribution Analysis, Stress Testing, Sell Hold Analysis." "go into 1.2.6". "Add How this works to all the tabs in the finance section as well".
- **Built:**
  - `lib/icMemo.js`: the four memo kinds and their headings; the acquisition memo's sections as blocks (drafted wording, tables, the unit diagram, the map, the pictures), each with a status (final, or open with the reason); loan quotes (`makeQuote`, `quickWithQuote`, `compareQuotes` and its rule); the memo record (`makeMemo`, `memoView`, `issueMemo`, `setDecision`), kept on the Pipeline deal (`icMemos`, `loanQuotes`) or on the sale (`icMemos`). `lib/icMemoSale.js`: the disposition memo from `offersCompared`, `netProceeds`, `saleDistribution`, `crossedOnSale`. `lib/icMemoPdf.js` (jsPDF) and `lib/icMemoDocx.js` (a Word file written without a library: `zipStore` is now exported from `lib/xlsx.js`).
  - `components/IcMemoPage.jsx`: the page (`activeTab === "icmemo"`, `memoFor` in `app/page.jsx`), opened by **IC memo** on a Pipeline deal (`components/Pipeline.jsx`) and on a sale (`components/Dispositions.jsx`). Portfolio impact is `fundImpact` for the deal; the comps are the firm's comparable sales near the deal.
  - `lib/dispositionApply.js`: `keyTermsOf` and the "Key terms to call out" row of an offer letter; `BLOCKS.offer_letter` in `lib/dealDocTypes.js`; the box on the Offers tab; the table in the sale memo. `scripts/sample-deal-docs/disposition_docs.py`: the three sample offer letters with an "Other terms" section; reprinted, copied to `public/sample-docs/`, and read into `lib/sampleDocTerms.json` by `make_terms.cjs`.
  - A SIC box on the Detailed Underwriter's rent roll (`components/UnderwriterDetail.jsx`); carried to the asset's unit at closing (`lib/underwriterHandover.js`).
  - The Closing Calendar's second tab (`dispcalendar` in `lib/tabs.js`: 42 tabs) and its All / Purchases / Sales buttons (`components/ClosingCalendar.jsx`, `startOn`).
  - `lib/howItWorks.js` and `components/HowThisWorks.jsx`: the notes of seven tabs (GP Partners and Total Economics already had the link); printed word for word in the manual's §7.75.
  - Sample data version 25: `lib/samplePipelineUw.js` (`withSampleExitCap`: 4.00% to 5.00% only where it is still 4.00%); `lib/sampleMemos.js` (SIC codes, three loan quotes, a draft memo on the sample purchase and on each sample sale with offers, the offers' key terms); the load step in `app/page.jsx`.
- **Found while building:**
  - The app has no live link to Claude, so the memo's wording cannot be drafted by Claude inside the app. The app drafts it from the figures; the label reads "Drafted by the app". Told to the user on 11/30. Claude can draft it once Chat (1.2.9) is in.
  - The Google map cannot be printed without a paid key (the Asset Business Plan's PDF has the same limit): a printed memo carries the address and a link. Told to the user.
  - The sample offer letters already existed for all three sample offers; what was missing was their key terms.
  - `tests/node/ventures1128.test.cjs` passed `creditRows` the wrong option name (`todayISO` for `asOf`), so it read the real date and began failing on 12/1. Fixed; it would have failed on the live code's next test run too.
  - GitHub's test run was stopped at its 40-minute limit on 1.2.5 (63 browser suites take about 41 minutes); the limit is 75 minutes since 1.2.5.
  - The browser tests' helper that finds a tab's area missed the last tab of the area you are in (its title ends "(you are here)"); fixed in `tests/e2e/fixture.cjs`.
- **Decided by Claude while building, for the user to overrule:** an approved Final memo fills the IC approval date and a Preliminary one does not; the margin for preferring a non-recourse quote is 1.0 point of IRR; pictures for a purchase are kept on the deal's underwriting; opened from Home the calendar shows all deals; the calendar's exports hold what is showing.
- **Tests:** `tests/node/release126.test.cjs` (new, 82), `tests/e2e/memo126.e2e.cjs` and `tests/e2e/how126.e2e.cjs` (new); `tests/e2e/sampleSync.e2e.cjs` checks version 25's data as saved; `tests/node/coverage1122.test.cjs` has four new lines; `tests/node/calendar122.test.cjs` and its browser suite cover the calendar's two tabs.
- **For an upcoming release (user, 12/1), not built:** "in the Active Leasing the default view should be all available units across evert portfolio. In the Asset Selection Drop down there should be an option to display all." To be scoped with the user.

**For v2.0, scoped in discussion on 11/30 (not built): a Capital Raising area.**
- The user: "add a new Function named Capital Raising. It should have two tabs: Prospects, to setup and track all potential new investors, and additional commitments from existing investors. The second tab should be Sales Funnel, which will prioritize all prospects in process by the firm's confidence level to close. It should be able to interface with third-party CRM systems. We can define the details when we build it." "I think this should go somewhere in v2.0."
- **CRM systems (the user):** "Hubspot and/or juniper square", "and also Salesforce".
- **Raises (the user):** per portfolio and per deal, "both". "A single deal raise could end up in a single asset separate account, new commitments to an existing JV or SA, or as a co-invest in a fund."
- **Confirmed by the user ("correct in the two things that follow"):** a raise's destination can change mid-raise, and the prospects and their history stay with the raise; a deal raise links to its Pipeline deal, the equity required comes from the Underwriter, and the funnel shows raised against required.
- **Suggested by Claude, not yet confirmed:** each prospect tied to a raise with a target; a prospect who commits becomes an investor without retyping; stages with a default confidence that can be overridden; a next step and date on each prospect, shown on Home; NDAs, subscription documents and side letters in the Library; administrators choose who can see the area; CRM by file import and export first, then a live connection one system at a time (contacts from the CRM, commitments and confidence in Baywise); the area first in the bar, before Acquisitions.

**Live: version 1.2.5, loans, and the Closing Calendar's own events** (built 11/30; no database change; `SAMPLE_DATA_VERSION` 24).
- **Live since 11/30** (PR #149, `6f62f11`; published by the user). **After 1.2.5:** IC memos made by the app (built as 1.2.6, above).
- **The user, 11/30, after 1.2.4:** on the loans mockup's picture Q (resent at their request): **"yes to all"**, so every recommendation below stands. On the calendar: Claude asked whether the calendar changes could go in with loans ("1. it can") and whether a passed milestone date should count as an action on Home ("2. only if they are still open").
- **Built, loans:**
  - `lib/loanRecourse.js`: `recourseOf` (the type, what the guarantor answers for, the guarantors by name, the three other guarantees, the covenants, the crossings), `crossedWith` (two-way, same portfolio, by id when typed and by name when a document states it), `portfolioRecourse` (rows, the recourse total, the tightest covenant of each kind, the crossed pairs), `crossedOnSale`, `fieldSource` / `setByHand`, and the parsers for what a document says.
  - `lib/dealDocTypes.js` and `lib/dealDocApply.js`: sixteen new fields on a loan agreement and a term sheet, each with its place in `inputs.loanTerms`; a term applied from a document keeps the document's sentence (`loanTerms.recourseQuotes`) and is marked as read from the agreement or the term sheet (`loanTerms.recourseSource`).
  - `components/LoanRecourse.jsx` on the Debt tab (read view with source chips and quotes; Enter by hand); the card on `components/FundDebt.jsx`; the Crossed loan line on a sale (`components/Dispositions.jsx`); two lines on `components/RiskReport.jsx` from `riskReport().recourse`. Every screen uses the loan amount (`debt.loanAmount`), so the recourse dollars agree.
  - The two sample loan agreements are rewritten to state the terms (`scripts/sample-deal-docs/deal_docs.py`, section 6), reprinted, and read back into the app (`lib/sampleDocTerms.json`); `lib/sampleLoans.js` gives the seven loans with no agreement hand-entered terms carrying the guarantors and covenants the agreements state.
- **Built, the calendar:**
  - `lib/tabs.js`: Closing Calendar is the last tab of Acquisitions.
  - `lib/closingCalendar.js`: `calendarEvents` on a pipeline deal or a sale (`eventsOf`, `makeEvent`, `eventReady`), shown as milestones under "Other dates"; each milestone carries the key of Home's action for the same date (`milestoneActionKey`), `done` (marked by a person), `past` and `open` (past due); `EVENT_LABELS` moved here and read by `lib/home.js`, so the two call a date past due in exactly the same cases.
  - `components/ClosingCalendar.jsx`: Add event (the deal is required) and the Done tick; `app/page.jsx`: `setCalendarEvents`, and the tick writes the firm's `actionsDone`, the record Home's Completed already used. `lib/home.js` lists the added events.
- **Decided by Claude while building, for the user to overrule:**
  - "Still open" is a person's tick, and it is the same record as Home's Completed (there was no separate "done" on a milestone before; the calendar used to tick a date because it had gone by).
  - A date that records something that happened (a signing, a start, a closing, a listing) is never past due, as Home already had it.
  - Recourse dollars are worked on the loan amount, not the balance of the day, so the figure is the same on the Debt tab, Portfolio Debt and the risk report.
  - Portfolio Debt shows recourse in a card of its own rather than as more columns in the loans table (which is already twelve columns wide).
  - The guarantor in the sample documents is the fund's GP entity (Example Fund GP LLC) and a fictional principal, Jordan Example.
  - Only Model Fund I's loans get sample terms; the joint ventures' and the separate account's loans show "not entered", which is the state a firm starts in.
  - An event is removed from the deal's card (By deal); it cannot be edited in place.
- **Tests:** `tests/node/loans125.test.cjs` (32), `tests/node/calendar125.test.cjs` (21) and `tests/e2e/loans125.e2e.cjs` (31) are new; `tests/node/coverage1122.test.cjs` has three new lines; `tests/e2e/sampleSync.e2e.cjs` checks version 24's data as saved; `tests/node/sampleTieOut.test.cjs` follows the load's new step; `calendar122` (Node and browser) follow the last tab and the Done tick.

**Live: version 1.2.4, the detailed Underwriter, part 2 (capital, debt, exit), and Setup as its own page** (built 11/30; no database change; `SAMPLE_DATA_VERSION` 23).
- **What's live:** 1.2.3 (merged 11/30 as PR #147, `4b2426d`, on the user's "ok to merge"; the user: "published"). **Next after 1.2.4:** loans (1.2.5; the mockup is with the user for mark-up, below).
- **What the user asked for on 11/30, in their words:**
  - The exit cap table. "One thing to be added into 1.2.4. In the Underwriting tab, in the section called IRR / equity multiple: NOI growth × exit cap, show exit cap amount in .5% increments." Then: "in that table, what does growth represent? It's a little hard to follow. All I really need to see is the performance impact that different cap rates have." "I'd show the impact from 4 to 7%. And clearly highlight the base case at exit." Dropping the growth rows: "2 yes".
  - The ⋯ button. "Do we need the ... button to the right of the change log button?" "It is confusing." "Only site administrators should have access to those 3 functions - not users." Renaming owner to Administrator: "yes to rename". "Should that be in the setup tab instead of the change log?" (yes: Setup).
  - Setup. "The setup button now just displays the change log. Didn't it used to let you setup a new portfolio or asset here?" Claude: it still did, but it opened a row above the tab that was showing; proposed a page of its own with three sections. "ok".
- **Built:**
  - `lib/underwriterDetail.js`: `detailTerms(q)` (null in Quick): the project list in the asset model's shape, the loan-funded part, the reserve, the rate type, the interest-only years, the origination fee, the sizing tests, the forward exit. `makeProject`, `DEFAULT_CAPITAL / DEBT / EXIT`, `breakEvenOccupancy`. `withDetail` builds one year past the hold when the exit is on forward NOI.
  - `lib/quickUnderwrite.js`: `quickLoan` (the loan sized to the smallest test), `fixedRatePct`, the draws of loan-funded projects (`capexDrawSchedule`, the asset model's own), interest-only then amortization, the origination fee in equity, the reserve below NOI, the exit on next year's NOI; `exitCapTable` and `exitCapForIrr`; `toMainInputs` and `capEngineFields` carry all of it to the asset model.
  - `lib/calculations.js`: `capexLenderAmount` (the part of a project list the loan funds), a project marked equity-funded is not drawn from the loan, `capitalReserveAnnual` below NOI (`reserveBelowNOI` on each year), `exitOnForwardNoi`. All four do nothing unless the Detailed Underwriter sets them.
  - `components/UnderwriterDetail.jsx`: the Capital, Debt and Exit sub-tabs. `components/QuickUnderwrite.jsx`: Returns by exit cap rate in place of the grid; a note in place of the single Capex box while there is a project list. `components/CashFlowAnalysis.jsx` and `components/AssetSummary.jsx`: a Capital reserve line.
  - `lib/underwriterHandover.js`: at closing (`convertPipelineFrom` in `app/page.jsx`) the detailed underwriting's rent roll becomes the asset's units. The asset's NOI stays the build-up's years.
  - `components/SetupPage.jsx`: Setup as a page (`activeTab === "setup"`), three sections; Firm data and people only when the role is `owner`. The ⋯ menu removed from `app/page.jsx`; `handleSignOut` and a Sign out button (the picker row on a computer, the menu on a phone). `lib/roles.js`: `roleWord` (owner reads administrator) in `components/CloudPanel.jsx` and the messages.
  - Sample data version 23: `samplePart2` and `withSamplePart2` in `lib/sampleUnderwriterDetail.js`; the load step in `app/page.jsx`.
- **Decided by Claude while building, for the user to overrule:**
  - Equity for the whole capital plan is counted at closing, whichever year a project is in (the asset model does the same, so the two agree).
  - The loan holds back capital projects only. The mockup's "Holdback for capital and leasing" is capital only for now; a leasing holdback comes with loans (1.2.5), where the loan documents state the holdbacks.
  - The reserve is a flat amount each year (dollars per square foot × the rent roll's square feet).
  - A deal detailed in 1.2.3 stays on the final year's NOI for its sale until the user changes it; a new one starts on the year after the sale.
  - The exit cap table shows IRR, multiple, sale price and profit (dollars in millions on a phone, so all five columns fit without swiping).
  - Sign out sits beside the saved time on a computer (in the bar it made the bar two rows) and in the menu on a phone.
  - Signed out (no firm, only this browser) the Firm data and people section still shows, as the backup and restore did before.
  - Opening Setup does not ask about unsaved changes (the edits stay and are saved as usual), as the old row did not.
- **Tests:** `tests/node/underwriter124.test.cjs` (48, by hand arithmetic and against the asset model), `tests/e2e/underwriter124.e2e.cjs` (29) and `tests/e2e/setup124.e2e.cjs` (24) are new; `tests/node/coverage1122.test.cjs` has the new line; `tests/e2e/sampleSync.e2e.cjs` checks version 23's data as saved; six older suites that used the Setup row or the ⋯ menu now go through the Setup page (`layout`, `phaseO`, `phaseQ`, `phaseZ`, `design120`, `phone121`).

**Live: version 1.2.3, the detailed Underwriter, part 1 (the NOI)** (built 11/30 on the user's "mock up looks good" and answers; no database change; `SAMPLE_DATA_VERSION` 22).
- **Live since 11/30** (PR #147, `4b2426d`; published by the user). **After 1.2.3:** the detailed Underwriter part 2 (built as 1.2.4, above): (capital and reserves, debt structure and sizing tests, exit on forward NOI, sensitivities and break-evens; the rent roll handed to the asset's Rent Roll at closing).
- **The user's answers on picture Q (11/30):** 1 and 2 "you read me correctly" (Quick and Detailed both stay; leases roll by month, results by year); 3 "those are enough" (NNN, modified gross and gross, with an optional cap; an earlier message had said "NNN is enough"; all three are built); 4 "yes" (tax = price × a typed rate, from a chosen year); 5 "no" ("don't need mezz or preferred"); 6 "two releases"; 7 "yes" (the detailed underwriting becomes the asset's starting model at closing). And on the order: "loans can come whenever", so loans moved behind the Underwriter.
- **Property details and the pipeline (user, 11/30):** "Should we also add property description, like total square feet, number of units, unit size, current occupancy... I would think all of that is needed to decide on the purchase price." "The property level details should be added when a deal is added to the pipeline, correct? and the underwriter should pull from the pipeline." "The challenge with the pipeline today is I can't see any property details the way I can in the Asset Summary section... you could add a link next to the deal name that displays the property's details." Built: nine fields on the pipeline deal (`PROPERTY_FACTS`), a Details link beside each deal's name, the import matching their columns, and the Underwriter's Property sub-tab reading and writing the pipeline deal.
- **Built:**
  - `lib/underwriterDetail.js`: the build-up (`detailSchedule`), month by month: leases in place with bumps on the anniversary; rollover on blended terms (renewal probability weighting the renewal and new-tenant columns); the vacant unit's lease-up; expenses with growth; the tax line reassessed on the price; recoveries by lease type with an optional cap; general vacancy net of the rent roll's own; `propertyStats`, `rolloverByYear`; `withDetail` and `setDetailEnabled`.
  - `lib/noiOverride.js`: `overrideNoiGross(inputs, year)` and `overrideLeasingCosts`, read by `lib/quickUnderwrite.js` and `lib/calculations.js` (one definition; the two models agree in every year). `noiYear1` and `noiGrowthPct` stay live: a change to year 1 scales the years, a change to the growth tilts them, so Stress Testing and the sensitivity grids work on a detailed deal.
  - `components/UnderwriterDetail.jsx` (Quick | Detailed; Summary, Property, Rent roll, Leasing, Expenses) at the top of `components/QuickUnderwrite.jsx`; in Detailed the typed NOI boxes give way to a note, and the cash flow shows a Leasing costs line.
  - `toMainInputs` carries `noiByYear` and `leasingCostsByYear` to the asset model, so a linked deal's other tabs and the asset after closing use the same years.
- **Decided by Claude while building, for the user to overrule:**
  - The property management fee stays the Underwriter's own setting (% of NOI or of value), applied after the build-up, as in Quick; the mockup drew it as 3% of income. One fee setting, no double count.
  - The exit still uses the final year's NOI (as Quick does); the exit on forward NOI is part 2 with the rest of the exit.
  - At closing the asset keeps the NOI by year (its returns are unchanged); the unit-by-unit rent roll carrying over to the Rent Roll tab is part 2.
  - The sample detailed underwriting is on Example Canyon Flex (sample-pl-2), not the deal under contract (sample-pl-1), whose underwriting feeds the saved sample impact scenario and report; changing its NOI path would have changed those.
  - A tenant in free rent still pays its recoveries.
- **Found while building and fixed:** on a phone the Underwriter was 445 pixels wide once a pipeline deal was open (the SOFR curve's button row did not wrap; the phone test of 1.2.1 opened the tab with no deal picked). The Underwriter's number boxes had no accessible name; they have their label now.
- **Tests:** `tests/node/underwriter123.test.cjs` (57, by hand arithmetic) and `tests/e2e/underwriter123.e2e.cjs` are new; `tests/node/coverage1122.test.cjs` has the two new lines; `tests/e2e/sampleSync.e2e.cjs` checks version 22's data as saved.
- **v1.2 from here, renumbered (11/30):** 1.2.3 the detailed Underwriter part 1 (this); 1.2.4 the detailed Underwriter part 2; 1.2.5 loans (mockup sent, below; with the calendar's own events and its move to the last tab, if the user agrees); 1.2.6 IC memos created by the app (with an offer letter's key terms and sample offer letters); 1.2.7 locking a sold asset; 1.2.8 the quarterly and custom investor reports; 1.2.9 Chat. Where earlier text gives the old numbers (loans 1.2.3, IC memos 1.2.4, lock 1.2.5, reports 1.2.6, Chat 1.2.7), read these.

**Built as 1.2.5 (above); the user's "yes to all" on picture Q, 11/30. Loans: the mockup went to the user for mark-up on 11/30** (`docs/mockups/loans_123_mockup.html` and five phone-width pictures, `loans_123_A-loan`, `B-source`, `C-portfolio`, `D-sale`, `Q-questions`). Nothing is built until it is marked up.
- **What's live:** 1.2.2 (merged 11/30 as PR #146, `666d5ff`, on the user's "Ok to merge"; the user: "Published"). 1.2.1 was merged the same morning (PR #145, `2473b40`) and published.
- **The user's answers to six questions (11/30), before the mockup:**
  1. **Recourse:** Non-recourse (with the standard bad boy carve-outs), Partial recourse (a percent or a dollar amount), Full recourse. "ok".
  2. **Who gives the bad boy guarantee:** "all three options, record the name": GP entity, GP Principal (a named person), or both; the guarantor's name is held.
  3. **Other guarantees on the loan** (completion, payment / carry, environmental indemnity): "yes as you recommend": a yes / no line each, with who gives it.
  4. **Guarantor covenants** (minimum net worth and liquidity): "yes, no reminder": the figures are held; no Home reminder (reminders are 1.3).
  5. **Crossed loans:** "ok": on each loan, the other assets of the same portfolio it is crossed with (cross-default, cross-collateral or both); a Crossed flag on Debt, Portfolio Debt and on a sale of one of those assets.
  6. **Read from the loan documents:** "ok, plus an option for the user to manually enter if the doc isn't available." Claude reads each term from the term sheet or loan agreement with the document's words beside it; with no document the same fields are typed, and each shows whether it was read or entered by hand. The sample loan documents are rewritten to state the terms.
- **For a future release (user, 11/30, after 1.2.2 was published): the Closing Calendar.** "Move the closing calendar to be the last tab. On calendar add an option for a user to create a new event. Require the event to be assigned to a purchase or sale." Not built. To do: (1) Closing Calendar becomes the last tab of Acquisitions (Claude's reading of "the last tab"; to confirm with the user); (2) an "Add event" button on the calendar: a name, a date and the deal it belongs to, chosen from the purchases and sales in process; an event cannot be saved without a deal; it then shows in all three views, on the deal's card, on Home's Deals in process ("Next") and in Upcoming Events. Claude suggested doing it with 1.2.3, since it is small; waiting for the user's word.
- **The Underwriter needs much more data (user, 11/30): "we need to add a lot more data to the underwriter. do you have access to a sample underwriting doc?"** Claude: no real one (only the fictional sample documents, written from what the Underwriter holds); offered to read a model of the firm's own (never committed) or to work from a list of what a typical institutional industrial model carries. **The user: "everything you listed"**: rent roll and lease-by-lease rollover; market leasing assumptions; expense detail and recoveries; capital and reserves; debt structure; tax and insurance reassessment; exit and sensitivities. Today the Underwriter (`lib/quickUnderwrite.js`) is top-down: price, closing costs, year 1 NOI and one growth rate, hold, exit cap and sale cost, the loan (LTV, SOFR, spread, cap, extensions) and three fees. The full asset model (`lib/defaultInputs.js`) already holds a rent roll, lease assumptions, expense lines per SF, TI and commissions; the Underwriter does not use them. The user chose "2" (work from the typical list, no document of the firm's), and on the order: **"loans can come whenever"**, so the Underwriter goes first and loans follow. **The mockup went to the user on 11/30:** `docs/mockups/underwriter_detail_mockup.html` and eight phone-width pictures (`underwriter_detail_A-summary`, `B-rentroll`, `C-leasing`, `D-expenses`, `E-capital`, `F-debt`, `G-exit`, `Q-questions`), one fictional example worked through so the pictures agree (48,000 SF, $9.60M; NOI built up to $568,887 against an OM figure of $614,000; the returns shown are examples). Proposed: Quick (today's screen) and Detailed side by side; seven sub-tabs (Summary, Rent roll, Leasing, Expenses, Capital, Debt, Exit); built in two releases (first the NOI: rent roll, leasing, expenses, recoveries and tax; then capital, debt, exit and sensitivities). Seven questions are in picture Q (quick and detailed; monthly or yearly; recovery types; tax reassessment; mezzanine or preferred equity; one release or two; the detailed underwriting becoming the asset's model at closing). The release numbers are not set until the user answers; the v1.2 table above then moves down. Nothing is built until it is marked up. **The user (11/30): "1 ok, 2 ok"** (read by Claude as questions 1 and 2 of picture Q: Quick and Detailed both stay; leases roll by month and results show by year; said back to the user to confirm) **and: "Should we also add property description, like total square feet, number of units, unit size, current occupancy, occupancy. I would think all of that is needed to decide on the purchase price."** Yes: a **Property** sub-tab was added to the mockup (`underwriter_detail_P-property`): size and units (total SF, number of units, unit size range and average, office share), occupancy (today, at stabilization, average remaining lease term), building and site (year built, clear height, doors, land and coverage, parking), and what the price means (per SF, cap rate on the underwritten Year 1 NOI against the OM's, per unit). Size, units and occupancy are derived from the rent roll so they always agree with it; building and site facts reuse what the app already reads from the OM (`lib/assetFacts.js`). Questions 3 to 7 of picture Q are still open.
- **Open in the mockup (picture Q), each with Claude's recommendation:** where it sits (a section on Debt, columns on Portfolio Debt); partial recourse as a percent or a dollar amount; the tightest guarantor covenants shown on Portfolio Debt; crossing is two-way; the sample data (all non-recourse with the GP and GP Principal as guarantors, Lakeshore Service Center partial recourse 25%, Ridgeway Trade Center and Canal Street Workshops crossed: both are Gulf Coast Capital loans today); two lines on the internal risk report.

**Live: version 1.2.2, the closing calendar, Home's deals in process and the Finance tabs** (built 11/30, overnight, right after the user's "yes to all" on the mockup `docs/mockups/calendar_122_*`; no database change; `SAMPLE_DATA_VERSION` 21).
- **What's live:** 1.2.1 (merged 11/30 as PR #145 on the user's "ok to merge"). **Next after 1.2.2:** 1.2.3 loans (questions to the user, then a mockup).
- **Built from the mockup:**
  - **Closing Calendar** (`lib/closingCalendar.js`, `components/ClosingCalendar.jsx`; tab id `calendar`, Acquisitions, after Pipeline). `calendarDeals` gives one row per deal in process (purchases at `loi` or `psa`; sales at marketing, offers or contract), each with its milestones; `calendarEvents`, `monthGrid`, `listGroups` feed the three views. A phone opens on List, a computer on Month (decided in the browser after the first paint). Money at risk (red): `ddDeadline` and `hardDate` on a purchase, the buyer's `ddDeadline` on a sale.
  - **The new dates.** On a pipeline deal (`MILESTONE_KEYS_122` in `lib/pipeline.js`): `loiDate`, `titleObjection`, `envReportDue`, `pcaReportDue`, `appraisalDue`, `estoppelsDue`, `icApproval`, `loanApplication`, `loanCommitment`, `rateLock`, `insuranceBound`. On a sale: `listing.listDate`, `contract.estoppelsDue`, `contract.icApproval`. Typed in Pipeline's Contract dates box and in Assets for Sale. `lib/home.js` reads the same lists, so Upcoming Events and Actions Needed carry them under the same names.
  - **Home: Deals in process** (`deals-in-process`), under Actions Needed, the calendar's own rows; "Next" is the sooner of the deal's typed next step and its next dated milestone (`nextOf`).
  - **Chat box on every tab** (user, with the "yes to all": "It should be persistent"): the `activeTab === "home"` condition on `chat-placeholder` is gone.
  - **Finance.** `lib/tabs.js`: GP Economics · GP Partners · Operator Economics · Total Economics (the ids `sponsorecon` and `firmecon` are unchanged). Operator Economics (`components/GpEconomics.jsx`, role `sponsor`): opens on By portfolio; columns Asset mgmt, Property mgmt, Constr. mgmt, Acq. / disp., Total fees, then outsourced, committed and Revenue Yield; a foot row "All portfolios"; the fee table first and the three summary cards under it; the promote card, the "Total sponsor economics" card and every promote column removed, from the Excel and PDF too (`partySections`). Total Economics: the name only.
  - **"Operator" for "sponsor"** in every label and sentence on screen and in the exports. The saved field names and the role key `"sponsor"` are unchanged (no data change). The sample legal documents (PDFs and their abstracts) still say sponsor, as such documents do; not rewritten.
- **Asked for by the user while it was being built (11/30, late), and built:**
  - **"Can we project IRR and equity multiple for each offer received?"** and "it should also be able to compare multiple offers on a single asset and summarize what the return would be if the offer was accepted." `offersCompared` now gives each priced offer `irr`, `multiple` and `profit` by `offerReturns` (a whole sale by `realizedReturns`, the function Track Record uses; a part sale on its share of equity), on the sale's closing date. The Offers tab shows both in each row and an "If accepted" line under each asset's offers (best offer against the underwritten IRR, and the range). Tie-out: an offer's figures equal Track Record's once the sale is closed on those terms.
  - **"We also need to be able to upload the buyer offer document for each offer. Looks like we missed that."** It existed (a small "Upload Offer letter" button under Notes, signed in); it now has its own "Offer document" column. Found beside it: an upload button read "Upload Export PDF" since 1.2.0's renaming; it reads "Upload PDF" again.
  - **Sell/Hold: "the forward IRR tables at the bottom of the page get cut off."** The two bar charts sat in a box exactly as tall as the tallest bar, so the scroll bar hid the labels; the box now has room. The user also asked whether the sale value is today's or the projected one: Sell now is next-12-months NOI ÷ exit cap; each hold row is that year's NOI ÷ exit cap at its own sale date. The user: "I get it now." No change made.
- **Asked for and not built (user, 11/30, late): key terms of an offer letter.** "Can we display any key terms in the offer letter that should be called out? This will be important when we build the IC memo." Today the letter is read into the offer's price, deposit, due diligence days, closing days and financing contingency (`lib/dispositionApply.js`). To build: a "Key terms to call out" list under each offer (contingencies, extension rights, credits, anything unusual), each with the letter's own words, which the sale IC memo reads. Claude recommended 1.2.4, with the sale IC memo. **The user (11/30): "1.2.4 is good. Also for that build, create mock up offer letters for all offers received."** So 1.2.4 includes a fictional sample offer letter for every sample offer, each written from the offer as the app holds it (buyer, price, deposit, due diligence and closing days, financing), with key terms to call out.
- **Sample data (version 21).** `withSampleMilestones` works the eleven dates out from the dates the sample deal holds and fills only blanks; `samplePipelineDeals` and `sampleVenturePipeline` use it, and the automatic load applies it to sample pipeline deals saved earlier (`fromVersion < 21`), with `withSampleSaleMilestones` for sample sales in process. `lib/sampleDocTerms.json` regenerated (a new sale's three blank fields).
- **Decided by Claude while building, for the user to overrule:**
  - The Operator column is dropped from Operator Economics' table (it read "This firm" on every row); a sentence under the table says so.
  - On a phone the month grid uses short names (DD ends, Rate lock).
  - A sale's "Deal closing" shows its target close until the contract has a closing date.
  - Past milestone dates show on Home as Past Due until set to Completed, as Deposit due already did; with eleven more dates there are more of them. Said to the user in the release notes.
- **Tests:** `tests/node/calendar122.test.cjs` (54) and `tests/e2e/calendar122.e2e.cjs` are new; `tests/e2e/sampleSync.e2e.cjs` checks the sample dates as saved; `tests/node/coverage1122.test.cjs` has the calendar's line. Older suites that named the old tab names, the tab count, the sample data version, "sponsor" or the promote on Operator Economics were updated to the new behaviour.

**Live: version 1.2.1, the design release part 2 (the phone pass)** (built 11/30, overnight, on the mockup the user marked up that day, pictures E and F, and on four things the user asked for that night; no calculation change, no database change, no sample data change, `SAMPLE_DATA_VERSION` stays 20; **not to be merged without the user's OK**).
- **What's live:** 1.2.0 (merged 11/30 as PR #144, `50193a5`, on the user's "ok to merge"; published by the user, who reloaded the site). **Next after 1.2.1:** 1.2.2 the closing calendar and Home's deals in process (mockup first); see "v1.2 from here" below.
- **Built (mockup E): sub-tabs.** `components/SubTabs.jsx`. A section carries `data-sub="key"` and `app/globals.css` hides the sections of the other sub-tabs; everything stays on the page, so an open editor or a typed value is not lost on changing sub-tab.
  - **Portfolio Return:** NAV · Returns · Capital · Cash flows (`pr-subtabs`), in place of the "On this page" index (`components/PageIndex.jsx` is no longer used on a screen). NAV: the fund NAV and interim returns. Returns: rent delinquency, the underwriting table, NOI vs budget, the fund's terms, the asset roster and performance attribution. Capital: GP commitment, cost of capital, fund expenses, the subscription line, capital called and dry powder with capital activity. Cash flows: the timeline, the LP / GP waterfall, the cash yield and cash flows by year.
  - **Asset Business Plan:** Plan · Leasing · Capital · Photos and map (`plan-subtabs`). Plan: market check, thesis, KPIs, operating / financing / exit, milestones, risks, budget vs plan vs actual, revisions. Leasing: the unit-by-unit leasing plan and the office / industrial mix. Capital: the capital plan. Photos and map: the asset's media.
- **Built (mockup E): tables that stay inside the screen.** A table wider than its box already scrolled sideways with its first column fixed (1.1.11). New: the box says how many columns are off the screen ("Swipe for 10 more columns →" on a phone, "Scroll for…" on a computer), from `lib/tableHints.js` (one watcher on the page; the count is drawn by CSS from `data-more-cols`, so no screen's code changed). The seven screens that were wider than a phone now fit: Portfolio Return (the cost-of-capital table), Distribution Analysis, Benchmarking, Reports and Rent Roll (a grid column grew to fit its table; fixed for every grid at phone width), Stress Testing (each factor's slider wraps under its label), Market Data (the upload buttons wrap), Property Condition (the capital jobs table is in a scroll box). Measured at 390 pixels on all 40 tabs and all eight sub-tabs: none is wider than the screen.
- **Built (mockup F): lists as cards on a phone.** `components/CardSwitch.jsx` (Cards | Table, phone only) and a `card-list` table style in `app/globals.css`: the same table, drawn as a card per row; a cell shows on the card when it has `data-card` (its label). On a computer nothing changes. Asset Summary (eight figures a card: square feet, occupancy, price, equity, IRR, multiple, fair value, NAV; "26 more figures in Table"), Pipeline (market, square feet, asking price, cap rate, stage, next step, and a **Move to [next stage]** button on the card, `nextStage` in `lib/pipeline.js`), Offers (every field, one to a line) and the Document Library.
- **The user's requests of the night of 11/30, all in this release:**
  - **"I can't find the setup and maintenance tab"; "Make the gear icon bigger as well. It should pop off the page"; "Make it simple."** On a computer the gear is larger, carries the word **Setup**, and is a solid white button on the dark bar.
  - **"Remove the Annual Distributions and the Projected fee revenue sections of the asset return tab. That is covered elsewhere."** Both removed from `components/ReturnsAnalysis.jsx`, with the fee section's Excel export. Checked first, and told to the user: the fund's distributions by year are on Portfolio Return (Cash flows) and Distribution Analysis, and fee revenue by year is on GP Economics; the *per-asset* split by year, the per-asset fee present value and its export are no longer shown anywhere. `feeRevenue` and `feeRevenueXlsx` stay in `lib/assetFees.js` with their tests (no screen calls them now; the IC memo release is their likely next user).
- **Decided by Claude while building, for the user to overrule:**
  - **Sub-tabs are on a computer too,** not only a phone: one layout to learn, and Portfolio Return was 9,400 pixels tall on a phone and long on a computer as well.
  - **Assets for Sale and Tenant Credit were left as they are:** each is already a block per sale or per document, not a wide table, and fits a phone.
  - **Cards have no "Show all" for rows.** The mockup drew one under a table; the lists here are short enough to show whole.
  - **The shared button and chip are still not one component used by every screen** (carried from 1.2.0).
- **Found by GitHub's test run (11/30) and fixed before the merge:** with GitHub's fonts, a little wider than this computer's, Property Taxes was 393 pixels wide on a phone and Distribution Analysis 398 (a row of buttons that did not wrap; a long drop-down choice). Both wrap now. The phone test measures every tab a second time with every letter 0.45 pixels wider, so a screen that only just fits is caught here too; it fails on exactly those two without the fix.
- **Tests:** `tests/node/phone121.test.cjs` (28) and `tests/e2e/phone121.e2e.cjs` (46, computer and phone; it measures all 40 tabs and the sub-tabs at phone width) are new. Ten older browser suites looked for a section that is now behind a sub-tab, or for the removed sections, and were updated: `acq116`, `capitalMix1130`, `layout`, `phaseE`, `phaseI`, `phaseI2`, `phaseJ`, `phaseT3` (they open the sub-tab first, `tests/e2e/fixture.cjs openSub`), `phaseZ` (the Setup button's text) and `phaseL` (the three fee revenue checks became two checks that fee revenue and Annual Distributions are gone, at the user's request; the fee arithmetic is still tested in `tests/node/phaseL.test.cjs`). `phaseE` and `phaseP` gained phone checks of the Document Library and Offers cards. `design120`: the "Save and leave" check counted saves from the click, and failed when the autosave landed just before it; it now counts from before the amount is typed.

**v1.2 from here (user, the night of 11/30, while 1.2.0's tests ran).**
- **The releases.** Asked whether the rest could be bundled, the user took Claude's four-release plan ("go with your plan"), then agreed to split the IC memos out once they grew ("yes to all your recommendations"):

  | Version | What's in it | Mockup first |
  |---|---|---|
  | 1.2.1 | The phone pass (this release) | Approved 11/30 (E, F) |
  | 1.2.2 | The closing calendar, Home's deals in process, and the four Finance tabs (built 11/30; also each offer's IRR and multiple) | Approved 11/30 ("yes to all") |
  | 1.2.3 | The detailed Underwriter, part 1: the NOI (property, rent roll, leasing, expenses, recoveries, tax) | Approved 11/30 (`underwriter_detail_*`) |
  | 1.2.4 | The detailed Underwriter, part 2: capital and reserves, debt, exit and sensitivities | Same mockup (E, F, G) |
  | 1.2.5 (was 1.2.3) | Loans: recourse, the bad boy guarantor, other guarantees, guarantor covenants, crossed loans (read from the loan documents, or typed) | Sent 11/30 (`loans_123_*`), waiting for mark-up |
  | 1.2.6 (was 1.2.4) | IC Memos, created by the app (purchase and sale); an offer letter's key terms; sample offer letters | Yes, from a model memo |
  | 1.2.7 (was 1.2.5) | Locking a sold asset; Active Leasing across the portfolios with "All"; IC memos listed with the documents | Approved 12/1 (`v127_*`) |
  | 1.2.8 | Sign in with Google or Apple (added 12/1) | Approved 12/1 (`signin_128_*`) |
  | 1.2.9 (was 1.2.8, 1.2.6) | The Performance, Risk and Custom reports | Sent 12/1 (`reports_129_*`) |
  | 1.2.10 (was 1.2.9, 1.2.7) | Chat (with the server piece for the key) | Yes |

  First set on 11/30 as 1.2.2 calendar, 1.2.3 IC memos, 1.2.4 lock, 1.2.5 reports, 1.2.6 Chat; renumbered the same night when the user asked which version the loans should go into and Claude recommended just before the IC memos (the memo is "the one document that has it all", so the loan's recourse, guarantor and crossed loans should exist before it is built). **The user agreed (11/30): "loans go into 1.2.3."** Where the text below says 1.2.3 for the IC memos and 1.2.6 for Chat, read 1.2.4 and 1.2.7.
  The order is firm; a fix in between moves the numbers down one.
- **1.2.2, the closing calendar: everything decided.**
  - **Milestones.** Already held on a deal: PSA signed, deposit due, due diligence start and deadline, hard date, loan closing, expected close. Added by the user: LOI signed; title and survey objection deadline; third-party reports due; estoppels due; loan application, commitment, rate lock; IC approval date; insurance bound. Extension options were offered and not chosen.
  - **"Yes to your small choices":** third-party reports are three dates (environmental, property condition, appraisal); the loan is three dates (application, commitment, rate lock); the IC approval date fills in by itself once a memo is marked approved (1.2.3), typed until then.
  - **Which deals:** from LOI signed onward. **Sales too:** on the same calendar as purchases. **The look:** a month grid on a computer, a dated list on a phone.
  - **Home's deals in process:** purchases at LOI or under contract; sales from listing through closing. Each row: deal, stage, price, next milestone and its date, expected close; a row opens the deal.
  - **The mockup and its eight questions (11/30, late).** `docs/mockups/calendar_122_mockup.html` and seven phone-width pictures (`calendar_122_A-month` to `F-total`, `Q-questions`). The user: **"yes to all."** So: (1) the day due diligence ends and the deposit goes hard is red on the calendar; (2) three views, Month, List, By deal; a phone opens on List, a computer on Month; (3) the new dates are typed on the deal (Pipeline for a purchase, Assets for Sale for a sale); (4) a sale shows listing, offers due, P&S signed, buyer's deposit, buyer's due diligence ends, estoppels due, our IC approval of the sale, closing, and no loan dates (those are the buyer's); (5) the calendar is a tab in Acquisitions right after Pipeline, named Closing Calendar, with sales on it too; (6) Deals in process on Home sits under Actions Needed, above Upcoming Events; (7) Operator Economics opens on By portfolio; (8) "sponsor" reads "operator" everywhere in the app.
  - **Chat box (user, with the "yes to all").** "Please keep the chat box at the top of the home screen. The chat box should also appear in every tab. It should be persistent." So the placeholder stays where it is on Home and shows at the top of every tab, in 1.2.2; Chat itself is still 1.2.7.
- **1.2.3, IC Memos: what the user decided.**
  - **"Ideally I'd like the app to create the IC memos."** It does: the numbers, tables and charts come from the underwriting, so the memo ties to the rest of the app. **The written parts (investment thesis, market story, risks) are boxes the user types into** ("I meant the written parts"). **Once Chat is in (1.2.6) it can draft those sections for the user to edit**; Chat never changes a number and never touches an approved memo.
  - **What it holds:** "The full underwriting, including everything that lands in the asset business plan and all the performance tests. This is the one document that has it all."
  - **A model:** "We should find a good example online and see if we can use that as the mock up model." A first search (11/30) found public pension memos for commitments to industrial funds (New Jersey Division of Investment; Pennsylvania PSERS, Exeter and Cabot) and several guides to the sections of a single-property memo; none read closely yet. To do before the mockup: read them, bring the user the best one or two. A layout of the user's own firm, blanked out, would be better; it must not go in the repository with real data.
  - **Stages:** Preliminary, Final, Approved; "it gets locked down once approved, no further changes possible". In 1.2.3: "Mark approved" records who and when, locks the memo and freezes its text and numbers as the approved baseline; the lock is a database rule too (`supabase/*.sql` for the user to run). The approval *process* (who signs, in what order, reminders) stays in 1.3.
  - **Sales:** "There should be an IC memo for each disposition as well." Planned since 11/27 (a tab after Sell/Hold Analysis); created by the app from the Sell/Hold analysis and the asset's actual results.
- **Finance tabs (user, 11/30, late: "let's add these to 1.2.2 or later"). Not built; to be drawn in the 1.2.2 mockup as its own picture.**
  - **Sponsor Economics:** "we lost the detailed view of each fee. Now it only shows consolidated at the firm level I believe. I want to see each fee line item by portfolio and total across all portfolios." Checked 11/30: the by-portfolio fee table (`gp-funds`) is still on the tab, low on the page under the consolidated cards. To do: make it the main view, one row a portfolio, one column a fee, a total row across all portfolios. The user again, later that night: "remember regarding revenue, I want to see each fee then the total": each fee in its own column first (asset management, property management, construction management, acquisition / disposition), then total fee revenue.
  - **"Remove the Promote share · capital gain number as this tab is supposed to focus on fee revenue only."** The sponsor's promote stays on Firm Economics (both sides of the promote).
  - **Names and order, decided by the user (11/30, late):** "Call this tab Operator Economics." "So we have GP Economics, GP Partners, Operator Economics, and Total Economics tabs." Sponsor Economics becomes **Operator Economics** (Claude had suggested Fee Revenue); Firm Economics becomes **Total Economics** ("I like total economics, unless you have a better suggestion"; Claude had none) and "should show all consolidated economics, inclusive of fees and promote", which it does today; GP Partners moves to right after GP Economics. Order: GP Economics · GP Partners · Operator Economics · Total Economics.
- **Loans: release 1.2.3 (user, 11/30, late: first "scope for a future release", then "loans go into 1.2.3"). Not built.**
  - **A guarantee field on the loan.** The user asked: "did we build in a field in the debt section that tracks if the GP, or the GP Principal (warm body), need to provide a bad boy guarantee?" Checked 11/30: no. The only guarantors the app holds are tenants' lease guarantors; Debt and Portfolio Debt have no field for recourse, a carve-out ("bad boy") guarantee, or who gives it (the GP entity or the principal personally).
  - **Recourse.** After Claude's answer the user said "correct", and: "Let's also add a section to note if the loan is non-recourse (except a bad boy provision, which is in every loan)." So each loan says recourse or non-recourse, with the bad boy carve-out taken as standard on every loan, and who gives that guarantee.
  - "The recourse section or field should be applied for every loan and should be read out of the loan docs." So it is a field of the loan abstract (term sheet, loan agreement), shown on every loan, with the document's own words beside it.
  - The user asked to see the plan for these comments in writing, to check it was captured correctly ("I just need to see the plan, not the website"); sent in chat on 11/30. The user then placed the loans in 1.2.3.
  - Found while checking (11/30): on Sponsor Economics the fee-by-portfolio table is behind the "By portfolio" switch (Consolidated · By year · By portfolio · By asset), which is why it looked lost. The change makes it the main view.
  - **Cross-indemnified loans.** "Scope for a future release: situations where loans are cross indemnified." "The cross would be across multiple assets in a single portfolio."
  - Claude's suggestion, said to the user: scope the two together (both sit on the loan: who guarantees it and how; which other assets' loans it is crossed with), with questions to the user before a mockup.
- **How the user works, added that night:** the user is on Pacific time; times are given in Pacific.

**Live: version 1.2.0, the design release part 1 (the frame)** (built 11/30 on the user's mark-up of the mockup, below; no calculation change, no database change, no sample data change, `SAMPLE_DATA_VERSION` stays 20; merged 11/30 as PR #144 on the user's "ok to merge").
- **What was live before it:** 1.1.37 (merged 11/30 as PR #143, `6c3f572`). **Next after 1.2.0:** 1.2.1 the phone pass (mockup E and F), then part 2 of 1.2 (IC Memos tabs, the closing calendar, Home's deals in process, locking a sold asset).
- **Built (mockup A to D, G, H):**
  - **A, the top of every screen.** One dark bar (`bg-ink`, sticky) in `app/page.jsx`: Baywise and the version, Home, the areas, the gear, User manual, Change log, ⋯. The open area's tabs are a white row of the bar. One picker row under it (the only `working-on`), with "Saved h:mm" beside it. Unsaved changes and Save changes moved from the floating pill into the bar (`save-bar`, same test ids). The yellow View only box is one line (`view-only`).
  - **B, the menu.** `lib/tabs.js`: the areas in the order of an asset's life, the Research area removed and Market Data in Acquisitions after Comps, a `group` on each Asset Management tab (Overview, Leasing, Financials). Setup & Maintenance is the gear (`setup-area`), last in the phone menu. On a phone the same buttons are a full-height menu under ☰ (one set of buttons, laid out twice with CSS), closed by `goTab`. A number beside a tab carries its word ("12 units", "3 active"); the word is hidden from the button's accessible name so the tests' tab lookup is unchanged.
  - **C, Home.** "Executive Dashboard" under the title (user, 11/30); the Chat placeholder under the bar and the picker, Home only (`chat-placeholder`; user, 11/30); the five firm figures as cards on Home only (`firm-figure`, the same five from `firmSummary`); Actions Needed as Past due and Due now, ten rows each, with Upcoming jumping to the events; status colours red, amber, green, grey; action types plain grey.
  - **D, "Choose a portfolio".** `ONE_PORTFOLIO_TABS` in `lib/tabs.js` (Asset Summary, Valuation, Portfolio Summary, Portfolio Return, Portfolio Debt, Distribution Analysis, Stress Testing, Benchmarking, Reports). With All portfolios and more than one portfolio the page shows the question and no figures; a firm with one portfolio is not asked.
  - **G.** `components/MoneyInput.jsx` and `lib/moneyInput.js`: a drop-in for a number box whose `onChange` still gets the plain number, so no handler changed. Used wherever a field wrapper has a `$` prefix (Asset inputs, Underwriter, rent roll cells, rate caps, portfolio terms) and on the whole-dollar boxes of Capital Activity, Capital Projects, closing costs, Dispositions (eight), fund size, Valuation (value, capex) and the risk report's planned call. `NEW_ASSET_BLANK` in `lib/defaultInputs.js` for New asset; `DEFAULT_INPUTS` itself is unchanged (the regression test and the manual's worked example). The unsaved box reworded and restyled.
  - **H.** The palette as named colours in `app/globals.css` (`ink`, `primary`, `pos`, `neg`, `warn` and their soft tints). No text under 12px (577 class uses changed); one page title size; labels no longer in capitals; "Export Excel", "Export PDF", "Add" and the thing.
  - **D17.** The manual opens in the app: `components/Manual.jsx`, `lib/miniMarkdown.js`, `scripts/copy-manual.cjs` (run by `prebuild` and `predev`; `public/USER_MANUAL.md` is not committed).
- **Decided by Claude while building, for the user to overrule:**
  - **The Chat placeholder is on Home only** (the user's sentence began "In the homepage"). Said to the user on 11/30.
  - **"Choose a portfolio" is skipped in a firm with one portfolio.** Asking for the only possible answer would be a dead step.
  - **Unsaved changes live in the dark bar,** not beside the picker as the mockup drew "Saved": the picker row scrolls away and the bar does not, and an unsaved warning has to stay in view. The quiet "Saved 2:14 PM" is beside the picker as drawn.
  - **Dollar boxes cover whole-dollar amounts.** Per-square-foot, percent and mixed boxes stay number boxes (their step arrows are useful and they never reach a comma).
  - **Actions Needed's third tab jumps to Upcoming Events** rather than repeating that list inside the card.
- **Found while building:** D14 (the plain browser box on leaving) had already been replaced by the app's own box in 1.1.12; this release restyles and rewords it. Negatives in brackets were already the one format since 1.1.33. The mockup said "replaces the plain browser pop-up" for D14; that was out of date.
- **Found by the user on the preview (11/30) and fixed:** the Sample data (test) menu opened off the left edge of the screen (its button had moved to the left of a wrapped row; the menu opens leftward). The button now stays at the right and the menu is never wider than the screen; `design120.e2e` checks it on a computer and a phone. Sign in, on the View only line, is a solid button again (as a plain link it was easy to miss; signed out, the app shows only the built-in Model Fund I, not the firm's three sample portfolios).
- **Left for 1.2.1 (the phone pass):** E (sub-tabs on Portfolio Return and the Asset Business Plan; tables in a scroll box with "N more columns") and F (lists as cards with a Table switch). Five screens are still wider than a phone. The shared button and chip are not yet a component used by every screen; the remaining screens are converted with the phone pass.
- **Tests:** `tests/node/design120.test.cjs` and `tests/e2e/design120.e2e.cjs` (new); the browser suites that named the old layout were updated (see the pull request). `tests/e2e/fixture.cjs openTab` answers "Choose a portfolio" with the fixture's fund for the suites written before it, unless a suite passes `{ choose: false }`.

**v1.2 started (11/30, new session): the design release mockup went to the user for mark-up before anything was built.** `docs/mockups/design_12_mockup.html` and nine phone-width pictures (`design_12_A-top` to `H-parts`, and `Q-questions`): A the top of every screen (one dark bar, one picker, key figures first), B the menu (areas in the order of an asset's life; Asset Management in three groups), C Home, D "Choose a portfolio", E sub-tabs and tables in a scroll box, F lists as cards, G commas in dollar amounts, an empty new asset and the app's own "unsaved" box, H the shared buttons, labels, colours and number formats. Its figures are the app's sample data (Model Fund I, signed out), read from the built app. Measured on a 390-pixel phone at 1.1.37: the page title starts 665 to 2,274 pixels down; five screens are still wider than the screen (Portfolio Return 532, Stress Testing 584, Benchmarking 683, Reports 683, Distribution Analysis 409); Portfolio Return is 10,146 pixels tall. Nine questions are on the last picture (menu order, where Market Data goes, Asset Management's groups, firm figures on Home only, editing on a phone, cards or table, the sub-tabs, how negatives are written, one release or two). **Next:** the user's mark-up, then the build.

**The user's mark-up of the design mockup (11/30): approved, with two changes.**
- **Recommendations 1 to 8 approved:** (1) menu order Home · Acquisitions · Asset Management · Property Management · Portfolio Management · Dispositions · Finance · Library; (2) Market Data moves into Acquisitions, beside Comps, and the Research area goes; (3) Asset Management in three groups: Overview · Leasing · Financials; (4) the firm figures (AUM, square feet, assets, tenants, occupancy) on Home only; (5) full editing stays on a phone; (6) lists on a phone are cards first, with a "Table" switch; (7) Portfolio Return and the Asset Business Plan in four sub-tabs each; (8) negatives red, in brackets: ($1,250).
- **9, left to Claude ("choose what you think is best"): two releases.** 1.2.0 the frame (mockup A to D, G, H: top bar, menu, Home, "Choose a portfolio", commas in dollar amounts, an empty new asset, the app's own "unsaved" box, the shared parts); 1.2.1 the phone pass screen by screen (E, F: sub-tabs, tables in a scroll box, lists as cards).
- **Change 1:** Home's line under the title reads "Executive Dashboard" (replacing "All portfolios: what needs doing now, what's coming up and the assets on watch").
- **Change 2:** a placeholder for the Chat that comes last in 1.2, "underneath the functions bar". Read by Claude as: on Home, directly under the top bar and the portfolio picker, greyed out and marked as coming later; said to the user, to be corrected if they meant every screen. Picture C is redrawn with both.
- **Setup & Maintenance (user asked 11/30):** stays with the same contents, out of the list of areas: a gear at the bottom of the phone menu and at the right of the bar on a computer.

**Security review closed (user, 11/30):** the user confirmed in Supabase that "Confirm email" is on and "Allow new users to sign up" is off. This was the last open item of the security review of 1.1.30 (`docs/review-1.1.30/FINDINGS.md`, section F: "two settings only you can check").

**The roadmap rescoped (user, 11/30, while 1.1.37 was in test):** "1.1.37 will be the final release in the 1.1 series. I want to rescope v1.2 and v1.3. In rescoped v1.2 merge all the current tasks in v1.3, plus the current tasks in v1.2: IC Memos tabs, the closing calendar, the home page's deals. Move all Workflow items in the rescoped v1.3." Then: the two quarterly reports and locking a sold asset are in v1.2 too; "yes to all" to (1) the design release is the first piece of v1.2, (2) the order inside v1.2 (design; IC Memos / calendar / Home / sold-asset lock; reports; Chat last), (3) the user access rule goes to v1.3 with approvals. And a placeholder for v1.3's scoping: workflow inside the application or through workflow software such as Asana. The Releases table below carries all of it. v1.4 onward is unchanged. v1.2 starts in a new session.

**In review: version 1.1.37, Rent Delinquency** (user, 11/30: "I think we need to add one new tab called Rent Delinquency. It should be the first tab, and it should show all the delinquent rents we've already coded into the app. This data should all be linked to Yardi or whatever GL the company uses." Mockup `docs/mockups/delinquency_1137_mockup.html` and six PNGs, sent 11/30; `SAMPLE_DATA_VERSION` 20; no database change; **not to be merged without the user's OK**)
- **What's live:** 1.1.36 (merged 11/30 as PR #142, `9a95881`, on the user's "ok to merge"; published and verified; live data read back: version 19, one new Airport Flex Park IC memo). **Next:** v1.2 in a new session, starting with the design release (mockup first); see the rescope above.
- **The user's decisions, 11/30:** (A) any-system upload now, a live connection later ("A for now, it is the right step"); the upload in both places; per-tenant status and notes; "those charges and any other the tenant is responsible for"; its own patch ("do 1.1.37"). On the mockup: 1 the proposed status list; 2 a "next step by" date on Home's calendar; 3 anyone with any amount past due; 4 MRI and AppFolio layouts now; 5 the Rent Roll's section a summary line and a link; 6 "user access to be defined in a later release". And: "make sure the new tab identifies the name of the responsible property manager."
- **Built:** `lib/rentDelinquency.js` (`delinquencyTab`, `totalsOf`, `rollUp`, `filterTenants`, `workOf`, `setStatus`, `addNote`, `setNextBy`, `delinquencyDates`, `assetLine`, `delinquencyRows`; `delinquency.work[tenantCode] = { status, nextBy, history }`); `lib/delinquency.js` (charge types util / late / repair, `chargeCode` kept on a row, `SYSTEMS`, `REPORT_FIELDS`, `likelyHeader`, a report with no tenant code, any total row skipped, 61+ days and buckets by charge in `aggregate`); `components/RentDelinquency.jsx` (the tab); `components/Delinquency.jsx` (`DelinquencyUpload`, shared; the Rent Roll's line); `lib/tabs.js` (first in Property Management, not a one-asset tab); `lib/home.js` (the card's "Rent past due", the next-step dates); `app/page.jsx` (`setDelinquency(fundName, updater, note, log)`: a status, date or note is logged under its own path so the log does not fold them into one line).
- **Sample data (version 20):** `lib/sampleDelinquency.js` `withSampleDelinquencyWork` (status from the age of the balance, notes whose amounts are the tenant's own, only for a tenant with no status or note), run once by the load on the three sample portfolios; `addSampleCredit` adds a CAM row and a late fee row for the tenant furthest behind; `scripts/sample-yardi/generate.cjs` also writes `docs/sample-mri` and `docs/sample-appfolio` from the same rows.
- **Decided by Claude while building (flag if wrong):** the MRI and AppFolio layouts are the usual column names of those reports, not either company's template, and a file that does not match opens the matching form; the upload stays one click away on the Rent Roll ("Upload a report") under the summary line, to keep both the user's answers 2 and 5; the two short tables (by charge, by manager) are not sideways-scrolling tables on a phone; the Portfolio Return card's "Details" opens the new tab.
- **Not built:** an access rule for status and notes (the user's answer 6); a live connection (option B: needs the accounting system's licensed interface and a server).
- **Tests:** `tests/node/delinquency1137.test.cjs` (63), `tests/e2e/delinquency1137.e2e.cjs` (28, incl. phone width), `phaseH.e2e.cjs`, `sampleSync*.e2e.cjs` and `sampleUpgrade1133.e2e.cjs` at version 20, `coverage1122.test.cjs` (four lines for the tab), `sampleTieOut.test.cjs` (five checks).

**Live: version 1.1.36, the old save mode removed and the sample IC memo** (user, 11/29: "the old save move and new IC memo can go into 1.1.36"; "start" 11/30; `SAMPLE_DATA_VERSION` 19; no database change; **not to be merged without the user's OK**).
- **What's live:** 1.1.35 (merged 11/30 as PR #141, `238ae92`, on the user's "Ok to merge when green"; published and verified; live data read back: version 18, every sample pipeline deal with its underwriting, Example Crossroads Logistics with two; the database's own change-log lines from 1.1.34 are being written). **Next:** the design release (mockup first), then v1.2 in a new session.
- **H7, built:** `app/page.jsx` no longer has `openDbWorkspace`, the one-file branch of `saveToDbNow`, `overwriteDb`, the "Open latest / Keep mine" bar, `importFromOldApp` and its banner, or `DB_SAVE_SECONDS`; `lib/cloud.js` no longer has `listWorkspaces`, `loadWorkspace`, `saveWorkspace`; `lib/records.js` no longer has `loadLegacyJson`. A firm whose `storage` is not `records` gets a message, not a session.
- **H4, built:** `tests/e2e/mockFirm.cjs` (records, `save_records`, the 1.1.15 no-version rule, a stale-version conflict; `ws.data` rebuilt after each save; `onSave`, `DB.saves`, `DB.rows`). 49 suites moved (48 by script, one by hand; the other 6 of the 55 already mocked records themselves); twelve then needed a correction (the asset on screen picked in the UI, change-log lines collected across saves, data replaced through `DB.rows`, the leave prompt given time with `window.__baywiseSaveSeconds`). Three helper agents did eleven of them, test files only.
- **A bug found by that work and fixed:** the asset on screen was not remembered through a reload (the default id was written to `baywise:activeDealId` at start-up, before `openFirm` read it). The write now waits for the firm to be open. Checked in `acq116.e2e`.
- **A test hook added:** `window.__baywiseSaveSeconds` sets the save delay for a browser test. The 1-second delay under automation (`navigator.webdriver`) stays; the real 2 minutes is still not run in a test.
- **The sample IC memo:** `export_fund.cjs` exports each asset's `capitalProjects`; `deal_docs.py` writes one line per project and the total; `lib/sampleDocChanges.json` "19" names the one file, so the load replaces it. Tie-out: each line against the asset, the total against the Capex Budget, the loaded copy against the generated one.
- **A revert names the change it put back (user, 11/30: "database log too"):** `revert.revertLabel(entry)` is the note the revert is logged with ("Revert of the change of 11/5/2026 by …"), so the line sent to the database's change log carries the link; the working log's `revertOf` id stays as it was.
- **A change-log line written during a save was lost (found by the ported `phaseI2` suite failing once in five runs):** `saveToDbNow` sent the notes newer than `savedAt`, the time the last save *finished*; a note written while that save was out was newer than the data sent and older than the finish. Now `audit.linesToSend(auditLog, since)` with `since` = the newest line in the data of the last save that went through (`notesThrough`, reset in `linkDb`). The saved data was never affected. Tests in `save1136.test.cjs`.

**Live: version 1.1.35, pipeline deals belong to no portfolio** (built 11/29 to 11/30 from the approved mockup; `SAMPLE_DATA_VERSION` 18; no database change; **not to be merged without the user's OK**).
- **What's live:** 1.1.34. **Next:** 1.1.36 (the old save mode and the sample IC memo), the design release, then v1.2 in a new session.
- **Built:** `lib/pipelineUnderwritings.js` (a row's `underwritings: [{ fund, dealId, at }]`; `underwritingsOf` reads a row saved before 1.1.35 without converting it; `withUnderwriting`, `assignFund`, `modelInAction`, `copyUnderwritingDeal`, `underwritingCards`, `convertOptions`, `convertPlan` / `applySwap` / `afterConvert`, `docHomes`); `components/UnderwritingBar.jsx` (Model in, tabs, compare, `ConvertDialog`); `components/Pipeline.jsx` (Underwritten in, Underwrite, Underwrite first; no Target fund); `app/page.jsx` (`handleModelIn`, `convertPipelineFrom`, no filtering by `scope`, `uwAt` stamped on a pipeline deal's model edits); `lib/screenerPicker.js`, `lib/workingOn.js`, `lib/pipeline.js` (the import ignores a fund column and says so; the Excel and template have no Target fund), `lib/pipelineReport.js` (all deals, Underwritten in, the combined effect only for deals underwritten in the portfolio), `lib/acquisitionDocs.js` (documents under the deal's home record).
- **Sample data (version 18):** `lib/samplePipelineUw.js` (`sampleUnderwritingPlan`): one underwriting per sample pipeline deal in its sample portfolio and a second on `sample-pl-1` in the sample joint venture at a loan-to-value 5 points lower; only what is missing is added; fixed ids (`sample-uw-…`). The sample rows no longer carry `targetFund`.
- **Decided by Claude while building, told to the user:** the date on a tab or chip is the day the underwriting was last changed (`uwAt`), not a save time; an underwriting in no portfolio yet shows under every portfolio's asset list; on conversion from an underwriting that is not the deal's first, the two deal records trade models so the asset is always the record the deal's documents are filed under; the row keeps `dealId` and `targetFund` as a mirror of the underwriting last opened, so a revert to 1.1.34 still reads it.
- **Tests:** `tests/node/pipeline1135.test.cjs` (56), `tests/e2e/pipeline1135.e2e.cjs`; `phaseM`, `phasePicker`, `screenerPicker`, `samplePipeline`, `ventures1126`, `facts1117`, `ventures1128` node suites and the load's browser suites updated for version 18 and the new rules.

**As planned 11/29: version 1.1.35, pipeline deals belong to no portfolio** (user, 11/29: "The pipeline deals should be portfolio agnostic. All deals should show up as options for all accounts. The user should define what account they want to model in it when they select one for underwriting." "If that's not the case add that to one more patch in v1.1").
- **Today (from the code, 11/29):** each pipeline deal has a Target fund (`targetFund`). With a portfolio selected in the header, the Pipeline tab shows only deals targeted at it (an untargeted deal disappears: `app/page.jsx` passes `pipeline.filter((d) => !scope || d.targetFund === scope)`), the Underwriter's picker shows that portfolio's deals plus untargeted ones (`lib/screenerPicker.js`), and Home's counts, the pipeline report (`lib/pipelineReport.js`) and Acquisition Documents (`lib/acquisitionDocs.js`) follow the same field. Portfolio Impact pre-selects the deal's target. The sample pipeline deals are each given a sample portfolio.
- **To build:** no filtering of pipeline deals by portfolio anywhere; the portfolio is chosen when a deal is picked for underwriting ("model this deal in…") and drives Portfolio Impact and the portfolio the asset joins on conversion.
- **Answered by the user 11/29:** "The pipeline deal should be assigned to a portfolio during underwriting. That underwriting should be saved with the portfolio it was assigned to. You should be able to underwrite the same deal in multiple portfolios, with each underwriting saved individually. They don't all need to be underwritten at the same time, only for the portfolio chosen by the user." So: a deal has no portfolio until one is picked in the Underwriter; one saved underwriting per deal and portfolio (today there is one per deal), done one at a time; the Target fund column becomes a display of the portfolios the deal has been underwritten in.
- **Proposed by Claude and confirmed by the user 11/29 ("yes to your follow on points"):** a second underwriting starts as a copy of the deal's most recent one; on conversion the user chooses which portfolio's underwriting becomes the asset, and the others stay on the deal as history. **A mockup before building** (the stored shape of a deal's underwriting changes).
- **Mockup approved (user, 11/29: "Yes to all"; `docs/mockups/pipeline_1135_mockup.html` and its five screenshots):** A Pipeline (no filtering; "Underwritten in" replaces Target fund), B Underwriter ("Model in" a portfolio; one saved underwriting per deal and portfolio; a new one is a copy of the most recent), C Compare (side by side when a deal has two or more), D Convert (choose which underwriting becomes the asset; one underwriting skips the choice; none shows "Underwrite first"). **The six answers, each the recommendation:** (1) a deal with a Target fund and an underwriting: it becomes that portfolio's underwriting; with no underwriting the target is dropped; (2) Home and header counts: every active pipeline deal for every portfolio; (3) Acquisition Documents belong to the deal and show for any portfolio; (4) the pipeline report lists all deals with an "Underwritten in" column; (5) the Pipeline row keeps its own price and NOI, "Update pipeline row" is offered from the underwriting in view; (6) an import's Target fund column is ignored, with a line in the import summary. **Sample data:** the sample pipeline deals lose their sample target; each gets one sample underwriting and one deal gets two.
- **Patch order (user, 11/29: "patch order is fine as you recommend"):** 1.1.32 loan holdback, 1.1.33 definitions, 1.1.34 manual and tidy-up, 1.1.35 this.

**Live: version 1.1.33, one definition per figure** (the user's eleven decisions of 11/28, "yes to all"; built 11/29; `SAMPLE_DATA_VERSION` 17; no database change for the release; **not to be merged until the user says OK**).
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

**Releases 1.1.6 to 1.1.30:** what was decided and built in each is in `docs/DEAL_DOCUMENTS_PLAN_ARCHIVE.md` (moved there in 1.1.34, unchanged).

**Parked:** a true four-quarter KRI Trending; 1.5 Construction Management (scope recorded below).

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
| 1.1.33 | One definition per figure (the user's decisions of 11/28), a screen-to-screen tie-out test, one set of number and date formats, the sample files written from the app, sample data version 17 | Live (11/29, PR #139) |
| 1.1.34 | The manual corrected against the app; names and wording; Home's Upcoming Events (first month open); H8; dead code; the remaining security items (`supabase/release_1_1_34.sql`); the business plan PDF's capital plan; the rest of the format and date helpers; this document's shipped detail moved to the archive file. Not in it: the old save mode (H4, H7) and the sample IC memo | Live (11/29, PR #140) |
| 1.1.35 | Pipeline deals belong to no portfolio (user, 11/29): every deal shows for every portfolio selection; the portfolio to model a deal in is chosen when the deal is picked for underwriting | Live (11/30, PR #141) |
| 1.1.36 | The old one-file save mode removed and the 50 browser suites that still run on it moved to record-by-record saving (H4, H7); the capital projects listed in the sample IC memo, with the sample-document reload that needs (user, 11/29) | Live (11/30, PR #142) |
| 1.1.37 | Rent Delinquency, a new first tab of Property Management (user, 11/30): tenants past due by age, charge and property manager; status, next step and notes; upload from Yardi, MRI, AppFolio or a hand-matched layout; sample data version 20 | Live (11/30, PR #143) |
| 1.2.0 | **The design release, part 1: the frame** (mockup marked up by the user 11/30). One dark bar; the areas in the order of an asset's life; Home as the Executive Dashboard with the firm figures and a Chat placeholder; "Choose a portfolio"; commas in dollar amounts; an empty new asset; the manual inside the app; one type scale and palette. Part 2 (1.2.1) is the phone pass | Live (11/30, PR #144) |
| 1.2.1 | **The design release, part 2: the phone pass** (mockup E and F, approved 11/30). Portfolio Return and the Asset Business Plan in four sub-tabs each; a wide table says how many columns are off the screen; every screen fits a phone; Asset Summary, Pipeline, Offers and the Document Library as cards on a phone, with a Table switch and a "Move to" button on a Pipeline card. The user's requests of the night of 11/30: a bigger gear with the word Setup; Annual Distributions and Projected fee revenue removed from Asset Return. The plan for the rest of v1.2 (1.2.2 to 1.2.6) recorded | Live (11/30, PR #145) |
| 1.2.2 | **The closing calendar, Home's deals in process and the Finance tabs** (mockup approved 11/30: "yes to all"). Closing Calendar tab (purchases and sales; Month, List, By deal); eleven new dates on a purchase and three on a sale; Deals in process on Home; the Chat box on every tab; Finance as GP Economics · GP Partners · Operator Economics (fee revenue only) · Total Economics; "operator" for "sponsor"; each offer's IRR and multiple with a summary against the underwriting; the offer document in its own column; Sell/Hold's charts not cut off. Sample data version 21 | Live (11/30, PR #146) |
| 1.2.3 | **The detailed Underwriter, part 1: the NOI** (mockup approved 11/30). Quick and Detailed; Detailed builds the NOI from a rent roll, market leasing assumptions, expenses, recoveries (NNN, modified gross, gross, optional cap) and property taxes reassessed on the price, in five sub-tabs; both models read the NOI of each year from one function; Pipeline has a Details link for the property's description, which the Underwriter reads. Sample data version 22 | Live (11/30, PR #147) |
| 1.2.4 | **The detailed Underwriter, part 2 (capital, debt, exit), and Setup as its own page.** Capital projects by year (paid by the loan or by equity) and a reserve; a floating or fixed loan with interest-only, an origination fee and three sizing tests; the exit on next year's NOI with break-evens; one table of returns by exit cap rate (4.0% to 7.0%, base case highlighted) in place of the growth-by-cap grid; the rent roll handed to the asset at closing. Setup is a page with three sections; the firm's data functions are for administrators only; the ⋯ button is gone; Sign out has its own button; owner reads Administrator. Sample data version 23 | Live (11/30, PR #148) |
| 1.2.5 | **Loans, and the Closing Calendar's own events.** Recourse (non-recourse, partial, full), the bad boy guarantee and who gives it, the completion, payment and environmental guarantees, the guarantor's covenants and crossed loans; read from the loan document with its words, or typed by hand; on the Debt tab, Portfolio Debt, a sale and the risk report. Closing Calendar last in Acquisitions, Add event (tied to a purchase or sale), a Done tick shared with Home. Sample data version 24 | Live (11/30, PR #149) |
| 1.2.6 | **IC memos made by the app.** Preliminary and Final memos for an acquisition and for a disposition, each with its name as the heading; the same sections in both, with every section that is not finalized called out; built from the Underwriter, the Pipeline deal and the Offers tab; wording drafted by the app and edited by the user; PDF and Word; issuing and the committee's decision. Loan quotes on a purchase, each run through the Underwriter, with a suggestion. An offer letter's key terms to call out, and the sample offer letters that state them. A SIC code on the Underwriter's rent roll. The Closing Calendar in Dispositions as well as Acquisitions. "How this works" on nine more tabs. The sample underwritings' exit cap at 5.00%. Sample data version 25 | Live (12/1, PR #150) |
| 1.2.7 | **A sold asset is locked; Active Leasing across the portfolios; IC memos with the documents.** Locked from the closing date; an administrator unlocks for 24 hours with a reason; the history is kept; a partial sale locks only the units sold; the same rule in the database (`supabase/release_1_2_7.sql`). Active Leasing opens on every unit able to lease now, longest vacant first. IC Memos tabs in Acquisitions and Dispositions; memos listed in the Library and both document tabs. Sample data version 26 | Live (12/1, PR #151) |
| 1.2.8 | **Sign in with Google or Apple.** Two buttons beside email and password; the same email opens the same account; an email no administrator has added opens no firm's data; a note for Apple's Hide My Email; the ways a person signs in listed in the Database panel. No database change | Live (12/1, PR #152) |
| 1.2.9 | **Reports** (was 1.2.8). One Reports screen: Performance Report (the quarterly report, renamed), Risk Report, Custom Report. Four parts in a Performance Report, three of which can be left out. The Custom Report: a row per asset, a total, one chart; saved, run again, filed. Issued reports and filed runs in the Document Library. Sample data version 27 | Live (PR #153, `861dd4f`) |
| 1.2.10 | **Chat** (was 1.2.9), **and all reports internal only.** Chat over any screen, from the app's data and its uploaded documents, as the asker sees them; no web search, no connectors, nothing changed; each figure names its screen; documents quoted with their page; drafts with Copy; private past chats; a monthly limit; Setup → Chat. A Supabase function holds the Anthropic key. Script 17. No letter in the Performance Report; no internal warning box on the Risk Report | Live (PR #154, `1d908f0`) |
| 1.2.11 | **Value by method** (user's yes and "yes to all 8", 12/1): on the Valuation screen, a value worked out by a chosen method (discounted cash flow, initial yield, term and reversion, hardcore) beside the value carried; an addition, nothing moves unless Use is pressed for Q1 or Q3; exports and Chat; internal notes off the Finance screens. Then the end-to-end review | Live (PR #155, `c813ff4`) |
| 1.2.12 | **Odds on the Stress Testing tab** (user's idea and "yes to all", 12/1): the odds of each move and the word for them; two answers for a whole stress; the simulation reruns by itself | Live (PR #156, `a8fc282`) |
| 1.2.13 | **History for stress testing** (user's "yes to 1-6", 12/1): public history shipped with the app (New York Fed rates, measured at 150 bp; BLS cost and rent indexes); rates refresh by themselves; a ladder for every standard deviation; the source data in one Excel file | Live (12/1, PR #157, `2279b8b`) |
| 1.2.14 | **Market data from a data service, and Market Data in the Library** (user, 12/1): Green Street's files uploaded at Market Data, matched to the firm's submarkets, kept with the firm only; cap rates and rent growth by market in the stress odds; the tab moved to the Library | In review |
| 1.2.15 | **DCF (10yr) beside DCF (Remaining Hold)** on Value by method (user, 12/1) | Built, in review |
| 1.2.16 | **The logo, the subtitle and the report header** (user, 12/1): logo B, "CRE Intelligence and Analysis" under the name, and one header (logo, date created, document version) on every IC memo and report | Built, in review |
| 1.2.17 | **Comps, grades and local cap rates from the data service** (bundled 12/1): sales comps in Comps; rent comps beside Active Leasing and the rent roll; grades and local cap rates beside each asset; the service's forecasts beside the firm's assumptions | Built, in review |
| 1.2.18 | **Back-test and replays** (the history mockup's pictures C and D) | Built, in review |
| 1.2.19 | **Risk-adjusted return for each asset** (user, 12/1): Sharpe, Sortino and the downside on Stress Testing | Built, in review |
| 1.2.20 | **The data service, finished** (was 1.2.19; live 12/1, PR #164): every market kept, a new submarket matched by itself, the market view on the Underwriter, remove a data service's data, the sold-asset lock, exit cap against the market, the source on borrowed figures | Live 12/1 |
| 1.2.21 | **Loan setup** (user, 12/1): from a term sheet or loan agreement on the Debt tab and the Underwriter, read in the app; one form; and a refinance as a new loan with the old one kept in the history | Live 12/1, PR #165 |
| 1.2.22 | **Screens that flow, and Reset view** (user, 12/1): Returns as returns only with setup on Capital; the Refinance planner under the Portfolio Debt summary; live rates first on Debt; Reset view on every page; the headline "CRE Intelligence and Analytics"; the sample data service fix | Live 12/1, PR #166 |
| 1.2.23 | **Start it where you work** (user, 12/1): a new offer on the Offers tab (active listings only; typed, or read from the buyer's letter); Chat first; Finance as Profitability and Treasury; Upcoming Events at executive level; Filed from in the library; the page template; the IC memo page with its to-do list on top; GitHub's tests in four parts | Live 12/1, PR #167 |
| 1.2.24 | **A sign-in screen in front of the app** (user, 12/1): nothing of the app shows until a person signs in; an account in no firm sees No access yet; no public demo for now; the host's lock decided in the recast | Live 12/1, PR #168 |
| 1.2.25 | **Design step 1, first half** (user, 12/1), with the end-to-end review of v1.2 (`docs/review-1.2`): darker and larger small text, one heading scale, the menu in three levels, titles as their tabs, a grey disabled button, blue for buttons that were green, plain words; one database script (no signed-in account makes a firm of its own) | Live 12/1, PR #169 |
| 1.2.26 | **Design step 1, second half** (user, 12/1): one upload button (`upload-btn`, 29 controls), one toggle (`tog`, 21 toggles), the colour clean-up (notes and totals out of blue; no purple, indigo, sky or teal), one format for large percentages | Live 12/1, PR #170 |
| 1.2.27 | **Design step 2, first part** (user, 12/2: "I confirm all of your suggestions."): the Rent Roll as a card per unit on a phone (`table.card-list` on the grid itself), Cards / Table, summary tiles two across | Live 12/2, PR #171 |
| 1.2.28 | **Design step 2, second part** (user, 12/2: "Published. Proceed"): Tenant Credit, Available Units and the Leasing Pipeline as cards on a phone with Cards / Table; a lease abstract's rent schedule and critical dates as cards | Live 12/2, PR #172 |
| 1.2.29 | **Design step 2, third part** (user, 12/2: "Merge and continue"): Portfolio Debt (loans, recourse, SNDAs; one switch; tiles two across), Distribution Analysis's assets and the capital activity as cards on a phone | Live 12/2, PR #173 |
| 1.2.30 | **Design step 2, fourth part** (user, 12/2: "Proceed"): Valuation, Disposition Candidates, Track Record and GP Partners as cards on a phone | Live 12/2, PR #174 |
| 1.2.31 | **Design step 2, last part** (user, 12/3: "Published. Proceed"): thirteen more lists as cards on a phone (always cards, every column on the card); `tests/e2e/phonecards1231.e2e.cjs` opens every tab on a phone; four tight cards from earlier parts fixed; year and quarter grids stay tables | Live 12/3, PR #175 |
| 1.2.32 | **Design step 3, first part** (user, 12/3: "Ok to build as recommended"): Debt opens on the answer (`debt-answer`, `debt-tiles`, Loan setup, then `Fold` for the figures, the tests, rate protection and the TI reserve) | Live 12/3, PR #176 |
| 1.2.33 | **Design step 3, second part** (user, 12/3: "Ok to merge then proceed as planned"): Valuation opens on the answer (`val-answer`, `val-tiles`, the appraisal schedule as a `Fold` that opens when one is overdue or due); `components/Fold.jsx` shared | Live 12/3, PR #177 |
| 1.2.34 | **Design step 3, third part** (user, 12/3: "Ok to merge then proceed"): Distribution Analysis opens on the answer (`dist-answer`, `dist-tiles`, the proposal box, history and proposals, then `Fold`s for the asset cash boxes and the fund cash and sub line) | Live 12/3, PR #178 |
| 1.2.35 | **Design step 3, fourth part** (user, 12/3: "published", after "ok to merge then proceef"): Stress Testing opens on the answer (`stress-answer`, `stress-tiles`, the replay and the factors, then `Fold`s for the odds, the risk-adjusted return and the portfolio). The user's v1.3 roadmap of 12/3 is recorded in "Where we left off" | Live 12/3, PR #179 |
| 1.2.36 | **Design step 3, fifth part** (user, 12/3: "published"): the Underwriter opens on the answer (`uw-answer`, `uw-tiles`, the inputs as four `Fold`s, returns by exit cap, three detail `Fold`s); the Releases table recast to the v1.3 roadmap of 12/3 | Live 12/3, PR #180 |
| 1.2.37 | **Design step 3, sixth part** (user, 12/3: "do it!"): Leases and the Document Library open on the answer (`leases-answer`, `leases-tiles`, `leases-fold-add`; `docs-answer`, `docs-counts`, `docs-fold-upload`, `docs-fold-filters`) | Live 12/3, PR #181 |
| 1.2.38 | **Design step 3, seventh part** (user, 12/3: "Ok to build as recommended"): Market Data and Operator Economics open on the answer (`market-answer`, `market-fold-quarters`; `op-answer`, `op-tiles`) | Live 12/3, PR #182 |
| 1.2.39 | **Design step 3, the last part, and the notes of 12/3**: one asset picker (`ALL_TABS`, `ShowingLine`), start blocks on seven empty pages (`EmptyStart`), the SNDA list as cards, the labels Ask Baywise and Portfolio Picker, Home names All portfolios, valuation starts on DCF (10yr), the market check's source, the mix at the bottom of Portfolio Summary, Portfolio Return leaves out pipeline underwritings | Live 12/3, PR #183 |
| After the design steps | **Upload where you work, the other documents** (user, 12/1): leases and the rent roll read in the app on their own tabs (its own release: the user's "Ok on all 3"), then appraisals, closing statements, rate caps, insurance certificates, portfolio agreements, offering memos and letters of intent | Planned |
| Outside services and subscriptions | User, 12/1: the list of services that need a subscription or registration at volume (above); the user, 12/1: "Outside services can come in release 2.0" | Planned, with 2.0 |
| 1.2 | **Features, no workflow (rescoped by the user, 11/30).** In order, each part releasable on its own: (1) the design release, mockup first (D2, D5, D6, D13–D15, D17, all of E; "All portfolios" on a portfolio screen shows "Choose a portfolio"); (2) IC Memos tabs (show and file; approval waits for 1.3), the closing calendar, the home page's deals in process, locking a sold asset; (3) the two quarterly reports and the custom investor reports; (4) Chat last (needs a server piece for the Claude key). From the old 1.3: **Chat and custom reports (rescoped 11/27: a read-only Chat section for plain-English answers, analytics and reports, using Claude; uploaded Excel / PowerPoint / PDF report templates, standard recurring and bespoke, filed by function; work done for a bespoke report applies to that report only, lasting rules only for standard reports; five actions: new bespoke report, new standard report, edit a standard template, run a standard report, save a bespoke report as standard; where the chat box lives is decided at scoping). Custom investor reports** (rescoped by the user 11/25): a report builder for bespoke and ad hoc investor performance inquiries (fund, assets, period and measures such as IRR, TVPI, DPI, NAV, cash flows, by vintage or property type; PDF and Excel), each marked unofficial ("prepared for [investor] in response to an inquiry; unaudited; the fund administrator's figures govern"), plus internal reports. Dropped: LP capital account statements, ILPA report and annual report (official documents come from the administrator). ESG / GRESB parked to 2.0 (user, 11/25). The existing "Shareable" versions are removed in patch 1.1.8 (user, 11/25) | Next |
| 1.2.40 | **Comparable sales in the disposition IC memo** (user, 12/3: "please add them"): `market` in `DISP_SECTIONS`, `buildDispositionMemo({ comps })` | Live 12/3, PR #184 |
| 1.2.41 | **Leases and rent rolls read in the app** (mockup confirmed 12/3): Read this lease (three parts, joined, reviewed, saved); a PDF rent roll with ticks; a viewer never uses Chat or a reading (`release_1_2_41.sql`); Upcoming Events' choices under its header; Return Stress Testing next to Portfolio Return | Live 12/3, PR #185 |
| 1.2.36 to 1.2.41 | **The rest of v1.2** (unchanged by the recast; the user, 12/3: "I don't want to change any of our v1.2 plan"): the Underwriter, Leases and the Document Library, Market Data and Operator Economics open on the answer; one asset picker and start buttons on empty pages, the last two lists as phone cards, with the tidy-up notes of 12/3; leases and rent rolls read inside the app | 1.2.36 in review |
| 1.3.1 | **Setup** (recast 12/3; the user's 1.3.2, moved first because the home pages and new firm setup depend on roles): only administrators set up a new portfolio; application users and roles (Developer, Admin, User, Read Only) with access permissions; under the Setup button a **Workflows** tab (the user: "Setup A New Workflow"; "love it"): a list of the workflows in use (the defaults shipped and the firm's own, each with Edit and Copy) and "Set up a new workflow" from a default template or from blank; administrators only. One workflow engine where a workflow is data: steps, order, who approves, task assignment, reminders and notifications; approvals (IC memo approval included) run through it. Default templates: Acquisitions (26 steps) and Dispositions (25 steps); Leasing and Property Management templates still to be written (raised by Claude, not yet answered). Fixed: the step types and the checks that read the app's own figures. First cut a step list editor, no branching. Links to outside apps such as Asana, with its own mockup and scoping | Live: merged 12/3 as PR #188 (`f15db0d`), on the user's OK with GitHub's tests green; `release_1_3_1.sql` run by the user 12/3 |
| 1.3.1.1 | **Layout findings patch** (the user, 12/3: "you can also merge the small findings patch 1.3.1.1 when ready"): the nine layout findings of the phone-width walk through of 12/3. Acquisition Documents' filters, Disposition Documents as cards, wrapping headings, Asset Return's one asset picker, a GP partner agreement named in Documents, the Upload button at the top of Documents, Active Leasing's Total row, one button style on cards. No database change, no sample data change. `tests/node/findings1311.test.cjs`, `tests/e2e/findings1311.e2e.cjs`. | Built 12/3 |
| 1.3.1.2 | **Uploaded files backed up** (the user, the night of 12/3: "Go with option 2"; then "to hell with google", "do it in supabase"): the Edge Function `backup-files` copies each file of `deal-docs`, `leases` and `asset-photos` to the private folder `file-backups` in the same Supabase project, add-only, nightly; **Download all files** in Setup → Firm gives an Admin a zip to keep outside Supabase, noted and reminded monthly; `supabase/release_1_3_1_2.sql`; Setup → Firm shows the count with Back up now; Home warns an Admin when the copy is late or failed or the download is due; the one agreed use of the service_role key. | Built 12/3 |
| 1.3.2 | **Navigation** (the user's 1.3.1): a view-only Home Summary page per function, opening on all portfolios, with a "what do you want to work on" box of buttons to each sub tab and only the summary below; a button on every sub tab back to its function's home, clearly different from the site Home button; Home's Action Needed and Upcoming grouped by asset (count and function per group, Show all; items with no asset by portfolio); a Saved / Saving… indicator in place of a save prompt; History / Undo per record; a "someone else is editing this" badge; a "Report a problem" button for the real-user tests; **added 12/3 (the user: "yes to all"):** the version number in a Home footer, the firm's name in the top header right of the logo, the saved time and Sign out beside Setup, a "How this works" link on the Portfolio Picker; and one rule for "All portfolios": every Asset Management and Property Management page opens on "Choose a portfolio" with the portfolio buttons (the firm-wide "All assets" lists become all assets of the chosen portfolio), a page that shows one asset then asks "Choose an asset" with the asset buttons, the Underwriter and Comps are left out (pipeline deals belong to no portfolio), one list in `lib/tabs.js` and a test that walks every tab **Built 12/3:** the one side menu, the function home pages, Home by asset, the Saved time, the version in Home's footer, the firm's name in the bar, "How this works" on every page, the "Choose a portfolio" and "Choose an asset" rule, and the consistency walk on every page at phone and computer width. **Not built in 1.3.2, to place with the user:** History / Undo per record, the "someone else is editing this" badge, and the "Report a problem" button. | Built 12/3; merged as PR #191 (`17a9b5d`) on the user's "1.3.2 is ok" with GitHub's tests green; published by the user |
| 1.3.2.1 | **Every page's name the same size** (the user, 12/3: "change to be consistent"): the Underwriter and Portfolio Return headings at 22px like every other page; the consistency test reads each page's heading size at phone and computer width. Built 12/3; merged as PR #192 (`20afbd1`) on the user's "Ok to merge" with GitHub's tests green; published by the user. |
| 1.3.2.2 | **Continue with Apple greyed out** (the user, 12/3: "Grey out the Apple Sign-in button for now and we'll come back to that later"): the button stays on the sign-in form, grey, marked "coming soon", and cannot be pressed; Google and email with password unchanged. Built 12/3; merged as PR #193 (`73f7fb6`) on the user's "ok to merge" and "preview is good. Proceed", with GitHub's tests green. |
| 1.3.2.3 | **The top bar, tidied** (the user, 12/3): Setup right after the logo with a box on hover that says how Setup works; the firm's name in bold in the middle of the bar; the saved time in a footer on every page; User manual and Change log unmoved. Also carries the plan note placing the three ideas left over from 1.3.2 | Built 12/3, waiting for tests and the OK |
| 1.3.3 | **The phone: view and act** (the user, the night of 12/3; mockup `docs/mockups/phone_rule_*.png`, "yes to all questions"): users are almost always on a computer, so a phone (a screen under 640 wide) views everything and acts on what is urgent, and nothing else. On a phone: Home, the function home pages, every page readable, the pickers, opening a document, export and print, approvals (Approve, Send back, a short note), completing a workflow step, marking an action done, Ask Baywise for answers. Not on a phone: changing data, uploading or reading a document, the Underwriter inputs, New Loan Setup, plans, scenarios, Setup, saving a report or memo; the edit controls are not shown and one line says "Sorry - that task is only allowed on a computer", which is also Ask Baywise's answer. One rule in one place, read by the pages, the buttons and Ask Baywise; a link in the phone menu ("What you can do on a phone"), a first-visit line with Dismiss, Ask Baywise and the manual all show the same list. The consistency test checks every page follows the rule. **Added 12/3 (the user: "ok. Do that"): a "Report a problem" button**, on a computer and on a phone, so reports from colleagues reach the firm's Admin in one place; how it sends and where reports are kept is agreed with the user before it is coded. **Added 12/3 with "start 1.3.3" (the user):** (a) the Portfolio Picker is renamed **"Working on:"** everywhere: the app, "How this works", the manual and the tests; (b) the firm's name in the bar is set in a serif typeface (Georgia, the typeface of the initials on the firm's mark) so it stands out from the rest of the app.  **Scope confirmed with the user 12/3 (three answers): "Yes, code it" (all of it in 1.3.3); reports go to "A list in Setup" (kept in the firm's database, a red line on Home for Admins, a list in Setup → Firm with Mark done, one script for the user to run, no email); a report holds "Page and context" (who, when, the page, the portfolio and asset open, the version, phone or computer, added by Baywise).** **Built 12/3:** `lib/phoneRule.js` is the one list (14 lines: 9 for a phone, 5 for a computer), read by the pages, Ask Baywise, the box "What you can do on a phone" and the manual (the Node test compares the manual word for word). Three layers in `app/page.jsx` and `app/globals.css`: every page is told it cannot edit on a phone; inside the page (`.phone-view`) every field not marked `data-view` is drawn as text and cannot be tapped, and everything marked `data-edit`, every upload button and every slider is not shown (`data-edit-lock` for a toggle that stays drawn); the functions that change the firm's data refuse on a phone except a workflow step or approval, a mark-done and Baywise's own steps (the sample load, a workflow's own check). `components/PhoneOnly.jsx` is the grey box (New Loan Setup, Setup) and the list. Report a problem: `lib/problemReports.js`, `components/ReportProblem.jsx`, `supabase/release_1_3_3.sql` (table `problem_reports` and three functions; nobody touches the table directly; no service_role key). **Decisions Claude made, each told to the user:** (1) the approval's buttons stay "Approve" and "Do not approve" (the mockup said "Send back"): Do not approve ends the workflow, and "Send back" would promise a return to an earlier step that does not exist yet; (2) Setup on a phone is the grey box alone, plus the list of reports for an Admin; (3) starting, reopening and stopping a workflow are for a computer; (4) the page's footer now shows on every page, for the Report a problem link; (5) the sample report is kept in the reports table, not in the firm's saved data, so `SAMPLE_DATA_VERSION` is not raised (as with the data-service rows of 1.2.20): it is added once for an Admin of a firm that holds the sample fund, by the same function a person's report goes through, written from an asset of the sample fund, and checked on what is kept in `tests/e2e/phone133.e2e.cjs`; (6) a test fix in the same pull request: `saveLoadUpgrade` in `tests/e2e/fixture.cjs` no longer waits 30 seconds for a Save button the app has cleared by saving itself (the one red run on main after PR #194, in `setup131`). **The user, 12/3, while it was being built: "ok to merge when ready".** | Built 12/3 (PR #195) |
| 1.3.3.1 | **"Someone else is editing this" badge** (placed 12/3, the user: "ok. Do that"): when two people of a firm have the same record or page open, each sees who else is on it, so one person's save does not silently overwrite another's. Its own small release right after 1.3.3, because colleagues now sign in (Ed, an Admin, since 12/3). **Scoped 12/3 (the user's three answers): "Same asset or portfolio"** (any page of the same asset, or of the same portfolio; the badge names the colleague and their page), **"Ask before saving"** (a save the app starts itself waits for "Save anyway"), **"Yes, one script"** (`supabase/release_1_3_3_1.sql`: only the firm's people can join the firm's channel). **Built 12/3:** `lib/presence.js` (a person's place, who else is there, the wording, when to ask), `lib/presenceChannel.js` (a private Supabase presence channel; nothing stored), the badge in the "Working on:" row, the question in the badge; `tests/node/presence1331.test.cjs`, `tests/e2e/presence1331.e2e.cjs` (three people in three browsers); manual §7.117 and §12.12. The answer holds while the same people stay on the asset (Claude's decision, told to the user). **Live 12/3:** the user ran the script and checked it with Ed on two computers ("the two-person check with Ed passed"). | Live 12/3, PR #196 |
| 1.3.3.2 | **Reset on every modelling page** (the user, 12/3: "on each page that has a modeling tool, didn't we discuss adding a Reset button to return the page to it's default?"): one **Reset** button, in the same place and wording as Stress Test's, on each page where figures are tried out (to be listed with the user: Sell/Hold, Portfolio impact, the Refinance planner, Value by method, the Underwriter and any other), putting that page's trial figures back to where it opens. **Scoped 12/3 (the user's four answers, after Claude read every page for trial figures): "All six"**: Sell/Hold Analysis, Valuation → Value by method, Portfolio Impact, the Portfolio Debt refinance planner, Distribution Analysis (the "Distribute" amount) and the Risk report's TI scenario under Reports; Return Stress Testing keeps its Reset and Reset all. **"Leave it out"**: no Reset on the Underwriter (its figures are the deal's saved underwriting, not a trial; "Reset to flat" for the SOFR curve stays). The rate cap settings on an asset's Debt page are not in either. **"Ask first"**: on the three pages whose trial figures are saved for the whole firm (Sell/Hold, Value by method, the Risk report) Reset asks before clearing, with Reset and Cancel; the three whose figures are never saved reset at once. **"Replace both"**: Sell/Hold's "Reset to base plan" and Value by method's "Put every rate back to where it starts" give way to the one button. **The rules:** one button named **Reset**, the look of Stress Test's, at the top of the trial figures, greyed out when nothing has been changed, shown only to someone who may edit where the figures are saved. **"Default" on each page is what the page opens with before anyone changes it:** Sell/Hold: no decisions (the base plan), each asset's own exit cap, the refinance terms of `DEFAULT_REFI`, the decision date today; Value by method: every rate and setting "where it starts" (`methodDefaults`), the chosen method kept; Portfolio Impact: the candidates and "Compare against" as the page opened; the refinance planner: the first loan and its starting terms (6.5%, 65%, 1.25, 30 years); Distribution Analysis: 100% of what can be distributed; the Risk report: no scenario actions. **Reset never deletes** a saved scenario or version (Sell/Hold, Portfolio Impact), a distribution proposal, a planned or closed refinance, or a valuation mark. Return Sensitivity, Asset Return and Cash Flow have no trial figures and get no button. Tests: a Node suite for each page's "back to default", a browser suite, and a rule in the consistency walk (a page with a Reset names it "Reset" and greys it out when nothing has changed). **Also in this release (the user, 12/3: "Property Use Mix. Use it everywhere."):** the "Office and industrial mix" box is renamed on its three pages, in the manual and in the tests. **Built 12/3:** `lib/reset.js`, `components/ResetButton.jsx`, `tests/node/reset1332.test.cjs`, `tests/e2e/reset1332.e2e.cjs`, the consistency walk's Reset rule, manual §7.118 | Live 12/3, PR #197 |
| 1.3.3.3 | **Three figures explained or fixed** (the user, 12/3: "In the stress testing card, the IRR doesn't change regardless of what risk factor adjustment I make"; "the called to date $ is not adding up to the commitments used"; "Rate cap should be SOFR Only"). Return Stress Testing lists the chosen asset once so the Portfolio IRR moves; a line under Interest Rate Rise when a cap or swap absorbs the rise (the cap was already on SOFR only: the strike is stored all-in); the parts of Commitments used as amounts. `tests/node/figures1333.test.cjs`, `tests/e2e/figures1333.e2e.cjs`. No database script, no sample data change. | Live 12/3, PR #198 |
| 1.3.3.4 | **Stress testing on a portfolio basis. Built 12/4** (the user, 12/3: "all scenarios should be able to run on an asset and portfolio basis. Right now the system just allows asset level testing."; on the mockup `docs/mockups/stress_1334_*.png`, 12/4: "Yes to all six questions"). **Agreed:** (1) "Whole portfolio" is the first line of the page's own picker and the page opens on it; (2) a factor moved there is the same move on every asset; (3) a replay uses each asset's own market history; (4) the portfolio's odds assume the markets move together (one draw a year for all, sized by each market's own history); (5) an asset's own stress adds to the portfolio's; (6) one portfolio at a time, the firm-wide stress later. **Built:** `lib/stressPortfolio.js` (pure: `stressedDeal`, `portfolioIrr`, `portfolioStress`, `portfolioReplay`, `portfolioSimulator` in steps of 25 years so the page stays responsive, `distribution`, `factorsText`); `components/StressTest.jsx` (the picker, the portfolio answer with lowest asset IRR and lowest DSCR, "Each asset", the strip on an asset, the portfolio's odds and risk-adjusted return, Reset all clearing every asset's own stress); two "How this works" notes extended; `tests/node/portfoliostress1334.test.cjs`, `tests/e2e/portfoliostress1334.e2e.cjs` (computer and phone, the page against the functions); `tests/e2e/fixture.cjs` opens the stress page on an asset for the older suites; manual §7.120. No database script, no new sample data (the stress is worked from the sample fund as it is; nothing is saved). **Not in it:** saving a named scenario; the portfolio stress in a report; a measured link between markets. |
| 1.3.3.5 | **Testing overhaul. Built 12/4** (the user, 12/4: "I keep finding a lot of errors on the app, from small formatting inconsistencies to major issues like we just found on stress testing. It's making me lose confidence in your end-to-end testing capabilities."; "The whole point of the end-to-end test is to identify the user facing gaps."; "Are there not plugins or skills that can help with this? Pushing it all back on me is not a good response."; "I don't care how you schedule it - just please get it done and let's do better from here on out."; then "Read the plan and start 1.3.3.5"). **Why the old tests missed things, found first:** nearly every browser suite opened a cut-down fixture (assets with no units, plans, photos or comps) with the automatic sample load switched off, and nearly every figure was checked against the function that made it. **Built.** (a) `tests/e2e/fullFirm.cjs`: the sample firm loaded as the user loaded theirs (the two Sample data buttons, then the automatic load), for any suite. (b) `fullfirm1335` and `fullfirm1335b`: every page of `lib/tabs.js` on each of the three sample portfolios and All portfolios, every one-asset page on every asset, phone and computer: no NaN, undefined, null, Invalid Date, "$-", internal record name, page wider than the screen, empty page or error. (c) `awkward1335`: a firm of hard cases (all cash, a loss, very long names, an asset with almost nothing typed in, one not bought, one sold, an empty rent roll, a portfolio with no assets). (d) `controls1335`: every list, slider, tick box, tab and fold must change the page, and a slider must change something outside its own row. (e) `tests/node/independent1335.test.cjs`: NOI, payment, DSCR, debt yield, sale value, equity and IRR worked a second time from the manual's formulas and pinned to hand-worked figures; a worse input must give a worse return on every sample asset; the parts add up. (f) `tests/node/bughunt1335.test.cjs`: the bug hunt's sixteen proofs, six fixed and ten open with their release. (g) `scripts/picture-pass.cjs` and `tests/serve.cjs`. (h) `docs/TESTING.md`, the rules in `AGENTS.md`, `docs/OPEN_LIST.md`. **By hand this release:** five reviewer agents with only the manual (about 110 findings), the QA Bug Hunter plugin on the calculation files (16 proven, 3 suspected). **Fixed:** stress "Operating expenses" and "Construction / TI" on an asset with a rent roll; a part-year investment period; vacancy and renewal bounds in a stress draw; a 1,000% IRR at a 0% exit cap; an Infinity monthly payment; an empty distribution amount read as $100; Disposition Documents showing another portfolio's sale; GP Partners, Track Record totals and six lists wider than a phone; "$-" twice; "1 assets"; old page names; a sentence under the returns when net fund IRR is above gross (the 60.5% vs 49.0% the user saw: the credit line delays the calls; the multiple falls as it should). **Decided by Claude, to tell the user:** the scope was taken as the plan's proposal; the calculation defects that change fund-level figures (sub line cost before final close, NAV with lender-funded capital, the others in the open list) are not fixed in a testing release but in 1.3.3.5.1, each behind its failing proof; the pinned 2009 replay moved from 11.5% to 11.6% because the replay's cost moves now reach the assets. No database script, no sample data change. |
| 1.3.3.5.1 | **Figures (agreed 12/4).** The open bug-hunt proofs and the figures that do not tie on `docs/OPEN_LIST.md`, and the gaps in the tests themselves. The user's answers: a second branch may be pushed while 1.3.3.5 waits ("1. yes"); a new deal's starting NOI growth is read from the firm's uploaded market data for the deal's market, with the source shown, and a plain default where a firm has none ("use the green street data to assess the average NOI growth across the industrial market. It has been a hot sector, so NOI growth has been substantial"); Rent Roll "Mo. Left" counts from today and WALT is on the same basis everywhere ("4. A"). Market data rule: see AGENTS.md (used freely as this firm's test case, never written into the repository). **The user's ten answers (12/4: "yes to all except 8. Set the business plan as of acquisition close date."), all built:** (1) Portfolio Summary and Home take called capital, the line and dry powder from the same sum as Portfolio Return (`fundCapital` in `lib/fundPlan.js`); (2) a Risk Report for a past quarter reads the aged rent report as of that quarter end; (3) the leverage limit counts the loan drawn so far; (4) Quick prices the sale on the NOI of the year after the sale, as Detailed does; (5) the stress test's lowest DSCR reads the hold year today falls in; (6) going-in cap is the first year's NOI after the management fee over the price everywhere; (7) three controls that moved nothing are gone ("Capex funded by" on the Underwriter, the flat SOFR box while a curve is in use, Sell/Hold "Term"); (8) the user's own answer: the business plan stays as of the acquisition closing date, and the page says so above its targets; (9) an approval on the deal's or sale's workflow marks the calendar's IC approval done; (10) Sell/Hold "change each hold by" counts from what is showing and keeps a refinance decision. Each has a proof in `tests/node/figures13351/`. |
| 1.3.3.5.2 | **The sample firm ties out (agreed 12/4).** The sample assets take market rent, rent growth, cap rates and comps from the firm's uploaded market data when the sample loads ("the comps are from the Green Street market data, correct? If yes, then A"; "Use the Green Street Market Data I uploaded EVERYWHERE you can"), with made-up figures, labelled, only where a firm has no market data; the automatic load adds everything "Load Model Fund I" adds; sample leases tie to the rent roll; realistic sample sale prices. **Built 12/4 (pull request #203), narrower than first agreed:** the automatic load adds everything the button added (sample data version 35), the sample leases tie to the rent roll, and the figure faults the reviewers of 1.3.3.5.1 found (open list E30 to E63, A10 to A16, D6, D16, S1, S7, S8) are fixed, each with a proof in `tests/node/figures13352`. **Moved out by the user's answers of 12/4:** the sample assets taking rent, growth, cap rates and comps from the firm's market data, and the sample sale prices with it ("Ok with your recomendation on the sample assets"; "Both later"): **the sample market data release**, written design first. **Decided in this release:** E32 commitments $85M and $30M; E33 untagged calls and repayments against untagged purchases first; E38 the WALT target as set at closing, compared less the time since; E55 the hold of a sold asset runs to the sale date; E40's four budget line labels and the load rules of `lib/sampleRefresh.js` built as recommended and shown in the release notes. **E44 answered ("Vacant from the end date") and NOT built here:** on the sample about 220 joint venture and separate account units and 5 of Model Fund I's have leases past their end with none after (rent rolls dated from the 2022 and 2023 purchases), so the rule turns most of two sample portfolios vacant until the sample carries renewals; it needs the rule in `lib/leaseHistory.js` (a unit with an ended lease and none after is vacant from the end date), sample renewals made by the builder, a load step and every occupancy pin moved. It is its own release right after this one (**1.3.3.5.2.1**). **The user, 12/4, on the rule:** "expired leases should be marked as vacant until the lease is renewed or the unit is rented to a new tenant"; **and on the sample:** "The sample data should show a mix of lease re-ups (60%), vacancies (10%), and new leases (30)." So of the sample units whose lease has ended: 60% carry a recorded renewal by the same tenant, 30% a recorded new lease to a new tenant (after a stretch of downtime), 10% are vacant from the end date. They are real lease records made by the builder from the asset's own unit, rent and market rent, never an assumption shown by the app. The rent roll labels such a lease "past its end date" meanwhile. **Dry powder with and without a capital record** (the user: "One figure, record first"): 1.3.3.5.3. **The part sale:** its own item, designed with the user. **The review round (12/4, nine reviewers: five walk-throughs and pictures and one test review on a cheaper model, the bug hunt, accounting and financial reviews on Opus; reports in `docs/review-1.3.3.5.2/round1/`)** found the sold asset's 15-day last year counted as a whole year on four pages, the asset waterfall on whole years, Track Record's last mark taken after the sale, the capital record's running columns against its card, and the rent roll's tiles counting leases not in force: fixed with proof R1 (29 checks, 18 failed before) and `tests/e2e/review13352.e2e.cjs` (open list R1 to R4). Everything else it found is on the open list (R5 to R13), with the owner decisions in R13. A second upgrade test (`tests/e2e/sampleUpgrade13352b.e2e.cjs`) compares every saved record of a firm from 1.3.3.5.1, upgraded, with a fresh one, reruns the version-35 steps to show nothing is added twice, and compares the user's loaded firm upgraded with a firm loaded by the buttons on this version. | Built 12/4 |
| 1.3.3.5.2.1 | **Ended leases, the sample's records of them, and the save brake (agreed 12/4: "expired leases should be marked as vacant until the lease is renewed or the unit is rented to a new tenant"; "The sample data should show a mix of lease re-ups (60%), vacancies (10%), and new leases (30)").** **Decided and built:** a lease ended with nothing recorded leaves the unit vacant from the day after its end, on every page that reads the rent roll today (`lib/leaseHistory.js` unitToday, inputsToday; the label "Vacant, lease ended (nothing recorded)"; a lease with no term never ends; a sold asset is read as of its sale date); the cash flow model is unchanged (its months after the end use the rollover assumptions; open list R21 asks the user whether to keep that). The sample's records (`lib/sampleEndedLeases.js`, version 36): each sample lease ended by 11/27/2026 gets a renewal, a new lease or a move-out, written with the Rent Roll's own functions, on the cycle R N R R N R R V R N from a fixed place per asset, at the unit's terms and the asset's market rent grown to the start (98% on a renewal); on Model Fund I three renewals, one new tenant and one move-out; held at 11/27/2026 so the documents written from the fund tie whenever it is loaded. R14: one function makes the sample plan on the finished asset on both paths (`lib/samplePlans.js` sampleFundPlanFor; the closing budget and plan are the model at closing, `inputsAtPurchase`; the plan's capital has no spent of its own). R19: the Screen sample deals start at 5.00% on a new firm. R17: the save brake and PT409 (earlier in the session before). **Documents:** the purchase documents stay the model at closing (`export_fund.cjs`, `more_docs.cjs`); Harbor Light's sale documents dated after its 10/30/2026 move-out are rewritten from the model as it is (broker value $10,100,000, list $10,400,000, offer $10,000,000; `lib/sampleTermChanges.json` "36" moves them on a firm that still holds the earlier sample values; `lib/sampleDocChanges.json` "36" replaces the four documents); the Yardi cash balances at 9/30/2026 regenerated. **Tests:** `tests/node/endedLeases133521.test.cjs` (28 checks, each fix seen to fail when taken out), the upgrade browser test reads what version 36 saves; the tests of the old rule restated with hand-worked counts. **Not in it:** the model treating an unrecorded ended lease as vacant (R21, the user's decision). | Built 12/4, in review |
| 1.3.3.5.3 | **Consistency and wording.** The consistency entries on the open list: one date format, one style for negatives, the upload control (mockup first). |
| 1.3.3.6 | *(was 1.3.3.5 until 12/4, when the testing overhaul took 1.3.3.5)* **Your firm's own logo** (follows the user's 12/3 request for a firm mark in the bar): an Admin uploads the firm's logo in Setup → Firm and it takes the place of the initials seal in the bar (and, to be agreed, on reports). Needs a database script for the user to run and a place to keep the file | Idea, not scoped **Also in this release (the user, 12/4, "for a future release"):** "change the font color in the test data firm name (Test Capital Partners LLC) to the same yellow color used in the logo." |
| 1.3.3.7 | *(was 1.3.3.6 until 12/4, when the testing overhaul took 1.3.3.5)* **Setup and Administration apart** (the user, 12/3, during 1.3.3: "The Setup Button has asset and portfolio level setup capabilities that most users will use. But people, roles, workflows, chat, and firm are adminstrator related functions. To discuss: should we have setup be one thing, and administration be another? Or will the administrative functions only show on users that have administrator access?"). Today: People, Workflows, Chat and Firm already show only to Admins; Setup and Roles show to everyone. Claude's view, given to the user: split them. **Setup** for everyone (assets, portfolios, where each upload is made); **Administration** as its own button shown only to Admins (People, Roles, Workflows, Chat, Firm with backups and problem reports), so Setup looks the same for every person and rarely used, higher-risk things (Restore from backup) are not beside everyday setup. **Agreed (the user, 12/3: "go with your suggestion"):** split them, with a read-only "What each role can do" link under Setup for people who are not Admins. Still to show in the mockup: the Administration button's place in the bar and in the phone menu. A mockup first, then built after 1.3.3 | Agreed 12/3; not built |
| 1.3.3.8 | **Valuation under Finance, and the Quarterly Valuation Committee Memo** (the user, 12/4, during 1.3.3.5.2: "create a Quarterly Valuation Committee Memo to approve all recommendations. Define content and layout when built. Also Move the Valuation tab Under Finance."). (1) The Valuation tab moves from Asset Management to Finance (`lib/tabs.js`; every link, manual section and test that names its place moves with it). (2) A memo each quarter that puts every asset's recommended value to the valuation committee for approval in one document. **Not scoped yet:** its content and layout are defined with the user when it is built (mockup first, at computer width), and so is what an approval does (who approves, whether the marks lock, how it shows on NAV and the reports). No coding before that. | Recorded 12/4, not scoped |
| 1.3.4 | *(one place earlier since 12/4, when Sales and marketing moved to last)* *(was 1.3.4 until the night of 12/3, when the phone release took 1.3.3)* **New firm setup and onboarding** (Developers only): a new firm with its data kept separate; first roles and permissions; new back-end accounts (Supabase, GitHub, Claude chat, Vercel) or links to the firm's own; outside data sources identified and linked; existing accounts and data loaded from a CSV or file, with a tie-out report after each load and a trial load that can be redone; a go-live checklist; a new **Administration** function with usage against license limits for every billable service; the separate test site and its own database (below). **Added 12/3 (the user: "ok. Do that"): History and Undo per record**, with a mockup first and probably a database script for the user to run; placed here so it is in before design partners load their own data. | Scoped, not built |
| 1.3.5 | *(one place earlier since 12/4, when Sales and marketing moved to last)* *(was 1.3.5 until the night of 12/3, when the phone release took 1.3.3)* **Brokers**: which broker and why on the Acquisition Underwriter (Asset Expertise, Market Coverage, Price), Active Leasing (Experience with Asset, Market Coverage, Price) and the Dispositions Underwriter (Acquisition Broker, Asset Expertise, Market Coverage, Price), several allowed; commissions and fees carried through every later step and into IC memos; a Broker Commissions tab in Finance, by broker or asset with totals and line items. With it: **underwriting at closing** (the final underwriting frozen when a deal closes, to view and export) | Scoped, not built |
| 1.3.6 | *(one place earlier since 12/4, when Sales and marketing moved to last)* *(was 1.3.6 until the night of 12/3, when the phone release took 1.3.3)* **Maintenance Requests** (the user, 12/3): a tab under Property Management listing every active maintenance item by asset; items typed in by the team, with an Excel upload first and a property manager's system (Yardi) later; sample data, a load step and a coverage line with it **Added 12/4 (the user, during 1.3.3.5.2): "Under Property Management, rename Property Condition to Maintenance Expenses. This section track maintenance or service related expenses incurred through the ownership period that was not a planned CapEx item in the Underwriting and asset business plan. We can define the specifics when we scope the item."** Scoped with this release because both are about maintenance on an owned asset: the rename (tab, links, manual, tests, sample data), and what the page tracks (expenses outside the planned capital budget; how it relates to the condition findings there today and to Maintenance Requests) is defined with the user first. Not scoped yet. | Agreed 12/3, to scope |
| 1.3.7 | *(one place earlier since 12/4, when Sales and marketing moved to last)* *(was 1.3.7 until the night of 12/3, when the phone release took 1.3.3)* **Capital Raising** (a new function): a pipeline of prospects with the fields the user listed on 12/3; a preliminary term sheet and, if it closes, a final one required; an IC memo to approve the investor; a summary of the active pipeline. With it, **fee scenarios** (decided 12/3): the asset management fee, acquisition fee, promote and its hurdle, placement fee, property management fees and construction fees; results: the investor's net IRR and multiple, GP Economics, Operator Economics, and the change against today's terms | To scope |
| 1.3.8 | *(one place earlier since 12/4, when Sales and marketing moved to last)* *(was 1.3.8 until the night of 12/3, when the phone release took 1.3.3)* **Treasury** (was 1.6; the scope in the 1.6 row stands, with the user's list of 12/3): cash by asset and portfolio from Yardi, MRI, Kyriba or a bank; payables and receivables; pulled cash reconciled to Yardi; total and unencumbered cash. Its own mockup and scoping first | Scoped, not built |
| 1.3.9 | *(one place earlier since 12/4, when Sales and marketing moved to last)* *(was 1.3.9 until the night of 12/3, when the phone release took 1.3.3)* **End-to-end test**, last: calculations and tie-out; saving and loading (two people at once); security, each firm's data apart, and the roles; every page against the template on a phone and a computer; the manual against the app; tests and unused code; the demo script and Chat's limits | Planned |
| 1.3.10 | *(was 1.3.4 until 12/4. The user: "should we move 1.3.4 to a later build given we'll still be introducing new functionality after the materials are created?" Claude: yes; a video and screenshots made earlier would show screens that the later releases change, so the materials are made last, from the tested v1.3. The storyline, words only, can be drafted earlier.)* *(was 1.3.3 until the night of 12/3, when the phone release took 1.3.3)* **Sales and marketing** (was 1.3.7; moved up 12/3, the user: "yes to all", so demos on the sample firm can start after 1.3.2): the storyline first, then the teaser video, the guided tour video and the run-of-show; a demo script for the sample firm with no data service figures; a one-page security answer; the lock on the site at the host and the public demo decision | To scope |
| To scope (idea, 12/4) | **Pipeline table card redesign** (the user, 12/4, not critical: "The table card in the pipeline tab isn't nice to look at or easy to use from a navigation perspective. The address under the deal isn't well designed, and it would be better if we fit all data in the visible window. Let's discuss and scope in a future release."). Scope, layout and release to agree with the user, with a mockup first (phone and computer). | Idea; not scoped |
| After 1.3.9 | **Testing with real users on their own data, for test purposes only** (the user, 12/3: "everything we're building through v1.3 is the beta version, meaning this is development only"; Claude's suggestion, the user: "agree"): (1) a separate test site with its own database, beside development and, later, production; (2) one firm, one walled-off space (1.3.4), proven by 1.3.9; (3) a short test agreement per firm: test use only, who can see the data, never in demos or samples, deleted on request or at the end; (4) start small, one portfolio or a handful of assets, with the tie-out report after each load; (5) a parallel run for one or two quarter-ends, the differences on one list; (6) one feedback channel, the "Report a problem" button, with roles from 1.3.1; (7) two or three firms, one at a time, the first conversion by hand; (8) a clear exit: on to production, or the data deleted with written confirmation. The data service's figures are removed before any tester sees the app | Agreed, to scope |
| After v1.3 | Simulation from history (real years drawn at random, back to 2008); other document kinds read inside the app, as customers ask; then 1.5, side letters and REIT tests, and 2.0 onward, below | Planned |
| 1.3 (as first scoped) | *Recast on 12/3 into 1.3.1 to 1.3.8 below; kept for the record.* **All workflow (rescoped by the user, 11/30).** Approvals, reminders and gating (phase V; the five scoping questions); the Acquisitions (26 steps) and Dispositions (25 steps) workflows; Leasing and Property Management workflows (the PM mockup awaits the user's mark-up, questions A–E); approval of an unbudgeted capital project; IC memo approval; the user access rule (incl. delinquency status and notes: the user's answer 6 on the 1.1.37 mockup). **OPEN DECISION at scoping (user, 11/30: "I need to decide if all workflow will be done within the application, or through workflow software, like Asana"):** in the app (screens and rules, as planned so far); through workflow software (tasks and approvals handed to it and their status read back: a server piece and that tool's access key; the workflows set up there); or a mix (gating in the app, assignment and reminders outside). Nothing is designed until it is answered. (The subtitle under Baywise, first asked for 1.3 on 12/1, is with the logo and the report header under "Next after 1.2.14") | Planned |
| 1.4 | *Moved to 2.0 (user, 12/1).* Demo firm; Yardi API connection | Moved to 2.0 |
| 1.5 | Construction Management (user, 11/25): capital project budgets, costs to date and change orders; schedules and milestones; contractor bids and contracts; draw requests and lien waivers; the status of each project underway. Imported from Yardi Construction Manager (extending the phase T job / invoice import) or entered and updated by hand. A new Construction Management button in the Functions row; its landing page lists every project underway, tied to its asset and, where it applies, its unit (decided 11/25; designed with the rest of 1.5). Builds on the existing construction jobs and invoices (lib/construction.js) | Planned |
| 1.6 (now 1.3.6) | **Treasury Management** (user, 11/25; its own release, not a patch; scoped, nothing coded). Finance → Treasury tabs (no new button; see Layout). **Fund and asset bank accounts only** (no firm/GP cash). **Generic by design:** one standard treasury format (accounts with external-ID slots per outside system; daily balances, transactions and forecast items, each row tagged with its source), filled by adapters (detect → parse → match accounts, confirmed once and remembered, as with the Yardi mapping). Built in 1.6: manual entry, CSV (column mapping), BAI2, CAMT.053 / MT940 and the Yardi cash report (these cover Kyriba file exports). Later: API adapters (Kyriba first; GTreasury, Trovata…) as Supabase Edge Functions holding the credentials, writing the same format, plus outbound forecast export; a Connections page shared with the 1.4 Yardi API pull. No money movement; no credentials in the browser or repo; last-4 account numbers only. New record type via supabase/*.sql for the user to run. **Sections:** (1) cash position: balance and as-of date, unrestricted vs. restricted, by asset, fund and portfolio; (2) bank concentration: cash by bank, $ and %, flag above **25%** at one bank (editable; also on the risk report); (3) above FDIC limits: uninsured cash, tested **per depositor entity per bank** ($250K), insured-deposit programs (IntraFi/ICS) marked covered; (4) cash yield: each account's effective rate (entered, or interest ÷ average balance), weighted by asset / fund / portfolio vs. a benchmark (3-month T-bill); (5) cash drag: excess cash (above the minimum, excluding restricted) × (return − cash yield), in $ and bp, against **both the fund's target IRR and its actual IRR**; (6) debt link: each loan's required accounts at the lender (deposit, lockbox, DACA), flagged when held elsewhere; (7) **Lender Cash Sweep** (name chosen to avoid confusion with bank insured sweeps): per loan none / springing / active, trigger date, failed covenant (DSCR, debt yield…), amount swept this quarter and to date, cure test; swept accounts flagged on Treasury, the risk report and Portfolio Debt; swept cash is not distributable; (8) forecast **by quarter, rolling four quarters**: opening cash, inflows, outflows, closing vs. minimum, shortfalls flagged. **Minimum cash is firm policy, not a loan covenant** (user, 11/25: asset loans test DSCR / NOI / debt yield, not a cash balance). Lender reserves (tax and insurance escrow, replacement, TI/LC, interest) are shown as restricted cash; a guarantor's minimum liquidity / net worth covenant, where the fund is the guarantor, is tracked on the debt link. **Minimum cash (decided 11/25) = 3 months of planned expenses (firm policy: operating expenses, debt service, planned capex and the lender's monthly reserve deposits) + lender-required reserves**, tested against total cash including the reserve accounts (so reserves aren't counted twice): operating cash must cover 3 months, and each reserve must be funded to its required level; Treasury shows the two parts separately. The months are a setting labelled as firm policy. Distribution Analysis uses the same rule from 1.6 on (today 3 months of opex per asset, 6 months per fund). **Loan setup (Debt tab) gains:** required reserves, one row each (type, funded at closing, monthly deposit, cap, held at lender escrow or a borrower account, release conditions), and the guarantor (name, entity type fund / sponsor / individual, guaranty type nonrecourse carve-out / completion / payment / partial recourse, minimum net worth and liquidity covenants and test frequency; a fund that is guarantor is tested against its own cash and flagged when close). The loan agreement reader fills these (reviewed before applying), replacing today's free-text "Reserves and holdbacks"; the existing TI reserve (holdback) becomes one reserve row. **Layout (decided 11/25):** no new Functions button; Treasury goes **inside Finance**, which becomes the CFO's area, Treasury tabs first: Finance → **Treasury** (one page of sections: cash position, bank concentration, above FDIC limits, cash yield and cash drag, Lender Cash Sweep, accounts required at the lender) · **Bank Accounts** (register, imports, account matching, later connections) · **Cash Forecast** (four rolling quarters vs. the minimum) · GP Economics · Sponsor Economics · Firm Economics. Distribution Analysis stays in Portfolio Management but reads balances from Treasury (its cash entry and Yardi upload move to Bank Accounts, so cash is entered once); Portfolio Debt gets Lender Cash Sweep and guarantor-liquidity flags linking to Treasury; the risk report gets the concentration, FDIC and sweep flags; the **Dashboard alerts on Lender Cash Sweeps** (decided 11/25). **Also in 1.6 (decided 11/25):** (a) fund liquidity view: cash + subscription line availability + uncalled capital vs. the next four quarters' needs (capex, TI, loan paydowns at maturity, fund expenses); (b) subscription line availability: drawn, room left, borrowing base (eligible LP commitments), LPA limits (% of commitments, days to repay), maturity; (c) earnings credit rate (ECR) per account, counted in cash yield and cash drag; (d) tenant security deposits as restricted cash, flagged where a state requires a separate account or interest to the tenant; (e) lender compliance calendar: covenant test dates, compliance certificates and required financial statements, with due dates; (f) bank health: a rating or watch flag per bank, shown with concentration. **Later (not 1.6):** account signers and dual approval, capital call / distribution notice status (1.2 Workflow; LP side 1.3); monthly bank reconciliation status (possible 1.6.x patch); investing idle cash (later patch). **Currency:** all funds are US-only for now, but future funds may be offshore: accounts carry a currency (default USD) and deposit insurance is a per-country rule (FDIC $250K for the US) rather than hard-coded, so non-US funds can be added later without a redesign; no FX conversion in 1.6. Sample accounts, balances and a forecast for Model Fund I. Starts with a mockup | Planned |
| 1.x | **Side letters and REIT tests, the last release of v1** (user, 12/1; first listed 11/27; release number set at scoping): side letter terms and obligations by investor; REIT income and asset tests where a fund uses that structure. **Placeholder for a later patch:** how side letters change the waterfall and fees, including most-favoured-nation (MFN) clauses that pass one investor's terms to others | Planned, to scope |
| 2.0 | **Access control and client onboarding** (ideas for scoping, user 11/27; nothing coded; user, 12/1: new client setup and onboarding are scoped then, and how the app serves more than one company is decided then; also from 1.4 since 12/1: the demo firm and the Yardi API connection): once multi-firm exists, tools for new client onboarding and loading existing data; sign-in through SSO (Microsoft, Google, Okta or another method the firm chooses) and roles for what each person may see and do (by fund, function or asset). First, because every later step depends on who may see what | Idea, to scope |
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

