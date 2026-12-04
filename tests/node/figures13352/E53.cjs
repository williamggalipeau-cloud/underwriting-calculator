// E53 (the Stress Testing "Portfolio impact" parts). In the per-asset table: the base DSCR was blank for every asset
// (the base column read the saved asset's stored figures, which hold no DSCR); a cash yield that rose under the
// stress was printed in red (the figure was coloured by a fixed level, 7%, not by which way it moved); and a change
// of a few hundredths of a point read "-0.0 points".
// Checked by hand: each asset's base DSCR is NOI / debt service of the hold year today falls in, from the model's
// own yearly cash flow; the direction and the rounding on hand-made numbers.
const { lib, ok, done, firm, src, TODAY } = require("../figures13351/_e.cjs");
const SP = lib("stressPortfolio"), FT = lib("fundTimeline"), { underwrite } = lib("calculations");
const F = firm(), deals = F.of(F.MF), terms = F.funds[F.MF];
// 1. Base DSCR: every asset has one, the hand-worked figure.
const base = (SP.baseDeals ?? (() => deals.map((d) => ({ ...d, stressedMetrics: d.metrics }))))(deals, TODAY, terms);
for (const d of deals) {
  const r = underwrite(d.inputs), acq = d.inputs.acquisitionDate;
  const yr = TODAY > acq ? Math.min(r.annualCashFlows.length, Math.max(1, FT.holdYearOn(acq, TODAY))) : 1;
  const cf = r.annualCashFlows[yr - 1], hand = yr > 1 ? cf.noi / cf.debtService : r.debt.dscr;
  const shown = base.find((x) => x.id === d.id)?.stressedMetrics?.dscr;
  ok(Number.isFinite(shown) && Math.abs(shown - hand) < 0.005, `${d.inputs.propertyName}: base DSCR, hold year ${yr}: ${hand.toFixed(2)}x by hand; the base column shows ${Number.isFinite(shown) ? shown.toFixed(2) + "x" : "blank"}`);
}
const page = src("components/StressTest.jsx");
ok(/const b = baseSavedDeals\.find\(\(x\) => x\.id === deal\.id\)\?\.stressedMetrics/.test(page), "the table's base column is the same working as its stressed column, with no factor moved (not the saved asset's stored figures)");
// With no factor moved, base and stressed are the same figure in every column.
const none = deals.map((d) => SP.stressedDeal(d, SP.ZERO_FACTORS, TODAY, terms));
ok(none.every((s) => { const b = base.find((x) => x.id === s.id)?.stressedMetrics ?? {}; return ["irr", "equityMultiple", "yearOneCashOnCash", "dscr", "equityRequired"].every((k) => b[k] === s.stressedMetrics[k]); }), "no factor moved: every base figure equals its stressed figure");
// 2. Direction decides the colour.
const tone = SP.changeTone ?? (() => "?");
ok(tone(5.2, 5.9, true) === "better", `a cash yield that rises from 5.2% to 5.9% is better, though under 7% (got ${tone(5.2, 5.9, true)})`);
ok(tone(5.9, 5.2, true) === "worse" && tone(1.4, 1.2, true) === "worse", "a figure that falls where higher is better is worse");
ok(tone(1000000, 1200000, false) === "worse" && tone(1200000, 1000000, false) === "better", "equity required: more is worse, less is better");
ok(tone(5.2, 5.2, true) === "same" && tone(5.21, 5.24, true, 1) === "same", "no change at the precision shown is neither");
ok(tone(NaN, 5, true) === "none" && tone(5, NaN, true) === "worse", "no base figure: no colour; a stressed figure that cannot be worked (the equity is gone) is worse");
// 3. A change that rounds to zero carries no sign.
const sg = SP.signedChange ?? ((d, dp) => `${d >= 0 ? "+" : ""}${d.toFixed(dp)}`);
ok(sg(-0.04, 1) === "0.0", `-0.04 points reads "0.0" (got "${sg(-0.04, 1)}")`);
ok(sg(0.04, 1) === "0.0" && sg(0, 1) === "0.0", `+0.04 and 0 read "0.0" (got "${sg(0.04, 1)}", "${sg(0, 1)}")`);
ok(sg(-0.06, 1) === "-0.1" && sg(1.26, 1) === "+1.3" && sg(-0.004, 2) === "0.00" && sg(0.123, 2) === "+0.12", "larger changes keep their sign and rounding");
ok(!/answerDelta >= 0 \? "\+" : ""/.test(page) && !/const sign = delta >= 0 \? "\+" : "";/.test(page), "the page prints its changes through signedChange");
done();
