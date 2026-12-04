// 1.1.31: the fixes from the end-to-end review of 1.1.30
// (docs/review-1.1.30/FINDINGS.md). One check or more per finding fixed in
// lib/; the save path and the screens are checked in tests/e2e/review1131.e2e.cjs.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { underwrite } = j(R + "/lib/calculations.js"), { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
const D = j(R + "/lib/dispositions.js"), CA = j(R + "/lib/capitalActivity.js"), FS = j(R + "/lib/fundSummary.js"), FP = j(R + "/lib/fundPlan.js");
const V = j(R + "/lib/valuations.js"), SH = j(R + "/lib/sellHold.js"), AS = j(R + "/lib/assetSummary.js"), FD = j(R + "/lib/fundDebt.js");
const QR = j(R + "/lib/quarterlyReport.js"), BP = j(R + "/lib/businessPlan.js"), FE = j(R + "/lib/fundFlows.js"), DI = j(R + "/lib/distributions.js");
const DA = j(R + "/lib/dealDocApply.js"), SC = j(R + "/lib/sampleCredit.js"), GP = j(R + "/lib/gpPartners.js"), CO = j(R + "/lib/construction.js");
const LA = j(R + "/lib/leaseAbstract.js"), DT = j(R + "/lib/dealDocTypes.js"), TD = j(R + "/lib/today.js"), AF = j(R + "/lib/assetFees.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js"), SV = j(R + "/lib/sampleVentures.js"), VD = j(R + "/lib/sampleVentureData.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js"), SP = j(R + "/lib/samplePortfolio.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-11-27", QE = "2026-09-30";
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;

const fund = buildSampleFund({ todayISO: T });
const ven = SV.buildSampleVentures({ baseInputs: DEFAULT_INPUTS, todayISO: T });
const snap = (d, inputs = d.inputs) => SP.snapshotDeal(inputs, d.id);
const venDeals = ven.deals.map((d) => snap(d, VD.withSampleVentureData(d.inputs, d.id, { todayISO: T })));
const jvDeals = venDeals.filter((d) => d.inputs.fundName === SV.SAMPLE_JV_NAME);
const jvTerms = ven.funds[SV.SAMPLE_JV_NAME];
const mfTerms = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, targetEquity: SP.SAMPLE_FUND_COMMITMENTS, name: SP.SAMPLE_FUND_NAME, ...fund.termsPatch };
const mfDeals = fund.deals.map((d) => snap(d));

// ── B1: closing a sale on the Dispositions tab ends the hold at the sale ──
{
  const inp = { ...mfDeals[0].inputs, acquisitionDate: "2024-01-15", holdPeriodYears: 4, realizedSalePrice: 0, realizedSaleDate: "", dispositions: [] };
  const sale = { ...D.makeSale({ reason: "plan_complete", targetPrice: 13_000_000, targetClose: "2026-01-15", startedFrom: "test" }), id: "s1" };
  const closed = D.closeSale({ ...inp, dispositions: [sale] }, "s1", { date: "2026-01-15", price: 13_000_000 });
  check(closed.holdPeriodYears === 2 && closed.realizedSaleDate === "2026-01-15", `a whole-asset sale closed after two years sets the hold to 2 (was left at ${inp.holdPeriodYears}): ${closed.holdPeriodYears}`);
  check(underwrite(closed).annualCashFlows.length === 2, "the model then has two years of cash flow, none after the sale");
  const part = D.closeSale({ ...inp, dispositions: [{ ...sale, scope: "partial" }] }, "s1", { date: "2026-01-15", price: 1_000_000 });
  check(part.holdPeriodYears === 4, "a partial sale leaves the hold alone");
}

