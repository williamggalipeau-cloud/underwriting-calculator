// 1.3.3.5 Playwright, the testing overhaul: an awkward firm. The sample fund is tidy (nine similar assets, every
// field filled in), so a page that breaks on untidy data was never opened on any. This firm is made of the cases a
// real one has: one asset bought all in cash, one that loses money, one with a very long name and long tenant names,
// one with nearly nothing typed in, one not bought yet, one already sold, a portfolio with one asset, a portfolio
// with none, and a pipeline deal that is only a name. Every page is opened on every portfolio and every asset, on a
// computer and on a phone. Nothing may show a figure that could not be worked (NaN, undefined, null, Invalid Date),
// be wider than the screen, or stop with an error. Fictional data; Supabase mocked.
const { chromium } = require("playwright");
const FF = require("./fullFirm.cjs");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const { TEST_INPUTS } = j(FX.R + "/lib/testScenario.js");
const { DEFAULT_FUND_TERMS } = j(FX.R + "/lib/fundTerms.js");
const { ONE_ASSET_TABS, ALL_TABS } = j(FX.R + "/lib/tabs.js");
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
// Known differences still to close, each with the release that closes it. Entries are only ever removed.
const KNOWN = { bad: [], wide: [], errors: [] };

const LONG = "The Extraordinarily Long-Named Northwest Regional Distribution and Logistics Center at Example Crossing, Building 14 (Phase II-B)";
const LONG_FUND = "Example Value-Add Industrial Real Estate Opportunity Partners Fund IV (Parallel), L.P.";
const roll = (n, f = (u) => u) => Array.from({ length: n }, (_, i) => f({ id: `aw-unit-${i + 1}`, name: String(101 + i), squareFeet: 5000, tenantName: `Example Tenant ${i + 1} LLC`, leaseStatus: "occupied", leaseType: "NNN", currentRentPSF: 12 + i, annualEscalationPct: 3, monthsRemaining: 6 + 5 * i, newLeaseTerm: 36, renewalProbabilityPct: 65, downtimeBetweenLeases: 3 }, i));
const deal = (id, over) => ({ id, inputs: { ...TEST_INPUTS, units: [], ...over } });
function awkwardData() {
  return {
    v: 1, savedAt: "2026-11-22T00:00:00.000Z", anchorToLive: true, baseCurve: undefined, activeDealId: "aw-cash", savedDeals: [], valuations: {}, auditLog: [],
    deals: [
      deal("aw-cash", { propertyName: "All Cash Warehouse", fundName: "One Asset Fund", acquisitionDate: "2025-03-14", ltvPct: 0, units: roll(4) }),
      deal("aw-loss", { propertyName: "Overpaid Industrial", fundName: LONG_FUND, acquisitionDate: "2024-06-28", purchasePrice: 24000000, exitCapRatePct: 12, units: roll(3, (u) => ({ ...u, currentRentPSF: 6 })) }),
      deal("aw-long", { propertyName: LONG, fundName: LONG_FUND, acquisitionDate: "2025-09-30", address: "12345 North-Northwest Example Industrial Parkway Extension, Suite 1400-B", city: "Rancho Santa Margarita Heights", state: "CA",
        units: roll(5, (u, i) => ({ ...u, tenantName: `International Consolidated Example Freight Forwarding and Logistics Holdings ${i + 1}, Inc. (d/b/a Example Freight)`, name: `Building-14-Suite-${1000 + i}-Mezzanine` })) }),
      deal("aw-bare", { propertyName: "Barely Entered", fundName: LONG_FUND, acquisitionDate: "", squareFootage: 0, purchasePrice: 0, rentPerSF: 0, unitCount: 0 }),
      deal("aw-future", { propertyName: "Not Bought Yet", fundName: LONG_FUND, acquisitionDate: "2027-04-01", units: roll(2) }),
      deal("aw-sold", { propertyName: "Sold Last Year", fundName: LONG_FUND, acquisitionDate: "2022-02-01", realizedSaleDate: "2025-12-15", realizedSalePrice: 11500000, units: roll(2) }),
      deal("aw-empty-roll", { propertyName: "Empty Building", fundName: LONG_FUND, acquisitionDate: "2026-01-15", units: roll(3, (u) => ({ ...u, tenantName: "", leaseStatus: "vacant", currentRentPSF: 0, monthsRemaining: 0 })) }),
    ],
    funds: {
      "One Asset Fund": { ...DEFAULT_FUND_TERMS, name: "One Asset Fund", finalClose: "2025-01-31", targetEquity: 12000000, capitalActivity: [] },
      [LONG_FUND]: { ...DEFAULT_FUND_TERMS, name: LONG_FUND, finalClose: "2024-01-31", targetEquity: 60000000, capitalActivity: [] },
      "Nothing Bought Fund": { ...DEFAULT_FUND_TERMS, name: "Nothing Bought Fund", finalClose: "2026-06-30", targetEquity: 25000000, capitalActivity: [] },
    },
    comps: { comps: [], marketGrowthPct: 3, spreadBp: 25, filters: { sinceISO: "", minSF: "", maxSF: "", type: "" } },
    pipeline: { mappings: {}, deals: [{ id: "aw-pl-1", name: "Only A Name" }, { id: "aw-pl-2", name: LONG, stage: "loi", askingPrice: 0, sf: 0 }] },
  };
}

