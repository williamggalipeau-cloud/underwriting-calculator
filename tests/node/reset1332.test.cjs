// 1.3.3.2 (the user, 12/3: "on each page that has a modeling tool, didn't we discuss adding a Reset button to return
// the page to it's default?"; scoped 12/3: "All six", "Leave it out", "Ask first", "Replace both"): one Reset on
// every page where figures are tried out (lib/reset.js), and the box renamed Property Use Mix ("Property Use Mix.
// Use it everywhere."). The figures here are the sample fund's own (lib/samplePortfolio.js): none is made up.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) { pass++; console.log("PASS " + m); } else { fail++; console.log("FAIL " + m); } };
const X = j(R + "/lib/reset.js");
const T = j(R + "/lib/tabs.js");
const HW = j(R + "/lib/howItWorks.js");
const SH = j(R + "/lib/sellHold.js");
const VM = j(R + "/lib/valuationMethods.js");
const sp = j(R + "/lib/samplePortfolio.js");
const { TEST_INPUTS } = j(R + "/lib/testScenario.js");
const { withSampleValueMethod } = (() => { try { return j(R + "/lib/sampleValueMethod.js"); } catch { return {}; } })();
const today = "2026-12-03";
const deals = sp.buildSampleDeals(TEST_INPUTS);
const [d1, d2] = deals;

// ── The list ──
const ids = X.RESET_PAGES.map((p) => p.id);
check(JSON.stringify(ids) === JSON.stringify(["impact", "valuation", "stress", "refiplanner", "distribute", "sellhold", "tiscenario"]), "the list: the six pages agreed with the user, and Return Stress Testing");
check(X.RESET_PAGES.every((p) => T.TABS.some((t) => t.id === p.tab)) && new Set(X.RESET_PAGES.map((p) => p.testId)).size === X.RESET_PAGES.length, "every Reset belongs to a page of the app and has its own test id");
check(!X.RESET_PAGES.some((p) => p.tab === "quick" || p.tab === "debt"), "the Underwriter and an asset's Debt page are not on the list (the user: \"Leave it out\")");
check(X.RESET_LABEL === "Reset", "the button is named Reset on every page");
const saved = X.RESET_PAGES.filter((p) => p.saved).map((p) => p.id);
check(JSON.stringify(saved) === JSON.stringify(["valuation", "sellhold", "tiscenario"]), "three pages keep their trial figures for the whole firm: Value by method, Sell/Hold, the TI scenario");
check(saved.every((id) => /^Reset .+\?\n\n/.test(X.resetQuestion(id)) && /everyone at your firm/.test(X.resetQuestion(id))) && ids.filter((id) => !saved.includes(id)).every((id) => X.resetQuestion(id) === null), "Reset asks first only where the figures are saved for the firm (the user: \"Ask first\")");
check(ids.every((id) => X.resetHint(id).length > 20 && !/workspace/i.test(X.resetHint(id))) && X.resetHint("nope") === "" && X.resetPage("nope") === null, "every Reset says what it puts back");
check(/Saved scenarios are kept/.test(X.resetQuestion("sellhold")) && /Saved scenarios/.test(X.resetHint("impact")) && /Proposals/.test(X.resetHint("distribute")) && /planned or closed/.test(X.resetHint("refiplanner")) && /appraisals are kept/.test(X.resetQuestion("valuation")), "each Reset says what it never deletes");

