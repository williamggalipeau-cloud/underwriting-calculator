# Agent E (sample load, market data) report, summary for integration

NOT BUILT: sample assets taking rent, growth, cap rates, comps from the firm's uploaded market data. Needs an agreed
design (which fields move, how a version-34 firm is moved, whether sample documents are rewritten at load). An upload
keeps only the markets matched at upload time.

FIXED (node proofs only, no browser): S1 (lib/sampleRefresh.js withSampleLoadAssets/Market/Pipeline, wired in
app/page.jsx syncSampleDataNow under fromVersion < 35), S7 (NOI growth series in lib/sampleDataService.js), B3b half
(exitCapStart in lib/dealDefaults.js; QuickUnderwrite must take prop exitCapStart and show
`{exitCapStart && Number(inputs.exitCapPct) === exitCapStart.pct && <p className="col-span-2 text-xs text-gray-500" data-testid="exit-cap-source">Exit cap rate: {exitCapStart.note}</p>}`
beside the noi-growth-source line), E21 (made-up 2008-2011 downturn; portfoliostress1334 2009 replay 11.6 -> 3.2),
C1, D16 taxes.

NOT FIXED: E2b (needs 2025/2026 rows in docs/sample-benchmarks/*.csv, then scripts/sample-benchmarks/make_benchmarks.cjs;
load step withSampleVintageRows is ready; tests/node/figures13352/E2b.cjs has 4 fails until then), B23 (no pipeline
documents in lib/sampleDocs.js; pipeline rows have no submarket field).

Rules E chose (to confirm): marks added only when the firm holds no valuation on any sample asset; pipeline deals only
when it holds none of the three; submarkets only when it holds no sample submarket; a firm with its own data service
file gets no made-up service, sample submarkets matched to its markets by name.
Gap: a firm at version 17-34 that never pressed the button gets no credit screening on the new prospects.

Lead to do: SAMPLE_DATA_VERSION 35 (+ pins in data1220, delinquency1137, facts1117, loan1221, setup131, ventures1128,
sampleSync.e2e.cjs:195, sampleSyncRecords.e2e.cjs:167). e2e that may hold moved figures: backtest1218,
portfoliostress1334, any test starting a new deal on a firm with the sample service (start now ~3.5% growth and market
cap, not 3% and 4%). fullFirm.cjs could open without pressing the button.

sampleSync e2e must check on what is saved: (1) nine assets each one plan revision by "Sample data (fictional)" with
actuals and submarketId sample-sm-*; (2) photos, floor plan, sales comps, rent comps, lender; (3) TI jobs; (4) a
fixture asset with a rent roll gets sample-lp- prospects, leasing manager, vacant-since; (5) 9 submarkets, 72
statistics, service file once, noiGrowth series, 2009-Q4 cap above 2007-Q4; (6) sample marks with appraisal source;
(7) fixture with no sample-pl-*: all three arrive with sample-uw- underwriting at 5.00% and a workflow; with one held,
the others do not; (8) an asset with its own plan/prospect/submarket/valuation is identical after; (9) second open
saves nothing; (10) a buildSampleFund firm at 34: unchanged except the service file; (11) research quotes submarket
figures on a version-0 firm; (12) Property Management taxes show a budget; both source notes on a new deal.

Files changed in s2: app/page.jsx, lib/sampleRefresh.js, lib/sampleDataService.js, lib/dealDefaults.js, tests
data1214, comps1217, portfoliostress1334, pipeline1135, setup131, proofs figures13352/{S1,S7,B3b,E21,E2b,D16}.cjs.
