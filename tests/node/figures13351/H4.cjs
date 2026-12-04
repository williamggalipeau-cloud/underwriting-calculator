// 04. The Pipeline report "for Model Fund I" still prints totals that include deals underwritten only in the joint
// venture. 1.3.3.5.1 notes (B17): "Totals, closings and the effect on the portfolio count only its own deals and deals
// not yet underwritten." lib/pipelineReport.js now works the own-deal sums (line 96, `here`), but nothing a person
// sees reads them: the Excel "Total" row (line 142), the PDF header and table (162, 164) and the on-screen sentence
// (components/Pipeline.jsx:72 "N active deals for <fund> ... $X of equity needed against $Y of dry powder") all print
// `totals` (line 87), every active deal. The closings table beside them counts own deals only, so the report's two
// tables no longer agree, and the equity "needed against dry powder" is four times the portfolio's own.
// Built as tests/node/pipeline1135.test.cjs builds it: the sample pipeline with its sample underwritings.
// Expected, by hand here: the sum over the rows that are this portfolio's (underwritten here, or not underwritten yet).
const { lib, ok, done, sum, fmt, src } = require("./_e.cjs");
const PR = lib("pipelineReport"), SU = lib("samplePipelineUw"), V = lib("sampleVentures"), SF = lib("sampleFund"), U = lib("pipelineUnderwritings");
const { samplePipelineDeals } = lib("samplePipeline"), { toQuickInputs } = lib("pipeline");
const { QUICK_DEFAULTS, toMainInputs } = lib("quickUnderwrite"), { DEFAULT_INPUTS } = lib("defaultInputs"), { DEFAULT_FUND_TERMS } = lib("fundTerms");
const T = "2026-11-29";
const fund = SF.buildSampleFund({ todayISO: T });
const makeDeal = (pl) => { const quick = { ...QUICK_DEFAULTS, ...toQuickInputs(pl), acquisitionDate: pl.expectedClose || T }; return { id: `pl-x-${pl.id}`, linked: true, quick, inputs: toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: pl.name, fundName: "", units: [] }), pipelineId: pl.id }; };
const remodel = (d, patch) => { const quick = { ...d.quick, ...patch }; return { ...d, quick, inputs: toMainInputs(quick, d.inputs) }; };
const names = { fund: "Model Fund I", jv: V.SAMPLE_JV_NAME };
const sampleRows = [...samplePipelineDeals(T), ...V.sampleVenturePipeline(T)];
const plan = SU.sampleUnderwritingPlan(sampleRows, [], { names, today: T, makeDeal, remodel });
const rows = sampleRows.map(plan.patchRow);
const all = [...fund.deals, ...plan.addDeals];
const terms = { ...DEFAULT_FUND_TERMS, ...(fund.fundTerms ?? {}), name: "Model Fund I" };
const rep = PR.pipelineReport({ deals: rows }, all, terms, { todayISO: T });
const listed = [...rep.top, ...rep.rest];
// By hand: a row is this portfolio's when it has an underwriting in Model Fund I, or none anywhere.
const isMine = (r) => { const row = rows.find((x) => x.id === r.id); const uws = U.underwritingsOf(row).filter((u) => all.some((d) => d.id === u.dealId)); return uws.some((u) => u.fund === "Model Fund I") || uws.length === 0; };
const mine = listed.filter(isMine), others = listed.filter((r) => !isMine(r));
const hand = { count: mine.length, price: sum(mine.map((r) => r.price)), equity: sum(mine.map((r) => r.equity)) };
for (const r of listed) console.log(`  ${r.name.padEnd(34)} underwritten in: ${r.underwrittenIn.padEnd(44)} equity ${fmt(r.equity)}${isMine(r) ? "" : "   <- not Model Fund I's"}`);
console.log(`by hand, Model Fund I's own: ${hand.count} deals, price ${fmt(hand.price)}, equity ${fmt(hand.equity)}`);
console.log(`report totals:               ${rep.totals.count} deals, price ${fmt(rep.totals.price)}, equity ${fmt(rep.totals.equity)}`);
ok(others.length >= 1 && others.every((r) => r.here === false), `control: ${others.length} active deal(s) are underwritten only in another portfolio`);
ok(sum(rep.closings.map((q) => q.count)) === mine.filter((r) => r.expectedClose).length, "control: the closings table counts this portfolio's deals only (the part of B17 that was done)");
ok(rep.here && rep.here.count === hand.count && Math.abs(rep.here.equity - hand.equity) < 1, `control: the report object carries the own-deal sums (here: ${rep.here?.count} deals, ${fmt(rep.here?.equity)})`);
const xl = PR.pipelineReportXlsx(rep), x = xl.find((r) => r[0] === "Total");
console.log(`Excel "Total" row: ${x[1]} deals, price ${fmt(x[2])}, equity ${fmt(x[4])}`);
ok(x[1] === hand.count && Math.abs(x[4] - hand.equity) < 1, `the Excel "Total" row is ${hand.count} deals and ${fmt(hand.equity)} of equity (got ${x[1]} and ${fmt(x[4])})`);
const page = src("components/Pipeline.jsx"), sentence = page.split("\n").find((l) => l.includes("of equity needed against")) ?? "";
ok(sentence.includes("rep.totals.equity") && Math.abs(rep.totals.equity - hand.equity) < 1 && sentence.includes("elsewhereNote(rep)") && /underwritten in another portfolio and not counted in the totals/.test(PR.elsewhereNote(rep)) && xl.some((r) => /not counted in the totals/.test(String(r[0]))), `the page's sentence prints the report's total, which is the own-deal sum ${fmt(hand.equity)} (got ${fmt(rep.totals.equity)}), and says how many listed deals are another portfolio's`);
ok(sum(rep.byStage.map((s) => s.count)) === sum(rep.closings.map((q) => q.count)) + mine.filter((r) => !r.expectedClose).length, `the by-stage table and the closings table count the same deals (${sum(rep.byStage.map((s) => s.count))} against ${sum(rep.closings.map((q) => q.count))})`);
done();