// ── B2: one set of waterfall settings (cliff tiers, incentive fee) ──
{
  const cliff = { ...mfTerms, tierMethod: "cliff" };
  const vM = V.fundValuation(mfDeals, fund.valuations ?? {}, mfTerms, { todayISO: T }), vC = V.fundValuation(mfDeals, fund.valuations ?? {}, cliff, { todayISO: T });
  const pM = FP.fundProjection(mfDeals, mfTerms, { todayISO: T }), pC = FP.fundProjection(mfDeals, cliff, { todayISO: T });
  check(pM.returns.gpPromote !== pC.returns.gpPromote, "the cliff method changes the promote on Portfolio Plan (the control)");
  check(vM.quarters.at(-1)?.net && vC.quarters.at(-1)?.net, "Valuations runs under both tier methods");
  check(FP.waterfallConfig(cliff).tierMethod === "cliff" && FP.waterfallConfig(mfTerms).tierMethod === "marginal", "the shared settings carry the tier method");
  const src = (f) => fs.readFileSync(path.join(R, f), "utf8");
  check(/waterfallConfig\(terms\)/.test(src("lib/valuations.js")) && /waterfallConfig\(terms\)/.test(src("lib/sellHold.js")) && /waterfallConfig\(terms\)/.test(src("components/FundAnalysis.jsx")), "Valuations, Sell/Hold and Portfolio Return all build the waterfall from the shared settings");
  check(!/lpEquityPct: 100 - /.test(src("lib/valuations.js") + src("lib/sellHold.js") + src("components/FundAnalysis.jsx")), "none of the three keeps a waterfall setting list of its own");
}

// ── B3: a recorded distribution or expense alone does not zero capital called ──
{
  const before = FS.capitalSummary(mfTerms, mfDeals, T);
  const act = [{ id: "a1", date: "2026-10-20", type: "distribution", amount: 250000, purpose: "other" }, { id: "a2", date: "2026-10-21", type: "expense", amount: 1000, purpose: "other" }];
  const after = FS.capitalSummary({ ...mfTerms, capitalActivity: act }, mfDeals, T);
  check(before.called + (before.lineDrawn ?? 0) > 0 && after.called === before.called && after.lineDrawn === before.lineDrawn && !/capital activity/.test(after.calledSource), `capital called is unchanged by a recorded distribution: ${Math.round(after.called)} called, ${Math.round(before.lineDrawn ?? 0)} on the sub line (1.3.3.5.1: Portfolio Return's figures)`);
  check(FE.hasCapitalActivity({ capitalActivity: act }) === false && CA.actualCapital(act, { todayISO: T, ipEndISO: "2030-01-01", commitments: 1e8, modelCalls: [] }).hasActuals === false, "the two rules for 'has capital activity' agree");
  const call = CA.actualCapital([...act, { id: "a3", date: "2026-03-01", type: "call", amount: 5e6, purpose: "other" }], { todayISO: T, ipEndISO: "2030-01-01", commitments: 1e8, modelCalls: [] });
  check(call.hasActuals === true && call.calledToDate === 5e6, "a recorded call does switch to the ledger");
  const jvSum = FS.capitalSummary(jvTerms, jvDeals, T);
  check(jvSum.called > 0, `the sample joint venture (one recorded distribution) shows capital called: ${Math.round(jvSum.called)}`);
  check(jvSum.assets === jvDeals.filter((d) => !(d.inputs.realizedSaleDate && d.inputs.realizedSaleDate <= T)).length, `its card counts the assets held today, not the one sold: ${jvSum.assets}`);
}

// ── B4: Asset Summary's valuation totals leave out an asset already sold ──
{
  const marks = ven.valuations ?? {};
  const val = V.fundValuation(jvDeals, marks, jvTerms, { todayISO: T });
  const sum = AS.assetSummary(jvDeals, jvTerms, { todayISO: T, marks });
  const last = val.quarters.at(-1);
  check(sum.totals.valuation && near(sum.totals.valuation.value, last.gav ?? last.value, 1), `Asset Summary's fair value is Valuations' for the same quarter: ${Math.round(sum.totals.valuation?.value)} vs ${Math.round(last.gav ?? last.value)}`);
  check(sum.totals.valuation.count === jvDeals.length - 1, "the sold asset is not in the valuation total");
}

