// E11. Portfolio Return -> Returns -> Performance Attribution: the assets' "Distributions" add to more than the
// "Fund Total", and "Dist. Share" adds to more than the 100% printed under it (joint venture, separate account).
// components/FundAnalysis.jsx:307 (a row): sum of the POSITIVE yearly flows only (Math.max(v, 0)).
// components/FundAnalysis.jsx:734-736 (the total): sum of ALL yearly flows after the purchase, a negative year netted
//   (the one gross multiple, 1.1.33).
// An asset with a year of negative cash flow (a capital call) is therefore counted gross in its row and net in the
// total. Model Fund I has no such year, so it adds.
// Worked independently here from each asset's yearly flows; the two expressions are read from the page's source, so
// this passes once the page is corrected.
const { ok, done, sum, firm, src } = require("./_e.cjs");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`;
const code = src("components/FundAnalysis.jsx");
const row = code.match(/const assetDist\s*=\s*([^;]+);/), tot = code.match(/const totalProceeds\s*=\s*([^;]+);/);
ok(!!row && !!tot, "the row's and the total's expressions are found in components/FundAnalysis.jsx");
const rowOf = new Function("d", `return (${row[1]});`), totalOf = new Function("deals", `return (${tot[1]});`);
for (const name of [F.MF, F.JV, F.SMA]) {
  const deals = F.of(name);
  const rows = deals.map((d) => rowOf(d)), total = totalOf(deals);
  const hand = sum(deals.map((d) => sum(d.irrFlows.slice(1)))); // what the assets paid back, a negative year netted
  const negYears = sum(deals.map((d) => d.irrFlows.slice(1).filter((v) => v < 0).length));
  const shares = rows.map((r) => (r / total) * 100);
  console.log(`${name}: rows ${rows.map(M).join(" + ")} = ${M(sum(rows))}; Fund Total ${M(total)}; shares add to ${sum(shares).toFixed(1)}%; years of negative cash flow: ${negYears}`);
  ok(Math.abs(total - hand) < 1, `${name}: control: the Fund Total is what the assets paid back, ${M(hand)}`);
  ok(Math.abs(sum(rows) - total) < 1, `${name}: the assets' Distributions add to the Fund Total ${M(total)} (they add to ${M(sum(rows))})`);
  ok(Math.abs(sum(shares) - 100) < 0.05, `${name}: Dist. Share adds to 100% (it adds to ${sum(shares).toFixed(1)}%)`);
  // Each row ties to the two figures beside it: equity x equity multiple.
  ok(deals.every((d, i) => Math.abs(rows[i] - d.metrics.equityMultiple * -d.irrFlows[0]) < 1), `${name}: each asset's Distributions equal its Equity x EM, the two figures beside it`);
}
done();
