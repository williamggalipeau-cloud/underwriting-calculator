// 1.3.1.2: the copy of uploaded files to Google Cloud (supabase/functions/backup-files, supabase/release_1_3_1_2.sql).
// The user, 12/3: Supabase's database backups do not include the uploaded files, so every night each file is
// copied to a bucket in the firm's own Google Cloud. This is what Setup → Firm shows an Admin, and the warning on
// Home when the copy is late. Nothing here holds a key.
import { SUPABASE_KEY, SUPABASE_URL, getSession, supabase } from "@/lib/cloud";

export const BACKUP_URL = `${SUPABASE_URL}/functions/v1/backup-files`;
export const BACKUP_LATE_DAYS = 7; // the user, 12/3: weekly was the ask; the copy runs nightly and is "late" after a week

// The status for one firm, or null when it is not set up (the script has not been run) or cannot be read.
// { set_up, files, copied, last_run_at, last_error, last_ok_at }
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

// The line in Setup: "212 of 212 uploaded files are copied to Google Cloud · last copy Dec 3, 2026".
export function backupSummary(status) {
  if (!status) return "Not set up yet.";
  const files = Number(status.files) || 0, copied = Number(status.copied) || 0;
  const count = files === 0 ? "No uploaded files yet" : `${copied} of ${files} uploaded file${files === 1 ? " is" : "s are"} copied to Google Cloud`;
  return `${count}${status.last_ok_at ? ` · last copy ${day(status.last_ok_at)}` : " · no copy has finished yet"}`;
}

// What an Admin is warned about, or "" when the copy is in order. `nowMs` is the clock.
export function backupWarning(status, nowMs = Date.now()) {
  if (!status) return "";
  const files = Number(status.files) || 0, copied = Number(status.copied) || 0;
  if (status.last_error) return `The file backup to Google Cloud did not finish: ${status.last_error}`;
  if (!status.last_ok_at) return files > 0 ? "The file backup to Google Cloud has not run yet." : "";
  const late = daysBetween(status.last_ok_at, nowMs);
  if (late > BACKUP_LATE_DAYS) return `The file backup to Google Cloud last ran ${late} days ago.`;
  if (copied < files && late >= 2) return `${files - copied} uploaded file${files - copied === 1 ? " is" : "s are"} not yet copied to Google Cloud.`;
  return "";
}
