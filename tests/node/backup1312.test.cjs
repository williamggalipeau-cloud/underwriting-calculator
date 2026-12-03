// 1.3.1.2 (the user, 12/3: Supabase's backups do not include uploaded files; "Go with option 2"; then, after
// Google Cloud's setup proved too much, "to hell with google" and "do it in supabase"): the nightly copy of uploaded
// files to a private backup folder, and "Download all files". The Edge Function's own code runs here against a
// made-up Supabase (no network, no real key).
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };
const C = j(R + "/supabase/functions/backup-files/core.ts");
const F = j(R + "/lib/fileBackup.js");

const WS = "11111111-1111-1111-1111-111111111111";
// A made-up world: Supabase Storage with three files and the backup folder, and the database's tables.
function world({ files, secret = "s".repeat(64), refused = [], admin = true } = {}) {
  const w = { files: files ?? [{ bucket: "deal-docs", path: `${WS}/d1/Sample lease.pdf`, size: 4 }, { bucket: "leases", path: `${WS}/l/b.pdf`, size: 3 }, { bucket: "asset-photos", path: `${WS}/x/c.png`, size: 2 }], backups: [], runs: [], copy: new Map(), calls: [], secret };
  const res = (status, body, headers = {}) => new Response(typeof body === "string" || body instanceof Uint8Array ? body : JSON.stringify(body), { status, headers });
  w.fetch = async (url, init = {}) => {
    const u = String(url), h = init.headers ?? {};
    w.calls.push({ u, h, method: init.method ?? "GET" });
    if (u.startsWith("https://sb.example/storage/v1/object/file-backups/")) {
      const name = decodeURIComponent(u.split("/storage/v1/object/file-backups/")[1]);
      if (init.method !== "POST" || h["x-upsert"] !== "false") return res(400, "only add");
      if (refused.includes(name)) return res(403, "no");
      if (w.copy.has(name)) return res(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
      w.copy.set(name, Buffer.from(init.body));
      return res(200, { Key: name });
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
  w.deps = { fetch: w.fetch, now: () => (t += 10), supabaseUrl: "https://sb.example", serviceKey: "SERVICE", publicKey: "PUBLIC" };
  return w;
}

(async () => {
  // 2. A run copies every file once, under its folder's name, and records each.
  let w = world();
  let r = await C.runBackup(w.deps);
  check(r.copied === 3 && r.failed === 0 && r.remaining === 0 && r.error === null, `a run copies the three files (${JSON.stringify(r)})`);
  check(w.copy.has(`deal-docs/${WS}/d1/Sample lease.pdf`) && w.copy.has(`leases/${WS}/l/b.pdf`) && w.copy.has(`asset-photos/${WS}/x/c.png`), "each file is in the backup folder under its own folder's name and its own path");
  check(w.copy.get(`deal-docs/${WS}/d1/Sample lease.pdf`).length === 4 && w.backups.length === 3 && w.backups.every((b) => b.size > 0), "the bytes are the file's, and each copy is recorded with its size");
  check(w.runs.length === 1 && w.runs[0].copied === 3 && w.runs[0].finished_at && w.runs[0].error === null, "the run is recorded as finished, with no error");
  // It only ever adds: every write is a new file (never "upsert"), and nothing is deleted or overwritten anywhere.
  const host = (u) => new URL(u).hostname;
  const up = w.calls.filter((x) => x.u.includes("/storage/v1/object/file-backups/"));
  check(up.length === 3 && up.every((x) => x.method === "POST" && x.h["x-upsert"] === "false"), "every write to the backup folder refuses to replace an existing file");
  check(w.calls.every((x) => host(x.u) === "sb.example"), "a run talks to the firm's own Supabase project and to nothing else");
  check(!w.calls.some((x) => x.method === "DELETE") && !/DELETE|\.remove\(/.test(read("supabase/functions/backup-files/core.ts").replace(/\/\/.*$/gm, "")), "nothing is ever deleted");
  // A second run has nothing to do.
  r = await C.runBackup(w.deps);
  check(r.copied === 0 && r.remaining === 0 && w.copy.size === 3, "a second run copies nothing more");
  // A copy the folder already holds counts as copied (the record was lost, the file was not).
  w.backups.length = 0;
  r = await C.runBackup(w.deps);
  check(r.copied === 3 && r.failed === 0 && w.copy.size === 3, "a file already in the backup folder is recorded as copied, not written twice");

  // 3. Keys stay where they belong.
  w = world(); await C.runBackup(w.deps);
  check(w.calls.filter((x) => JSON.stringify(x.h).includes("SERVICE")).every((x) => x.u.startsWith("https://sb.example/")), "Supabase's service key is sent to the project's own address only");
  const app = ["app/page.jsx", ...fs.readdirSync(path.join(R, "lib")).map((f) => "lib/" + f), ...fs.readdirSync(path.join(R, "components")).map((f) => "components/" + f)].filter((f) => /\.(js|jsx)$/.test(f)).map(read).join("\n");
  check(!/service_role|SERVICE_ROLE|private_key/.test(app), "the app itself names no service key");
  const idx = read("supabase/functions/backup-files/index.ts");
  check(/Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/.test(idx) && !/GCS_|googleapis/.test(idx + read("supabase/functions/backup-files/core.ts")) && !/BEGIN [A-Z ]*PRIVATE KEY|eyJhbGci|sb_secret_/.test(idx + read("supabase/functions/backup-files/core.ts") + read("supabase/release_1_3_1_2.sql")), "the service key is read from the function's own environment; no key is written in a file, and nothing of Google is left");
  const others = fs.readdirSync(path.join(R, "supabase/functions")).filter((d) => d !== "backup-files").flatMap((d) => fs.readdirSync(path.join(R, "supabase/functions", d)).map((f) => read(`supabase/functions/${d}/${f}`))).join("\n");
  check(!/Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/.test(others), "no other function reads the service key");
  check(/Never use the Supabase service_role key\*?\*?,? (with one exception|except)/i.test(read("AGENTS.md")) && /backup-files/.test(read("AGENTS.md")), "AGENTS.md records the one exception the user made, and where");

  // 4. A failure is counted and said, and the other files are still copied.
  w = world({ refused: [`leases/${WS}/l/b.pdf`] });
  r = await C.runBackup(w.deps);
  check(r.copied === 2 && r.failed === 1 && r.remaining === 1 && /1 file could not be copied \(b\.pdf: the backup folder refused it \(403\)\)/.test(r.error), `one file refused: the others are copied and the run says which (${r.error})`);
  // An exception nobody wrote a message for says nothing of its own to the caller or the record.
  w = world(); const f0 = w.deps.fetch;
  w.deps.fetch = async (u, i) => { if (String(u).endsWith("/rpc/file_backup_pending")) throw new Error("secret-internal-detail at /srv/x.ts:12"); return f0(u, i); };
  r = await C.runBackup(w.deps);
  check(/unexpected error/.test(r.error) && !/secret-internal-detail|x\.ts/.test(JSON.stringify(r) + JSON.stringify(w.runs)), "an unexpected failure is reported without any internal detail");
  w = world({ files: [{ bucket: "other", path: "x", size: 1 }] });
  r = await C.copyOne(w.deps, { bucket: "other", path: "x" });
  check(r.ok === false, "a folder that is not one of the app's three is never copied");

  // 5. Who may start a run.
  w = world();
  const handler = C.makeHandler(w.deps);
  const post = (headers, body = {}) => handler(new Request("https://fn.example/backup-files", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));
  check((await post({})).status === 403 && w.copy.size === 0, "a call with no secret and no sign-in is refused, and copies nothing");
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
  check(/enable row level security/.test(sql) && /revoke all on public\.file_backups, public\.file_backup_runs, public\.file_backup_config, public\.file_backup_downloads from anon, authenticated/.test(sql), "nobody signed in can read or write the backup tables directly");
  check(/revoke execute on function public\.file_backup_pending\(integer\), public\.file_backup_remaining\(\) from public, anon, authenticated/.test(sql), "the list of files to copy is for the function only");
  check(/ws_can\(ws, array\['owner'\]\)/.test(sql) && /split_part\(o\.name, '\/', 1\) = ws::text/.test(sql), "the status is for an Admin, and counts that firm's files only");
  check(/cron\.schedule\(\s*'baywise-file-backup',\s*'30 10 \* \* \*'/.test(sql) && /x-backup-secret/.test(sql) && /gen_random_uuid/.test(sql), "the job runs every night and sends a secret the database made itself");
  check(C.BUCKETS.every((b) => sql.split(`'${b}'`).length >= 5) && C.BUCKETS.length === 3, "the script and the function name the same three folders");
  check(/insert into storage\.buckets \(id, name, public\) values \('file-backups', 'file-backups', false\)/.test(sql) && C.BACKUP_BUCKET === "file-backups" && !/create policy/i.test(sql) && !C.BUCKETS.includes(C.BACKUP_BUCKET), "the backup folder is private, has no access rule, and is never itself copied");
  check((sql.match(/ws_can\(ws, array\['owner'\]\)/g) ?? []).length === 3 && /revoke execute on function public\.file_backup_list\(uuid\), public\.file_backup_downloaded\(uuid, integer\) from public, anon/.test(sql), "the list for the download and the note of a download are for an Admin of the firm");
  // The folders are the ones the app uploads to.
  const libs = read("lib/dealDocs.js") + read("lib/leaseDocs.js") + fs.readdirSync(path.join(R, "lib")).filter((f) => /photo/i.test(f)).map((f) => read("lib/" + f)).join("");
  check(C.BUCKETS.every((b) => libs.includes(`"${b}"`)), "they are the folders the app uploads to");
  const all = fs.readdirSync(path.join(R, "lib")).concat(fs.readdirSync(path.join(R, "components")).map((f) => "../components/" + f)).filter((f) => /\.(js|jsx)$/.test(f)).map((f) => read("lib/" + f)).join("\n");
  const used = new Set([...all.matchAll(/storage\s*\.from\(\s*"([a-z-]+)"\s*\)|BUCKET = "([a-z-]+)"/g)].map((m) => m[1] || m[2]));
  check([...used].every((b) => C.BUCKETS.includes(b)), `every folder the app stores files in is copied (${[...used].join(", ")})`);

  // 7. What an Admin reads.
  const NOW = Date.parse("2026-12-03T12:00:00Z");
  const st = (o) => ({ set_up: true, files: 212, copied: 212, last_ok_at: "2026-12-03T10:30:00Z", last_run_at: "2026-12-03T10:30:00Z", last_error: null, last_download_at: "2026-12-01T18:00:00Z", last_download_by: "dana@example.com", ...o });
  check(F.backupSummary(st({})) === "212 of 212 uploaded files are copied to the backup folder · last copy Dec 3, 2026", `the summary line (${F.backupSummary(st({}))})`);
  check(F.backupSummary(st({ files: 1, copied: 1 })).startsWith("1 of 1 uploaded file is copied") && F.backupSummary(null) === "Not set up yet." && /No uploaded files yet/.test(F.backupSummary(st({ files: 0, copied: 0 }))), "one file, no files and not set up each read right");
  check(F.backupWarning(st({}), NOW) === "" && F.backupWarning(null, NOW) === "", "no warning when the copy is in order, or not set up");
  check(F.backupWarning(st({ last_ok_at: "2026-11-25T10:30:00Z" }), NOW) === "The nightly backup of uploaded files last ran 8 days ago.", "a warning after more than seven days");
  check(F.backupWarning(st({ last_ok_at: "2026-11-26T12:00:00Z" }), NOW) === "", "seven days is not yet late");
  check(/did not finish: the backup folder refused/.test(F.backupWarning(st({ last_error: "the backup folder refused it (403)" }), NOW)), "a failed run is said, with its reason");
  check(F.backupWarning(st({ last_ok_at: null }), NOW) === "The nightly backup of uploaded files has not run yet." && F.backupWarning(st({ last_ok_at: null, files: 0, copied: 0 }), NOW) === "", "never run: said when there are files");
  check(F.backupWarning(st({ copied: 210, last_ok_at: "2026-12-01T10:30:00Z" }), NOW) === "2 uploaded files are not yet in the backup folder." && F.backupWarning(st({ copied: 210 }), NOW) === "", "files left uncopied for two days are said; today's uploads are not");
  // Back up now calls again while files remain.
  let n = 0;
  const seq = [{ copied: 50, failed: 0, remaining: 20, error: null }, { copied: 20, failed: 0, remaining: 0, error: null }];
  const t = await F.backupNow(WS, { post: async () => seq[n++] });
  check(n === 2 && t.copied === 70 && t.remaining === 0 && t.error === null, "Back up now carries on until nothing is left");
  n = 0;
  const t2 = await F.backupNow(WS, { post: async () => { n++; return { copied: 0, failed: 3, remaining: 3, error: "3 files could not be copied" }; } });
  check(n === 1 && t2.error, "and stops at once on an error");

  // 7b. Download all files: the copy kept outside Supabase.
  check(F.downloadSummary(st({})) === "Last downloaded Dec 1, 2026 by dana@example.com" && F.downloadSummary(st({ last_download_at: null })) === "Never downloaded", "the row says when the files were last downloaded, and by whom");
  check(/never been downloaded/.test(F.backupWarning(st({ last_download_at: null }), NOW)) && F.downloadReminder(st({ last_download_at: null, files: 0, copied: 0 }), NOW) === "", "never downloaded: an Admin is reminded, when there are files");
  check(F.downloadReminder(st({ last_download_at: "2026-11-01T12:00:00Z" }), NOW) === "Your uploaded files were last downloaded 32 days ago. Download them again in Setup to keep the outside copy current." && F.downloadReminder(st({ last_download_at: "2026-11-02T12:00:00Z" }), NOW) === "", "reminded after more than 31 days, not at 31");
  check(/did not finish/.test(F.backupWarning(st({ last_error: "x", last_download_at: null }), NOW)), "a failed nightly copy is said before the reminder");
  check(F.zipName("deal-docs", `${WS}/d1/Sample lease.pdf`) === "deal-docs/d1/Sample lease.pdf", "a file's name in the zip is its folder and its path, without the firm's id");
  const sizes = (parts) => parts.map((p) => p.map((f) => f.size));
  check(JSON.stringify(sizes(F.zipParts([{ size: 60 }, { size: 50 }, { size: 120 }, { size: 10 }], 100))) === "[[60],[50],[120],[10]]" && JSON.stringify(sizes(F.zipParts([{ size: 40 }, { size: 50 }, { size: 30 }], 100))) === "[[40,50],[30]]" && F.zipParts([]).length === 0, "the files are split into zips of a set size, in order, none left out");
  check(F.zipFileName("Model Fund I", "2026-12-03", 1, 1) === "Baywise files Model Fund I 2026-12-03.zip" && F.zipFileName("A/B: C", "2026-12-03", 2, 3) === "Baywise files AB C 2026-12-03 part 2 of 3.zip", "the zip is named for the firm and the day, and for its part when there are several");
  // A zip made here is read back: every file's own bytes, under its own name.
  const unzip = async (blob) => {
    const b = Buffer.from(await blob.arrayBuffer()); const out = {};
    let e = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); const n = b.readUInt16LE(e + 10); let p = b.readUInt32LE(e + 16);
    for (let i = 0; i < n; i++) {
      const size = b.readUInt32LE(p + 24), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), at = b.readUInt32LE(p + 42);
      const name = b.subarray(p + 46, p + 46 + nl).toString("utf8");
      const ds = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
      out[name] = b.subarray(ds, ds + size); p += 46 + nl + xl + cl;
    }
    return out;
  };
  const bin = (n, seed) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + seed) % 256);
  const store = { [`deal-docs/${WS}/d1/Sample lease.pdf`]: bin(700, 1), [`leases/${WS}/l/Bail café.pdf`]: bin(300, 2), [`asset-photos/${WS}/x/c.png`]: bin(50, 3) };
  const mkIo = (o = {}) => { const io = { saved: [], noted: null, list: async () => Object.entries(store).map(([k, v]) => ({ bucket: k.split("/")[0], path: k.split("/").slice(1).join("/"), size: v.length })), read: async (b, p2) => { if (o.missing === `${b}/${p2}`) throw new Error("gone"); return store[`${b}/${p2}`]; }, save: (blob, name) => io.saved.push({ blob, name }), note: async (k) => { io.noted = k; } }; return io; };
  let io = mkIo(); const seen = [];
  let d = await F.downloadAllFiles({ firmName: "Model Fund I", dayISO: "2026-12-03", io, onProgress: (a2, b2) => seen.push(`${a2}/${b2}`) });
  check(d.files === 3 && d.zips === 1 && d.error === null && io.saved.length === 1 && io.saved[0].name === "Baywise files Model Fund I 2026-12-03.zip" && io.noted === 3 && seen.join() === "1/3,2/3,3/3", `Download all files makes one zip of the three files and notes it (${JSON.stringify(d)})`);
  const z = await unzip(io.saved[0].blob);
  check(Object.keys(z).sort().join("|") === ["asset-photos/x/c.png", "deal-docs/d1/Sample lease.pdf", "leases/l/Bail café.pdf"].join("|") && Object.entries(store).every(([k, v]) => Buffer.from(v).equals(z[F.zipName(k.split("/")[0], k.split("/").slice(1).join("/"))])), "the zip holds every file's own bytes under its own name (ties to what is stored)");
  io = mkIo({ missing: `leases/${WS}/l/Bail café.pdf` });
  d = await F.downloadAllFiles({ firmName: "Model Fund I", dayISO: "2026-12-03", io });
  check(d.files === 2 && d.missed.length === 1 && /1 file could not be read and is not in the download \(leases\/l\/Bail café\.pdf\)/.test(d.error) && io.noted === null && io.saved.length === 1, "a file that cannot be read is named, the rest is still downloaded, and the download is not noted as complete");
  io = mkIo(); io.list = async () => { throw new Error("x"); };
  d = await F.downloadAllFiles({ firmName: "F", dayISO: "2026-12-03", io });
  check(/could not be read/.test(d.error) && io.saved.length === 0, "with no list (the script not run) it says so and downloads nothing");
  // The zip writer still writes text as before (the Excel export uses it).
  const tz = await unzip(j(R + "/lib/xlsx.js").zipStore([["a.txt", "héllo"]], "application/zip"));
  check(tz["a.txt"].toString("utf8") === "héllo", "the zip writer still stores text");

  // 8. Where it shows.
  const setup = read("components/SetupPage.jsx"), page = read("app/page.jsx"), card = read("components/FileBackupCard.jsx");
  check(/\{hasFirm && fileBackup\}/.test(setup) && /fileBackup=\{isAdmin \? <FileBackupCard/.test(page), "the row is in Setup → Firm, for Admins of a firm");
  check(/activeTab === "home" && isAdmin && fileBackupWarning/.test(page) && /data-testid="backup-warning"/.test(page), "Home warns an Admin only, and only when there is something to say");
  check(/Back up now/.test(card) && /a file deleted in Baywise stays in the copy/.test(card), "the row has Back up now and says the copy keeps deleted files");
  check(/data-testid="file-download-all"/.test(card) && /Download all files/.test(card) && /to keep outside Supabase/.test(card), "the second row is Download all files, and says what it is for");
  check(!/Google/.test(card + read("lib/fileBackup.js").replace(/^\/\/.*$/gm, "")), "nothing an Admin reads names Google");

  // 9. The release's own records.
  const V = j(R + "/lib/version.js");
  const manual = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
  check(/^1\.3\.\d+(\.\d+)?$/.test(V.APP_VERSION ?? V.VERSION ?? V.default ?? ""), "the version is 1.3.1.2 or later");
  check(/### What's in 1\.3\.1\.2/.test(manual) && /New in 1\.3\.1\.2\./.test(manual) && /\| \*\*1\.3\.1\.2\*\* \|/.test(manual), "the manual has the release's notes and its roadmap row");
  check(/Restoring a file from the backup folder/.test(manual) && /Download all files/.test(manual) && !/GCS_BACKUP_KEY|Storage Object Creator/.test(manual), "the manual has the setup steps, the download and how to restore a file, and no Google step");
  check(/\| 1\.3\.1\.2 \|/.test(plan) && /Go with option 2/.test(plan) && /do it in supabase/.test(plan), "the plan has the release's row and the user's decisions");

  console.log(`${fail ? "FAILED" : "ok"}: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
