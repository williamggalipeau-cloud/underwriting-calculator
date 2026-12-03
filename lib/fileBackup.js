// 1.3.1.2: the backup of uploaded files (supabase/functions/backup-files, supabase/release_1_3_1_2.sql).
// The user, 12/3: Supabase's database backups do not include the uploaded files. Two things protect them:
//   1. every night each file is copied to a private backup folder in the same Supabase project (add-only);
//   2. an Admin downloads all the firm's files as a zip, to keep a copy outside Supabase ("do it in supabase",
//      after Google Cloud's setup proved too much). Baywise notes each download and reminds when it is old.
// This is what Setup → Firm shows an Admin, and the warning on Home. Nothing here holds a key.
import { zipStore } from "@/lib/xlsx";
import { SUPABASE_KEY, SUPABASE_URL, getSession, supabase } from "@/lib/cloud";

export const BACKUP_URL = `${SUPABASE_URL}/functions/v1/backup-files`;
export const BACKUP_LATE_DAYS = 7; // the user, 12/3: weekly was the ask; the copy runs nightly and is "late" after a week
export const DOWNLOAD_LATE_DAYS = 31; // the copy kept outside Supabase: once a month
export const ZIP_PART_BYTES = 200 * 1024 * 1024; // a zip holds about this much, so a phone can make it; more files make more zips

// The status for one firm, or null when it is not set up (the script has not been run) or cannot be read.
// { set_up, files, copied, last_run_at, last_error, last_ok_at, last_download_at, last_download_by, last_download_files }
export async function backupStatus(workspaceId) {
  if (!workspaceId) return null;
  try {
    const { data, error } = await supabase().rpc("file_backup_status", { ws: workspaceId });
    if (error) return null;
    return data && typeof data === "object" && !Array.isArray(data) && data.set_up ? data : null;
  } catch { return null; }
}

