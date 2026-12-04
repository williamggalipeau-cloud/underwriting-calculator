// Everything ties out (AGENTS.md; user, 11/27: critical). The sample
// documents are written from Model Fund I, and this test fails on any
// difference between a document and the fund the app loads.
//
// The fund is built exactly as the app builds it (lib/sampleFund.js, the
// function "Load Model Fund I" calls). Each document's abstract is compared
// with the app's own compare functions (lib/dealDocApply.js), so "ties out"
// here means what the Documents tab would show: nothing to apply, no flag.
//
// There is no "not yet tied" allowance: every sample document, lease, sale
// document and sample file must tie, or this test fails.
const R = require("path").resolve(__dirname, "..", "..");
const fs = require("fs");
const { execFileSync } = require("child_process");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const DA = j(R + "/lib/dealDocApply.js");
const LA = j(R + "/lib/leaseApply.js");
const DISP = j(R + "/lib/dispositionApply.js");
const { underwrite } = j(R + "/lib/calculations.js");
const SP = j(R + "/lib/samplePortfolio.js");
const G = j(R + "/lib/gpEconomics.js");
const GP = j(R + "/lib/gpPartners.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const { sampleFundTermsPatch } = j(R + "/lib/sampleDocTerms.js");
const PMGR = j(R + "/lib/propertyManager.js");
const { SAMPLE_CONSTRUCTION_JOBS_CSV, SAMPLE_CONSTRUCTION_INVOICES_CSV, SAMPLE_CONSTRUCTION_AS_OF } = j(R + "/lib/sampleConstruction.js");
const CON = j(R + "/lib/construction.js");
const { parseCSV } = j(R + "/lib/fundTerms.js");
const DS = j(R + "/lib/dispositions.js");
const { samplePipelineDeals } = j(R + "/lib/samplePipeline.js");
const { assetOf, AS_OF } = require(R + "/scripts/sample-deal-docs/make_terms.cjs");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const run = (script) => { try { execFileSync("node", [R + "/scripts/sample-deal-docs/" + script, "--check"], { stdio: "pipe" }); return ""; } catch (e) { return String(e.stderr || e.stdout || e.message).trim().split("\n").slice(0, 3).join(" / "); } };
const near = (a, b, e = 0.5) => Math.abs(Number(a) - Number(b)) <= e;
const addYears = (iso, n) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;
const addDays = (iso, n) => new Date(new Date(iso + "T00:00:00Z").getTime() + n * 86400000).toISOString().slice(0, 10);

// 1. The generators' inputs are current.
let e = run("export_fund.cjs"); ok(!e, `fund.json (what the generators read) is the fund the app builds${e ? ": " + e : ""}`);
e = run("make_terms.cjs"); ok(!e, `lib/sampleDocTerms.json is what the documents say, no document disagrees with the app, and applying them moves no loan, equity or return${e ? ": " + e : ""}`);

// 2. The fund, as the app loads it, and without the documents' terms.
const fund = buildSampleFund({ todayISO: AS_OF });
const bare = buildSampleFund({ todayISO: AS_OF, docTerms: false });
const terms = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: SP.SAMPLE_FUND_NAME, targetEquity: SP.SAMPLE_FUND_COMMITMENTS };
const termsWithDocs = { ...terms, ...sampleFundTermsPatch(terms) };
const dealOf = (asset) => fund.deals.find((d) => d.inputs.propertyName === asset);
const fig = (inp) => { const r = underwrite(inp); return [r.returns.irr, r.returns.equityMultiple, r.debt.loanAmount, r.debt.equityRequired, ...r.annualCashFlows.map((c) => c.pretaxCashFlow), ...r.annualCashFlows.map((c) => c.noi)]; };
ok(fund.deals.every((d, i) => JSON.stringify(fig(d.inputs)) === JSON.stringify(fig(bare.deals[i].inputs))), "the documents' terms change no asset's loan, equity, NOI, cash flow or return");
const econ = (f, t) => { const x = G.fundGpEconomics(SP.SAMPLE_FUND_NAME, f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id)), { ...t, capitalActivity: [] }, { todayISO: AS_OF }); return [x.promote.total, x.equity.lp, x.equity.gp, x.equity.lpMultiple, x.coinvest.profit]; };
const eA = econ(fund, termsWithDocs), eB = econ(bare, terms);
ok(JSON.stringify(eA) === JSON.stringify(eB), `the fund's promote, equity and LP multiple are the same with and without them (promote $${(eA[0] / 1e6).toFixed(2)}M, LP multiple ${eA[3].toFixed(3)}x)`);
ok(Object.keys(fund.valuations).every((id) => Object.keys(fund.valuations[id]).every((q) => fund.valuations[id][q].value === bare.valuations[id][q].value && fund.valuations[id][q].capRate === bare.valuations[id][q].capRate)), "no mark's value or cap rate changes");

// 3. Fund and asset documents: nothing to apply.
const dir = R + "/docs/sample-deal-docs/deals";
const names = fs.readdirSync(dir + "/abstracts").map((f) => f.replace(/\.json$/, "")).filter((n) => assetOf(n) !== null).sort();
const docOf = (n) => { const a = JSON.parse(fs.readFileSync(`${dir}/abstracts/${n}.json`, "utf8")); return { id: `sample:${n}`, name: n, doc_type: a.doc_type, title: a.title, abstract: a }; };
for (const n of names) {
  const doc = docOf(n), deal = assetOf(n) ? dealOf(assetOf(n)) : null;
  const rows = DA.compareDoc(doc, { inputs: deal?.inputs ?? {}, terms: termsWithDocs });
  const diff = rows.filter((r) => r.differs && r.target !== "executedCaps" && !/docId/.test(r.target)); // an executed cap's row carries the document's database id
  ok(diff.length === 0, `${n} (${doc.doc_type}): ${rows.length} terms, all as in the app${diff.length ? " — " + diff.map((r) => `${r.label}: app ${JSON.stringify(r.appValue)} / document ${JSON.stringify(r.docValue)}`).join("; ") : ""}`);
  const inp = deal?.inputs, a = doc.abstract, v = (k) => DA.docField(a, k)?.value;
  if (doc.doc_type === "rent_roll") {
    const d = DA.rentRollDiff(a, inp.units, inp, (name, sf) => ({ id: "new", name, squareFeet: sf }));
    ok(d.added.length === 0 && d.changed.length === 0 && d.removed.length === 0 && a.units.length === inp.units.length, `${n}: every unit is on the rent roll with the same tenant, SF, status, type, rent, lease end and escalation (${a.units.length} units${d.changed.length ? "; changed " + d.changed.map((c) => `${c.unit.name}: ${c.diffs.map((x) => x.label).join(",")}`).join("; ") : ""})`);
  }
  if (doc.doc_type === "loan") {
    const r = underwrite(inp), lt = inp.loanTerms, mat = addYears(inp.acquisitionDate, inp.loanTermYears);
    ok(lt.lender === inp.lenderName && near(inp.loanAmountActual, r.debt.loanAmount) && inp.loanCovenants.dscr === inp.loanCovenants.dscrMin && lt.maturityDate === mat, `${n}: lender ${lt.lender}, $${inp.loanAmountActual.toLocaleString("en-US")}, ${inp.loanCovenants.dscr}x DSCR and maturity ${mat} are the model's`);
    const notice = a.critical_dates.find((c) => /extension notice/i.test(c.label))?.date;
    ok(notice === addDays(mat, -inp.extensionNoticeDays), `${n}: extension notice ${notice} = maturity − ${inp.extensionNoticeDays} days (the asset's notice period)`);
  }
  if (doc.doc_type === "rate_cap") {
    const cap = (inp.executedCaps ?? [])[0], fromDoc = DA.capFromDoc(doc, inp), r = underwrite(inp);
    const same = cap && ["holdYear", "provider", "rating", "strikePct", "effective", "termination", "notional", "premium", "index", "tradeDate"].every((k) => JSON.stringify(cap[k]) === JSON.stringify(fromDoc[k]));
    ok(same && cap.provider === inp.capProviders?.[1] && near(cap.strikePct + inp.spreadPct, inp.capStrikeRatesByYear[0], 0.005) && near(cap.premium, inp.capPremiumAmount) && near(cap.notional, r.debt.loanAmount), `${n}: the executed cap in the app is the document's (${cap?.provider}, ${cap?.strikePct}% strike, $${cap?.premium?.toLocaleString("en-US")} premium, notional = the loan)`);
    const flags = DA.capChecks(fromDoc, inp).filter((k) => k.severity !== "low");
    ok(flags.length === 0, `${n}: meets the loan's cap requirement${flags.length ? " — " + flags.map((k) => k.text).join("; ") : ""}`);
  }
  if (doc.doc_type === "appraisal") {
    const m = DA.appraisalMark(doc, inp, fund.valuations[deal.id] ?? {}, underwrite(inp));
    const bad = m.rows.filter((r) => r.differs);
    ok(bad.length === 0, `${n}: the ${m.quarter} mark in the app is this appraisal (value, source, appraiser, cap rate)${bad.length ? " — " + bad.map((r) => `${r.label}: ${r.appValue} / ${r.docValue}`).join("; ") : ""}`);
  }
  if (doc.doc_type === "ic_memo") {
    const tol = { money: 0.5, pct: 0.051, years: 0, number: 0.0051 };
    const off = DA.icVariance(inp.icApproved, inp, underwrite(j(R + "/lib/leaseHistory.js").inputsAtPurchase(inp))) /* 1.3.3.5.2.1: the IC approved the model at closing, before the leases recorded since */.filter((r) => !(Math.abs(r.diff) <= (r.key === "multiple" ? 0.0051 : tol[r.kind] ?? 0.5)));
    ok(off.length === 0, `${n}: the approved figures are the model's${off.length ? " — " + off.map((r) => `${r.label}: approved ${r.approved} / model ${r.current}`).join("; ") : ""}`);
    // 1.1.36: the memo lists the underwriting's capital projects, one line each, and their total.
    const html = fs.readFileSync(`${R}/docs/sample-deal-docs/deals/html/${n}.html`, "utf8");
    const lines = [...html.matchAll(/<p>Capital project (\d+): (.+?) \(([^()]+)\), \$([\d,]+)\.<\/p>/g)].map((m) => ({ project: m[2], type: m[3], budget: Number(m[4].replace(/,/g, "")) }));
    const cp = inp.capitalProjects ?? [];
    ok(cp.length > 0 && lines.length === cp.length && lines.every((l, i) => l.project === cp[i].project && l.type === cp[i].type && l.budget === Math.round(cp[i].budget)), `${n}: the memo's capital projects are the asset's, project by project (${lines.length} of ${cp.length})`);
    const tot = html.match(/The (\d+) capital projects total \$([\d,]+), the approved capex budget\./);
    ok(tot && Number(tot[1]) === cp.length && Number(tot[2].replace(/,/g, "")) === inp.capexBudget && lines.reduce((x, l) => x + l.budget, 0) === inp.capexBudget, `${n}: they total the Capex Budget (${tot?.[2]} / ${inp.capexBudget})`);
    ok(fs.readFileSync(`${R}/public/sample-docs/deals/${n}.pdf`).equals(fs.readFileSync(`${R}/docs/sample-deal-docs/deals/${n}.pdf`)) && require(R + "/lib/sampleDocChanges.json")["19"].includes(`${n}.pdf`), `${n}: the copy the app loads is this one, and the load replaces the earlier copy (sample data version 19)`);
  }
  if (doc.doc_type === "closing_acq") {
    const ab = inp.actualBasis, cc = Object.values(inp.closingCosts).reduce((s, x) => s + (Number(x) || 0), 0);
    ok(near(ab.equityFunded, inp.purchasePrice + cc - ab.loanProceeds - ab.sellerCredits - ab.prorations - ab.depositsTransferred), `${n}: cash from the buyer = price + closing costs − loan − credits − prorations − deposits`);
  }
  if (n === "airport-flex-insurance-owner") ok(String(v("holder")).startsWith(inp.lenderName), `${n}: the mortgagee is the asset's lender (${inp.lenderName})`);
}
ok((termsWithDocs.limits ?? []).length === docOf("model-fund-i-lpa").abstract.limits.length, `Model Fund I holds the LPA's ${termsWithDocs.limits?.length} investment limits`);

