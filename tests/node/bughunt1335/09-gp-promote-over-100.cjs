// GP parties whose promote shares add to more than 100% (the Fund Terms editor shows an amber note but saves them)
// are each paid their entered share of the whole promote: the parties together receive more promote than the
// waterfall paid. Capital shares that add to more than 100% are scaled back; promote shares are not.
const { lib, ok, done, sum, fmt } = require("./_h.cjs");
const G = lib("gpEconomics");
const terms = { ...lib("fundTerms").DEFAULT_FUND_TERMS, gpParties: [{ id: "a", who: "firm", name: "", capitalPct: 50, promotePct: 60 }, { id: "b", who: "external", name: "Partner Co", capitalPct: 50, promotePct: 60 }] };
const f = { fund: "F", years: [], assets: [{ id: "x", name: "Asset", acq: "2026-01-01", exit: "2030-01-01", equity: 1_000_000, promote: 1_000_000, coinvest: 100_000 }], fees: {}, promoteTotal: 1_000_000, promoteRealized: 0, coinvest: { equity: 50_000, profit: 100_000, irr: null }, feesToDateByType: {}, equity: { lp: 950_000, gp: 50_000, lpMultiple: 2 } };
const pe = G.partyEconomics(f, terms);
const paid = sum(pe.gp.parties.map((g) => g.promote)) + pe.sponsor.promote;
console.log(`promote paid by the waterfall 1,000,000; GP side ${fmt(pe.gp.promote)}; parties ${pe.gp.parties.map((g) => `${g.label} ${fmt(g.promote)}`).join(", ")}; operator ${fmt(pe.sponsor.promote)}`);
ok(Math.abs(sum(pe.gp.parties.map((g) => g.promote)) - pe.gp.promote) < 1, `the GP parties' promote adds to the GP side's promote (${fmt(sum(pe.gp.parties.map((g) => g.promote)))} vs ${fmt(pe.gp.promote)})`);
ok(paid <= 1_000_000 + 1, `the parties never receive more promote than was paid (got ${fmt(paid)})`);
done();
