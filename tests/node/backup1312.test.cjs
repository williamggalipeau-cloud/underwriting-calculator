// 1.3.1.2 (the user, 12/3: "can we back it up to google cloud since I already have an account?"; "Go with option 2"):
// the nightly copy of uploaded files to Google Cloud Storage. The Edge Function's own code runs here against a
// made-up Supabase and a made-up Google (no network, no real key), with a key pair made for the test.
const fs = require("fs");
const path = require("path");
const nodeCrypto = require("crypto");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };
const C = j(R + "/supabase/functions/backup-files/core.ts");
const F = j(R + "/lib/fileBackup.js");

const WS = "11111111-1111-1111-1111-111111111111";
const { privateKey, publicKey } = nodeCrypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const KEY = JSON.stringify({ client_email: "baywise-backup@example.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) });

// A made-up world: Supabase Storage with three files, the database's tables, and Google Cloud.
function world({ files, secret = "s".repeat(64), googleFails = [], admin = true } = {}) {
  const w = { files: files ?? [{ bucket: "deal-docs", path: `${WS}/d1/Sample lease.pdf`, size: 4 }, { bucket: "leases", path: `${WS}/l/b.pdf`, size: 3 }, { bucket: "asset-photos", path: `${WS}/x/c.png`, size: 2 }], backups: [], runs: [], gcs: new Map(), calls: [], secret };
  const res = (status, body, headers = {}) => new Response(typeof body === "string" || body instanceof Uint8Array ? body : JSON.stringify(body), { status, headers });
  w.fetch = async (url, init = {}) => {
    const u = String(url), h = init.headers ?? {};
    w.calls.push({ u, h, method: init.method ?? "GET" });
    if (u === "https://oauth2.googleapis.com/token") return res(200, { access_token: "tok" });
    if (u.startsWith("https://storage.googleapis.com/upload/")) {
      const q = new URL(u).searchParams, name = q.get("name");
      if (googleFails.includes(name)) return res(403, "no");
      if (w.gcs.has(name)) return res(412, "exists");
      w.gcs.set(name, Buffer.from(init.body));
      return res(200, { name });
    }
    if (u.startsWith("https://sb.example/storage/v1/object/")) {
      const rest = decodeURIComponent(u.split("/storage/v1/object/")[1]);
      const f = w.files.find((x) => `${x.bucket}/${x.path}` === rest);
      return f ? res(200, "x".repeat(f.size), { "content-type": "application/pdf" }) : res(404, "no");
    }
    const pending = () => w.files.filter((f) => !w.backups.some((b) => b.bucket === f.bucket && b.path === f.path));
    if (u.endsWith("/rest/v1/rpc/file_backup_pending")) return res(200, pending());
    if (u.endsWith("/rest/v1/rpc/file_backup_remaining")) return res(200, pending().length);
    if (u.endsWith("/rest/v1/rpc/file_backup_status")) return admin && h.Authorization === "Bearer admin-token" ? res(200, { set_up: true }) : res(403, { message: "Only an Admin" });
    if (u.includes("/rest/v1/file_backup_config")) return res(200, [{ secret: w.secret }]);
    if (u.endsWith("/rest/v1/file_backups")) { w.backups.push(JSON.parse(init.body)); return res(201, ""); }
    if (u.endsWith("/rest/v1/file_backup_runs")) { w.runs.push({ id: w.runs.length + 1 }); return res(201, [w.runs[w.runs.length - 1]]); }
    if (u.includes("/rest/v1/file_backup_runs?id=eq.")) { Object.assign(w.runs[Number(u.split("eq.")[1]) - 1], JSON.parse(init.body)); return res(204, ""); }
    return res(404, "?");
  };
  let t = 1_800_000_000_000;
  w.deps = { fetch: w.fetch, now: () => (t += 10), supabaseUrl: "https://sb.example", serviceKey: "SERVICE", publicKey: "PUBLIC", gcsBucket: "baywise-file-backup-test", googleKey: KEY };
  return w;
}

(async () => {
  // 1. The request Google exchanges for a token is signed with the key file's own key, for one hour, for Storage.
  const jwt = await C.googleAssertion(C.parseGoogleKey(KEY), 1_800_000_000_000);
  const [h, c, s] = jwt.split(".");
  const claim = JSON.parse(Buffer.from(c, "base64url").toString());
  check(nodeCrypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}`), publicKey, Buffer.from(s, "base64url")), "the request to Google is signed with the service account's key");
  check(claim.iss === "baywise-backup@example.iam.gserviceaccount.com" && claim.aud === "https://oauth2.googleapis.com/token" && claim.exp - claim.iat === 3600 && /devstorage/.test(claim.scope), "it names the service account, Google's token address, one hour and Cloud Storage");
  check(C.parseGoogleKey("not json") === null && C.parseGoogleKey("{}") === null, "a missing or broken key file is refused");

  // 2. A run copies every file once, under its folder's name, and records each.
  let w = world();
  let r = await C.runBackup(w.deps);
  check(r.copied === 3 && r.failed === 0 && r.remaining === 0 && r.error === null, `a run copies the three files (${JSON.stringify(r)})`);
  check(w.gcs.has(`deal-docs/${WS}/d1/Sample lease.pdf`) && w.gcs.has(`leases/${WS}/l/b.pdf`) && w.gcs.has(`asset-photos/${WS}/x/c.png`), "each file is in Google Cloud under its folder and its own path");
  check(w.gcs.get(`deal-docs/${WS}/d1/Sample lease.pdf`).length === 4 && w.backups.length === 3 && w.backups.every((b) => b.size > 0), "the bytes are the file's, and each copy is recorded with its size");
  check(w.runs.length === 1 && w.runs[0].copied === 3 && w.runs[0].finished_at && w.runs[0].error === null, "the run is recorded as finished, with no error");
  // It only ever adds: every upload carries ifGenerationMatch=0, and nothing is deleted or overwritten anywhere.
  const host = (u) => new URL(u).hostname;
  const up = w.calls.filter((x) => host(x.u) === "storage.googleapis.com");
  check(up.length === 3 && up.every((x) => x.method === "POST" && /ifGenerationMatch=0/.test(x.u)), "every write to Google refuses to replace an existing file");
  check(!w.calls.some((x) => x.method === "DELETE") && !/DELETE|\.remove\(/.test(read("supabase/functions/backup-files/core.ts").replace(/\/\/.*$/gm, "")), "nothing is ever deleted, in Supabase or in Google");
  // A second run has nothing to do.
  r = await C.runBackup(w.deps);
  check(r.copied === 0 && r.remaining === 0 && w.gcs.size === 3, "a second run copies nothing more");
  // A copy Google already holds counts as copied (the record was lost, the file was not).
  w.backups.length = 0;
  r = await C.runBackup(w.deps);
  check(r.copied === 3 && r.failed === 0 && w.gcs.size === 3, "a file already in Google is recorded as copied, not written twice");

  // 3. Keys stay where they belong.
  w = world(); await C.runBackup(w.deps);
  check(w.calls.filter((x) => JSON.stringify(x.h).includes("SERVICE")).every((x) => x.u.startsWith("https://sb.example/")), "Supabase's service key is sent to the project's own address only");
  check(w.calls.filter((x) => host(x.u).endsWith(".googleapis.com")).every((x) => !JSON.stringify(x.h).includes("SERVICE")), "Google never receives a Supabase key");
  const app = ["app/page.jsx", ...fs.readdirSync(path.join(R, "lib")).map((f) => "lib/" + f), ...fs.readdirSync(path.join(R, "components")).map((f) => "components/" + f)].filter((f) => /\.(js|jsx)$/.test(f)).map(read).join("\n");
  check(!/service_role|SERVICE_ROLE|GCS_BACKUP_KEY|private_key/.test(app), "the app itself names no service key and no Google key");
  const idx = read("supabase/functions/backup-files/index.ts");
  check(/Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/.test(idx) && /Deno\.env\.get\("GCS_BACKUP_KEY"\)/.test(idx) && !/BEGIN [A-Z ]*PRIVATE KEY|eyJhbGci|sb_secret_/.test(idx + read("supabase/functions/backup-files/core.ts") + read("supabase/release_1_3_1_2.sql")), "both keys are read from the function's own secrets; none is written in a file");
  const others = fs.readdirSync(path.join(R, "supabase/functions")).filter((d) => d !== "backup-files").flatMap((d) => fs.readdirSync(path.join(R, "supabase/functions", d)).map((f) => read(`supabase/functions/${d}/${f}`))).join("\n");
  check(!/Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/.test(others), "no other function reads the service key");
  check(/Never use the Supabase service_role key\*?\*?,? (with one exception|except)/i.test(read("AGENTS.md")) && /backup-files/.test(read("AGENTS.md")), "AGENTS.md records the one exception the user made, and where");

  // 4. A failure is counted and said, and the other files are still copied.
  w = world({ googleFails: [`leases/${WS}/l/b.pdf`] });
  r = await C.runBackup(w.deps);
  check(r.copied === 2 && r.failed === 1 && r.remaining === 1 && /1 file could not be copied \(b\.pdf: Google refused it \(403\)\)/.test(r.error), `one file refused: the others are copied and the run says which (${r.error})`);
  w = world(); w.deps.googleKey = "";
  r = await C.runBackup(w.deps);
  check(r.copied === 0 && /not set up yet/.test(r.error) && /not set up yet/.test(w.runs[0].error), "with no Google key the run says the backup is not set up, and records it");
  // An exception nobody wrote a message for says nothing of its own to the caller or the record.
  w = world(); const f0 = w.deps.fetch;
  w.deps.fetch = async (u, i) => { if (String(u).endsWith("/rpc/file_backup_pending")) throw new Error("secret-internal-detail at /srv/x.ts:12"); return f0(u, i); };
  r = await C.runBackup(w.deps);
  check(/unexpected error/.test(r.error) && !/secret-internal-detail|x\.ts/.test(JSON.stringify(r) + JSON.stringify(w.runs)), "an unexpected failure is reported without any internal detail");
  w = world({ files: [{ bucket: "other", path: "x", size: 1 }] });
  r = await C.copyOne(w.deps, "tok", { bucket: "other", path: "x" });
  check(r.ok === false, "a folder that is not one of the app's three is never copied");

  // 5. Who may start a run.
  w = world();
  const handler = C.makeHandler(w.deps);
  const post = (headers, body = {}) => handler(new Request("https://fn.example/backup-files", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
  check((await post({})).status === 403 && w.gcs.size === 0, "a call with no secret and no sign-in is refused, and copies nothing");
  check((await post({ "x-backup-secret": "wrong" })).status === 403, "a wrong secret is refused");
  check((await post({ authorization: "Bearer someone-else" }, { ws: WS })).status === 403, "a signed-in person who is not an Admin of the firm is refused");
  let ok = await post({ "x-backup-secret": w.secret });
  check(ok.status === 200 && (await ok.json()).copied === 3, "the nightly job, with the database's secret, runs the copy");
  w = world(); const h2 = C.makeHandler(w.deps);
  ok = await h2(new Request("https://fn.example/backup-files", { method: "POST", headers: { authorization: "Bearer admin-token", origin: "https://baywise.baysidecre.com" }, body: JSON.stringify({ ws: WS }) }));
  check(ok.status === 200 && ok.headers.get("access-control-allow-origin") === "https://baywise.baysidecre.com", "an Admin's Back up now runs it, from the app's own address");
  const body = await ok.text();
  check(!/SERVICE|tok|private/i.test(body), "the answer carries counts only, never a key or a token");
  check((await h2(new Request("https://fn.example/backup-files", { method: "GET" }))).status === 405, "only POST is answered");
  check(C.allowedOrigin("https://evil.example") === "", "another site's address is not allowed");

  // 6. The database script.
  const sql = read("supabase/release_1_3_1_2.sql");
  check(/enable row level security/.test(sql) && /revoke all on public\.file_backups, public\.file_backup_runs, public\.file_backup_config from anon, authenticated/.test(sql), "nobody signed in can read or write the backup tables directly");
  check(/revoke execute on function public\.file_backup_pending\(integer\), public\.file_backup_remaining\(\) from public, anon, authenticated/.test(sql), "the list of files to copy is for the function only");
  check(/ws_can\(ws, array\['owner'\]\)/.test(sql) && /split_part\(o\.name, '\/', 1\) = ws::text/.test(sql), "the status is for an Admin, and counts that firm's files only");
  check(/cron\.schedule\(\s*'baywise-file-backup',\s*'30 10 \* \* \*'/.test(sql) && /x-backup-secret/.test(sql) && /gen_random_uuid/.test(sql), "the job runs every night and sends a secret the database made itself");
  check(C.BUCKETS.every((b) => sql.split(`'${b}'`).length >= 4) && C.BUCKETS.length === 3, "the script and the function name the same three folders");
  // The folders are the ones the app uploads to.
  const libs = read("lib/dealDocs.js") + read("lib/leaseDocs.js") + fs.readdirSync(path.join(R, "lib")).filter((f) => /photo/i.test(f)).map((f) => read("lib/" + f)).join("");
  check(C.BUCKETS.every((b) => libs.includes(`"${b}"`)), "they are the folders the app uploads to");
  const all = fs.readdirSync(path.join(R, "lib")).concat(fs.readdirSync(path.join(R, "components")).map((f) => "../components/" + f)).filter((f) => /\.(js|jsx)$/.test(f)).map((f) => read("lib/" + f)).join("\n");
  const used = new Set([...all.matchAll(/storage\s*\.from\(\s*"([a-z-]+)"\s*\)|BUCKET = "([a-z-]+)"/g)].map((m) => m[1] || m[2]));
  check([...used].every((b) => C.BUCKETS.includes(b)), `every folder the app stores files in is copied (${[...used].join(", ")})`);

  // 7. What an Admin reads.
  const NOW = Date.parse("2026-12-03T12:00:00Z");
  const st = (o) => ({ set_up: true, files: 212, copied: 212, last_ok_at: "2026-12-03T10:30:00Z", last_run_at: "2026-12-03T10:30:00Z", last_error: null, ...o });
  check(F.backupSummary(st({})) === "212 of 212 uploaded files are copied to Google Cloud · last copy Dec 3, 2026", `the summary line (${F.backupSummary(st({}))})`);
  check(F.backupSummary(st({ files: 1, copied: 1 })).startsWith("1 of 1 uploaded file is copied") && F.backupSummary(null) === "Not set up yet." && /No uploaded files yet/.test(F.backupSummary(st({ files: 0, copied: 0 }))), "one file, no files and not set up each read right");
  check(F.backupWarning(st({}), NOW) === "" && F.backupWarning(null, NOW) === "", "no warning when the copy is in order, or not set up");
  check(F.backupWarning(st({ last_ok_at: "2026-11-25T10:30:00Z" }), NOW) === "The file backup to Google Cloud last ran 8 days ago.", "a warning after more than seven days");
  check(F.backupWarning(st({ last_ok_at: "2026-11-26T12:00:00Z" }), NOW) === "", "seven days is not yet late");
  check(/did not finish: Google refused/.test(F.backupWarning(st({ last_error: "Google refused it (403)" }), NOW)), "a failed run is said, with its reason");
  check(F.backupWarning(st({ last_ok_at: null }), NOW) === "The file backup to Google Cloud has not run yet." && F.backupWarning(st({ last_ok_at: null, files: 0, copied: 0 }), NOW) === "", "never run: said when there are files");
  check(F.backupWarning(st({ copied: 210, last_ok_at: "2026-12-01T10:30:00Z" }), NOW) === "2 uploaded files are not yet copied to Google Cloud." && F.backupWarning(st({ copied: 210 }), NOW) === "", "files left uncopied for two days are said; today's uploads are not");
  // Back up now calls again while files remain.
  let n = 0;
  const seq = [{ copied: 50, failed: 0, remaining: 20, error: null }, { copied: 20, failed: 0, remaining: 0, error: null }];
  const t = await F.backupNow(WS, { post: async () => seq[n++] });
  check(n === 2 && t.copied === 70 && t.remaining === 0 && t.error === null, "Back up now carries on until nothing is left");
  n = 0;
  const t2 = await F.backupNow(WS, { post: async () => { n++; return { copied: 0, failed: 3, remaining: 3, error: "3 files could not be copied" }; } });
  check(n === 1 && t2.error, "and stops at once on an error");

  // 8. Where it shows.
  const setup = read("components/SetupPage.jsx"), page = read("app/page.jsx"), card = read("components/FileBackupCard.jsx");
  check(/\{hasFirm && fileBackup\}/.test(setup) && /fileBackup=\{isAdmin \? <FileBackupCard/.test(page), "the row is in Setup → Firm, for Admins of a firm");
  check(/activeTab === "home" && isAdmin && fileBackupWarning/.test(page) && /data-testid="backup-warning"/.test(page), "Home warns an Admin only, and only when there is something to say");
  check(/Back up now/.test(card) && /a file deleted in Baywise stays in the copy/.test(card), "the row has Back up now and says the copy keeps deleted files");

  // 9. The release's own records.
  const V = j(R + "/lib/version.js");
  const manual = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
  check(/^1\.3\.\d+(\.\d+)?$/.test(V.APP_VERSION ?? V.VERSION ?? V.default ?? ""), "the version is 1.3.1.2 or later");
  check(/### What's in 1\.3\.1\.2/.test(manual) && /New in 1\.3\.1\.2\./.test(manual) && /\| \*\*1\.3\.1\.2\*\* \|/.test(manual), "the manual has the release's notes and its roadmap row");
  check(/Restoring a file from Google Cloud/.test(manual) && /Storage Object Creator/.test(manual) && /GCS_BACKUP_KEY/.test(manual), "the manual has the setup steps and how to restore a file");
  check(/\| 1\.3\.1\.2 \|/.test(plan) && /Go with option 2/.test(plan), "the plan has the release's row and the user's decision");

  console.log(`${fail ? "FAILED" : "ok"}: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
