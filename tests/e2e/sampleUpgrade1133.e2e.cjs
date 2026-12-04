// 1.1.33: the automatic load on a firm exactly as 1.1.32 left it (sample data
// version 16), against a firm the new version builds fresh from the same
// starting point. 1.1.33 redefined figures that sample records were SAVED
// with (the value of an asset held at cost, the gross multiple, occupancy
// and WALT, the sample actuals' cents), so the load has to rebuild them.
// This test fails on any sample figure left stale. (The 1.1.31 to 1.1.32
// step is tests/e2e/sampleUpgrade1132.e2e.cjs.)
//
// It also checks what the load must NOT touch: a figure the person
// changed, a plan the person revised, and the person's own capital activity
// row and distribution proposal.
//
// Fixtures (fictional sample data, tests/fixtures/upgrade):
//   firm-base.json.gz       Model Fund I's nine assets before any load
//   firm-at-1.1.32.json.gz  the same firm after the released 1.1.32 loaded it
// Supabase mocked (the firm saved record by record).
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(R, "tests/fixtures/upgrade", f))).toString("utf8"));
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

async function load(b, rows) {
  const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 20, updated_at: "2026-11-22T20:00:00Z" };
  const now = Math.floor(Date.now() / 1000), b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sess = { access_token: `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
  const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  let lastSave = Date.now(), versionSeen = 0;
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__BAYWISE_TEST__ = true; window.__baywiseSampleSync = true; } catch {} }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request(), u = decodeURIComponent(req.url()), single = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      lastSave = Date.now();
      body = JSON.stringify(p.items.map((i) => {
        const row = findRow(i.kind, i.key);
        if (i.kind === "fund" && i.data?.sampleDataVersion) versionSeen = Math.max(versionSeen, i.data.sampleDataVersion);
        if (row) { row.version += 1; if (i.data) row.data = i.data; if (i.sort != null) row.sort = i.sort; row.deleted = !!i.deleted; return { kind: i.kind, key: i.key, version: row.version }; }
        rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data, deleted: false, version: 1 });
        return { kind: i.kind, key: i.key, version: 1 };
      }));
    } else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/firm_records")) { const kind = u.match(/kind=eq\.([^&]+)/)?.[1], key = u.match(/key=eq\.([^&]+)/)?.[1]; body = kind ? JSON.stringify(findRow(kind, key) ?? null) : JSON.stringify(rows); }
    else if (u.includes("/storage/v1/object/")) body = JSON.stringify({ Key: "x" });
    else if (u.includes("/rpc/save_deal_abstract") || u.includes("/rpc/save_lease_abstract")) body = '"abstracted"';
    else if (u.includes("/deal_documents") || u.includes("/lease_documents") || u.includes("/lease_credit_documents")) {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; body = single ? JSON.stringify(row) : JSON.stringify([row]); }
    } else if (u.includes("/workspaces")) body = single ? JSON.stringify(firm) : JSON.stringify([firm]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    await p.waitForTimeout(1000);
    if (versionSeen >= 20 && Date.now() - lastSave > 8000) break;
  }
  await ctx.close();
  return { rows, versionSeen, errs };
}

// Differences between two saved firms, ignoring what differs by run (time stamps, generated ids, document ids).
const NOISE = /(^|\.)(at|savedAt|importedAt|issuedAt|createdAt|updatedAt|checkedAt|addedAt|docId|termSheetDocId|realizedSaleDocId|activityId|id|dealId)$/;
function diff(a, b, p, out) {
  if (typeof a === "number" && typeof b === "number") { if (Math.abs(a - b) > 0.005) out.push(p); return; }
  if (Array.isArray(a) && Array.isArray(b)) { if (a.length !== b.length) out.push(`${p}[length ${a.length} / ${b.length}]`); for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${p}.${i}`, out); return; }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const q = p ? `${p}.${k}` : k; if (!(k in a) || !(k in b)) out.push(`${q} (only in ${k in a ? "the upgraded firm" : "the fresh firm"})`); else diff(a[k], b[k], q, out); } return; }
  if (a !== b) out.push(p);
}

