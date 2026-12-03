// Baywise 1.3.1.2: the nightly copy of every uploaded file to a backup folder.
// The user, 12/3: Supabase's database backups do not include the files in Storage, so each file of the three
// folders is copied to a fourth, private folder, "file-backups", that the app itself can never read, change or
// delete from. First built to copy to Google Cloud ("can we back it up to google cloud"); Google's setup proved too
// much ("to hell with google"; "do it in supabase"), so the copy stays in this Supabase project and the copy that
// lives outside Supabase is the "Download all files" button in Setup (lib/fileBackup.js).
//
// It only ever ADDS: a file is written without "upsert" (never over an existing one) and nothing here deletes.
// A file deleted in Baywise stays in the copy. The backup folder has no access rule at all, so nobody signed in
// to the app can touch it; the firm's owner sees it in Supabase's own dashboard.
//
// Keys: this is the ONE place Baywise uses Supabase's service_role key (the user lifted the rule for this use,
// 12/3: "Go with option 2", a copy that runs with nobody signed in). It is read from the function's own
// environment in index.ts and is sent only to this project's own address. It is not in the repository, the app
// or a response.
//
// Everything here takes its `fetch` and its clock from the caller, so tests/node/backup1312.test.cjs runs it.

export const BUCKETS = ["deal-docs", "leases", "asset-photos"];
export const DEFAULT_ORIGINS = ["https://baywise.baysidecre.com"];
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+-williamggalipeau-clouds-projects\.vercel\.app$/;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
export const BACKUP_BUCKET = "file-backups";
export const RUN_BUDGET_MS = 100_000; // a run stops taking new files after this; the next run carries on

export function allowedOrigin(origin: string | null, extra: string[] = []): string {
  const o = String(origin ?? "");
  return [...DEFAULT_ORIGINS, ...extra].includes(o) || PREVIEW_ORIGIN.test(o) || LOCAL_ORIGIN.test(o) ? o : "";
}
export function corsHeaders(origin: string | null, extra: string[] = []): Record<string, string> {
  const o = allowedOrigin(origin, extra);
  return {
    ...(o ? { "Access-Control-Allow-Origin": o } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

// The name a file has in the backup folder: its own folder's name, then its own path (which starts with the firm's id).
export const objectName = (bucket: string, path: string): string => `${bucket}/${path}`;
const encPath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

export type Deps = {
  fetch: typeof fetch;
  now: () => number;
  supabaseUrl: string;
  serviceKey: string; // Supabase's service_role key: used for this project's own address only
  publicKey: string;
  extraOrigins?: string[];
};
type Item = { bucket: string; path: string; size?: number };

// A message written here for the person to read. Only these reach an answer or the run's record; anything else
// that goes wrong is reported as "an unexpected error", so no internal detail of an exception is ever sent out.
export class Said extends Error {}
const UNEXPECTED = "The backup stopped on an unexpected error. Try again; if it repeats, look at the function's log in Supabase.";
const said = (e: unknown): string => (e instanceof Said ? e.message : UNEXPECTED);

const sbHeaders = (d: Deps, more: Record<string, string> = {}) => ({ apikey: d.serviceKey, Authorization: `Bearer ${d.serviceKey}`, "Content-Type": "application/json", ...more });
async function rest(d: Deps, path: string, init: RequestInit = {}): Promise<any> {
  const res = await d.fetch(`${d.supabaseUrl}/rest/v1/${path}`, { ...init, headers: sbHeaders(d, (init.headers as Record<string, string>) ?? {}) });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  if (!res.ok) throw new Said(`The database refused a step of the backup (${res.status}). Has supabase/release_1_3_1_2.sql been run?`);
  return body;
}

// One file: read it from its folder, write it to the backup folder. "copied" also when the copy is already there.
export async function copyOne(d: Deps, item: Item): Promise<{ ok: boolean; size: number; error?: string }> {
  if (!BUCKETS.includes(item.bucket)) return { ok: false, size: 0, error: "not one of the app's folders" };
  const auth = { apikey: d.serviceKey, Authorization: `Bearer ${d.serviceKey}` };
  const src = await d.fetch(`${d.supabaseUrl}/storage/v1/object/${item.bucket}/${encPath(item.path)}`, { headers: auth });
  if (!src.ok) return { ok: false, size: 0, error: `could not be read (${src.status})` };
  const bytes = await src.arrayBuffer();
  const out = await d.fetch(`${d.supabaseUrl}/storage/v1/object/${BACKUP_BUCKET}/${encPath(objectName(item.bucket, item.path))}`, { method: "POST", headers: { ...auth, "Content-Type": src.headers.get("content-type") || "application/octet-stream", "x-upsert": "false" }, body: bytes });
  if (out.ok) return { ok: true, size: bytes.byteLength };
  const body = await out.text().catch(() => "");
  if (out.status === 409 || /"statusCode"\s*:\s*"?409|Duplicate|already exists/i.test(body)) return { ok: true, size: bytes.byteLength }; // the copy is already there
  return { ok: false, size: bytes.byteLength, error: `the backup folder refused it (${out.status})` };
}

// A whole run. Returns what the status card shows; never throws.
export async function runBackup(d: Deps): Promise<{ copied: number; failed: number; remaining: number | null; error: string | null }> {
  const started = d.now();
  let run: any = null, copied = 0, failed = 0, remaining: number | null = null, error: string | null = null;
  const tried = new Set<string>();
  try {
    run = (await rest(d, "file_backup_runs", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({}) }))?.[0] ?? null;
    let firstError = "";
    for (;;) {
      const pending: Item[] = ((await rest(d, "rpc/file_backup_pending", { method: "POST", body: JSON.stringify({ max_rows: 200 }) })) ?? []).filter((x: Item) => !tried.has(`${x.bucket}/${x.path}`));
      if (!pending.length) break;
      for (const item of pending) {
        if (d.now() - started > RUN_BUDGET_MS) break;
        tried.add(`${item.bucket}/${item.path}`);
        const r = await copyOne(d, item).catch(() => ({ ok: false, size: 0, error: "could not be copied" }));
        if (r.ok) {
          await rest(d, "file_backups", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ bucket: item.bucket, path: item.path, size: r.size }) });
          copied++;
        } else { failed++; firstError ||= `${item.path.split("/").pop()}: ${r.error}`; }
      }
      if (d.now() - started > RUN_BUDGET_MS) break;
    }
    if (failed) error = `${failed} file${failed === 1 ? "" : "s"} could not be copied (${firstError}).`;
    remaining = Number(await rest(d, "rpc/file_backup_remaining", { method: "POST", body: "{}" }));
  } catch (e) { error = said(e); }
  if (run?.id != null) await rest(d, `file_backup_runs?id=eq.${run.id}`, { method: "PATCH", body: JSON.stringify({ finished_at: new Date(d.now()).toISOString(), copied, failed, remaining, error }) }).catch(() => {});
  return { copied, failed, remaining, error };
}

