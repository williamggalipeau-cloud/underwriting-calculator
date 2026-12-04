// 1.2.11: Value by method (lib/valuationMethods.js): a value worked out by the app, beside the value an asset carries.
//   A. Each method against the figures it reads: the Cash Flow tab, the Valuation screen's NOI, the rent roll.
//   B. It is an addition: with no "Use", every valuation, NAV and return is exactly as before; an appraisal is never touched.
//   C. Using a worked value for Q1 or Q3, and taking it off again.
//   D. The same worked value on the screen's table, in the Excel file, in the PDF's rows and in Chat.
//   E. Settings, where the rates start, the sample assets, and the wiring.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.5) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;
const sum = (xs) => xs.reduce((s, x) => s + (Number(x) || 0), 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1)));
const sameKeys = (a, b) => same(sorted(a), sorted(b)); // the same entry, whatever order its fields are in

const VM = j(R + "/lib/valuationMethods.js"), V = j(R + "/lib/valuations.js"), C = j(R + "/lib/calculations.js");
const CFS = j(R + "/lib/cashFlowStatement.js"), LH = j(R + "/lib/leaseHistory.js"), AM = j(R + "/lib/assetMedia.js");
const SP = j(R + "/lib/samplePortfolio.js"), SVM = j(R + "/lib/sampleValueMethod.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const SFD = j(R + "/lib/sampleFundData.js");

// The sample portfolio a little later than today, so a first quarter has ended on assets held over six months.
const T = "2027-04-15", Q1 = "2027-03-31", Q4 = "2026-12-31", Q3 = "2026-09-30";
const f = buildSampleFund({ todayISO: T });
const deals = f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));
const FUND = SP.SAMPLE_FUND_NAME;
const terms0 = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: FUND, targetEquity: SP.SAMPLE_FUND_COMMITMENTS, ...f.termsPatch, delinquency: f.credit.delinquency };
const terms = { ...terms0, ...SFD.sampleFundData(f.deals, terms0, { todayISO: T, valuations: f.valuations }) };
const val = V.fundValuation(deals, f.valuations, terms, { todayISO: T });
const asset = (id) => val.assets.find((a) => a.id === id);
const worked = (d, asOf, a = asset(d.id)) => VM.workedValues(d, a, { asOf, row: a.byQuarter.get(asOf) });
const held = (asOf) => deals.filter((d) => asset(d.id)?.byQuarter.has(asOf));