(async () => {
  const b = await chromium.launch();
  const old = read("firm-at-1.1.32.json.gz");
  const row = (kind, key) => old.find((r) => r.kind === kind && r.key === key);
  // The person's own work, which the load must leave alone.
  const d2 = row("deal", "sample-deal-2").data;
  d2.inputs.businessPlan.revisions.push({ ...d2.inputs.businessPlan.revisions[0], n: 2, by: "me@example.com", note: "My revision" });
  const plan2 = JSON.stringify(d2.inputs.businessPlan.revisions);
  const d3 = row("deal", "sample-deal-3").data;
  const m3 = Object.keys(d3.inputs.businessPlan.actuals).sort()[0];
  d3.inputs.businessPlan.actuals[m3] = { ...d3.inputs.businessPlan.actuals[m3], noi: 12345.67 };
  d3.inputs.businessPlan.actualsSource = { file: "my-income-statement.csv", importedAt: "2026-11-20T12:00:00.000Z", by: "me@example.com" };
  const act3 = JSON.stringify(d3.inputs.businessPlan.actuals);
  // Model Fund I's capital activity was cleared by the person (supabase/model_fund_capital_activity.sql, 11/29): the load fills it with the sample's own rows.
  const mfOld = row("fund", "Model Fund I").data;
  mfOld.capitalActivity = [];
  // The joint venture keeps a row of the person's own.
  const jv = row("fund", "Sample Industrial Venture I").data;
  jv.capitalActivity = [...(jv.capitalActivity ?? []), { id: "mine-1", date: "2026-10-01", type: "call", amount: 123456, purpose: "other", notes: "My own entry" }];

  const edited = await load(b, old);
  // The same firm with nothing of the person's on it (only the cleared capital activity): compared field by field with a fresh firm.
  const plain = read("firm-at-1.1.32.json.gz");
  plain.find((r) => r.kind === "fund" && r.key === "Model Fund I").data.capitalActivity = [];
  const up = await load(b, plain);
  const fresh = await load(b, read("firm-base.json.gz"));
  // A second firm at 1.1.32 whose Model Fund I capital activity is the person's own rows: left exactly as they are.
  const old2 = read("firm-at-1.1.32.json.gz");
  const mine = [{ id: "ca-mine-1", date: "2026-01-30", type: "draw", amount: 2840000, purpose: "acq:sample-deal-1", notes: "" }, { id: "ca-mine-2", date: "2026-09-22", type: "call", amount: 30000000, purpose: "line-repay", notes: "" }];
  old2.find((r) => r.kind === "fund" && r.key === "Model Fund I").data.capitalActivity = mine;
  const up2 = await load(b, old2);
  await b.close();
  check(up.versionSeen === 34 && fresh.versionSeen === 34 && up2.versionSeen === 34 && edited.versionSeen === 34 && up.errs.length + fresh.errs.length + up2.errs.length + edited.errs.length === 0, `the firms reach sample data version 19 with no page errors (${up.versionSeen}, ${fresh.versionSeen}, ${up2.versionSeen}${up.errs[0] ? `; ${up.errs[0]}` : ""})`);

  const U = new Map(up.rows.map((r) => [`${r.kind}/${r.key}`, r])), F = new Map(fresh.rows.map((r) => [`${r.kind}/${r.key}`, r]));
  const keys = [...F.keys()].filter((k) => /^(deal\/sample-|fund\/|valuation\/)/.test(k));
  check(keys.length >= 16 && keys.every((k) => U.has(k)), `the upgraded firm has every sample asset, portfolio and set of marks the fresh one has (${keys.length})`);
  // 1.1.35 (version 18), on what is saved: each sample joint venture pipeline deal has one underwriting, in the
  // joint venture, with its deal record. The upgraded firm keeps the model it had (its row reads as that underwriting).
  for (const [label, firm] of [["upgraded", up], ["fresh", fresh]]) {
    const pl = (firm.rows.find((r) => r.kind === "settings")?.data?.pipeline?.deals ?? []).filter((r) => /^sample-pl-jv-/.test(r.id));
    const uws = (r) => ((r.underwritings ?? []).length ? r.underwritings : r.dealId ? [{ fund: r.targetFund || "", dealId: r.dealId }] : []);
    check(pl.length === 2 && pl.every((r) => uws(r).length === 1 && uws(r)[0].fund === "Sample Industrial Venture I" && firm.rows.some((x) => x.kind === "deal" && x.key === uws(r)[0].dealId && !x.deleted)), `1.1.35 saved (${label} firm): each sample joint venture pipeline deal has one underwriting, in the joint venture, with its deal record`);
  }
  const LEFTOVER = /quick\.forwardCurve|^quick \(only in the upgraded firm\)$/;
  const stale = [];
  for (const k of keys) {
    const out = [];
    diff(U.get(k).data, F.get(k).data, "", out);
    for (const p of out) { const line = `${k}: ${p}`; if (!NOISE.test(p.replace(/ \(only.*$/, "")) && !LEFTOVER.test(p)) stale.push(line); }
  }
  check(stale.length === 0, `no saved sample figure is left stale after the upgrade (${stale.length}${stale.length ? `: ${stale.slice(0, 8).join(" | ")}` : ""})`);

  // Model Fund I's capital activity: filled with the sample's own rows, one line draw per purchase, each the asset's equity.
  const mf = U.get("fund/Model Fund I").data, mfF = F.get("fund/Model Fund I").data;
  const ca = mf.capitalActivity ?? [];
  check(ca.length > 0 && ca.every((a) => String(a.id).startsWith("sca-sample-deal-") && a.type === "draw" && a.amount > 0) && JSON.stringify(ca.map((a) => [a.id, a.amount])) === JSON.stringify((mfF.capitalActivity ?? []).map((a) => [a.id, a.amount])), `Model Fund I's cleared capital activity is filled with the sample's own rows (${ca.length} line draws), the same as a fresh firm's`);
  const mf2 = up2.rows.find((r) => r.kind === "fund" && r.key === "Model Fund I").data;
  check(JSON.stringify(mf2.capitalActivity) === JSON.stringify(mine), "capital activity rows the person entered are left exactly as they are");

  // The person's own work is untouched (the firm with their edits).
  const E = new Map(edited.rows.map((r) => [`${r.kind}/${r.key}`, r]));
  check(JSON.stringify(E.get("deal/sample-deal-2").data.inputs.businessPlan.revisions) === plan2, "a plan the person revised is left exactly as it was");
  check(JSON.stringify(E.get("deal/sample-deal-3").data.inputs.businessPlan.actuals) === act3, "actuals the person imported are left exactly as they were");
  const ujv = E.get("fund/Sample Industrial Venture I").data;
  check((ujv.capitalActivity ?? []).find((x) => x.id === "mine-1")?.amount === 123456, "the person's own capital activity row on the joint venture is kept");

  // The sample's own figures were rebuilt.
  const a1 = U.get("deal/sample-deal-1").data.inputs, f1 = F.get("deal/sample-deal-1").data.inputs;
  const cents = Object.values(a1.businessPlan.actuals).every((L) => Math.abs(L.rent + L.recoveries + L.vacancy + L.taxes + L.insurance + L.utilities + L.repairs + L.management + L.otherOpex - L.noi) < 0.005);
  check(cents && JSON.stringify(a1.businessPlan.actuals) === JSON.stringify(f1.businessPlan.actuals), "Airport Flex Park: the sample actuals' lines add up to NOI to the cent, as on a fresh firm");
  check(JSON.stringify(mf.fundPlan?.versions?.[0]?.returns) === JSON.stringify(mfF.fundPlan?.versions?.[0]?.returns) && mf.fundPlan.versions.length === 1, "Model Fund I: the original plan's returns are the fresh ones (the gross multiple is the model's own)");

  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