async function walk(firm, where, portfolio) {
  const p = firm.p, out = { bad: [], wide: [], errors: [] };
  let n = 0;
  const look = async (name) => {
    n++;
    const seen = firm.errs.length, r = await FF.scanPage(p);
    if (r.bad.length) out.bad.push(`${name}: ${r.bad.join(" | ")}`);
    if (r.over > 1) out.wide.push(`${name} (+${r.over}px)`);
    if (firm.errs.length > seen) out.errors.push(`${name}: ${firm.errs.slice(seen).join(" | ").slice(0, 200)}`);
  };
  const all = FF.pages(), pick = p.locator("#asset-picker");
  for (const pg of all) {
    await FF.goto(p, pg.area, pg.label, { portfolio });
    await look(`${pg.area} › ${pg.label}`);
    if (!(ONE_ASSET_TABS.has(pg.id) || ALL_TABS.has(pg.id)) || !(await pick.count())) continue;
    const opts = await pick.locator("option").evaluateAll((os) => os.map((o) => [o.value, o.textContent.trim()]).filter(([v]) => v && v !== "all"));
    for (const [value, label] of opts) {
      if ((await pick.inputValue()) === value) continue;
      await pick.selectOption(value); await p.waitForTimeout(400);
      await look(`${pg.area} › ${pg.label} (${label.slice(0, 30)})`);
    }
  }
  const left = (k) => out[k].filter((x) => !(KNOWN[k] ?? []).some((kn) => x.startsWith(kn)));
  const who = `${where}, ${(portfolio || "All portfolios").slice(0, 28)}`;
  check(n >= all.length, `${who}: every page was opened, and every one-asset page on every asset (${n} looks)`);
  check(left("bad").length === 0, `${who}: no page shows a figure that could not be worked or a record's internal name${left("bad").length ? `: ${left("bad").slice(0, 10).join(" ;; ")}` : ""}`);
  check(left("wide").length === 0, `${who}: no page is wider than the screen${left("wide").length ? `: ${left("wide").join("; ")}` : ""}`);
  check(left("errors").length === 0, `${who}: no page stops with an error${left("errors").length ? `: ${left("errors").slice(0, 6).join(" ;; ")}` : ""}`);
}

module.exports = { awkwardData, LONG_FUND };
if (require.main === module) (async () => {
  const b = await chromium.launch();
  const data = awkwardData();
  const pc = await FF.open(b, { width: 1280, height: 900, data, load: false, name: "Awkward & Sons Capital Management Company of North America, LLC" });
  check((await pc.p.locator("main").innerText()).length > 100 && pc.errs.length === 0, `the awkward firm opens on Home (${pc.errs.join(" | ").slice(0, 200)})`);
  for (const f of [...Object.keys(data.funds), ""]) await walk(pc, "computer", f);
  await pc.ctx.close();
  const phone = await FF.open(b, { width: 390, height: 844, state: pc.state, load: false });
  for (const f of Object.keys(data.funds)) await walk(phone, "phone", f);
  await b.close();
  console.log(`${fails ? "FAILED" : "ok"}: ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