// 4. The copies the app uploads are these documents.
const man0 = JSON.parse(fs.readFileSync(R + "/public/sample-docs/manifest.json", "utf8"));
// The documents of the deals/ and dispositions/ sets (1.1.23 added documents from docs/sample-deal-docs/more to the same lists; they are checked in docs1123).
const man = { ...man0, deals: man0.deals.filter((d) => d.file.startsWith("deals/")), dispositions: man0.dispositions.filter((d) => d.file.startsWith("dispositions/")) };
ok(man.deals.length === names.length && man.deals.every((d) => fs.readFileSync(`${R}/public/sample-docs/${d.file}`).equals(fs.readFileSync(`${dir}/${d.name}.pdf`)) && fs.readFileSync(`${R}/public/sample-docs/${d.abstract}`).equals(fs.readFileSync(`${dir}/abstracts/${d.name}.json`))), `the ${man.deals.length} bundled PDFs and abstracts are the generated ones (copy_public.cjs)`);

// 5. GP partner agreements: the fund's GP parties are the agreements' terms.
{
  let gp = GP.EMPTY_GP_PARTNERS;
  const funds = { [SP.SAMPLE_FUND_NAME]: termsWithDocs };
  // Model Fund I's agreements; the joint venture's and separate account's are checked in ventures1127.test.cjs.
  const gpMan = man.gpAgreements.filter((a) => a.portfolio === SP.SAMPLE_FUND_NAME);
  for (const a of gpMan) {
    const abs = JSON.parse(fs.readFileSync(`${R}/public/sample-docs/${a.abstract}`, "utf8"));
    if (!gp.partners.some((p) => p.name === abs.partner_name)) gp = GP.addPartner(gp, abs.partner_name).gp;
    const r = GP.saveAgreement(gp, GP.agreementFromAbstract(abs, { gp, funds, deals: fund.deals, docId: "x" }));
    if (r.error) ok(false, `${a.file}: ${r.error}`); else gp = r.gp;
  }
  const applied = GP.applyAgreements(termsWithDocs, SP.SAMPLE_FUND_NAME, gp, { todayISO: AS_OF });
  const good = gpMan.every((a) => {
    const abs = JSON.parse(fs.readFileSync(`${R}/public/sample-docs/${a.abstract}`, "utf8"));
    const party = (applied.gpParties ?? []).find((p) => p.name === abs.partner_name);
    const t = party?.terms?.find((x) => x.effective === abs.effective_date);
    const deal = abs.deal ? dealOf(abs.deal) : null;
    return t && t.capitalPct === abs.capital_pct && t.gpSideSharePct === abs.promote_pct_of_gp_side && (abs.deal ? t.dealId === deal?.id : !t.dealId);
  });
  ok(good, `GP agreements: each partner's share of the GP capital and promote, its date and its asset are the agreement's (${gpMan.length} agreements)`);
}

// 5b. Legal entities: the documents name the entities the app holds.
{
  const ents = fund.termsPatch.entities ?? [];
  const company = (asset) => ents.find((x) => x.dealId === dealOf(asset)?.id)?.name;
  const fundEnt = ents.find((x) => x.role === "fund")?.name, gpEnt = ents.find((x) => x.role === "gp")?.name;
  ok(ents.length === 2 + fund.deals.length && fund.deals.every((d) => ents.filter((x) => x.dealId === d.id && x.role === "asset").length === 1), `Model Fund I holds its fund, GP and one property company per asset (${ents.length} entities)`);
  const fv = (n, k) => DA.docField(docOf(n).abstract, k)?.value;
  ok(fv("model-fund-i-lpa", "fund_name") === fundEnt && fv("model-fund-i-ppm", "fund_name") === fundEnt, `the LPA and PPM name the fund entity (${fundEnt})`);
  ok(fv("airport-flex-loi", "buyer") === company("Airport Flex Park") && fv("airport-flex-insurance-owner", "insured") === company("Airport Flex Park"), `the LOI's buyer and the owner's insurance certificate name the asset's property company (${company("Airport Flex Park")})`);
  const landlords = man.leases.map((l) => [l.asset, String(JSON.parse(fs.readFileSync(`${R}/public/sample-docs/${l.abstract}`, "utf8")).fields.find((f) => f.key === "landlord")?.value ?? "")]);
  const offL = landlords.filter(([asset, v]) => !v.startsWith(company(asset) ?? "\u0000"));
  ok(offL.length === 0, `each lease's landlord is its asset's property company${offL.length ? " — " + offL.map(([a, v]) => `${a}: ${v}`).join("; ") : ""}`);
  const gpText = man.gpAgreements.filter((a) => a.portfolio === SP.SAMPLE_FUND_NAME).map((a) => JSON.stringify(JSON.parse(fs.readFileSync(`${R}/public/sample-docs/${a.abstract}`, "utf8")).quotes));
  ok(gpText.every((t) => t.includes(gpEnt)), `the GP partner agreements are made with the fund's GP (${gpEnt})`);
}

// 5c. Property managers: every asset has one, in line with who the fund pays the property management fee to.
ok(fund.deals.every((d) => String(d.inputs.propertyManager ?? "").trim() && PMGR.pmFeeMismatch(d.inputs, termsWithDocs) === ""), "every asset has a property manager, and the firm agrees with the fund's property management fee payee");

// 6. Other sample sets name assets and units that exist.
{
  const namesInFund = new Set(fund.deals.map((d) => d.inputs.propertyName));
  const jobs = CON.parseJobs(parseCSV(SAMPLE_CONSTRUCTION_JOBS_CSV));
  const imp = CON.importConstruction(fund.deals, { jobs, invoices: CON.parseInvoices(parseCSV(SAMPLE_CONSTRUCTION_INVOICES_CSV)), asOf: SAMPLE_CONSTRUCTION_AS_OF, source: "sample" });
  const noUnit = jobs.filter((x) => x.unit && !dealOf(x.propertyName)?.inputs.units.some((u) => u.name === x.unit));
  ok(jobs.length > 0 && imp.unmatched.length === 0 && jobs.every((x) => namesInFund.has(x.propertyName)) && noUnit.length === 0, `construction jobs: every job is on a Model Fund I asset and a unit of it (${jobs.length} jobs${noUnit.length ? "; no such unit: " + noUnit.map((x) => x.code).join(", ") : ""})`);
  const known = (d) => new Set([...d.inputs.units.map((u) => u.tenantName), ...(d.inputs.leasing?.prospects ?? []).map((q) => q.tenant)].filter(Boolean));
  const strangers = jobs.filter((x) => x.tenant && !known(dealOf(x.propertyName)).has(x.tenant));
  ok(strangers.length === 0, `construction jobs: every tenant named is on its asset's rent roll or a leasing prospect${strangers.length ? " — " + strangers.map((x) => `${x.code} ${x.tenant}`).join("; ") : ""}`);
  const pr = fund.deals.flatMap((d) => (d.inputs.leasing?.prospects ?? []).map((p) => ({ p, d })));
  ok(pr.length > 0 && pr.every(({ p, d }) => !p.unitId || d.inputs.units.some((u) => u.id === p.unitId)), `leasing prospects: each is for a unit of its asset (${pr.length} prospects)`);
  ok(fund.deals.every((d) => d.inputs.businessPlan), "every asset has its business plan");
  const pl = samplePipelineDeals(AS_OF, { targetFund: SP.SAMPLE_FUND_NAME });
  ok(pl.length > 0 && pl.every((r) => !namesInFund.has(r.name ?? r.propertyName)), `pipeline deals are not assets already in the fund (${pl.length} deals)`);
}