// "Back up now": runs are short, so it calls again while files remain and each call copies some.
// Returns { copied, failed, remaining, error }.
export async function backupNow(workspaceId, { rounds = 20, post = null } = {}) {
  const sess = post ? null : await getSession();
  if (!post && !sess?.access_token) return { copied: 0, failed: 0, remaining: null, error: "Sign in to start a backup." };
  const call = post ?? (async () => {
    const res = await fetch(BACKUP_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.access_token}`, apikey: SUPABASE_KEY }, body: JSON.stringify({ ws: workspaceId }) });
    const body = await res.json().catch(() => null);
    if (res.status === 404) return { error: "The backup is not set up yet: its function has not been added to Supabase." };
    if (res.status === 403) return { error: "Only an Admin can start a backup." };
    if (!res.ok || !body) return { error: `The backup could not be started (${res.status}).` };
    return body;
  });
  const total = { copied: 0, failed: 0, remaining: null, error: null };
  for (let i = 0; i < rounds; i++) {
    let r;
    try { r = await call(); } catch { r = { error: "The backup could not be reached. Check your connection and try again." }; }
    total.copied += Number(r.copied) || 0;
    total.failed = Number(r.failed) || 0;
    total.remaining = r.remaining ?? null;
    total.error = r.error ?? null;
    if (r.error || !(Number(r.remaining) > 0) || !(Number(r.copied) > 0)) break;
  }
  return total;
}

const daysBetween = (fromISO, nowMs) => Math.floor((nowMs - new Date(fromISO).getTime()) / 86400000);
const day = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };

// The line in Setup: "212 of 212 uploaded files are copied to the backup folder · last copy Dec 3, 2026".
export function backupSummary(status) {
  if (!status) return "Not set up yet.";
  const files = Number(status.files) || 0, copied = Number(status.copied) || 0;
  const count = files === 0 ? "No uploaded files yet" : `${copied} of ${files} uploaded file${files === 1 ? " is" : "s are"} copied to the backup folder`;
  return `${count}${status.last_ok_at ? ` · last copy ${day(status.last_ok_at)}` : " · no copy has finished yet"}`;
}

// The second line in Setup: when the firm's files were last downloaded.
export function downloadSummary(status) {
  if (!status) return "";
  if (!status.last_download_at) return "Never downloaded";
  return `Last downloaded ${day(status.last_download_at)}${status.last_download_by ? ` by ${status.last_download_by}` : ""}`;
}

// What an Admin is warned about, or "" when everything is in order. `nowMs` is the clock.
// The nightly copy first; then the copy kept outside Supabase.
export function backupWarning(status, nowMs = Date.now()) {
  if (!status) return "";
  const files = Number(status.files) || 0, copied = Number(status.copied) || 0;
  if (status.last_error) return `The nightly backup of uploaded files did not finish: ${status.last_error}`;
  if (!status.last_ok_at) return files > 0 ? "The nightly backup of uploaded files has not run yet." : "";
  const late = daysBetween(status.last_ok_at, nowMs);
  if (late > BACKUP_LATE_DAYS) return `The nightly backup of uploaded files last ran ${late} days ago.`;
  if (copied < files && late >= 2) return `${files - copied} uploaded file${files - copied === 1 ? " is" : "s are"} not yet in the backup folder.`;
  return downloadReminder(status, nowMs);
}
export function downloadReminder(status, nowMs = Date.now()) {
  if (!status || !(Number(status.files) > 0)) return "";
  if (!status.last_download_at) return "Your uploaded files have never been downloaded. Download them in Setup to keep a copy outside Supabase.";
  const old = daysBetween(status.last_download_at, nowMs);
  return old > DOWNLOAD_LATE_DAYS ? `Your uploaded files were last downloaded ${old} days ago. Download them again in Setup to keep the outside copy current.` : "";
}

// ── Download all files ────────────────────────────────────────────────────────
// A file's name in the zip: its folder, then its path without the firm's id.
export const zipName = (bucket, path) => `${bucket}/${String(path).split("/").slice(1).join("/")}`;
// The files in zips of about ZIP_PART_BYTES each, in the order given. A file bigger than a part has a part to itself.
export function zipParts(files, limit = ZIP_PART_BYTES) {
  const parts = []; let cur = [], size = 0;
  for (const f of files) {
    const n = Number(f.size) || 0;
    if (cur.length && size + n > limit) { parts.push(cur); cur = []; size = 0; }
    cur.push(f); size += n;
  }
  if (cur.length) parts.push(cur);
  return parts;
}
export const zipFileName = (firmName, dayISO, part, of) => `Baywise files ${String(firmName || "firm").replace(/[^\w .-]+/g, "").trim() || "firm"} ${dayISO}${of > 1 ? ` part ${part} of ${of}` : ""}.zip`;

// Downloads every file of the firm as one or more zips. `io` is the outside world, so the tests run it:
//   list() → [{ bucket, path, size }], read(bucket, path) → Uint8Array, save(blob, name), note(files).
// Returns { files, zips, missed: [names], error }.
export async function downloadAllFiles({ firmName = "", dayISO, io, onProgress = null }) {
  let files;
  try { files = await io.list(); } catch { return { files: 0, zips: 0, missed: [], error: "The list of files could not be read. Has supabase/release_1_3_1_2.sql been run?" }; }
  if (!files.length) return { files: 0, zips: 0, missed: [], error: null };
  const parts = zipParts(files);
  const missed = []; let done = 0, got = 0;
  for (let i = 0; i < parts.length; i++) {
    const entries = [];
    for (const f of parts[i]) {
      try { entries.push([zipName(f.bucket, f.path), await io.read(f.bucket, f.path)]); got++; }
      catch { missed.push(zipName(f.bucket, f.path)); }
      onProgress?.(++done, files.length);
    }
    if (entries.length) io.save(zipStore(entries, "application/zip"), zipFileName(firmName, dayISO, i + 1, parts.length));
  }
  // The download is noted only when every file is in it: a partial one must not quiet the reminder.
  if (!missed.length) { try { await io.note(got); } catch { /* the reminder simply stays */ } }
  return { files: got, zips: parts.length, missed, error: missed.length ? `${missed.length} file${missed.length === 1 ? "" : "s"} could not be read and ${missed.length === 1 ? "is" : "are"} not in the download (${missed[0]}${missed.length > 1 ? ", …" : ""}).` : null };
}

// The outside world for the app itself.
export const browserIo = (workspaceId, save) => ({
  list: async () => { const { data, error } = await supabase().rpc("file_backup_list", { ws: workspaceId }); if (error) throw error; return data ?? []; },
  read: async (bucket, path) => { const { data, error } = await supabase().storage.from(bucket).download(path); if (error || !data) throw error ?? new Error("no file"); return new Uint8Array(await data.arrayBuffer()); },
  save,
  note: async (files) => { const { error } = await supabase().rpc("file_backup_downloaded", { ws: workspaceId, files }); if (error) throw error; },
});
