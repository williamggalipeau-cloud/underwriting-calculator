// R1: what the review round of 1.3.3.5.2 found around the sold sample asset (docs/review-1.3.3.5.2/round1: bug hunt
// B1-B4, B8, B9; accounting AC2, AC6; financial F2; walk-through D2). The release made the sold asset's last model
// year the 15 days it was held (bought 6/15/2022, sold 6/30/2026); several pages still read that year as a whole
// one ending 6/15/2027.
// Every expected figure is worked here from the dates and the cash flows, not by the function under test.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const C = lib("calculations"), D = lib("distributions"), HY = lib("holdYears"), GE = lib("gpEconomics"), FP = lib("fundPlan"), BP = lib("businessPlan"), DSP = lib("dispositions"), UA = lib("uwActual"), SVD = lib("sampleVentureData");
const F = firm();
const deal = F.deals.find((d) => d.id === "sample-jv-1"), raw = F.raw.find((d) => d.id === "sample-jv-1"), terms = F.funds[F.JV];
const inp = deal.inputs, ACQ = inp.acquisitionDate, SOLD = inp.realizedSaleDate;
ok(ACQ === "2022-06-15" && SOLD === "2026-06-30" && deal.irrFlows.length === 6, `control: the sold sample asset was bought ${ACQ}, sold ${SOLD}, and its model runs 5 years (the fifth is the 15 days held)`);
const day = (iso) => Date.parse(`${iso}T00:00:00Z`) / 864e5;
// My own XIRR (Actual/365, bisection).
const myXirr = (flows) => { const t0 = day(flows[0].date); const f = (r) => flows.reduce((s, x) => s + x.amount / (1 + r) ** ((day(x.date) - t0) / 365), 0); let lo = -0.99, hi = 10; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; f(m) > 0 ? (lo = m) : (hi = m); } return (lo + hi) / 2; };
const anniversaries = [0, 1, 2, 3, 4].map((i) => `${2022 + i}-06-15`);
const dates = [...anniversaries, SOLD];

// B1: Distribution Analysis. Sold on 6/30/2026: held in the quarter that ends that day, sold in every later one.
for (const [q, want] of [["2026-06-30", false], ["2026-09-30", true], ["2026-12-31", true], ["2027-03-31", true], ["2027-06-30", true]]) {
  const r = D.assetDistributable(deal, terms, q);
  ok((r.status === "sold") === want, `B1: in the quarter ending ${q} the asset is ${want ? "sold" : "still held"} (status "${r.status}")`);
}

// B3: a hold year never runs past the sale. Year 5 by hand: 6/15/2026 to 6/30/2026, all in 2026.
const s5 = HY.holdYearShares(ACQ, 4, SOLD);
ok(s5.length === 1 && s5[0][0] === "2026" && Math.abs(s5[0][1] - 1) < 1e-12, `B3: the sold asset's fifth hold year is all in 2026 (${JSON.stringify(s5)})`);
// Year 4 (6/15/2025 to 6/15/2026) by days: 200 days in 2025, 165 in 2026.
const s4 = HY.holdYearShares(ACQ, 3, SOLD);
ok(Math.abs(s4.find(([y]) => y === "2025")[1] - 200 / 365) < 1e-9 && Math.abs(s4.find(([y]) => y === "2026")[1] - 165 / 365) < 1e-9, "B3: an earlier year is still shared by days (200 of 365 days of year 4 in 2025, 165 in 2026)");
const sNo = HY.holdYearShares(ACQ, 4);
ok(sNo.length === 2 && Math.abs(sNo.find(([y]) => y === "2027")[1] - 165 / 365) < 1e-9, "control: with no sale date the fifth year runs to 6/15/2027 and 165 of its 365 days are in 2027 (the fault)");
const und = C.underwrite({ ...inp, holdPeriodYears: 5 });
const noi = und.annualCashFlows.slice(0, 5).map((c) => c.noi);
const byYear = HY.addByCalendarYear({}, ACQ, noi, SOLD);
ok(!(byYear["2027"] > 0) && Math.abs(Object.values(byYear).reduce((s, v) => s + v, 0) - noi.reduce((s, v) => s + v, 0)) < 0.01, `B3: none of the sold asset's NOI is in 2027, and the calendar years add to its hold years ($${Math.round(noi.reduce((s, v) => s + v, 0)).toLocaleString("en-US")})`);
// 2026 by hand: 165/365 of year 4 plus all of the 15 days.
ok(Math.abs(byYear["2026"] - (noi[3] * 165 / 365 + noi[4])) < 0.01, `B3: its 2026 NOI is 165/365 of year 4 plus the 15 days ($${Math.round(byYear["2026"]).toLocaleString("en-US")})`);

