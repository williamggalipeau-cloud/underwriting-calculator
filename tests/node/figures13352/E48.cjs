// E48. The quarter list of the Risk Report and the Performance Report offered quarters before the portfolio's first
// purchase (Model Fund I, bought from 1/30/2026: "2025 Q2" to "2025 Q4") and showed 2026 Q3's figures under them.
// Checked against something that is not the list's function: the quarters of the portfolio's own valuation
// (lib/valuations.js fundValuation) and the first purchase date written out here.
const { lib, ok, done, firm, src, TODAY } = require("../figures13351/_e.cjs");
const V = lib("valuations"), QR = lib("quarterlyReport");
const F = firm(), deals = F.of(F.MF), terms = { ...F.funds[F.MF], name: F.MF };
const first = deals.map((d) => d.inputs.acquisitionDate).sort()[0];
ok(first === "2026-01-30", `control: Model Fund I's first purchase is 1/30/2026 (${first})`);
const lastQ = V.lastCompletedQuarterEnd(TODAY);
const prevQ = (q) => { const d = new Date(`${q}T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 0)).toISOString().slice(0, 10); };
const old = []; { let q = lastQ; for (let i = 0; i < 6; i++) { old.push(q); q = prevQ(q); } }
const before = old.filter((q) => q < "2026-01-30");
console.log(`the old list: ${old.map(V.quarterLabel).join(", ")}; before the first purchase: ${before.map(V.quarterLabel).join(", ")}`);
// The reviewer's finding: a report asked for one of those quarters comes back as the latest quarter's.
const stale = QR.buildQuarterlyReport(deals, terms, F.valuations, { qEnd: before[0], todayISO: TODAY, kind: "internal" });
ok(before.length === 3 && stale.qEnd === lastQ, `control: a report asked for ${V.quarterLabel(before[0])} is the ${V.quarterLabel(stale.qEnd)} report (the finding reproduced)`);
let PA = null; try { PA = lib("portfolioAssets"); } catch { PA = null; }
ok(PA && typeof PA.reportQuarters === "function", "lib/portfolioAssets.js has reportQuarters");
if (PA && PA.reportQuarters) {
  const qs = PA.reportQuarters(deals, terms, TODAY);
  const own = V.fundValuation(deals, F.valuations, terms, { todayISO: TODAY }).quarters.map((q) => q.quarterEnd);
  console.log(`the list now: ${qs.map(V.quarterLabel).join(", ")}; the valuation's own quarters: ${own.map(V.quarterLabel).join(", ")}`);
  ok(JSON.stringify(qs) === JSON.stringify(["2026-09-30", "2026-06-30", "2026-03-31"]), "Model Fund I is offered 2026 Q3, Q2 and Q1 only (by hand: bought 1/30/2026, today 11/27/2026)");
  ok(qs.every((q) => own.includes(q)) && own.every((q) => qs.includes(q)), "they are exactly the quarters the portfolio's valuation has");
  ok(qs.every((q) => QR.buildQuarterlyReport(deals, terms, F.valuations, { qEnd: q, todayISO: TODAY, kind: "internal" }).qEnd === q), "each offered quarter's report is that quarter's own");
  // An older portfolio still gets six; one with nothing bought gets none.
  const jv = F.of(F.JV), jq = PA.reportQuarters(jv, { ...F.funds[F.JV], name: F.JV }, TODAY);
  ok(jq.length === 6 && jq[0] === lastQ, `the joint venture (bought from 2022) keeps the last six quarters (${jq.length})`);
  ok(PA.reportQuarters([], terms, TODAY).length === 0, "control: a portfolio with no assets has no quarter to offer");
}
const page = src("components/Reports.jsx");
ok(/reportQuarters\(fundDeals, terms, t0\)/.test(page) && !/for \(let i = 0; i < 6; i\+\+\) \{ o\.push\(q\); q = prevQ\(q\); \}/.test(page), "the Reports page's Quarter list (Risk Report and Performance Report) is reportQuarters");
done();
