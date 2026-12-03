// 1.1.33 (findings C4, C5): a sample load in which one upload fails, and the
// next open. Before 1.1.33 no test covered a failed upload. The risk: the
// version is stamped only when nothing failed, so the next open runs the load
// again from the same starting version, and its first step ("remove the
// superseded sample documents") deleted the documents the failed run had just
// added, to upload them again under new ids, at every open until it worked.
//
// Here a firm as 1.1.31 left it (version 15) holds earlier copies of the
// documents 1.1.32 rewrote. Open 1: the earlier copies are removed, one
// upload fails, the version is not stamped. Open 2: nothing is deleted, only
// the missing document is added, and the version is stamped.
// Fixtures: tests/fixtures/upgrade (fictional sample data). Supabase mocked,
// with a document table that remembers what was added and deleted.
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const CHANGES = require(R + "/lib/sampleDocChanges.json");
const { SAMPLE_DATA_VERSION } = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } })(R + "/lib/samplePortfolio.js");
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

const rows = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(R, "tests/fixtures/upgrade/firm-at-1.1.31.json.gz"))).toString("utf8"));
// The earlier copies of the documents rewritten at version 16, as the 1.1.31 load had filed them.
const dealOfFile = (f) => (f.startsWith("airport-flex") ? "sample-deal-1" : f.startsWith("route9") ? "sample-deal-2" : null);
const docs = CHANGES["16"].filter(dealOfFile).map((name, i) => ({ id: `old-${i}`, workspace_id: "w1", deal_id: dealOfFile(name), fund_name: "Model Fund I", doc_type: "other", title: `${name} (sample)`, status: "uploaded", abstract: null, files: [{ name, path: `w1/${dealOfFile(name)}/old-${i}/${name}`, size: 1 }], created_at: "2026-11-27T12:00:00Z" }));
const seeded = docs.length;
const FAIL_FILE = /airport-flex-loan\.pdf/;

