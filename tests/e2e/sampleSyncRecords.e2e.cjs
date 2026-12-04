// 1.1.14: the automatic sample load on a firm saved record by record, with the
// production save timing (the 2-minute autosave, not the 1-second test one).
// On the firm's live data (11/27) version 3 saved the fund's terms but not the
// nine assets' changes. Cause: the asset changes sat unsaved while the
// documents uploaded; moving to another tab then showed the unsaved-changes
// box, and Discard changes threw them away while the load carried on. Here
// the person moves to another tab mid-load; the asset changes must still be
// saved, and the version recorded. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const Q = j(R + "/lib/records.js");

const SF = j(R + "/lib/sampleFund.js"); const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const data = FX.workspaceData();
// a fund as 1.1.12 left it: assets without the 1.1.13 terms, version 2
const built = SF.buildSampleFund({ todayISO: "2026-11-27", docTerms: false });
const bd = built.deals ?? built.built ?? built;
data.deals = (Array.isArray(bd) ? bd : []).map((d) => { const i = { ...d.inputs }; delete i.propertyManager; delete i.propertyManagementFirm; delete i.dispositions; return { id: d.id, inputs: i }; });
data.funds = { "Model Fund I": { ...DEFAULT_FUND_TERMS, name: "Model Fund I", targetEquity: 100000000, sampleDataVersion: 2 } };
data.activeDealId = "sample-deal-1";
let uploading = false, discarded = false, sawDialog = false;
const rows = Q.recordsFromData(data).map((r) => ({ ...r, deleted: false, version: 2, updated_at: "2026-11-22T20:00:00Z", updated_by_email: "t@example.com" }));
// A deal deleted earlier: kept in the database, marked deleted (Recently deleted).
rows.push({ kind: "deal", key: "gone-1", sort: 99, data: { ...data.deals[1], id: "gone-1", inputs: { ...data.deals[1].inputs, propertyName: "Fictional Retired Dock" } }, deleted: true, version: 3, updated_at: "2026-11-21T18:00:00Z", updated_by_email: "colleague@example.com" });
const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 19, updated_at: "2026-11-22T20:00:00Z" };
const legacy = { data: { ...data, deals: data.deals.map((d) => (d.id === "deal-1" ? { ...d, inputs: { ...d.inputs, propertyName: "Edited in the old app" } } : d)) }, version: 20 };

