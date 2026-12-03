// 1.1.22: sample data coverage (AGENTS.md "Sample data for everything").
// Every tab and every document type the app knows has sample data in Model
// Fund I, so each screen can be tested without typing anything in.
//   - A tab with no data set listed here fails: a new tab ships with its
//     sample data and its line below.
//   - A document type with no sample document fails.
//   - PENDING lists what is still missing and the patch that closes it. A
//     pending entry that now has sample data also fails, so the lists can
//     only shrink.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { TABS } = j(R + "/lib/tabs.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { samplePipelineDeals } = j(R + "/lib/samplePipeline.js");
const { SAMPLE_FUND_FEE_TERMS } = j(R + "/lib/samplePortfolio.js");
const { DOC_TYPES } = j(R + "/lib/dealDocTypes.js");
const { ACQ_TYPES, FILED_ELSEWHERE_TYPES } = j(R + "/lib/acquisitionDocs.js");
const { DISP_DOC_TYPES } = j(R + "/lib/dispositionDocs.js");
const { LEASING_DOC_TYPES } = j(R + "/lib/leasingDocs.js");
const { FACT_DOC_TYPES } = j(R + "/lib/assetFacts.js");
const { RESEARCH_TYPES } = j(R + "/lib/research.js");
const PM = j(R + "/lib/propertyMgmt.js");
const manifest = JSON.parse(fs.readFileSync(R + "/public/sample-docs/manifest.json", "utf8"));

let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-11-27";
const f = buildSampleFund({ todayISO: T });
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const SFD = j(R + "/lib/sampleFundData.js");
const { SAMPLE_FUND_NAME, SAMPLE_FUND_COMMITMENTS } = j(R + "/lib/samplePortfolio.js");
const { toQuickInputs } = j(R + "/lib/pipeline.js");
const { QUICK_DEFAULTS, toMainInputs } = j(R + "/lib/quickUnderwrite.js");
const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
// 1.1.26: the sample joint venture and separate account (lib/sampleVentures.js).
const VEN = j(R + "/lib/sampleVentures.js").buildSampleVentures({ baseInputs: DEFAULT_INPUTS });
// 1.1.28: with their remaining tab data (lib/sampleVentureData.js).
const VD = j(R + "/lib/sampleVentureData.js");
const venDeals = VEN.deals.map((d) => ({ ...d, inputs: VD.withSampleVentureData(d.inputs, d.id, { todayISO: "2026-11-27" }) }));
const venAssets = venDeals.map((d) => d.inputs), venHeld = venAssets.filter((a) => !a.realizedSaleDate);
const venFunds = Object.fromEntries(Object.entries(VEN.funds).map(([name, t]) => [name, { ...t, ...VD.sampleVentureFundData(name, venDeals, t, { todayISO: "2026-11-27" }) }]));
const PSETUP = j(R + "/lib/portfolioSetup.js"), VNAMES = j(R + "/lib/sampleVentures.js").SAMPLE_VENTURE_NAMES;
// 1.1.29: the Insurance tab's tenant section, on the sample leases and the sample tenant certificate.
const TINS = j(R + "/lib/tenantInsurance.js");
const pipeline = samplePipelineDeals(T);
// The sample pipeline deal under contract, screened as Load Model Fund I screens it (app/page.jsx pipelineToDeal).
const pl = pipeline.find((r) => r.id === SFD.SAMPLE_IMPACT_PIPELINE_ID);
const quick = { ...QUICK_DEFAULTS, ...toQuickInputs(pl), acquisitionDate: pl.expectedClose };
const candidate = { id: "pl-sample-1", linked: true, quick, pipelineId: pl.id, inputs: toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: pl.name, address: pl.address, city: pl.city, state: pl.state, squareFootage: pl.sf, fundName: "", units: [] }) };
const benchmarks = SFD.withSampleBenchmarks(undefined, { todayISO: T });
const terms0 = { ...DEFAULT_FUND_TERMS, ...SAMPLE_FUND_FEE_TERMS, name: SAMPLE_FUND_NAME, targetEquity: SAMPLE_FUND_COMMITMENTS, ...f.termsPatch, delinquency: f.credit.delinquency };
const terms = { ...terms0, ...SFD.sampleFundData(f.deals, terms0, { todayISO: T, valuations: f.valuations, candidates: [candidate], benchmarks }) };
const { withSampleComps } = j(R + "/lib/sampleComps.js");
const deals = f.deals.map((d) => withSampleComps(d, T)), any = (fn) => deals.some((d) => fn(d.inputs)), all = (fn) => deals.every((d) => fn(d.inputs));
const n = (x) => (Array.isArray(x) ? x.length : x && typeof x === "object" ? Object.keys(x).length : 0);
const sales = deals.flatMap((d) => d.inputs.dispositions ?? []);
// 1.1.37: Rent Delinquency's tabs for the three sample portfolios, with the sample work the load adds.
const RD = j(R + "/lib/rentDelinquency.js"), SDQ = j(R + "/lib/sampleDelinquency.js");
const dqTabs = [[SAMPLE_FUND_NAME, terms, deals], ...Object.entries(venFunds).map(([name, t]) => [name, t, venDeals.filter((d) => d.inputs.fundName === name)])]
  .map(([name, t, ds]) => RD.delinquencyTab(name, SDQ.withSampleDelinquencyWork(name, t, ds, { todayISO: T }).delinquency, ds)).filter(Boolean);