// ── A. Each method against what it reads ──
{
  check(near(VM.yearsPurchase(0.05, 10), 7.7217, 0.0001) && VM.yearsPurchase(0.05, 0) === 0 && near(VM.presentValue(0.05, 10), 0.61391, 0.00001) && VM.presentValue(0.05, -3) === 1, "years' purchase and present value are the textbook figures");
  let n = 0;
  for (const d of held(Q1)) {
    const a = asset(d.id), row = a.byQuarter.get(Q1), w = worked(d, Q1), b = w.basis, s = w.settings;
    const r = C.underwrite(d.inputs), st = CFS.buildCashFlowStatement(d.inputs, r);
    const name = d.inputs.propertyName;
    n++;
    // Discounted cash flow: the Cash Flow tab's own line, year by year.
    const m = w.byId.dcf;
    check(m.available && m.rows.length === b.hold - b.year + 1 && m.rows.every((x) => near(x.cashFlow, st.rows[x.year - 1].unleveredOp * x.share, 0.01) && near(x.noi, st.rows[x.year - 1].noi * x.share, 0.01) && x.share > 0 && x.share <= 1) && m.rows.slice(1).every((x) => x.share === 1),
      `${name}: each discounted year is the Cash Flow tab's cash flow before debt (the part of the current year still to come, then whole years)`);
    const d0 = s.discountRatePct / 100;
    const byHand = sum(m.rows.map((x) => x.cashFlow / Math.pow(1 + d0, x.years))) + m.sale.net / Math.pow(1 + d0, m.sale.years) - b.undrawn;
    check(near(m.value, byHand, 0.01) && near(m.flowsPv + m.sale.pv - m.undrawn, m.gross, 0.01) && near(m.sale.years, b.hold - b.elapsed, 1e-9) && near(m.undrawn, C.capexUndrawnAt(r, b.months), 0.01),
      `${name}: the value is those cash flows and the sale, discounted, less the capital budget not yet drawn`);
    // With the plan's own exit cap rate, the sale is the Cash Flow tab's sale to the dollar.
    const plan = VM.dcfValue(b, { ...s, exitCapPct: b.planCapPct });
    check(near(plan.sale.gross, r.returns.exitValue, 0.01) && near(plan.sale.costs, r.returns.sellingCosts, 0.01) && near(plan.sale.net, st.rows.at(-1).sale - st.rows.at(-1).saleCosts, 0.01), `${name}: at the plan's exit cap rate the sale is the Cash Flow tab's sale and selling costs`);
    // At acquisition, at the plan's own return before debt, the plan is worth what was paid.
    const b0 = VM.methodBasis(d, { asOf: a.acq, acq: a.acq });
    const at0 = VM.dcfValue(b0, { ...VM.methodDefaults(b0), discountRatePct: st.unlevered.irr, exitCapPct: b0.planCapPct });
    check(near(at0.flowsPv + at0.sale.pv, st.unlevered.invested, Math.max(5, st.unlevered.invested * 1e-6)) && b0.year === 1 && at0.rows.length === b0.hold, `${name}: on the purchase date, at the Cash Flow tab's unlevered IRR, the cash flows are worth the all-cash amount invested (${Math.round(at0.flowsPv + at0.sale.pv)} / ${Math.round(st.unlevered.invested)})`);
    // Initial yield: the Valuation screen's forward NOI; at the cap rate the value implies, it gives the value carried.
    const iy = VM.initialYieldValue(b, { ...s, initialYieldPct: row.impliedCap });
    check(near(w.byId.initial.noi, row.fwdNOI, 0.01) && near(iy.value, row.value, 0.5) && near(w.byId.initial.value, row.fwdNOI / (s.initialYieldPct / 100), 0.01), `${name}: initial yield reads the Valuation screen's forward NOI, and at its implied cap rate gives the value carried`);
    const act = AM.actualNoi(d.inputs, Q1);
    check(act.months > 0 ? near(w.byId.initial.onActual, act.noi / (s.initialYieldPct / 100), 0.01) && near(w.byId.initial.actualNoi, act.noi, 0.01) : !isFinite(w.byId.initial.onActual), `${name}: the second value is the same yield on the actual NOI the Valuation screen shows`);
    // The rent roll, as the Rent Roll reads it on the date.
    const units = LH.unitsToday(d.inputs, Q1), k = 1 - s.costPct / 100, lines = w.byId.term.lines;
    const occ = units.filter((u) => u.leaseStatus === "occupied");
    check(lines.length === units.length && near(sum(lines.map((l) => l.sf)), sum(units.map((u) => Number(u.squareFeet) || 0)), 0.01) && near(w.byId.term.totals.passing, sum(occ.map((u) => u.squareFeet * u.currentRentPSF)) * k, 0.01)
      && lines.every((l, i) => l.unit === units[i].name && l.occupied === (units[i].leaseStatus === "occupied") && (!l.occupied || l.leaseEnd === (units[i].leaseEnd || ""))), `${name}: the two rent-roll methods read every unit, tenant, rent and lease end of the rent roll on the date`);
    // Term and reversion, by hand.
    const ty = s.termYieldPct / 100, ry = s.reversionYieldPct / 100;
    const trHand = sum(lines.map((l) => l.passing * VM.yearsPurchase(ty, l.years) + (l.market / ry) * VM.presentValue(ry, l.years)));
    check(near(w.byId.term.value, trHand, 0.01) && near(w.byId.term.term + w.byId.term.reversion, w.byId.term.gross, 0.01), `${name}: term and reversion is each lease's rent for its term plus market rent after, added up`);
    // Hardcore, by hand; with one yield for everything the two rent-roll methods are the same sum cut two ways.
    const hy = s.hardcoreYieldPct / 100, sy = s.topSliceYieldPct / 100;
    const hcHand = sum(lines.map((l) => (l.passing > l.market ? l.market / hy + (l.passing - l.market) * VM.yearsPurchase(sy, l.years) : l.passing / hy + ((l.market - l.passing) / sy) * VM.presentValue(sy, l.years))));
    const one = { ...s, termYieldPct: 7, reversionYieldPct: 7, hardcoreYieldPct: 7, topSliceYieldPct: 7 };
    check(near(w.byId.hardcore.value, hcHand, 0.01) && near(VM.termReversionValue(b, one).value, VM.hardcoreValue(b, one).value, 0.01), `${name}: hardcore is the layers added up, and at one yield throughout it equals term and reversion`);
    // The yields on a value: the equivalent yield gives the value back.
    const y = w.byId.term.yields, eq = y.equivalentPct / 100;
    check(near(sum(lines.map((l) => l.passing * VM.yearsPurchase(eq, l.years) + (l.market / eq) * VM.presentValue(eq, l.years))), w.byId.term.gross, 1) && near(y.initialPct, (w.byId.term.totals.passing / w.byId.term.gross) * 100, 1e-6) && near(VM.equivalentYieldPct(VM.termReversionValue(b, one).lines, VM.termReversionValue(b, one).gross), 7, 0.0001),
      `${name}: the equivalent yield, used for both parts, gives the same value (${y.equivalentPct.toFixed(2)}%)`);
    // The range table's middle is the value; a higher rate is a lower value.
    const rg = w.range, mid = rg.rows[rg.mid[0]].values[rg.mid[1]];
    check(near(mid, w.chosen.value, 0.01) && rg.rows.every((x) => x.values.every((v, i) => i === 0 || v < x.values[i - 1])), `${name}: the range's middle cell is the worked value, and values fall as the rate rises`);
    // Buyer's costs come off every method the same way.
    const bc = VM.workedValues({ ...d, inputs: { ...d.inputs, valueMethod: { ...(d.inputs.valueMethod ?? {}), buyersCostsPct: 5 } } }, a, { asOf: Q1, row });
    check(bc.methods.every((x, i) => near(x.value, w.methods[i].value / 1.05, 0.01) && near(x.gross, w.methods[i].gross, 0.01)), `${name}: buyer's costs of 5% take every method's value to value ÷ 1.05`);
  }
  check(n >= 6, `the methods ran on every sample asset valued at ${Q1} (${n})`);
  // A lease that has ended holds over and reverts at once; a vacant unit waits out its downtime; an over-rented unit's overage is for the term only.
  const d = deals[0], a = asset(d.id), b = VM.methodBasis(d, { asOf: Q1, acq: a.acq });
  const unit = (u) => ({ ...b, units: [{ name: "X", squareFeet: 1000, tenantName: "T", downtimeBetweenLeases: 6, ...u }], marketRentPSF: 20 });
  const s = { ...VM.methodDefaults(b), costPct: 0, termYieldPct: 6, reversionYieldPct: 8, hardcoreYieldPct: 6, topSliceYieldPct: 8, buyersCostsPct: 0 };
  const ended = VM.termReversionValue(unit({ leaseStatus: "occupied", currentRentPSF: 10, leaseEnd: "2027-01-31" }), s);
  check(ended.lines[0].years === 0 && near(ended.value, 20000 / 0.08, 0.01), "a lease that ended before the date reverts to market rent at once");
  const vac = VM.termReversionValue(unit({ leaseStatus: "vacant", currentRentPSF: 0 }), s);
  check(near(vac.lines[0].years, 0.5, 1e-9) && vac.lines[0].passing === 0 && near(vac.value, (20000 / 0.08) * Math.pow(1.08, -0.5), 0.01), "a vacant unit earns market rent after its downtime between leases");
  const over = VM.hardcoreValue(unit({ leaseStatus: "occupied", currentRentPSF: 30, leaseEnd: "2029-03-31" }), s);
  check(over.lines[0].over && near(over.value, 20000 / 0.06 + 10000 * VM.yearsPurchase(0.08, over.lines[0].years), 0.01) && near(over.lines[0].years, 2, 0.01), "a unit let above market: market rent for ever, and the overage for the lease term only");
  check(!VM.termReversionValue({ ...b, units: [] }, s).available && !VM.hardcoreValue({ ...b, units: [] }, s).available && /rent roll/.test(VM.termReversionValue({ ...b, units: [] }, s).why) && !VM.dcfValue({ ...b, elapsed: b.hold }, s).available && !VM.dcfValue({ ...b, sold: true }, s).available,
    "a method that cannot be worked says why: no rent roll, a plan that has ended, an asset that is sold");
}

