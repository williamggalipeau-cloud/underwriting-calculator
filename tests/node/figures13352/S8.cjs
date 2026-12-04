// S8. The sample firm had no withdrawn sale (and no closed one in Model Fund I), so "Include closed and withdrawn"
// on Assets for Sale and on Offers changed nothing on Model Fund I, the fund the control check runs on.
// Expected: Model Fund I holds one withdrawn sale with an offer (so both lists grow when the box is ticked), still
// no sold asset, and the same three sales in progress; the firm's closed sale is the joint venture's. The withdrawn
// sale carries no figure of its own: its broker's opinion is the asset's latest valuation, its offer is the price
// paid, its comps are the asset's acquisition comps, and its dates run in order. Adding it moves no figure of the
// asset. A firm that already holds the sample gets the identical sale from the same function, and an asset the
// user has started a sale on is left alone.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const D = lib("dispositions"), C = lib("calculations"), AM = lib("assetMetrics");
let SS = null;
try { SS = lib("sampleSales"); } catch { SS = null; }
const F = firm(), all = D.allSales(F.raw);
const mf = all.filter((x) => x.fund === F.MF);
// What the two lists show: Assets for Sale rows are sales, Offers rows are their offers; the box adds closed and withdrawn.
const rows = (list, withDone) => list.filter((x) => withDone || D.ACTIVE_SALE_STAGES.includes(x.sale.stage));
const offers = (list, withDone) => rows(list, withDone).flatMap((x) => x.sale.offers ?? []);
ok(rows(mf, true).length > rows(mf, false).length, `Model Fund I, Assets for Sale: ticking "Include closed and withdrawn" adds rows (${rows(mf, false).length} to ${rows(mf, true).length})`);
ok(offers(mf, true).length > offers(mf, false).length, `Model Fund I, Offers: ticking "Include closed and withdrawn" adds offers (${offers(mf, false).length} to ${offers(mf, true).length})`);
ok(all.some((x) => x.sale.stage === "closed") && all.some((x) => x.sale.stage === "withdrawn"), "the sample firm has at least one closed and one withdrawn sale");
ok(mf.filter((x) => x.sale.stage === "closed").length === 0 && rows(mf, false).length === 3, "Model Fund I still holds no sold asset and three sales in progress");
const w = mf.find((x) => x.sale.stage === "withdrawn");
if (w) {
  const s = w.sale, marks = F.valuations[w.dealId] ?? {}, q = Object.keys(marks).sort().pop(), o = s.offers[0], b = s.bovs[0];
  const money = (v) => `$${v.toLocaleString("en-US")}`;
  ok(mf.filter((x) => x.dealId === w.dealId).length === 1, `${w.asset} has no other sale`);
  ok(b && b.price === marks[q].value && b.capPct === marks[q].capRate && s.targetPrice === marks[q].value, `the broker's opinion and the asking price are the asset's ${q} valuation (${money(marks[q].value)} at ${marks[q].capRate}%)`);
  ok(o && o.price === w.inputs.purchasePrice && o.price < b.price, `the offer is the price paid for the asset (${money(w.inputs.purchasePrice)}), below the broker's opinion`);
  ok(s.withdrawnReason.includes(money(o.price)) && s.withdrawnReason.includes(money(b.price)), "the reason it was withdrawn states those two figures");
  ok(D.BUYER_TYPES.includes(o.buyerType) && o.buyerType !== "Private investor" && s.reason === "opportunistic", `the buyer is typed (${o.buyerType}) and the reason is ${D.reasonLabel(s.reason)}`);
  const started = s.createdAt.slice(0, 10);
  ok(w.inputs.acquisitionDate < started && started <= o.date && o.date <= TODAY, `dates in order: bought ${w.inputs.acquisitionDate}, sale started ${started}, offer ${o.date}, today ${TODAY}`);
  const acq = w.inputs.salesComps.comps, dc = AM.saleCompsOf(s)?.comps ?? [];
  ok(acq.length > 0 && dc.length === acq.length && dc.every((c, i) => c.name === acq[i].name && c.price === acq[i].price && c.sf === acq[i].sf && c.id !== acq[i].id), "its comps are the asset's acquisition comps, as copies");
  // It moves nothing: the asset's model with and without it, and it is not counted as a sale in progress.
  const fig = (inp) => { const r = C.underwrite(inp); return JSON.stringify([r.returns.irr, r.returns.equityMultiple, r.debt.loanAmount, r.debt.equityRequired, r.annualCashFlows.map((c) => c.pretaxCashFlow)]); };
  ok(fig(w.inputs) === fig({ ...w.inputs, dispositions: [] }), "the asset's loan, equity, cash flows and returns are the same with and without it");
  ok(!D.activeSales(F.raw).some((x) => x.sale.id === s.id) && !D.trackRecord(F.raw, F.valuations).some((r) => r.asset === w.asset), "it is not a sale in progress and not on the Track Record");
  // The load step for a firm that already holds the sample.
  ok(!!SS?.withSampleWithdrawnSale, "the load step exists (lib/sampleSales.js withSampleWithdrawnSale)");
  if (SS?.withSampleWithdrawnSale) {
    const before = { ...w.inputs, dispositions: [] };
    const again = SS.withSampleWithdrawnSale(before, w.dealId, { valuations: F.valuations });
    ok(JSON.stringify(again.dispositions) === JSON.stringify(w.inputs.dispositions), "a firm loaded before this release ends with the same withdrawn sale as a new one");
    ok(SS.withSampleWithdrawnSale(again, w.dealId, { valuations: F.valuations }) === again, "running the step twice adds nothing more");
    const mine = { ...before, dispositions: [{ ...D.makeSale(), id: "my-sale" }] };
    ok(SS.withSampleWithdrawnSale(mine, w.dealId, { valuations: F.valuations }) === mine, "an asset the user has started a sale on is left alone");
    const other = F.raw.find((d) => d.id !== w.dealId && !(d.inputs.dispositions ?? []).length);
    ok(SS.withSampleWithdrawnSale(other.inputs, other.id, { valuations: F.valuations }) === other.inputs, "no other asset is touched");
    const flat = { [w.dealId]: { [q]: { ...marks[q], value: w.inputs.purchasePrice } } };
    ok(SS.withSampleWithdrawnSale(before, w.dealId, { valuations: {} }) === before && SS.withSampleWithdrawnSale(before, w.dealId, { valuations: flat }) === before, "with no valuation, or a valuation not above the price paid, nothing is added (the story would not be true)");
  }
} else ok(false, "Model Fund I has a withdrawn sale to check");
done();
