// 1.1.33: one definition per figure (the engine side; the screen-to-screen
// comparisons are in screenTieOut1133.test.cjs).
//   B14  the year-1 NOI that sizes the loan is the cash flow's year-1 NOI
//   B23  one hold-year count
//   B8   cost on a date = price plus capex spent by then
//   B11  covenants: the loan document, then the Debt tab, never the sizing limits
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { underwrite, costAt, capexUndrawnAt, loanBalanceEarly } = j(R + "/lib/calculations.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
const FT = j(R + "/lib/fundTimeline.js"), AM = j(R + "/lib/assetMetrics.js"), UA = j(R + "/lib/uwActual.js"), COV = j(R + "/lib/covenants.js");
const SF = j(R + "/lib/sampleFund.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

// ── B14: sizing NOI = cash-flow NOI ──
const fund = SF.buildSampleFund({ todayISO: "2026-11-27" });
const rr = fund.deals.find((d) => (d.inputs.units ?? []).length > 3).inputs;
{
  // Units at 5% credit loss, the property field at 1%, a DSCR-sized loan.
  const inp = { ...rr, capexBudget: 0, capitalProjects: [], tiReserve: { enabled: false }, loanTerms: undefined, loanAmountActual: 0, creditLossPct: 1, units: rr.units.map((u) => ({ ...u, creditLossPct: 5 })), ltvPct: 90, loanSizingConstraints: { ...(rr.loanSizingConstraints ?? {}), minDSCREnabled: true, minDSCR: 1.25, maxLTCEnabled: false, minDebtYieldEnabled: false } };
  const r = underwrite(inp);
  check(r.debt.bindingConstraint === "DSCR", `the test case is sized by DSCR (${r.debt.bindingConstraint})`);
  check(near(r.debt.dscr, 1.25, 0.02), `units at 5% credit loss, property field 1%: a DSCR-sized loan shows DSCR ${r.debt.dscr?.toFixed(3)} (was 1.198), at the 1.25 minimum`);
}
{
  // An asset management fee of 1.5% of equity, a DSCR-sized loan.
  const inp = { ...rr, capexBudget: 0, capitalProjects: [], tiReserve: { enabled: false }, loanTerms: undefined, loanAmountActual: 0, ltvPct: 90, amFeeItems: [{ id: "f1", label: "AM fee", basis: "pctEquity", value: 1.5 }], loanSizingConstraints: { ...(rr.loanSizingConstraints ?? {}), minDSCREnabled: true, minDSCR: 1.25, maxLTCEnabled: false, minDebtYieldEnabled: false } };
  const r = underwrite(inp);
  check(r.debt.bindingConstraint === "DSCR" && near(r.debt.dscr, 1.25, 0.02), `a fee on equity: the DSCR-sized loan shows DSCR ${r.debt.dscr?.toFixed(3)} (was about 1.199)`);
  const again = underwrite(inp);
  check(again.debt.loanAmount === r.debt.loanAmount, "and the sizing gives the same loan each time it is run");
}
for (const d of fund.deals) {
  const r = underwrite(d.inputs), again = underwrite({ ...d.inputs });
  check(r.debt.loanAmount === again.debt.loanAmount && Number.isFinite(r.returns.irr), `${d.inputs.propertyName}: the sample asset's loan is stable`);
}

// ── B23: one hold-year count ──
{
  const acq = "2026-03-16";
  check(FT.holdYearOn(acq, "2026-03-16") === 1 && FT.holdYearOn(acq, "2027-03-15") === 1 && FT.holdYearOn(acq, "2027-03-16") === 2 && FT.holdYearOn(acq, "2028-03-16") === 3, "year 1 runs from the purchase date to the day before the first anniversary");
  check(FT.holdYearOn("2024-02-29", "2025-02-27") === 1 && FT.holdYearOn("2024-02-29", "2025-02-28") === 2, "a February 29 purchase turns on February 28");
  const inp = { ...DEFAULT_INPUTS, acquisitionDate: acq, holdPeriodYears: 5 };
  for (const day of ["2026-03-20", "2027-03-05", "2027-03-16", "2027-03-25", "2029-07-01"])
    check(UA.currentHoldYear(inp, day) === FT.holdYearOn(acq, day) && AM.holdYearAt(inp, day) === Math.min(5, FT.holdYearOn(acq, day)), `${day}: Underwritten vs. Actual and break-even occupancy use the same hold year (${FT.holdYearOn(acq, day)})`);
  check(UA.currentHoldYear(inp, "2026-03-01") === 0 && AM.holdYearAt({ ...inp, holdPeriodYears: 2 }, "2030-01-01") === 2, "before the purchase there is no current year; after the hold, break-even stays on the last year");
}

// ── B8: cost on a date ──
{
  const base = { ...rr, loanAmountActual: 0, loanTerms: undefined, capexBudget: 600000, capexLenderFunded: true, capitalProjects: [{ id: "p1", name: "Roof", budget: 400000, startMonth: 4, months: 4 }, { id: "p2", name: "Paving", budget: 200000, startMonth: 13, months: 2 }] };
  const r = underwrite(base), price = base.purchasePrice;
  check(near(costAt(base, r, 0), price, 0.5) && near(capexUndrawnAt(r, 0), 600000, 0.5), "at closing nothing is drawn: cost is the price");
  check(near(costAt(base, r, 5), price + 200000, 1) && near(costAt(base, r, 7), price + 400000, 1) && near(costAt(base, r, 13), price + 500000, 1) && near(costAt(base, r, 40), price + 600000, 1), "cost rises as each project is drawn (month 5, 7, 13, and all of it by the end)");
  for (const m of [0, 3, 5, 7, 11]) check(near(costAt(base, r, m) - price, loanBalanceEarly(r, m) - r.debt.initialFunding, 1), `month ${m}: the capex in the cost is the capex drawn into the loan balance`);
  const eq = { ...base, capexLenderFunded: false }, re = underwrite(eq);
  check(near(costAt(eq, re, 0), price + 600000, 0.5), "capex paid by equity was paid in at closing and counts from then");
  const none = { ...base, capitalProjects: [] }, rn = underwrite(none);
  check(near(costAt(none, rn, 1), price + 600000, 0.5), "with no project list the holdback is drawn at closing");
}

// ── B11: covenants ──
{
  const c = (lc, extra = {}) => COV.covenantsOf({ loanCovenants: lc, loanSizingConstraints: { minDSCREnabled: true, minDSCR: 1.35, minDebtYieldEnabled: true, minDebtYieldPct: 9 }, ltvPct: 65, ...extra });
  const none = c({});
  check(none.minDscr === null && none.minDebtYieldPct === null && none.maxLtvPct === null && none.minOccupancyPct === null, "no covenant entered: no test (the sizing limits are never covenants)");
  const tab = c({ dscrEnabled: true, dscrMin: 1.3, debtYieldEnabled: false, debtYieldMin: 8, ltvEnabled: true, ltvMax: 70, occupancyEnabled: true, occupancyMin: 85 });
  check(tab.minDscr === 1.3 && tab.minDebtYieldPct === null && tab.maxLtvPct === 70 && tab.minOccupancyPct === 85 && tab.source.dscr === "Debt tab", "the Debt tab's tests that are switched on");
  const doc = c({ dscr: 1.2, dscrEnabled: true, dscrMin: 1.3, debtYieldPct: 8.5, ltvEnabled: true, ltvMax: 70 });
  check(doc.minDscr === 1.2 && doc.source.dscr === "loan document" && doc.minDebtYieldPct === 8.5 && doc.maxLtvPct === 70 && doc.source.ltv === "Debt tab", "the loan document's covenant comes first; a test it does not state falls to the Debt tab");
  check(COV.dscrTestOf({ loanCovenants: {} }) === COV.WATCH_DSCR && COV.dscrTestOf({ loanCovenants: { dscr: 1.4 } }) === 1.4, "the risk report watches the covenant, or 1.25x where the loan has none");
}

// ── C3: a limit the person changed or removed on Model Fund I stays as they left it ──
{
  const { sampleFundTermsPatch } = j(R + "/lib/sampleDocTerms.js");
  const fresh = sampleFundTermsPatch({}).limits ?? [];
  check(fresh.length > 1, `the sample portfolio has limits from its documents (${fresh.length})`);
  const changed = fresh.map((l, i) => (i === 0 ? { ...l, value: (Number(l.value) || 0) + 5, max: (Number(l.max) || 0) + 5 } : l)).slice(0, -1); // one changed, one removed
  const own = { key: "my-internal-limit", label: "My limit", max: 10 };
  const again = sampleFundTermsPatch({ limits: [...changed, own] }, { keepExisting: true, addMissing: false }).limits;
  check(JSON.stringify(again) === JSON.stringify([...changed, own]), "a later load leaves the limits exactly as the person has them: the changed one is not put back and the removed one does not return");
  const first = sampleFundTermsPatch({ limits: [...changed, own] }, { keepExisting: true }).limits;
  check(JSON.stringify(first.find((l) => l.key === fresh[0].key)) === JSON.stringify(changed[0]) && first.some((l) => l.key === fresh.at(-1).key) && first.some((l) => l.key === own.key), "a fund that has not had the limits yet gets the missing ones, and the changed one is still kept");
  check(JSON.stringify(sampleFundTermsPatch({ limits: [own] }).limits.map((l) => l.key).sort()) === JSON.stringify([...fresh.map((l) => l.key), own.key].sort()), "a fresh load (not keeping existing) has every sample limit plus the person's own");
}

console.log(`defs1133: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
