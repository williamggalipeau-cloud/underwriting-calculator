// Manual 7.120: the portfolio IRR on Return Stress Testing "with no factor moved ... is Portfolio Return's own
// figure". lib/stressPortfolio.js works its flows with assetQuarterlyEvents(deal) and no fund terms, so it leaves out
// what Portfolio Return (lib/fundPlan.js fundProjection: assetQuarterlyEvents(d, terms, policy)) reads from them: the
// portfolio's acquisition and disposition fees, and its final close as the purchase date of an asset with no date.
const { lib, ok, done, sampleDeals, sampleTerms } = require("./_h.cjs");
const T = lib("fundTimeline"), FP = lib("fundPlan"), SPo = lib("stressPortfolio"), SP = lib("samplePortfolio");
const deals = sampleDeals().map((d) => SP.snapshotDeal(d.inputs, d.id));
const grossIrr = (terms) => T.xirr(deals.flatMap((d) => T.assetQuarterlyEvents(d, terms, FP.distPolicy(terms)).gross)) * 100;
const plain = sampleTerms();
ok(Math.abs(SPo.savedPortfolioIrr(deals) - grossIrr(plain)) < 1e-6 && Math.abs(SPo.portfolioStress(deals).irr - grossIrr(plain)) < 1e-6, `control, no acquisition or disposition fee: both pages agree (${grossIrr(plain).toFixed(3)}%)`);
const withFees = { ...plain, acqFeePct: 1, dispFeePct: 1 };
const pr = grossIrr(withFees), st = SPo.portfolioStress(deals, undefined, withFees).irr, saved = SPo.savedPortfolioIrr(deals, withFees); // 1.3.3.5.1: the page now hands the portfolio's terms in
console.log(`portfolio with a 1% acquisition fee and a 1% disposition fee: Portfolio Return gross IRR ${pr.toFixed(3)}%; stress page, plan ${saved.toFixed(3)}%, no factor moved ${st.toFixed(3)}%`);
ok(Math.abs(st - pr) < 1e-6, `with no factor moved the stress page's portfolio IRR is Portfolio Return's (${st.toFixed(3)}% vs ${pr.toFixed(3)}%)`);
done();
