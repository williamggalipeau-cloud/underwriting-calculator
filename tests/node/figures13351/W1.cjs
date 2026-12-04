// W1. Track Record's "UW IRR" and "UW multiple" for a sale closed on an asset with no baseline saved at purchase.
// lib/dispositions.js closeSale ends the hold at the sale (holdPeriodYears), and trackRecord then read the
// "underwriting" from the model as the sale left it: a one-year hold (walk-through D of 1.3.3.5.1: "UW IRR -48.2%,
// 0.52x" beside Offers' "underwritten 34.0% (3.09x over 4 years)" for the same asset).
const { lib, ok, done, firm } = require("./_e.cjs");
const D = lib("dispositions");
const d = firm().raw.find((x) => x.inputs.propertyName && !x.inputs.realizedSaleDate && !x.inputs.uwBaseline && (x.inputs.dispositions ?? []).length === 0 && x.inputs.acquisitionDate && x.inputs.holdPeriodYears >= 3);
ok(!!d, `control: a sample asset with no saved baseline and a hold of 3 years or more (${d?.inputs.propertyName}, ${d?.inputs.holdPeriodYears} years)`);
const before = D.underwrittenReturns(d.inputs);
const sale = D.makeSale({});
const date = new Date(new Date(d.inputs.acquisitionDate).getTime() + 320 * 86400000).toISOString().slice(0, 10);
const closed = D.closeSale({ ...d.inputs, dispositions: [sale] }, sale.id, { date, price: d.inputs.purchasePrice });
ok(closed.holdPeriodYears === 1 && d.inputs.holdPeriodYears > 1, "control: the closing ends the hold at the sale (one year)");
const row = D.trackRecord([{ id: d.id, inputs: closed }], {})[0];
console.log(`before the sale: underwritten ${before.irr.toFixed(1)}%, ${before.multiple.toFixed(2)}x over ${before.holdYears} years.  Track Record after: UW ${row.uw?.irr?.toFixed(1)}%, ${row.uw?.multiple?.toFixed(2)}x`);
ok(Math.abs(row.uw.irr - before.irr) < 1e-9 && Math.abs(row.uw.multiple - before.multiple) < 1e-9 && row.uw.holdYears === d.inputs.holdPeriodYears, "Track Record's underwritten IRR and multiple are the asset's underwriting before the sale, over its planned hold");
// A sale closed before this fix kept nothing: the model as the sale left it is not the underwriting, so nothing shows.
const old = { ...closed, dispositions: closed.dispositions.map((s) => ({ ...s, closing: { ...s.closing, uw: undefined } })) };
ok(D.trackRecord([{ id: d.id, inputs: old }], {})[0].uw == null, "a closing with no underwriting kept and no baseline shows no underwritten figure, not a one-year hold");
// The second review: the figure is also worked here without underwrittenReturns, from the model before the sale.
const m0 = lib("calculations").underwrite({ ...d.inputs, realizedSalePrice: 0, realizedSaleDate: "" }).returns;
ok(Math.abs(row.uw.irr - m0.irr) < 1e-9 && Math.abs(row.uw.multiple - m0.equityMultiple) < 1e-9, `and equals the asset's model before the sale (${m0.irr.toFixed(1)}%, ${m0.equityMultiple.toFixed(2)}x)`);
// Closing the same sale again (its closing statement applied from Documents) keeps what was kept, and an older
// closing with nothing kept does not pick up the one-year hold.
const again = D.closeSale(closed, sale.id, { date, price: d.inputs.purchasePrice });
ok(Math.abs(D.trackRecord([{ id: d.id, inputs: again }], {})[0].uw.irr - before.irr) < 1e-9, "closing it a second time keeps the underwriting kept the first time");
ok(D.trackRecord([{ id: d.id, inputs: D.closeSale(old, sale.id, { date, price: d.inputs.purchasePrice }) }], {})[0].uw == null, "an older closing with nothing kept, closed again, still shows none (not a one-year hold)");
// A baseline frozen after the sale does not replace what was kept at the closing.
ok(Math.abs(D.trackRecord([{ id: d.id, inputs: { ...closed, uwBaseline: { inputs: closed } } }], {})[0].uw.irr - before.irr) < 1e-9, "a baseline frozen after the sale does not replace the underwriting kept at the closing");
// Loan sizing room: under the test reads as room, over it reads as over (it read "+-9.1% room"). By hand: 11.0 / 10.0 - 1 = 10.0% over; 11.0 / 10.0 - 1 = 10.0% room.
const AS = lib("assetSummary");
ok(AS.sizingRoomText(11_000_000, 10_000_000) === "+10.0% room" && AS.sizingRoomText(10_000_000, 11_000_000) === "10.0% over this test", `sizing room: 11.0M test on a 10.0M loan is "${AS.sizingRoomText(11_000_000, 10_000_000)}"; 10.0M test on an 11.0M loan is "${AS.sizingRoomText(10_000_000, 11_000_000)}"`);
done();
