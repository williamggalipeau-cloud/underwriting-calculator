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
  // The line on the loaded firm, since 1.3.3.5.2 (open list E31): the sample capital record is rebuilt when the test
  // scenario loads, so it holds a draw for each of the twelve purchases. Summed here from the saved record itself, row
  // by row (not by the page's function), plus the automatic draws that paid the fund's expenses, about $2.5M.
  // Nothing is left "not yet in capital activity", so the box foots as commitments less called less the line.
  const rec = (f.ws.data.funds["Model Fund I"].capitalActivity ?? []).filter((e) => e.type === "draw");
  const drawn = rec.reduce((t, e) => t + Number(e.amount), 0) / 1e6;
  check(rec.length === 12 && Math.abs(drawn - 52.50) < 0.011, `the saved capital record holds one sub line draw for each of the twelve purchases, $52.50M in all (${rec.length} draws, $${drawn.toFixed(2)}M)`);
  check(calledM === 0 && lineM - drawn > 1.8 && lineM - drawn < 3.0, `Portfolio Summary: nothing called, and the credit line is the $${drawn.toFixed(2)}M of purchase draws plus the expense draws (shown ${lineM}M)`);
  check(!/not yet in capital activity/.test(capBox) && Math.abs(dry - (commit - calledM - lineM)) < 0.011, `the box foots, with no purchase left out of the record: dry powder is commitments less called less the line: ${commit} - ${calledM} - ${lineM} = ${(commit - calledM - lineM).toFixed(2)} (shown ${dry})`);
  // The same three figures on Portfolio Return -> Capital (one function, lib/fundPlan.js fundCapital, feeds both pages).
  // (Home prints none of them for a portfolio, so there is nothing to compare there.)
  await FF.goto(p, "Portfolio Management", "Portfolio Return", { portfolio: "Model Fund I" });
  await require("./fixture.cjs").openSub(p, "Capital");
  await p.waitForTimeout(1200);
  const prCap = await text();
  const money = (t, re) => { const m = t.match(re); return m ? Number(m[1].replace(/,/g, "")) / (m[2] === "M" ? 1 : 1e6) : NaN; };
  const prCalled = money(prCap, /Called to date \$([\d.,]+)(M?)/), prDry = money(prCap, /Dry powder today \$([\d.,]+)(M?)/), prLine = money(prCap, /sub line outstanding today \$([\d.,]+)(M?)/);
  check([prCalled, prDry, prLine].every(Number.isFinite), `Portfolio Return -> Capital prints called, dry powder and the sub line outstanding ($${prCalled}M, $${prDry}M, $${prLine}M)`);
  check(Math.abs(prCalled - calledM) < 0.011, `called is the same on both pages (Portfolio Summary $${calledM}M, Portfolio Return $${prCalled}M)`);
  check(Math.abs(prLine - lineM) < 0.011, `the credit line drawn is the same on both pages (Portfolio Summary $${lineM}M, Portfolio Return $${prLine}M)`);
  check(Math.abs(prDry - dry) < 0.011, `dry powder is the same on both pages (Portfolio Summary $${dry}M, Portfolio Return $${prDry}M)`);
  check(!/its equity \(\$[\d.,]+M? in total\)/.test(prCap), "Portfolio Return -> Capital names no purchase as missing from the record either");
  // 5: the stress test says which hold year its lowest DSCR is read from. The year is worked here on a calendar from
  // the asset's purchase date as Asset Summary prints it and the test clock's today: the purchase anniversaries that
  // have passed, plus one, and never past the asset's hold.
  const assetRows = async (pf) => {
    await FF.goto(p, "Asset Management", "Asset Summary", { portfolio: pf });
    await p.waitForTimeout(1200);
    return p.evaluate(() => { const tb = document.querySelector("main table"); const hs = [...tb.querySelectorAll("thead tr:last-child th")].map((x) => x.innerText.trim()); const at = (re) => hs.findIndex((h) => re.test(h));
      const ia = at(/^Acquired/), ig = at(/^Going-in cap/), ip = at(/^Price/), inoi = at(/^Yr-1 NOI/);
      return [...tb.querySelectorAll("tbody tr")].map((tr) => { const c = [...tr.children].map((x) => x.innerText.trim()); return { name: c[0].split("\n")[0], hold: Number((c[0].match(/(\d+)-yr hold/) ?? [])[1]), acquired: c[ia], cap: c[ig], price: c[ip], noi: c[inoi] }; }); });
  };
  const holdYearByCalendar = (acquired, hold) => { // "1/30/26" -> anniversaries on or before today, plus one
    const [m, d, y] = acquired.split("/").map(Number); let n = 0;
    while (`${2000 + y + n + 1}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` <= TODAY) n++;
    return Math.min(n + 1, hold || 99);
  };
  const stressYears = [];
  for (const pf of ["Model Fund I", "Sample Industrial Venture I", "Sample Separate Account A"]) {
    await FF.goto(p, "Portfolio Management", "Return Stress Testing", { portfolio: pf });
    await p.waitForTimeout(1500);
    const m = (await text()).match(/Lowest DSCR [\d.]+x [\d.]+x (.+?) · hold year (\d+)/);
    check(!!m, `Return Stress Testing, ${pf}: the lowest DSCR names its asset and hold year`);
    if (!m) continue;
    const row = (await assetRows(pf)).find((r) => r.name === m[1]);
    const want = row ? holdYearByCalendar(row.acquired, row.hold) : NaN;
    stressYears.push(Number(m[2]));
    check(!!row && Number(m[2]) === want, `${pf}: ${m[1]}, bought ${row?.acquired}, is in hold year ${want} on 11/27/2026 by the calendar (the page says hold year ${m[2]})`);
  }
  check(stressYears.some((y) => y > 1) && stressYears.some((y) => y === 1), `the three portfolios cover an asset in its first year and one past it (hold years ${stressYears.join(", ")})`);
  // The going-in cap rate of one held asset: Asset Summary's column against its own Yr-1 NOI over its price, and the
  // same asset's Asset Return page (which prints one decimal).
  const fa = (await assetRows("Model Fund I")).find((r) => r.name === "Airport Flex Park");
  const num = (t) => { const m = String(t ?? "").match(/\$?([\d.,]+)(M?)/); return m ? Number(m[1].replace(/,/g, "")) * (m[2] === "M" ? 1e6 : 1) : NaN; };
  const capAS = parseFloat(fa?.cap), byHand = (num(fa?.noi) / num(fa?.price)) * 100;
  check(Number.isFinite(capAS) && Math.abs(capAS - byHand) < 0.02, `Asset Summary: Airport Flex Park's going-in cap is its Yr-1 NOI over its price, ${fa?.noi} / ${fa?.price} = ${byHand.toFixed(2)}% (shown ${fa?.cap})`);
  await FF.goto(p, "Asset Management", "Asset Return", { portfolio: "Model Fund I", asset: "Airport Flex Park" });
  await p.waitForTimeout(1200);
  const capAR = M(await text(), /Going-In Cap Rate ([\d.]+)%/);
  check(Number.isFinite(capAR) && Math.abs(capAR - Math.round(capAS * 10) / 10) < 0.0501, `Asset Return shows the same going-in cap for it, to its one decimal (Asset Summary ${capAS}%, Asset Return ${capAR}%)`);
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
