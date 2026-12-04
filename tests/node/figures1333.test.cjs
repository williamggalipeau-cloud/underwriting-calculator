// 1.3.3.3 (the user, 12/3: "In the stress testing card, the IRR doesn't change regardless of what risk factor
// adjustment I make. Why is that? Seems wrong."; "the called to date $ is not adding up to the commitments used";
// "Rate cap should be SOFR Only"): the figures that looked wrong, and the checks that keep them explained.
// Every figure here is the sample fund's own (lib/samplePortfolio.js, lib/sampleFundData.js): none is made up.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) { pass++; console.log("PASS " + m); } else { fail++; console.log("FAIL " + m); } };
const near = (a, b, tol = 0.005) => Math.abs(a - b) <= tol;
const C = j(R + "/lib/calculations.js");
const ST = j(R + "/lib/stress.js");
const CA = j(R + "/lib/capitalActivity.js");
const SP = j(R + "/lib/samplePortfolio.js");
const S = j(R + "/lib/sampleFundData.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const { fundDates } = j(R + "/lib/fundTimeline.js");
const T = "2026-11-27";
const f = buildSampleFund({ todayISO: T });
const none = { vacancyDelta: 0, rentEscDelta: 0, rateDelta: 0, exitCapDelta: 0, opexDelta: 0, constructionDelta: 0 };

// ── A rate cap is on SOFR only: the borrower pays the lower of SOFR and the strike, plus the spread ──
for (const d of f.deals) {
  const i = d.inputs, hold = i.holdPeriodYears;
  if (!(i.floatingRate && i.hedgingType === "cap")) continue;
  let ok = true;
  for (let y = 1; y <= hold; y++) {
    const sofr = i.sofrForwardCurve?.[y - 1] ?? i.indexRatePct, allIn = i.capStrikeRatesByYear?.[y - 1] > 0 ? i.capStrikeRatesByYear[y - 1] : i.capStrikeRatePct;
    const sofrStrike = allIn - i.spreadPct; // the strike is kept all-in: SOFR strike + spread
    if (!near(C.getEffectiveRate(i, y) * 100, Math.min(sofr, sofrStrike) + i.spreadPct, 1e-9)) ok = false;
  }
  check(ok, `${i.propertyName}: each year's rate is min(SOFR, SOFR strike) + the spread`);
  // A rise in rates is a rise in SOFR: with SOFR already at the cap it does not reach the borrower, and the page says so.
  const note = ST.rateRiseNote(i);
  const base = C.underwrite(i).returns.irr, up = C.underwrite(ST.applyStress(i, { ...none, rateDelta: 150 })).returns.irr;
  check(note ? (note.full ? near(base, up, 1e-9) : true) : !near(base, up, 1e-9), `${i.propertyName}: the note says a rise changes nothing exactly when it changes nothing (${base.toFixed(2)} vs ${up.toFixed(2)}, ${note ? (note.full ? "capped every year" : `open years ${note.openYears}`) : "no note"})`);
  if (note) check(note.text.includes(`${(i.capStrikeRatePct - i.spreadPct).toFixed(2)}% SOFR`) && note.text.includes(`${i.capStrikeRatePct.toFixed(2)}%`), `${i.propertyName}: the note gives the SOFR strike and the all-in strike ("${note.text}")`);
}
const d0 = f.deals[0].inputs;
check(ST.rateRiseNote({ ...d0, floatingRate: false }) === null && ST.rateRiseNote({ ...d0, hedgingType: "none" }) === null, "no note on a fixed loan or a floating loan with no hedge");
const loose = ST.rateRiseNote({ ...d0, capStrikeRatePct: 20, capStrikeRatesByYear: [] });
check(loose === null, "no note when the cap is far above SOFR (a rise reaches the borrower every year)");
const noRenew = ST.rateRiseNote({ ...d0, capTermYears: 2, capReplacementCost: 0, capReplacementCosts: [] });
check(noRenew && !noRenew.full && noRenew.openYears[0] === 3 && /only in years? 3/.test(noRenew.text), `a cap that runs out after year 2 says which years a rise counts ("${noRenew?.text}")`);
const swap = ST.rateRiseNote({ ...d0, hedgingType: "swap", swapFixedRatePct: 6.1, swapTermYears: 99 });
check(swap?.kind === "swap" && swap.full && /swapped to a fixed 6\.10%/.test(swap.text), `a swapped loan says so ("${swap?.text}")`);
// A hand-made capped loan with SOFR below the strike: the rise passes until the cap.
const room = { ...d0, sofrForwardCurve: [], indexRatePct: 3, spreadPct: 2, capStrikeRatePct: 6, capStrikeRatesByYear: [] };
check(near(C.getEffectiveRate(room, 1) * 100, 5) && near(C.getEffectiveRate(ST.applyStress(room, { ...none, rateDelta: 50 }), 1) * 100, 5.5) && near(C.getEffectiveRate(ST.applyStress(room, { ...none, rateDelta: 300 }), 1) * 100, 6), "with SOFR 1 point under the strike a rise passes through until the cap: 5.00%, 5.50% at +50 bps, 6.00% at +300 bps");

// ── Return Stress Testing: the asset chosen at the top of the app is listed once ──
const ui = read("components/StressTest.jsx"), page = read("app/page.jsx");
check(/\{!activeInFund && <option value="active">/.test(ui) && /const activeInFund = !!activeId && savedDeals\.some\(\(d\) => d\.id === activeId\)/.test(ui), "the \"active\" entry is listed only when that asset is not one of the portfolio's");
check(/data-chosen-asset=\{activeInFund \? activeId : "active"\}/.test(ui) && /hasPortfolio \? PORTFOLIO_ID : "active";/.test(ui), "the asset is known by its own id, so its factors reach the Portfolio IRR (since 1.3.3.4 the page opens on the whole portfolio)");
check(/savedDeals=\{fundDeals\}\s+(fundTerms=\{[^\n]+\}\s+)?activeId=\{activeDealId\}/.test(page), "the app tells the page which asset is chosen");
check(/data-testid="rate-rise-note"/.test(ui) && /rateRiseNote\(selectedInputs\)/.test(ui), "the note sits under Interest Rate Rise, for the chosen asset");
check(/Cap Strike \(all-in: SOFR strike \+ spread\)/.test(read("components/DealInputs.jsx")), "the detailed inputs name the strike they hold: all-in, SOFR strike + spread");

// ── Capital & dry powder: the parts of "Commitments used incl. plans" add to it ──
const terms = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: SP.SAMPLE_FUND_NAME, targetEquity: SP.SAMPLE_FUND_COMMITMENTS, ...f.termsPatch };
const ledger = S.sampleFundData(f.deals, terms, { todayISO: T, valuations: f.valuations }).capitalActivity;
const fd = fundDates(terms);
const sum = (xs) => xs.reduce((s, x) => s + x.amount, 0);
const modelCalls = [
  ...f.deals.map((d) => ({ date: d.inputs.acquisitionDate, amount: C.underwrite(d.inputs).debt.equityRequired, purchase: true, dealId: d.id })),
  { date: "2027-06-30", amount: 1_250_000 }, // a need after today, to see the fourth part
];
for (const [name, act, calls] of [["the sample ledger", ledger, modelCalls], ["the ledger without its last two draws", ledger.slice(0, -2), modelCalls], ["a ledger with a call", [...ledger, { id: "t", date: "2026-10-01", type: "call", amount: 3_000_000, purpose: "fees" }], modelCalls]]) {
  const cap = CA.actualCapital(act, { todayISO: T, ipEndISO: fd.investmentPeriodEnd, commitments: terms.targetEquity, modelCalls: calls });
  const parts = CA.commitmentsUsedParts(cap);
  check(parts[0].id === "called" && near(sum(parts), cap.projectedCalls, 0.01), `${name}: ${parts.map((p) => `${Math.round(p.amount)} ${p.label}`).join(" + ")} = ${Math.round(cap.projectedCalls)}`);
}
const capS = CA.actualCapital(ledger, { todayISO: T, ipEndISO: fd.investmentPeriodEnd, commitments: terms.targetEquity, modelCalls });
check(capS.calledToDate === 0 && capS.lineToday > 0 && CA.commitmentsUsedParts(capS).some((p) => p.id === "line" && near(p.amount, capS.lineToday)), `on the sample fund nothing is called and the purchases are on the sub line (${Math.round(capS.lineToday)}): the user's own reading`);
check(CA.commitmentsUsedParts(CA.actualCapital(ledger.slice(0, -2), { todayISO: T, ipEndISO: fd.investmentPeriodEnd, commitments: terms.targetEquity, modelCalls })).some((p) => p.id === "untagged"), "a purchase no entry is tagged to is its own part");
const fa = read("components/FundAnalysis.jsx");
check(/data-testid="commitments-used-parts">\{commitmentsUsedParts\(capital\)\.map/.test(fa) && !/Called \+ line\$\{/.test(fa), "the card lists the parts as amounts under the figure");

// ── How this works and the manual ──
const HW = j(R + "/lib/howItWorks.js");
check(/^1\.3\.3\.[3-9](\.\d+)*$|^1\.3\.[4-9]|^1\.[4-9]|^[2-9]\./.test(j(R + "/lib/version.js").APP_VERSION) && JSON.parse(read("package.json")).version === j(R + "/lib/version.js").APP_VERSION, "the version is 1.3.3.3 or later, the same in package.json");

console.log(fail ? `${fail} FAILED` : "ALL PASS");
process.exit(fail ? 1 : 0);