// ── Sell/Hold Analysis ──
const scen = [{ id: "s1", name: "Sell two", decisions: { [d1.id]: { decision: "sell" } } }];
check(!X.sellHoldChanged(undefined, today) && !X.sellHoldChanged({}, today) && !X.sellHoldChanged({ decisionDate: today, decisions: { [d1.id]: { decision: "base" } }, capRates: {}, refi: { [d1.id]: { ...SH.DEFAULT_REFI } }, scenarios: scen }, today), "Sell/Hold as it opens (base plan, today, the starting refinance terms, saved scenarios or not) is not changed");
check(X.sellHoldChanged({ decisions: { [d1.id]: { decision: "sell" } } }, today) && X.sellHoldChanged({ decisions: { [d2.id]: { decision: "hold", years: 2 } } }, today), "a decision other than the base plan is a change");
check(X.sellHoldChanged({ capRates: { [d1.id]: d1.inputs.exitCapRate + 0.25 } }, today) && X.sellHoldChanged({ decisionDate: "2026-11-30" }, today) && X.sellHoldChanged({ refi: { [d1.id]: { ...SH.DEFAULT_REFI, ltvPct: SH.DEFAULT_REFI.ltvPct - 5 } } }, today), "so is a cap rate, another decision date, or a refinance term moved off its start");
const before = { decisionDate: "2026-11-30", capRates: { [d1.id]: 6.5 }, refi: { [d1.id]: { ...SH.DEFAULT_REFI, spreadPct: 2.5 } }, decisions: { [d1.id]: { decision: "sell" }, [d2.id]: { decision: "refi", years: 3 } }, scenarios: scen, other: 1 };
const after = X.sellHoldReset(before);
check(!X.sellHoldChanged(after, today) && JSON.stringify(after.decisions) === "{}" && !("capRates" in after) && !("refi" in after) && !("decisionDate" in after), "Reset: every asset on its base plan, no cap rate or refinance term kept, the decision date today");
check(after.scenarios === scen && after.other === 1 && before.decisions[d1.id].decision === "sell", "Reset keeps the saved scenarios and anything else on the record, and does not touch the record it was given");
check(JSON.stringify(X.sellHoldReset(undefined)) === '{"decisions":{}}', "Reset on a portfolio with nothing kept yet");
// The same as the page works it out: the asset's own exit cap, and the starting refinance terms.
const terms = { ...j(R + "/lib/fundTerms.js").DEFAULT_FUND_TERMS, name: sp.SAMPLE_FUND_NAME, sellHold: after };
const a0 = SH.assetSellHold(d1, { decisionDate: today, capRatePct: after.capRates?.[d1.id] ?? undefined, refi: after.refi?.[d1.id] ?? {}, hurdlePct: terms.prefPct ?? 0, fund: terms });
const aRaw = SH.assetSellHold(d1, { decisionDate: today, capRatePct: undefined, refi: {}, hurdlePct: terms.prefPct ?? 0, fund: terms });
check(JSON.stringify(a0?.sell ?? null) === JSON.stringify(aRaw?.sell ?? null) && a0?.status === aRaw?.status, `after Reset the sample asset ${d1.inputs.propertyName} is worked out exactly as on a page nobody has changed`);

// ── Value by method ──
const withVm = { ...d1.inputs, valueMethod: { method: "dcf", discountRatePct: 9.5, exitCapPct: 6.25, costPct: 12, buyersCostsPct: 1 } };
const vmAfter = X.valueMethodReset(withVm);
check(JSON.stringify(vmAfter.valueMethod) === '{"method":"dcf"}' && vmAfter.propertyName === d1.inputs.propertyName && withVm.valueMethod.exitCapPct === 6.25, "Value by method, Reset: every rate and setting gone from the asset, the chosen method kept, nothing else on the asset touched");
check(!("valueMethod" in X.valueMethodReset({ ...d1.inputs, valueMethod: { exitCapPct: 6 } })) && !("valueMethod" in X.valueMethodReset(d1.inputs)), "with no method chosen, nothing is left behind");
const defaults = VM.methodDefaults({}, null, null);
check(VM.SETTING_KEYS.every((k) => !(k in (vmAfter.valueMethod ?? {}))), "after Reset no setting key is kept, so each rate reads \"where it starts\"");
void defaults; void withSampleValueMethod;

// ── Portfolio Impact ──
const pre = [d1.id];
check(!X.impactChanged({ base: "all", selected: new Set(pre), preselect: pre, extra: {}, viewing: null }) && !X.impactChanged({ base: "all", selected: new Set(), preselect: [] }), "Portfolio Impact as it opens is not changed");
check(X.impactChanged({ base: "owned", selected: new Set(pre), preselect: pre }) && X.impactChanged({ base: "all", selected: new Set([d1.id, d2.id]), preselect: pre }) && X.impactChanged({ base: "all", selected: new Set(), preselect: pre }) && X.impactChanged({ base: "all", selected: new Set(pre), preselect: pre, extra: { [d1.id]: { be: 1 } } }) && X.impactChanged({ base: "all", selected: new Set(pre), preselect: pre, viewing: { sid: "s", v: 1 } }), "a candidate ticked or unticked, another comparison, a break-even run or a saved version being viewed is a change");

