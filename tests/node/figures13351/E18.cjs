// E18 (the user, 12/4): the portfolio stress test's "Lowest DSCR" reads the hold year today falls in, as the loans
// table does, not year 1 after year 1 is over. Expected by hand: that year's NOI / that year's debt service.
const { lib, ok, done, sampleDeals } = require("../bughunt1335/_h.cjs");
const P = lib("stressPortfolio"), C = lib("calculations");
const deals = sampleDeals();
const d = deals[0], acq = d.inputs.acquisitionDate;
const inYear3 = new Date(Date.parse(acq + "T00:00:00Z") + (2 * 365.25 + 60) * 86400000).toISOString().slice(0, 10); // two years and two months after purchase
const u = C.underwrite(d.inputs), y1 = u.annualCashFlows[0], y3 = u.annualCashFlows[2];
const hand1 = y1.noi / y1.debtService, hand3 = y3.noi / y3.debtService;
const z = P.ZERO_FACTORS;
const s0 = P.stressedDeal(d, z), s3 = P.stressedDeal(d, z, inYear3);
ok(Math.abs(s0.stressedMetrics.dscr - hand1) < 1e-9 && s0.stressedMetrics.dscrYear === 1, `with no date, year 1: ${hand1.toFixed(2)}x by hand (got ${s0.stressedMetrics.dscr.toFixed(2)}x)`);
ok(Math.abs(s3.stressedMetrics.dscr - hand3) < 1e-9 && s3.stressedMetrics.dscrYear === 3, `on ${inYear3} (hold year 3): ${hand3.toFixed(2)}x by hand (got ${s3.stressedMetrics.dscr.toFixed(2)}x, year ${s3.stressedMetrics.dscrYear})`);
ok(Math.abs(hand3 - hand1) > 0.01, `the two years differ on this asset (${hand1.toFixed(2)}x and ${hand3.toFixed(2)}x), so the check can tell them apart`);
const late = P.stressedDeal(d, z, "2099-01-01");
ok(late.stressedMetrics.dscrYear === u.annualCashFlows.length, "after the hold, the last year of the hold");
const sum = P.portfolioStress(deals, () => z, null, inYear3);
ok(sum.rows.find((r) => r.id === d.id).dscrYear === 3 && sum.lowestDscr.dscr === Math.min(...sum.rows.map((r) => r.dscr).filter(Number.isFinite)), "the portfolio's lowest DSCR is the lowest of the assets' current-year figures");
done();