// Who may start a run: the nightly job (it sends the secret the database script made, which only the database
// and this function can read), or an Admin of a firm pressing "Back up now" (their own sign-in is checked by the
// database: file_backup_status refuses anyone who is not an Admin of that firm).
export async function mayRun(req: Request, body: any, d: Deps): Promise<boolean> {
  const sent = req.headers.get("x-backup-secret") ?? "";
  if (sent) {
    const rows = await rest(d, "file_backup_config?select=secret&limit=1").catch(() => null);
    const secret = String(rows?.[0]?.secret ?? "");
    return secret.length >= 16 && sent === secret;
  }
  const auth = req.headers.get("authorization") ?? "";
  const ws = String(body?.ws ?? "");
  if (!/^Bearer\s+\S+/.test(auth) || !/^[0-9a-f-]{36}$/.test(ws)) return false;
  const res = await d.fetch(`${d.supabaseUrl}/rest/v1/rpc/file_backup_status`, { method: "POST", headers: { apikey: d.publicKey, Authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify({ ws }) });
  await res.text().catch(() => "");
  return res.ok;
}

export function makeHandler(d: Deps) {
  const json = (body: unknown, status: number, origin: string | null) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...corsHeaders(origin, d.extraOrigins) } });
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get("origin");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin, d.extraOrigins) });
    if (req.method !== "POST") return json({ error: "method" }, 405, origin);
    if (!d.supabaseUrl || !d.serviceKey) return json({ error: "not_set_up" }, 500, origin);
    const body = await req.json().catch(() => ({}));
    if (!(await mayRun(req, body, d).catch(() => false))) return json({ error: "not_allowed", message: "Only an Admin, or the nightly job, can start a backup." }, 403, origin);
    return json(await runBackup(d), 200, origin);
  };
}
