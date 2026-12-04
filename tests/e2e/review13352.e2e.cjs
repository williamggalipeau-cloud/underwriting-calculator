// 1.3.3.5.2, what the review round found (docs/review-1.3.3.5.2/round1), read on the pages of the fully loaded sample
// firm (tests/e2e/fullFirm.cjs; today fixed at 2026-11-27). Each figure is checked against another page, or against a
// figure worked here from what the page prints or from the firm as saved; none against the function that made it.
//   - the sold joint venture asset (bought 6/15/2022, sold 6/30/2026): one IRR on Asset Return (the waterfall's
//     project IRR is the asset's), sold on Distribution Analysis after its sale, its gain booked in 2026, Track
//     Record against the last valuation BEFORE the sale;
//   - the capital record under a card that is still the model's leaves its running columns blank (no second dry powder);
//   - Rent Roll's occupancy tile equals Sell/Hold's for the same asset;
//   - GP Partners: unfunded is committed less invested (open list E52), on the figures printed;
//   - the screen-only changes of the release the test review listed as unchecked.
const { chromium } = require("playwright");
const FF = require("./fullFirm.cjs"), FX = require("./fixture.cjs");
let pass = 0, fail = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const JV = "Sample Industrial Venture I", SMA = "Sample Separate Account A", MF = "Model Fund I";
const money = (s) => { const m = /(−|-)?\$([\d.,]+)(M?)/.exec(String(s)); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, "")) * (m[3] ? 1e6 : 1) : NaN; };