// 1.1.35: the sample pipeline deals' sample underwritings, as the load makes them (lib/samplePipelineUw.js).
const { sampleUnderwritingPlan } = j(R + "/lib/samplePipelineUw.js");
const { liveUnderwritings } = j(R + "/lib/pipelineUnderwritings.js");
const { sampleVenturePipeline, SAMPLE_JV_NAME } = j(R + "/lib/sampleVentures.js");
const uwMake = (r) => { const q = { ...QUICK_DEFAULTS, ...toQuickInputs(r), acquisitionDate: r.expectedClose || T }; return { id: `pl-cov-${r.id}`, linked: true, quick: q, pipelineId: r.id, inputs: toMainInputs(q, { ...DEFAULT_INPUTS, propertyName: r.name, fundName: "", units: [] }) }; };
const uwAllRows = [...pipeline, ...sampleVenturePipeline(T)];
const uwPlan = sampleUnderwritingPlan(uwAllRows, [], { names: { fund: "Model Fund I", jv: SAMPLE_JV_NAME }, today: T, makeDeal: uwMake, remodel: (d, patch) => { const q = { ...d.quick, ...patch }; return { ...d, quick: q, inputs: toMainInputs(q, d.inputs) }; } });
const uwRows = uwAllRows.map(uwPlan.patchRow);

