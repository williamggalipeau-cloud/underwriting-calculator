// E6. Realized promote on the sample joint venture: three answers.
// lib/gpEconomics.js:105-114 (the portfolio): realized = what the waterfall has paid the GP as promote by today.
// lib/gpPartners.js:192 (an outside partner's row on GP Partners): realized = the partner's share of the promote
//   ALLOCATED to assets sold by today. lib/gpPartners.js:220 (this firm's row, same column): the portfolio's figure.
// So one column of one table holds two definitions: $0.35M for the partner, $0 for the firm.
// (GP Economics -> By asset "Realized" is the asset's status, sold; and the "By year" tables place the allocated
// promote in the year of each sale, which the pages say. Those are labels, not a second realized figure.)
// Worked independently here: the joint venture's waterfall, row by row. A promote can only be paid once the
// investors have their capital and preferred return back; after the one sale to date their capital is not back.
const { lib, ok, done, sum, firm, TODAY } = require("./_e.cjs");
const G = lib("gpEconomics"), GP = lib("gpPartners"), T = lib("fundTimeline"), FF = lib("fundFlows"), FP = lib("fundPlan");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`;
const terms = F.funds[F.JV], deals = F.of(F.JV), fd = T.fundDates(terms);
const events = deals.flatMap((d) => T.assetQuarterlyEvents(d, terms, FP.distPolicy(terms)).events);
const flows = FF.fundLpEvents(events, terms, { todayISO: TODAY, investmentPeriodEnd: fd.investmentPeriodEnd });
const wf = T.computeDatedWaterfall(flows.events, { ...FP.waterfallConfig(terms), feeAfterISO: flows.feeAfterISO });
const past = wf.ledger.filter((r) => r.date <= TODAY);
const paid = sum(past.map((r) => (r.catchUp ?? 0) + (r.splitGp ?? 0)));
const lpOut = past.at(-1).lpCapOut;
console.log(`waterfall to ${TODAY}: promote paid ${M(paid)}; investors' capital still out ${M(lpOut)}; promote over the whole life ${M(wf.gpCarry)}`);
ok(lpOut > 1e6 && paid < 1, "control: the investors' capital is not yet returned, so the waterfall has paid no promote");
const f = G.fundGpEconomics(F.JV, deals, terms, { todayISO: TODAY });
ok(Math.abs(f.promote.realized - paid) < 1, `the portfolio's realized promote is what the waterfall paid, ${M(paid)} (GP Economics: ${M(f.promote.realized)})`);
const ps = GP.partnerSummary([f], F.funds, F.gp, { todayISO: TODAY });
const partner = ps.rows.find((r) => !r.firm && r.promote > 0), us = ps.rows.find((r) => r.firm);
console.log(`GP Partners: ${partner.name} promote ${M(partner.promote)}, realized ${M(partner.realized)}; this firm promote ${M(us.promote)}, realized ${M(us.realized)}`);
const share = partner.promote / f.promote.total;
ok(Math.abs(partner.realized - paid * share) < 1, `the partner's realized promote is its ${(share * 100).toFixed(0)}% of what was paid, ${M(paid * share)} (GP Partners shows ${M(partner.realized)})`);
ok(Math.abs(sum(ps.rows.map((r) => r.realized)) - paid) < 1, `the Realized column adds to the promote paid to date, ${M(paid)} (it adds to ${M(sum(ps.rows.map((r) => r.realized)))})`);
// The same three figures on a day when promote HAS been paid (every expected figure above is $0, which a function
// that returned nothing at all would also meet). At 6/30/2029 the waterfall's own rows are summed again.
{
  const LATER = "2029-06-30";
  const flows2 = FF.fundLpEvents(events, terms, { todayISO: LATER, investmentPeriodEnd: fd.investmentPeriodEnd });
  const wf2 = T.computeDatedWaterfall(flows2.events, { ...FP.waterfallConfig(terms), feeAfterISO: flows2.feeAfterISO });
  const past2 = wf2.ledger.filter((r) => r.date <= LATER);
  const paid2 = sum(past2.map((r) => (r.catchUp ?? 0) + (r.splitGp ?? 0)));
  console.log(`waterfall to ${LATER}: catch-up ${M(sum(past2.map((r) => r.catchUp ?? 0)))} + GP split ${M(sum(past2.map((r) => r.splitGp ?? 0)))} = promote paid ${M(paid2)}; promote over the whole life ${M(wf2.gpCarry)}`);
  ok(paid2 > 100000 && paid2 <= wf2.gpCarry + 1, `control: by ${LATER} the waterfall has paid promote, ${M(paid2)}, no more than the whole life's ${M(wf2.gpCarry)}`);
  const f2 = G.fundGpEconomics(F.JV, deals, terms, { todayISO: LATER });
  ok(Math.abs(f2.promote.realized - paid2) < 1, `${LATER}: the portfolio's realized promote is what the waterfall paid, ${M(paid2)} (GP Economics: ${M(f2.promote.realized)})`);
  const ps2 = GP.partnerSummary([f2], F.funds, F.gp, { todayISO: LATER });
  const partner2 = ps2.rows.find((r) => !r.firm && r.promote > 0), us2 = ps2.rows.find((r) => r.firm);
  const share2 = partner2.promote / f2.promote.total;
  console.log(`GP Partners at ${LATER}: ${partner2.name} realized ${M(partner2.realized)}; this firm realized ${M(us2.realized)}`);
  ok(share2 > 0 && share2 < 1 && Math.abs(partner2.realized - paid2 * share2) < 1, `${LATER}: the partner's realized promote is its ${(share2 * 100).toFixed(0)}% of what was paid, ${M(paid2 * share2)} (GP Partners shows ${M(partner2.realized)})`);
  ok(us2.realized > 0 && Math.abs(sum(ps2.rows.map((r) => r.realized)) - paid2) < 1, `${LATER}: the Realized column adds to the promote paid to date, ${M(paid2)} (it adds to ${M(sum(ps2.rows.map((r) => r.realized)))})`);
}
done();
