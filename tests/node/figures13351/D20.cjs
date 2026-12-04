// D20. Sell/Hold "Change each hold by": it counted from the base plan, not from what was showing, and turned a
// refinance decision into a plain hold without saying so. The user, 12/4: count from what is showing, keep a refinance.
const { lib, ok, done } = require("../bughunt1335/_h.cjs");
const SH = lib("sellHold");
const deals = [{ id: "a", inputs: { propertyName: "A" } }, { id: "b", inputs: { propertyName: "B" } }, { id: "c", inputs: { propertyName: "C" } }];
const an = (baseHold) => ({ status: "ok", baseHold, holds: [3, 4, 5, 6, 7].map((years) => ({ years })) });
const analyses = { a: an(5), b: an(5), c: an(5) };
const showing = { a: { decision: "hold", years: 6 }, b: { decision: "refi", years: 5 }, c: { decision: "base" } };
const r = SH.allHoldDecisions(deals, analyses, { mode: "shift", years: 1, decisions: showing }).decisions;
ok(r.a.decision === "hold" && r.a.years === 7, "an asset showing a 6-year hold goes to 7 (6 + 1), not to 6 (base 5 + 1)");
ok(r.b.decision === "refi" && r.b.years === 6, "a refinance decision stays a refinance, one year longer");
ok(r.c.decision === "hold" && r.c.years === 6, "an asset on its base plan goes to base + 1");
const z = SH.allHoldDecisions(deals, analyses, { mode: "shift", years: 0, decisions: showing }).decisions;
ok(z.a.years === 6 && z.b.decision === "refi" && z.c.decision === "base", "+0 leaves every asset as it is showing");
const cap = SH.allHoldDecisions(deals, analyses, { mode: "shift", years: 3, decisions: showing });
ok(cap.decisions.a.years === 7 && cap.capped.some((x) => x.id === "a" && x.wanted === 9), "a hold past the last allowed year is cut back and listed");
done();
