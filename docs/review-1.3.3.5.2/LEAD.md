# 1.3.3.5.2: what the lead still has to do (written 12/4, end of the session that released 1.3.3.5.1)

State: branch `claude/sample-13352`, draft pull request #203. It holds the five fix agents' work (reports A to E in
this folder) and the released 1.3.3.5.1 merged in. Nothing below is done. Tests fail here until it is.

## Decisions asked of the user, not yet answered (recommendation in brackets)
1. E44: a lease past its end date with no new lease [count the unit occupied, flag it "expired, holding over" until marked vacant].
2. D1: which value a sample sale is priced on; the app holds two for one asset (valuation $13.28M, Sell/Hold $16.55M) [bring them to one value in the sample market data release; leave prices until then].
3. E55: the hold of a sold asset [the year the sale fell in, last year pro rata to the sale date; this is what agent B built].
4. The part sale of an asset: seven questions in B.md [take it out of 1.3.3.5.2; design it with the user as its own item; E68 goes with it].
5. E40's four new budget line labels and agent E's load rules (E.md "Rules E chose") [accept as built, show them in the release notes].
6. "Uncommitted capital" against "Dry powder at IP end" differ by mode (A.md): needs one rule.

## Decided by the user on 12/4
- E32: sample commitments $85M (joint venture) and $30M (separate account); regenerate the sample agreements.
- E33: a repayment entered is taken off the untagged cover first.
- E38: the WALT target stays as set at closing; compared less the time since closing, never below 0.
- E42 (cost basis = capital actually paid): its own item after 1.3.3.5.2, with model validation (open list MV1).
- The sample market data rebuild: its own release after 1.3.3.5.2, written design to the user first.

## Integration (in this order)
1. `lib/samplePortfolio.js`: SAMPLE_DATA_VERSION 35, and every pin (E.md lists them).
2. `app/page.jsx` wiring from C.md (portfolioAssets, assetCountText, the props) and the `exitCapStart` prop on QuickUnderwrite (E.md).
3. Load steps at version 35 in `syncSampleDataNow` (agent E's are in; add the rest inside `withDocs`, above the `firstPass` line, each on the asset as it is now):
   - sample assets: `withSampleTermChanges(inp, d.id, { fromVersion })` (key "35"), `refreshSamplePlan(inp, samplePlanFor(...))`, `withSampleVacantSince(inp)`, then `withSampleWithdrawnSale(inp, d.id, { valuations })` last;
   - venture assets: `refreshSampleClosedSale`, `withSampleSoldAsClosed`, `refreshSamplePlan(v, sampleVenturePlan(...))`;
   - funds: `withSampleCapitalRecord(terms, deals, { todayISO })` at 35, in `handleLoadTest` after the test deals are added and wherever test deals are removed; `refreshSampleFundRecords` at 35 (the stored issued report and Portfolio Impact scenario hold old figures).
4. E32: commitments, the sample agreements under `docs/sample-deal-docs/ventures`, pins in `ventures1126` and `sampleSync.e2e`.
5. E38 readers (`lib/home.js` ~486, `lib/assetReport.js` ~84), E50 rest and E52 wording (A.md), A14 (`lib/navHome.js`, C.md), `components/CapitalActivity.jsx` passes `{ purchases }`, E51 wording.
6. Tests: fix the control in `tests/node/figures13351/H2.cjs` (it pins the E35 fault); a runner `tests/node/investigated13352.test.cjs` for `tests/node/figures13352` with pinned counts; take the two S8 entries off KNOWN in `tests/e2e/controls1335.e2e.cjs`; the saved-data checks listed in E.md, D.md and B.md in `tests/e2e/sampleSync*.e2e.cjs`; `E32.cjs`, `E2b.cjs`, `E59.cjs` pass once their items are in (E2b needs 2025 and 2026 rows in `docs/sample-benchmarks/*.csv`).
7. New findings in the reports that are not fixed go on `docs/OPEN_LIST.md` with a release (B.md and C.md "New findings"; E66, E67, E68).
8. Version files, manual (E38, E40, E44, E49, E53, E55, E61 wording; "What's in 1.3.3.5.2"; section 3 counted from the session record: the five fix agents belong to this release), plan, README.
9. Before asking to merge (state the cost and the model for each first; reviews on cheaper models): walk-throughs with only the manual, bug hunt, test review, the accounting review, the picture pass and consistency pass; the whole node and browser suite on a fresh build; then push.

The user's OK to merge 1.3.3.5.2 "when ready, presuming there are no decisions you need my input on" was given on 12/4; the decisions above are needed first.
