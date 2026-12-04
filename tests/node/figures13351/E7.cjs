// E7. GP Economics: "Where this firm is both GP and operator, its total is $X (GP $Y + operator $Z ...; see Total
// Economics)". components/GpEconomics.jsx:160 adds t.total, the WHOLE GP side (outside GP partners included), to the
// operator's total. The firm's own part of the GP side is t.firmShare (shown two lines above: "This firm's share").
// Worked independently here: the firm's GP parties' co-invest profit and promote, plus the operator's fees and
// promote, added up party by party; and Total Economics' own total (lib/firmEconomics.js) as a second route.
// The sentence's expression is read from the page's source, so this passes once the page is corrected.
const { lib, ok, done, sum, firm, src, TODAY } = require("./_e.cjs");
const G = lib("gpEconomics"), FE = lib("firmEconomics");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`;
const m = src("components/GpEconomics.jsx").match(/its total is \{fmtM\(([^}]+)\)\} \(GP \{fmtM\(([^}]+)\)\}/);
ok(!!m, "the sentence is found in components/GpEconomics.jsx");
const say = (expr, t, other) => new Function("t", "other", `return (${expr});`)(t, other);
const per = Object.fromEntries([F.MF, F.JV, F.SMA].map((n) => [n, G.fundGpEconomics(n, F.of(n), F.funds[n], { todayISO: TODAY })]));
for (const [label, list] of [...Object.entries(per).map(([n, f]) => [n, [f]]), ["All portfolios", Object.values(per)]]) {
  const gp = G.firmPartyEconomics(list, "gp"), op = G.firmPartyEconomics(list, "sponsor");
  // By hand: this firm's GP parties (co-invest profit + promote share + any GP fee), then the operator side.
  const firmGp = sum(list.flatMap((f) => f.parties.gp.parties.filter((g) => g.who === "firm").map((g) => g.coinvest + g.promote + g.fees)));
  const operator = sum(list.map((f) => f.parties.sponsor.fees + f.parties.sponsor.promote + f.parties.sponsor.coinvest));
  const hand = firmGp + operator, page = FE.firmEconomics(list).totals.total;
  const total = say(m[1], gp.totals, op), gpPart = say(m[2], gp.totals, op);
  console.log(`${label}: firm's GP share ${M(firmGp)} + operator ${M(operator)} = ${M(hand)}; Total Economics ${M(page)}; the sentence says ${M(total)} (GP ${M(gpPart)})`);
  ok(Math.abs(hand - page) < 1, `${label}: control: the parts add to Total Economics' total`);
  ok(Math.abs(total - hand) < 1, `${label}: the sentence's total is the firm's, ${M(hand)} (it says ${M(total)})`);
  ok(Math.abs(gpPart - firmGp) < 1, `${label}: its "GP" part is the firm's share of the GP side, ${M(firmGp)} (it says ${M(gpPart)})`);
}
done();