// ── B. An addition: nothing moves until "Use" is pressed ──
{
  const strip = (d) => { const inputs = { ...d.inputs }; delete inputs.valueMethod; return SP.snapshotDeal(inputs, d.id); };
  const flat = (v) => v.assets.map((a) => a.rows.map((r) => [r.quarterEnd, r.value, r.basis, r.nav, r.irr, r.tvpi, r.debt, r.cost]));
  const fund = (v) => v.quarters.map((q) => [q.quarterEnd, q.gav, q.nav, q.gross.irr, q.net.irr, q.net.lpNav]);
  const withAll = deals.map((d) => SP.snapshotDeal({ ...d.inputs, valueMethod: { method: "hardcore", hardcoreYieldPct: 4, topSliceYieldPct: 5, discountRatePct: 5, exitCapPct: 4, initialYieldPct: 3, termYieldPct: 4, reversionYieldPct: 4, costPct: 2, buyersCostsPct: 6 } }, d.id));
  const v0 = V.fundValuation(deals.map(strip), f.valuations, terms, { todayISO: T }), v1 = V.fundValuation(withAll, f.valuations, terms, { todayISO: T });
  check(same(flat(v0), flat(v1)) && same(fund(v0), fund(v1)) && same(flat(v0), flat(val)), "whatever method and rates are set on the assets, every valuation, NAV and return of the fund is exactly the same");
  check(deals.every((d) => same(C.underwrite(d.inputs).annualCashFlows, C.underwrite(strip(d).inputs).annualCashFlows)), "and the business plan's cash flows are the same");
  const before = JSON.stringify(deals), marksBefore = JSON.stringify(f.valuations);
  for (const d of held(Q1)) worked(d, Q1);
  VM.workedTable(deals, val, Q1);
  check(JSON.stringify(deals) === before && JSON.stringify(f.valuations) === marksBefore, "working the values writes nothing: the assets, their rent rolls and the valuations are untouched");
  const src = read("lib/valuations.js"), report = read("lib/quarterlyReport.js");
  check(!/valuationMethods/.test(src) && !/valuationMethods/.test(report) && !/valuationMethods/.test(read("lib/calculations.js")) && !/valuationMethods/.test(read("lib/riskReport.js")), "the valuation rules, the underwriting and the quarterly and risk reports do not read the worked values");
}

