// 1.3.3.5.1, on the fully loaded sample firm (tests/e2e/fullFirm.cjs; today is fixed at 2026-11-27 by clock.cjs).
// Rent Roll "Mo. Left" counts from today (the user, 12/4). Each row's figure is checked against the months from
// today to the lease end shown beside it, counted here on a calendar, not with the app's helper.
const { chromium } = require("playwright");
const FF = require("./fullFirm.cjs");
let pass = 0, fail = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const TODAY = "2026-11-27";
const monthsFrom = (a, b) => { const [ay, am, ad] = a.split("-").map(Number), [by, bm, bd] = b.split("-").map(Number); return Math.max(0, Math.round((by - ay) * 12 + (bm - am) + (bd - ad) / 30)); };

(async () => {
  const b = await chromium.launch();
  const f = await FF.open(b, { width: 1280 });
  const p = f.p;
  await FF.goto(p, "Asset Management", "Rent Roll", { portfolio: "Model Fund I" });
  await p.waitForTimeout(800);
  const rows = await p.evaluate(() => [...document.querySelectorAll('main input[aria-label="Lease end date"]')].map((d) => { const tr = d.closest("tr"); const mo = tr.querySelector('input[aria-label="Months remaining"]'); return { end: d.value, mo: mo ? mo.value : null }; }).filter((r) => r.end));
  const wrong = rows.filter((r) => Number(r.mo) !== monthsFrom(TODAY, r.end));
  check(rows.length >= 8, `the Rent Roll lists its leases with an end date (${rows.length})`);
  check(wrong.length === 0, `each lease's Mo. Left is the months from today to its end date${wrong.length ? `: ${wrong.slice(0, 4).map((r) => `${r.end} shows ${r.mo}, by the calendar ${monthsFrom(TODAY, r.end)}`).join("; ")}` : ` (e.g. ${rows[0].end}: ${rows[0].mo})`}`);
  const fromPurchase = rows.filter((r) => Number(r.mo) > monthsFrom(TODAY, r.end) + 5).length;
  check(fromPurchase === 0, "no lease is counted from the purchase date (ten months too many on the first sample asset)");
  check(f.errs.length === 0, `the page shows no error${f.errs.length ? `: ${f.errs[0]}` : ""}`);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
