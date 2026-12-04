// 07. Sell/Hold "Change each hold by": an asset showing "Sell now" is turned into a base plan or a hold, without a word.
// lib/sellHold.js:302-309 allHoldDecisions (1.3.3.5.1, D20: "counts from what is showing and keeps a refinance"):
// `cur?.years ?? a.baseHold` reads a sell decision ({ decision: "sell" }, no years: components/SellHold.jsx:82) as the
// base hold, and line 309 keeps only "refi". So +0 years, which must leave every asset as it is showing (the release's
// own proof says so for hold, refi and base), un-sells the asset; it is not listed in `capped` either.
// The same way the release fixed a refinance being turned into a plain hold.
const { lib, ok, done } = require("./_e.cjs");
const SH = lib("sellHold");
const deals = [{ id: "a", inputs: { propertyName: "A" } }, { id: "b", inputs: { propertyName: "B" } }];
const an = (baseHold) => ({ status: "ok", baseHold, holds: [3, 4, 5, 6, 7].map((years) => ({ years })) });
const analyses = { a: an(5), b: an(5) };
const showing = { a: { decision: "sell" }, b: { decision: "refi", years: 6 } };
const z = SH.allHoldDecisions(deals, analyses, { mode: "shift", years: 0, decisions: showing });
console.log(`showing: A "Sell now", B refinance to year 6.  After "change each hold by 0": A ${JSON.stringify(z.decisions.a)}, B ${JSON.stringify(z.decisions.b)}; listed as changed: ${JSON.stringify(z.capped)}`);
ok(z.decisions.b.decision === "refi" && z.decisions.b.years === 6, "control: +0 leaves the refinance as it is showing");
ok(z.decisions.a.decision === "sell", `+0 leaves "Sell now" as it is showing (got ${JSON.stringify(z.decisions.a)})`);
const p = SH.allHoldDecisions(deals, analyses, { mode: "shift", years: 1, decisions: showing });
console.log(`After "change each hold by +1": A ${JSON.stringify(p.decisions.a)}; listed as changed: ${JSON.stringify(p.capped)}`);
ok(p.decisions.a.decision === "sell" || p.capped.some((x) => x.id === "a"), `+1 keeps "Sell now" (there is no hold to lengthen), or at least lists the asset as changed (got ${JSON.stringify(p.decisions.a)}, nothing listed)`);
// Walk-through D: "1.5" years matched no hold year, so every decision read "Base plan" with a blank multiple.
const h = SH.allHoldDecisions(deals, analyses, { mode: "shift", years: 1.5, decisions: { b: { decision: "hold", years: 4 } } });
ok(Number.isInteger(h.decisions.b.years) && analyses.b.holds.some((o) => o.years === h.decisions.b.years), `a part year is rounded to a whole hold year the asset has (1.5 on year 4 gives ${JSON.stringify(h.decisions.b)})`);
done();