// ── C. Using a worked value for Q1 or Q3 ──
{
  const usable = held(Q1).map((d) => ({ d, a: asset(d.id), u: VM.usableQuarter(asset(d.id), f.valuations[d.id] ?? {}) }));
  const ok = usable.filter((x) => x.u.ok);
  check(ok.length >= 2 && ok.every((x) => x.u.quarterEnd === Q1 && !x.a.byQuarter.get(Q1).heldAtCost && x.a.byQuarter.get(Q1).basis !== "appraisal"), `at ${T} the last quarter is a first quarter, and assets past their six months at cost can take a worked value (${ok.length})`);
  check(usable.filter((x) => !x.u.ok).every((x) => /six months|appraisal/.test(x.u.why)), "an asset still held at cost, or with an appraisal entered for the quarter, cannot");
  // In a Q4 (an appraisal quarter) no asset can.
  const vQ4 = V.fundValuation(deals, f.valuations, terms, { todayISO: "2027-01-20" });
  const q4 = vQ4.assets.filter((a) => a.rows.at(-1)?.quarterEnd === Q4).map((a) => VM.usableQuarter(a, f.valuations[a.id] ?? {}));
  check(q4.length >= 6 && q4.every((u) => !u.ok) && q4.some((u) => /Q2 and Q4 are the independent appraisal/.test(u.why)), "in a fourth quarter no asset can: Q2 and Q4 are the independent appraisal's");
  check(!VM.usableQuarter({ rows: [] }, {}).ok, "nor an asset with no quarter end yet");

  // One asset, with nothing entered for the quarter (the sample has an internal value there; it is taken out for this part).
  const d = ok[0].d, clean = { ...f.valuations, [d.id]: Object.fromEntries(Object.entries(f.valuations[d.id] ?? {}).filter(([q]) => q !== Q1)) };
  const valC = V.fundValuation(deals, clean, terms, { todayISO: T }), a = valC.assets.find((x) => x.id === d.id);
  check(a.byQuarter.get(Q1).basis === "rollforward" && VM.usableQuarter(a, clean[d.id]).ok && !VM.usableQuarter(a, clean[d.id]).entered, "with nothing entered for the quarter it is on the roll-forward, and can take a worked value");
  const w = VM.workedValues(d, a, { asOf: Q1, row: a.byQuarter.get(Q1) }), m = w.chosen, marks0 = clean[d.id];
  const mark = VM.markFromWorked(marks0[Q1], m, { by: "t@example.com", at: "2027-04-15T17:00:00.000Z", asOf: Q1 });
  check(mark.value === Math.round(m.value) && mark.source === "internal" && mark.method === m.id && same(mark.methodRates, m.rates) && mark.methodBy === "t@example.com" && mark.methodAsOf === Q1 && mark.notes === `${m.label}: ${VM.ratesText(m)}` && /\d\.\d\d%/.test(mark.notes),
    "used, the quarter's entry is an internal value with the method, its rates, who chose it and when");
  const marks1 = { ...clean, [d.id]: { ...marks0, [Q1]: mark } };
  const v1 = V.fundValuation(deals, marks1, terms, { todayISO: T }), a1 = v1.assets.find((x) => x.id === d.id), r1 = a1.byQuarter.get(Q1), r0 = a.byQuarter.get(Q1);
  check(r1.value === mark.value && r1.basis === "internal" && near(r1.nav - r0.nav, r1.value - r0.value, 0.01) && r1.debt === r0.debt, "the quarter then carries the worked value as an internal value, and its NAV moves by the same amount");
  check(same(a1.rows.slice(0, -1).map((r) => [r.quarterEnd, r.value, r.basis, r.nav]), a.rows.slice(0, -1).map((r) => [r.quarterEnd, r.value, r.basis, r.nav])) && v1.assets.filter((x) => x.id !== d.id).every((x) => same(x.rows.map((r) => r.value), valC.assets.find((y) => y.id === x.id).rows.map((r) => r.value))),
    "earlier quarters and every other asset are unchanged");
  check(same(a1.schedule, a.schedule) && a1.rows.filter((r) => r.basis === "appraisal").every((r) => r.value === a.byQuarter.get(r.quarterEnd).value), "the appraisal schedule and every appraisal are unchanged");
  const u1 = VM.usableQuarter(a1, marks1[d.id]);
  check(u1.ok && u1.usedMethod === m.id && !u1.entered && Math.abs(worked(d, Q1, a1).chosen.vsCarriedPct) < 0.001, "the screen knows the quarter uses that method, and the worked value is then in line with the value carried");
  const back = VM.clearUsedMark(mark), marks2 = { ...clean, [d.id]: { ...marks0, ...(Object.keys(back).length ? { [Q1]: back } : {}) } };
  const v2 = V.fundValuation(deals, marks2, terms, { todayISO: T });
  check(same(v2.assets.map((x) => x.rows.map((r) => [r.value, r.basis, r.nav])), valC.assets.map((x) => x.rows.map((r) => [r.value, r.basis, r.nav]))) && same(back, {}), "taken off again, the quarter is back on the roll-forward and everything is as it was");
  // The sample's own quarter holds an internal value typed by hand: using a worked value keeps it beside, and taking the worked value off puts it back.
  const typed = f.valuations[d.id][Q1], usedOver = VM.markFromWorked(typed, m, { by: "t@example.com", at: "2027-04-15T17:00:00.000Z", asOf: Q1 });
  check(typed.value > 0 && !typed.method && VM.usableQuarter(asset(d.id), f.valuations[d.id]).entered && usedOver.methodWas.value === typed.value && usedOver.value === Math.round(m.value) && sameKeys(VM.clearUsedMark(usedOver), typed) && sameKeys(VM.clearUsedMark(VM.markFromWorked(usedOver, w.byId.initial, {})), typed),
    "over a value typed by hand, the worked value keeps the typed one beside it, and taking it off (even after changing method) puts the typed value back exactly");
  const kept = VM.clearUsedMark({ ...mark, capex: 12000, appraiser: "A" });
  check(kept.capex === 12000 && kept.appraiser === "A" && !("value" in kept), "anything else entered for the quarter stays");
  const hand = VM.usableQuarter(a, { ...marks0, [Q1]: { value: 5000000, source: "internal" } });
  check(hand.ok && hand.entered && !hand.usedMethod, "a value typed by hand for the quarter is recognised as such");
  const ed = read("components/Valuations.jsx");
  check(/METHOD_MARK_KEYS\.map\(\(k\) => \[k, undefined\]\)/.test(ed) && same(VM.METHOD_MARK_KEYS, ["method", "methodRates", "methodAsOf", "methodBy", "methodAt", "methodWas"]), "typing over a used value by hand takes the method off it");
}

