// E10. Distribution Analysis pays LPs $0 in a quarter in which LP capital was called.
// lib/distributions.js:179-180 splitDistribution runs the waterfall on the fund's events dated BEFORE the first day
// of the quarter, then adds the distribution at the quarter end. Capital called during the quarter is dropped, so the
// waterfall sees no LP capital outstanding and holds the whole distribution ("income beyond the pref and the capital
// outstanding waits for the next sale"), while the same card shows "LP contributed" as of the quarter end.
// (Bug hunt 02 fixed the same thing for sale proceeds, splitSaleProceeds, in 1.3.3.5.1.)
// Worked independently here: income pays the LPs' accrued pref, then returns their capital. With $7.6M of LP capital
// out and a distribution far smaller than that, all of the LPs' 95% goes to them and the GP's 5% to the GP.
const { lib, ok, done, firm } = require("./_e.cjs");
const D = lib("distributions");
const F = firm(), TODAY = "2026-11-27", M = (x) => `$${Math.round(x).toLocaleString("en-US")}`;
const deals = F.of(F.MF), base = F.funds[F.MF], lpPct = 1 - (base.gpCommitPct ?? 5) / 100;
const run = (callDate) => {
  const terms = { ...base, capitalActivity: [...(base.capitalActivity ?? []),
    { id: "t-call", date: callDate, type: "call", amount: 8000000, purpose: "line-repay", notes: "" },
    { id: "t-repay", date: callDate, type: "repay", amount: 8000000, purpose: "line-repay", notes: "" }] };
  const calc = D.distributable(deals, terms, "2026-06-30", { todayISO: TODAY });
  return { calc, pick: D.chooseDistribution(calc, terms, { mode: "pct", value: 100 }) };
};
// Control: the same $8.0M called the quarter before (3/20/2026).
const before = run("2026-03-20");
ok(before.calc.total > 1000 && before.calc.total < 8000000 * lpPct, `control: 2026 Q2 distributable cash is ${M(before.calc.total)}, well under the ${M(8000000 * lpPct)} of LP capital called`);
ok(Math.abs(before.pick.lp - before.pick.amount * lpPct) < 1 && Math.abs(before.pick.gp - before.pick.amount * (1 - lpPct)) < 1, `control: called on 3/20/2026 (the quarter before), the LPs are paid their ${lpPct * 100}%: ${M(before.pick.lp)} of ${M(before.pick.amount)}`);
// The fault: the same call made on 5/15/2026, inside the quarter being distributed.
const inside = run("2026-05-15"), a = inside.pick.amount;
console.log(`called on 5/15/2026 (inside 2026 Q2): proposed ${M(a)}: ${M(inside.pick.lp)} to LPs, ${M(inside.pick.gp)} to the GP, ${M(inside.pick.heldBack)} held by the waterfall`);
ok(Math.abs(a - before.pick.amount) < 1, "control: the cash to distribute is the same either way");
ok(Math.abs(inside.pick.lp - a * lpPct) < 1, `the LPs are paid ${M(a * lpPct)} (${lpPct * 100}% of ${M(a)}: pref, then return of the capital called on 5/15); the page pays them ${M(inside.pick.lp)}`);
ok(Math.abs(inside.pick.gp - a * (1 - lpPct)) < 1, `the GP's capital is paid its ${Math.round((1 - lpPct) * 100)}%, ${M(a * (1 - lpPct))} (the page pays ${M(inside.pick.gp)})`);
ok(inside.pick.heldBack < 1, `nothing is held by the waterfall (the page holds ${M(inside.pick.heldBack)})`);
done();
