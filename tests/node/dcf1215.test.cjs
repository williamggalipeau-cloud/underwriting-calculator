// 1.2.15 (user, 12/1: "Clearly label that DCF (10yr) and the existing one DCF (Remaining Hold)"): two discounted cash flows on Value by method.
//   A. DCF (10yr) against what it reads: ten years from the date; the years the plan holds are the Cash Flow tab's own, to the cent (the tie-out).
//   B. DCF (Remaining Hold) is the 1.2.11 method renamed: same id, same figures.
//   C. Rates: one discount rate for both; the cap rate at year 10 starts at the plan's exit cap rate and is saved by itself.
//   D. The same figure in the table, the Excel file and the PDF's rows; using it for a quarter.
//   E. A plan that has ended, a sold asset, and the wiring.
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

const VM = j(R + "/lib/valuationMethods.js"), V = j(R + "/lib/valuations.js"), C = j(R + "/lib/calculations.js"), CFS = j(R + "/lib/cashFlowStatement.js");
const SP = j(R + "/lib/samplePortfolio.js"), { buildSampleFund } = j(R + "/lib/sampleFund.js"), { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js"), SFD = j(R + "/lib/sampleFundData.js");

// The sample portfolio a little later than today, so a first quarter has ended on assets held over six months (as tests/node/value1211.test.cjs).
const T = "2027-04-15", Q1 = "2027-03-31";
const f = buildSampleFund({ todayISO: T });
const deals = f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));
const terms0 = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: SP.SAMPLE_FUND_NAME, targetEquity: SP.SAMPLE_FUND_COMMITMENTS, ...f.termsPatch, delinquency: f.credit.delinquency };
const terms = { ...terms0, ...SFD.sampleFundData(f.deals, terms0, { todayISO: T, valuations: f.valuations }) };
const val = V.fundValuation(deals, f.valuations, terms, { todayISO: T });
const asset = (id) => val.assets.find((a) => a.id === id);
const worked = (d, asOf, a = asset(d.id)) => VM.workedValues(d, a, { asOf, row: a.byQuarter.get(asOf) });
const held = deals.filter((d) => asset(d.id)?.byQuarter.has(Q1));

