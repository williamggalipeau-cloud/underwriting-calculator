// E39 with D6 and A11. Opening a saved snapshot from the asset list changed the portfolio's NAV with nothing edited
// ($35.98M to $36.10M on Eastside Distribution Hub), and the pages disagreed on how many assets Model Fund I has
// (12 on Home and Sell/Hold, 9 in Portfolio Impact, the IC memo and Market Data).
// Built here: the sample firm plus the three "test scenario" saved snapshots, as the full test firm holds them.
// The check is not the function under test: the portfolio's NAV, fair value, loans and count are worked by
// lib/valuations.js fundValuation (the Valuation page's own) once with the snapshot saved and once with it opened
// the way app/page.jsx opens it (moved from the saved list to the open deals with the same inputs). They must agree.
const { lib, ok, done, pipe, firm, src, TODAY } = require("./_c.cjs");
const V = lib("valuations"), SP = lib("samplePortfolio");
const F = firm(), P = pipe();
const terms = { ...F.funds[F.MF], name: F.MF };
const figures = (assets) => { const v = V.fundValuation(assets.filter((d) => d.inputs.fundName === F.MF), F.valuations, terms, { todayISO: TODAY }); const last = v.quarters.at(-1) ?? {}; return { count: assets.filter((d) => d.inputs.fundName === F.MF).length, nav: last.nav ?? last.equityNav ?? null, fv: last.fairValue ?? null, raw: last }; };
const open0 = P.open, saved0 = P.snapshots;
const openIt = (id) => ({ open: [...open0, { id, inputs: saved0.find((d) => d.id === id).inputs }], saved: saved0.filter((d) => d.id !== id) }); // app/page.jsx handleOpenSnapshot
const east = saved0.find((d) => d.inputs.propertyName === "Eastside Distribution Hub");
ok(saved0.length === 3 && east && !("opFlows" in east), "control: three saved snapshots, kept with their returns only (no operating cash by year)");

// What the page did before: open deals modelled from their inputs, saved snapshots used as stored.
const pageBefore = (open, saved) => [...open.filter((d) => d.inputs.fundName?.trim()).map((d) => ({ ...SP.snapshotDeal(d.inputs, d.id), live: true })), ...saved];
const b0 = figures(pageBefore(open0, saved0)), o = openIt(east.id), b1 = figures(pageBefore(o.open, o.saved));
const navKey = Object.keys(b0.raw).find((k) => /nav/i.test(k) && typeof b0.raw[k] === "number");
const nav = (f) => f.raw[navKey];
console.log(`the page's old rule: NAV ${Math.round(nav(b0)).toLocaleString()} with Eastside saved, ${Math.round(nav(b1)).toLocaleString()} with it opened (difference ${Math.round(nav(b1) - nav(b0)).toLocaleString()})`);
ok(navKey && Math.abs(nav(b1) - nav(b0)) > 1000, "control: on the old rule, opening the snapshot moves the portfolio's NAV (the reviewer's finding reproduced)");

let PA = null; try { PA = lib("portfolioAssets"); } catch { PA = null; }
ok(PA && typeof PA.portfolioAssets === "function", "lib/portfolioAssets.js has the one rule (portfolioAssets)");
if (PA) {
  const a0 = figures(PA.portfolioAssets(open0, saved0)), a1 = figures(PA.portfolioAssets(o.open, o.saved));
  console.log(`the one rule: NAV ${Math.round(nav(a0)).toLocaleString()} saved, ${Math.round(nav(a1)).toLocaleString()} opened; assets ${a0.count} and ${a1.count}`);
  ok(Math.abs(nav(a1) - nav(a0)) < 0.005, "opening a saved snapshot leaves the portfolio's NAV as it was, to the cent");
  ok(a0.count === 12 && a1.count === 12, `Model Fund I has 12 assets before and after (9 open + 3 saved; got ${a0.count} and ${a1.count})`);
  for (const s of saved0) { const x = openIt(s.id); ok(Math.abs(nav(figures(PA.portfolioAssets(x.open, x.saved))) - nav(a0)) < 0.005, `the same for ${s.inputs.propertyName}`); }
  // The NAV with the snapshots saved is the NAV of the same twelve assets all open (a second way to the figure).
  const allOpen = figures(pageBefore([...open0, ...saved0.map((d) => ({ id: d.id, inputs: d.inputs }))], []));
  ok(Math.abs(nav(allOpen) - nav(a0)) < 0.005, `it is the NAV of the same twelve assets all open (${Math.round(nav(allOpen)).toLocaleString()})`);
  // No pipeline underwriting is an asset; a snapshot that is also open counts once.
  const list = PA.portfolioAssets(open0, saved0);
  ok(!list.some((d) => P.uw.some((u) => u.id === d.id)), "a pipeline deal's underwriting is not an asset of any portfolio");
  ok(PA.portfolioAssets([...open0, { id: east.id, inputs: east.inputs }], saved0).filter((d) => d.id === east.id).length === 1, "a snapshot that is also open is counted once");
  // The line beside the asset list counts the same assets.
  const t0 = PA.assetCountText(PA.assetsIn(list, F.MF), { scope: F.MF, underwritings: 3 }), l1 = PA.portfolioAssets(o.open, o.saved), t1 = PA.assetCountText(PA.assetsIn(l1, F.MF), { scope: F.MF, underwritings: 3 });
  console.log(`  "${t0}"\n  "${t1}"`);
  ok(/^12 assets in Model Fund I \(3 saved snapshots among them\) · 3 pipeline underwritings$/.test(t0) && /^12 assets in Model Fund I \(2 saved snapshots among them\)/.test(t1), "the count line says 12 assets before and after the snapshot is opened");
}
// The pages that count a portfolio's assets take the list made by the rule.
const memo = src("components/IcMemoPage.jsx");
ok(!/fundDeals\.filter\(\(d\) => d\.live &&/.test(memo), "the IC memo's portfolio impact no longer leaves the saved snapshots out");
ok(/portfolioDeals/.test(src("components/FundImpact.jsx")) && /portfolioDeals/.test(src("components/ScreenerFundImpact.jsx")), "Portfolio Impact and the Underwriter's line take the portfolio's assets (portfolioDeals), not only the open deals");
done();