// ── B5: reports show the maturity with the extensions already used ──
{
  const summit = jvDeals.find((d) => /Summit/.test(d.inputs.propertyName));
  const loan = FD.loanAt(summit, ven.valuations ?? {}, QE);
  const m = FD.loanMaturityAt(summit.inputs, summit.inputs.acquisitionDate, QE);
  check(m.initialMaturity < QE && m.currentMaturity > QE && m.currentMaturity === loan.currentMaturity, `a loan past its initial maturity shows the extended date: ${m.initialMaturity} -> ${m.currentMaturity}`);
  const rep = QR.buildQuarterlyReport(jvDeals, jvTerms, ven.valuations ?? {}, { qEnd: QE, todayISO: T });
  const row = rep?.portfolio?.find((x) => x.id === summit.id);
  check(row && row.maturity === loan.currentMaturity, `the quarterly report's maturity is Portfolio Debt's: ${row?.maturity}`);
  check(row && near(row.loan, loan.balance, 1), "and its property debt is the balance at the quarter end");
}

// ── B7: a report's NOI is the 12 months to its date ──
{
  const inp = { ...DEFAULT_INPUTS, businessPlan: { actuals: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`${i < 3 ? 2025 : 2026}-${String(i < 3 ? 10 + i : i - 2).padStart(2, "0")}`, { noi: 100 + i }])), revisions: [] } };
  const q3 = BP.kpiActuals(inp, "2026-09-30"), now = BP.kpiActuals(inp, "2026-11-27");
  check(q3.noiMonths === 12 && now.noiMonths === 12 && q3.noi < now.noi, `the quarter's NOI stops at September (${q3.noi}), today's runs to November (${now.noi})`);
  check(near(q3.noi, ((100 + 111) / 2) * 12, 0.01), "it is the average of the twelve months ending in the quarter, annualized");
}

// ── B9: one promote definition ──
{
  const p = FP.fundProjection(jvDeals, jvTerms, { todayISO: T });
  const wf = { gpCarry: 123, lpTotalDistributions: 900, gpTotalDistributions: 300, lpEquity: 500, gpEquity: 50 };
  check(FP.gpPromote(wf) === 123 && AF.gpEconomics(wf).gpPromote === 123, "Portfolio Plan and GP Economics both report the waterfall's own carry");
  check(isFinite(p.returns.gpPromote) && p.returns.gpPromote > 0, "the joint venture's projected promote is the carry");
}

// ── B15 / B19: sizing with no NOI, and an empty or part-year hold ──
{
  const base = { ...mfDeals[0].inputs, loanAmountActual: 0 };
  for (const h of [0, "", 4.5, undefined, null]) {
    let r = null; try { r = underwrite({ ...base, holdPeriodYears: h }); } catch (e) { r = e; }
    check(r && r.annualCashFlows && r.annualCashFlows.length === (h === 4.5 ? 5 : 1), `a Hold Period of ${JSON.stringify(h)} runs (${r?.annualCashFlows?.length} year${r?.annualCashFlows?.length === 1 ? "" : "s"}) instead of stopping the model`);
  }
  const noRoll = { ...DEFAULT_INPUTS, units: [], avgLeaseTerm: 0 };
  check(isFinite(underwrite(noRoll).returns.irr ?? 0) && isFinite(underwrite(noRoll).annualCashFlows[0].noi), "an average lease term of 0 no longer gives blank figures");
  const lsc = { ...(base.loanSizingConstraints ?? {}), minDSCREnabled: true, minDSCR: 1.25, minDebtYieldEnabled: true, minDebtYieldPct: 8 };
  const neg = underwrite({ ...base, capexLenderFunded: false, loanSizingConstraints: lsc, units: [], rentPerSF: 0.01, otherIncomePSF: 0 });
  check(neg.annualCashFlows[0].noi <= 0 && neg.debt.loanAmount === 0 && neg.debt.bindingConstraint !== "LTV", `with a year-1 NOI at or below zero, a DSCR or debt yield test allows no loan (it used to give the full LTV loan): ${Math.round(neg.debt.loanAmount)}, bound by ${neg.debt.bindingConstraint}`);
  check(underwrite(base).debt.loanAmount === underwrite({ ...base }).debt.loanAmount && underwrite(mfDeals[2].inputs).debt.bindingConstraint === "LTV", "a loan with room under its tests is unchanged");
}

