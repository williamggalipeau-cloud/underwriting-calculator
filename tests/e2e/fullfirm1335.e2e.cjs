// 1.3.3.5 Playwright, the testing overhaul (the user, 12/4: "I keep finding a lot of errors on the app"). The pages
// were walked before on a cut-down firm with the sample load switched off: no documents, no GP partners, one
// portfolio. A page that only breaks on real content passed (found by this suite on its first run: GP Partners wider
// than a phone; another portfolio's sale document listed under its record id). This suite walks the firm a person
// sees: the automatic load is left to run, then every page of lib/tabs.js is opened on Model Fund I on a phone and
// on a computer, and every one-asset page on every asset of the fund. FULLFIRM_PART=2 (tests/e2e/fullfirm1335b)
// walks the joint venture, the separate account and All portfolios. Fictional data; Supabase mocked.
const { chromium } = require("playwright");
const FF = require("./fullFirm.cjs");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const { ONE_ASSET_TABS, ALL_TABS } = j(FX.R + "/lib/tabs.js");
const PART = Number(process.env.FULLFIRM_PART || 1);
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
// Known differences still to close, each with the release that closes it. Entries are only ever removed.
const KNOWN = { bad: [], wide: [], blank: [] };

async function walk(firm, where, portfolio, { assets = false } = {}) {
  const p = firm.p, out = { bad: [], wide: [], blank: [], asks: [], errors: [] };
  let n = 0, assetLooks = 0, pickerPages = 0, others = 0;
  const look = async (name) => {
    n++;
    const seen = firm.errs.length;
    const r = await FF.scanPage(p);
    if (r.bad.length) out.bad.push(`${name}: ${r.bad.join(" | ")}`);
    if (r.over > 1) out.wide.push(`${name} (+${r.over}px)`);
    if (r.len < 60) out.blank.push(name);
    if (r.asks && portfolio) out.asks.push(name);
    if (firm.errs.length > seen) out.errors.push(`${name}: ${firm.errs.slice(seen).join(" | ").slice(0, 200)}`);
  };
  const all = FF.pages();
  for (const pg of all) {
    await FF.goto(p, pg.area, pg.label, { portfolio });
    await look(`${pg.area} › ${pg.label}`);
  }
  if (assets) {
    // Every one-asset page, on every asset of the portfolio (the asset list at the top of the page).
    const pick = p.locator("#asset-picker");
    for (const pg of all.filter((x) => ONE_ASSET_TABS.has(x.id) || ALL_TABS.has(x.id))) {
      await FF.goto(p, pg.area, pg.label, { portfolio });
      if (!(await pick.count())) continue;
      pickerPages++;
      const opts = await pick.locator("option").evaluateAll((os) => os.map((o) => [o.value, o.textContent.trim()]).filter(([v]) => v && v !== "all"));
      others = Math.max(others, opts.length - 1);
      for (const [value, label] of opts) {
        if ((await pick.inputValue()) === value) continue; // the page was already looked at on this one
        await pick.selectOption(value); await p.waitForTimeout(450);
        await look(`${pg.area} › ${pg.label} (${label})`); assetLooks++;
      }
    }
  }
  const left = (k) => out[k].filter((x) => !(KNOWN[k] ?? []).some((kn) => x.startsWith(kn)));
  const who = `${where}, ${portfolio || "All portfolios"}`;
  check(n >= all.length, `${who}: every page was opened (${n} looks at ${all.length} pages)`);
  // 1.3.3.5 (review of these tests): the asset loop is counted, so it cannot pass having looked at nothing.
  if (assets) check(pickerPages >= 6 && assetLooks >= pickerPages * Math.min(3, others), `${who}: the one-asset pages were opened on the other assets too (${assetLooks} looks on ${pickerPages} pages with an asset list)`);
  check(left("bad").length === 0, `${who}: no page shows a figure that could not be worked (NaN, undefined, null, Invalid Date) or a record's internal name${left("bad").length ? `: ${left("bad").slice(0, 8).join(" ;; ")}` : ""}`);
  check(left("wide").length === 0, `${who}: no page is wider than the screen${left("wide").length ? `: ${left("wide").join("; ")}` : ""}`);
  check(left("blank").length === 0, `${who}: no page opens empty${left("blank").length ? `: ${left("blank").join("; ")}` : ""}`);
  check(out.asks.length === 0, `${who}: with the portfolio chosen no page is still asking for one${out.asks.length ? `: ${out.asks.join("; ")}` : ""}`);
  check(out.errors.length === 0, `${who}: no page errors${out.errors.length ? `: ${out.errors.slice(0, 5).join(" ;; ")}` : ""}`);
}

(async () => {
  const b = await chromium.launch();
  const first = await FF.open(b, { width: 1280, height: 900 });
  check(first.state.pressed && !(first.state.pressErrs ?? []).length && /sample data updated:/.test(first.notice) && first.docs.length > 50 && first.leases.length >= 9, `the sample load ran by itself and said so (${first.notice.replace(/\s+/g, " ").slice(0, 120)}; ${first.docs.length} documents, ${first.leases.length} leases)`);
  const funds = Object.keys(first.ws.data.funds ?? {});
  check(funds.length === 3 && funds.includes("Model Fund I"), `the firm has its three sample portfolios (${funds.join(", ")})`);
  if (PART === 1) {
    await walk(first, "computer", "Model Fund I", { assets: true });
    await first.ctx.close();
    const phone = await FF.open(b, { width: 390, height: 844, state: first.state });
    await walk(phone, "phone", "Model Fund I");
    check(phone.errs.length === 0 && first.errs.length === 0, `no page errors in the whole walk (${[...first.errs, ...phone.errs].join(" | ").slice(0, 300)})`);
  } else {
    for (const f of funds.filter((x) => x !== "Model Fund I")) await walk(first, "computer", f, { assets: true });
    await walk(first, "computer", "");
    await first.ctx.close();
    const phone = await FF.open(b, { width: 390, height: 844, state: first.state });
    for (const f of funds.filter((x) => x !== "Model Fund I")) await walk(phone, "phone", f);
    check(phone.errs.length === 0 && first.errs.length === 0, `no page errors in the whole walk (${[...first.errs, ...phone.errs].join(" | ").slice(0, 300)})`);
  }
  await b.close();
  console.log(`${fails ? "FAILED" : "ok"}: ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
