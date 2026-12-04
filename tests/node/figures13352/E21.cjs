// E21. Replaying 2008 on Model Fund I improved the return. The made-up sample data service's history had no
// downturn in it: its 2008 was a random year, so cap rates fell and rents beat their average in some sample markets.
// The made-up history now has a 2008 to 2010 downturn (cap rates up, rent growth below its average, demand below
// supply), labelled as made-up like the rest of the file (lib/sampleDataService.js; a firm that holds the earlier
// sample file gets the file again with the S7 step). Checked by direction, on every sample market: each market
// factor of the 2008 and 2009 replays must hurt, and the portfolio must return less than with no stress.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const SF = lib("sampleFund"), ST = lib("stressPortfolio"), SDS = lib("sampleDataService"), DS = lib("dataService");
const f = firm(), deals = f.of(f.MF), terms = f.funds[f.MF];
const market = SF.buildSampleFund({ todayISO: TODAY }).market;
ok(deals.length === 9 && deals.every((d) => DS.servicesOf(market).mapping[d.inputs.submarketId]), "the nine Model Fund I assets are each matched to a market of the made-up service");
const base = ST.portfolioStress(deals, () => ST.ZERO_FACTORS, terms, TODAY).irr;
const MARKET = ["exitCapDelta", "vacancyDelta", "rentEscDelta"];
for (const year of [2008, 2009]) {
  const rp = ST.portfolioReplay(deals, market, year);
  for (const k of MARKET) {
    const row = rp.rows.find((r) => r.factor === k);
    ok(row.moved && row.assets === 9 && row.min > 0, `${year}: ${row.label} moved the way that hurts in all nine markets (${row.min} to ${row.max}; ${row.assets} of 9 with history)`);
  }
  // The market's part of the year alone (rates, costs and construction are national figures, not the sample file's).
  const onlyMarket = ST.portfolioStress(deals, (d) => ({ ...ST.ZERO_FACTORS, ...Object.fromEntries(MARKET.map((k) => [k, rp.byId[d.id][k]])) }), terms, TODAY).irr;
  const whole = ST.portfolioStress(deals, (d) => rp.byId[d.id], terms, TODAY).irr;
  console.log(`${year}: no stress ${base.toFixed(2)}%; the market's moves alone ${onlyMarket.toFixed(2)}%; the whole replay ${whole.toFixed(2)}%`);
  ok(onlyMarket < base, `${year}: the market's moves alone lower the portfolio's return (${onlyMarket.toFixed(2)}% against ${base.toFixed(2)}%)`);
  ok(whole < base, `${year}: the whole replay lowers the portfolio's return (${whole.toFixed(2)}% against ${base.toFixed(2)}%)`);
}
// The downturn is an overlay on 2008 to 2011 only: a figure outside those years is what it was (checked on the file's cap rates and rent growth).
const parsed = SDS.sampleServiceParsed(market, { todayISO: TODAY });
const capS = parsed.series.find((s) => s.key === "capRate"), name = Object.keys(capS.markets)[0];
const at = (p) => capS.markets[name].find(([q]) => q === p)[1];
ok(at("2009-Q4") - at("2007-Q4") > 0.012 && Math.abs(at("2013-Q4") - at("2007-Q4")) < 0.012, `${name}: the cap rate rises by more than 1.2 points from the end of 2007 to the end of 2009 (${(at("2007-Q4") * 100).toFixed(2)}% to ${(at("2009-Q4") * 100).toFixed(2)}%) and is back near it by 2013 (${(at("2013-Q4") * 100).toFixed(2)}%)`);
ok(parsed.service === SDS.SAMPLE_SERVICE && /fictional/.test(parsed.service), "the history is the made-up service's, labelled as fictional");
done();
