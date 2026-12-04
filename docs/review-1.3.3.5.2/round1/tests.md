# Test review, release 1.3.3.5.2 (reviewer "tests")

Method: read all 39 proofs in tests/node/figures13352, the three upgrade files, and every changed expectation
(`git diff origin/main...HEAD`). I ran all 39 proofs once: every one exits 0 and makes exactly its pinned count
(641 checks). I did not edit lib/ and did not run the suites. "Would it fail if reverted" is by reading the code.

## Weak or missing checks, most likely to hide a real defect first

### T1. "A second open saves nothing" does not test idempotency of the load steps (tests/e2e/sampleUpgrade13352.e2e.cjs, sections 2, 4, 6)
`UP.load` is given rows whose fund is already at `sampleDataVersion` 35. In app/page.jsx every step is under
`load35 = fromVersion < 35`, so on that second open no 35 step runs at all. The zero is the version gate, not the
steps. A step that appends twice (capital record rows, `addSampleUnderwritings` when `pipelineAdded35`,
`withSampleWorkflows`, lease links, the withdrawn sale) would pass. The wait is also fixed: `quiet(0)` stops after 20 s
plus 8 s of silence, so a slow doc load that has not saved yet at 20 s reads as "nothing saved".
Smallest check: after the first upgrade, set `fund/Model Fund I`.data.sampleDataVersion back to 34 (and
`sampleDocsRemovedFor` to 34) in the saved rows, open again, and assert `saves === 0` and that the rows are deep-equal
(NOISE-filtered) to the first result.

### T2. The firm as the user holds it (pressed "Load Model Fund I" at 1.3.3.5.1) is not compared with a fresh firm (same file, section 6)
The only diff against a fresh firm (section 1) is for the plain 34 firm, which has no plans. The loaded fixture
(firm-at-1.3.3.5.1-loaded) goes through a different path (`refreshSamplePlan`, `refreshSampleActuals{addMissing}`,
`withSampleVacantSince`, `withSampleTermChanges`, `withSampleSaleStartMoved`), and section 6 only asserts the capital
entries, that actuals and prospect counts are UNCHANGED, and that submarkets are not doubled. Nothing checks that its
stale plan was rebuilt. The fixture holds exactly the stale values: Airport Flex Park WALT target 0.8 (E38), milestones
"Renew unit 001/002/003" `done` with no lease signed (E43), budget lines with no fee line (E40/C11). None of the
version 35 plan, WALT, milestone, budget or unit changes is asserted on what is saved for the user's real firm.
Smallest check: build the "pressed" firm fresh (make.cjs `MAKE_PRESS=1` on this build, or run the 35 button path), and
run the same `UP.diff` with NOISE/LEFTOVER against the upgraded loaded firm for `deal/sample-*`, `fund/*`, `valuation/*`.
At minimum assert on `deal/sample-deal-1` in the saved loaded firm: the WALT KPI target equals the rent roll's WALT at
the 1/30/2026 closing (about 1.6), no leasing milestone is `done` without a lease on its unit, and the budget years
carry the fee line.

### T3. The upgrade diff looks at three record kinds only (same file, `keys` regex `^(deal/sample-|fund/|valuation/)`)
`settings/main` is never diffed between upgraded and fresh, and `saved_deal/*` (the test scenario) not at all. What
version 35 writes there is checked only by counts or not at all:
- S7 NOI growth series in `comps.market.services` (not checked saved; node S7 + a source regex only);
- E2b vintage rows in `comps.benchmarks` (not checked saved);
- the workflows for the three added pipeline deals (`pipelineAdded35`, withSampleWorkflows): not checked;
- pipeline rows/underwritings: "3 rows each with an underwriting" only; market: "9 submarkets, 72 stats" only.
Smallest check: diff `settings/main` data (minus noise) of upgraded vs fresh, and assert on the upgraded firm
`services.series.noiGrowth` exists, benchmarks have vintage 2025 and 2026 rows, and
`workflows.runs` has a run for each `sample-pl-*` row.

### T4. Lease links and sample documents (E45, A15/A16) are not checked on what is saved
`sampleLeaseLinks` is applied through `updateLease` (PATCH to lease_documents) and new leases are created with
`unitIds`. tests/e2e/sampleSync.e2e.cjs mocks `/lease_documents` for GET/POST/DELETE only: there is no PATCH handler and no
check of `unit_ids` on the saved lease rows; `grep unit_ids tests/e2e/sampleSync.e2e.cjs` finds nothing. The upgrade test
mocks these tables to empty and counts only `save_records`. E45 therefore has a node proof and nothing in a browser:
the AGENTS.md rule ("everything a load adds is checked in the browser tests of the load, on what is saved").
Smallest check: in sampleSync.e2e add a PATCH branch that applies `unit_ids` to the row, seed `old-lease` with
`unit_ids: []`, and assert that the 9 sample lease rows each carry exactly one unit id whose rent-roll tenant equals the
lease tenant, while `my-lease` keeps `[]`.

