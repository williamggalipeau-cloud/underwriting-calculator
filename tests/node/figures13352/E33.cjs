// E33. The rule the user agreed on 12/4 (plan, "Dry powder, agreed 12/4"): a capital call or line draw with no purpose
// tagging it to an asset, a fee or a repayment counts against the purchases no entry is tagged to, before those
// purchases are taken off dry powder. Before: commitments $100M, $20M called (untagged), purchases $49.43M: dry
// powder took off the $20M AND the whole $49.43M.
// Every expected figure below is worked by hand from the entries, not read from the function under test.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const CA = lib("capitalActivity"), FP = lib("fundPlan"), FS = lib("fundSummary"), FF = lib("fundFlows"), T = lib("fundTimeline");
const M = (x) => `$${(x / 1e6).toFixed(3)}M`, near = (a, b) => Math.abs(a - b) < 1;
const T0 = "2026-11-27", IP = "2028-12-31";
// Two purchases already made, nothing tagged to them: $30.00M and $19.43M = $49.43M.
const purchases = [{ date: "2026-02-01", amount: 30e6, dealId: "a", purchase: true }, { date: "2026-06-01", amount: 19.43e6, dealId: "b", purchase: true }];
const run = (activity) => CA.actualCapital(activity, { todayISO: T0, ipEndISO: IP, commitments: 100e6, modelCalls: purchases });
const row = (type, amount, purpose, date = "2026-03-01") => ({ date, type, amount, purpose });

// 1. One untagged $20M call. Uncalled 100 - 20 = 80; purchases not yet paid for 49.43 - 20 = 29.43; dry powder 50.57.
let c = run([row("call", 20e6, "other")]);
console.log(`1. untagged $20M call: purchases left ${M(c.untaggedAmount)}, dry powder ${M(c.dryPowderToday)}`);
ok(near(c.untaggedAmount, 29.43e6) && near(c.dryPowderToday, 50.57e6), "an untagged $20M call counts against the $49.43M of untagged purchases: $29.43M left, dry powder $50.57M (was $30.57M)");
ok(near(c.projectedCalls, 49.43e6), "commitments used = $20M called + $29.43M of purchases left = $49.43M (the purchases, once)");
ok(near(CA.commitmentsUsedParts(c).reduce((s, p) => s + p.amount, 0), c.projectedCalls), "the parts of commitments used still add to it");
// 2. A call with no purpose at all is untagged too, and so is an untagged line draw: $20M call + $5M draw = $25M.
//    Uncalled 80, line 5, purchases left 49.43 - 25 = 24.43; dry powder 80 - 5 - 24.43 = 50.57.
c = run([{ date: "2026-03-01", type: "call", amount: 20e6 }, { date: "2026-04-01", type: "draw", amount: 5e6 }]);
ok(near(c.untaggedAmount, 24.43e6) && near(c.lineToday, 5e6) && near(c.dryPowderToday, 50.57e6), `a call and a draw with no purpose: $24.43M of purchases left, dry powder $50.57M (got ${M(c.untaggedAmount)}, ${M(c.dryPowderToday)})`);
// 3. A call tagged to fees or to a line repayment does not count against purchases: dry powder 100 - 20 - 49.43 = 30.57.
for (const p of ["fees", "line-interest", "line-repay"]) {
  c = run([row("call", 20e6, p)]);
  ok(near(c.untaggedAmount, 49.43e6) && near(c.dryPowderToday, 30.57e6), `a $20M call tagged "${p}" leaves the $49.43M of purchases: dry powder $30.57M`);
}
// 4. A purchase with a tagged entry is not untagged; the untagged call covers the other one first.
//    $30M call tagged to asset a, $10M untagged call: asset b 19.43 - 10 = 9.43 left; dry powder 100 - 40 - 9.43 = 50.57.
c = run([row("call", 30e6, "acq:a"), row("call", 10e6, "other")]);
ok(near(c.untaggedAmount, 9.43e6) && near(c.dryPowderToday, 50.57e6), "a tagged purchase is left alone; the untagged call covers the untagged one: $9.43M left, dry powder $50.57M");
// 5. An untagged call larger than the untagged purchases: nothing left, and nothing is added back. 100 - 60 = 40.
c = run([row("call", 60e6, "other")]);
ok(c.untaggedAmount === 0 && near(c.dryPowderToday, 40e6), "an untagged $60M call covers all $49.43M; dry powder is $40M (never raised by the excess)");
// 6. The same money is not counted twice: a $30M draw tagged to asset a, repaid by an untagged $30M call.
//    The call went to the line, not to asset b: b's $19.43M is still to pay. Called 30, line 0: 100 - 30 - 19.43 = 50.57.
c = run([row("draw", 30e6, "acq:a", "2026-02-01"), row("call", 30e6, "other", "2026-05-01"), row("repay", 30e6, "line-repay", "2026-05-01")]);
ok(near(c.untaggedAmount, 19.43e6) && near(c.dryPowderToday, 50.57e6), `an untagged call that repaid a tagged draw does not also pay for another purchase: $19.43M left, dry powder $50.57M (got ${M(c.untaggedAmount)}, ${M(c.dryPowderToday)})`);
//    An untagged $10M draw later repaid by an untagged $10M call paid for $10M of purchases once, not twice:
//    called 10, line 0, purchases left 39.43; dry powder 100 - 10 - 39.43 = 50.57.
c = run([row("draw", 10e6, "other", "2026-02-01"), row("call", 10e6, "other", "2026-05-01"), row("repay", 10e6, "other", "2026-05-01")]);
ok(near(c.untaggedAmount, 39.43e6) && near(c.dryPowderToday, 50.57e6), `an untagged draw repaid by an untagged call counts once: $39.43M left, dry powder $50.57M (got ${M(c.untaggedAmount)}, ${M(c.dryPowderToday)})`);
// 7. An entry dated after today does not count yet.
c = run([row("call", 20e6, "other", "2026-12-15")]);
ok(near(c.untaggedAmount, 49.43e6), "an untagged call dated after today covers nothing yet");