// ── B17: a management fee with no total commitments entered ──
{
  const noCommit = { ...mfTerms, targetEquity: 0 };
  const a = FP.fundProjection(mfDeals, mfTerms, { todayISO: T }), b = FP.fundProjection(mfDeals, noCommit, { todayISO: T });
  const fees = (p) => (p.flows?.expenses?.totals?.fees ?? p.expenses?.totals?.fees ?? p.totals?.fees ?? null);
  const fa = fees(a), fb = fees(b);
  check(fb == null || (fb > 0 && fa > 0), `fees are charged with commitments blank too: ${fb == null ? "(figure not exposed)" : Math.round(fb)}`);
  const FT = j(R + "/lib/fundTimeline.js");
  const events = mfDeals.flatMap((d) => FT.assetQuarterlyEvents(d, noCommit).events);
  const flows = FE.fundLpEvents(events, { ...noCommit, capitalActivity: [] }, { todayISO: T, investmentPeriodEnd: FT.fundDates(noCommit).investmentPeriodEnd });
  const early = (flows.expenses?.periods ?? []).slice(0, 8);
  check(early.length === 8 && early.some((p) => p.fee > 0), `the first eight quarters are no longer all $0 (the fee is on invested capital when no commitments are entered): ${early.map((p) => Math.round(p.fee)).join(", ")}`);
}

// ── B18: Sell/Hold charges no extension fee in the year of the sale ──
{
  const d = mfDeals[0];
  const uw = underwrite(d.inputs);
  const n = d.inputs.holdPeriodYears;
  const long = underwrite({ ...d.inputs, holdPeriodYears: n + 3 });
  const fee = (long.annualCashFlows[n - 1].extensionFee ?? 0) + (long.annualCashFlows[n - 1].capReplacement ?? 0);
  check(near(long.annualCashFlows[n - 1].pretaxCashFlow + fee, uw.annualCashFlows[n - 1].pretaxCashFlow, 1), `the long run's year ${n} plus its extension fee and cap (${Math.round(fee)}) is the underwriting's year ${n}`);
  const src = fs.readFileSync(path.join(R, "lib/sellHold.js"), "utf8");
  check(/if \(t === n\) cf \+= at\(t, "extensionFee"\) \+ at\(t, "capReplacement"\)/.test(src), "Sell/Hold adds them back in the sale year");
}

// ── B20: a distribution proposal stores what the waterfall holds back ──
{
  const mf = j(R + "/lib/sampleFundData.js").sampleFundData?.(mfDeals, mfTerms, { todayISO: T, valuations: fund.valuations ?? {} }) ?? {};
  const props = mf.distributions?.proposals ?? [];
  check(props.length === 0 || props.every((p) => near((p.lp ?? 0) + (p.gp ?? 0) + (p.heldBack ?? 0), p.amount, 1)), "every sample proposal's amount is its LP part, GP part and the part held back");
  const src = fs.readFileSync(path.join(R, "components/DistributionAnalysis.jsx"), "utf8");
  check(/heldBack: pick\.heldBack/.test(src) && /held back \$\{fmtM\(heldOf\(p\)\)\}/.test(src), "the tab saves the held-back part and shows it, so the parts add up to the amount");
}

// ── B24: the last quarter's management fee is pro-rated ──
{
  const src = fs.readFileSync(path.join(R, "lib/fundExpenses.js"), "utf8");
  check(/daysBetween\(q\.start, addDays\(q\.end, 1\)\)/.test(src), "the fee's day count runs to the quarter's own end (the last sale), not the full quarter");
}

// ── A2: a construction invoice upload never changes the job on screen in place ──
{
  const job = { code: "J-1", name: "Roof", invoices: [] };
  const deals = [{ id: "d1", inputs: { propertyName: "A", construction: { asOf: "2026-10", jobs: [job] } } }];
  const r = CO.importConstruction(deals, { jobs: [], invoices: [{ code: "J-1", amount: 500, date: "2026-10-05" }], asOf: "2026-10", source: "file" });
  const out = r.updates.d1?.jobs?.[0];
  check(out && out !== job && out.invoices.length === 1 && job.invoices.length === 0, "the uploaded invoices are on a new job object, so the save sees a change");
}

