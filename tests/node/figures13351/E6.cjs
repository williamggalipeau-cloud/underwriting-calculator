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
done();