// B2 / AC6: GP Economics books the sale's promote and co-invest profit in the year of the sale, 2026.
const ge = GE.fundGpEconomics(F.JV, F.of(F.JV), terms, { todayISO: TODAY });
const a = ge.assets.find((x) => x.id === "sample-jv-1");
ok(a.exit === SOLD && a.sold === true, `B2: GP Economics has the asset's exit on its sale date (${a.exit})`);
const y26 = ge.years.find((y) => String(y.year) === "2026"), y27 = ge.years.find((y) => String(y.year) === "2027");
const others27 = ge.assets.filter((x) => x.id !== "sample-jv-1" && String(x.exit).slice(0, 4) === "2027");
ok(a.promote + a.coinvest > 1e6 && Math.abs((y26?.promote ?? 0) + (y26?.coinvest ?? 0) - (a.promote + a.coinvest)) < 1 && Math.abs((y27?.promote ?? 0) + (y27?.coinvest ?? 0) - others27.reduce((s, x) => s + x.promote + x.coinvest, 0)) < 1,
  `B2: 2026 holds the sold asset's promote and co-invest profit ($${Math.round(a.promote + a.coinvest).toLocaleString("en-US")}) and 2027 holds only the assets sold in 2027`);
// The property management fee of the 15 days was all earned by the sale; none of the asset's fees fall in 2027.
const fees27 = und.annualCashFlows[4].managementFee;
ok(fees27 > 0, "control: the 15 days carry a property management fee");
const pmTotal = und.annualCashFlows.slice(0, 5).reduce((s, c) => s + Math.max(0, c.managementFee ?? 0), 0);
const soldOnly = GE.fundGpEconomics(F.JV, [deal], terms, { todayISO: TODAY });
ok(!(soldOnly.years.find((y) => String(y.year) === "2027")?.pm > 0.005) && Math.abs(soldOnly.years.reduce((s, y) => s + (y.pm ?? 0), 0) - pmTotal) < 0.01, `B3: with the sold asset alone, no property management fee is in 2027 and the years add to its fee over the hold ($${Math.round(pmTotal).toLocaleString("en-US")})`);
ok(Math.abs((soldOnly.feesToDateByType?.pm ?? NaN) - pmTotal) < 0.01, `B2: the property management fee earned to date is the whole fee over the hold, the sale being behind us ($${Math.round(soldOnly.feesToDateByType?.pm ?? NaN).toLocaleString("en-US")} against $${Math.round(pmTotal).toLocaleString("en-US")})`); // follow-up review T2: the earlier check read fields that do not exist

// B3 (fund plan, follow-up review T2): the fund projection ends the sold asset at its sale, not five years from
// closing, and puts none of its NOI after the sale. By hand from the dates: exit 6/30/2026; its 2026 NOI is 165/365 of
// year 4 plus the 15 days of year 5, as above; nothing in 2027.
const proj = FP.fundProjection([deal], terms, { todayISO: TODAY });
const pa = proj.assets.find((x) => x.id === "sample-jv-1");
ok(pa?.exit === SOLD, `B3: the fund projection ends the sold asset at its sale (${pa?.exit}, expected ${SOLD})`);
const p26 = proj.years.find((y) => String(y.year) === "2026")?.noi ?? NaN, p27 = proj.years.find((y) => String(y.year) === "2027")?.noi ?? 0;
ok(Math.abs(p26 - (noi[3] * 165 / 365 + noi[4])) < 0.01 && !(p27 > 0.005), `B3: in the fund projection its 2026 NOI is $${Math.round(p26).toLocaleString("en-US")} (165/365 of year 4 plus the 15 days) and 2027 holds none ($${Math.round(p27)})`);