// ── Tabs: the data sets each one shows ──
// [tab, data set, has sample data?]
const DATA = [
  ["pipeline", "pipeline deals", pipeline.length > 0],
  ["pipeline", "underwritings (Underwritten in)", uwRows.every((r) => liveUnderwritings(r, uwPlan.addDeals).length >= 1)], // 1.1.35
  ["quick", "assets to screen", deals.length > 0],
  // 1.2.3: one sample deal with a detailed underwriting (rent roll, leasing, expenses, tax), and every sample pipeline deal with its property details.
  ["quick", "a detailed underwriting", (() => { const SU = j(R + "/lib/sampleUnderwriterDetail.js"); const r = uwAllRows.find((x) => x.id === SU.SAMPLE_DETAIL_ROW); const d = r && SU.sampleDetail(r, { acquisitionDate: r.expectedClose }); return !!d && d.units.length > 1 && d.expenses.every((e) => e.annual > 0) && d.tax.reassess && d.leasing.marketRentPSF > 0; })()],
  // 1.2.4: its capital projects and reserve, loan terms and sizing tests, and the exit.
  ["quick", "a capital plan, loan terms and exit on the detailed underwriting", (() => { const SU = j(R + "/lib/sampleUnderwriterDetail.js"); const r = uwAllRows.find((x) => x.id === SU.SAMPLE_DETAIL_ROW); const d = r && SU.sampleDetail(r, { acquisitionDate: r.expectedClose }); return !!d && d.capital.projects.length >= 3 && d.capital.projects.every((p) => p.budget > 0) && d.capital.reservePSF > 0 && d.debt.minDscr > 0 && d.debt.minDebtYieldPct > 0 && d.debt.originationFeePct > 0 && d.exit.forwardNoi === true; })()],
  ["pipeline", "property details", uwAllRows.every((r) => j(R + "/lib/pipeline.js").PROPERTY_FACTS.every(([k]) => r[k] != null))],
  ["quick", "a deal underwritten in two portfolios (Model in, compare, the conversion choice)", uwRows.some((r) => liveUnderwritings(r, uwPlan.addDeals).length === 2)], // 1.1.35
  ["impact", "saved scenarios", n(terms.impactScenarios) > 0],
  ["research", "rent comps", all((a) => n(a.leasing?.comps) > 0)],
  ["research", "sale comps", any((a) => n(a.salesComps?.comps) > 0)],
  ["research", "third-party research", all((a) => n(a.research) > 0)],
  ["acqdocs", "acquisition documents", manifest.deals.some((d) => ACQ_TYPES.some((t) => t.key === d.docType))],
  ["dispcand", "assets with hold plans", all((a) => Number(a.holdPeriodYears) > 0)],
  ["sellhold", "sell / hold decisions", n(terms.sellHold?.decisions) > 0],
  ["forsale", "sales in progress", sales.length > 0],
  ["offers", "offers", sales.some((s) => n(s.offers) > 0)],
  ["trackrecord", "sold assets", venAssets.some((a) => (a.dispositions ?? []).some((s) => s.stage === "closed" && s.closing?.date))],
  ["dispdocs", "disposition documents", manifest.dispositions.length > 0],
  // 1.2.7: the sold sample asset is locked and has a lock history; Active Leasing has units able to lease now.
  ["assets", "a sold asset with its lock history (one unlock, locked again)", venAssets.some((a) => a.realizedSaleDate && (a.soldLock?.history ?? []).length === 2 && j(R + "/lib/soldLock.js").lockInfo(a, `${T}T12:00:00.000Z`).locked)],
  ["acqmemos", "a purchase IC memo on a sample Pipeline deal", pipeline.some((r) => n(r.icMemos) > 0) && j(R + "/lib/icMemoFiles.js").memoFiles(pipeline, [], { side: "acq" }).length > 0],
  ["dispmemos", "a sale IC memo on a sample asset for sale, as the load leaves it", (() => { const SM = j(R + "/lib/sampleMemos.js"); const ds = deals.map((d) => ({ ...d, inputs: { ...d.inputs, dispositions: (d.inputs.dispositions ?? []).map((x) => SM.withSampleSaleMemo(x, T)) } })); return j(R + "/lib/icMemoFiles.js").memoFiles([], ds, { side: "disp" }).length > 0; })()],
  ["leasing", "units able to lease now across the portfolios", j(R + "/lib/home.js").availableUnits(deals, { todayISO: T }).rows.length > 0],
  ["assets", "owned assets", deals.length === 9],
  ["plan", "business plans", all((a) => n(a.businessPlan?.revisions) > 0)],
  ["units", "rent rolls", all((a) => n(a.units) > 0)],
  ["units", "a tenant that moved out with no replacement", venAssets.some((a) => (a.units ?? []).some((u) => u.moveOut?.date))],
  ["assets", "building and site facts on the joint venture's and separate account's assets", venAssets.every((a) => n(a.building) > 0 && n(a.site) > 0)],
  ["plan", "business plans with actuals on the joint venture's and separate account's assets", venAssets.every((a) => n(a.businessPlan?.revisions) > 0 && n(a.businessPlan?.actuals) > 0)],
  ["leasing", "leasing prospects on their held assets", venHeld.length === 3 && venHeld.every((a) => n(a.leasing?.prospects) > 0)],
  ["credit", "tenant credit stories on their held assets", venHeld.every((a) => a.units.some((u) => u.sampleCreditStory))],
  // 1.1.37: Rent Delinquency. Each sample portfolio's tab, as the load leaves it (lib/sampleDelinquency.js).
  ["delinquency", "tenants past due in Model Fund I, each with its property manager", dqTabs[0].tenants.length > 0 && dqTabs[0].tenants.every((t) => t.manager && t.manager !== RD.NOT_ASSIGNED)],
  ["delinquency", "charges other than rent (CAM and a late fee)", ["cam", "late"].every((k) => dqTabs[0].byCharge.find((c) => c.key === k).pastDue > 0)],
  ["delinquency", "a collection status, next step and notes on every tenant past due, in all three sample portfolios", dqTabs.length === 3 && dqTabs.every((t) => t.tenants.length > 0 && t.tenants.every((x) => x.work.status && x.work.nextBy && x.work.history.length > 0))],
  ["delinquency", "sample reports for Yardi, MRI and AppFolio", ["sample-yardi/aged-receivables-2026-10.csv", "sample-mri/aged-delinquency-2026-10.csv", "sample-appfolio/aged-receivables-2026-10.csv"].every((x) => fs.existsSync(`${R}/docs/${x}`))],
  ["credit", "aged receivables on the joint venture and separate account", Object.values(venFunds).every((t) => n(t.delinquency?.months) > 0)],
  ...PM.PM_TAB_IDS.flatMap((tab) => PM.PM_TABS[tab].sections.filter((s) => !["appeals", "claims"].includes(s.key)).map((s) => [tab, `${s.label ?? s.key} on their held assets`, venHeld.every((a) => PM.rowsOf(a, s.key).length > 0)])),
  ["distributions", "distribution proposals on the joint venture and separate account", Object.values(venFunds).every((t) => n(t.distributions?.proposals) > 0)],
  ["units", "leases signed since purchase", venAssets.every((a) => (a.units ?? []).some((u) => n(u.laterLeases) > 0))],
  ["fund", "joint venture and separate account", Object.values(VEN.funds).map((t) => t.type).sort().join() === "Joint Venture,Separate Account"],
  ["gppartners", "outside GP partners of the joint venture and separate account", VEN.gp.agreements.length === 2],
  ["leases", "lease abstracts", manifest.leases.length > 0],
  ["credit", "tenant credit", any((a) => (a.units ?? []).some((u) => n(u.credit?.records ?? u.credit) > 0))],
  ["credit", "tenant credit documents", manifest.credit.some((c) => c.kind === "tenant")],
  ["leasing", "leasing prospects", any((a) => n(a.leasing?.prospects ?? a.leasingProspects) > 0)],
  // An asset is held at cost for its first six months, so only older ones are marked.
  ["valuations", "marks on assets held over six months", deals.filter((d) => d.inputs.acquisitionDate <= "2026-03-31").every((d) => n(f.valuations?.[d.id]) > 0)],
  // 1.2.11: Value by method: each of the three methods besides the starting one is chosen on a sample asset (the starting one on the rest).
  ["valuations", "a valuation method on the sample assets, one of each", ["term", "initial", "hardcore"].every((m) => deals.some((d) => d.inputs.valueMethod?.method === m)) && deals.some((d) => !d.inputs.valueMethod)],
  ["debt", "loans", any((a) => Number(a.ltvPct) > 0)],
  // 1.2.21: a planned refinance on one sample asset (Loan setup), worked out from the asset as it is.
  ["debt", "a refinance as a new loan, in the loan history", (() => { const SRF = j(R + "/lib/sampleRefinance.js"), C = j(R + "/lib/calculations.js"); const d = deals.find((x) => x.id === SRF.SAMPLE_REFI_DEAL); return !!d?.inputs.refinance && !!C.underwrite(d.inputs).debt.refinance && deals.filter((x) => x.inputs.refinance).length === 1; })()],
  // 1.2.5: recourse and guarantees on every sample loan (two from their loan agreement, the rest by hand), one partial recourse, one crossed pair.
  ["debt", "recourse and guarantees", (() => { const LR = j(R + "/lib/loanRecourse.js"); return deals.every((d) => LR.recourseOf(d).entered) && deals.some((d) => LR.fieldSource(d.inputs.loanTerms, "recourse") === "document") && deals.some((d) => LR.fieldSource(d.inputs.loanTerms, "recourse") === "hand") && deals.some((d) => d.inputs.loanTerms.recourse === "partial"); })()],
  ["funddebt", "crossed loans", (() => { const LR = j(R + "/lib/loanRecourse.js"); return deals.filter((d) => LR.crossedWith(d, deals).length > 0).length === 2; })()],
  // 1.3.1: a workflow in use on each sample pipeline deal and each sample sale in progress (Pipeline, Assets for Sale, Setup → Workflows, Home).
  ["pipeline", "a workflow in use on each sample pipeline deal, one waiting on an approval", (() => { const SW = j(R + "/lib/sampleWorkflows.js"), W = j(R + "/lib/workflows.js"); const w = SW.withSampleWorkflows(W.EMPTY_WORKFLOWS, { pipelineDeals: pipeline, deals, todayISO: T }); const rs = w.runs.filter((r) => r.subject.kind === "deal"); return rs.length === pipeline.filter((r) => SW.DEAL_STEPS_DONE[r.stage] != null).length && rs.length >= 3 && rs.some((r) => W.currentStep(r)?.kind === "approval") && rs.some((r) => W.currentStep(r)?.kind === "check"); })()],
  ["forsale", "a workflow in use on each sample sale in progress", (() => { const SW = j(R + "/lib/sampleWorkflows.js"), W = j(R + "/lib/workflows.js"); const w = SW.withSampleWorkflows(W.EMPTY_WORKFLOWS, { pipelineDeals: pipeline, deals, todayISO: T }); const rs = w.runs.filter((r) => r.subject.kind === "sale"); return rs.length >= 1 && rs.length === sales.filter((x) => SW.SALE_STEPS_DONE[x.stage] != null && /^Sample/.test(x.startedFrom ?? "")).length && rs.every((r) => W.progress(r).done > 0); })()],
  ["cashflow", "cash flows", deals.length > 0],
  ["returns", "returns", deals.length > 0],
  ["sensitivity", "sensitivities", deals.length > 0],
  ...PM.PM_TAB_IDS.flatMap((tab) => PM.PM_TABS[tab].sections.map((s) => [tab, s.label ?? s.key, any((a) => PM.rowsOf(a, s.key).length > 0)])),
  // 1.1.29: Tenant insurance: every tenant in place has a row; the sample leases, certificate and request dates give each status.
  ["insurance", "tenant insurance (a lease with proof, leases awaiting proof, tenants with no lease on file; proof requested and received)", (() => {
    const fsx = require("fs"), rd = (rel) => JSON.parse(fsx.readFileSync(`${R}/public/sample-docs/${rel}`, "utf8"));
    const byName = (nm) => deals.find((d) => d.inputs.propertyName === nm);
    const leases = manifest.leases.map((m, i) => ({ id: `L${i}`, deal_id: byName(m.asset)?.id, tenant: m.tenant, unit_ids: [], abstract: rd(m.abstract) }));
    const certs = manifest.deals.filter((m) => m.docType === "insurance_cert" && m.leaseTenant).map((m) => ({ id: m.name, doc_type: "insurance_cert", deal_id: byName(m.asset)?.id, lease_id: leases.find((l) => l.tenant === m.leaseTenant && l.deal_id === byName(m.asset)?.id)?.id, title: m.title, created_at: "2026-05-04T00:00:00Z", abstract: rd(m.abstract) }));
    const rows = deals.flatMap((d) => TINS.tenantInsuranceRows(d.inputs, { dealId: d.id, leases, certs, asOf: T }));
    const st = (x) => rows.filter((r) => r.status === x).length;
    return st("ok") >= 1 && st("noProof") >= 1 && st("noLease") >= 1 && rows.some((r) => r.requested && r.received) && rows.some((r) => r.requested && !r.received && r.status === "noProof") && deals.every((d) => n(d.inputs.tenantInsurance) > 0);
  })()],
  // 1.1.30: capital projects (underwriting and the plan) and the office and industrial mix.
  ["quick", "capital projects (a list on every asset, one contingency line each)", all((a) => (a.capitalProjects ?? []).length >= 3 && a.capitalProjects.some((p) => p.type === "Contingency"))],
  ["plan", "capital plan by project (spent from construction invoices on some, none yet on others)", (() => { const CP = j(R + "/lib/capitalProjects.js"); const rows = deals.flatMap((d) => CP.capitalRows(d.inputs, d.inputs.businessPlan?.revisions?.at(-1)?.plan)); return rows.some((r) => r.spentFrom === "invoices" && r.status === "complete") && rows.some((r) => r.status === "underway") && rows.some((r) => r.status === "notStarted") && rows.some((r) => r.remaining < 0); })()],
  ["units", "unit use and office SF on every unit, with mix targets", all((a) => (a.units ?? []).every((u) => u.use && u.officeSF != null) && !!a.mixTargets?.sf && !!a.mixTargets?.rent)],
  ["fundsummary", "fund terms", Number(terms.mgmtFeePct) > 0],
  // 1.1.29: what New Portfolio Setup records on a joint venture and a separate account.
  ["fundsummary", "investor, target return, agreement dates and restrictions (joint venture, separate account)", Object.values(venFunds).every((t) => t.investorType && PSETUP.targetReturn(t).set && PSETUP.restrictionsOf(t).some((r) => r.measured) && PSETUP.restrictionsOf(t).some((r) => !r.measured)) && !!venFunds[VNAMES[0]].outsideSaleDate && !!venFunds[VNAMES[0]].buySellDate && venFunds[VNAMES[1]].authority === "approval" && venFunds[VNAMES[1]].terminationNoticeDays > 0],
  ["fund", "capital activity", n(terms.capitalActivity) > 0],
  ["fund", "fund plan versions", n(terms.fundPlan?.versions) > 0],
  ["funddebt", "asset loans", any((a) => Number(a.ltvPct) > 0)],
  ["distributions", "distribution proposals", n(terms.distributions?.proposals) > 0],
  ["stress", "assets to stress", deals.length > 0],
  ["benchmark", "benchmark series", ["index", "vintage", "monthly"].every((k) => n(benchmarks?.[k]) > 0)],
  ["gpecon", "fee terms", Number(terms.mgmtFeePct) > 0],
  // 1.2.2: the Closing Calendar's deals in process, each with the added milestone dates.
  // 1.2.5: an event of the user's kind on a sample purchase in process.
  ["calendar", "an added event on a deal in process", (() => { const CC = j(R + "/lib/closingCalendar.js"); return CC.calendarDeals({ pipeline, deals, today: T }).some((r) => r.milestones.some((m) => m.custom)); })()],
  ["pipeline", "loan quotes and a draft IC memo on a sample purchase (1.2.6)", pipeline.some((r) => (r.loanQuotes ?? []).length >= 2 && (r.icMemos ?? []).length >= 1)],
  ["forsale", "a draft IC memo on a sample sale with offers (1.2.6)", (() => { const SM = j(R + "/lib/sampleMemos.js"); return deals.flatMap((d) => d.inputs?.dispositions ?? []).map((x) => SM.withSampleSaleMemo(x, T)).some((x) => (x.icMemos ?? []).length === 1); })()],
  ["quick", "a SIC code on every tenant of the sample detailed underwriting (1.2.6)", (() => { const SD = j(R + "/lib/sampleUnderwriterDetail.js"); const row = pipeline.find((r) => r.id === SD.SAMPLE_DETAIL_ROW); return !!row && SD.sampleRentRoll(row, row.expectedClose).filter((u) => u.tenant).every((u) => /^\d{4}$/.test(u.sicCode)); })()],
  ["dispcalendar", "a sample sale in process with a dated milestone (the calendar opened from Dispositions)", (() => { const CC = j(R + "/lib/closingCalendar.js"); return CC.calendarDeals({ pipeline, deals, today: T }).some((r) => r.kind === "sale" && r.milestones.some((m) => m.date)); })()],
  ["calendar", "a sample purchase in process with every milestone dated", (() => { const CC = j(R + "/lib/closingCalendar.js"); const rows = CC.calendarDeals({ pipeline, deals, today: T }); return rows.some((r) => r.kind === "purchase" && r.milestones.every((m) => m.date)); })()],
  ["sponsorecon", "fee terms", Number(terms.mgmtFeePct) > 0],
  ["firmecon", "fee terms", Number(terms.mgmtFeePct) > 0],
  ["gppartners", "GP partner agreements", manifest.gpAgreements.length > 0],
  ["market", "submarket statistics", n(f.market?.stats) > 0],
  // 1.2.13: History for stress testing on Market Data. The public history ships with the app (real public figures, not sample data);
  // the firm's side of the card is the sample submarkets' quarters above.
  ["market", "public history for stress testing, with a measured interest rate figure (1.2.13)", (() => { const PH = j(R + "/lib/publicHistory.js"); return PH.publicSeries(f.market).length >= 2 && PH.nationalFigure(f.market, "rateDelta")?.sd > 0 && PH.historySummary(f.market).own.length > 0; })()],
  // 1.2.14: Upload from a data service on Market Data: a made-up service matched to the sample submarkets, brought in by the upload's own function.
  ["market", "a data service matched to the sample submarkets, with its series (1.2.14)", (() => { const DS = j(R + "/lib/dataService.js"); const x = DS.serviceSummary(f.market); return x.files.length >= 1 && x.markets.length === 9 && x.series.length >= 4; })()],
  // 1.2.23: Treasury is a placeholder page with no figures until it is scoped (user, 12/1).
  ["treasury", "treasury figures", false],
  ["documents", "library documents", manifest.deals.length > 0],
  ["reports", "issued reports", n(terms.reports?.issued) > 0],
  ["reports", "saved custom reports (1.2.9)", n(terms.reports?.custom) >= 2],
  ["reports", "a filed custom report run (1.2.9)", n(terms.reports?.customRuns) >= 1 && n(terms.reports.customRuns[0].result?.rows) > 0],
  ["documents", "reports listed in the Library (1.2.9)", j(R + "/lib/reportFiles.js").reportFiles({ [SAMPLE_FUND_NAME]: terms }).length >= 2],
];
// Still missing, with the patch that adds it.
const PENDING_DATA = { "treasury / treasury figures": "the release that scopes Treasury (user, 12/1: a placeholder until then)" };
for (const t of TABS) check(DATA.some(([tab]) => tab === t.id), `tab "${t.label}" (${t.id}) has no sample data set listed in this test`);
for (const [tab, name, has] of DATA) {
  const key = `${tab} / ${name}`, pending = PENDING_DATA[key];
  check(TABS.some((t) => t.id === tab), `${key}: no such tab`);
  if (pending) check(!has, `${key} now has sample data: remove it from PENDING_DATA`);
  else check(has, `${key}: no sample data in Model Fund I`);
}
for (const key of Object.keys(PENDING_DATA)) check(DATA.some(([tab, name]) => `${tab} / ${name}` === key), `PENDING_DATA "${key}" matches no data set`);