### T5. Screen-only changes with no browser check (only a source-text regex in a proof, or nothing)
Each of these could be reverted or broken in the component and every test would still pass:
- Closing Calendar List/Month "Done" mark and the deal name line (`cal-list-done`, `data-done`, `cal-event-deal`): E63 proof tests that the event carries `done` and greps the JSX. No e2e.
- Portfolio Impact: `impact-overcommitted`, `impact-base-note`, "underwritten in ..." label, the "−$12.02M" sign: E58 greps the JSX only.
- Plan vs. actual: `plan-years-note`, and the E51 "forecast is the model alone" wording: E51 says "NOT here (screen)". No test anywhere.
- Business Plan page: WALT row and `plan-walt-how` text (E38 greps `waltVsPlan(` in two files only).
- Rent Roll `rr-ended-note` ("incl. N past their end date", new in this release, E44's interim): no test. Note E44 is still on the open list for 1.3.3.5.2.1 and this label is not listed under 1.3.3.5.2.
- Sell/Hold `sh-net-above-gross` explanation (E61): no test.
- Track Record `sold-irr` "n/m" under a year (screen): the node tests cover `underOneYear`; no e2e reads the cell.
- Documents.jsx heading through `docDisplayName` (A15): node proof tests library rows only; no browser check that the tag is gone on the page.
- Reports.jsx: "LP NAV n/m", "Gross IRR n/m", the limits `todayISO={r.qEnd}` (leverage as of the quarter end) and the quarter list (E48 greps `reportQuarters(`): no e2e.
- Pipeline.jsx stage change keeping a typed probability (E63): grep only; the phone "Move" button is not exercised.
- StressTest.jsx base DSCR column, `data-tone`, "-0.0" (E53): grep only (`data-tone` appears in no test).
- Debt tab LTC wording, `debt-fold-figures` line (answerfirst1232 covers this one exactly: sound), DealInputs rate-by-year table (E46: grep of a constant expression, no value read).
- SideMenu "1 asset" singular badge: covered only if fullFirm walks a one-asset portfolio.
Smallest check: one e2e on the full firm (tests/e2e/fullFirm.cjs) per screen above reading the printed text against the hand
figure the proof already worked (the proofs hold the numbers).

### T6. No proof for several fixed-table entries
OPEN_LIST "Fixed in 1.3.3.5.2" lists E52 (GP Partners Unfunded, "No agreement yet"), A14 ("(pipeline deal)"), E8 (by
year, with E49), A7 (issued line "LP NAV n/m") and W13 (partly). There is no proof or test for:
- E52. The only change is a one-line "No agreement yet / Agreement checked ... / Agreement to check" text in
  components/GpPartners.jsx; the "Unfunded $3.01M" figure has no assertion anywhere (grep "Unfunded" finds only the phone-card header test). Smallest check: GP Partners on All portfolios, unfunded = committed less invested by hand ($16.50M less $13.49M), and a partner with a checked agreement and no capital reads "Agreement checked; no capital in the portfolios shown".
- A14. No test contains "(pipeline deal)".

### T7. Check that cannot fail in the changed e2e (loosened)
- tests/e2e/calendar122.e2e.cjs: the IRR regex now accepts `n/m` and `(x%)`; the expected list `want` is built with the same rule (`o.irr == null ? "n/m"`), and nothing requires a single numeric IRR. If every offer became "n/m" the test still passes (and the old purpose, "each offer shows its IRR", is gone). The node test (calendar122.test.cjs) does add a over-a-year case, which compensates; but the browser check should assert at least one numeric IRR on a closing a year out, or one "n/m" on this sale (it is known to be under a year).
- tests/e2e/figures13351.e2e.cjs: the credit-line band widened from `< 2.6` to `< 3.0` above the purchase draws; the "not yet in capital activity" foots-check was replaced by "text absent" (correct for the new rule, but it can no longer detect a missing purchase other than by the text).
- tests/node/phaseI.test.cjs: variance rows count is now `ra.rows.length + 1`: it compares the function's output with itself. The second clause (every always-shown line is present) is the real check.
- tests/node/ventures1128.test.cjs: "only the asset behind plan has late milestones (others 0)" became "has the most": other assets may now have late milestones. The added exact rule check (done exactly when a lease was signed since purchase) restates the code's own rule; fine, but the sample story is weaker.
- tests/node/ventures1126.test.cjs: hold test reads `(d.inputs.uwBaseline?.inputs ?? d.inputs).holdPeriodYears`; the cm-fee check multiplies by `y.partYear`, the function's own output (partYear is separately pinned to 15 days, so only the factor is circular).
- tests/node/comps1217, data1214 (`fromVersion < (30|35)`, `(29|30|35)`): the widened regex still accepts the OLD line, so removing the version 35 run would not fail them. Only S7.cjs pins `fromVersion < 35` exactly.
- tests/e2e/answerfirst1238: `assets?` now accepts "1 assets" (the plural error the new fullFirm rule exists to catch).
- tests/node/portfoliostress1334: REPLAY_2009 "11.6" became "3.2": a pin read off the output; the direction is proved by E21 (sound), the number is a regression pin only.
Not loosened and fine: tests/e2e/controls1335 (two KNOWN entries removed; the control walker still ticks the box and requires the list to change, so removal is earned by S8), phasePicker (stricter), samplePlans (stricter, names the two late milestones), sampleSync/sampleSyncRecords (version 35, 9 sample + 3 test draws, screening docs; counts derived from the saved data), phaseY 42 to 54 rows (9 vintages x 2 x 3 by hand), data1214 (6 items), phaseN (new figure worked by hand: the $25M untagged is taken off the purchases), phaseP/calendar122.node/release129 (a held-over-a-year case was added beside every n/m expectation).

### T8. Proofs that are partly circular or stale (none fully tautological)
- E31/E34/E35/E30: the line, called and dry powder are checked against figures built from `autoActivity` and `fundLpEvents` output (the model's own dated expense draws). Purchases and commitments are independent (assets' `irrFlows[0]`), so a wrong expense total in the model would pass. E35's `atQuarterEnd`/`expenseDraws > 1000` are controls only.
- E34 first two checks (`s.dryPowder` vs `c.dryPowderToday`) are two entry points to one function (`fundCapitalFrom`); the third (`commitments - called - line - untagged`) restates it with the function's own `untaggedAmount`. The independent figures are in E33 (hand-worked $49.43M / $30.57M cases): sound. The "no file works dry powder from commitments" source scan is a good guard.
- E36 first check is `end === "2027-10-04" || shown === 10`: the `||` lets one half pass alone. The following loops (28 days; 365 days x 5 figures x 3 dates) are strict, so the file is sound.
- D16: `handCand` uses `DC.planExit` (the function whose list it checks); count equals count of the same predicate. The tax budget half is worked month by month by hand (sound).
- D26b: `offers.every(o => o.buyerType === DA.buyerTypeOf(o.buyer))` is circular; the literal cases above it and the 3-different-types check are not.
- E32: the header still says "OPEN ... This proof FAILS until the sample commitments ... are changed". It now passes (6 checks, confirmed). Stale comment; OPEN_LIST says E32b (the separate account's later calls) is still true, but the proof covers only called-to-date and over-life against commitments and passes on the SMA, so E32b has no failing proof (nothing in "Not fixed" can fail).
- E48 control asserts the OLD behaviour of `buildQuarterlyReport` (`stale.qEnd === lastQ`) and would break if that function were corrected; it is a "finding reproduced" control that pins a defect in the library, not in the list.
- E39 re-implements `handleOpenSnapshot` inside the test (`openIt`); app/page.jsx is never run, so "opening a snapshot changes nothing" is proved for the library rule and by `portfolioDeals` greps only.
- E55/E55b/E55c, E49, E33, E38, E43, E46, E47, E53 (base DSCR by hand), E56, E57, E41, E45, E50, E21, E2b (vintage by hand), S7 (mean of ten yearly rows by hand), B3b: expected values are worked independently (hand arithmetic, bisection IRR, day shares, rent-roll sums); each would fail if its fix in lib/ were reverted (the pre-fix value is named in the file).

### T9. NOISE and LEFTOVER filters (sampleUpgrade13352 / upgradeFirm.cjs)
- NOISE is applied to the path after removing " (only in ...)" and "[length ...]", so a key present in only one firm is hidden if its name ends in `id`, `at`, `dealId`, `createdAt`, `savedAt`, `addedAt`, ...: a missing `id`/`createdAt` on a record is not reported. `createdAt` of the three sample sales is checked separately (day only); the withdrawn sale's start date is not asserted in the browser test.
- `.id`/`.dealId` anywhere is ignored, including ids that other records point to (capital record purpose `acq:<id>` is a value, so still compared; unit ids are not).
- LEFTOVER hides `quick.forwardCurve` (any difference), top-level `quick` present only in the upgraded firm, and `sampleDocsRemovedFor`. The comment says "a rule of the load", with no named reason per entry; if the upgraded deals hold an old screening copy (`quick`), its figures (exit cap, growth) are never compared with the fresh firm's: this is exactly the field that B3b/S7 changed defaults for. Suggest asserting `quick` is absent or equal for the nine sample deals, or listing why.
- Numbers compare to 0.005 absolute, fine for dollars, and arrays by index.

### T10. Consistency rule in tests/e2e/fullFirm.cjs `scanPage` (count of one in the plural)
Regex: `(^|[^0-9.,$])1 (assets|units|deals|leases|tenants|documents|offers|sales|portfolios|loans|comps|rows|items|months|years|quarters|days)(?![a-z])`, on `document.body.innerText`.
- Misses: plurals not in the list ("1 snapshots", "1 underwritings", "1 prospects", "1 milestones", "1 partners", "1 entries", "1 files", "1 jobs", "1 projects", "1 checks", "1 flags", "1 tiers"); a word between ("1 other assets", "1 pipeline underwritings" if a phrase has two words); "(s)"; the zero/many wrong way ("2 asset"); text only in `title`/`aria-label`/input values (innerText skips them); a hidden/collapsed fold (not rendered). Only five findings are returned per page (`slice(0,5)` after de-duplication).
- False alarms: "-1 days"/"−1 months" (a negative variance is preceded by `-`, not excluded); "Year 1 months free", "Tier 1 items", "Building 1 units"-style labels (lowercase unit after a label number); a literal "1 days" inside a user's typed note on a sample record. No such text was found in this release's pages (I did not run it), but the rule is not seen failing on a real page in the repository history other than the walk that found "1 assets" (W13).
- Not seen to fail: nothing in tests/node asserts the regex on a known-bad string. Smallest check: a node test that runs the same regex on "1 assets", "1 of the 1 loans", "11 assets", "0.1 years", "$1 rows", "1 asset" (hits 2 of the 6).

## What I found sound
- tests/node/investigated13352.test.cjs: file list and per-proof check counts are pinned, so a deleted or silently skipped check fails; `ok(false)` fallbacks for missing functions (`typeof ... === "function"`) mean a reverted function fails rather than skips. All 39 proofs run green now.
- Hand-worked expected values: E33 (the $49.43M / $50.57M / $30.57M cases), E55 (bisection IRR, whole-year plus part-year cash, five sale dates), E49 (days split of hold years; second method by "earned to date"), E38 (WALT at closing by rent weight, 4.0 less 2.0), E36 (365 purchase days x 5 x 3), E40 (cash flow = NOI + lines below, from the Cash Flow page's own lines), E41, E43 (rent roll leases signed), E46 (LTC both ways, year-2 rate), E47 (running balance of the capital table), E56 ($214/SF), E57 (general vacancy from its definition), E60 (let SF over rent roll SF), E53, S7 (mean of ten file rows), B3b.
- sampleUpgrade13352: section 2 builds a bare firm and checks plans with the number of actuals months counted from dates ("fullMonths"), commitments $80M to $85M / $30M, the capital record as one draw per owned asset (ids and dates compared with a fresh firm), the person's own work kept (commitments $90M, own sale, changed reason, own capital record), and three firms (plain, bare, loaded) each opened twice. The fixtures come with a documented maker script that refuses to write unless the load reached the target version.
- Page-against-page ties in E30/E34/E47/E51 (Portfolio Summary, Portfolio Return, Pipeline report, Portfolio Impact, NAV, cash flows, Distribution) are on the full firm.
- The pinned PASS counts, the "control: finding reproduced" lines in most proofs (E39, E58, E59, E31/E51 "held" record) show the check failing on the old behaviour before it is trusted.

## Not done
I did not run the browser suites, so I cannot say whether the scanPage rule fires on any current page, nor whether T1 would in fact fail the current build when the version is reset. The fixtures were not opened beyond reading their record kinds and the loaded firm's stale plan values (WALT 0.8, three leasing milestones `done`, budget line list without a fee line).
