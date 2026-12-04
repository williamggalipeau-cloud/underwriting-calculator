// E34 (bug hunt of 1.3.3.5.1, repro 05). The Pipeline report and Portfolio Impact worked dry powder their own way
// (commitments less the purchase equity of every asset, a sold one included; nothing for later calls, fund expenses
// or the line): Model Fund I $60.29M against Portfolio Summary's $57.96M, the joint venture $7.80M against -$2.82M.
// Expected: the one dry powder figure of Portfolio Summary / Portfolio Return for the same portfolio on the same day,
// and on Portfolio Impact that figure less the equity of the assets not bought yet (worked here from each asset's own
// underwriting, not from the function under test).
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const PR = lib("pipelineReport"), FS = lib("fundSummary"), FP = lib("fundPlan"), FI = lib("fundImpact"), { underwrite } = lib("calculations");
const F = firm(), M = (x) => (x == null ? "none" : `$${(x / 1e6).toFixed(3)}M`), near = (a, b) => a != null && b != null && Math.abs(a - b) < 1;
const equityOf = (d) => underwrite(d.inputs).debt.equityRequired;
for (const name of [F.MF, F.JV, F.SMA]) {
  const terms = F.funds[name], raw = F.raw.filter((d) => d.inputs.fundName === name);
  const rep = PR.pipelineReport({ deals: [] }, F.raw, terms, { todayISO: TODAY });
  const s = FS.capitalSummary(terms, raw, TODAY), c = FP.fundCapital(F.of(name), terms, { todayISO: TODAY });
  console.log(`${name}: Pipeline report dry powder ${M(rep.dryPowder)}; Portfolio Summary ${M(s.dryPowder)}; Portfolio Return ${M(c.dryPowderToday)} (called ${M(c.calledToDate)}, line ${M(c.lineToday)})`);
  ok(near(s.dryPowder, c.dryPowderToday), `control, ${name}: Portfolio Summary and Portfolio Return agree`);
  ok(near(s.dryPowder, terms.targetEquity - c.calledToDate - c.lineToday - (c.untaggedAmount ?? 0)), `control, ${name}: that figure is commitments - called - sub line - untagged purchases`);
  ok(near(rep.dryPowder, s.dryPowder), `${name}: the Pipeline report's dry powder is the same ${M(s.dryPowder)} (got ${M(rep.dryPowder)})`);

  // Portfolio Impact: a candidate that is not in the portfolio (another portfolio's asset, as a new deal).
  const cand = F.raw.find((d) => d.inputs.fundName && d.inputs.fundName !== name);
  const candidate = { id: "cand-e34", inputs: { ...cand.inputs, fundName: "", acquisitionDate: "" } };
  const candEq = equityOf(candidate);
  const notBought = raw.filter((d) => (d.inputs.acquisitionDate || terms.finalClose) > TODAY);
  const laterEq = notBought.reduce((t, d) => t + equityOf(d), 0);
  const owned = FI.fundImpact(raw, { ...terms, name }, [candidate], { todayISO: TODAY, base: "owned" });
  const all = FI.fundImpact(raw, { ...terms, name }, [candidate], { todayISO: TODAY, base: "all" });
  console.log(`  Portfolio Impact (${cand.inputs.propertyName}, equity ${M(candEq)}): owned ${M(owned.without.dryPowder)} -> ${M(owned.with.dryPowder)}; all ${M(all.without.dryPowder)} -> ${M(all.with.dryPowder)} (${notBought.length} asset(s) of the portfolio not bought yet, ${M(laterEq)})`);
  ok(near(owned.without.dryPowder, s.dryPowder), `${name}: Portfolio Impact "without" (owned assets) is Portfolio Summary's ${M(s.dryPowder)} (got ${M(owned.without.dryPowder)})`);
  ok(Math.abs(owned.with.dryPowder - (s.dryPowder - candEq)) < 2, `${name}: "with" is that less the candidate's equity, ${M(s.dryPowder - candEq)} (got ${M(owned.with.dryPowder)})`);
  ok(Math.abs(all.without.dryPowder - (s.dryPowder - laterEq)) < 2 && Math.abs(all.with.dryPowder - (s.dryPowder - laterEq - candEq)) < 2, `${name}: with the portfolio's other pipeline assets counted, both sides are also less their equity (${M(s.dryPowder - laterEq)} and ${M(s.dryPowder - laterEq - candEq)})`);
  ok(owned.overCommitted === (s.dryPowder - candEq < 0), `${name}: "over-committed" follows the same figure`);
}
// A portfolio with an asset that is not bought yet (the sample has none): one Model Fund I asset moved to close
// next year, nothing entered. "Owned assets only" starts from today's dry powder; "owned + other pipeline assets"
// also takes off the equity of the asset still to close.
{
  const terms = { ...F.funds[F.MF], capitalActivity: [], name: F.MF };
  const raw0 = F.raw.filter((d) => d.inputs.fundName === F.MF);
  const later = raw0.at(-1), raw = raw0.map((d) => (d === later ? { ...d, inputs: { ...d.inputs, acquisitionDate: "2027-06-30" } } : d));
  const s = FS.capitalSummary(terms, raw, TODAY), laterEq = equityOf(raw.at(-1));
  const cand = F.raw.find((d) => d.inputs.fundName === F.JV), candidate = { id: "cand-e34b", inputs: { ...cand.inputs, fundName: "", acquisitionDate: "" } }, candEq = equityOf(candidate);
  const owned = FI.fundImpact(raw, terms, [candidate], { todayISO: TODAY, base: "owned" }), all = FI.fundImpact(raw, terms, [candidate], { todayISO: TODAY, base: "all" });
  const bought = raw.filter((d) => d.inputs.acquisitionDate <= TODAY).reduce((t, d) => t + equityOf(d), 0);
  console.log(`one asset still to close (${M(laterEq)}): Portfolio Summary ${M(s.dryPowder)}; owned ${M(owned.without.dryPowder)} -> ${M(owned.with.dryPowder)}; all ${M(all.without.dryPowder)} -> ${M(all.with.dryPowder)}`);
  ok(s.dryPowder < terms.targetEquity - bought + 1 && s.dryPowder > terms.targetEquity - bought - 5e6, "control: today's dry powder is commitments less the purchases made (and the fund expenses on the line), without the asset still to close");
  ok(near(owned.without.dryPowder, s.dryPowder) && Math.abs(owned.with.dryPowder - (s.dryPowder - candEq)) < 2, "owned assets only: Portfolio Summary's figure, then less the candidate");
  ok(Math.abs(all.without.dryPowder - (s.dryPowder - laterEq)) < 2 && Math.abs(all.with.dryPowder - (s.dryPowder - laterEq - candEq)) < 2, `owned + other pipeline assets: also less the ${M(laterEq)} still to close (${M(s.dryPowder - laterEq)} and ${M(s.dryPowder - laterEq - candEq)})`);
}
// The rule that keeps it so: no file works a dry powder figure from commitments itself; they all go through
// lib/capitalActivity.js dryPowderOf (by way of lib/fundPlan.js fundCapital).
{
  const fs = require("fs"), path = require("path"), { ROOT } = require("../figures13351/_e.cjs");
  const own = [];
  for (const dir of ["lib", "components", "app"]) for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    if (!/\.(js|jsx)$/.test(f) || (dir === "lib" && f === "capitalActivity.js")) continue;
    const text = fs.readFileSync(path.join(ROOT, dir, f), "utf8");
    if (/dryPowder\w*\s*[:=][^;\n]*commitments\s*[-\u2212]/.test(text)) own.push(`${dir}/${f}`);
  }
  ok(own.length === 0, `no page or library works dry powder from commitments on its own (${own.join(", ") || "none"})`);
}
done();