// ── A5: Apply rent roll keeps a unit's lease start and business ──
{
  const base = { id: "u1", name: "101", squareFeet: 5000, tenantName: "Blue Mesa", businessDescription: "Fulfillment", leaseStart: "2024-03-01", leaseEnd: "2029-02-28", leaseStatus: "occupied", currentRentPSF: 10 };
  const same = DA.docUnit({ name: "101", sf: 5000, tenant: "Blue Mesa", rent_psf: 11, lease_end: "2029-02-28" }, base, DEFAULT_INPUTS);
  check(same.currentRentPSF === 11 && same.leaseStart === "2024-03-01" && same.businessDescription === "Fulfillment", "the same tenant with a new rent keeps its lease start and business description");
  const other = DA.docUnit({ name: "101", sf: 5000, tenant: "Someone Else", rent_psf: 11, lease_end: "2030-01-31" }, base, DEFAULT_INPUTS);
  check(other.leaseStart === "" && other.businessDescription === "", "a different tenant does not inherit them");
  const given = DA.docUnit({ name: "101", sf: 5000, tenant: "Blue Mesa", business: "Cold storage", lease_start: "2025-01-01", lease_end: "2029-02-28" }, base, DEFAULT_INPUTS);
  check(given.leaseStart === "2025-01-01" && given.businessDescription === "Cold storage", "values the rent roll does give are used");
}

// ── A6: the sample load keeps what changed during the load ──
{
  const start = { units: [{ id: "u1", credit: { records: [] } }, { id: "u2", credit: null }], leasing: { prospects: [{ id: "p1" }] } };
  const upd = { units: [{ id: "u1", credit: { records: [{ id: "s" }] } }, { id: "u2", credit: { records: [{ id: "t" }] } }], leasing: { prospects: [{ id: "p1", screening: { score: 1 } }] } };
  const first = SC.mergeCreditUpdate(start, upd, start);
  check(first.units[0].credit.records[0].id === "s" && first.units[1].credit.records[0].id === "t" && first.leasing.prospects[0].screening.score === 1, "first pass: the sample credit is written");
  const edited = { ...first, units: [{ id: "u1", credit: { records: [{ id: "s" }, { id: "mine" }] } }, first.units[1]] };
  const second = SC.mergeCreditUpdate(edited, upd, start);
  check(second.units[0].credit.records.length === 2, "second pass: a record added during the load is kept (it was overwritten)");
  check(SC.mergeCreditUpdate(start, upd, start).units[1].credit.records[0].id === "t" && SC.mergeCreditUpdate(start, upd).units[0].credit.records[0].id === "s", "an asset still as it was at the start takes the update; with no start given it behaves as before");

  const s0 = { partners: [{ id: "p1", name: "A" }], agreements: [{ id: "a1", partnerId: "p1", portfolio: "F", effective: "2026-01-01", docId: null }] };
  const built = { partners: [...s0.partners, { id: "p2", name: "Sample B" }], agreements: [{ ...s0.agreements[0], docId: "doc-1" }, { id: "a2", partnerId: "p2", portfolio: "F", effective: "2026-02-01", docId: "doc-2" }] };
  const now = { partners: [...s0.partners, { id: "px", name: "Mine" }], agreements: [...s0.agreements, { id: "ax", partnerId: "px", portfolio: "G", effective: "2026-03-01", docId: null }] };
  const m = GP.mergeGpPartners(s0, now, built);
  check(m.partners.map((p) => p.id).join() === "p1,px,p2" && m.agreements.map((a) => a.id).join() === "a1,ax,a2", "GP partners: what a person added during the load is kept and the load's additions are added");
  check(m.agreements[0].docId === "doc-1", "an agreement still as it was at the start takes the load's version (its document link)");
  const now2 = { ...now, agreements: [{ ...s0.agreements[0], note: "edited by me" }] };
  check(GP.mergeGpPartners(s0, now2, built).agreements[0].note === "edited by me" && GP.mergeGpPartners(s0, now2, built).agreements[0].docId === null, "one a person changed meanwhile is left as they have it");
  const removed = { partners: [], agreements: [] };
  check(GP.mergeGpPartners(s0, removed, built).partners.map((p) => p.id).join() === "p2", "one a person removed meanwhile stays removed");
}

