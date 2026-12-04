// E58 with A12. Portfolio Impact listed "Example Crossroads Logistics" twice under one label, with different results
// (equity +$4.60M and +$5.08M): the second was the deal's joint venture underwriting (a lower loan) being put into
// Model Fund I. The candidates of a portfolio are worked here by hand from the Pipeline rows' own "underwritten in"
// lists, not from the function: a deal underwritten in the portfolio is listed once, with that underwriting.
const { lib, ok, done, pipe, firm, src, TODAY } = require("./_c.cjs");
const FI = lib("fundImpact"), U = lib("pipelineUnderwritings");
const F = firm(), P = pipe();
const isPl = (d) => FI.isPipeline(d, TODAY, "");
// What the page did: every pipeline deal record with no portfolio, under every portfolio.
const before = P.open.filter((d) => isPl(d) && (!d.inputs.fundName?.trim() || d.inputs.fundName.trim() === F.MF));
const names = (list) => list.map((d) => d.inputs.propertyName).sort();
const twice = names(before).filter((n, i, a) => a.indexOf(n) !== i);
console.log(`old list under Model Fund I: ${names(before).join(", ")}`);
ok(twice.includes("Example Crossroads Logistics"), "control: on the old rule Crossroads is listed twice under Model Fund I (the finding reproduced)");
const cross = P.rows.find((r) => r.id === "sample-pl-1"), uws = U.underwritingsOf(cross);
ok(uws.length === 2 && uws[0].fund === F.MF && uws[1].fund === F.JV, "control: Crossroads has two underwritings, one in Model Fund I and one in the joint venture");
const q1 = P.dealOf("sample-pl-1").quick, q2 = P.dealOf("sample-pl-1", 2).quick;
ok(q2.ltvPct < q1.ltvPct, `control: the joint venture's underwriting has the lower loan (${q2.ltvPct}% against ${q1.ltvPct}%), hence the two results`);

let PA = null; try { PA = lib("portfolioAssets"); } catch { PA = null; }
ok(PA && typeof PA.impactCandidates === "function", "lib/portfolioAssets.js has impactCandidates");
if (PA && PA.impactCandidates) {
  const list = (fund) => PA.impactCandidates(P.open, P.rows, fund, { isPipeline: isPl });
  // By hand, from the rows: for each active row, its underwriting in the portfolio if it has one, else all it has.
  const hand = (fund) => P.rows.flatMap((r) => { const all = U.underwritingsOf(r); const here = all.filter((u) => u.fund === fund); return (here.length ? here : all).map((u) => u.dealId); }).sort();
  for (const fund of [F.MF, F.JV, F.SMA]) {
    const got = list(fund);
    console.log(`${fund}: ${got.map((c) => `${c.deal.inputs.propertyName}${c.here ? "" : ` [underwritten in ${c.underwrittenIn || "no portfolio"}]`}`).join("; ")}`);
    ok(JSON.stringify(got.map((c) => c.deal.id).sort()) === JSON.stringify(hand(fund)), `${fund}: the candidates are the hand list (${hand(fund).length})`);
    const labels = got.map((c) => `${c.deal.inputs.propertyName}|${c.here ? "" : c.underwrittenIn}`);
    ok(new Set(labels).size === labels.length, `${fund}: no two candidates read the same`);
  }
  const mf = list(F.MF).filter((c) => c.deal.inputs.propertyName === "Example Crossroads Logistics");
  ok(mf.length === 1 && mf[0].deal.id === uws[0].dealId && mf[0].here, "Model Fund I lists Crossroads once, with its own underwriting");
  const jv = list(F.JV).filter((c) => c.deal.inputs.propertyName === "Example Crossroads Logistics");
  ok(jv.length === 1 && jv[0].deal.id === uws[1].dealId, "the joint venture lists Crossroads once, with the joint venture's underwriting");
  ok(list(F.SMA).filter((c) => c.deal.inputs.propertyName === "Example Crossroads Logistics").every((c) => !c.here && c.underwrittenIn), "a portfolio the deal is not underwritten in still offers it, each underwriting naming its portfolio");
  // An underwriting in no portfolio yet is an option everywhere; with no rows the list is as it was.
  const loose = { id: "x-loose", inputs: { ...P.dealOf("sample-pl-2").inputs, propertyName: "Loose deal" } };
  ok(PA.impactCandidates([...P.open, loose], P.rows, F.MF, { isPipeline: isPl }).some((c) => c.deal.id === "x-loose" && c.underwrittenIn === ""), "a deal not on the Pipeline is still a candidate");
  // The one candidate's result is the Model Fund I underwriting's equity (the smaller of the two).
  const terms = { ...F.funds[F.MF], name: F.MF };
  const eq = (d) => FI.fundImpact(F.raw.filter((x) => x.inputs.fundName === F.MF), terms, [d], { todayISO: TODAY, base: "all" }).change.equity;
  const e1 = eq(P.dealOf("sample-pl-1")), e2 = eq(P.dealOf("sample-pl-1", 2));
  console.log(`equity added: own underwriting ${Math.round(e1).toLocaleString()}, the joint venture's ${Math.round(e2).toLocaleString()}`);
  ok(e2 > e1 + 1000, "control: the two underwritings do give different results, so listing both under one name was a real fault");
}
const page = src("components/FundImpact.jsx");
ok(/impactCandidates\(deals, rows, fund/.test(page) && /underwritten in \$\{whereOf\(d\.id\)\}/.test(page), "the page lists impactCandidates and prints the portfolio of an underwriting made for another one");
// "$-12.02M": the minus sign goes before the $, and an over-commitment is said in words.
ok(!/`\$\$\{\(v \/ 1e6\)\.toFixed\(2\)\}M`\)/.test(page) && /impact-overcommitted/.test(page), 'a negative amount prints as "−$12.02M" and the page warns when the deal needs more than the dry powder');
ok(/impact-base-note/.test(page), 'the page says when "vs. owned assets only" cannot differ (no other asset waiting to close)');
const line = src("components/ScreenerFundImpact.jsx");
ok(!/`\$\$\{\(v \/ 1e6\)\.toFixed\(2\)\}M`\)/.test(line) && /more than the portfolio has left/.test(line), "the Underwriter's line prints the sign before the $ and says how much is missing");
done();