// 7. Leases: each is for a tenant on its asset's rent roll, and ties to that unit.
const leaseDir = R + "/docs/sample-leases";
const leaseIndex = JSON.parse(fs.readFileSync(leaseDir + "/index.json", "utf8")).filter((l) => l.fund);
const leaseAbsOf = (l) => JSON.parse(fs.readFileSync(`${leaseDir}/abstracts/${l.files[0].replace(/\.pdf$/, "")}.json`, "utf8"));
const leaseRows = []; // as the app holds them (lease_documents rows)
ok(leaseIndex.length === fund.deals.length && man.leases.length === leaseIndex.length, `one lease per Model Fund I asset (${leaseIndex.length})`);
for (const l of leaseIndex) {
  const d = dealOf(l.asset), abs = leaseAbsOf(l), u = d?.inputs.units.find((x) => x.tenantName === l.tenant);
  if (!u) { ok(false, `${l.tenant} is not on ${l.asset}'s rent roll`); continue; }
  leaseRows.push({ id: `L-${d.id}`, deal_id: d.id, tenant: l.tenant, abstract: abs });
  const rows = LA.compareWithUnit(abs, u, d.inputs), key = LA.leaseMismatches(abs, u, d.inputs);
  const other = rows.filter((r) => r.differs); // 1.1.21: rent steps included
  ok(key.length === 0 && other.length === 0, `${l.files[0].replace(/\.pdf$/, "")}: ${l.tenant}, unit ${u.name}: ${rows.length - 1} lease terms, all as on the rent roll (tenant, SF, type, start, end, rent, escalation, deposit, options…)${other.length ? " — " + other.map((r) => `${r.label}: unit ${JSON.stringify(r.unitValue)} / lease ${JSON.stringify(r.abstractValue)}`).join("; ") : ""}`);
  // 1.1.21: the lease's rent schedule is on the unit (the model pays the step in force); it must also agree with the unit's rent, escalation and end.
  const steps = LA.abstractUnitValues(abs, d.inputs).values.rentSteps ?? [], now = LA.stepOn(steps, d.inputs.acquisitionDate);
  const growth = steps.slice(1).every((x, i) => Math.abs((x.rentPSF / steps[i].rentPSF - 1) * 100 - u.annualEscalationPct) <= 0.06);
  ok(JSON.stringify(u.rentSteps) === JSON.stringify(steps) && now && near(now.rentPSF, u.currentRentPSF, 0.005) && growth && steps.at(-1).end === u.leaseEnd, `${l.tenant}: the unit holds the lease's rent schedule, which gives the unit's rent on the acquisition date ($${u.currentRentPSF}/SF), grows at the unit's ${u.annualEscalationPct}% and ends on the unit's lease end`);
  ok(fs.readFileSync(`${R}/public/sample-docs/leases/${l.files[0]}`).equals(fs.readFileSync(`${leaseDir}/${l.files[0]}`)) && abs.app.made_with === "Sample (fictional)" && abs.app.validated === false, `${l.tenant}: the bundled lease is the generated one, marked as a sample abstract`);
}

// 8. Documents about a tenant: the estoppel, the tenant's certificate and the CAM reconciliation.
{
  const est = names.map(docOf).find((x) => x.doc_type === "estoppel"), cert = names.map(docOf).find((x) => x.doc_type === "insurance_cert" && x.abstract.app.lease_tenant), cam = names.map(docOf).find((x) => x.doc_type === "cam");
  const lr = (doc, n) => leaseRows.find((x) => x.deal_id === dealOf(assetOf(n)).id && x.tenant === doc.abstract.app.lease_tenant);
  const el = lr(est, est.name), eu = dealOf(assetOf(est.name)).inputs.units.find((u) => u.tenantName === el?.tenant);
  const checks = el ? DA.estoppelChecks(est, el.abstract, eu) : [];
  const badE = checks.filter((r) => !r.ok);
  ok(el && checks.length >= 8 && badE.length === 0, `${est.name}: ${checks.length} statements, all as in the lease and on the rent roll${badE.length ? " — " + badE.map((r) => `${r.label}: ${r.estoppel} / ${r.lease}`).join("; ") : ""}`);
  const cl = lr(cert, cert.name);
  const gaps = cl ? DA.insuranceGaps(cert.abstract, { leaseAbs: cl.abstract, asOf: AS_OF }) : [{ text: "no lease" }];
  ok(gaps.length === 0 && DA.leaseInsuranceRequirements(cl.abstract), `${cert.name}: meets the lease's insurance requirements, nothing lapsed or expiring${gaps.length ? " — " + gaps.map((g) => g.text).join("; ") : ""}`);
  const camDeal = dealOf(assetOf(cam.name)), cc = DA.camCheck({ ...cam, deal_id: camDeal.id }, leaseRows);
  const onRoll = cam.abstract.tenants.every((t) => camDeal.inputs.units.some((u) => u.tenantName === t.tenant && near(t.share_pct, (u.squareFeet / camDeal.inputs.squareFootage) * 100, 0.006)));
  const withLease = cc.tenants.filter((t) => !t.noLease);
  ok(onRoll && withLease.length === 1 && withLease.every((t) => t.issues.length === 0 && near(t.diff, 0, 0.5)), `${cam.name}: every tenant billed is on the rent roll at its share of the building; the lease tenant is billed what its lease allows${withLease.some((t) => t.issues.length) ? " — " + withLease.flatMap((t) => t.issues).join("; ") : ""}`);
  const x = camDeal.inputs, opex = DA.docField(cam.abstract, "total_opex"), v = (k) => Number(String(DA.docField(cam.abstract, k).value).replace(/[$,]/g, ""));
  ok(opex && near(v("management_fee"), v("gross_revenue") * x.managementFeePct / 100, 0.5) && near(v("total_opex"), (x.realEstateTaxPSF + x.insurancePSF + x.utilitiesPSF + x.maintenancePSF + x.janitorialPSF) * x.squareFootage + v("management_fee"), 1), `${cam.name}: expenses are the model's $/SF lines and its ${x.managementFeePct}% management fee`);
}