// ── Document types: a sample document of each ──
// A property condition report, Phase I report, survey and SNDA filed on another tab count on the acquisition checklist too (lib/acquisitionDocs.js).
const FACT_ACQ = { pcr: "pca", phase1: "phase1_esa", survey: "title_survey", snda: "snda" };
const have = {
  library: new Set([...manifest.deals.map((d) => d.docType), ...manifest.dispositions.map((d) => d.docType).filter((t) => DOC_TYPES.some((x) => x.id === t))]),
  acquisition: new Set([...manifest.deals.map((d) => d.docType), ...(manifest.acquisition ?? []).map((d) => d.type), ...manifest.assetFacts.map((d) => FACT_ACQ[d.kind]).filter((k) => FILED_ELSEWHERE_TYPES.includes(k))]),
  disposition: new Set(manifest.dispositions.map((d) => d.docType)),
  leasing: new Set([...manifest.credit.map((c) => c.type), ...(manifest.leasing ?? []).map((d) => d.type)]),
  fact: new Set(manifest.assetFacts.map((d) => d.kind)),
  research: new Set(manifest.research.map((d) => ({ market_report: "market" }[d.kind] ?? d.kind))),
  "property management": new Set(manifest.propertyMgmt.map((d) => d.section)),
};
const LISTS = {
  library: DOC_TYPES.map((t) => t.id).filter((id) => id !== "other"),
  acquisition: ACQ_TYPES.map((t) => t.key),
  disposition: DISP_DOC_TYPES.map(([k]) => k),
  leasing: LEASING_DOC_TYPES.map(([k]) => k),
  fact: FACT_DOC_TYPES.map(([k]) => k).filter((k) => k !== "snda"),
  research: RESEARCH_TYPES.map(([k]) => k).filter((k) => k !== "other"),
  "property management": PM.PM_TAB_IDS.flatMap((tab) => PM.PM_TABS[tab].sections.map((s) => s.key)),
};
// Still missing, with the patch that adds it.
const PENDING_DOCS = { "library": {}, "acquisition": {}, "disposition": {}, "leasing": {}, "fact": {}, "research": {}, "property management": {} };
for (const [list, ids] of Object.entries(LISTS)) {
  for (const id of ids) {
    const has = have[list].has(id), pending = PENDING_DOCS[list][id];
    if (pending) check(!has, `${list} document type "${id}" now has a sample: remove it from PENDING_DOCS`);
    else check(has, `${list} document type "${id}": no sample document`);
  }
  for (const id of Object.keys(PENDING_DOCS[list])) check(ids.includes(id), `PENDING_DOCS ${list} "${id}" is not a document type`);
}

// ── Setup → Firm: problems reported (1.3.3). Setup is not a tab of lib/tabs.js, so it has its own line here. ──
{
  const RP = j(R + "/lib/problemReports.js");
  const sample = RP.sampleReport({ deals, fundName: SAMPLE_FUND_NAME, pageLabel: TABS.find((t) => t.id === "units").label, version: "x" });
  check(!!sample && sample.context[RP.SAMPLE_REPORT_MARK] === true && RP.cleanReport(sample.text) === sample.text, "Setup → Firm, problems reported: the sample firm has a sample report (1.3.3)");
}

console.log(`coverage1122: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
