// E55, a firm that already holds the sample. Before this release closing a sale left the asset's hold at the nearest
// whole year (the sold sample asset: 4, for a sale 15 days into year 5) and did not write the closing statement's
// loan payoff on the asset. The model now reads the sale's dates and payoff from the sale itself, so:
//   1. such a saved asset already shows the same figures as a newly built one (no load step is needed for figures);
//   2. the load step (lib/sampleSales.js withSampleSoldAsClosed) makes the saved asset hold exactly what a new one
//      holds, changes nothing else, and leaves every other asset alone.
const { lib, ok, done, firm } = require("../figures13351/_e.cjs");
const C = lib("calculations"), D = lib("dispositions");
let SS = null;
try { SS = lib("sampleSales"); } catch { SS = null; }
const F = firm();
const sold = F.raw.find((d) => (d.inputs.dispositions ?? []).some((s) => s.stage === "closed" && (s.scope ?? "whole") === "whole"));
ok(!!sold, `the sample firm has a sold asset (${sold?.inputs.propertyName})`);
const sale = sold.inputs.dispositions.find((s) => s.stage === "closed");
// The asset as a firm saved before this release holds it: the hold rounded to the nearest year, no payoff on the asset.
const years = (Date.parse(sale.closing.date) - Date.parse(sold.inputs.acquisitionDate)) / 86400000 / 365.25;
const saved = { ...sold.inputs, holdPeriodYears: Math.max(1, Math.round(years)) };
delete saved.realizedLoanPayoff;
ok(saved.holdPeriodYears !== sold.inputs.holdPeriodYears, `the saved asset's hold (${saved.holdPeriodYears}) is not the new one's (${sold.inputs.holdPeriodYears}): held ${years.toFixed(2)} years`);
const fig = (inp) => { const r = C.underwrite(inp); return JSON.stringify([r.returns.irr, r.returns.equityMultiple, r.returns.equityReversion, r.irrFlows, r.annualCashFlows.map((c) => [c.noi, c.pretaxCashFlow, c.loanBalance])]); };
ok(fig(saved) === fig(sold.inputs), "1. the saved asset's model (IRR, multiple, net to equity, every year's cash) is the new asset's, before any load step");
const row = (inp) => { const t = D.trackRecord([{ id: sold.id, inputs: inp }], F.valuations).find((x) => x.asset === inp.propertyName); return JSON.stringify([t.irr, t.multiple, t.profit, t.net]); };
ok(row(saved) === row(sold.inputs), "1. and its Track Record row is the same");
ok(!!SS?.withSampleSoldAsClosed, "2. the load step exists (lib/sampleSales.js withSampleSoldAsClosed)");
if (SS?.withSampleSoldAsClosed) {
  const next = SS.withSampleSoldAsClosed(saved, sold.id);
  ok(JSON.stringify(next) !== JSON.stringify(saved) && JSON.stringify(Object.entries(next).sort()) === JSON.stringify(Object.entries(sold.inputs).sort()), "2. after the step the saved asset holds exactly what a new one holds");
  ok(next.realizedLoanPayoff === sale.closing.loanPayoff, `2. the payoff on the asset is the closing statement's ($${Math.round(sale.closing.loanPayoff).toLocaleString("en-US")})`);
  ok(SS.withSampleSoldAsClosed(next, sold.id) === next && SS.withSampleSoldAsClosed(sold.inputs, sold.id) === sold.inputs, "2. running it again, or on a new firm, changes nothing");
  ok(F.raw.filter((d) => d.id !== sold.id).every((d) => SS.withSampleSoldAsClosed(d.inputs, d.id) === d.inputs), "2. no other asset is touched");
  const reopened = { ...saved, realizedSaleDate: "" };
  ok(SS.withSampleSoldAsClosed(reopened, sold.id) === reopened, "2. an asset whose sale the user has changed (its date no longer the closing's) is left alone");
}
done();
