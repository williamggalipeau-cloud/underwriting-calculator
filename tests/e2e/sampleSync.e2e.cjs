// 1.1.12 (user, 11/27: "doing this manually is NOT an option"): when an owner
// opens a firm whose Model Fund I sample material is behind, Baywise adds it
// by itself: tenant credit and aged rent, the sample documents and credit
// reports, and the GP partners. No clicks. A second open adds nothing.
// Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const data = FX.workspaceData();
// 1.2.2 (version 21): a sample purchase under contract saved before the closing calendar, with none of its added dates, and one date the user typed.
const CC122 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/closingCalendar.js");
const today122 = new Date().toISOString().slice(0, 10);
data.pipeline = { mappings: {}, deals: [{ id: "sample-pl-1", name: "Example Crossroads Logistics", address: "1200 Example Crossroads Blvd", stage: "psa", askingPrice: 9600000, sf: 48000, psaDate: CC122.addDays(today122, -20), depositDue: CC122.addDays(today122, -17), ddStart: CC122.addDays(today122, -20), ddDeadline: CC122.addDays(today122, 10), hardDate: CC122.addDays(today122, 10), loanClosing: CC122.addDays(today122, 40), expectedClose: CC122.addDays(today122, 45), appraisalDue: "2027-01-02" }, { id: "my-own-deal", name: "My Own Deal", stage: "psa", psaDate: CC122.addDays(today122, -5), ddDeadline: CC122.addDays(today122, 20), expectedClose: CC122.addDays(today122, 60) }] };
// 1.2.6 (version 25): the sample purchase that has a detailed underwriting, as a firm held it before 1.2.6: no loan quotes and no IC memo.
{ const { loanQuotes, icMemos, ...old126 } = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/samplePipeline.js").samplePipelineDeals(today122).find((r) => r.id === "sample-pl-2"); data.pipeline.deals.push(old126); }
// 1.2.14 (version 29): the sample submarkets and their quarters, tagged to the sample assets, as a firm held them before 1.2.14: no data service file.
{ const mk1214 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/sampleMarket.js").sampleMarket(data.deals, { todayISO: today122 });
  data.comps = { ...data.comps, market: { submarkets: mk1214.submarkets, stats: mk1214.stats, mapping: null } };
  data.deals = data.deals.map((d) => (mk1214.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: mk1214.tags[d.id] } } : d)); }
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
const docs = [], leases = [], uploads = [], dealAbs = [], leaseAbs = [];
let saved = null, fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
// 1.1.13: documents from an earlier sample version are in the store. The two
// earlier sample copies (one rewritten, one retired) are replaced; the user's
// own documents on the same assets are never touched, even one that shares a
// sample file name.
const old = (id, deal, name, extra = {}) => ({ id, workspace_id: "w1", deal_id: deal, fund_name: "Model Fund I", doc_type: "other", title: name, files: [{ name, path: `w1/${deal}/${id}/${name}` }], status: "abstracted", abstract: { app: { made_with: "Sample (fictional)" } }, created_at: "2026-11-25T00:00:00Z", ...extra });
// 1.1.36 (version 19): the earlier copy of the IC memo, which now lists the capital projects.
docs.push(old("old-icmemo", "sample-deal-1", "airport-flex-ic-memo.pdf"));
docs.push(old("old-om", "sample-deal-1", "airport-flex-om.pdf"), old("old-r9sale", "sample-deal-2", "route9-closing-disp.pdf"),
  old("mine-1", "sample-deal-1", "my-own-inspection.pdf"), old("mine-2", "sample-deal-1", "airport-flex-loi.pdf", { abstract: { app: { made_with: "CREparser Deal Review", validated: true } } }));
// An earlier sample lease (a tenant that was never on the rent roll), an
// earlier sale document filed on a still-empty sample sale, and the user's
// own lease: the first two are replaced, the third is kept.
leases.push({ id: "old-lease", workspace_id: "w1", deal_id: "sample-deal-1", tenant: "Desert Aero Parts LLC", title: "Desert Aero Parts LLC lease (sample)", files: [{ name: "02-airport-flex-park-desert-aero.pdf", path: "w1/sample-deal-1/old-lease/a.pdf" }], status: "abstracted", abstract: { app: { made_with: "CREparser Lease Abstraction" } }, created_at: "2026-11-25T00:00:00Z" },
  { id: "my-lease", workspace_id: "w1", deal_id: "sample-deal-1", tenant: "My Own Tenant LLC", title: "My Own Tenant lease", files: [{ name: "my-own-lease.pdf", path: "w1/sample-deal-1/my-lease/a.pdf" }], status: "uploaded", abstract: null, created_at: "2026-11-25T00:00:00Z" });
