// E5. "Called" and "Available (dry powder)" on Portfolio Summary differ from Portfolio Return -> Capital.
// lib/fundSummary.js:73 capitalSummary works its own figures:
//   - with no capital activity, "called" is the purchase equity only (line 80), so the later capital calls of the
//     assets (negative operating quarters) and the calls for fund expenses are left out;
//   - with capital activity, it reads the stored entries only (line 79, modelCalls: []), so the automatic sub line
//     draws that paid fund expenses are left out of the line balance;
//   - "Deployed in assets" (line 76) sums every asset bought, a sold one included, beside a count of assets held (89).
// Portfolio Return (components/FundAnalysis.jsx:674-722) counts all of them. Home's portfolio cards (lib/home.js:365)
// read capitalSummary too.
// Worked independently here, from the parts: purchases + later asset calls + fund expense calls, each summed from the
// dated events (lib/fundTimeline assetQuarterlyEvents, lib/fundFlows fundLpEvents), not from capitalSummary.
const { lib, ok, done, sum, firm, TODAY } = require("./_e.cjs");
const FS = lib("fundSummary"), T = lib("fundTimeline"), FF = lib("fundFlows"), FP = lib("fundPlan");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(2)}M`, near = (a, b) => Math.abs(a - b) < 5000;
const parts = (name) => {
  const terms = F.funds[name], deals = F.of(name), fd = T.fundDates(terms);
  const events = deals.flatMap((d) => T.assetQuarterlyEvents(d, terms, FP.distPolicy(terms)).events);
  const flows = FF.fundLpEvents(events, terms, { todayISO: TODAY, investmentPeriodEnd: fd.investmentPeriodEnd });
  const toDate = (xs) => -sum(xs.filter((e) => e.date <= TODAY).map((e) => e.amount));
  return { terms, deals, flows,
    purchases: toDate(events.filter((e) => e.kind === "call" && e.purchase)),
    later: toDate(events.filter((e) => e.kind === "call" && !e.purchase && e.amount < 0)),
    expenseCalls: toDate(flows.events.filter((e) => e.fundExpense && e.amount < 0)) };
};
for (const name of [F.JV, F.SMA]) {
  const p = parts(name), raw = F.raw.filter((d) => d.inputs.fundName === name);
  const s = FS.capitalSummary(p.terms, raw, TODAY);
  const called = p.purchases + p.later + p.expenseCalls, commitments = p.terms.targetEquity;
  console.log(`${name}: purchases ${M(p.purchases)} + later asset calls ${M(p.later)} + fund expense calls ${M(p.expenseCalls)} = ${M(called)} called; commitments ${M(commitments)}`);
  ok(p.flows.mode === "model", `control: no capital calls are entered for ${name}, so both pages read the model; the purchase equity is ${M(p.purchases)}`);
  ok(near(s.called, called), `${name}: Portfolio Summary "Called" is all capital called to date, ${M(called)} (it shows ${M(s.called)})`);
  ok(near(s.dryPowder, commitments - called), `${name}: "Available (dry powder)" is commitments less called, ${M(commitments - called)} (it shows ${M(s.dryPowder)})`);
  // Deployed in assets, beside the count of assets held today.
  const heldNow = p.deals.filter((d) => d.inputs.acquisitionDate <= TODAY && !(d.inputs.realizedSaleDate && d.inputs.realizedSaleDate <= TODAY));
  const heldEquity = sum(heldNow.map((d) => d.metrics.equityRequired));
  ok(s.assets === heldNow.length && near(s.deployed, heldEquity), `${name}: "Deployed in assets" is the equity of the ${heldNow.length} asset(s) it counts, ${M(heldEquity)} (it shows ${M(s.deployed)} beside "${s.assets} assets")`);
}
{ // Model Fund I: purchases drawn on the sub line, and fund expenses paid by automatic draws on it.
  const p = parts(F.MF), raw = F.raw.filter((d) => d.inputs.fundName === F.MF);
  const s = FS.capitalSummary(p.terms, raw, TODAY);
  const stored = (p.terms.capitalActivity ?? []).filter((a) => a.date <= TODAY);
  const amt = (rows, type) => sum(rows.filter((a) => a.type === type).map((a) => Number(a.amount) || 0));
  const auto = (p.flows.autoActivity ?? []).filter((a) => a.date <= TODAY);
  const line = amt(stored, "draw") - amt(stored, "repay") + amt(auto, "draw") - amt(auto, "repay"), called = amt(stored, "call");
  console.log(`${F.MF}: draws entered ${M(amt(stored, "draw"))} + automatic draws for fund expenses ${M(amt(auto, "draw"))} - repayments ${M(amt(stored, "repay") + amt(auto, "repay"))} = ${M(line)} on the sub line; called ${M(called)}`);
  ok(amt(auto, "draw") > 0, "control: the fund's expenses to date were drawn on the sub line (automatic entries on Portfolio Return -> Capital)");
  ok(near(s.lineDrawn, line), `${F.MF}: "Sub line drawn" is ${M(line)}, as Portfolio Return shows (it shows ${M(s.lineDrawn)})`);
  ok(near(s.dryPowder, p.terms.targetEquity - called - line), `${F.MF}: "Available (dry powder)" is commitments - called - sub line = ${M(p.terms.targetEquity - called - line)} (it shows ${M(s.dryPowder)})`);
}
done();
