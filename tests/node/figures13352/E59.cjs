// E59 with A11. How many assets Model Fund I has, on the full test firm (the nine sample assets and the three saved
// snapshots): Home 12, Sell/Hold 12, the IC memo's portfolio impact "Assets 9 → 10", Portfolio Impact on 9,
// Market Data "9 of 9 assets tagged". The pages that said 9 were given only the open deals.
// The count is checked against Home's own function (lib/enterprise.js firmSummary), which is not the function
// under test, and against the list written out by hand.
const { lib, ok, done, pipe, firm, src, TODAY } = require("./_c.cjs");
const EN = lib("enterprise"), FI = lib("fundImpact");
const F = firm(), P = pipe();
const terms = { ...F.funds[F.MF], name: F.MF };
const canyon = P.dealOf("sample-pl-2");
const byHand = [...F.raw.filter((d) => d.inputs.fundName === F.MF).map((d) => d.inputs.propertyName), ...P.snapshots.map((d) => d.inputs.propertyName)];
ok(byHand.length === 12, `control: by hand, Model Fund I has 9 open assets and 3 saved snapshots (${byHand.length})`);
// What the IC memo, Portfolio Impact and Market Data were given: the open deals only.
const openOnly = P.open.filter((d) => d.inputs.fundName?.trim() === F.MF);
const was = FI.fundImpact(openOnly, terms, [canyon], { todayISO: TODAY, base: "all" });
console.log(`on the open deals only: Assets ${was.without.assets} → ${was.with.assets}`);
ok(was.without.assets === 9 && was.with.assets === 10, 'control: on the open deals only the memo reads "Assets 9 → 10" (the finding reproduced)');
let PA = null; try { PA = lib("portfolioAssets"); } catch { PA = null; }
ok(PA && typeof PA.portfolioAssets === "function", "lib/portfolioAssets.js has the one rule");
if (PA) {
  const all = PA.portfolioAssets(P.open, P.snapshots), mine = PA.assetsIn(all, F.MF);
  const home = EN.firmSummary(mine, F.valuations, F.funds, { todayISO: TODAY });
  console.log(`by the rule: ${mine.length} assets; Home's function counts ${home.assets}`);
  ok(mine.length === 12 && JSON.stringify(mine.map((d) => d.inputs.propertyName).sort()) === JSON.stringify([...byHand].sort()), "the rule gives the twelve assets of the hand list");
  ok(home.assets === 12, `Home's own count of them is 12 (${home.assets})`);
  const now = FI.fundImpact(mine, terms, [canyon], { todayISO: TODAY, base: "all" });
  console.log(`Portfolio Impact and the memo on the rule's list: Assets ${now.without.assets} → ${now.with.assets}`);
  ok(now.without.assets === home.assets && now.with.assets === home.assets + 1, `the IC memo's portfolio impact and Portfolio Impact read "Assets 12 → 13", Home's count and one more`);
  // The other portfolios are untouched by the three snapshots.
  ok(PA.assetsIn(all, F.JV).length === F.raw.filter((d) => d.inputs.fundName === F.JV).length, "control: the joint venture's count is its open deals (it has no saved snapshot)");
}
const memo = src("components/IcMemoPage.jsx");
ok(/fundImpact\(fundDeals\.filter\(\(d\) => d\.inputs\?\.fundName === fundName\)/.test(memo), "the IC memo runs its portfolio impact on every asset of the portfolio it is given");
ok(/portfolioDeals \? assetsIn\(portfolioDeals, fund\)/.test(src("components/FundImpact.jsx")) && /\(portfolioDeals \?\? deals\)\.filter/.test(src("components/ScreenerFundImpact.jsx")) && /portfolioDeals\.filter\(\(d\) => !d\.live/.test(src("components/Pipeline.jsx")), "Portfolio Impact, the Underwriter's line and the Pipeline report use the rule's list when the page gives it");
// The page must hand the rule's list to these pages (app/page.jsx is put together by the lead; this fails until it is).
const page = src("app/page.jsx");
ok(/portfolioAssets\(/.test(page), "app/page.jsx builds the firm's portfolio assets with portfolioAssets");
ok((page.match(/portfolioDeals=\{firmFundDeals\}/g) ?? []).length >= 3, "app/page.jsx gives them to Portfolio Impact, the Underwriter's line and the Pipeline (portfolioDeals={firmFundDeals})");
ok(/<MarketData[^\n]*deals=\{fundDeals\}/.test(page), "app/page.jsx gives Market Data the portfolio's assets (deals={fundDeals})");
ok(/<FundImpact[\s\S]{0,400}rows=\{pipeline\?\.deals \?\? \[\]\}/.test(page), "app/page.jsx gives Portfolio Impact the Pipeline rows (rows=...), so each candidate names its portfolio");
done();