// ── On the sample fund: every page's figure, and the fund's cash flows, with one untagged $20M call ──
const F = firm(), terms0 = F.funds[F.MF], deals = F.of(F.MF), raw = F.raw.filter((d) => d.inputs.fundName === F.MF);
const terms = { ...terms0, capitalActivity: [{ id: "x", date: "2026-03-01", type: "call", amount: 20e6, purpose: "other" }] };
const fd = T.fundDates(terms);
const events = deals.flatMap((d) => T.assetQuarterlyEvents(d, terms, FP.distPolicy(terms)).events);
const bought = -events.filter((e) => e.kind === "call" && e.purchase && e.date <= TODAY).reduce((s, e) => s + e.amount, 0);
const flows = FF.fundLpEvents(events, terms, { todayISO: TODAY, investmentPeriodEnd: fd.investmentPeriodEnd });
const auto = (flows.autoActivity ?? []).filter((x) => x.date <= TODAY);
const autoLine = Math.max(0, auto.filter((x) => x.type === "draw").reduce((s, x) => s + x.amount, 0) - auto.filter((x) => x.type === "repay").reduce((s, x) => s + x.amount, 0));
const expected = terms.targetEquity - 20e6 - autoLine - (bought - 20e6); // by hand: uncalled, less the line, less the purchases the call does not cover
const cap = FP.fundCapital(deals, terms, { todayISO: TODAY }), sm = FS.capitalSummary(terms, raw, TODAY);
console.log(`sample fund: purchases to date ${M(bought)}, expense draws on the line ${M(autoLine)}; expected dry powder ${M(expected)}; Portfolio Return ${M(cap.dryPowderToday)}, Portfolio Summary ${M(sm.dryPowder)}`);
ok(bought > 20e6, "control: the sample fund has bought more than $20M of equity");
ok(near(cap.dryPowderToday, expected), `Portfolio Return: dry powder ${M(expected)} (got ${M(cap.dryPowderToday)})`);
ok(near(sm.dryPowder, expected), `Portfolio Summary and Home: the same ${M(expected)} (got ${M(sm.dryPowder)})`);
// The fund's cash flows (returns, TVPI): the capital paid in to today for assets is the purchases once, $20M of it by
// the entered call, not the call plus every purchase.
const assetCallsToDate = -flows.events.filter((e) => e.kind === "call" && !e.fundExpense && e.date <= TODAY && e.amount < 0).reduce((s, e) => s + e.amount, 0);
ok(near(assetCallsToDate, bought), `fund cash flows: capital in for assets to today is the purchases, ${M(bought)}, once (got ${M(assetCallsToDate)})`);
done();