// B4 / AC2 / F2: one project IRR on Asset Return. The waterfall is on the same dated flows as the asset's IRR.
const mine = myXirr(deal.irrFlows.map((amount, i) => ({ date: dates[i], amount }))) * 100;
ok(Math.abs(mine - 21.76) < 0.01, `control: my own XIRR on the dated flows is ${mine.toFixed(2)}% (equity on 6/15/2022, each year's cash on its anniversary, the last 15 days and the net proceeds on 6/30/2026)`);
ok(Math.abs(und.returns.irr - mine) < 0.01 && und.waterfall && Math.abs(und.waterfall.projectIRR - mine) < 0.01, `B4: the asset's IRR (${und.returns.irr.toFixed(2)}%) and its waterfall's project IRR (${und.waterfall?.projectIRR.toFixed(2)}%) are both that figure`);
const lpMine = myXirr(und.waterfall.lpFlows.map((amount, i) => ({ date: dates[i], amount }))) * 100, gpMine = myXirr(und.waterfall.gpFlows.map((amount, i) => ({ date: dates[i], amount }))) * 100;
ok(Math.abs(und.waterfall.lpIRR - lpMine) < 0.01 && Math.abs(und.waterfall.gpIRR - gpMine) < 0.01 && lpMine < mine && gpMine > mine, `B4: the LP and GP IRRs are on the dates too (LP ${und.waterfall.lpIRR.toFixed(2)}%, GP ${und.waterfall.gpIRR.toFixed(2)}%; mine ${lpMine.toFixed(2)}% and ${gpMine.toFixed(2)}%)`);
ok(Math.abs(und.waterfall.lpTotalDistributions + und.waterfall.gpTotalDistributions - deal.irrFlows.slice(1).filter((x) => x > 0).reduce((s, x) => s + x, 0)) < 1, "B4: the LP and GP distributions add to the asset's distributions (no cash appears or vanishes in the split)");
// The preferred return runs 4.04 years, not 5: the LP's pref on its capital by hand is below five whole years of it.
const un = C.underwrite({ ...inp, realizedSalePrice: 0, realizedSaleDate: "", realizedSellingCosts: 0, dispositions: [], holdPeriodYears: 5 });
ok(un.waterfall && Math.abs(un.waterfall.projectIRR - C.calcIRR(un.irrFlows) * 100) < 1e-9, "control: an asset with no dated sale keeps the waterfall a year apart, as before");
// Underwritten vs. actual (Portfolio Return, Asset Return): the actual IRR of the sold asset is the dated one.
const ua = UA.underwrittenVsActual ? UA.underwrittenVsActual(raw.inputs, { todayISO: TODAY }) : null;
const sc = UA.scenario(inp);
ok(Array.isArray(sc.dates) && sc.dates.at(-1) === SOLD && Math.abs(sc.returns.irr - mine) < 0.01, `AC2: the model side of "Underwritten vs. actual" is dated (${sc.returns.irr.toFixed(2)}%)`); void ua;
// AC2 (follow-up review T2): the actual-plus-projected side is dated too. Its own flows, XIRR'd here on the cash flow
// dates (anniversaries and the sale), give its IRR; the equal-period answer would read the 15-day last year as a year.
const app = UA.actualPlusProjected(inp, TODAY);
const appFlows = [-app.model.returns.equity, ...app.years.map((y, i) => y.cashFlow + (i === app.years.length - 1 ? app.model.exitReversion : 0))];
const appMine = myXirr(appFlows.map((amount, i) => ({ date: dates[i], amount }))) * 100;
ok(appFlows.length === dates.length && Math.abs(app.returns.irr - appMine) < 0.01, `AC2: "Underwritten vs. actual", actual plus projected, is on the cash flows' dates (${app.returns.irr.toFixed(2)}% against ${appMine.toFixed(2)}% worked here)`);
// Follow-up review P2: the sold asset's 15-day last year, with June's actuals in, is all actual. Its NOI is June's
// actual NOI as saved on the asset (read here from the asset's own actuals), not June plus 11/12 of the model's 15 days.
const juneActual = Number(inp.businessPlan?.actuals?.["2026-06"]?.noi);
const y5 = app.years[4];
ok(Number.isFinite(juneActual) && y5.status === "actual" && Math.abs(y5.noi - juneActual) < 0.01, `P2: the sold asset's part year is all actual, at June's actual NOI ($${Math.round(y5.noi).toLocaleString("en-US")} ${y5.status}; June's actual $${Math.round(juneActual).toLocaleString("en-US")})`);