const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const saves = [];
const blindSaves = []; // saves that tried to replace a live record without its version
let conflictOnce = null; // { kind, key } to refuse once
const workspaceSaves = [];
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const nameInput0 = async (p) => p.locator("aside div.flex.flex-col", { has: p.locator("label", { hasText: /^Property Name$/ }) }).locator("input").inputValue().catch((e) => "ERR " + e.message.slice(0, 80));
const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  const errs = [];
  await ctx.addInitScript((v) => {
    localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v);
    window.__BAYWISE_TEST__ = true; Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request();
    const u = decodeURIComponent(req.url());
    const acc = req.headers()["accept"] || "";
    const single = acc.includes("vnd.pgrst.object");
    let body = "[]";
    let status = 200;
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      if (conflictOnce && p.items.some((i) => i.kind === conflictOnce.kind && i.key === conflictOnce.key)) {
        const c = conflictOnce;
        conflictOnce = null;
        const row = findRow(c.kind, c.key);
        row.version += 1;
        row.data = { ...row.data, inputs: { ...row.data.inputs, propertyName: "Renamed by a colleague", city: "Colleague City" } };
        row.updated_by_email = "colleague@example.com";
        status = 400;
        body = JSON.stringify({ code: "40001", message: `conflict: ${c.kind}/${c.key} is at version ${row.version}`, details: null, hint: null });
      } else if (p.items.some((i) => i.expected_version == null && findRow(i.kind, i.key) && !findRow(i.kind, i.key).deleted)) {
        // 1.1.15, as save_records does: a save with no version can't replace a live record.
        const i = p.items.find((x) => x.expected_version == null && findRow(x.kind, x.key) && !findRow(x.kind, x.key).deleted);
        blindSaves.push(`${i.kind}/${i.key}`);
        status = 400;
        body = JSON.stringify({ code: "40001", message: `conflict: ${i.kind}/${i.key} is at version ${findRow(i.kind, i.key).version}`, details: null, hint: null });
      } else {
        saves.push({ at: Date.now(), ...p });
        body = JSON.stringify(p.items.map((i) => {
          const row = findRow(i.kind, i.key);
          if (row) { row.version += 1; if (i.data) row.data = i.data; if (i.sort != null) row.sort = i.sort; row.deleted = !!i.deleted; return { kind: i.kind, key: i.key, version: row.version }; }
          rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data, deleted: false, version: 1 });
          return { kind: i.kind, key: i.key, version: 1 };
        }));
      }
    } else if (u.includes("/rpc/save_workspace")) { workspaceSaves.push(1); body = "1"; }
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/firm_records")) {
      const kind = u.match(/kind=eq\.([^&]+)/)?.[1];
      const key = u.match(/key=eq\.([^&]+)/)?.[1];
      body = kind ? JSON.stringify(findRow(kind, key) ?? null) : JSON.stringify(rows);
    } else if (u.includes("/storage/v1/object/")) { body = JSON.stringify({ Key: "x" });
    } else if (u.includes("/rpc/save_deal_abstract") || u.includes("/rpc/save_lease_abstract")) { body = '"abstracted"';
    } else if (u.includes("/deal_documents") || u.includes("/lease_documents") || u.includes("/lease_credit_documents")) {
      if (req.method() === "POST" && u.includes("/deal_documents")) uploading = true;
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; body = single ? JSON.stringify(row) : JSON.stringify([row]); } else body = "[]";
    } else if (u.includes("/workspaces")) {
      if (u.includes("select=data")) body = single ? JSON.stringify(legacy) : JSON.stringify([legacy]);
      else body = single ? JSON.stringify(firm) : JSON.stringify([firm]);
    } else if (u.includes("/audit_log")) body = "[]";
    r.fulfill({ status, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);

  // While the documents upload, the person moves to another tab. If the box
  // about unsaved changes appears, they choose Discard changes.
  for (let i = 0; i < 240; i++) {
    await p.waitForTimeout(250);
    if (uploading && !discarded) {
      discarded = true;
      await FX.openTab(p, "Debt").catch(() => {});
      const dlg = p.getByTestId("leave-dialog");
      if (await dlg.isVisible().catch(() => false)) { sawDialog = true; await dlg.getByRole("button", { name: "Leave without saving" }).click(); }
    }
    if (saves.some((s) => s.items.some((x) => x.kind === "fund" && x.data?.sampleDataVersion >= 3))) break;
  }
  await p.waitForTimeout(4000);
  const fund = findRow("fund", "Model Fund I");
  const assets = rows.filter((r) => r.kind === "deal" && r.key.startsWith("sample-deal-"));
  check(discarded, `the person moved to another tab during the load (${sawDialog ? "the unsaved-changes box appeared and they chose Discard" : "no unsaved-changes box: the asset changes were already saved"})`);
  {
    // 1.1.26: the sample joint venture and separate account, in the saved records.
    const jv = findRow("fund", "Sample Industrial Venture I")?.data, sma = findRow("fund", "Sample Separate Account A")?.data;
    const va = rows.filter((r) => r.kind === "deal" && /^sample-(jv|sma)-\d+$/.test(r.key));
    check(jv?.type === "Joint Venture" && jv.mgmtFeePct === 0.75 && sma?.type === "Separate Account" && sma.mgmtFeePct === 1.25 && (jv.gpParties ?? []).some((g) => g.who === "external" && g.promotePct === 25), `the joint venture and separate account are saved as their own records (${jv?.type}, ${sma?.type})`);
    check(va.length === 4 && va.every((r) => (r.data?.inputs ?? r.data)?.units?.some((u) => (u.laterLeases ?? []).length > 0)), `their four assets are saved, each with leases signed since purchase (${va.map((r) => r.key).join(", ")})`);
    const sold = va.find((r) => r.key === "sample-jv-1"); const si = sold?.data?.inputs ?? sold?.data;
    check(si?.dispositions?.[0]?.stage === "closed" && si.realizedSaleDate === "2026-06-30", "the sold asset's closing is saved");
  }
  // 1.1.30 (version 15): capital projects and the unit mix, on what is saved.
  {
      const sum = (xs, f) => xs.reduce((s, x) => s + (Number(f(x)) || 0), 0);
      const bad = rows.filter((r) => r.kind === "deal" && /^sample-(deal|jv|sma)-\d+$/.test(r.key)).map((r) => r.data?.inputs ?? r.data).filter((i) => {
        const cp = i.capitalProjects ?? [], units = i.units ?? [], cap = i.businessPlan?.revisions?.at(-1)?.plan?.capital ?? null;
        if (Number(i.capexBudget) > 0 && (cp.length < 3 || sum(cp, (x) => x.budget) !== i.capexBudget || cp.filter((x) => x.type === "Contingency").length !== 1)) return true;
        if (cap && (cap.length !== cp.length || sum(cap, (x) => x.budget) !== i.capexBudget || cap.some((x) => x.source !== "underwriting"))) return true;
        if (units.length && (!units.every((u) => u.use && u.officeSF != null) || sum(units, (u) => u.officeSF) !== Number(i.building?.officeSF) || !i.mixTargets?.sf || !i.mixTargets?.rent)) return true;
        return false;
      });
      check(rows.filter((r) => r.kind === "deal" && /^sample-(deal|jv|sma)-\d+$/.test(r.key)).map((r) => r.data?.inputs ?? r.data).length === 13 && bad.length === 0, `1.1.30 saved: on all 13 sample assets the capital projects total the Capex Budget (in the plan too), every unit has a use and office SF adding up to the building's, and the mix targets are set (${rows.filter((r) => r.kind === "deal" && /^sample-(deal|jv|sma)-\d+$/.test(r.key)).map((r) => r.data?.inputs ?? r.data).length} assets${bad.length ? `; off: ${bad.map((i) => i.propertyName).join(", ")}` : ""})`);
      const a1 = rows.filter((r) => r.kind === "deal" && /^sample-(deal|jv|sma)-\d+$/.test(r.key)).map((r) => r.data?.inputs ?? r.data).find((i) => i.propertyName === "Airport Flex Park"), capJobs = (a1?.construction?.jobs ?? []).filter((x) => x.category === "Capital Improvements");
      check(capJobs.some((x) => x.name === "LED lighting" && x.invoiced === 6000 && (x.invoices ?? []).length > 0) && capJobs.some((x) => x.name === "Roof replacement, Building B" && x.invoiced === 99000), "1.1.30 saved: the sample capital jobs the plan's spent is read from (Airport Flex Park: roof $99,000 and LED lighting $6,000)");
      const ven = rows.filter((r) => r.kind === "deal" && /^sample-(deal|jv|sma)-\d+$/.test(r.key)).map((r) => r.data?.inputs ?? r.data).filter((i) => i.sampleVenture);
      check(ven.length === 4 && ven.every((i) => sum(i.uwBaseline?.inputs?.capitalProjects ?? [], (x) => x.budget) === i.uwBaseline?.inputs?.capexBudget && (i.uwBaseline?.inputs?.units ?? []).every((u) => u.use)), "1.1.30 saved: the joint venture's and separate account's closing models hold the projects and the unit mix too");
    }
  {
    // 1.1.33 (version 17), on what is saved: the removal of superseded documents is recorded on its own; Model Fund I's capital activity is the sample's own rows, each the asset's equity; every sample actual's lines add up to its NOI to the cent.
    const mfInputs = rows.filter((r) => r.kind === "deal" && /^sample-deal-\d+$/.test(r.key)).map((r) => [r.key, r.data?.inputs ?? r.data]);
    const ca = fund?.data?.capitalActivity ?? [];
    check(fund?.data?.sampleDocsRemovedFor === 35, `saved: the document removal is recorded for the current version (${fund?.data?.sampleDocsRemovedFor})`);
    // 1.3.3.5.2 (E31): the test scenario's assets (saved snapshots) have their entries too.
    const capInputs = [...mfInputs, ...rows.filter((r) => r.kind === "saved_deal" && /^test-/.test(r.key) && !r.deleted).map((r) => [r.key, r.data?.inputs ?? r.data])];
    check(ca.length === capInputs.length && ca.every((a) => /^sca-(sample-deal-\d+|test-.+)$/.test(a.id) && a.type === "draw" && a.amount > 0 && a.purpose === `acq:${a.id.slice(4)}` && capInputs.some(([k, i]) => k === a.id.slice(4) && i.acquisitionDate === a.date)), `1.1.33 saved: Model Fund I's capital activity is one sample line draw per purchase, on its purchase date, the test scenario's purchases too (${ca.length} of ${capInputs.length})`);
    const offCents = mfInputs.flatMap(([k, i]) => Object.entries(i.businessPlan?.actuals ?? {}).filter(([, L]) => Math.abs(L.rent + L.recoveries + L.vacancy + L.taxes + L.insurance + L.utilities + L.repairs + L.management + L.otherOpex - L.noi) >= 0.005).map(([m]) => `${k} ${m}`));
    check(mfInputs.some(([, i]) => Object.keys(i.businessPlan?.actuals ?? {}).length > 3) && offCents.length === 0, `1.1.33 saved: every sample actual's lines add up to its NOI to the cent (${offCents.length} months off${offCents.length ? ": " + offCents.slice(0, 3).join(", ") : ""})`);
  }
  { // 1.3.1 (version 33), on the saved settings record: the sample workflows in use, one for each sample pipeline deal and sample sale in progress.
    const st = findRow("settings", "main")?.data ?? rows.find((r) => r.kind === "settings")?.data ?? {};
    const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
    const SW = jj(FX.R + "/lib/sampleWorkflows.js");
    const subs = SW.sampleWorkflowSubjects({ pipelineDeals: st.pipeline?.deals ?? [], deals: rows.filter((r) => r.kind === "deal" && !r.deleted).map((r) => r.data) });
    const runs = st.workflows?.runs ?? [];
    check(subs.length >= 3 && runs.length === subs.length && runs.every((r) => SW.isSampleRun(r) && r.status === "open" && subs.some((x) => x.subject.id === r.subject.id && x.workflowId === r.workflowId)), `1.3.1 saved: the sample workflows are in the firm's settings record (${runs.length} of ${subs.length})`);
  }
  check(fund?.data?.sampleDataVersion === 35 && (fund.data.entities ?? []).length === 11, `the fund's version and legal entities are saved (version ${fund?.data?.sampleDataVersion}, ${(fund?.data?.entities ?? []).length} entities)`);
  {
    // 1.1.22: the fund-level sample records, in the saved fund record.
    const fd = fund?.data ?? {};
    const sampleDraws = (fd.capitalActivity ?? []).filter((a) => /^sca-sample-deal-/.test(a.id));
    check(sampleDraws.length === 9 && sampleDraws.every((a) => a.type === "draw" && assets.some((r) => a.purpose === `acq:${r.key}` && a.date === r.data.inputs.acquisitionDate)), `1.1.22: nine sub line draws for the nine sample assets are saved on the fund (${sampleDraws.length})`);
    check(JSON.stringify(Object.keys(fd.sellHold?.decisions ?? {}).sort()) === JSON.stringify(["sample-deal-2", "sample-deal-3", "sample-deal-6"]), `1.1.22: Sell now is saved on the three assets being sold (${Object.keys(fd.sellHold?.decisions ?? {})})`);
    check((fd.fundPlan?.versions ?? []).length === 1 && (Number.isFinite(fd.fundPlan.versions[0].returns?.netLpIrr) ? Math.abs(fd.fundPlanTargets?.netIrrPct - fd.fundPlan.versions[0].returns.netLpIrr) < 0.006 : !fd.fundPlanTargets) && (fd.reports?.issued ?? []).length === 1 && (fd.reports.issued[0].report?.portfolio ?? []).length > 0, `1.1.22: the original plan, its targets (when the plan has a net return) and an issued report are saved (${(fd.fundPlan?.versions ?? []).length} plan, ${(fd.reports?.issued ?? []).length} report, target ${JSON.stringify(fd.fundPlanTargets)}, ${(fd.reports?.issued?.[0]?.report?.portfolio ?? []).length} assets in the report)`);
    const bm = findRow("settings", "main")?.data?.comps?.benchmarks ?? rows.find((r) => r.kind === "settings")?.data?.comps?.benchmarks ?? {};
    check(Object.keys(bm.index ?? {}).length === 3 && Object.keys(bm.monthly ?? {}).length === 7, `1.1.22: the sample benchmark series are saved with the firm's settings (${Object.keys(bm.index ?? {}).length} indexes, ${Object.keys(bm.monthly ?? {}).length} monthly)`);
  }
  {
    // 1.1.23: the prospect with fixed terms and the research items of the remaining types, in the saved asset records.
    const a1 = findRow("deal", "sample-deal-1")?.data?.inputs ?? {}, a3 = findRow("deal", "sample-deal-3")?.data?.inputs ?? {};
    const dlp = (a1.leasing?.prospects ?? []).filter((x) => x.id === "sample-dlp-airport-flex-park-1");
    check(dlp.length === 1 && dlp[0].tenant === "Example Bike Works LLC" && dlp[0].proposedRentPSF > 0 && (a1.units ?? []).some((u) => u.id === dlp[0].unitId && u.leaseStatus !== "occupied"), `1.1.23: the prospect with fixed terms is saved once on Airport Flex Park's vacant unit (${dlp.length})`);
    const ids = (a) => (a.research ?? []).map((r) => r.id);
    check(["srs-1-environmental", "srs-1-pca", "srs-1-credit", "srs-1-zoning"].every((id) => ids(a1).includes(id)) && ids(a3).includes("srs-3-bov") && new Set(ids(a1)).size === ids(a1).length, `1.1.23: the research items of the remaining types are saved (Airport Flex: ${ids(a1).join(", ")}; Harbor Light: ${ids(a3).join(", ")})`);
  }
  const noPm = assets.filter((r) => !r.data.inputs.propertyManager).map((r) => r.key);
  check(assets.length === 9 && noPm.length === 0, `all nine assets are saved with their property manager${noPm.length ? " — missing on: " + noPm.join(", ") : ""}`);
  check(assets.every((r) => r.data.inputs.icApproved || r.data.inputs.lenderName) && ["sample-deal-2", "sample-deal-3", "sample-deal-6"].every((k) => (findRow("deal", k).data.inputs.dispositions ?? []).length === 1), "the document terms and the three sales in progress are saved on the assets");
  check(["sample-deal-2", "sample-deal-3", "sample-deal-6"].every((k) => { const i = findRow("deal", k).data.inputs; return (i.dispositions[0].comps?.comps ?? []).length > 0 && i.dispositions[0].comps.comps.length === (i.salesComps?.comps ?? []).length; }), "1.1.16: each sample sale is saved with its own comps, copied from the asset's acquisition comps");
  const snda = ["sample-deal-1", "sample-deal-2"].map((k) => { const i = findRow("deal", k).data.inputs; const st = (i.units ?? []).map((u) => u.snda?.status).filter(Boolean); return `${i.loanTerms?.sndaRule}:${st.filter((x) => x === "signed").length}/${st.filter((x) => x === "requested").length}`; }).join();
  check(snda === "all:2/2,all:2/2", `1.1.18: the two assets with a sample loan agreement are saved with the SNDA rule and each lease's status, two signed and two requested (${snda})`);
  {
    const pmOk = assets.filter((r) => ["parcels", "bills", "policies", "items", "contracts"].every((k) => (r.data.inputs.propertyMgmt?.[k] ?? []).length > 0)).length;
    const rsOk = assets.filter((r) => (r.data.inputs.research ?? []).length > 0).length;
    const steps = assets.filter((r) => (r.data.inputs.units ?? []).filter((u) => (u.rentSteps ?? []).length > 0).length === 1).length;
    check(pmOk === 9 && rsOk === 9 && steps === 9, `1.1.21: all nine assets are saved with Property Management rows, third-party research and their lease's rent steps (${pmOk}, ${rsOk}, ${steps})`);
  }
  check(assets.every((r) => Object.keys(r.data.inputs.building ?? {}).length >= 20 && Object.keys(r.data.inputs.site ?? {}).length >= 15), "1.1.17: all nine assets are saved with their building and site facts");
  check(blindSaves.length === 0, `no save tried to replace a live record without its version${blindSaves.length ? ` (${blindSaves.join(", ")})` : ""}`);
  check(errs.length === 0, `no page errors${errs.length ? ": " + errs.slice(0, 2).join(" / ") : ""}`);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exitCode = fails ? 1 : 0;
})();