(async () => {
  // ── A. DCF (10yr) against what it reads ──
  check(held.length >= 5 && VM.DCF10_YEARS === 10, `the sample portfolio has assets valued at the quarter (${held.length})`);
  for (const d of held) {
    const a = asset(d.id), w = worked(d, Q1), b = w.basis, s = w.settings, m = w.byId.dcf10, name = d.inputs.propertyName;
    const r = C.underwrite(d.inputs), st = CFS.buildCashFlowStatement(d.inputs, r);
    // The plan run on: nothing but the hold period differs.
    const years = Math.ceil(b.elapsed + 10 - 1e-9) + 1, longInputs = { ...d.inputs, holdPeriodYears: years };
    const rLong = C.underwrite(longInputs), stLong = CFS.buildCashFlowStatement(longInputs, rLong);
    const x = VM.extendedPlan(b);
    check(x.years === years && x.statement.rows.length === years && same(x.statement.rows.map((q) => q.unleveredOp), stLong.rows.map((q) => q.unleveredOp)) && VM.extendedPlan(b) === x, `${name}: the years past the plan are the same underwriting with a longer hold, and nothing else changed`);
    // THE TIE-OUT: every year the plan also holds is the Cash Flow tab's own line.
    check(st.rows.every((q, i) => near(q.unleveredOp, x.statement.rows[i].unleveredOp, 0.005) && near(q.noi, x.statement.rows[i].noi, 0.005)), `${name}: each year the business plan holds is the Cash Flow tab's NOI and cash flow before debt, to the cent`);
    const first = Math.floor(b.elapsed + 1e-9) + 1;
    check(m.available && m.rows[0].year === first && m.rows.every((q, i) => q.year === first + i) && near(sum(m.rows.map((q) => q.share)), 10, 1e-9) && m.rows.every((q) => q.share > 0 && q.share <= 1 + 1e-12) && m.rows.slice(1, -1).every((q) => near(q.share, 1, 1e-12)) && near(m.rows.at(-1).years, 10, 1e-9),
      `${name}: the rows are ten years from the date, the part of the current year still to come first (${m.rows.length} rows)`);
    check(m.rows.every((q) => near(q.cashFlow, x.statement.rows[q.year - 1].unleveredOp * q.share, 0.01) && near(q.noi, x.statement.rows[q.year - 1].noi * q.share, 0.01) && q.inPlan === (q.year <= b.hold)) && m.rows.filter((q) => q.inPlan).every((q) => near(q.cashFlow, st.rows[q.year - 1].unleveredOp * q.share, 0.01)),
      `${name}: each row is that year's cash flow before debt; the rows inside the plan are the Cash Flow tab's`);
    // The rows the two discounted cash flows share are the same figures.
    const rem = w.byId.dcf;
    if (rem.available) check(rem.rows.every((q) => { const t = m.rows.find((y) => y.year === q.year); return t && near(t.cashFlow, q.cashFlow, 0.01) && near(t.pv, q.pv, 0.01) && near(t.years, q.years, 1e-9); }), `${name}: the years the two discounted cash flows share are the same cash flow and the same discounted figure`);
    // The value by hand.
    const d0 = s.discountRatePct / 100, end = b.elapsed + 10, yEnd = Math.floor(end + 1e-9), part = end - yEnd;
    const noi = rLong.annualCashFlows[yEnd].noi * (1 - part) + (part > 1e-9 ? rLong.annualCashFlows[yEnd + 1].noi * part : 0);
    const gross = noi / (s.terminalCapPct / 100), net = gross * (1 - b.sellingCostsPct / 100);
    const byHand = sum(m.rows.map((q) => q.cashFlow / Math.pow(1 + d0, q.years))) + net / Math.pow(1 + d0, 10) - C.capexUndrawnAt(r, b.months);
    check(near(m.sale.noi, noi, 0.01) && near(m.sale.gross, gross, 0.01) && near(m.sale.net, net, 0.01) && m.sale.years === 10 && near(m.value, byHand, 0.01) && near(m.flowsPv + m.sale.pv - m.undrawn, m.gross, 0.01) && near(m.salePct, (m.sale.pv / m.gross) * 100, 1e-6),
      `${name}: the sale is the next 12 months' NOI after year 10 ÷ the cap rate, less selling costs; the value is the cash flows and the sale discounted, less capital not yet drawn`);
    check(m.psf > 0 && near(m.psf, m.value / b.sf, 1e-6) && near(m.vsCarriedPct, (m.value / w.carried - 1) * 100, 1e-6) && (!rem.available || m.salePct < rem.salePct), `${name}: per square foot and against the value carried as the other methods; less of the value is the sale than over the remaining hold`);
  }
  {
    // A ten-year plan valued on the day it is bought: the two methods discount the very same ten years of cash flow.
    const d = held[0], a = asset(d.id), ten = { ...d, inputs: { ...d.inputs, holdPeriodYears: 10, valueMethod: undefined } };
    const b = VM.methodBasis(ten, { asOf: a.acq, acq: a.acq }), s = VM.methodSettings(ten.inputs, VM.methodDefaults(b));
    const m10 = VM.dcf10Value(b, s), mr = VM.dcfValue(b, s);
    check(m10.rows.length === 10 && mr.rows.length === 10 && near(m10.flowsPv, mr.flowsPv, 0.01) && m10.rows.every((q) => q.inPlan && q.share === 1), "a ten-year plan on the day it is bought: both methods discount the same ten years of the Cash Flow tab");
  }

  // ── B. DCF (Remaining Hold) is the 1.2.11 method renamed ──
  check(VM.methodLabel("dcf") === "DCF (Remaining Hold)" && VM.methodLabel("dcf10") === "DCF (10yr)" && VM.DEFAULT_METHOD === "dcf10" && same(VM.METHOD_IDS, ["dcf10", "dcf", "initial", "term", "hardcore"]), "the two are named as the user asked; the ten-year one is at the top of the list, then the remaining hold, then the others in their order; since 1.2.39 an asset starts on the ten-year one (user, 12/3)");
  check(VM.methodWords("dcf") === "DCF (Remaining Hold)" && VM.methodWords("dcf10") === "DCF (10yr)" && VM.methodWords("term") === "term and reversion", "inside a sentence the abbreviation keeps its capitals");
  {
    const d = held[0], w = worked(d, Q1), b = w.basis, s = w.settings, m = w.byId.dcf;
    const d0 = s.discountRatePct / 100, st = CFS.buildCashFlowStatement(d.inputs, C.underwrite(d.inputs));
    const flows = sum(m.rows.map((q) => (st.rows[q.year - 1].unleveredOp * q.share) / Math.pow(1 + d0, q.year - b.elapsed)));
    const sale = (b.exitNoi / (s.exitCapPct / 100)) * (1 - b.sellingCostsPct / 100) / Math.pow(1 + d0, b.hold - b.elapsed);
    check(near(m.value, flows + sale - b.undrawn, 0.01) && same(Object.keys(m.rates), ["discountRatePct", "exitCapPct"]), "its value is worked exactly as in 1.2.11, from the discount rate and the exit cap rate");
    // A choice saved before 1.2.15 still reads.
    check(VM.methodSettings({ valueMethod: { method: "dcf", discountRatePct: 8 } }, w.defaults).method === "dcf" && VM.workedValues({ ...d, inputs: { ...d.inputs, valueMethod: { method: "dcf10" } } }, asset(d.id), { asOf: Q1 }).chosen.id === "dcf10", "an asset's saved method reads as before, and DCF (10yr) can be an asset's method");
  }

  // ── C. Rates ──
  {
    const d = held[1], a = asset(d.id), w = worked(d, Q1), def = w.defaults;
    check(def.terminalCapPct === def.exitCapPct && VM.SETTING_KEYS.includes("terminalCapPct") && same(VM.RATE_FIELDS.dcf10.map((x) => x.key), ["discountRatePct", "terminalCapPct"]) && VM.RATE_FIELDS.dcf10[1].label === "Cap rate at year 10", "the cap rate at year 10 starts at the plan's exit cap rate and is DCF (10yr)'s own");
    const at = (patch) => VM.workedValues({ ...d, inputs: { ...d.inputs, valueMethod: { ...(d.inputs.valueMethod ?? {}), ...patch } } }, a, { asOf: Q1 });
    const up = at({ terminalCapPct: def.terminalCapPct + 0.5 });
    check(up.byId.dcf10.value < w.byId.dcf10.value && near(up.byId.dcf.value, w.byId.dcf.value, 1e-6) && near(up.byId.term.value, w.byId.term.value, 1e-6), "a higher cap rate at year 10 lowers DCF (10yr) and nothing else");
    const ex = at({ exitCapPct: def.exitCapPct + 0.5 });
    check(ex.byId.dcf.value < w.byId.dcf.value && near(ex.byId.dcf10.value, w.byId.dcf10.value, 1e-6), "the exit cap rate moves DCF (Remaining Hold) only");
    const dr = at({ discountRatePct: w.settings.discountRatePct + 1 });
    check(dr.byId.dcf.value < w.byId.dcf.value && dr.byId.dcf10.value < w.byId.dcf10.value, "one discount rate: raising it lowers both discounted cash flows");
    let inp = VM.withSetting(d.inputs, "terminalCapPct", def.terminalCapPct + 0.25, def);
    check(inp.valueMethod.terminalCapPct === def.terminalCapPct + 0.25 && !("terminalCapPct" in (VM.withSetting(inp, "terminalCapPct", def.terminalCapPct, def).valueMethod ?? {})), "the cap rate at year 10 is saved on the asset, and not kept when it is back where it starts");
    const c = at({ method: "dcf10" });
    const rg = c.range;
    check(c.chosen.id === "dcf10" && rg && rg.rowField.key === "discountRatePct" && rg.colField.key === "terminalCapPct" && rg.rows.length === 3 && rg.cols.length === 3 && near(rg.rows[rg.mid[0]].values[rg.mid[1]], c.chosen.value, 0.01) && rg.rows[0].values[0] > rg.rows[2].values[2], "if the rates move: a three by three table of the discount rate and the cap rate at year 10, the middle the value itself");
    check(VM.ratesText(c.chosen) === `discount rate ${c.settings.discountRatePct.toFixed(2)}%, cap rate at year 10 ${c.settings.terminalCapPct.toFixed(2)}%`, "the rates in words");
  }

  // ── D. The same figure everywhere; using it ──
  {
    const table = VM.workedTable(deals, val, Q1);
    check(table.length === held.length && table.every((t) => near(t.dcf10, t.worked.byId.dcf10.value, 1e-9) && near(t.dcf, t.worked.byId.dcf.value, 1e-9)), "the table of every asset carries both discounted cash flows, the screen's own figures");
    const X = j(R + "/lib/xlsx.js");
    const grid = await X.readXlsxGrid(await VM.workedXlsx(table, { working: table[0].id }).arrayBuffer());
    const hdr = grid.find((r) => r[0] === "Asset"), rows = grid.slice(grid.indexOf(hdr) + 1, grid.indexOf(hdr) + 1 + table.length);
    check(hdr[8] === "DCF (Remaining Hold) ($)" && hdr[9] === "DCF (10yr) ($)" && rows.every((r, i) => Number(r[8]) === Math.round(table[i].dcf) && Number(r[9]) === Math.round(table[i].dcf10)), "Excel: a column for each discounted cash flow, named as on the screen");
    const t0 = table[0], m = t0.worked.byId.dcf10;
    const at = grid.findIndex((r) => String(r[0] ?? "").startsWith(`${t0.asset}: DCF (10yr)`)), block = grid.slice(at + 2, at + 2 + m.rows.length);
    check(at > 0 && grid[at + 1][0] === "Plan year" && block.every((r, i) => Number(r[0]) === m.rows[i].year && Number(r[3]) === Math.round(m.rows[i].cashFlow) && Number(r[5]) === Math.round(m.rows[i].pv) && (r[6] === "yes") === !m.rows[i].inPlan) && Number(grid[at + 2 + m.rows.length][5]) === Math.round(m.sale.pv) && Number(grid[at + 4 + m.rows.length][1]) === Math.round(m.value),
      "Excel: the chosen asset's ten-year working, year by year, the years past the plan marked, ending on the value");
    check(/"Rates", "DCF \(Remaining Hold\)", "DCF \(10yr\)", "Initial yield"/.test(read("lib/valuationPdf.js")) && /t\.rates, money\(t\.dcf\), money\(t\.dcf10\), money\(t\.initial\)/.test(read("lib/valuationPdf.js")), "PDF: the Value by method page has both columns, written from the same table");
    // Using it for a quarter.
    const d = held.find((x) => VM.usableQuarter(asset(x.id), f.valuations[x.id] ?? {}).ok);
    if (d) {
      const a = asset(d.id), w = VM.workedValues({ ...d, inputs: { ...d.inputs, valueMethod: { method: "dcf10" } } }, a, { asOf: Q1 });
      const mark = VM.markFromWorked((f.valuations[d.id] ?? {})[Q1], w.chosen, { by: "t@example.com", at: "2027-04-15T10:00:00Z", asOf: Q1 });
      check(mark.method === "dcf10" && mark.value === Math.round(w.chosen.value) && same(mark.methodRates, w.chosen.rates) && mark.notes.startsWith("DCF (10yr): discount rate") && VM.basisWords({ basis: "internal", usedMethod: "dcf10" }) === "Internal (DCF (10yr), used)", "used for a Q1 or Q3: the quarter's entry names DCF (10yr) and its rates");
      const after = V.fundValuation(deals, { ...f.valuations, [d.id]: { ...(f.valuations[d.id] ?? {}), [Q1]: mark } }, terms, { todayISO: T }).assets.find((x) => x.id === d.id).byQuarter.get(Q1);
      check(after.value === mark.value && after.basis === "internal", "and the value carried for that quarter is then the ten-year value");
    } else check(false, "a sample asset has a quarter a worked value can be used for");
    // An addition: with nothing used, the valuation is exactly what it was.
    const again = V.fundValuation(deals.map((x) => ({ ...x, inputs: { ...x.inputs, valueMethod: { method: "dcf10", terminalCapPct: 9 } } })), f.valuations, terms, { todayISO: T });
    check(same(again.assets.map((x) => x.rows.map((q) => [q.quarterEnd, q.value, q.nav])), val.assets.map((x) => x.rows.map((q) => [q.quarterEnd, q.value, q.nav]))), "choosing DCF (10yr) and its rate changes no value carried and no NAV by itself");
  }

  // ── E. A plan that has ended, a sold asset, and the wiring ──
  {
    const d = held[0], a = asset(d.id);
    const late = `${Number(a.acq.slice(0, 4)) + Math.round(d.inputs.holdPeriodYears) + 1}${a.acq.slice(4)}`;
    const b = VM.methodBasis(d, { asOf: late, acq: a.acq }), s = VM.methodSettings(d.inputs, VM.methodDefaults(b));
    const m10 = VM.dcf10Value(b, s), mr = VM.dcfValue(b, s);
    check(!mr.available && m10.available && m10.rows.every((q) => !q.inPlan) && near(sum(m10.rows.map((q) => q.share)), 10, 1e-9), "past the end of the business plan the remaining hold has nothing left to discount; the ten-year value is still worked");
    const sold = VM.dcf10Value(VM.methodBasis({ ...d, inputs: { ...d.inputs, realizedSalePrice: 9000000 } }, { asOf: Q1, acq: a.acq }), s);
    check(!sold.available && /sold/.test(sold.why), "a sold asset has no ten-year value");
  }
  const scr = read("components/ValueByMethod.jsx");
  check(/m\.id === "dcf10"/.test(scr) && /data-testid="vm-dcf10-row"/.test(scr) && /data-testid="vm-dcf10-sale"/.test(scr) && /data-testid="vm-dcf10-total"/.test(scr) && /methodWords\(chosen\.id\)/.test(scr) && !/Discounted cash flow/.test(scr), "the screen shows the ten-year working, and the old name is gone from it");
  check(/past the plan&apos;s sale date/.test(scr) && /no capital projects beyond the plan&apos;s/.test(scr) && /The discount rate is the one DCF \(Remaining Hold\) uses/.test(scr), "the working says in words how the years past the plan are made and which rate is shared");
  const man = read("docs/USER_MANUAL.md");
  check(/What's in 1\.2\.15/.test(man) && /DCF \(10yr\)/.test(man) && /DCF \(Remaining Hold\)/.test(man), "the manual has the release and both names");
  const ver = j(R + "/lib/version.js"), patch = Number(ver.APP_VERSION.split(".")[2]);
  check((/^1\.2\.\d+$/.test(ver.APP_VERSION) ? patch >= 15 : /^1\.([3-9]|\d\d)\.\d+(\.\d+)?$/.test(ver.APP_VERSION)) && JSON.parse(read("package.json")).version === ver.APP_VERSION, "the version is 1.2.15 or later, the same in both places");

  console.log(`dcf1215: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