// 9. Sales in progress: the fund holds each sale as its documents state it.
{
  const dispDir = R + "/docs/sample-deal-docs/dispositions";
  const TYPE = { bov: "bov", loi: "offer_letter", psa: "psa" };
  const files = fs.readdirSync(dispDir + "/abstracts").map((f) => f.replace(/\.json$/, "")).sort();
  ok(files.length === man.dispositions.length && man.dispositions.every((x) => fs.readFileSync(`${R}/public/sample-docs/${x.file}`).equals(fs.readFileSync(`${dispDir}/${x.name}.pdf`)) && fs.readFileSync(`${R}/public/sample-docs/${x.abstract}`).equals(fs.readFileSync(`${dispDir}/abstracts/${x.name}.json`))), `the ${files.length} bundled sale documents are the generated ones`);
  const sold = fund.deals.filter((d) => (d.inputs.dispositions ?? []).some((s) => s.closing || s.stage === "closed") || d.inputs.realizedSale);
  ok(sold.length === 0 && !man.dispositions.some((x) => /closing/.test(x.docType)), "Model Fund I holds no sold asset, and no sale document is a closing statement");
  for (const x of man.dispositions) {
    const d = dealOf(x.asset), sales = d?.inputs.dispositions ?? [], abs = JSON.parse(fs.readFileSync(`${dispDir}/abstracts/${x.name}.json`, "utf8"));
    const r = sales.length === 1 ? DISP.dispositionRows(d.inputs, { type: x.docType, saleId: sales[0].id }, abs) : { rows: [{ differs: true, label: `${sales.length} sales on the asset` }] };
    const diff = r.rows.filter((q) => q.differs && !q.info);
    ok(DISP.canReview(x.docType) && r.rows.length > 0 && diff.length === 0, `${x.name} (${x.docType}): ${r.rows.length} terms, all as on the sale in the app${diff.length ? " — " + diff.map((q) => `${q.label}: ${JSON.stringify(q.appValue)} / ${JSON.stringify(q.docValue)}`).join("; ") : ""}`);
    const seller = DA.docField(abs, "seller")?.value;
    if (seller) ok(seller === (fund.termsPatch.entities ?? []).find((e) => e.dealId === d.id)?.name, `${x.name}: the seller is the asset's property company (${seller})`);
  }
  const act = DS.activeSales(fund.deals);
  ok(act.length === 3 && act.filter((a) => a.sale.stage === "contract").length === 1 && act.filter((a) => a.sale.stage === "offers").length === 2, "three sales in progress: one under contract, two with offers");
  for (const d of fund.deals.filter((q) => (q.inputs.dispositions ?? []).length)) {
    const s = d.inputs.dispositions[0], bov = s.bovs[0], mk = fund.valuations[d.id] ?? {}, q = Object.keys(mk).sort().pop(), r = underwrite(d.inputs);
    const basis = q ? mk[q].value : null;
    ok(bov && (basis ? near(bov.price, basis) : bov.price > d.inputs.purchasePrice && near(bov.capPct, (r.annualCashFlows[0].noi / bov.price) * 100, 0.006)), `${d.inputs.propertyName}: the broker's value ($${bov?.price?.toLocaleString("en-US")}) is ${basis ? `the asset's ${q} mark` : "the model's year-1 NOI at the stated cap rate"}`);
  }
}

// 10. The sample property-accounting exports (docs/sample-yardi) are the fund's units and rents.
{
  const Y = R + "/docs/sample-yardi";
  e = ""; try { execFileSync("node", [R + "/scripts/sample-yardi/generate.cjs", "--check"], { stdio: "pipe" }); } catch (err) { e = String(err.stderr || err.message).trim().split("\n")[0]; }
  ok(!e, `the sample Yardi files are what the generator writes from the fund today${e ? ": " + e : ""}`);
  const exp = JSON.parse(fs.readFileSync(Y + "/expected.json", "utf8"));
  ok(exp.properties.length === fund.deals.length && exp.properties.every((p, i) => p.name === fund.deals[i].inputs.propertyName), "its properties are the fund's nine assets, in order");
  const codeOf = Object.fromEntries(exp.properties.map((p, i) => [p.code, fund.deals[i]]));
  const rowsOf = (file) => { const rows = parseCSV(fs.readFileSync(`${Y}/${file}`, "utf8")); const h = rows.findIndex((r) => r.some((c) => /^property/i.test(String(c)))); return { head: rows[h].map((c) => String(c).toLowerCase()), body: rows.slice(h + 1).filter((r) => r.length > 3) }; };
  let n = 0; const off = [];
  for (const file of ["aged-receivables-2026-08.csv", "aged-receivables-2026-09.csv", "aged-receivables-2026-10.csv", "tenant-ledger.csv"]) {
    const { head, body } = rowsOf(file);
    const col = (re) => head.findIndex((c) => re.test(c));
    const ip = col(/^property( code)?$/), iu = col(/^unit/), it = col(/tenant name|^tenant$|resident/);
    for (const r of body) {
      const d = codeOf[r[ip]]; if (!d) continue;
      n++;
      const ic = col(/tenant code/), code = ic >= 0 ? String(r[ic]) : "";
      // The unit: its own column, else the tenant code (t + property number + unit position).
      const u = iu >= 0 ? d.inputs.units.find((x) => x.name === r[iu]) : d.inputs.units[Number(code.slice(-3)) - 1];
      const monthly = u ? Math.round((u.currentRentPSF * u.squareFeet / 12) * 100) / 100 : NaN;
      const idesc = col(/^description$/), iamt = col(/^amount$/);
      const rentOff = idesc >= 0 && r[idesc] === "Base rent" && !near(Number(r[iamt]), monthly, 0.005);
      if (!u || (it >= 0 && r[it] && u.tenantName !== r[it]) || rentOff) off.push(`${file}: ${r[ip]} ${iu >= 0 ? r[iu] : code} ${it >= 0 ? r[it] : ""}${rentOff ? ` rent ${r[iamt]} vs ${monthly}` : ""}`);
    }
  }
  ok(n > 0 && off.length === 0, `aged receivables and tenant ledger: every row is a unit of the fund with its tenant, and each rent charge is that unit's monthly rent (${n} rows${off.length ? "; not in the fund: " + off.slice(0, 4).join("; ") : ""})`);
  const amts = exp.scenarios.every((sc) => { const d = dealOf(sc.asset), u = d?.inputs.units.find((x) => x.name === sc.unit); return u && u.leaseStatus === "occupied"; });
  ok(amts, "each delinquency scenario is an occupied unit of the fund");
  // 1.1.37: Rent Delinquency. The sample MRI and AppFolio reports are the Yardi report's rows in another layout, so all three read to the same figures; and the tab's figures are the ones the other screens show.
  {
    const DQ = j(R + "/lib/delinquency.js"), RDQ = j(R + "/lib/rentDelinquency.js"), AGED = j(R + "/lib/agedRent.js");
    const ds = bare.deals.map((d) => ({ id: d.id, inputs: d.inputs }));
    const read = (file) => { const p = DQ.parseAgedReport(parseCSV(fs.readFileSync(`${R}/docs/${file}`, "utf8"))); return { rows: p.rows, tab: RDQ.delinquencyTab("F", { mapping: DQ.suggestMapping(p.rows, ds, {}), months: { [p.asOf]: { rows: p.rows } } }, ds) }; };
    const y = read("sample-yardi/aged-receivables-2026-10.csv"), m = read("sample-mri/aged-delinquency-2026-10.csv"), a = read("sample-appfolio/aged-receivables-2026-10.csv");
    ok([m, a].every((x) => near(x.tab.totals.pastDue, y.tab.totals.pastDue, 0.011) && near(x.tab.totals.late60, y.tab.totals.late60, 0.011) && near(x.tab.totals.net, y.tab.totals.net, 0.011) && x.tab.totals.tenants === y.tab.totals.tenants && x.tab.unmapped.length === 0), `the sample MRI and AppFolio reports read to the Yardi report's figures (past due ${y.tab.totals.pastDue}, 61+ days ${y.tab.totals.late60}, ${y.tab.totals.tenants} tenants)`);
    ok(near(y.tab.totals.pastDue, exp.months["2026-10-31"].total - y.rows.reduce((t, r) => t + r.current + r.prepay, 0), 0.011), "and that past due is the file's total less current charges and prepayments");
    const dq = fund.credit.delinquency, t = RDQ.delinquencyTab("Model Fund I", dq, fund.deals), ar = AGED.agedRent(dq, fund.deals), ag = DQ.aggregate(dq.months[t.asOf], dq.mapping, fund.deals);
    ok(near(t.totals.pastDue, ar.fund.pastDue, 0.011) && near(t.totals.pastDue, ag.fund.delinquent, 0.011) && near(t.totals.net, ar.fund.net, 0.011) && near(t.totals.late60, ar.late60.amount, 0.011) && near(t.totals.change, ar.fund.change, 0.011), `Rent Delinquency, the Risk Report's Aged Rent and the Portfolio Return card show one past due (${t.totals.pastDue}), net, 61+ days and change`);
    ok(near(t.byCharge.reduce((x, c) => x + c.pastDue, 0), t.totals.pastDue, 0.011) && near(t.byManager.reduce((x, c) => x + c.pastDue, 0), t.totals.pastDue, 0.011) && near(fund.deals.reduce((x, d) => x + RDQ.assetLine(dq, fund.deals, d.id).pastDue, 0), t.totals.pastDue, 0.011), "its charges, its property managers and the Rent Roll's lines each add up to that past due");
    const top = t.tenants.find((x) => (x.byCharge.cam ?? 0) > 0), rent = top.monthlyRent;
    ok(top && near(top.byCharge.cam, 2 * Math.round(0.15 * rent), 0.011) && near(top.byCharge.late, Math.round(0.05 * top.byCharge.rent), 1.01), `the sample CAM and late fee are that tenant's own: 15% of its rent for two months and 5% of its rent past due (${top.byCharge.cam}, ${top.byCharge.late})`);
  }
  const cash = parseCSV(fs.readFileSync(Y + "/cash-balances-2026-09.csv", "utf8")).filter((r) => r[1] && r[0] !== "Property Code" && r[0] !== "Total");
  ok(cash.length > 0 && cash.every((r) => dealOf(r[1])), `cash balances: every property is an asset of the fund (${cash.length} rows)`);
  // 1.1.33 (findings C1, C2): the income statement and cash files are the app's own figures, row by row.
  {
    const BP = j(R + "/lib/businessPlan.js"), PL = j(R + "/lib/samplePlans.js"), DIST = j(R + "/lib/distributions.js");
    const parsed = BP.parseIncomeStatement(parseCSV(fs.readFileSync(Y + "/income-statement-2026.csv", "utf8")));
    const planned = PL.addSamplePlans(fund.deals, { todayISO: AS_OF });
    const offIS = []; let nIS = 0;
    for (const d of fund.deals.filter((x) => x.inputs.acquisitionDate <= AS_OF)) {
      const app = (planned.updates?.[d.id]?.businessPlan ?? d.inputs.businessPlan)?.actuals ?? {};
      const file = Object.values(parsed.properties).find((x) => x.name === d.inputs.propertyName)?.months ?? {};
      if (Object.keys(app).sort().join() !== Object.keys(file).sort().join()) offIS.push(`${d.inputs.propertyName}: months ${Object.keys(file).length} in the file, ${Object.keys(app).length} in the app`);
      for (const m of Object.keys(app)) { nIS++; for (const k of ["rent", "recoveries", "vacancy", "taxes", "insurance", "utilities", "repairs", "management", "otherOpex", "noi"]) if (!near(file[m]?.[k], app[m][k], 0.005)) { offIS.push(`${d.inputs.propertyName} ${m} ${k}: file ${file[m]?.[k]}, app ${app[m][k]}`); break; } }
    }
    ok(nIS > 20 && offIS.length === 0 && parsed.warnings.length === 0, `income statement file: every month of every asset is the app's sample actual, line by line (${nIS} months${offIS.length ? "; " + offIS.slice(0, 3).join("; ") : ""})`);
    const terms = { ...DEFAULT_FUND_TERMS, ...sampleFundTermsPatch({}), name: "Model Fund I" };
    const snaps = fund.deals.map((d) => SP.snapshotDeal(d.inputs, d.id));
    const rep = DIST.parseCashReport(parseCSV(fs.readFileSync(Y + "/cash-balances-2026-09.csv", "utf8")), snaps);
    const heldQ = snaps.map((d) => DIST.assetDistributable(d, terms, "2026-09-30")).filter((a) => a.status === "held");
    const offC = heldQ.filter((a) => !near(rep.rows.find((r) => r.dealId === a.id)?.balance, Math.round(a.projected * 100) / 100, 0.005)).map((a) => a.name);
    ok(rep.unmatched.length === 0 && rep.rows.length === heldQ.length && heldQ.length > 0 && offC.length === 0, `cash balances file: one row per asset held at 9/30/2026, each the app's projected cash (${rep.rows.length} rows${offC.length ? "; off: " + offC.join(", ") : ""})`);
    const codes = new Set(parseCSV(fs.readFileSync(Y + "/income-statement-2026.csv", "utf8")).map((r) => r[0]).filter((c) => /^mf1-/.test(c)));
    ok(cash.every((r) => codes.has(r[0]) || !fund.deals.find((d) => d.inputs.propertyName === r[1] && d.inputs.acquisitionDate <= "2026-10-31")), "and the cash file uses the same property codes as the income statement");
  }
}

// 11. The automatic load on a firm's saved data (app/page.jsx syncSampleData): the same result, and nothing of the user's is touched.
{
  const T = j(R + "/lib/sampleDocTerms.js"), SD = j(R + "/lib/sampleDocs.js"), CH = require(R + "/lib/sampleDocChanges.json");
  // A fund saved before 1.1.13 (no document terms) comes out as the fund the app builds.
  const RX = j(R + "/lib/sampleResearch.js");
  const SL = j(R + "/lib/sampleLoans.js"); // 1.2.5: and the recourse terms of the loans with no loan agreement, as the load adds them (after the document terms)
  const SVM = j(R + "/lib/sampleValueMethod.js"); // 1.2.11: and the valuation method, which the load adds last (version 28)
  const SRF = j(R + "/lib/sampleRefinance.js"); // 1.2.21: and the planned refinance (version 32), worked out from the asset as it then is
  const before28 = (inp) => { const x = { ...inp }; delete x.valueMethod; delete x.refinance; return x; };
  const SPL = j(R + "/lib/samplePlans.js"), SRFR = j(R + "/lib/sampleRefresh.js");
  const SSL = j(R + "/lib/sampleSales.js"); // 1.3.3.5.2 (S8): and the withdrawn sale, which the load adds last, from the asset's own valuation and price
  const upgraded = bare.deals.map((d) => SRF.withSampleRefinance(SVM.withSampleValueMethod({ ...d, inputs: RX.withSampleResearchExtra(T.withSampleSaleComps(SL.withSampleRecourse(T.withSampleSale(T.applySampleDocTerms(before28(d.inputs), d.id, { keepExisting: true }), d.id), d.id)), d.id, { valuations: fund.valuations }) }))).map((d) => ({ ...d, inputs: SSL.withSampleWithdrawnSale(d.inputs, d.id, { valuations: fund.valuations }) }))
    // 1.3.3.5.2.1 (R14, version 36): last, the sample plan and its sample actuals made again on the finished asset, as the load's step does.
    .map((d) => { const inp = d.inputs; if (!inp.businessPlan || !inp.acquisitionDate || inp.acquisitionDate > AS_OF) return d; const fresh = SPL.sampleFundPlanFor(inp, d.id, { todayISO: AS_OF }); return { ...d, inputs: SRFR.refreshSampleActuals(SRFR.refreshSamplePlan(inp, fresh), fresh) }; });
  const byId = (xs) => [...(xs ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1)); // the order research items were added in does not matter
  const strip = (inp) => JSON.stringify({ ...inp, research: byId(inp.research), propertyManager: undefined, propertyManagementFirm: undefined }).replace(/mtm-[a-z0-9]+-/g, "mtm-"); // unit ids are made afresh on every build
  ok(upgraded.every((d, i) => strip(d.inputs) === strip(fund.deals[i].inputs)), "a fund saved before 1.1.13 gets exactly the document terms, lease terms and sales the app's own fund holds");
  // What the user entered is kept.
  const d3 = bare.deals.find((d) => d.inputs.propertyName === "Harbor Light Industrial");
  const mine = { ...d3.inputs, units: d3.inputs.units.map((u) => (u.tenantName === "Copper Canyon Tile & Stone" ? { ...u, leaseStart: "2021-01-01" } : u)), dispositions: [{ ...T.sampleSale(d3.id), id: "user-sale", startedFrom: "Sample sale (fictional)", bovs: [{ id: "b", broker: "My Broker", price: 1 }], offers: [] }] };
  const kept = T.withSampleSale(T.applySampleDocTerms(mine, d3.id, { keepExisting: true }), d3.id);
  ok(kept.units.find((u) => u.tenantName === "Copper Canyon Tile & Stone").leaseStart === "2021-01-01" && kept.dispositions.length === 1 && kept.dispositions[0].bovs[0].broker === "My Broker", "a lease start the user entered and a sale the user has worked on are left as they are");
  const empty = { ...d3.inputs, dispositions: [{ id: "live-id", startedFrom: "Sample sale (fictional)", stage: "marketing", bovs: [], offers: [], contract: { psaDate: "" }, closing: null, createdAt: "2026-11-25T00:00:00.000Z" }] };
  const filled = T.withSampleSale(empty, d3.id).dispositions;
  ok(filled.length === 1 && filled[0].id === "live-id" && filled[0].bovs.length === 1 && filled[0].offers.length === 1 && filled[0].stage === "offers", "an earlier, still-empty sample sale keeps its id (its documents stay attached) and takes the documented BOV and offer");
  // Earlier sample documents are found only by their old file names, on sample assets.
  const row = (id, deal, name, extra = {}) => ({ id, deal_id: deal, fund_name: "Model Fund I", title: name, files: [{ name }], abstract: { app: { made_with: "Sample (fictional)" } }, ...extra });
  const docs = [row("a", "sample-deal-2", "route9-closing-disp.pdf", { title: "[sale:s1] Closing statement: route9-closing-disp.pdf" }), row("b", "sample-deal-2", "route9-bov.pdf", { title: "[sale:s1] BOV: route9-bov.pdf" }),
    row("c", "sample-deal-2", "my-offer.pdf", { title: "[sale:s1] LOI / offer letter: my-offer.pdf" }), row("d", "deal-7", "route9-bov.pdf", { title: "[sale:s9] BOV: route9-bov.pdf" }),
    row("e", "sample-deal-2", "route9-psa.pdf", { title: "[sale:s1] P&S: route9-psa.pdf", abstract: { app: { made_with: "CREparser Deal Review" } } }), row("f", "sample-deal-1", "airport-flex-estoppel-desert-aero.pdf")];
  ok(SD.supersededSampleSaleDocs(docs, CH).map((d) => d.id).join() === "a,b" && SD.supersededSampleDocs(docs, CH).map((d) => d.id).join() === "f" && SD.supersededSampleSaleDocs(docs, CH, { fromVersion: 3 }).length === 0, "earlier sale documents and the earlier estoppel are replaced; a user's own file, another asset's file and a document with a non-sample abstract are not");
  const ls = [{ id: "1", deal_id: "sample-deal-1", files: [{ name: "02-airport-flex-park-desert-aero.pdf" }] }, { id: "2", deal_id: "sample-deal-3", files: [{ name: "04-harbor-light-portside-marine.pdf" }, { name: "04a-harbor-light-portside-marine-first-amendment.pdf" }] },
    { id: "3", deal_id: "sample-deal-1", files: [{ name: "my-lease.pdf" }] }, { id: "4", deal_id: "deal-7", files: [{ name: "05-ridgeway-lone-star-hvac.pdf" }] }, { id: "5", deal_id: "sample-deal-4", files: [{ name: "05-ridgeway-lone-star-hvac.pdf" }] },
    { id: "6", deal_id: "sample-deal-1", files: [{ name: "02-airport-flex-park-blue-mesa-fulfillment.pdf" }] }];
  ok(SD.supersededSampleLeases(ls, CH, { withCreditDocs: new Set(["5"]) }).map((l) => l.id).join() === "1,2", "earlier sample leases are replaced; a user's lease, a lease on another asset, a lease with tenant credit documents and the current sample lease are kept");
  const current = new Set([...man.deals, ...man.dispositions].map((x) => x.file.split("/").pop()).concat(man.leases.flatMap((l) => l.files.map((f) => f.split("/").pop()))));
  const listed = new Set([...CH["3"], ...CH.sales["3"], ...CH.leases["3"]]);
  // The previous release's manifest, frozen as a fixture (a test must not depend on git history: CI checks out one commit).
  const was = require(R + "/tests/fixtures/sample-manifest-1.1.12.json"); const wasNames = [...was.deals, ...was.dispositions].map((x) => x.file.split("/").pop()).concat(was.leases.flatMap((l) => l.files.map((f) => f.split("/").pop())));
  const unlisted = wasNames.filter((n) => !current.has(n) && !listed.has(n));
  ok(unlisted.length === 0, `every sample file of the previous release that is no longer loaded is on the replace list${unlisted.length ? " — missing: " + unlisted.join(", ") : ""}`);
}

// 12. 1.1.16: price per SF, break-even occupancy and the comps of a sale are the fund's own figures.
{
  const M = j(R + "/lib/assetMetrics.js"), DC = j(R + "/lib/dispositionCandidates.js"), DS = j(R + "/lib/dispositions.js"), C = j(R + "/lib/calculations.js");
  const fj = require(R + "/scripts/sample-deal-docs/fund.json");
  const offBasis = fund.deals.filter((d) => { const a = fj.assets.find((x) => x.id === d.id); return !a || Math.abs(M.allInBasis(d.inputs) - a.model.totalCost) > 0.5 || M.assetSF(d.inputs) !== a.sf; }).map((d) => d.id);
  ok(offBasis.length === 0, `all-in basis and SF: the app's figures are the ones the sample documents were written from (fund.json)${offBasis.length ? ": " + offBasis.join(", ") : ""}`);
  const offPsf = fund.deals.filter((d) => { const a = fj.assets.find((x) => x.id === d.id); const m = DC.candidateMetrics(d.inputs, fund.valuations[d.id], AS_OF); const mk = Object.entries(a.marks ?? {}).sort().at(-1); return Math.abs(m.basisPSF - a.model.totalCost / a.sf) > 1e-6 || (mk ? Math.abs(m.valuePSF - mk[1].value / a.sf) > 1e-6 : m.valuePSF != null); }).map((d) => d.id);
  ok(offPsf.length === 0, `value per SF and basis per SF (Disposition Candidates) = the latest mark and the total cost over the asset's SF${offPsf.length ? ": " + offPsf.join(", ") : ""}`);
  const offBe = fund.deals.filter((d) => { const u = C.underwrite(d.inputs), b = M.breakEvenOccupancy(d.inputs, { year: 1 }), y = u.annualCashFlows[0]; return !b || Math.abs(b.debtService - u.debt.annualDebtService) > 1 || Math.abs(b.breakEvenPct - ((y.operatingExpenses + y.debtService) / y.grossRevenue) * 100) > 1e-9 || Math.abs(b.cushionPts - (b.occupancyPct - b.breakEvenPct)) > 1e-9; }).map((d) => d.id);
  ok(offBe.length === 0, `break-even occupancy: built from the model's own year (operating expenses, the loan's debt service, potential gross income)${offBe.length ? ": " + offBe.join(", ") : ""}`);
  const sales = fund.deals.flatMap((d) => (d.inputs.dispositions ?? []).map((s) => ({ d, s })));
  const offComps = sales.filter(({ d, s }) => { const acq = d.inputs.salesComps?.comps ?? [], dc = M.saleCompsOf(s)?.comps ?? []; return !acq.length || dc.length !== acq.length || dc.some((c, i) => c.name !== acq[i].name || c.price !== acq[i].price || c.sf !== acq[i].sf || c.capRate !== acq[i].capRate || c.saleDate !== acq[i].saleDate || c.id === acq[i].id); }).map(({ d }) => d.id);
  // 1.3.3.5.2 (S8): four sales, not three: Model Fund I also holds one withdrawn sale (lib/sampleSales.js), so that "Include closed and withdrawn" has something to show. The comps rule is the same for it.
  const withdrawn = sales.filter(({ s }) => s.stage === "withdrawn");
  ok(sales.length === 4 && withdrawn.length === 1 && offComps.length === 0, `each of the four sample sales (three in progress, one withdrawn) has its own comps, copied from that asset's acquisition comps${offComps.length ? ": " + offComps.join(", ") : ""}`);
  ok(withdrawn.length === 1 && withdrawn[0].s.offers.length === 1 && withdrawn[0].s.offers[0].price === withdrawn[0].d.inputs.purchasePrice && withdrawn[0].d.inputs.dispositions.length === 1, "the withdrawn sample sale has one offer, at the price paid for the asset, on an asset with no other sale");
  const offView = sales.filter(({ d, s }) => { const v = M.saleCompsView(d.inputs, s, { todayISO: AS_OF }); const offers = DS.offersCompared(d.inputs, s, { todayISO: AS_OF }); const sel = offers.find((o) => o.selected); const row = v.rows.find((r) => r.key.startsWith("offer:")); const bov = v.rows.find((r) => r.key.startsWith("bov:")); return !bov || bov.price !== s.bovs[0].price || (sel ? !row || row.price !== sel.price || Math.abs(row.psf - sel.psf) > 1e-9 || Math.abs(row.capPct - sel.capPct) > 1e-9 : !!row) || Math.abs(v.rows[0].price - v.avgPsf * v.sf) > 1e-6; }).map(({ d }) => d.id);
  ok(offView.length === 0, `the comps section's broker opinion, asking price and selected offer are the sale's own, with the same $/SF and cap rate as the Offers view${offView.length ? ": " + offView.join(", ") : ""}`);
}

// 13. 1.1.17: the building and site facts, the SNDA statuses and their documents.
{
  const AF = j(R + "/lib/assetFacts.js"), SN = j(R + "/lib/snda.js");
  const fj = require(R + "/scripts/sample-deal-docs/fund.json");
  const off = fund.deals.filter((d) => { const a = fj.assets.find((x) => x.id === d.id); return !a || JSON.stringify(a.building) !== JSON.stringify(d.inputs.building) || JSON.stringify(a.site) !== JSON.stringify(d.inputs.site) || a.sndaRule !== (d.inputs.loanTerms?.sndaRule ?? "none") || a.units.some((u, k) => JSON.stringify(u.snda ?? null) !== JSON.stringify(d.inputs.units[k].snda ?? null)); }).map((d) => d.id);
  ok(off.length === 0, `building facts, site facts and SNDA statuses: the generators' file holds exactly what the fund holds${off.length ? ": " + off.join(", ") : ""}`);
  const dir = R + "/docs/sample-deal-docs/asset-facts";
  const index = JSON.parse(fs.readFileSync(dir + "/index.json", "utf8"));
  const bad = [];
  for (const x of index) {
    const a = JSON.parse(fs.readFileSync(`${dir}/abstracts/${x.name}.json`, "utf8")), d = fund.deals.find((z) => z.id === x.dealId);
    const pub = R + "/public/sample-docs/asset-facts/" + x.name + ".json";
    if (!fs.existsSync(`${dir}/${x.file}`) || !fs.existsSync(pub) || fs.readFileSync(pub, "utf8") !== fs.readFileSync(`${dir}/abstracts/${x.name}.json`, "utf8")) bad.push(x.name + " (files)");
    const html = fs.readFileSync(`${dir}/html/${x.name}.html`, "utf8");
    if (Object.values(a.quotes ?? {}).some((q) => !html.includes(String(q).replace(/ \((p\.1|§[\d.]+)\)$/, "")))) bad.push(x.name + " (a quote is not in the document)");
    if (x.kind === "snda") { if (SN.sndaDocRows(a, d.inputs).some((r) => r.ok === false) || !html.includes(`$${Number(a.loan_amount).toLocaleString("en-US")}`)) bad.push(x.name); }
    else if (AF.factDocRows(a, d.inputs).some((r) => r.differs || r.now == null)) bad.push(x.name);
  }
  ok(index.length === 16 && bad.length === 0, `the 16 asset documents and SNDAs: every stated fact is the fund's, every quote is in its document, and the copies the app uploads are current${bad.length ? ": " + bad.join(", ") : ""}`);
  const unitsWithDoc = index.filter((x) => x.kind === "snda").map((x) => `${x.dealId}|${x.unit}`).sort().join();
  const signedUnits = fund.deals.flatMap((d) => d.inputs.units.filter((u) => u.snda?.status === "signed").map((u) => `${d.id}|${u.name}`)).sort().join();
  ok(unitsWithDoc === signedUnits, "every lease marked signed has its SNDA document, and no SNDA document is for a lease not marked signed");
}

// 14. 1.1.19: who is paid each asset's property management fee agrees from the asset to the fund to the firm.
{
  const G = j(R + "/lib/gpEconomics.js"), FE = j(R + "/lib/firmEconomics.js"), C = j(R + "/lib/calculations.js"), PMG = j(R + "/lib/propertyManager.js");
  const SP2 = j(R + "/lib/samplePortfolio.js"), FT = j(R + "/lib/fundTerms.js");
  const t = { ...FT.DEFAULT_FUND_TERMS, ...SP2.SAMPLE_FUND_FEE_TERMS, ...fund.termsPatch, name: "Model Fund I", targetEquity: SP2.SAMPLE_FUND_COMMITMENTS };
  const g = G.fundGpEconomics("Model Fund I", fund.deals.map((d) => SP2.snapshotDeal(d.inputs, d.id)), t, { todayISO: AS_OF });
  const offAsset = fund.deals.filter((d) => { const a = g.assets.find((x) => x.id === d.id); const u = C.underwrite(d.inputs); const pm = u.annualCashFlows.reduce((s2, y) => s2 + Math.max(0, y.managementFee ?? 0), 0); return !a || Math.abs(a.pm - pm) > 1 || a.pmPayee !== (PMG.pmFirmOf(d.inputs).type === "third" ? "third" : "sponsor") || a.pmThird !== 0; }).map((d) => d.id);
  ok(offAsset.length === 0, `each asset's property management fee is its model's, and it is paid to the firm its asset setup names (all nine: this firm)${offAsset.length ? ": " + offAsset.join(", ") : ""}`);
  const sumPm = g.assets.reduce((s2, a) => s2 + a.pm, 0), fe = FE.firmEconomics([g]);
  ok(Math.abs(g.fees.pm - sumPm) < 1 && Math.abs(g.parties.sponsor.feesByType.pm - sumPm) < 1 && g.parties.third.fees === 0 && Math.abs(fe.feesByType.find((x) => x.key === "pm").life - sumPm) < 1 && Math.abs(fe.totals.fees - g.fees.total) < 1, "asset to fund to firm: the nine assets' fees are the fund's property management fee, the sponsor's, and the firm's in Total Economics");
}

// 1.1.27: the sample joint venture's and separate account's documents say
// what the two portfolios hold (the full checks are in ventures1127.test.cjs;
// here every abstract is read through the app's compare functions, with no
// exceptions list).
{
  const V = j(R + "/lib/sampleVentures.js"), AF = j(R + "/lib/assetFacts.js"), { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
  const v = V.buildSampleVentures({ baseInputs: DEFAULT_INPUTS, todayISO: V.SAMPLE_VENTURE_AS_OF });
  const at = (name) => v.deals.find((d) => d.inputs.propertyName === name), read = (m) => JSON.parse(fs.readFileSync(`${R}/public/sample-docs/${m.abstract}`, "utf8"));
  const ven = (list) => list.filter((m) => m.file.startsWith("ventures/")), off = [];
  const man = JSON.parse(fs.readFileSync(`${R}/public/sample-docs/manifest.json`, "utf8")); // the whole manifest (the one above is Model Fund I's)
  for (const m of ven(man.deals)) {
    const a = read(m), d = m.asset ? at(m.asset) : null;
    if (m.docType === "appraisal") { const r = DA.appraisalMark({ id: "x", title: m.title, abstract: a }, d.inputs, v.valuations[d.id]); if (!r || r.rows.some((x) => x.differs)) off.push(m.name); continue; }
    const rows = DA.compareDoc({ doc_type: m.docType, abstract: a }, { inputs: d?.inputs ?? {}, terms: v.funds[m.fund ?? d?.inputs.fundName] });
    if (!rows.length || rows.some((x) => x.differs)) off.push(`${m.name}: ${rows.filter((x) => x.differs).map((x) => x.docKey).join()}`);
  }
  for (const m of ven(man.dispositions).filter((x) => x.docType === "closing_disp")) { const r = DISP.dispositionRows(at(m.asset).inputs, { saleId: m.saleId, offerId: null, type: m.docType }, read(m)); if (!r.rows.length || r.rows.some((x) => x.differs)) off.push(m.name); }
  for (const m of ven(man.assetFacts)) { const rs = AF.factDocRows(read(m), at(m.asset).inputs); if (!rs.length || rs.some((x) => x.differs || x.now == null)) off.push(m.name); }
  for (const m of ven(man.gpAgreements)) { const a = read(m), d = GP.agreementFromAbstract(a, { gp: v.gp, funds: v.funds, deals: v.deals }), have = v.gp.agreements.find((x) => x.partnerId === d.partnerId && x.portfolio === d.portfolio); if (!have || Number(d.capitalPct) !== have.capitalPct || Number(d.gpSideSharePct) !== have.gpSideSharePct || d.effective !== have.effective) off.push(m.file); }
  const n = ven(man.deals).length + ven(man.dispositions).length + ven(man.assetFacts).length + ven(man.gpAgreements).length;
  ok(n === 13 && off.length === 0, `the joint venture's and separate account's ${n} documents state what the two portfolios hold${off.length ? " — " + off.join("; ") : ""}`);
}

// 1.1.28: the two portfolios' remaining tab data is their own figures (the
// full checks are in ventures1128.test.cjs).
{
  const V = j(R + "/lib/sampleVentures.js"), VD = j(R + "/lib/sampleVentureData.js"), { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js"), DIST = j(R + "/lib/distributions.js"), { lastCompletedQuarterEnd } = j(R + "/lib/valuations.js");
  const T = V.SAMPLE_VENTURE_AS_OF, v = V.buildSampleVentures({ baseInputs: DEFAULT_INPUTS, todayISO: T });
  const deals = v.deals.map((d) => ({ ...d, inputs: VD.withSampleVentureData(d.inputs, d.id, { todayISO: T }) })), off = [];
  for (const d of deals) {
    const bp = d.inputs.businessPlan, uw = underwrite(d.inputs.uwBaseline.inputs), now = underwrite(v.deals.find((x) => x.id === d.id).inputs), months = Object.keys(bp.actuals), start = bp.revisions[0].budget.start;
    const yr = (m) => Math.floor((Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - Number(start.slice(0, 4)) * 12 - Number(start.slice(5, 7))) / 12);
    if (!bp.revisions[0].budget.years.every((y, k) => Math.abs(y.lines.noi - uw.annualCashFlows[k].noi) < 0.01)) off.push(`${d.inputs.propertyName}: budget`);
    if (!months.every((m) => Math.abs(bp.actuals[m].noi - now.annualCashFlows[yr(m)].noi / (now.annualCashFlows[yr(m)].partYear ? Math.max(1, Math.ceil(12 * now.annualCashFlows[yr(m)].partYear - 1e-9)) : 12)) < 0.01 /* a sold asset's part year: its months hold its dollars (review of 1.3.3.5.2, B9, N2-6) */)) off.push(`${d.inputs.propertyName}: actuals`);
    const pm = d.inputs.propertyMgmt;
    if (pm && pm.policies.reduce((s, p) => s + p.premium, 0) !== Math.round(d.inputs.insurancePSF * d.inputs.squareFootage)) off.push(`${d.inputs.propertyName}: insurance`);
  }
  for (const [name, terms] of Object.entries(v.funds)) {
    const mine = deals.filter((d) => d.inputs.fundName === name), rec = VD.sampleVentureFundData(name, deals, terms, { todayISO: T }), p = rec.distributions?.proposals?.find((x) => x.status === "proposed"), paid = rec.distributions?.proposals?.find((x) => x.status === "paid");
    // The sale's proceeds: its closing's net, all of it to the partners.
    const cl = mine.flatMap((d) => d.inputs.dispositions ?? []).find((x) => x.stage === "closed")?.closing;
    if (!!cl !== !!paid || (cl && (Math.abs(paid.amount - cl.net) > 0.01 || Math.abs(paid.lp + paid.gp - paid.amount) > 0.02))) off.push(`${name}: sale distribution`);
    const calc = DIST.distributable(mine.map((d) => SP.snapshotDeal(d.inputs, d.id)), terms, lastCompletedQuarterEnd(T), { todayISO: T });
    if (!p || Math.abs(p.amount - calc.total) > 0.01) off.push(`${name}: proposal`);
  }
  ok(off.length === 0, `the two portfolios' plans are their closing models, their actuals their models today, their insurance their own expense, and each proposal what Distribution Analysis computes${off.length ? " — " + off.join("; ") : ""}`);
}

// 1.1.29: what New Portfolio Setup records on the joint venture and the
// separate account is what their agreements state (every row of each
// agreement is compared above, with no exceptions list; here the new terms
// are named, so a field dropped from the agreement fails too), and the sample
// tenant insurance records follow the sample leases and the one sample
// tenant certificate.
{
  const V = j(R + "/lib/sampleVentures.js"), PS = j(R + "/lib/portfolioSetup.js"), ST = j(R + "/lib/sampleTenantInsurance.js"), TI = j(R + "/lib/tenantInsurance.js"), TERMS = j(R + "/lib/sampleDocTerms.json"), { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js");
  const { buildSampleFund } = j(R + "/lib/sampleFund.js");
  const v = V.buildSampleVentures({ baseInputs: DEFAULT_INPUTS, todayISO: V.SAMPLE_VENTURE_AS_OF }), off = [];
  const man = JSON.parse(fs.readFileSync(`${R}/public/sample-docs/manifest.json`, "utf8")), read = (m) => JSON.parse(fs.readFileSync(`${R}/public/sample-docs/${m.abstract}`, "utf8"));
  for (const [name, type, want] of [[V.SAMPLE_JV_NAME, "jva", ["fundPlanTargets.netIrrPct", "fundPlanTargets.netMultiple", "fundPlanTargets.cashYieldPct", "investorType", "finalClose", "outsideSaleDate", "buySellDate"]], [V.SAMPLE_SMA_NAME, "sma", ["fundPlanTargets.netIrrPct", "fundPlanTargets.netMultiple", "fundPlanTargets.cashYieldPct", "investorType", "authority", "finalClose", "terminationNoticeDays"]]]) {
    const m = man.deals.find((x) => x.docType === type && x.fund === name), t = v.funds[name], rows = DA.compareDoc({ doc_type: type, abstract: read(m) }, { terms: t });
    for (const k of want) { const r = rows.find((x) => x.target === k); if (!r || r.differs) off.push(`${name}: ${k}`); }
    const lim = rows.filter((x) => x.target.startsWith("limits."));
    if (lim.length !== t.limits.length || lim.some((x) => x.differs) || lim.map((x) => x.docKey).join() !== t.limits.map((l) => l.key).join()) off.push(`${name}: restrictions`);
    const a = PS.agreementTerm(t);
    if (type === "jva" && (t.buySellDate !== `${Number(t.finalClose.slice(0, 4)) + t.investmentPeriodYears}${t.finalClose.slice(4)}` || t.outsideSaleDate !== a.extendedEnd)) off.push(`${name}: the buy-sell opens when the investment period ends and the outside sale date is the fully extended term`);
    // Setting the terms changes no other term, and is added only where missing.
    const bare = Object.fromEntries(Object.entries(t).filter(([k]) => !Object.keys(V.sampleSetupTerms(name, t)).includes(k)));
    const again = V.withSampleSetupTerms(bare, name);
    if (JSON.stringify(again) !== JSON.stringify({ ...bare, ...V.sampleSetupTerms(name, t) }) || V.withSampleSetupTerms(t, name) !== t) off.push(`${name}: the load step`);
    const own = V.withSampleSetupTerms({ ...bare, investorType: "Family office", fundPlanTargets: { netIrrPct: 9 }, limits: [{ key: "other", label: "Mine", limit: "x", unit: "text" }] }, name);
    if (own.investorType !== "Family office" || own.fundPlanTargets.netIrrPct !== 9 || own.limits.length !== 1) off.push(`${name}: the load step overwrote the firm's own terms`);
  }
  ok(off.length === 0, `the joint venture's and separate account's investor, target return, dates and restrictions are what their agreements state${off.length ? " — " + off.join("; ") : ""}`);

  const f = buildSampleFund({ todayISO: TERMS.asOf }), off2 = [];
  const certM = man.deals.find((x) => x.docType === "insurance_cert" && x.leaseTenant), cert = read(certM);
  const certDeal = f.deals.find((d) => d.inputs.propertyName === certM.asset);
  if (certDeal.id !== ST.SAMPLE_TENANT_CERT.dealId || certM.leaseTenant !== ST.SAMPLE_TENANT_CERT.tenant || j(R + "/lib/dealDocTypes.js").fieldValue(cert, "insurance_cert", "cert_date") !== ST.SAMPLE_TENANT_CERT.certDate) off2.push("the sample certificate's asset, tenant and date");
  const leases = man.leases.map((m, i) => ({ id: `L${i}`, deal_id: f.deals.find((d) => d.inputs.propertyName === m.asset).id, tenant: m.tenant, unit_ids: [], abstract: read(m) }));
  const certs = [{ id: "C", doc_type: "insurance_cert", deal_id: certDeal.id, lease_id: leases.find((l) => l.deal_id === certDeal.id && l.tenant === certM.leaseTenant).id, title: certM.title, created_at: `${ST.SAMPLE_TENANT_CERT.certDate}T00:00:00Z`, abstract: cert }];
  let withLease = 0;
  for (const d of f.deals) {
    const rec = d.inputs.tenantInsurance ?? {}, mine = leases.filter((l) => l.deal_id === d.id), rows = TI.tenantInsuranceRows(d.inputs, { dealId: d.id, leases, certs, asOf: TERMS.asOf });
    if (Object.keys(rec).join() !== mine.map((l) => TI.tenantKey(l.tenant)).join()) off2.push(`${d.inputs.propertyName}: a record for each tenant with a sample lease, and no other`);
    for (const l of mine) {
      const r = rows.find((x) => x.leaseId === l.id); withLease++;
      if (!r) { off2.push(`${l.tenant}: the lease's tenant is not on the rent roll today`); continue; }
      const hasCert = d.id === certDeal.id && l.tenant === certM.leaseTenant;
      if (hasCert ? !(r.status === "ok" && r.received === ST.SAMPLE_TENANT_CERT.certDate && r.requested < r.received && r.shortfalls.length === 0) : !(r.status === "noProof" && r.requested && !r.received)) off2.push(`${l.tenant}: ${r.status}`);
    }
    if (rows.filter((x) => !x.leaseId).some((x) => x.status !== "noLease")) off2.push(`${d.inputs.propertyName}: a tenant with no lease`);
    if (ST.withSampleTenantInsurance(d.inputs, d.id) !== d.inputs) off2.push(`${d.inputs.propertyName}: the load step is not idempotent`);
    const figs = (i) => { const r = underwrite(i); return JSON.stringify([r.returns.irr, r.debt.loanAmount, r.annualCashFlows.map((c) => Math.round(c.noi))]); };
    if (figs(d.inputs) !== figs({ ...d.inputs, tenantInsurance: undefined })) off2.push(`${d.inputs.propertyName}: the records move a figure`);
  }
  ok(off2.length === 0 && withLease === man.leases.length, `Model Fund I's tenant insurance records follow its ${withLease} sample leases and its sample tenant certificate (in place for that tenant, requested from the others), and move no figure${off2.length ? " — " + off2.join("; ") : ""}`);
}

// 1.1.30: capital projects and the unit mix. On every sample asset the
// projects total the Capex Budget, the business plan's Capital plan totals
// the same budget, Model Fund I's spent is the sample construction file's
// invoices (docs/sample-yardi, read here from the CSV itself), and the units'
// office SF adds up to the building's Office SF. The portfolio's mix is the
// SF-weighted sum of its assets'.
{
  const CP = j(R + "/lib/capitalProjects.js"), UM = j(R + "/lib/unitMix.js"), VD = j(R + "/lib/sampleVentureData.js"), V = j(R + "/lib/sampleVentures.js"), C = j(R + "/lib/construction.js");
  const { buildSampleFund } = j(R + "/lib/sampleFund.js");
  const { DEFAULT_INPUTS } = j(R + "/lib/defaultInputs.js"), SAMPLE_FUND_NAME = SP.SAMPLE_FUND_NAME;
  const T = "2026-11-27", f = buildSampleFund({ todayISO: T });
  const ven = VD.sampleVenturesFull({ deals: f.deals, funds: {}, valuations: {}, gp: {}, pipeline: [] }, { baseInputs: DEFAULT_INPUTS, todayISO: T }, V.sampleVenturesToAdd);
  const all = [...f.deals, ...ven.deals], off = [];
  const jobsCsv = C.parseJobs(parseCSV(fs.readFileSync(R + "/docs/sample-yardi/construction-jobs-2026-10.csv", "utf8"))), invCsv = C.parseInvoices(parseCSV(fs.readFileSync(R + "/docs/sample-yardi/construction-invoices-2026-10.csv", "utf8")));
  for (const d of all) {
    const i = d.inputs, n = i.propertyName, plan = i.businessPlan.revisions.at(-1).plan, t = CP.capitalTieOut(i, plan);
    if (CP.projectsTotal(i.capitalProjects ?? []) !== i.capexBudget) off.push(`${n}: projects ≠ Capex Budget`);
    if (t.budget !== i.capexBudget || !t.ties) off.push(`${n}: plan ${t.budget} ≠ budget ${i.capexBudget}`);
    if (d.id.startsWith("sample-deal-")) {
      const mine = jobsCsv.filter((x) => x.propertyName === n && !C.isTI(x));
      const file = mine.reduce((s, x) => s + invCsv.filter((v) => v.code === x.code).reduce((a, v) => a + v.amount, 0), 0);
      if (Math.abs(file - t.spent) > 0.005) off.push(`${n}: spent ${t.spent} ≠ the file's capital invoices ${file}`);
      if (!mine.every((x) => plan.capital.some((c) => c.project === x.name))) off.push(`${n}: a capital job is not a project of the plan`);
      if (!mine.every((x) => Math.abs(invCsv.filter((v) => v.code === x.code).reduce((a, v) => a + v.amount, 0) - x.invoiced) < 0.005)) off.push(`${n}: a job's invoiced total is not its invoices`);
    }
    const ot = UM.officeTie(i);
    if (!ot.ties || ot.unitsOffice !== Number(i.building.officeSF)) off.push(`${n}: units' office SF ${ot.unitsOffice} ≠ building ${i.building.officeSF}`);
    const m = UM.mixToday(i, T);
    if (Math.abs(m.rows.reduce((s, r) => s + r.pctSF, 0) - 100) > 1e-9 || m.totalSF !== i.units.reduce((s, u) => s + u.squareFeet, 0)) off.push(`${n}: the mix does not cover the rent roll`);
  }
  for (const name of [SAMPLE_FUND_NAME, V.SAMPLE_JV_NAME, V.SAMPLE_SMA_NAME]) {
    const ds = all.filter((d) => d.inputs.fundName === name), pm = UM.portfolioMix(ds, T);
    const sfSum = pm.assets.reduce((s, a) => s + a.mix.totalSF, 0), off1 = pm.assets.reduce((s, a) => s + a.mix.officeSF, 0);
    if (!pm.assets.length || pm.total.totalSF !== sfSum || pm.total.officeSF !== off1 || Math.abs(pm.total.officeBuildoutPct - (off1 / sfSum) * 100) > 1e-9) off.push(`${name}: the portfolio mix is not the sum of its assets`);
  }
  ok(off.length === 0, `1.1.30: on all ${all.length} sample assets the capital projects, the plan and the Capex Budget agree; Model Fund I's spent is the construction file's invoices; the units' office SF is the building's; each portfolio's mix is the sum of its assets (${off.slice(0, 4).join("; ")})`);
}

// 1.3.3: the sample problem report is written from the sample fund: it names one of its assets and that asset's page.
{
  const RP = j(R + "/lib/problemReports.js"), { TABS } = j(R + "/lib/tabs.js");
  const f = buildSampleFund({ todayISO: AS_OF });
  const page = TABS.find((t) => t.id === "units").label;
  const r = RP.sampleReport({ deals: f.deals, fundName: SP.SAMPLE_FUND_NAME, pageLabel: page, version: "x" });
  const names = f.deals.filter((d) => d.inputs.fundName === SP.SAMPLE_FUND_NAME).map((d) => d.inputs.propertyName);
  ok(!!r && names.includes(r.context.asset) && r.text.includes(r.context.asset) && r.text.includes(page) && r.context.page === page && r.context.portfolio === SP.SAMPLE_FUND_NAME && !/\d{3,}/.test(r.text), `1.3.3: the sample problem report names an asset of ${SP.SAMPLE_FUND_NAME} (${r?.context?.asset}) and its page, and carries no figure of its own`);
  ok(RP.sampleReport({ deals: [], fundName: SP.SAMPLE_FUND_NAME }) === null, "1.3.3: with no sample fund there is no sample report");
}

console.log(fail ? `${fail} FAILED` : "ALL PASS");
process.exit(fail ? 1 : 0);
