// Shared by the upgrade tests from 1.3.3.5.2 on (and by tests/fixtures/upgrade/make.cjs): opens a firm saved record
// by record (a fixture in tests/fixtures/upgrade), lets the automatic sample load run, and gives back what was saved.
// Fictional sample data; Supabase mocked.
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const FX = require("./fixture.cjs");
const DIR = path.join(FX.R, "tests/fixtures/upgrade");
const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DIR, f))).toString("utf8"));
const write = (f, rows) => fs.writeFileSync(path.join(DIR, f), zlib.gzipSync(Buffer.from(JSON.stringify(rows)), { level: 9 }));

// rows: the firm's records (changed in place). Returns { rows, versionSeen, saves, errs }: the sample data version
// the fund was saved with, and how many records were saved (0 = the open changed nothing).
// act(page): optional, run once the load has gone quiet (to press a button); the function then waits for quiet again.
// target: the sample data version the build under test loads to (this repository's, unless a fixture is being made on
// an older release's build). A firm below it is waited on until its fund is saved at that version.
const CURRENT = Number(/SAMPLE_DATA_VERSION = (\d+)/.exec(fs.readFileSync(path.join(FX.R, "lib/samplePortfolio.js"), "utf8"))[1]);
async function load(b, rows, { baseUrl = FX.BASE_URL, act = null, maxMs = 240000, target = CURRENT } = {}) {
  const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 20, updated_at: "2026-11-22T20:00:00Z" };
  const now = Math.floor(Date.now() / 1000), b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sess = { access_token: `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
  const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  let lastSave = Date.now(), versionSeen = 0, saves = 0;
  const savedKeys = [];
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__BAYWISE_TEST__ = true; window.__baywiseSampleSync = true; } catch {} }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request(), u = decodeURIComponent(req.url()), single = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      lastSave = Date.now(); saves += p.items.length; savedKeys.push(...p.items.map((i) => `${i.kind}/${i.key}`));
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
  await p.goto(baseUrl);
  const quiet = async (minVersion) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      await p.waitForTimeout(1000);
      if ((minVersion ? versionSeen >= minVersion : Date.now() - t0 > 20000) && Date.now() - lastSave > 8000) break;
    }
  };
  const startVersion = findRow("fund", "Model Fund I")?.data?.sampleDataVersion ?? 0;
  await quiet(startVersion >= target ? 0 : target); // a firm already at the current version saves nothing: wait a fixed time
  if (act) { await act(p); lastSave = Date.now(); await quiet(0); }
  await ctx.close();
  return { rows, versionSeen, saves, savedKeys, errs };
}

// Differences between two saved firms, ignoring what differs by run (time stamps, generated ids, document ids).
const NOISE = /(^|\.)(at|savedAt|importedAt|issuedAt|createdAt|updatedAt|checkedAt|addedAt|docId|termSheetDocId|realizedSaleDocId|activityId|id|dealId)$/;
function diff(a, b, p, out, names = ["the upgraded firm", "the fresh firm"]) {
  if (typeof a === "number" && typeof b === "number") { if (Math.abs(a - b) > 0.005) out.push(p); return; }
  if (Array.isArray(a) && Array.isArray(b)) { if (a.length !== b.length) out.push(`${p}[length ${a.length} / ${b.length}]`); for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${p}.${i}`, out, names); return; }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const q = p ? `${p}.${k}` : k; if (!(k in a) || !(k in b)) out.push(`${q} (only in ${k in a ? names[0] : names[1]})`); else diff(a[k], b[k], q, out, names); } return; }
  if (a !== b) out.push(p);
}
module.exports = { read, write, load, diff, NOISE, DIR };
