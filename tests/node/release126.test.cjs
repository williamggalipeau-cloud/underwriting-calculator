// 1.2.6: the sample underwritings' exit cap, and (below) the rest of the release's Node checks.
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const SU = j(R + "/lib/samplePipelineUw.js");
const Q = j(R + "/lib/quickUnderwrite.js");
const SP = j(R + "/lib/samplePipeline.js");
const PL = j(R + "/lib/pipeline.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

// ── The sample exit cap (user, 11/30: "yes to a more typical figure") ──
{
  const remodel = (d, quick) => ({ ...d, quick });
  check(SU.SAMPLE_EXIT_CAP_PCT === 5 && SU.SAMPLE_EXIT_CAP_WAS === Q.QUICK_DEFAULTS.exitCapPct, "the samples use a 5.00% exit cap; the Underwriter's own starting figure is unchanged");
  const made = { id: "sample-uw-sample-pl-2", quick: { ...Q.QUICK_DEFAULTS } };
  const moved = SU.withSampleExitCap(made, remodel);
  check(moved.quick.exitCapPct === 5 && moved !== made, "a sample underwriting on the starting figure is moved to 5.00%");
  check(SU.withSampleExitCap(moved, remodel) === moved, "a second run changes nothing");
  const typed = { id: "sample-uw-sample-pl-1", quick: { ...Q.QUICK_DEFAULTS, exitCapPct: 6.25 } };
  check(SU.withSampleExitCap(typed, remodel) === typed, "an exit cap the user typed on a sample is left alone");
  const own = { id: "pl-abc", quick: { ...Q.QUICK_DEFAULTS } };
  check(SU.withSampleExitCap(own, remodel) === own, "an underwriting of the firm's own is never touched");
  // A new sample underwriting is made on 5.00%.
  const rows = SP.samplePipelineDeals("2026-11-27");
  const plan = SU.sampleUnderwritingPlan(rows, [], { names: { fund: "Model Fund I", jv: "JV" }, has: () => true, today: "2026-11-27",
    makeDeal: (row) => ({ id: "x", linked: false, quick: { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row) }, inputs: {}, pipelineId: row.id }),
    remodel: (d, patch) => ({ ...d, quick: { ...d.quick, ...patch } }) });
  check(plan.addDeals.length > 0 && plan.addDeals.every((d) => d.quick.exitCapPct === 5), `every new sample underwriting starts on 5.00% (${plan.addDeals.length})`);
  // The base case sits inside the returns-by-exit-cap table, not at its edge.
  const t = Q.exitCapTable(plan.addDeals[0].quick);
  const i = t.findIndex((r) => r.isBase);
  check(i > 0 && i < t.length - 1 && t[i].cap === 5, "the sample's base case is a middle row of the exit cap table");
}

// ── "How this works" on nine tabs (user, 11/30) ──
{
  const fs = require("fs");
  const read = (f) => fs.readFileSync(R + "/" + f, "utf8");
  const HW = j(R + "/lib/howItWorks.js");
  const { TABS } = j(R + "/lib/tabs.js");
  const asked = ["quick", "impact", "distributions", "stress", "sellhold", "gpecon", "gppartners", "sponsorecon", "firmecon"];
  check(asked.every((t) => TABS.some((x) => x.id === t)) && asked.every((t) => HW.HOW_IT_WORKS[t] || HW.HOW_IT_WORKS_ALREADY.includes(t)), "each of the nine tabs the user named has a note (seven new, two that had one)");
  check(HW.HOW_IT_WORKS_TABS.every((t) => HW.HOW_IT_WORKS[t].short.length > 20 && HW.HOW_IT_WORKS[t].points.length >= 4 && HW.HOW_IT_WORKS[t].points.every((p) => p.length > 20 && !/workspace/i.test(p))), "each note has a short line and at least four rules, in plain English");
  const where = { quick: "QuickUnderwrite", impact: "FundImpact", distributions: "DistributionAnalysis", stress: "StressTest", sellhold: "SellHold", gpecon: "GpEconomics", sponsorecon: "GpEconomics" };
  check(Object.entries(where).every(([t, f]) => read(`components/${f}.jsx`).includes(f === "GpEconomics" ? 'tab={isGp ? "gpecon" : "sponsorecon"}' : `<HowThisWorks tab="${t}" />`)), "each of the seven screens shows its own note");
  check(read("components/GpPartners.jsx").includes("<InfoNote") && read("components/FirmEconomics.jsx").includes("<InfoNote"), "GP Partners and Total Economics keep the link they had");
  const manual = read("docs/USER_MANUAL.md");
  check(HW.HOW_IT_WORKS_TABS.every((t) => manual.includes(`### ${HW.HOW_IT_WORKS[t].manual} `)), "each note names the manual section it follows");
  check(HW.HOW_IT_WORKS_TABS.every((t) => manual.includes(HW.HOW_IT_WORKS[t].short) && HW.HOW_IT_WORKS[t].points.every((p) => manual.includes(p))), "the manual carries each note word for word (the two cannot drift apart)");
}

console.log(fail ? `release126: ${pass} passed, ${fail} failed` : `release126: ${pass} passed`);
process.exit(fail ? 1 : 0);