// ── Refinance planner ──
check(JSON.stringify(X.REFI_PLANNER_START) === '{"ratePct":6.5,"maxLtvPct":65,"minDscr":1.25,"amortYears":30,"minDebtYieldPct":""}' && Object.isFrozen(X.REFI_PLANNER_START), "the refinance planner opens at 6.5%, 65% LTV, 1.25x, 30 years and no debt yield test");
check(!X.refiPlannerChanged({ ...X.REFI_PLANNER_START }, "", "L1") && !X.refiPlannerChanged({ ...X.REFI_PLANNER_START }, "L1", "L1"), "the planner as it opens, on the first loan, is not changed");
check(X.refiPlannerChanged({ ...X.REFI_PLANNER_START, ratePct: 7 }, "", "L1") && X.refiPlannerChanged({ ...X.REFI_PLANNER_START, minDebtYieldPct: 9 }, "", "L1") && X.refiPlannerChanged({ ...X.REFI_PLANNER_START, amortYears: "" }, "", "L1") && X.refiPlannerChanged({ ...X.REFI_PLANNER_START }, "L2", "L1"), "a term moved, a box emptied or another loan chosen is a change");

// ── Distribution Analysis ──
check(JSON.stringify(X.DISTRIBUTE_START) === '{"mode":"pct","value":100}' && !X.distributeChanged({ ...X.DISTRIBUTE_START }) && !X.distributeChanged({ mode: "pct", value: "100" }), "Distribute opens at 100% of what can be distributed");
check(X.distributeChanged({ mode: "pct", value: 80 }) && X.distributeChanged({ mode: "amount", value: 100 }) && X.distributeChanged({ mode: "pct", value: "" }), "another percent, an amount or an empty box is a change");

// ── TI funding scenario ──
check(!X.tiScenarioChanged([]) && !X.tiScenarioChanged(undefined) && X.tiScenarioChanged([{ dealId: d1.id, kind: "cut", pct: 25, quarter: "2027-03-31" }]), "the TI scenario opens with no actions; one action is a change");