// ── D. The same worked value everywhere ──
(async () => {
  const table = VM.workedTable(deals, val, Q1);
  check(table.length === held(Q1).length && table.every((t) => { const w = worked(deals.find((d) => d.id === t.id), Q1); return t.value === w.chosen.value && t.method === w.settings.method && t.carried === asset(t.id).byQuarter.get(Q1).value && t.dcf === w.byId.dcf.value && t.term === w.byId.term.value && t.hardcore === w.byId.hardcore.value && t.initial === w.byId.initial.value && t.rates === VM.ratesText(w.chosen); }),
    "the table the list, the PDF and the Excel file read is the card's own figures, asset by asset");
  // Excel
  const X = j(R + "/lib/xlsx.js");
  const grid = await X.readXlsxGrid(await VM.workedXlsx(table, { working: table[1].id }).arrayBuffer());
  const hdr = grid.findIndex((r) => r[0] === "Asset"), rows = grid.slice(hdr + 1, hdr + 1 + table.length);
  const numOf = (v) => Number(v);
  check(hdr === 2 && rows.every((r, i) => r[0] === table[i].asset && r[1] === Q1 && numOf(r[2]) === Math.round(table[i].carried) && r[4] === table[i].methodLabel && numOf(r[5]) === Math.round(table[i].value) && numOf(r[8]) === Math.round(table[i].dcf) && numOf(r[9]) === Math.round(table[i].dcf10) && numOf(r[10]) === Math.round(table[i].initial) && numOf(r[12]) === Math.round(table[i].term) && numOf(r[13]) === Math.round(table[i].hardcore) && r[7] === table[i].rates),
    "Excel: one row per asset with the value carried, the method, its rates and every method's value (five since 1.2.15)");
  const t1 = table[1], blocks = grid.filter((r) => String(r[0] ?? "").startsWith(`${t1.asset}: `)).map((r) => r[0]);
  const valueRows = grid.filter((r) => r[0] === "Value ($)").map((r) => numOf(r[1]));
  check(blocks.length === 5 && same(valueRows, t1.worked.methods.map((m) => Math.round(m.value))) && grid.filter((r) => r[0] === "Capital budget not yet drawn").length === 2 && grid.filter((r) => r[1] === "Tenant").length === 2,
    "Excel: then the chosen asset's working for each method, each ending on that method's value");
  const V2 = j(R + "/lib/valuations.js");
  let threw = false; try { V2.marksFromGrid(grid, deals); } catch { threw = true; }
  check(threw, "the Excel file cannot be read back in as valuations by mistake (the import does not accept it)");
  // PDF rows are the same table (the browser test reads the PDF itself).
  check(/worked: workedTable\(fundDeals, val, asOf\)\.map\(\(t\) => \(\{ \.\.\.t, basisWords: basisWords\(t\) \}\)\)/.test(read("components/Valuations.jsx")) && /worked\.map\(\(t\) => \[t\.asset, money\(t\.carried\), t\.basisWords, t\.methodLabel, money\(t\.value\)/.test(read("lib/valuationPdf.js")), "PDF: its Value by method page is written from the same table");
  check(VM.basisWords({ basis: "internal", usedMethod: "dcf" }) === "Internal (DCF (Remaining Hold), used)" && VM.basisWords({ basis: "internal", usedMethod: "term" }) === "Internal (term and reversion, used)" && VM.basisWords({ basis: "appraisal" }) === "Appraisal" && VM.basisWords({ basis: "rollforward" }) === "Roll-forward", "the basis says when a worked value was used");
  // Chat
  const CT = j(R + "/lib/chatTools.js");
  const ctx = { todayISO: T, scopeName: "", funds: { [FUND]: terms }, deals, valuations: f.valuations, pipeline: [], canSeeRisk: true, documents: [], email: "t@example.com", roleWord: "Admin" };
  const out = CT.runTool("get_figures", { topic: "assets", portfolio: null, asset: null, months: null }, ctx).result;
  check(out.assets.length === table.length && out.assets.every((x) => { const t = table.find((y) => y.asset === x.asset); return x.worked_value === Math.round(t.value) && x.worked_value_method === t.methodLabel && x.worked_value_rates === t.rates && x.value === t.carried; }) && /not the value carried/.test(out.about_worked_value),
    "Chat: each asset's worked value, method and rates are the card's, beside the value carried, and it is told which is which");

  // ── E. Settings, starting rates, sample data, wiring ──
  const d = deals[0], a = asset(d.id), row = a.byQuarter.get(Q1), b = VM.methodBasis(d, { asOf: Q1, acq: a.acq });
  const def = VM.methodDefaults(b, row, row.lastAppraisal ? a.byQuarter.get(row.lastAppraisal.quarterEnd) : null);
  const r2 = (n) => Math.round(n * 100) / 100;
  check(def.exitCapPct === r2(d.inputs.exitCapRatePct) && def.reversionYieldPct === def.exitCapPct && def.topSliceYieldPct === def.exitCapPct && def.discountRatePct === r2(d.inputs.exitCapRatePct + d.inputs.annualRentEscalationPct) && def.buyersCostsPct === 0 && def.method === "dcf10", // 1.2.39: the starting method is DCF (10yr)
    "the exit cap, reversion and top slice yields start at the business plan's exit cap rate; the discount rate at that plus the plan's rent growth; no buyer's costs");
  const withCap = VM.methodDefaults(b, { lastAppraisal: { quarterEnd: Q4, value: 1, capRate: 6.1 }, impliedCap: 9 }, { impliedCap: 7 });
  const implied = VM.methodDefaults(b, { lastAppraisal: { quarterEnd: Q4, value: 1 }, impliedCap: 9 }, { impliedCap: 7.123 });
  const none = VM.methodDefaults(b, { lastAppraisal: null, impliedCap: 8.456 }, null);
  check(withCap.initialYieldPct === 6.1 && withCap.termYieldPct === 6.1 && withCap.hardcoreYieldPct === 6.1 && implied.initialYieldPct === 7.12 && none.initialYieldPct === 8.46, "the initial, term and hardcore yields start at the last appraisal's cap rate (entered, else implied), and with no appraisal at the cap rate the value carried implies");
  const last = C.underwrite(d.inputs).annualCashFlows.at(-1);
  check(def.costPct === Math.round(((last.grossRevenue - last.noi) / last.grossRevenue) * 1000) / 10, "owner's costs and vacancy start at the share of gross rent that does not reach NOI in the plan's last year");
  let inp = VM.withSetting(d.inputs, "termYieldPct", 5.5, def);
  inp = VM.withSetting(inp, "method", "term", def);
  check(same(inp.valueMethod, { termYieldPct: 5.5, method: "term" }) && VM.methodSettings(inp, def).termYieldPct === 5.5 && VM.methodSettings(inp, def).method === "term" && VM.methodSettings(inp, def).reversionYieldPct === def.reversionYieldPct, "a rate or method the person sets is saved on the asset, and the rest stay where they start");
  inp = VM.withSetting(VM.withSetting(inp, "termYieldPct", def.termYieldPct, def), "method", "dcf10", def);
  check(!("valueMethod" in inp) && !("valueMethod" in VM.withSetting(d.inputs, "termYieldPct", "", def)), "set back to where it starts, nothing is kept on the asset");
  const junk = VM.methodSettings({ valueMethod: { method: "magic", termYieldPct: -3, discountRatePct: "abc", exitCapPct: 250, costPct: 0 } }, def);
  check(junk.method === def.method && junk.termYieldPct === def.termYieldPct && junk.discountRatePct === def.discountRatePct && junk.exitCapPct === def.exitCapPct && junk.costPct === 0, "a setting that is not a sensible rate or a known method is ignored");
  check(same(VM.METHOD_IDS, ["dcf10", "dcf", "initial", "term", "hardcore"]) && VM.METHODS.every((m) => m.label && m.note && VM.RATE_FIELDS[m.id].length >= 1) && VM.RATE_FIELDS.dcf.map((x) => x.key).join() === "discountRatePct,exitCapPct", "five methods since 1.2.15 (the two discounted cash flows first), each with its rates");

  // Sample data (version 28): one of each method on the sample assets, made by the screen's own function, no rate of its own.
  const fresh = buildSampleFund({ todayISO: T }).deals;
  const methods = fresh.map((x) => x.inputs.valueMethod?.method ?? "dcf10"); // 1.2.39: no method saved means the starting one, DCF (10yr)
  check(SP.SAMPLE_DATA_VERSION >= 28 && ["dcf10", "initial", "term", "hardcore"].every((m) => methods.includes(m)) && fresh.every((x) => !x.inputs.valueMethod || Object.keys(x.inputs.valueMethod).join() === "method") && fresh.every((x) => (x.inputs.valueMethod?.method ?? "dcf10") === SVM.sampleMethodFor(x.id)),
    `sample data version 28: every method is chosen on a sample asset, and no sample asset carries a rate of its own (${methods.join(", ")})`);
  const bare = { id: "sample-deal-2", inputs: { ...fresh[1].inputs } }; delete bare.inputs.valueMethod;
  const once = SVM.withSampleValueMethod(bare);
  check(once.inputs.valueMethod.method === "term" && SVM.withSampleValueMethod(once) === once && SVM.withSampleValueMethod({ id: "sample-deal-1", inputs: bare.inputs }).inputs === bare.inputs, "the load step sets the method once and leaves the starting method unsaved");
  const mine = { id: "my-asset", inputs: bare.inputs }, set = { id: "sample-deal-2", inputs: { ...bare.inputs, valueMethod: { discountRatePct: 8 } } };
  check(SVM.withSampleValueMethod(mine) === mine && SVM.withSampleValueMethod(set) === set, "an asset of the firm's own, or a sample asset whose rates someone has set, is never touched");
  const page = read("app/page.jsx");
  check(/fromVersion < 28\) setDealsOpen\(\(prev\) => prev\.map\(withSampleValueMethod\)\)/.test(page) && /built = built\.map\(withSampleValueMethod\)/.test(read("lib/sampleFund.js")), "sample data version 28 loads the methods by itself, and a freshly built sample fund has them");

  // Wiring
  const vjs = read("components/Valuations.jsx"), card = read("components/ValueByMethod.jsx");
  check(/onDealInputs=\{locked \? null : updateDealInputs\}/.test(page) && /<ValueByMethod (market=\{market\} )?deals=\{fundDeals\} assets=\{heldAssets\} asOf=\{asOf\}/.test(vjs) && /"Worked value"/.test(vjs) && /colSpan=\{14\}/.test(vjs), "the Valuation screen shows the card for the quarter chosen, a Worked value column, and saves a method only for someone who can edit");
  check(/window\.confirm\(/.test(card) && /markFromWorked\(assetMarks\[asOf\], chosen/.test(card) && /clearUsedMark\(assetMarks\[asOf\]\)/.test(card) && /latest && u\.ok|!latest \?/.test(card) && !/onMarksChange/.test(card), "the card writes a value only from the Use button, after a confirmation, for the latest quarter");
  check(/from "@\/lib\/cashFlowStatement"/.test(read("components/CashFlowAnalysis.jsx")) && !/function buildCashFlowStatement/.test(read("components/CashFlowAnalysis.jsx")) && /export function buildCashFlowStatement/.test(read("lib/cashFlowStatement.js")), "the Cash Flow tab and the discounted cash flow read one cash flow statement");
  // 1.2.11 (user, 12/1): the internal notes are off the two Finance screens.
  check(!/Internal: not for distribution/.test(read("components/GpEconomics.jsx").replace(/\{\/\*[\s\S]*?\*\/\}/g, "")) && !/Internal: not for distribution/.test(read("components/FirmEconomics.jsx").replace(/\{\/\*[\s\S]*?\*\/\}/g, "")) && /operator's fees are on Operator Economics/.test(read("components/GpEconomics.jsx")), "GP Economics, Operator Economics and Total Economics no longer carry an internal note; the line saying where the fees are stays");
  const ver = j(R + "/lib/version.js");
  const patch = Number(ver.APP_VERSION.split(".")[2]);
  check((/^1\.2\.\d+$/.test(ver.APP_VERSION) ? patch >= 11 : /^1\.([3-9]|\d\d)\.\d+(\.\d+)*$/.test(ver.APP_VERSION)) && JSON.parse(read("package.json")).version === ver.APP_VERSION, "the version is 1.2.11 or later, the same in both places");

  console.log(`value1211: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
