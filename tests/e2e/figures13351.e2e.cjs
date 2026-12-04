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
  // ── The user's ten answers (12/4), as they show on the pages (docs/OPEN_LIST.md T14) ──
  const text = async () => (await p.locator("main").innerText()).replace(/\s+/g, " ");
  const M = (t, re) => { const m = t.match(re); return m ? Number(m[1].replace(/,/g, "")) : NaN; };
  // 1: Portfolio Summary's capital box. Nothing is called on Model Fund I (purchases are on the credit line), and
  // dry powder is commitments less called less the line, worked here from the three figures printed.
  await FF.goto(p, "Portfolio Management", "Portfolio Summary", { portfolio: "Model Fund I" });
  await p.waitForTimeout(800);
  const capBox = (await p.getByTestId("fs-capital").innerText()).replace(/\s+/g, " ");
  const commit = M(capBox, /commitments\) \$([\d.,]+)M/), calledM = M(capBox, /Called \$([\d.,]+)/), dry = M(capBox, /dry powder\) \$([\d.,]+)M/), lineM = M(capBox, /capacity \$([\d.,]+)M/);
  check(calledM === 0 && lineM > 30, `Portfolio Summary: nothing called, the purchases are on the credit line (${lineM}M drawn)`);
  check(Math.abs(dry - (commit - calledM - lineM)) < 0.011, `dry powder is commitments less called less the line: ${commit} - ${calledM} - ${lineM} = ${(commit - calledM - lineM).toFixed(2)} (shown ${dry})`);
  // 5: the stress test says which hold year its lowest DSCR is read from.
  await FF.goto(p, "Portfolio Management", "Return Stress Testing", { portfolio: "Model Fund I" });
  await p.waitForTimeout(1200);
  check(/Lowest DSCR [\d.]+x .*?· hold year \d/.test(await text()), "Return Stress Testing: the lowest DSCR names its hold year");
  // 8: the business plan says it is set as of the acquisition closing date.
  await FF.goto(p, "Asset Management", "Asset Business Plan", { portfolio: "Model Fund I" });
  await p.waitForTimeout(800);
  check(await p.getByTestId("plan-asof-note").isVisible().catch(() => false), "Asset Business Plan: the targets are said to be as of the acquisition closing date");
  // 4, 7: the Underwriter on a pipeline deal.
  await FF.goto(p, "Acquisitions", "Underwriter", { portfolio: "Model Fund I" });
  await p.getByTestId("pipeline-deal-picker").selectOption({ index: 1 });
  await p.waitForTimeout(1500);
  const uw = await text();
  check(/IRR/.test(uw) && !/Capex funded by/.test(uw), "Underwriter: a deal is open and \"Capex funded by\" is not asked");
  check(/year after the sale/.test(uw), "Underwriter: the page says the sale is priced on the NOI of the year after the sale");
  // 7: Sell/Hold has no "Term (yrs)" box.
  await FF.goto(p, "Dispositions", "Sell/Hold Analysis", { portfolio: "Model Fund I" });
  await p.locator("main select").first().selectOption({ label: "Airport Flex Park" }); // an owned asset (the Underwriter left a pipeline deal chosen)
  await p.waitForTimeout(1500);
  const sh = await text();
  check(/Refinance/.test(sh) && /Spread %/.test(sh) && !/Term \(yrs\)/.test(sh), "Sell/Hold: the refinance terms show, without the \"Term (yrs)\" box that moved nothing");
  check(f.errs.length === 0, `the page shows no error${f.errs.length ? `: ${f.errs[0]}` : ""}`);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