// ── The pages ──
const src = Object.fromEntries(["SellHold", "ValueByMethod", "FundImpact", "FundDebt", "DistributionAnalysis", "RiskReport", "StressTest", "ResetButton", "QuickUnderwrite", "UnderwriterDetail", "DebtSizing", "RateCapSchedule", "UnitMix", "FundSummary", "BusinessPlan"].map((f) => [f, read(`components/${f}.jsx`)]));
const on = { sellhold: "SellHold", valuation: "ValueByMethod", impact: "FundImpact", refiplanner: "FundDebt", distribute: "DistributionAnalysis", tiscenario: "RiskReport" };
check(Object.entries(on).every(([id, f]) => (src[f].match(new RegExp(`<ResetButton page="${id}"`, "g")) ?? []).length === 1 && /import ResetButton from "@\/components\/ResetButton";/.test(src[f])), "each of the six pages has the one Reset button, once");
check(/data-testid="stress-reset" data-reset="stress"/.test(src.StressTest) && /data-testid="stress-reset-all"/.test(src.StressTest), "Return Stress Testing keeps its Reset and Reset all; its Reset is marked as the page's Reset");
check(["QuickUnderwrite", "UnderwriterDetail", "DebtSizing", "RateCapSchedule"].every((f) => !/ResetButton|data-reset/.test(src[f])) && /Reset to flat/.test(src.QuickUnderwrite), "no Reset on the Underwriter or the asset's Debt page; \"Reset to flat\" for the SOFR curve stays");
check(!/>Reset to base plan</.test(src.SellHold) && !/>Put every rate back to where it starts</.test(src.ValueByMethod) && !/save\(\{ decisions: \{\} \}\)/.test(src.SellHold), "the two old buttons are gone (the user: \"Replace both\")");
check(["SellHold", "ValueByMethod"].every((f) => /\{canEdit && <ResetButton/.test(src[f])) && /\{canEdit && \(\s*<div[^>]*data-testid="ti-actions">[\s\S]{0,400}<ResetButton page="tiscenario"/.test(src.RiskReport), "where the figures are saved, only someone who may edit sees Reset");
const rb = src.ResetButton;
check(/data-edit data-reset=\{page\} data-testid=\{def\.testId\}/.test(rb) && /disabled=\{!changed\}/.test(rb) && />\{RESET_LABEL\}<\/button>/.test(rb) && /title=\{changed \? resetHint\(page\) : RESET_NOTHING\}/.test(rb), "the button: named from the list, greyed out when nothing has been changed, saying what it does, and not shown on a phone (data-edit)");
check(/const ask = resetQuestion\(page\);\s*if \(ask && !window\.confirm\(ask\)\) return;\s*onReset\(\);/.test(rb), "it asks first where the list says so, and does nothing on Cancel");
const stressBtn = src.StressTest.match(/data-testid="stress-reset"[^>]*className="([^"]+)"/)?.[1] ?? "";
const mine = rb.match(/className="([^"]+)"/)?.[1] ?? "";
check(stressBtn && mine.replace("shrink-0 ", "") === stressBtn, "the button looks like Return Stress Testing's Reset (the same classes)");
check(/onTermsChange\(\{ sellHold: sellHoldReset\(sh\) \}\)/.test(src.SellHold) && /onDealInputs\(deal\.id, valueMethodReset\)/.test(src.ValueByMethod) && /setRefiIn\(\{ \.\.\.REFI_PLANNER_START \}\)/.test(src.FundDebt) && /setChoice\(\{ \.\.\.DISTRIBUTE_START \}\)/.test(src.DistributionAnalysis) && /saveActions\(\[\]\)/.test(src.RiskReport) && /setSel\(new Set\(preselect\)\)/.test(src.FundImpact), "each page's Reset calls the rule in lib/reset.js, or puts back the page's own start");
check(/useState\(\{ \.\.\.REFI_PLANNER_START \}\)/.test(src.FundDebt) && /useState\(\{ \.\.\.DISTRIBUTE_START \}\)/.test(src.DistributionAnalysis) && /useState\(IMPACT_START_BASE\)/.test(src.FundImpact), "the pages open from the same starting figures Reset puts back");

// ── How this works and the manual ──
const manual = read("docs/USER_MANUAL.md");
check([...new Set(X.RESET_PAGES.map((p) => p.tab))].every((t) => HW.HOW_IT_WORKS[t].points.some((p) => /\bReset\b/.test(p) && manual.includes(p))), "every page with a Reset says so under How this works, and the manual carries the line");
check(/### 7\.118 /.test(manual) && /### What's in 1\.3\.3\.2/.test(manual) && /\| \*\*1\.3\.3\.2\*\* \|/.test(manual), "the manual has the release's section, its notes and its roadmap row");

// ── Property Use Mix (the user, 12/3: "Property Use Mix. Use it everywhere.") ──
check(/title="Property Use Mix"/.test(src.FundSummary) && /title="Property Use Mix"/.test(src.BusinessPlan) && /<b>Property Use Mix<\/b>/.test(src.UnitMix), "the box is named Property Use Mix on Portfolio Summary, Asset Business Plan and Rent Roll");
const compDir = path.join(R, "components");
const stale = fs.readdirSync(compDir).filter((f) => /\.jsx$/.test(f) && /(title=|<b>|>)\s*"?Office and industrial mix/.test(fs.readFileSync(path.join(compDir, f), "utf8")));
check(stale.length === 0 && !/Office and industrial mix/.test(read("lib/howItWorks.js")), `no page still shows the old name (${stale.join(", ")})`);
check(/Rent Roll → Property Use Mix/.test(manual) && /Asset Business Plan → Property Use Mix/.test(manual), "the manual uses the new name where it says where the box is");

// ── The version ──
const V = j(R + "/lib/version.js");
check(/^1\.3\.3\.2$|^1\.3\.[3-9]|^1\.[4-9]|^[2-9]\./.test(V.APP_VERSION) && JSON.parse(read("package.json")).version === V.APP_VERSION, "the version is 1.3.3.2 or later, the same in package.json");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
