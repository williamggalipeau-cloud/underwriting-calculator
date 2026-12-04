// E56. Underwriter, Detailed, "Loan and equity figures": "All-in basis per SF ... price + closing costs + capital
// plan" added the Quick "Capex" box (the single figure Detailed no longer uses once there is a project list)
// instead of the capital plan. Example Canyon Flex: $224 / SF shown, $214 by the card's own words.
// By hand here, not from the function: price + closing costs + the sum of the project list's budgets, over the SF.
const { lib, ok, done, pipe, src } = require("./_c.cjs");
const Q = lib("quickUnderwrite"), AM = lib("assetMetrics");
const P = pipe(), d = P.dealOf("sample-pl-2"), q = d.quick;
const projects = (q.detail.capital.projects ?? []).filter((p) => Number(p.budget) > 0);
const plan = projects.reduce((s, p) => s + Number(p.budget), 0);
const sf = AM.assetSF(d.inputs);
const hand = q.purchasePrice + q.closingCosts + plan;
console.log(`Canyon: price ${q.purchasePrice}, closing costs ${q.closingCosts}, capital plan ${plan} (${projects.length} projects), Quick Capex box ${q.capex}, SF ${sf}`);
console.log(`by hand: ${hand} = $${(hand / sf).toFixed(0)} / SF; with the Quick box instead: ${q.purchasePrice + q.closingCosts + q.capex} = $${((q.purchasePrice + q.closingCosts + q.capex) / sf).toFixed(0)} / SF`);
ok(projects.length > 0 && plan !== q.capex, "control: the deal has a project list whose total is not the Quick Capex box");
const r = Q.quickUnderwrite(q);
ok(typeof AM.underwriterBasis === "function", "lib/assetMetrics.js has the Underwriter's all-in basis (underwriterBasis), on the capex the model itself uses");
const got = typeof AM.underwriterBasis === "function" ? AM.underwriterBasis(q, r) : NaN;
ok(Math.abs(got - hand) < 0.5, `all-in basis = price + closing costs + the capital plan = ${hand} (got ${got})`);
ok(Math.round(got / sf) === 214, `Canyon's all-in basis per SF is $214 (got $${(got / sf).toFixed(0)})`);
ok(Math.abs(r.capex - plan) < 0.5, `the model's capex is the plan's total (${r.capex})`);
// Quick mode (no project list): the single Capex figure is the plan.
const quickOnly = { ...q, detail: undefined };
ok(typeof AM.underwriterBasis === "function" && Math.abs(AM.underwriterBasis(quickOnly, Q.quickUnderwrite(quickOnly)) - (q.purchasePrice + q.closingCosts + q.capex)) < 0.5, "control: with no project list the basis uses the single Capex figure");
const page = src("components/QuickUnderwrite.jsx");
ok(/underwriterBasis\(/.test(page) && !/\(inputs\.closingCosts \?\? 0\) \+ \(inputs\.capex \?\? 0\)/.test(page), "the page prints underwriterBasis, not its own sum with the Quick Capex box");
done();