async function open(b, { failUpload }) {
  const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 20, updated_at: "2026-11-22T20:00:00Z" };
  const now = Math.floor(Date.now() / 1000), b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sess = { access_token: `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
  const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  const stat = { deleted: [], added: [], failedUploads: 0, lastSave: Date.now(), notice: "" };
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__BAYWISE_TEST__ = true; window.__baywiseSampleSync = true; } catch {} }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request(), u = decodeURIComponent(req.url()), single = (req.headers()["accept"] || "").includes("vnd.pgrst.object"), method = req.method();
    let body = "[]", status = 200;
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      stat.lastSave = Date.now();
      body = JSON.stringify(p.items.map((i) => {
        const row = findRow(i.kind, i.key);
        if (row) { row.version += 1; if (i.data) row.data = i.data; if (i.sort != null) row.sort = i.sort; row.deleted = !!i.deleted; return { kind: i.kind, key: i.key, version: row.version }; }
        rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data, deleted: false, version: 1 });
        return { kind: i.kind, key: i.key, version: 1 };
      }));
    } else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/firm_records")) { const kind = u.match(/kind=eq\.([^&]+)/)?.[1], key = u.match(/key=eq\.([^&]+)/)?.[1]; body = kind ? JSON.stringify(findRow(kind, key) ?? null) : JSON.stringify(rows); }
    else if (u.includes("/storage/v1/object/")) {
      if (method === "POST" && failUpload && FAIL_FILE.test(u)) { stat.failedUploads++; status = 500; body = JSON.stringify({ statusCode: "500", error: "Internal", message: "upload failed (test)" }); }
      else body = JSON.stringify({ Key: "x" });
    } else if (u.includes("/rpc/save_deal_abstract")) { const p = JSON.parse(req.postData() || "{}"); const d = docs.find((x) => x.id === (p.doc_id ?? p.p_doc_id ?? p.id)); if (d) { d.abstract = p.abstract ?? p.p_abstract ?? d.abstract; d.status = "abstracted"; } body = '"abstracted"'; }
    else if (u.includes("/rpc/save_lease_abstract")) body = '"abstracted"';
    else if (u.includes("/deal_documents")) {
      if (method === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; docs.push(row); stat.added.push(row); body = single ? JSON.stringify(row) : JSON.stringify([row]); }
      else if (method === "DELETE") { const id = u.match(/id=eq\.([^&]+)/)?.[1]; const k = docs.findIndex((x) => x.id === id); if (k >= 0) stat.deleted.push(docs.splice(k, 1)[0]); body = "[]"; }
      else body = JSON.stringify(docs);
    } else if (u.includes("/lease_documents") || u.includes("/lease_credit_documents")) {
      if (method === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; body = single ? JSON.stringify(row) : JSON.stringify([row]); }
    } else if (u.includes("/workspaces")) body = single ? JSON.stringify(firm) : JSON.stringify([firm]);
    r.fulfill({ status, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  const t0 = Date.now();
  const version = () => findRow("fund", "Model Fund I").data.sampleDataVersion ?? 0;
  // Until the load has finished: its notice is on screen (updated, or couldn't be added) and saves have been quiet for 8 s.
  while (Date.now() - t0 < 240000) {
    await p.waitForTimeout(1000);
    stat.notice = (await p.locator("body").innerText().catch(() => "")).match(/Model Fund I sample data[^\n]*/)?.[0] ?? "";
    if (/updated:|couldn't be/.test(stat.notice)) break;
  }
  // The load's last save follows its notice by a moment: wait until saves have been quiet for 8 s.
  const t1 = Date.now();
  stat.lastSave = Math.max(stat.lastSave, t1 - 4000);
  while (Date.now() - t1 < 40000 && Date.now() - stat.lastSave < 8000) await p.waitForTimeout(500);
  await ctx.close();
  return { ...stat, version: version(), errs, removedFor: findRow("fund", "Model Fund I").data.sampleDocsRemovedFor ?? 0 };
}

(async () => {
  const b = await chromium.launch();
  check(seeded >= 10, `the firm holds earlier copies of the documents rewritten at version 16 (${seeded})`);
  const one = await open(b, { failUpload: true });
  const afterOne = docs.map((d) => d.id);
  check(one.failedUploads >= 1 && /couldn't be added/.test(one.notice), `open 1: one upload fails and the notice says so ("${one.notice.slice(0, 90)}")`);
  check(one.deleted.length === seeded && one.deleted.every((d) => String(d.id).startsWith("old-")), `open 1: the earlier copies are removed (${one.deleted.length} of ${seeded})`);
  check(one.version === 15 && one.removedFor === SAMPLE_DATA_VERSION, `open 1: the version is not stamped (still ${one.version}), and the removal is recorded as done (${one.removedFor})`);
  check(one.added.length > 20 && !docs.some((d) => (d.files ?? []).some((f) => FAIL_FILE.test(f.name))), `open 1: the other sample documents were added (${one.added.length}); the one that failed is not there`);

  const two = await open(b, { failUpload: false });
  await b.close();
  check(two.deleted.length === 0, `open 2: nothing is deleted (${two.deleted.length}); before 1.1.33 the documents added at open 1 were removed and uploaded again`);
  check(afterOne.every((id) => docs.some((d) => d.id === id)), "open 2: every document from open 1 is still there under the same id");
  check(two.added.length >= 1 && two.added.length <= 3 && docs.filter((d) => (d.files ?? []).some((f) => FAIL_FILE.test(f.name))).length === 1, `open 2: only what was missing is added (${two.added.length}), the failed document once`);
  check(two.version === SAMPLE_DATA_VERSION && /updated:/.test(two.notice), `open 2: the load completes and the version is stamped (${two.version})`);
  check(one.errs.length + two.errs.length === 0, `no page errors${one.errs[0] ? `: ${one.errs[0]}` : ""}`);
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