// B8: a part sale and a whole sale use one "under a year" rule: whole calendar years.
const part = (date) => DSP.offerReturns({ ...inp, realizedSalePrice: 0, realizedSaleDate: "", dispositions: [] }, { scope: "partial", unitIds: [inp.units[0].id] }, { date, net: 390000 });
const onAnn = part("2023-06-15"), dayBefore = part("2023-06-14");
ok(onAnn && onAnn.underOneYear === false && onAnn.irr != null, `B8: a part sale on the first anniversary is one year held: an IRR is shown (${onAnn?.irr?.toFixed(1)}%)`);
ok(dayBefore && dayBefore.underOneYear === true && dayBefore.irr === null, "B8: the day before the anniversary it is under a year: n/m");

// B9 (follow-up review N2-1, N2-6): the sale month holds the part year the asset was held, so the budget's months add
// up to the model's years. By hand: June 2026 is the 15 days' NOI ($222,772 = noi[4]); every month from closing to the
// sale adds to the five hold years' NOI; the grossed-up taxes in June are the year's taxes x 15/365, under May's.
const budget = BP.budgetFromModel(inp, { label: "t", at: `${TODAY}T12:00:00.000Z` });
const june = BP.budgetMonth(budget, "2026-06"), may = BP.budgetMonth(budget, "2026-05");
ok(june && Math.abs(june.noi - noi[4]) < 1, `B9: June 2026 budget NOI is the 15 days held ($${Math.round(june?.noi).toLocaleString("en-US")}; the part year $${Math.round(noi[4]).toLocaleString("en-US")}; May $${Math.round(may.noi).toLocaleString("en-US")})`);
let monthSum = 0;
for (let k = 0; k < 60; k++) { const m = BP.budgetMonth(budget, BP.addMonths(ACQ.slice(0, 7), k)); if (m) monthSum += m.noi; }
ok(Math.abs(monthSum - noi.reduce((t, v) => t + v, 0)) < 1, `B9: the budget's months from closing to the sale add up to the five hold years' NOI ($${Math.round(monthSum).toLocaleString("en-US")})`);
const taxYear = (Number(inp.realEstateTaxPSF) || 0) * (Number(inp.squareFootage) || 0);
ok(taxYear > 0 && Math.abs(-june.taxes - taxYear * 15 / 365) < taxYear * 0.002 && -june.taxes < -may.taxes, `B9: June's taxes are the year's for the 15 days ($${Math.round(-june.taxes).toLocaleString("en-US")}; $${Math.round(taxYear).toLocaleString("en-US")} x 15/365 = $${Math.round(taxYear * 15 / 365).toLocaleString("en-US")}; May $${Math.round(-may.taxes).toLocaleString("en-US")}), not 24 months' worth`);
ok(BP.budgetMonth(budget, "2026-07") === null, "B9: there is no budget month after the sale");
const acts = SVD.sampleVentureActuals(inp, { todayISO: TODAY });
ok(acts["2026-06"] && !acts["2026-07"] && Math.abs(acts["2026-06"].noi - noi[4]) < 1, `B9: the sample actual for June 2026 is the 15 days held ($${Math.round(acts["2026-06"]?.noi).toLocaleString("en-US")}), and there is none after the sale`);
// H3 (follow-up bug hunt): other sale dates. A sold asset's last year takes the business plan's month slots from its
// anniversary month to the sale month, both counted. By hand for each case: the months with a budget, and that the
// months add up to the hold years' NOI.
const caseOf = (acq, sold) => { const t = C.realizedSaleTiming({ ...inp, acquisitionDate: acq, realizedSaleDate: sold }); const x = { ...inp, acquisitionDate: acq, realizedSaleDate: sold, holdPeriodYears: t.modelYears }; const r = C.underwrite(x); return { x, r, b: BP.budgetFromModel(x, { label: "t", at: `${TODAY}T12:00:00.000Z`, results: r }) }; };
const slots = (b, from, n) => Array.from({ length: n }, (_, k) => BP.addMonths(from, k)).filter((m) => BP.budgetMonth(b, m));
const sumTies = (c) => { let t = 0; for (let k = 0; k < 72; k++) { const m = BP.budgetMonth(c.b, BP.addMonths(c.x.acquisitionDate.slice(0, 7), k)); if (m) t += m.noi; } return Math.abs(t - c.r.annualCashFlows.slice(0, c.x.holdPeriodYears).reduce((s2, cf) => s2 + cf.noi, 0)) < 1; };
for (const [acq, sold, first, last, n] of [
  ["2022-06-15", "2026-01-24", "2025-06", "2026-01", 8],  // the sale later in its month than the purchase day
  ["2022-06-01", "2026-01-31", "2025-06", "2026-01", 8],  // bought on the 1st: eight months held, not nine
  ["2022-06-15", "2026-01-10", "2025-06", "2026-01", 8],  // the sale earlier in its month: January still has a budget
  ["2022-06-15", "2026-06-10", "2025-06", "2026-06", 13], // five days short of the anniversary: thirteen slots
]) {
  const c = caseOf(acq, sold), got = slots(c.b, "2025-01", 24);
  ok(got.filter((m) => m >= first)[0] === first && got.at(-1) === last && got.filter((m) => m >= first).length === n && sumTies(c), `H3: bought ${acq}, sold ${sold}: the last year's budget months run ${first} to ${last} (${n}; got ${got.filter((m) => m >= first)[0]} to ${got.at(-1)}, ${got.filter((m) => m >= first).length}), and the months add up to the hold years' NOI`);
}
// H3-1: actual plus projected, with actuals equal to the budget through December 2025 (seven of the last year's eight
// months), gives the model's last-year NOI: by hand, 7/8 of it actual and 1/8 from the model.
{
  const c = caseOf("2022-06-15", "2026-01-24");
  const acts2 = {}; for (let k = 0; k < 72; k++) { const m = BP.addMonths("2022-07", k); if (m > "2025-12") break; const bm = BP.budgetMonth(c.b, m); if (bm) acts2[m] = bm; }
  const ap = UA.actualPlusProjected({ ...c.x, businessPlan: { ...(c.x.businessPlan ?? {}), actuals: acts2 } }, "2025-12-31");
  const lastModel = c.r.annualCashFlows[c.x.holdPeriodYears - 1].noi;
  ok(Math.abs(ap.years.at(-1).noi - lastModel) < 1, `H3: actual plus projected with actuals on budget gives the model's last-year NOI ($${Math.round(ap.years.at(-1).noi).toLocaleString("en-US")} against $${Math.round(lastModel).toLocaleString("en-US")})`);
}
const full = BP.budgetFromModel(un.annualCashFlows ? { ...inp, realizedSalePrice: 0, realizedSaleDate: "", dispositions: [] } : inp, { label: "t", at: `${TODAY}T12:00:00.000Z` });
ok(Math.abs(BP.budgetMonth(full, "2026-06").noi * 12 - full.years[4].lines.noi) < 1, "control: a whole year's month is still the year over 12");

// D2: Track Record's "vs. last valuation" is against the last valuation BEFORE the sale. By hand from the marks.
const rows = DSP.trackRecord(F.raw, F.valuations), row = rows.find((r) => r.dealId === "sample-jv-1" || r.id === "sample-jv-1" || /Gateway/.test(r.asset ?? ""));
const marks = Object.entries(F.valuations["sample-jv-1"] ?? {}).filter(([q, m]) => /^\d{4}-\d\d-\d\d$/.test(q) && q < SOLD && Number(m?.value) > 0).sort(([x], [y]) => (x < y ? -1 : 1));
const lastBefore = marks.at(-1);
ok(row && lastBefore && row.lastMark.quarter === lastBefore[0] && lastBefore[0] < SOLD && Math.abs(row.vsMarkPct - (row.salePrice / Number(lastBefore[1].value) - 1) * 100) < 1e-6, `D2: the sale price is compared with the ${lastBefore?.[0]} valuation, the last before the sale (${row?.vsMarkPct?.toFixed(1)}%)`);
done();