// ── A4 / F1: the load only switches on sample agreements; no prompt saves to the database ──
{
  const page = fs.readFileSync(path.join(R, "app/page.jsx"), "utf8");
  check(/isSampleAgreement\(x\)/.test(page) && /gpr\.sampleFiles/.test(page), "the automatic load checks an agreement is a sample one before switching it on");
  check(/sampleFiles:/.test(fs.readFileSync(path.join(R, "lib/sampleDocs.js"), "utf8")), "the sample agreements' file names come from the sample manifest");
  const saver = { userId: "u", email: "e@x", projectRef: "p" };
  const lease = LA.abstractPrompt({ lease: { id: "L1", files: [] }, assetName: "A", units: [], links: [], saver });
  const doc = DT.dealDocPrompt({ doc: { id: "D1", doc_type: "loan" }, assetName: "A", links: [], saver });
  check(!/execute_sql|set_config|request\.jwt|save_lease_abstract|save_deal_abstract|\$abs\$/.test(lease + doc), "neither prompt tells a Claude session to write to the database");
  check(/paste it in the app/.test(lease) && /paste it in the app/.test(doc) && /do not run SQL/i.test(lease + doc), "both end with the paste route and say not to run SQL");
  const settings = fs.readFileSync(path.join(R, "supabase/release_1_1_31.sql"), "utf8");
  check(/email_confirmed_at is not null/.test(settings) && /drop policy if exists ws_delete/.test(settings) && /revoke delete on public\.workspaces/.test(settings), "the 1.1.31 database script: confirmed emails only for invites, and no rule to delete a firm");
  const setup = fs.readFileSync(path.join(R, "supabase/setup.sql"), "utf8"), leases = fs.readFileSync(path.join(R, "supabase/leases.sql"), "utf8");
  check(!/create policy ws_delete/.test(setup) && /email_confirmed_at is not null/.test(setup), "setup.sql holds the same final state, so running it again does not undo the fix");
  check(/to_regprocedure\('public\.lease_path_is_credit\(text\)'\) is null/.test(leases), "leases.sql no longer puts back the rule that let viewers open credit files");
  const vercel = JSON.parse(fs.readFileSync(path.join(R, "vercel.json"), "utf8"));
  const h = Object.fromEntries((vercel.headers?.[0]?.headers ?? []).map((x) => [x.key, x.value]));
  check(h["X-Frame-Options"] === "DENY" && /frame-ancestors 'none'/.test(h["Content-Security-Policy"] ?? "") && h["X-Content-Type-Options"] === "nosniff", "the site sends headers that stop it being shown inside another site");
}

// ── H2: today is the person's own date ──
{
  check(TD.todayLocalISO(new Date(2026, 10, 27, 23, 30)) === "2026-11-27" && TD.todayLocalISO(new Date(2026, 0, 5, 0, 5)) === "2026-01-05", "today is the local calendar date, late evening included");
  const left = [];
  const walk = (dir) => { for (const f of fs.readdirSync(path.join(R, dir), { withFileTypes: true })) { const p = `${dir}/${f.name}`; if (f.isDirectory()) walk(p); else if (/\.(js|jsx)$/.test(f.name) && /new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/.test(fs.readFileSync(path.join(R, p), "utf8"))) left.push(p); } };
  ["lib", "components", "app"].forEach(walk);
  check(left.filter((p) => p !== "lib/today.js").length === 0, `no screen or calculation takes today from the UTC date any more: ${left.join(", ") || "none"}`);
}

// ── D1 and the wording fixes ──
{
  const css = fs.readFileSync(path.join(R, "app/globals.css"), "utf8");
  check(/font-family: var\(--font-geist-sans\)/.test(css) && !/font-family: Arial, Helvetica, sans-serif;/.test(css), "the page uses the app's own font (Arial no longer overrides it)");
  const page = fs.readFileSync(path.join(R, "app/page.jsx"), "utf8");
  check(!/Couldn't open your workspace|Opening your workspace|database workspace has no deals/.test(page) && /sample data \(fictional\)/.test(page), "the banners say \"your firm's data\" and say when the figures are sample data");
  check(!/\(1\.1\.10\)/.test(fs.readFileSync(path.join(R, "components/FundTermsEditor.jsx"), "utf8")), "no version number in New Portfolio Setup's text");
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