docs.push(old("old-sale-doc", "sample-deal-2", "route9-closing-disp.pdf", { doc_type: "closing_disp", title: "[sale:oldsale] Closing statement: route9-closing-disp.pdf" }));
const r9 = data.deals.find((d) => d.id === "sample-deal-2");
r9.inputs.dispositions = [{ id: "oldsale", scope: "whole", unitIds: [], reason: "plan_complete", targetPrice: null, targetCapPct: null, targetClose: "", stage: "marketing", withdrawnReason: "", bovs: [], brokerChosen: "", listing: { feePct: null, termMonths: null, exclusions: "" }, marketing: { casSigned: 0, tours: 0, callForOffers: "" }, contract: { psaDate: "", deposit: null, depositDue: "", hardDate: "", ddStart: "", ddDeadline: "", loanClosing: "", closingDate: "", priceLog: [] }, closing: null, offers: [], startedFrom: "Sample sale (fictional)", createdAt: "2026-11-25T00:00:00.000Z" }];
// 1.1.29: the joint venture's agreement as 1.1.27 wrote it (without the target return, dates and restrictions) is replaced by the rewritten one.
docs.push(old("old-jva", null, "sample-industrial-venture-i-jva.pdf", { fund_name: "Sample Industrial Venture I", title: "[jva] Sample Industrial Venture I JVA (excerpt)", abstract: { doc_type: "jva", fields: [], app: { made_with: "Sample (fictional)" } } }));
const removed = [], removedLeases = [];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  const errs = [];
  await ctx.addInitScript((v) => { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseSampleSync = true; }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url(); const acc = req.headers()["accept"] || "";
    const m = DB.handle(req); // the firm's records (tests/e2e/mockFirm.cjs)
    if (m) return r.fulfill(m);
    const one = (x) => (acc.includes("vnd.pgrst.object") ? JSON.stringify(x) : JSON.stringify([x]));
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_deal_abstract")) { const b = JSON.parse(req.postData()); dealAbs.push(b); const row = docs.find((d) => d.id === b.doc); if (row) { row.abstract = b.abstract; row.status = "abstracted"; } body = '"abstracted"'; }
    else if (u.includes("/rpc/save_lease_abstract")) { leaseAbs.push(JSON.parse(req.postData())); body = '"abstracted"'; }
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/storage/v1/object/")) { if (req.method() === "POST" || req.method() === "PUT") uploads.push(u); body = JSON.stringify({ Key: "x" }); }
    else if (u.includes("/deal_documents")) {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; docs.push(row); body = one(row); }
      else if (req.method() === "DELETE") { const id = decodeURIComponent(u).match(/id=eq\.([^&]+)/)?.[1]; const i = docs.findIndex((d) => d.id === id); if (i >= 0) removed.push(...docs.splice(i, 1)); }
      else body = JSON.stringify(docs);
    } else if (u.includes("/lease_documents")) {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; leases.push(row); body = one(row); }
      else if (req.method() === "DELETE") { const id = decodeURIComponent(u).match(/id=eq\.([^&]+)/)?.[1]; const i = leases.findIndex((d) => d.id === id); if (i >= 0) removedLeases.push(...leases.splice(i, 1)); }
      else body = JSON.stringify(leases);
    }
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  const alerts = [];
  p.on("dialog", (d) => { alerts.push(d.message()); d.accept(); });
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  await FX.saveLoadUpgrade(p);
  // Nothing is clicked from here on.
  const notice = () => p.getByText(/Model Fund I sample data updated:/).first();
  for (let i = 0; i < 120 && !(await notice().isVisible().catch(() => false)); i++) await p.waitForTimeout(500);
  const msg = (await notice().innerText().catch(() => "")) || "";
  check(/tenant credit and aged rent, \d+ sample documents and \d+ GP agreements? added, 6 earlier sample documents and leases replaced/.test(msg), `the update ran by itself: ${msg.slice(0, 240)}`);
  check(leases.length === 10 && leaseAbs.length === 9 && leases.some((l) => l.id === "my-lease"), `the 9 sample leases with abstracts, and the user's own lease (${leases.length}, ${leaseAbs.length})`);
  check(removedLeases.map((l) => l.id).join() === "old-lease" && leases.some((l) => l.deal_id === "sample-deal-1" && l.tenant === "Blue Mesa Fulfillment") && !leases.some((l) => /Desert Aero/.test(l.tenant)), "the earlier sample lease (a tenant not on the rent roll) is replaced by the lease of a tenant that is; the user's lease is kept");
  // 1.1.27: the joint venture's and separate account's documents are counted on their own, below.
  const VEN_FUNDS = ["Sample Industrial Venture I", "Sample Separate Account A"];
  const isVen = (d) => /^sample-(jv|sma)-/.test(d.deal_id ?? "") || (!d.deal_id && VEN_FUNDS.includes(d.fund_name));
  const venDocs = docs.filter(isVen), mfDocs = docs.filter((d) => !isVen(d));
  const gpa = mfDocs.filter((d) => /^\[gp-agreement:/.test(d.title ?? ""));
  const credit = mfDocs.filter((d) => /^\[leasing:tenant:/.test(d.title ?? ""));
  const saleDocs = mfDocs.filter((d) => /^\[sale:/.test(d.title ?? ""));
  const facts = mfDocs.filter((d) => /^\[(fact:[a-z0-9_]+|snda:[^\]]*)\] /.test(d.title ?? ""));
  const pmDocs = mfDocs.filter((d) => /^\[pm:[a-z]+\] /.test(d.title ?? "")), rsDocs = mfDocs.filter((d) => /^\[research:[^\]]+\] /.test(d.title ?? ""));
  // 1.1.23: research files are filed only on a research item the asset holds (since 1.2.14 this firm holds the sample market, so its market reports are filed; it has no rent comps, so no rent survey).
  const RS_IDS = ["srs-1-appraisal", "srs-1-environmental", "srs-1-pca", "srs-1-credit", "srs-1-zoning", "srs-3-bov"];
  const heldItems = (saved?.new_data ?? saved?.data)?.deals?.flatMap((d) => (d.inputs?.research ?? []).map((r) => r.id)) ?? [];
  const rsOn = rsDocs.map((d) => /^\[research:([^\]]+)\]/.exec(d.title)[1]).sort();
  check(pmDocs.length === 13 && pmDocs.every((d) => d.abstract), `1.1.21 and 1.1.23: 13 Property Management documents, each with its abstract (${pmDocs.length})`);
  // 1.2.14: this firm now holds the sample market, so the market research items that name a market report are saved too, each with its file.
  const mktFiled = (saved?.new_data ?? saved?.data)?.deals?.flatMap((d) => (d.inputs?.research ?? []).filter((r) => /^srs-\d+-market$/.test(r.id) && r.fileName).map((r) => r.id)) ?? [];
  const rsWant = [...RS_IDS.filter((id) => heldItems.includes(id)), ...mktFiled].sort();
  check(rsOn.length > 0 && mktFiled.length > 0 && rsOn.join() === rsWant.join(), `1.1.23: a research file on each research item the load added, and no other (${rsOn.join(", ")}; items saved: ${rsWant.join(", ")})`);
  const acqDocs = mfDocs.filter((d) => /^\[acq\] /.test(d.title ?? "")), lsgDocs = mfDocs.filter((d) => /^\[leasing:(sample-dlp-[^\]]+|comps)\] /.test(d.title ?? "")), billDocs = mfDocs.filter((d) => d.doc_type === "billing");
  const dlp = (saved?.new_data ?? saved?.data)?.deals?.find((d) => d.id === "sample-deal-1")?.inputs?.leasing?.prospects?.filter((x) => x.id === "sample-dlp-airport-flex-park-1") ?? [];
  check(acqDocs.length === 9 && acqDocs.every((d) => d.abstract && d.deal_id === "sample-deal-1") && billDocs.length === 1 && billDocs[0].abstract?.charges?.length === 2, `1.1.23: 9 acquisition documents and the tenant billing on Airport Flex Park, each with its abstract (${acqDocs.length}, ${billDocs.length})`);
  check(dlp.length === 1 && dlp[0].stage === "leaseout" && lsgDocs.length === 5 && lsgDocs.every((d) => d.title.startsWith("[leasing:sample-dlp-airport-flex-park-1] ") && d.abstract), `1.1.23: the prospect with fixed terms is saved once, with its 5 documents; no rent comp report, because this firm has no rent comps (${dlp.length} prospect, ${lsgDocs.length} documents)`);
  // 1.3.3.5.2 (S1): the automatic load now adds the sample prospects, so the credit screening report of each prospect
  // that has one is filed too, on the asset whose saved prospect it names.
  const scrDocs = mfDocs.filter((d) => /^\[leasing:sample-lp-[^\]]+\] Credit screening report: /.test(d.title ?? ""));
  const prospectIds = (saved?.new_data ?? saved?.data)?.deals?.flatMap((d) => (d.inputs?.leasing?.prospects ?? []).map((x) => `${d.id}|${x.id}`)) ?? [];
  check(scrDocs.length === 3 && scrDocs.every((d) => prospectIds.includes(`${d.deal_id}|${/^\[leasing:([^\]]+)\]/.exec(d.title)[1]}`)), `1.3.3.5.2: a credit screening report on each of the 3 screened sample prospects the load added, each on a prospect the asset holds (${scrDocs.length})`);
  check(credit.length === 8 && gpa.length >= 1 && facts.length === 16 && facts.every((d) => d.abstract) && mfDocs.length === 18 + 10 + credit.length + gpa.length + facts.length + pmDocs.length + rsDocs.length + acqDocs.length + lsgDocs.length + billDocs.length + scrDocs.length + 2, `18 fund and asset documents, 10 sale documents, 8 credit reports, ${gpa.length} GP agreement(s), 16 asset documents and SNDAs (1.1.17, each with its abstract) and 1.1.23's, with the user's 2, among ${mfDocs.length} documents [credit ${credit.length}, GP ${gpa.length}, facts ${facts.length}, PM ${pmDocs.length}, research ${rsDocs.length}, acquisition ${acqDocs.length}, leasing ${lsgDocs.length}, billing ${billDocs.length}, prospect screening ${scrDocs.length}] (the sample LOI is skipped: the user already has a document of that name)`);
  const names = (d) => (d.files ?? []).map((f) => f.name);
  check(removed.map((d) => d.id).sort().join() === "old-icmemo,old-jva,old-om,old-r9sale,old-sale-doc" && docs.some((d) => d.id === "mine-1") && docs.some((d) => d.id === "mine-2"), `the earlier sample copies were removed; the user's own documents were kept (removed: ${removed.map((d) => d.id).join(", ")})`);
  check(docs.filter((d) => d.deal_id === "sample-deal-1" && names(d).includes("airport-flex-om.pdf")).length === 1 && !docs.some((d) => !/^\[sale:/.test(d.title ?? "") && names(d).includes("route9-closing-disp.pdf")), "the rewritten offering memo is there once; the retired Route 9 test sale statement is gone");
  for (let i = 0; i < 60 && !(saved?.new_data ?? saved?.data)?.funds?.["Model Fund I"]?.sampleDataVersion; i++) await p.waitForTimeout(500);
  const sd = saved?.new_data ?? saved?.data;
  {
    // 1.2.2 (version 21): the closing calendar's dates, on what is saved.
    const pl = sd?.pipeline?.deals ?? [], s1 = pl.find((d) => d.id === "sample-pl-1"), mine = pl.find((d) => d.id === "my-own-deal");
    const want = CC122.withSampleMilestones({ ...data.pipeline.deals[0] });
    check(s1 && CC122.NEW_PURCHASE_KEYS.every((k) => s1[k] && s1[k] === want[k]) && s1.appraisalDue === "2027-01-02", `1.2.2 saved: the sample purchase has its eleven added dates, worked out from its own dates; the date already typed is kept (${CC122.NEW_PURCHASE_KEYS.filter((k) => !s1?.[k]).join()})`);
    check(mine && CC122.NEW_PURCHASE_KEYS.every((k) => !mine[k]), "1.2.2 saved: a deal of the firm's own gets none");
    const jvp = pl.find((d) => d.id === "sample-pl-jv-1");
    check(jvp && CC122.NEW_PURCHASE_KEYS.every((k) => jvp[k]), "1.2.2 saved: the joint venture's sample purchase has them too");
    // 1.2.3 (version 22): the property details and the detailed underwriting, on what is saved.
    const PL123 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/pipeline.js");
    const SU123 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/sampleUnderwriterDetail.js");
    const samplePl = pl.filter((d) => String(d.id).startsWith("sample-pl-"));
    check(samplePl.length >= 3 && samplePl.every((d) => PL123.PROPERTY_FACTS.every(([k]) => d[k] != null)) && PL123.PROPERTY_FACTS.every(([k]) => mine?.[k] == null), `1.2.3 saved: every sample pipeline deal has its property details; a deal of the firm's own has none (${samplePl.length} sample deals)`);
    const uwd = (sd?.deals ?? []).filter((d) => d.pipelineId === SU123.SAMPLE_DETAIL_ROW);
    if (uwd.length) check(uwd.some((d) => d.quick?.detail?.enabled && d.quick.detail.units.length > 1 && Array.isArray(d.quick.noiByYear) && JSON.stringify(d.inputs.noiByYear) === JSON.stringify(d.quick.noiByYear)), "1.2.3 saved: the sample deal's underwriting has its detailed build-up, and the asset model the same years");
    // 1.2.5 (version 24): a calendar event on each sample purchase in process, and recourse terms on every Model Fund I loan, on what is saved.
    {
      const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
      const CC125 = jj(FX.R + "/lib/closingCalendar.js"), LR125 = jj(FX.R + "/lib/loanRecourse.js");
      const inProc = samplePl.filter((d) => CC125.CALENDAR_PURCHASE_STAGES.includes(d.stage));
      check(inProc.length > 0 && inProc.every((d) => CC125.eventsOf(d).length === 1) && CC125.eventsOf(mine ?? {}).length === 0, `1.2.5 saved: each sample purchase in process has its calendar event; a deal of the firm's own has none (${inProc.length})`);
      const mf = (sd?.deals ?? []).filter((d) => /^sample-deal-\d+$/.test(d.id));
      if (mf.length) check(mf.every((d) => LR125.recourseOf(d).entered) && mf.some((d) => LR125.fieldSource(d.inputs.loanTerms, "recourse") === "document") && mf.filter((d) => LR125.crossedWith(d, mf).length).length === 2 && mf.filter((d) => d.inputs.loanTerms?.recourse === "partial").length === 1, `1.2.5 saved: every Model Fund I loan has its recourse terms (some from the loan agreement), one is partial recourse and two are crossed (${mf.length} loans)`);
    }
    // 1.2.6 (version 25): every sample underwriting is on the sample exit cap (5.00%), in the Underwriter's inputs and in its asset model, on what is saved.
    {
      const SU126 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/samplePipelineUw.js");
      const uws = (sd?.deals ?? []).filter((d) => String(d.id).startsWith("sample-uw-"));
      check(uws.length > 0 && uws.every((d) => d.quick?.exitCapPct === SU126.SAMPLE_EXIT_CAP_PCT && (!d.linked || d.inputs?.exitCapRatePct === SU126.SAMPLE_EXIT_CAP_PCT)), `1.2.6 saved: the ${uws.length} sample underwritings are on a ${SU126.SAMPLE_EXIT_CAP_PCT}% exit cap (${uws.map((d) => d.quick?.exitCapPct).join(", ")})`);
      // The IC memos' sample material, on what is saved: SIC codes on the sample tenants, loan quotes and a draft memo on the sample purchase, a draft memo on each sample sale with offers.
      const jj126 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
      const M126 = jj126(FX.R + "/lib/icMemo.js"), SD126 = jj126(FX.R + "/lib/sampleUnderwriterDetail.js");
      const row126 = samplePl.find((d) => d.id === SD126.SAMPLE_DETAIL_ROW);
      check(!!row126 && M126.quotesOf(row126).length === 3 && M126.memosOf(row126).length === 1 && M126.memosOf(row126)[0].type === "prelim_acq" && M126.memosOf(mine ?? {}).length === 0, "1.2.6 saved: the sample purchase has its three loan quotes and a draft Preliminary Acquisition memo; a deal of the firm's own has neither");
      const det126 = uws.find((d) => d.quick?.detail?.enabled);
      if (det126) check(det126.quick.detail.units.filter((u) => u.tenant && String(u.id).startsWith("sample-du-")).every((u) => /^\d{4}$/.test(u.sicCode ?? "")), "1.2.6 saved: every tenant of the sample detailed underwriting has its SIC code");
      const sales126 = (sd?.deals ?? []).flatMap((d) => d.inputs?.dispositions ?? []).filter((x) => CC122.isSampleSale(x) && ["offers", "contract"].includes(x.stage) && (x.offers ?? []).length);
      check(sales126.length > 0 && sales126.every((x) => M126.memosOf(x).length === 1 && M126.memosOf(x)[0].type === "prelim_disp"), `1.2.6 saved: each sample sale with offers has a draft Preliminary Disposition memo (${sales126.length})`);
      check(sales126.every((x) => (x.offers ?? []).every((o) => (o.keyTerms ?? []).length >= 3 && o.keyTerms.every((t) => t.term && t.quote))), "1.2.6 saved: each sample offer carries the key terms of its offer letter, with the letter's words");
    }
    // 1.2.4 (version 23): its capital plan, loan terms and exit, on what is saved; the asset model carries the same list and loan.
    if (uwd.length) {
      const QU124 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/quickUnderwrite.js");
      const d4 = uwd.find((d) => d.quick?.detail?.enabled);
      const projects = d4?.quick?.detail?.capital?.projects ?? [];
      const total = projects.reduce((t, p) => t + (Number(p.budget) || 0), 0);
      check(projects.length >= 3 && d4.quick.detail.capital.reservePSF > 0 && d4.quick.detail.debt?.minDscr > 0 && d4.quick.detail.exit?.forwardNoi === true, `1.2.4 saved: the sample underwriting has its capital projects, reserve, sizing tests and the exit on next year's NOI (${projects.length} projects)`);
      check(d4.quick.noiByYear.length === Math.round(d4.quick.holdYears) + 1, "1.2.4 saved: its build-up runs one year past the sale");
      if (d4.linked) check(d4.inputs.capexBudget === total && (d4.inputs.capitalProjects ?? []).length === projects.length && d4.inputs.exitOnForwardNoi === true && Math.abs(QU124.quickUnderwrite(d4.quick).loan - require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/calculations.js").underwrite(d4.inputs).debt.loanAmount) < 1, "1.2.4 saved: the asset model has the same project list, budget, exit and loan");
    }
    const sales = (sd?.deals ?? []).flatMap((d) => d.inputs?.dispositions ?? []).filter((x) => CC122.isSampleSale(x) && CC122.CALENDAR_SALE_STAGES.includes(x.stage));
    check(sales.length > 0 && sales.every((x) => x.listing?.listDate && (!x.contract?.ddDeadline || x.contract.estoppelsDue) && (!x.contract?.psaDate || x.contract.icApproval)), `1.2.2 saved: each sample sale in process has its listing date, and estoppels and IC approval dates where it is under contract (${sales.length} sales)`);
  }
  { // 1.2.20 (version 31): the sample pipeline deals' zip codes, on what is saved; a deal of the firm's own gets none.
    const Z = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/samplePipeline.js").SAMPLE_PIPELINE_ZIPS;
    const pl = sd?.pipeline?.deals ?? [], mine = pl.find((d) => d.id === "my-own-deal");
    const own = pl.filter((d) => Z[d.id]);
    check(own.length >= 2 && own.every((d) => d.zip === Z[d.id]) && !mine?.zip && (sd?.deals ?? []).filter((d) => Z[d.pipelineId]).every((d) => d.inputs?.zip === Z[d.pipelineId]), `1.2.20 saved: each sample pipeline deal and its sample underwriting has its zip code (${own.map((d) => d.zip).join(", ")}); the firm's own deal has none`);
  }
  { // 1.2.21 (version 32): the planned refinance on one sample asset, on what is saved, worked out from that asset as it is saved.
    const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
    const SRF = jj(FX.R + "/lib/sampleRefinance.js"), CC = jj(FX.R + "/lib/calculations.js");
    const d = (sd?.deals ?? []).find((x) => x.id === SRF.SAMPLE_REFI_DEAL), rf = d?.inputs?.refinance;
    const model = rf ? CC.underwrite(d.inputs).debt.refinance : null;
    check(!!rf && rf.status === "planned" && JSON.stringify(rf) === JSON.stringify(SRF.sampleRefinance({ ...d.inputs, refinance: null })) && !!model && Math.abs(model.netProceeds - (rf.loanAmount - model.payoff - rf.prepayCost - rf.closingCosts)) < 0.01 && (sd?.deals ?? []).filter((x) => x.inputs?.refinance).length === 1, `1.2.21 saved: one sample asset has a planned refinance worked out from the asset itself (${rf ? `$${rf.loanAmount.toLocaleString("en-US")} on ${rf.date}` : "none"})`);
  }
  { // 1.3.1 (version 33): a workflow in use on each sample pipeline deal and sample sale in progress, on what is saved,
    // each made by the app's own functions from the deal's or the sale's stage as saved; a deal of the firm's own gets none.
    const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
    const SW = jj(FX.R + "/lib/sampleWorkflows.js"), W = jj(FX.R + "/lib/workflows.js");
    const runs = sd?.workflows?.runs ?? [];
    const subs = SW.sampleWorkflowSubjects({ pipelineDeals: sd?.pipeline?.deals ?? [], deals: sd?.deals ?? [] });
    const at = (r) => (r ? W.currentIndex(r) : -2);
    check(subs.length >= 3 && runs.length === subs.length && subs.every((x) => { const r = runs.find((y) => y.subject.kind === x.subject.kind && y.subject.id === x.subject.id); return r && r.workflowId === x.workflowId && SW.isSampleRun(r) && W.progress(r).done === Math.min(x.stepsDone, at(r) < 0 ? r.steps.length : at(r)) && r.steps.length === W.getWorkflow(W.EMPTY_WORKFLOWS, x.workflowId).stepCount; }) && !runs.some((r) => r.subject.id === "my-own-deal"),
      `1.3.1 saved: a workflow in use on each sample pipeline deal and sample sale in progress, as far along as its stage (${runs.length} of ${subs.length}: ${runs.map((r) => `${r.subject.name} step ${at(r) + 1}`).join(", ")})`);
  }
  check(sd?.funds?.["Model Fund I"]?.sampleDataVersion === 35, `the fund records the sample data version, saved without a click (${sd?.funds?.["Model Fund I"]?.sampleDataVersion})`);
  {
    // 1.2.14 (version 29), on what is saved: the made-up data service, brought in by the upload's own function and matched to the nine sample submarkets.
    const sv1214 = sd?.comps?.market?.services ?? {};
    check((sv1214.files ?? []).some((f) => f.name === "sample-data-service-industrial.xlsx" && f.service === "Sample data service (fictional)") && Object.values(sv1214.mapping ?? {}).filter(Boolean).length === 9
      && ["capRate", "rentGrowth", "supplyGrowth", "demandGrowth"].every((k) => Object.keys(sv1214.series?.[k] ?? {}).length === 9) && (sv1214.tables?.marketGrades?.rows ?? []).length === 9,
      `1.2.14 saved: the sample data service's file, nine matched markets and their four series and grades (${(sv1214.files ?? []).length} file, ${Object.keys(sv1214.series ?? {}).join(", ")})`);
    // 1.2.17 (version 30), on what is saved: the same made-up service's sales comps, rent comps, submarket grades and local cap rates, for the nine sample markets.
    const t1217 = sv1214.tables ?? {};
    check((t1217.sales?.rows ?? []).length === 45 && (t1217.rents?.rows ?? []).length === 36 && (t1217.submarketGrades?.rows ?? []).length === 9 && (t1217.capBySubmarket?.rows ?? []).length === 9 && (t1217.capByZip?.rows ?? []).length === 9 && (sv1214.files ?? []).length === 1 && t1217.sales.file === "sample-data-service-industrial.xlsx",
      `1.2.17 saved: the sample service's sales comps, rent comps, submarket grades and local cap rates (${(t1217.sales?.rows ?? []).length} sales, ${(t1217.rents?.rows ?? []).length} leases)`);
  }
  {
    // 1.2.9 (version 27), on what is saved: two saved Custom Reports and one filed run, made by the Custom Report's own function, beside the issued report the fund already had.
    const rp129 = sd?.funds?.["Model Fund I"]?.reports ?? {}, run129 = (rp129.customRuns ?? [])[0];
    check((rp129.custom ?? []).length === 2 && (rp129.customRuns ?? []).length === 1 && (rp129.issued ?? []).length >= 1, `1.2.9 saved: two saved custom reports, one filed run, and the issued report is still there (${(rp129.custom ?? []).map((x) => x.name).join(" | ")}; issued ${(rp129.issued ?? []).length})`);
    check(run129?.reportId === "custom-sample-1" && (run129.result?.rows ?? []).length >= 7 && run129.result.total?.value > 0 && Math.abs(run129.result.total.value - run129.result.rows.reduce((t, r) => t + (r.values.value ?? 0), 0)) < 1, `1.2.9 saved: the filed run holds a row per asset and its total is their sum (${(run129?.result?.rows ?? []).length} assets, $${Math.round(run129?.result?.total?.value ?? 0).toLocaleString("en-US")})`);
  }
  {
    // 1.1.29: what this version adds, as actually saved and stored.
    const jv = sd?.funds?.["Sample Industrial Venture I"], sma = sd?.funds?.["Sample Separate Account A"];
    check(jv?.investorType === "Pension fund" && jv.investorEntity && jv.fundPlanTargets?.netIrrPct === 13 && jv.fundPlanTargets.netMultiple === 1.7 && jv.fundPlanTargets.cashYieldPct === 6 && jv.buySellDate === "2025-03-31" && jv.outsideSaleDate === "2031-03-31", `1.1.29 saved: the joint venture's investor, target return and dates (${jv?.investorType}, ${jv?.fundPlanTargets?.netIrrPct}%, ${jv?.outsideSaleDate})`);
    check(sma?.investorType === "Insurance company" && sma.authority === "approval" && sma.terminationNoticeDays === 90 && sma.fundPlanTargets?.netIrrPct === 11, `1.1.29 saved: the separate account's client, authority, notice and target (${sma?.authority}, ${sma?.terminationNoticeDays} days)`);
    check(jv?.limits?.length === 4 && sma?.limits?.length === 3 && [jv, sma].every((t) => t.limits.some((l) => l.key === "asset_ltv_pct" && l.unit === "%") && t.limits.some((l) => l.unit === "text")), `1.1.29 saved: each portfolio's restrictions, measured and for reference (${jv?.limits?.length}, ${sma?.limits?.length})`);
    check(jv?.partnerName === "Example Pension Fund" && jv.prefPct === 8 && jv.tiers?.length === 2 && (jv.distributions?.proposals ?? []).length === 2, "1.1.29 saved: the venture's earlier terms and records are as they were");
    const agr = docs.filter((d) => !d.deal_id && ["jva", "sma"].includes(d.abstract?.doc_type));
    const fk = (d) => (d.abstract?.fields ?? []).map((f) => f.key);
    check(agr.length === 2 && agr.every((d) => ["target_irr_pct", "target_multiple", "target_cash_yield_pct", "investor_type", "agreement_date"].every((k) => fk(d).includes(k)) && (d.abstract.limits ?? []).length >= 3), `1.1.29 stored: one joint venture agreement and one separate account agreement, each stating the target return and restrictions (${agr.length})`);
    const mf = (sd?.deals ?? []).filter((d) => /^sample-deal-\d+$/.test(d.id)), recs = mf.flatMap((d) => Object.values(d.inputs.tenantInsurance ?? {}));
    check(mf.length === 9 && mf.every((d) => Object.keys(d.inputs.tenantInsurance ?? {}).length === 1) && recs.filter((r) => r.received).length === 1 && recs.every((r) => r.requested) && mf.find((d) => d.id === "sample-deal-1").inputs.tenantInsurance["blue-mesa-fulfillment"]?.received === "2026-05-04", `1.1.29 saved: a tenant insurance record on each of Model Fund I's nine assets, one with proof received (${recs.length} records)`);
    // 1.1.30 (version 15): capital projects and the unit mix, on what is saved.
    {
      const sum = (xs, f) => xs.reduce((s, x) => s + (Number(f(x)) || 0), 0);
      const bad = (sd?.deals ?? []).filter((d) => /^sample-(deal|jv|sma)-\d+$/.test(d.id)).map((d) => d.inputs).filter((i) => {
        const cp = i.capitalProjects ?? [], units = i.units ?? [], cap = i.businessPlan?.revisions?.at(-1)?.plan?.capital ?? null;
        if (Number(i.capexBudget) > 0 && (cp.length < 3 || sum(cp, (x) => x.budget) !== i.capexBudget || cp.filter((x) => x.type === "Contingency").length !== 1)) return true;
        if (cap && (cap.length !== cp.length || sum(cap, (x) => x.budget) !== i.capexBudget || cap.some((x) => x.source !== "underwriting"))) return true;
        if (units.length && (!units.every((u) => u.use && u.officeSF != null) || sum(units, (u) => u.officeSF) !== Number(i.building?.officeSF) || !i.mixTargets?.sf || !i.mixTargets?.rent)) return true;
        return false;
      });
      check((sd?.deals ?? []).filter((d) => /^sample-(deal|jv|sma)-\d+$/.test(d.id)).map((d) => d.inputs).length === 13 && bad.length === 0, `1.1.30 saved: on all 13 sample assets the capital projects total the Capex Budget (in the plan too), every unit has a use and office SF adding up to the building's, and the mix targets are set (${(sd?.deals ?? []).filter((d) => /^sample-(deal|jv|sma)-\d+$/.test(d.id)).map((d) => d.inputs).length} assets${bad.length ? `; off: ${bad.map((i) => i.propertyName).join(", ")}` : ""})`);
      const a1 = (sd?.deals ?? []).filter((d) => /^sample-(deal|jv|sma)-\d+$/.test(d.id)).map((d) => d.inputs).find((i) => i.propertyName === "Airport Flex Park"), capJobs = (a1?.construction?.jobs ?? []).filter((x) => x.category === "Capital Improvements");
      check(capJobs.some((x) => x.name === "LED lighting" && x.invoiced === 6000 && (x.invoices ?? []).length > 0) && capJobs.some((x) => x.name === "Roof replacement, Building B" && x.invoiced === 99000), "1.1.30 saved: the sample capital jobs the plan's spent is read from (Airport Flex Park: roof $99,000 and LED lighting $6,000)");
      const ven = (sd?.deals ?? []).filter((d) => /^sample-(deal|jv|sma)-\d+$/.test(d.id)).map((d) => d.inputs).filter((i) => i.sampleVenture);
      check(ven.length === 4 && ven.every((i) => sum(i.uwBaseline?.inputs?.capitalProjects ?? [], (x) => x.budget) === i.uwBaseline?.inputs?.capexBudget && (i.uwBaseline?.inputs?.units ?? []).every((u) => u.use)), "1.1.30 saved: the joint venture's and separate account's closing models hold the projects and the unit mix too");
    }
  }
  {
    // 1.1.28: the two portfolios' remaining tab data, as actually saved.
    const va = (sd?.deals ?? []).filter((d) => /^sample-(jv|sma)-\d+$/.test(d.id)), heldA = va.filter((d) => d.id !== "sample-jv-1"), soldA = va.find((d) => d.id === "sample-jv-1")?.inputs;
    check(va.length === 4 && va.every((d) => (d.inputs.businessPlan?.revisions ?? []).length === 1 && Object.keys(d.inputs.businessPlan.actuals ?? {}).length > 30 && d.inputs.businessPlan.revisions[0].budget?.years?.length === 4), `1.1.28 saved: each of the four assets has its business plan, closing budget and monthly actuals (${va.map((d) => Object.keys(d.inputs.businessPlan?.actuals ?? {}).length).join()})`);
    check(heldA.length === 3 && heldA.every((d) => (d.inputs.leasing?.prospects ?? []).filter((p) => String(p.id).startsWith("sample-lp-")).length > 3 && d.inputs.leasingManager) && !(soldA?.leasing?.prospects ?? []).length, `1.1.28 saved: leasing prospects and a leasing manager on the three held assets, none on the sold one (${heldA.map((d) => d.inputs.leasing?.prospects?.length).join()})`);
    check(heldA.every((d) => d.inputs.units.filter((u) => u.sampleCreditStory).length === 1) && heldA.find((d) => d.id === "sample-jv-2").inputs.units.find((u) => u.sampleCreditStory).credit.flags.some((f) => f.status === "open") && heldA.find((d) => d.id === "sample-jv-3").inputs.units.find((u) => u.sampleCreditStory).credit.records.some((r) => r.result === "conditional"), "1.1.28 saved: one tenant credit story on each held asset (an open flag, a conditional screening, a missing record)");
    check(heldA.every((d) => { const pm = d.inputs.propertyMgmt ?? {}; return pm.parcels?.length === 1 && pm.bills?.length === 3 && pm.policies?.length === 3 && pm.items?.length === 4 && pm.contracts?.length === 4; }) && !soldA?.propertyMgmt, "1.1.28 saved: Property Management rows on the three held assets, none on the sold one");
    const vf = ["Sample Industrial Venture I", "Sample Separate Account A"].map((n) => sd?.funds?.[n]);
    const prop = (t) => (t?.distributions?.proposals ?? []).filter((x) => x.status === "proposed");
    check(vf.every((t) => Object.keys(t?.delinquency?.months ?? {}).length === 2 && prop(t).length === 1 && prop(t)[0].amount > 100000), `1.1.28 saved: each portfolio has two months of aged receivables and last quarter's distribution proposal (${vf.map((t) => Math.round(prop(t)[0]?.amount ?? 0)).join()})`);
    // 1.1.37 (version 20): Rent Delinquency's sample status, next step and notes, on what is saved, for every tenant past due in the three sample portfolios; and CAM and a late fee among Model Fund I's charges.
    {
      const RDq = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/rentDelinquency.js");
      const tabs = ["Model Fund I", "Sample Industrial Venture I", "Sample Separate Account A"].map((n) => RDq.delinquencyTab(n, sd?.funds?.[n]?.delinquency, (sd?.deals ?? []).filter((d) => d.inputs?.fundName === n)));
      check(tabs.every((t) => t && t.tenants.length > 0 && t.tenants.every((x) => x.work.status && x.work.nextBy && x.work.history.length > 0 && x.work.history.every((e) => e.by === "Sample data (fictional)"))), `1.1.37 saved: every tenant past due has a sample status, next step and notes (${tabs.map((t) => t?.tenants.length).join()} tenants)`);
      const by = Object.fromEntries((tabs[0]?.byCharge ?? []).map((c) => [c.key, c.pastDue]));
      check(by.cam > 0 && by.late > 0 && Math.abs(by.rent + by.cam + by.late - tabs[0].totals.pastDue) < 0.02, `1.1.37 saved: Model Fund I's past due includes CAM and a late fee (${by.rent}, ${by.cam}, ${by.late})`);
      check(tabs[0].tenants.every((x) => x.manager !== RDq.NOT_ASSIGNED), "1.1.37 saved: each of them has a property manager");
    }
    const paidP = (vf[0]?.distributions?.proposals ?? []).filter((x) => x.status === "paid"), act = (vf[0]?.capitalActivity ?? []).filter((a) => a.type === "distribution"), cl = soldA?.dispositions?.[0]?.closing;
    check(paidP.length === 1 && act.length === 1 && act[0].id === paidP[0].activityId && Math.abs(paidP[0].amount - cl.net) < 0.01 && Math.abs(paidP[0].lp + paidP[0].gp - paidP[0].amount) < 0.02 && paidP[0].paidDate === "2026-07-15" && !(vf[1]?.capitalActivity ?? []).length, `1.1.28 saved: the sale's net proceeds are recorded as paid to the partners per the waterfall, on the joint venture only (LP ${Math.round(paidP[0]?.lp ?? 0)}, GP ${Math.round(paidP[0]?.gp ?? 0)})`);
    check(va.every((d) => d.inputs.uwBaseline?.inputs && (d.inputs.units ?? []).some((u) => (u.laterLeases ?? []).length)) && va.find((d) => d.id === "sample-jv-3").inputs.units.filter((u) => u.moveOut).length === 1, "1.1.28 saved: what earlier versions added is still there (the closing model, the leases signed since, the move-out)");
    check(va.length === 4 && va.every((d) => d.inputs.exitOnForwardNoi === true && d.inputs.uwBaseline.inputs.exitOnForwardNoi === true), `1.3.3.5.1 saved (version 34): the four venture assets carry the sale-pricing setting, on the asset and on its frozen underwriting (${va.filter((d) => d.inputs.exitOnForwardNoi === true).length} of ${va.length})`);
    check(!(soldA?.dispositions?.[0]?.closing && "uw" in soldA.dispositions[0].closing), "1.3.3.5.1 saved: the sold sample asset has a frozen underwriting, so its closing carries no second copy");
  }
  {
    // 1.1.27: what this version adds, as actually stored and saved.
    const title = (d) => d.title ?? "", onAsset = (id) => venDocs.filter((d) => d.deal_id === id);
    const fundDocs = venDocs.filter((d) => !d.deal_id && !/^\[gp-agreement:/.test(title(d))), venGpa = venDocs.filter((d) => /^\[gp-agreement:/.test(title(d)));
    check(venDocs.length === 13 && venDocs.every((d) => d.abstract), `1.1.27: 13 documents of the joint venture and separate account, each with its abstract (${venDocs.length})`);
    check(fundDocs.length === 2 && fundDocs.map((d) => `${d.fund_name}:${d.abstract?.doc_type}`).sort().join() === "Sample Industrial Venture I:jva,Sample Separate Account A:sma", `1.1.27: the JVA is filed on the joint venture and the SMA on the separate account (${fundDocs.map((d) => `${d.fund_name}:${d.abstract?.doc_type}`).join("; ")})`);
    const appr = venDocs.filter((d) => d.abstract?.doc_type === "appraisal");
    check(appr.length === 4 && new Set(appr.map((d) => d.deal_id)).size === 4, `1.1.27: an appraisal on each of the four assets (${appr.length})`);
    const closing = onAsset("sample-jv-1").filter((d) => /^\[sale:/.test(title(d))), soldNow = sd?.deals?.find((d) => d.id === "sample-jv-1")?.inputs;
    check(closing.length === 3 && closing.every((d) => title(d).startsWith("[sale:sample-jv-1-sale-1] ")) && /Closing statement/.test(closing.map(title).join()) && /Post-closing true-up/.test(closing.map(title).join()) && /Distribution notice/.test(closing.map(title).join()) && soldNow?.dispositions?.length === 1 && soldNow.dispositions[0].stage === "closed", `1.1.27: the closing statement, true-up and distribution notice are filed on the closed sale; no new sale is started (${closing.map(title).join(" | ").slice(0, 200)})`);
    const fac = venDocs.filter((d) => /^\[fact:phase[12]\] /.test(title(d)));
    check(fac.length === 2 && fac.every((d) => d.deal_id === "sample-jv-3"), `1.1.27: the Phase I and Phase II are filed on the asset whose Phase I recognized a condition (${fac.length})`);
    const ag = (sd?.gpPartners?.agreements ?? []).filter((a) => ["gpa-sample-jv", "gpa-sample-sma"].includes(a.id));
    check(venGpa.length === 2 && ag.length === 2 && ag.every((a) => venGpa.some((d) => d.id === a.docId && title(d).startsWith(`[gp-agreement:${a.partnerId}] `)) && a.status === "checked") && (sd?.gpPartners?.agreements ?? []).length === 4, `1.1.27: each outside GP partner's agreement is filed and linked to the agreement already on the list, not added twice (${(sd?.gpPartners?.agreements ?? []).length} agreements)`);
    const venA = (sd?.deals ?? []).filter((d) => /^sample-(jv|sma)-\d+$/.test(d.id));
    check(venA.length === 4 && venA.every((d) => Object.keys(d.inputs.building ?? {}).length >= 20 && Object.keys(d.inputs.site ?? {}).length >= 15) && venA.find((d) => d.id === "sample-jv-3").inputs.site.phase2Result === "Clean", "1.1.27 saved: building and site facts on the four assets, with the clean Phase II");
    const moved = venA.flatMap((d) => d.inputs.units.filter((u) => u.moveOut).map((u) => `${d.id}:${u.moveOut.date}`));
    check(moved.join() === "sample-jv-3:2026-08-31", `1.1.27 saved: one tenant moved out with no replacement, on the asset behind plan (${moved.join()})`);
    const mfA = (sd?.deals ?? []).filter((d) => d.id.startsWith("sample-deal-"));
    check(mfA.length === 9 && mfA.every((d) => d.inputs.cmFeeBasis === "spend" && (!d.quick || d.quick.cmFeeBasis === "spend")) && mfA.find((d) => d.id === "sample-deal-1").inputs.icApproved?.irr === 31.9, `1.1.27 saved (the return restated in 1.1.32 for the loan holdback): Model Fund I's nine assets charge construction management on construction spending, and the IC approval states the return on that basis (${mfA.filter((d) => d.inputs.cmFeeBasis === "spend").length} of ${mfA.length}; screening copies ${mfA.map((d) => d.quick?.cmFeeBasis ?? "none").join()}; IC ${mfA.find((d) => d.id === "sample-deal-1")?.inputs.icApproved?.irr}%)`);
    const icDocs = mfDocs.filter((d) => (d.files ?? []).some((f) => /airport-flex-ic-(memo|presentation)\.pdf/.test(f.name)));
    check(icDocs.length === 2, `1.1.27: one IC memo and one IC presentation (${icDocs.length})`);
  }
  {
    // 1.1.26: the sample joint venture and separate account, as actually saved.
    const jv = sd?.funds?.["Sample Industrial Venture I"], sma = sd?.funds?.["Sample Separate Account A"];
    check(jv?.type === "Joint Venture" && jv.partnerName === "Example Pension Fund" && jv.targetEquity === 85_000_000 && jv.mgmtFeePct === 0.75 && jv.prefPct === 8 && jv.gpCommitPct === 10 && JSON.stringify(jv.tiers.map((t) => [t.irrThreshold, t.gpSplit])) === "[[14,20],[null,30]]", `saved: the joint venture with its terms (${jv?.type}, ${jv?.targetEquity}, fee ${jv?.mgmtFeePct})`);
    check(sma?.type === "Separate Account" && sma.clientName === "Fictional Insurance Company" && sma.targetEquity === 30_000_000 && sma.mgmtFeePct === 1.25 && sma.prefPct === 8, `saved: the separate account with its terms (${sma?.type}, fee ${sma?.mgmtFeePct})`);
    const party = (t) => (t?.gpParties ?? []).find((g) => g.who === "external");
    check(party(jv)?.name === "Placeholder Capital Partners LP" && party(jv).capitalPct === 50 && party(jv).promotePct === 25 && party(sma)?.name === "Demo Holdings Family Office" && party(sma).capitalPct === 50 && party(sma).promotePct === 25, "saved: each portfolio's outside GP partner funds half the GP capital and takes a quarter of the promote");
    const gpSaved = sd?.gpPartners ?? sd?.settings?.gpPartners;
    check((gpSaved?.agreements ?? []).filter((a) => ["gpa-sample-jv", "gpa-sample-sma"].includes(a.id) && a.status === "checked").length === 2, `saved: the two agreements are in the firm's GP partner list (${(gpSaved?.agreements ?? []).map((a) => a.id).join(", ")})`);
    const va = (sd?.deals ?? []).filter((d) => /^sample-(jv|sma)-\d+$/.test(d.id));
    const by = (id) => va.find((d) => d.id === id)?.inputs;
    check(va.length === 4 && va.filter((d) => d.inputs.fundName === "Sample Industrial Venture I").length === 3 && by("sample-sma-1")?.fundName === "Sample Separate Account A" && va.every((d) => d.inputs.units.length >= 60 && d.inputs.units.length <= 80 && d.inputs.purchasePrice >= 48_000_000 && d.inputs.purchasePrice <= 51_000_000), `saved: four assets of about $50,000,000 with 60 to 80 units (${va.map((d) => `${d.id}:${d.inputs.units.length}`).join(", ")})`);
    check(va.every((d) => d.inputs.units.some((u) => (u.laterLeases ?? []).length > 0) && d.inputs.uwBaseline?.inputs?.units?.length === d.inputs.units.length), "saved: each has leases signed since purchase and its closing model kept as the underwriting baseline");
    const sold = by("sample-jv-1");
    check(sold?.acquisitionDate === "2022-06-15" && sold.dispositions?.[0]?.stage === "closed" && sold.dispositions[0].closing?.date === "2026-06-30" && sold.realizedSaleDate === "2026-06-30" && sold.realizedSalePrice === sold.dispositions[0].closing.price, `saved: the asset bought 6/15/2022 was sold 6/30/2026 (${sold?.dispositions?.[0]?.closing?.price})`);
    // 1.2.7 (version 26): the sold sample asset's lock history, on what is saved: one unlock with its reason, then locked again; the asset is locked today.
    {
      const SL127 = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/soldLock.js");
      const h = sold?.soldLock?.history ?? [], info = SL127.lockInfo(sold ?? {}, new Date().toISOString());
      check(h.length === 2 && h[0].action === "unlock" && !!h[0].reason && h[1].action === "lock" && h[0].at > "2026-06-30" && info.locked && !info.open, `1.2.7 saved: the sold sample asset has its lock history (unlocked once with a reason, locked again) and is locked (${h.map((e) => e.action).join(", ")})`);
    }
    // 1.2.11 (version 28): the valuation method on the sample assets, on what is saved: one of each besides the starting method, and no rate of the sample's own.
    {
      const vm = (n) => (sd?.deals ?? []).find((d) => d.id === `sample-deal-${n}`)?.inputs?.valueMethod;
      check(vm(1) === undefined && vm(2)?.method === "term" && vm(3)?.method === "initial" && vm(4)?.method === "hardcore" && [2, 3, 4].every((n) => Object.keys(vm(n)).join() === "method"), `1.2.11 saved: the sample assets carry a valuation method and no rates of their own (${[1, 2, 3, 4].map((n) => vm(n)?.method ?? "starting").join(", ")})`);
    }
    const behind = by("sample-jv-3");
    const lastMark = Object.entries(sd?.valuations?.["sample-jv-3"] ?? {}).sort().at(-1)?.[1]?.value;
    check(behind && lastMark > 0 && lastMark < behind.purchasePrice + (behind.capexBudget ?? 0) && behind.units.filter((u) => u.leaseStatus !== "occupied" && !(u.laterLeases ?? []).length).length >= 15, `saved: the asset behind plan is marked below cost and still has vacant units (${lastMark})`);
    check(["sample-jv-1", "sample-jv-2", "sample-jv-3", "sample-sma-1"].every((id) => Object.keys(sd?.valuations?.[id] ?? {}).length >= 4), "saved: every one of the four has its marks");
    const rows = (sd?.pipeline?.deals ?? []).filter((r) => /^sample-pl-jv-/.test(r.id));
    check(rows.length === 2 && rows.every((r) => (r.underwritings ?? []).length === 1 && r.underwritings[0].fund === "Sample Industrial Venture I" && (sd.deals ?? []).some((d) => d.id === r.underwritings[0].dealId)) && rows.map((r) => r.stage).sort().join() === "loi,psa", `saved: two joint venture pipeline deals, one under contract and one at LOI, each screened (${rows.map((r) => r.stage).join(", ")})`);
  }
  {
    // 1.1.22: the fund-level sample records, as actually saved.
    const mf9 = sd?.funds?.["Model Fund I"] ?? {}, own = [...(sd?.deals ?? []), ...(sd?.savedDeals ?? [])].filter((d) => /^(sample-deal-|test-)/.test(String(d.id)) && d.inputs?.fundName === "Model Fund I" && d.inputs?.acquisitionDate <= new Date().toISOString().slice(0, 10)); // 1.3.3.5.2 (E31): the test scenario's assets too
    const ca = mf9.capitalActivity ?? [];
    check(ca.length === own.length && ca.every((a) => a.type === "draw" && a.amount > 0 && own.some((d) => a.purpose === `acq:${d.id}` && a.date === d.inputs.acquisitionDate)), `1.1.22: one sub line draw per purchase is saved, the test scenario's purchases too (${ca.length} of ${own.length})`);
    const selling = (sd?.deals ?? []).filter((d) => (d.inputs?.dispositions ?? []).some((x) => ["preparing", "marketing", "offers", "contract"].includes(x.stage))).map((d) => d.id).sort();
    check(JSON.stringify(Object.keys(mf9.sellHold?.decisions ?? {}).sort()) === JSON.stringify(selling) && selling.length > 0, `1.1.22: Sell now is saved on the assets being sold (${Object.keys(mf9.sellHold?.decisions ?? {})})`);
    const pv = mf9.fundPlan?.versions ?? [];
    check(pv.length === 1 && pv[0].label === "Original plan" && Number.isFinite(pv[0].returns?.netLpIrr) && Math.abs((mf9.fundPlanTargets?.netIrrPct ?? NaN) - pv[0].returns.netLpIrr) < 0.006, `1.1.22: the original fund plan and its targets are saved (${pv.length} version, target ${mf9.fundPlanTargets?.netIrrPct})`);
    const iss = mf9.reports?.issued ?? [];
    check(iss.length === 1 && iss[0].kind === "internal" && (iss[0].report?.portfolio ?? []).length > 0 && !!iss[0].report?.benchmarks, `1.1.22: last quarter's internal report is saved as issued, with its benchmark section (${iss.length}, ${iss[0]?.quarter})`);
    const bm = sd?.comps?.benchmarks ?? {};
    check(Object.keys(bm.index ?? {}).length === 3 && Object.keys(bm.vintage ?? {}).length === 2 && Object.keys(bm.monthly ?? {}).length === 7, `1.1.22: the sample benchmark series are saved (${Object.keys(bm.index ?? {}).length} indexes, ${Object.keys(bm.vintage ?? {}).length} vintage sources, ${Object.keys(bm.monthly ?? {}).length} monthly)`);
    const screened = (sd?.deals ?? []).some((d) => d.pipelineId === "sample-pl-1" && !d.inputs?.fundName);
    check(((mf9.impactScenarios ?? []).length === 1) === screened, `1.1.22: a Portfolio Impact scenario is saved when the firm has the screened pipeline deal (${(mf9.impactScenarios ?? []).length} saved; screened: ${screened})`);
  }
  const withCredit = (sd?.deals ?? []).filter((d) => (d.inputs?.units ?? []).some((u) => u.credit)).length;
  check(withCredit >= 5 && sd?.gpPartners?.partners?.filter((x) => !/^gpp-sample-/.test(x.id)).length === 2 && gpa.length === 2 && (sd?.gpPartners?.agreements ?? []).filter((a) => a.status === "checked" && !/^gpa-sample-/.test(a.id)).length === 2 && sd.gpPartners.partners.length === 4, `tenant credit on ${withCredit} assets; Model Fund I's 2 GP partners with their 2 agreements switched on, and the 2 partners of the joint venture and separate account`);
  const parties = (sd?.funds?.["Model Fund I"]?.gpParties ?? []).filter((x) => x.partnerId);
  const fcp = parties.find((x) => /Fictional Capital/.test(x.name)), sfo = parties.find((x) => /Sample Family/.test(x.name));
  check(fcp?.capitalPct === 40 && sfo?.terms?.[0]?.dealId && sfo.terms[0].capitalPct === 50, `the fund's GP parties match the agreements: Fictional Capital Partners 40% of GP capital fund-wide; Sample Family Office 50% on Granite Ave only (${JSON.stringify(parties.map((x) => [x.name, x.capitalPct]))})`);
  const snda = ["sample-deal-1", "sample-deal-2"].map((k) => { const i = sd?.deals?.find((d) => d.id === k)?.inputs ?? {}; const st = (i.units ?? []).map((u) => u.snda?.status).filter(Boolean); return `${i.loanTerms?.sndaRule}:${st.filter((x) => x === "signed").length}/${st.filter((x) => x === "requested").length}`; }).join();
  check(snda === "all:2/2,all:2/2", `1.1.18: the SNDA rule and each lease's status are saved on the two assets with a sample loan agreement (${snda})`);
  {
    // 1.1.21: what the load saved, not what the builder makes (AGENTS.md: no manual loading).
    const sa = (sd?.deals ?? []).filter((d) => d.id.startsWith("sample-deal-"));
    const pmOk = sa.filter((d) => ["parcels", "bills", "policies", "items", "contracts"].every((k) => (d.inputs.propertyMgmt?.[k] ?? []).length > 0)).length;
    const rsOk = sa.filter((d) => (d.inputs.research ?? []).some((r) => r.type === "rent_survey" || r.type === "market")).length;
    const steps = sa.filter((d) => (d.inputs.units ?? []).filter((u) => (u.rentSteps ?? []).length > 0).length === 1).length;
    check(sa.length === 9 && pmOk === 9, `1.1.21: every sample asset is saved with its Property Management rows (${pmOk} of ${sa.length})`);
    const canHave = sa.filter((d) => (d.inputs.leasing?.comps ?? []).length > 0 || (sd?.comps?.market?.stats ?? []).some((x) => x.submarketId === d.inputs.submarketId)).length;
    check(rsOk === canHave, `1.1.21: third-party research is saved on every asset the firm holds rent comps or market data for (${rsOk} of ${canHave})`);
    check(steps === 9, `1.1.21: every sample asset is saved with its sample lease's rent steps on one unit (${steps} of ${sa.length})`);
    const rsFiles = sa.flatMap((d) => (d.inputs.research ?? []).filter((r) => r.fileName).map((r) => `[research:${r.id}] ${r.fileName}`));
    check(rsFiles.length === rsDocs.length && rsFiles.every((t) => rsDocs.some((d) => d.title === t)), "1.1.21: a market report is filed only under a research item that names it");
  }
  check((sd?.deals ?? []).filter((d) => d.id.startsWith("sample-deal-")).every((d) => Object.keys(d.inputs.building ?? {}).length >= 20 && Object.keys(d.inputs.site ?? {}).length >= 15), "1.1.17: every sample asset is saved with its building and site facts");
  const d1 = sd?.deals?.find((d) => d.id === "sample-deal-1")?.inputs, mf = sd?.funds?.["Model Fund I"];
  check(d1?.loanTerms?.lender === "Desert Mountain Bank" && d1?.dealTerms?.psaDate === "2025-11-14" && d1?.executedCaps?.[0]?.provider === "Atlas Derivatives Bank" && d1?.icApproved?.approval_date === "2025-12-18", "the terms the documents state are on the asset (lender, contract dates, executed cap, IC approval)");
  check((sd?.deals ?? []).filter((d) => d.id.startsWith("sample-deal-")).every((d) => d.inputs.propertyManager && d.inputs.propertyManagementFirm?.type === "sponsor"), "every sample asset has a property manager");
  check((mf?.entities ?? []).length === 11 && mf.entities.some((e) => e.name === "Model Fund I, L.P.") && (mf?.limits ?? []).length === 8, `Model Fund I has its legal entities and the LPA's limits (${mf?.entities?.length} entities, ${mf?.limits?.length} limits)`);
  // The sales in progress: the earlier, empty sample sale keeps its id and now holds what the documents state.
  const s9 = sd?.deals?.find((d) => d.id === "sample-deal-2")?.inputs?.dispositions ?? [], s3 = sd?.deals?.find((d) => d.id === "sample-deal-3")?.inputs?.dispositions ?? [];
  check(s9.length === 1 && s9[0].id === "oldsale" && s9[0].stage === "contract" && s9[0].bovs.length === 1 && s9[0].offers.length === 1 && s9[0].contract.closingDate === "2027-01-20" && !s9[0].closing, `Route 9's sample sale kept its id and is under contract as its documents state (BOV $${s9[0]?.bovs?.[0]?.price?.toLocaleString("en-US")}, offer $${s9[0]?.offers?.[0]?.price?.toLocaleString("en-US")}, closing ${s9[0]?.contract?.closingDate}); nothing is sold`);
  check(s3.length === 1 && s3[0].stage === "offers" && saleDocs.length === 10 && saleDocs.filter((d) => /Listing agreement|Offering memo|Estoppel/.test(d.title)).every((d) => d.deal_id === "sample-deal-3" && d.title.startsWith(`[sale:${s3[0].id}]`)) && saleDocs.filter((d) => d.deal_id === "sample-deal-2").every((d) => d.title.startsWith("[sale:oldsale")) && !saleDocs.some((d) => /closing/.test(d.title)), "the 10 sale documents are filed on those sales (Route 9's on the sale it already had; 1.1.23's listing agreement, offering memo and estoppel on Harbor Light's); the earlier closing statement is gone");
  // 1.1.36: with record saving the note goes to the database's change log with the save (the working log is not re-saved).
  check(DB.saves.some((s) => (s.changes ?? []).some((c) => /sample data updated automatically/.test(JSON.stringify(c)))), "logged in the change log");
  // 1.1.36 (version 19): the IC memo is the new copy, once, and its file is the one in the repository.
  const ic = docs.filter((d) => d.deal_id === "sample-deal-1" && names(d).includes("airport-flex-ic-memo.pdf"));
  check(ic.length === 1 && ic[0].id !== "old-icmemo" && ic[0].abstract?.app?.made_with === "Sample (fictional)", `version 19: the earlier IC memo was replaced by the one that lists the capital projects (${ic.length} on file)`);
  // A second open: already current, so nothing is added.
  const nDocs = docs.length, nUp = uploads.length;
  await p.reload();
  await p.waitForTimeout(9000);
  check(docs.length === nDocs && uploads.length === nUp && !(await notice().isVisible().catch(() => false)), "opening again adds nothing");
  check(errs.length === 0, `no page errors${errs.length ? ": " + errs.slice(0, 2).join(" / ") : ""}`);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exitCode = fails ? 1 : 0;
})();
