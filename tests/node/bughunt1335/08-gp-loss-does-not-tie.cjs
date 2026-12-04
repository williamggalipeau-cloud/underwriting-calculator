// When a portfolio loses money, the GP's loss on its own capital (co-invest) is in the portfolio's figure
// (coinvest.profit) but in no asset and no year: assets are weighted by their share of POSITIVE gross profit, which is
// zero for all of them. The firm totals are built from the years, so they show $0 where the GP lost money, and
// "total GP economics" is overstated by the loss. (AGENTS.md: everything ties, asset to fund to firm.)
const { lib, ok, done, sum, fmt, sampleDeals, sampleTerms } = require("./_h.cjs");
const G = lib("gpEconomics"), SP = lib("samplePortfolio");
const terms = sampleTerms();
// Two sample assets sold at a 30% exit cap: both lose money.
const deals = sampleDeals().slice(0, 2).map((d) => SP.snapshotDeal({ ...d.inputs, exitCapRatePct: 30 }, d.id));
console.log("gross profit by asset:", deals.map((d) => fmt(sum(d.irrFlows))).join(", "));
const f = G.fundGpEconomics("Loss fund", deals, terms, { todayISO: "2026-12-04" });
const firm = G.firmGpEconomics([f]);
const byAsset = sum(f.assets.map((a) => a.coinvest ?? 0)), byYear = sum(f.years.map((y) => y.coinvest));
console.log(`GP co-invest profit: portfolio ${fmt(f.coinvest.profit)}; sum of assets ${fmt(byAsset)}; sum of years ${fmt(byYear)}; firm total ${fmt(firm.totals.coinvest)}; firm by type ${fmt(firm.byType[0].coinvest)}`);
ok(f.coinvest.profit < -1, "the GP lost money on its own capital in this portfolio");
ok(Math.abs(byAsset - f.coinvest.profit) < 1, `the assets' co-invest profit adds to the portfolio's (${fmt(byAsset)} vs ${fmt(f.coinvest.profit)})`);
ok(Math.abs(firm.totals.coinvest - firm.byType[0].coinvest) < 1, `the firm's co-invest total agrees with its by-type line (${fmt(firm.totals.coinvest)} vs ${fmt(firm.byType[0].coinvest)})`);
ok(Math.abs(firm.totals.total - firm.byType[0].total) < 1, `the firm's total GP economics agrees with its by-type line (${fmt(firm.totals.total)} vs ${fmt(firm.byType[0].total)})`);
done();
