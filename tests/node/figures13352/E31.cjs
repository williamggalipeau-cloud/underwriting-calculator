// E31 (and E30). On the sample firm with the test scenario loaded, Portfolio Summary said "Called $0" at the top and
// "LP capital called, actual $7.89M" in its plan table (Portfolio Return's TVPI tile too). The sample capital record
// holds one sub line draw per purchase of the nine sample assets only; the test scenario's assets, bought since, have
// no entry, so the fund's cash flows read their equity as capital called while the capital box does not.
// Agreed 12/4: the sample capital record is rebuilt from the assets as they are whenever sample data loads
// (lib/sampleFundData.js withSampleCapitalRecord). E30: with the record or without it, the sample carries ONE line
// balance, line peak and dry powder (the record is what the model already assumes).
// Expected figures are worked from the assets' own purchase equity and from the fund with nothing entered.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const { prCapital } = require("../figures13351/_cap.cjs");
const SFD = lib("sampleFundData"), FS = lib("fundSummary"), FP = lib("fundPlan"), V = lib("valuations"), TS = lib("testScenario"), SP = lib("samplePortfolio");
const M = (x) => (x == null || !isFinite(x) ? String(x) : `$${(x / 1e6).toFixed(3)}M`), near = (a, b, tol = 1) => Math.abs(a - b) <= tol;
const F = firm();
const testDeals = TS.generateTestScenario().savedDeals;
const raw = [...F.raw.filter((d) => d.inputs.fundName === F.MF), ...testDeals];
const deals = raw.map((d) => SP.snapshotDeal(d.inputs, d.id));
const held = F.funds[F.MF]; // the fund as a loaded sample firm holds it: the record made before the test scenario
const boughtTest = testDeals.filter((d) => d.inputs.acquisitionDate <= TODAY);
const testEquity = boughtTest.reduce((s, d) => s + -d.irrFlows[0], 0);
ok(testDeals.every((d) => d.inputs.fundName === F.MF) && boughtTest.length >= 2, `control: the test scenario adds ${testDeals.length} assets to ${F.MF}, ${boughtTest.length} bought by ${TODAY} (equity ${M(testEquity)})`);

const look = (terms) => {
  const cap = FP.fundCapital(deals, terms, { todayISO: TODAY }), sm = FS.capitalSummary(terms, raw, TODAY);
  const lastQ = V.fundValuation(deals, F.valuations, terms, { todayISO: TODAY }).quarters.at(-1);
  const p = prCapital(deals, terms, TODAY);
  return { cap, sm, lastQ, peak: FP.linePeakOf(p.line, p.capital, p.flows), lpContrib: lastQ.net.nm ? 0 : lastQ.net.contrib };
};
const before = look(held);
console.log(`as held: Called ${M(before.sm.called)}; LP capital called in the valuation ${M(before.lpContrib)}; purchases with no entry ${M(before.cap.untaggedAmount)}; line ${M(before.cap.lineToday)}; dry powder ${M(before.cap.dryPowderToday)}`);

const rebuilt = typeof SFD.withSampleCapitalRecord === "function" ? SFD.withSampleCapitalRecord(held, raw, { todayISO: TODAY }) : held;
const after = look(rebuilt), model = look({ ...held, capitalActivity: [] });
console.log(`rebuilt: Called ${M(after.sm.called)}; LP capital called in the valuation ${M(after.lpContrib)}; purchases with no entry ${M(after.cap.untaggedAmount)}; line ${M(after.cap.lineToday)}; peak ${M(after.peak)}; dry powder ${M(after.cap.dryPowderToday)}`);
console.log(`nothing entered (the model): Called ${M(model.sm.called)}; line ${M(model.cap.lineToday)}; peak ${M(model.peak)}; dry powder ${M(model.cap.dryPowderToday)}`);

// E31: one "called" figure.
ok((after.cap.untaggedAmount ?? 0) === 0, `no purchase of the sample fund is left without an entry (${M(after.cap.untaggedAmount)})`);
ok(near(after.sm.called, 0) && near(after.lpContrib, 0), `"Called" at the top (${M(after.sm.called)}) and "LP capital called, actual" (${M(after.lpContrib)}) are one figure: nothing is called while every purchase is on the line`);
// The record is one draw per purchase made by today, for the purchase's equity on its date (by hand from the assets).
const rows = (rebuilt.capitalActivity ?? []).filter((a) => a.type === "draw" && a.purpose?.startsWith("acq:"));
const boughtAll = deals.filter((d) => d.inputs.acquisitionDate && d.inputs.acquisitionDate <= TODAY);
const equityAll = boughtAll.reduce((s, d) => s + -d.irrFlows[0], 0);
ok(rows.length === boughtAll.length && boughtAll.every((d) => rows.some((a) => a.purpose === `acq:${d.id}` && a.date === d.inputs.acquisitionDate && near(a.amount, -d.irrFlows[0], 0.01))), `the record has one draw per purchase, on its date, for its equity (${rows.length} rows for ${boughtAll.length} purchases)`);
ok(near(rows.reduce((s, a) => s + a.amount, 0), equityAll, 0.1), `the draws add to the purchases' equity, ${M(equityAll)}`);
// E30: the record changes no figure the model already gives.
ok(near(after.cap.lineToday, model.cap.lineToday), `sub line today is one figure with the record and without it (${M(after.cap.lineToday)} / ${M(model.cap.lineToday)})`);
ok(near(after.peak, model.peak), `the line's peak is one figure with the record and without it (${M(after.peak)} / ${M(model.peak)})`);
ok(near(after.cap.dryPowderToday, model.cap.dryPowderToday) && near(after.sm.dryPowder, model.sm.dryPowder), `dry powder is one figure with the record and without it (${M(after.cap.dryPowderToday)} / ${M(model.cap.dryPowderToday)})`);
ok(after.cap.lineToday >= equityAll - 1 && after.cap.lineToday < equityAll * 1.1, `the line (${M(after.cap.lineToday)}) is the purchases (${M(equityAll)}) plus the fund expenses drawn on it`);
// A second run changes nothing; a person's own record is left alone; an asset that left the fund loses its row.
if (typeof SFD.withSampleCapitalRecord === "function") {
  ok(SFD.withSampleCapitalRecord(rebuilt, raw, { todayISO: TODAY }) === rebuilt, "a second run changes nothing (the same object comes back)");
  const own = { ...held, capitalActivity: [{ id: "ca-1", date: "2026-03-01", type: "call", amount: 5e6, purpose: "other", notes: "" }] };
  ok(SFD.withSampleCapitalRecord(own, raw, { todayISO: TODAY }) === own, "a record a person entered (no sample rows) is left exactly as it is");
  const mixed = { ...rebuilt, capitalActivity: [...rebuilt.capitalActivity, { id: "ca-2", date: "2026-09-01", type: "call", amount: 1e6, purpose: "fees", notes: "mine" }] };
  const without = SFD.withSampleCapitalRecord(mixed, raw.filter((d) => !String(d.id).startsWith("test-")), { todayISO: TODAY });
  ok(without.capitalActivity.some((a) => a.id === "ca-2") && !without.capitalActivity.some((a) => String(a.purpose).startsWith("acq:test-")) && without.capitalActivity.filter((a) => String(a.id).startsWith("sca-")).length === rows.length - boughtTest.length, "with the test assets gone, their rows go; a person's own entry stays");
} else ok(false, "lib/sampleFundData.js has no withSampleCapitalRecord (the rebuild is not there)");
done();