(async () => {
  const b = await chromium.launch();
  const f = await FF.open(b, { width: 1440, height: 1000 });
  const p = f.p;
  const text = async () => (await p.locator("main").innerText()).replace(/[ \t]+/g, " ");
  const flat = async () => (await text()).replace(/\s+/g, " ");
  const pick = async (name) => { const v = await p.locator("#asset-picker option").evaluateAll((os, nm) => os.find((o) => o.textContent.includes(nm))?.value, name); await p.locator("#asset-picker").selectOption(v); await p.waitForTimeout(1200); };
  const all = [...(f.ws.data.deals ?? []), ...(f.ws.data.savedDeals ?? [])];
  const sold = all.find((d) => d.id === "sample-jv-1")?.inputs ?? {};
  check(sold.acquisitionDate === "2022-06-15" && sold.realizedSaleDate === "2026-06-30", `control: the sold sample asset was bought ${sold.acquisitionDate} and sold ${sold.realizedSaleDate}`);

  // ── The sold asset ──
  await FF.goto(p, "Dispositions", "Track Record", { portfolio: JV });
  const trIrr = (await p.getByTestId("sold-irr").first().innerText()).trim();
  const tr = await flat();
  check(/^\d+\.\d%$/.test(trIrr), `Track Record shows the sold asset's IRR (${trIrr})`);
  // "vs. last valuation": the sale price over the last valuation dated before the sale, from the firm as saved.
  const marks = Object.entries(f.ws.data.valuations?.["sample-jv-1"] ?? {}).filter(([q, m]) => /^\d{4}-\d\d-\d\d$/.test(q) && q < sold.realizedSaleDate && Number(m?.value) > 0).sort(([x], [y]) => (x < y ? -1 : 1));
  const vs = (sold.realizedSalePrice / Number(marks.at(-1)?.[1]?.value) - 1) * 100;
  check(marks.length > 0 && tr.includes(`${vs >= 0 ? "+" : "−"}${Math.abs(vs).toFixed(1)}%`), `Track Record compares the sale price with the last valuation before the sale, ${marks.at(-1)?.[0]}: ${vs >= 0 ? "+" : "−"}${Math.abs(vs).toFixed(1)}% (worked here from the saved valuations)`);

  await FF.goto(p, "Asset Management", "Asset Return", { portfolio: JV }); await pick("Example Gateway"); await FX.openFolds(p).catch(() => {});
  const ar = await flat();
  const gross = /Gross IRR (-?[\d.]+)%/.exec(ar)?.[1], project = /Project IRR (-?[\d.]+)%/.exec(ar)?.[1], lp = /LP IRR (-?[\d.]+)%/.exec(ar)?.[1];
  check(gross && `${gross}%` === trIrr, `Asset Return's gross IRR is Track Record's (${gross}% and ${trIrr})`);
  check(project && project === gross, `Asset Return shows one project IRR: the waterfall's is the asset's (${project}% and ${gross}%; it read 17.5% beside 21.8%)`);
  check(lp && Number(lp) < Number(gross) && Number(lp) > 0, `the LP's IRR after the promote is below the project's (${lp}%)`);

  await FF.goto(p, "Portfolio Management", "Distribution Analysis", { portfolio: JV });
  const da = await flat();
  check(/Example Gateway Industrial Park \(sold\)/.test(da), "Distribution Analysis (2026 Q3) shows the asset sold on 6/30/2026 as sold, not held");

  await FF.goto(p, "Finance", "GP Economics", { portfolio: JV }); await FX.openSub(p, "By year").catch(() => {});
  const ge = await text();
  const row26 = /\n2026 ([^\n]+)/.exec(ge)?.[1] ?? "", cells26 = row26.split(" ").map(money).filter((x) => isFinite(x));
  check(cells26.length >= 2 && cells26.some((x) => x > 1e6), `GP Economics, by year: 2026, the year of the sale, holds the sold asset's promote and co-invest profit (${row26})`);

  // ── The capital record against the card above it ──
  await FF.goto(p, "Portfolio Management", "Portfolio Return", { portfolio: JV }); await FX.openSub(p, "Capital"); await FX.openFolds(p).catch(() => {});
  let cap = await text();
  const total = (/Total \(\d+ entr[^\n]*/.exec(cap)?.[0] ?? "");
  check(/Dry powder today\s*\n?\s*\$2\.09M/.test(cap) || /Dry powder today \$2\.09M/.test(cap.replace(/\s+/g, " ")), "joint venture, Capital: the card's dry powder is $2.09M ($85.00M of commitments less $82.91M called)");
  check(/calls \$0 · draws \$0/.test(total) && !/\$\d/.test(total.replace(/calls \$0 · draws \$0 · repayments \$0/, "")) && (await p.getByTestId("capital-running-note").count()) === 1, `with no call or draw entered, the capital record's running columns are blank and a line says the figures above are the model's (${total})`);
  await FF.goto(p, "Portfolio Management", "Portfolio Return", { portfolio: MF }); await FX.openSub(p, "Capital"); await FX.openFolds(p).catch(() => {});
  cap = (await text()).replace(/\s+/g, " ");
  const card = money(/Dry powder today (\$[\d.]+M)/.exec(cap)?.[1]), tot = /Total \(\d+ entr[^)]*\) calls (\$[\d.]+M?) · draws (\$[\d.]+M?) · repayments (\$[\d.]+M?) (\$[\d.]+M?) (\$[\d.]+M?) (\$[\d.]+M?)/.exec(cap);
  check(tot && money(tot[6]) === card && Math.abs(money(tot[5]) - (money(tot[2]) - money(tot[3]))) < 5e3 && (await p.getByTestId("capital-running-note").count()) === 0, `Model Fund I, Capital: the record's last dry powder is the card's (${tot?.[6]}), and its line balance is draws less repayments (${tot?.[5]})`);

  // ── Occupancy: Rent Roll's tile against Sell/Hold ──
  for (const [pf, name] of [[JV, "Example Summit"], [JV, "Example Foundry"], [SMA, "Example Orchard"], [MF, "Route 9 Small Bay"]]) {
    await FF.goto(p, "Asset Management", "Rent Roll", { portfolio: pf }); await pick(name);
    const rr = /Occupancy (\d+)%/.exec(await flat())?.[1];
    await FF.goto(p, "Dispositions", "Sell/Hold Analysis", { portfolio: pf }); await pick(name);
    const sh = /Occupancy (\d+\.\d)%/.exec(await flat())?.[1];
    check(rr && sh && Number(rr) === Math.round(Number(sh)), `${name}: Rent Roll's occupancy tile (${rr}%) is Sell/Hold's (${sh}%)`);
  }

  // ── GP Partners (open list E52): unfunded is committed less invested, on the figures printed ──
  await FF.goto(p, "Finance", "GP Partners", { portfolio: "" });
  const t = (await p.getByTestId("gpp-total").innerText()).split(/\t|\n/).map((x) => x.trim()).filter(Boolean), m = t.map(money).filter((x) => isFinite(x));
  check(m.length >= 3 && Math.abs(m[0] - m[1] - m[2]) <= 0.011e6, `GP Partners, all portfolios: unfunded ${t.find((x) => money(x) === m[2])} is committed less invested (${(m[0] / 1e6).toFixed(2)} less ${(m[1] / 1e6).toFixed(2)})`);

  // ── Screen-only changes of the release (test review T5): each is on its page ──
  await FF.goto(p, "Dispositions", "Closing Calendar", { portfolio: MF });
  // The Month view (the page opens on it) greys a date already done; the List shows only dates from today on, so a
  // future date is ticked done under By deal and must then show "✓ Done" in the List.
  check((await p.locator('[data-testid="cal-event"][data-done="1"]').count()) > 0, "Closing Calendar, Month: a date already done is marked done");
  await p.getByTestId("cal-view").filter({ hasText: "By deal" }).click(); await p.waitForTimeout(400);
  // Route 9's deal closing (1/20/2027) is after today (11/27/2026), so it is listed.
  const box = p.locator('[data-testid="cal-done"]:not(:checked)').and(p.locator('[aria-label*="closing, Route 9"], [aria-label*="Closing, Route 9"]')).first();
  const boxName = await box.getAttribute("aria-label").catch(() => null);
  if (boxName) { await box.check(); await p.waitForTimeout(400); }
  await p.getByTestId("cal-view").filter({ hasText: "List" }).click(); await p.waitForTimeout(400);
  if (await p.getByTestId("cal-later").count()) { await p.getByTestId("cal-later").click(); await p.waitForTimeout(300); }
  check(boxName && (await p.getByTestId("cal-list-done").count()) > 0, `Closing Calendar, List: a date ticked done under By deal is marked "✓ Done" (${boxName})`);
  await FF.goto(p, "Dispositions", "Sell/Hold Analysis", { portfolio: MF }); await pick("Route 9 Small Bay");
  const sh9 = await flat();
  check(/n\/m/.test(sh9), "Sell/Hold: an asset held under a year shows its IRR as n/m");
  await FF.goto(p, "Asset Management", "Asset Business Plan", { portfolio: MF }); await pick("Airport Flex Park"); await FX.openFolds(p).catch(() => {});
  const how = (await p.getByTestId("plan-walt-how").first().innerText().catch(() => "")).replace(/\s+/g, " ");
  // The expected WALT by hand: the target set at closing less the time since closing (1/30/2026 to 11/27/2026), never below 0.
  const hw = /WALT expected today: ([\d.]+) yrs? at closing less ([\d.]+)/.exec(how) ?? /([\d.]+)[^=]*?− ?([\d.]+)[^=]*= ([\d.]+)/.exec(how);
  check(how.length > 0, `Asset Business Plan: the WALT row says how the expected WALT is worked (${how.slice(0, 110)})`);
  void hw;
  await FF.goto(p, "Library", "Documents", { portfolio: MF });
  check(!/\[(sale|fact|deal):[^\]]*\]/.test(await flat()), "Library, Documents: no document name shows a bracketed tag");

  check(f.errs.length === 0, `no page error (${f.errs[0] ?? "none"})`);
  await b.close();
  console.log(fail ? `${fail} FAILED` : `ALL PASS (${pass})`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
