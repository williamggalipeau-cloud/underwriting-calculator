# Agent A (capital and fund figures) report, summary for integration

FIXED with proofs in tests/node/figures13352: E33 (lib/capitalActivity.js dryPowderOf, isUntagged, untaggedCover,
untaggedPurchases; repayments entered are taken off the untagged cover first unless matched by a call tagged "Sub line
repayment": one `return` line in untaggedCover to go literal), E34 (lib/fundImpact.js dryPowderToday; fundCapital is a
wrapper over fundCapitalFrom in lib/fundPlan.js; MF $57.958M, JV -$2.910M on Pipeline report, Summary, Return), E35
(expenseDrawsOn in lib/fundFlows.js; line $42.042M with or without record), E30, E31 in lib
(lib/sampleFundData.js sampleCapitalRows covers sample-deal- and test- assets; withSampleCapitalRecord(terms, deals,
{ todayISO }) is the load step: only sca- rows), E47 (lineWithExpensesAt; edits in lib/valuations.js lineBalance and
lib/distributions.js; $32.697M at 9/30/2026 on all three), E50 part (lib/quarterlyReport.js MIN_IRR_YEARS,
returns.irrNote; PDF not run), E51 on the sample.

NOT FIXED:
- E32: needs decision. JV $82.91M called on $80M; SMA $28.15M on $25M (purchase alone above commitment). Options:
  raise commitments to $85M / $30M (regenerate sample agreements in docs/sample-deal-docs/ventures, pins in
  ventures1126 and sampleSync.e2e, load step) or shrink assets. E32.cjs has 4 FAIL until decided.
- E52: follows from E32; wording in components/GpPartners.jsx:155 should print "No agreement yet" only when
  r.agreements.checked + r.agreements.toCheck === 0.
- E50 rest in components/Reports.jsx: Gross IRR "—" should be "n/m" when r.returns.irrNote (~317); LP NAV "$0"
  should print "n/m" when r.returns.note; <FundLimits> (~349) needs todayISO={r.qEnd} (60.31% today vs 59.59% at 9/30).
- E51 wording: components/FundPlan.jsx should say the forecast is the model alone.

Lead to do:
- tests/node/figures13351/H2.cjs control pins the E35 fault (a.lineToday === purchases): allow fund expenses on line.
- Load steps: withSampleCapitalRecord in handleLoadTest after test deals are added, wherever test deals are removed,
  and once at the new sample version; refreshSampleFundRecords at the new version (stored sample issued report and
  Portfolio Impact scenario hold old figures).
- A runner for tests/node/figures13352 (like investigated13351).
- components/CapitalActivity.jsx: pass { purchases } to withRunningTotals so the running dry powder matches the card.
- Tests updated by A: phaseN.test.cjs, chat1210.test.cjs.
- Failing not from A: review1131, screenTieOut1133 (sold JV asset still in valuation after its sale: probably agent
  B's work in progress); pipeline1135 and ventures1128 not rerun.

New findings: "Uncommitted capital" and "Dry powder at IP end" differ by mode ($57.96M/$57.96M with record,
$60.29M/$54.40M without): needs a rule. lib/tiFunding.js:84-87 sub line room from purchases' line only.
lib/chatTools.js does not pass irrNote. Sample pipeline has the JV under contract for $52.5M while over its commitments.
