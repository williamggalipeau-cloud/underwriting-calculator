// E55, the portfolio's side. A sold asset's cash in its portfolio's flows (Portfolio Return, distributions, the
// capital account) must be the sale Track Record shows: the net proceeds on the closing date, nothing after it, and
// in total the same profit. The asset's model now runs to the hold year the sale falls in (E55), so the portfolio's
// timeline (lib/fundTimeline.js) must end that year on the sale date; left alone it puts the sale on the next
// anniversary of the purchase (Example Gateway Industrial Park, sold 6/30/2026, read 6/15/2027).
// Expected, not from the timeline: the closing statement on the asset (date, net) and Track Record's profit, less
// the portfolio's own acquisition and disposition fees, which the asset's figures do not carry.
const { lib, ok, done, firm } = require("../figures13351/_e.cjs");
const T = lib("fundTimeline"), D = lib("dispositions"), FP = lib("fundPlan"), SP = lib("samplePortfolio");
const F = firm(), cents = (x) => Math.round(x * 100) / 100, $ = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 2 });
const raw = F.raw.find((d) => (d.inputs.dispositions ?? []).some((s) => s.stage === "closed" && s.scope !== "partial"));
const terms = F.funds[raw.inputs.fundName], cl = raw.inputs.dispositions.find((s) => s.stage === "closed").closing;
const row = D.trackRecord([raw], F.valuations)[0];
function check(label, inputs) {
  const snap = SP.snapshotDeal(inputs, raw.id), q = T.assetQuarterlyEvents(snap, terms, FP.distPolicy(terms));
  const c = inputs.dispositions.find((s) => s.stage === "closed").closing, tr = D.trackRecord([{ id: raw.id, inputs }], {})[0];
  const sale = q.events.filter((e) => e.kind === "capital");
  const last = q.gross.reduce((m, g) => (g.date > m ? g.date : m), "");
  const total = q.gross.reduce((s, g) => s + g.amount, 0);
  console.log(`${label}: sold ${c.date}, net ${$(c.net)}; the portfolio's sale event: ${sale.map((e) => `${e.date} ${$(e.amount)}`).join(", ")}; last flow ${last}; total ${$(total)} against Track Record profit ${$(tr.profit)} less fees ${$(q.acqFee + q.dispFee)}`);
  ok(sale.length === 1 && sale[0].date === c.date, `${label}: the sale is in the portfolio's flows on its closing date ${c.date} (got ${sale.map((e) => e.date).join(", ")})`);
  ok(sale.length === 1 && cents(sale[0].amount) === cents(c.net - q.dispFee), `${label}: for the closing statement's net proceeds less the portfolio's disposition fee, ${$(cents(c.net - q.dispFee))} (got ${$(cents(sale[0]?.amount ?? 0))})`);
  ok(last === c.date && T.exitDate(snap, terms) === c.date, `${label}: nothing is dated after the sale (last flow ${last}, exit ${T.exitDate(snap, terms)})`);
  ok(cents(total) === cents(tr.profit - q.acqFee - q.dispFee), `${label}: the asset's flows in the portfolio add to Track Record's profit less the portfolio's fees, ${$(cents(tr.profit - q.acqFee - q.dispFee))} (got ${$(cents(total))})`);
}
check(`${row.asset} (the sample's closed sale)`, raw.inputs);
// The same asset sold part-way through a year and on an anniversary.
for (const date of ["2025-02-10", "2025-06-15"]) {
  const open = { ...raw.inputs, realizedSalePrice: 0, realizedSellingCosts: 0, realizedLoanPayoff: null, realizedSaleDate: "", dispositions: raw.inputs.dispositions.map((s) => ({ ...s, stage: "contract", closing: null })) };
  check(`sold ${date}`, D.closeSale(open, open.dispositions[0].id, { date, price: cl.price }));
}
done();
