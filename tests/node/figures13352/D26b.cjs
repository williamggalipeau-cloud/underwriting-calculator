// D26b / E62 (buyer types and the reason). Every sample buyer was typed "Private investor": "Example Logistics
// REIT" and "Fictional Pacific Industrial Fund II" among them. Cause: reading an offer letter into a sale never set
// the buyer type, so every offer kept the form's first choice. And every sample sale gave "Business plan complete"
// as its reason, on assets bought three to eight months earlier with their capital plans still being spent.
// Expected: an offer letter from a buyer whose name says what it is (a REIT, a fund, a 1031 exchange, a developer)
// offers that type as a row to apply; a name that says nothing leaves the type alone; a type a person chose is not
// ticked for change. The sample sales, read from their letters by that function, carry those types, and their
// reason is not "Business plan complete" while the asset's hold is under its planned hold.
const { lib, ok, done, firm } = require("../figures13351/_e.cjs");
const DA = lib("dispositionApply"), D = lib("dispositions");
const letter = (buyer) => ({ doc_type: "offer_letter", fields: [{ key: "buyer", value: buyer, status: "found", evidence: [{ quote: `The Buyer is ${buyer}.`, page: 1 }] }, { key: "purchase_price", value: "$10,000,000", status: "found", evidence: [{ quote: "The Purchase Price is $10,000,000.", page: 1 }] }] });
const base = { acquisitionDate: "2024-01-15", dispositions: [{ ...D.makeSale(), id: "s1", stage: "marketing" }] };
const typeFor = (buyer, inputs = base) => {
  const meta = { type: "offer_letter", saleId: "s1" }, abs = letter(buyer);
  const rows = DA.dispositionRows(inputs, meta, abs).rows;
  const out = DA.applyDisposition(inputs, meta, abs, rows.filter((r) => r.checked).map((r) => r.key), { todayISO: "2026-11-27" }).inputs;
  return { row: rows.find((r) => r.key === "buyerType") ?? null, type: out.dispositions[0].offers.find((o) => o.buyer === buyer)?.buyerType };
};
ok(typeof DA.buyerTypeOf === "function", "reading an offer letter works out the buyer type from the buyer's name (buyerTypeOf)");
for (const [buyer, want] of [["Example Logistics REIT", "REIT"], ["Fictional Pacific Industrial Fund II", "Institutional fund"], ["Sample 1031 Exchange Holdings LLC", "1031 exchange"], ["Demo Development Co.", "Developer"]]) {
  const t = typeFor(buyer);
  ok(t.type === want && t.row?.docValue === want && D.BUYER_TYPES.includes(want), `"${buyer}" is read as ${want} (got ${t.type})`);
}
{
  const t = typeFor("Demo Flex Owners LLC");
  ok(t.row === null && t.type === "Private investor", `a name that says nothing ("Demo Flex Owners LLC") offers no buyer type and keeps the form's first choice (got ${t.type})`);
  const mine = { ...base, dispositions: [{ ...base.dispositions[0], offers: [D.makeOffer({ id: "o1", buyer: "Example Logistics REIT", buyerType: "User / owner-occupier", price: 9e6 })] }] };
  const r = DA.dispositionRows(mine, { type: "offer_letter", saleId: "s1" }, letter("Example Logistics REIT")).rows.find((x) => x.key === "buyerType");
  ok(r && r.checked === false && typeFor("Example Logistics REIT", mine).type === "User / owner-occupier", "a buyer type a person chose is shown beside the letter's but not ticked, and stays");
}
// The sample sales, as the firm holds them.
const F = firm(), sales = D.allSales(F.raw).filter((x) => x.sale.startedFrom === "Sample sale (fictional)");
const offers = sales.flatMap((x) => x.sale.offers.map((o) => ({ asset: x.asset, ...o })));
console.log(offers.map((o) => `${o.asset}: ${o.buyer} = ${o.buyerType}`).join("\n"));
ok(offers.length >= 3 && offers.every((o) => o.buyerType === (DA.buyerTypeOf?.(o.buyer) ?? "Private investor")), "each sample offer's buyer type is what its buyer's name says");
ok(offers.some((o) => o.buyerType === "REIT") && offers.some((o) => o.buyerType === "Institutional fund") && new Set(offers.map((o) => o.buyerType)).size >= 3, "the sample buyers are not all one type (a REIT, a fund and a private investor)");
for (const x of sales) {
  const heldYears = (Date.parse(x.sale.createdAt.slice(0, 10)) - Date.parse(x.inputs.acquisitionDate)) / 86400000 / 365.25, planned = (x.inputs.uwBaseline?.inputs ?? x.inputs).holdPeriodYears;
  ok(!(x.sale.reason === "plan_complete" && heldYears < planned - 1) && !(x.sale.reason === "hold_reached" && heldYears < planned - 1), `${x.asset}: held ${heldYears.toFixed(1)} of ${planned} planned years, the reason is not "${D.reasonLabel("plan_complete")}" or "${D.reasonLabel("hold_reached")}" (it is "${D.reasonLabel(x.sale.reason)}")`);
}
// A firm that already holds the sample (the sales as they were) gets the same by the automatic load's term changes,
// and a sale whose reason or buyer type the user changed is left alone.
{
  const T = lib("sampleDocTerms");
  for (const x of sales) {
    const old = { ...x.inputs, dispositions: x.inputs.dispositions.map((s) => (s.id === x.sale.id ? { ...s, reason: "plan_complete", createdAt: "2026-11-27T12:00:00.000Z", comps: { ...s.comps, startedAt: "2026-11-27" }, offers: s.offers.map((o) => ({ ...o, buyerType: "Private investor" })) } : s)) };
    const id = F.raw.find((d) => d.inputs.propertyName === x.inputs.propertyName).id;
    const next = T.withSampleTermChanges(old, id, { fromVersion: 34 });
    ok(JSON.stringify(next.dispositions) === JSON.stringify(x.inputs.dispositions), `${x.asset}: a firm loaded before this release ends with the same sample sale as a new one`);
    const mine = { ...old, dispositions: old.dispositions.map((s) => ({ ...s, reason: "fund_term", offers: s.offers.map((o) => ({ ...o, buyerType: "Other" })) })) };
    const kept = T.withSampleTermChanges(mine, id, { fromVersion: 34 }).dispositions.find((s) => s.id === x.sale.id);
    ok(kept.reason === "fund_term" && kept.offers.every((o) => o.buyerType === "Other"), `${x.asset}: a reason and buyer type the user chose are kept`);
  }
}
done();
