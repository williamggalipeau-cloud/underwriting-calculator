// Baywise 1.3.1.2: the nightly copy of every uploaded file to Google Cloud Storage.
// The user, 12/3: "can we back it up to google cloud since I already have an account?"; "Go with option 2" (a copy
// that runs with nobody signed in). Supabase's database backups do not include the files in Storage, so this copies
// each file of the three buckets to a bucket in the firm's own Google Cloud.
//
// It only ever ADDS: a file is written with ifGenerationMatch=0 (never over an existing one), and the Google
// service account is given "Storage Object Creator" on that one bucket, so it cannot read, change or delete.
// A file deleted in Baywise stays in the copy.
//
// Keys: this is the ONE place Baywise uses Supabase's service_role key (the user lifted the rule for this use,
// 12/3). It is read from the function's own environment in index.ts and is sent only to this project's own
// address. The Google key is a secret of the function (GCS_BACKUP_KEY). Neither is in the repository, the app
// or a response.
//
// Everything here takes its `fetch` and its clock from the caller, so tests/node/backup1312.test.cjs runs it.

export const BUCKETS = ["deal-docs", "leases", "asset-photos"];
export const DEFAULT_ORIGINS = ["https://baywise.baysidecre.com"];
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+-williamggalipeau-clouds-projects\.vercel\.app$/;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_SCOPE = "https://www.googleapis.com/auth/devstorage.read_write";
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

// The name a file has in Google Cloud: its Supabase bucket, then its own path (which starts with the firm's id).
export const objectName = (bucket: string, path: string): string => `${bucket}/${path}`;
const encPath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

const b64url = (bytes: Uint8Array | string): string => {
  const b = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// The Google key file as pasted into the function's secrets: { client_email, private_key }.
export function parseGoogleKey(raw: string): { client_email: string; private_key: string } | null {
  try {
    const k = JSON.parse(String(raw ?? ""));
    return k && typeof k.client_email === "string" && typeof k.private_key === "string" && k.private_key.includes("PRIVATE KEY") ? { client_email: k.client_email, private_key: k.private_key } : null;
  } catch { return null; }
}

// The signed request Google exchanges for a one-hour token (RS256, made with the key file's private key).
export async function googleAssertion(key: { client_email: string; private_key: string }, nowMs: number): Promise<string> {
  const iat = Math.floor(nowMs / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: key.client_email, scope: GOOGLE_SCOPE, aud: GOOGLE_TOKEN_URL, iat, exp: iat + 3600 }));
  const pem = key.private_key.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, new TextEncoder().encode(`${head}.${claim}`)));
  return `${head}.${claim}.${b64url(sig)}`;
}
export async function googleToken(key: { client_email: string; private_key: string }, f: typeof fetch, nowMs: number): Promise<string> {
  const res = await f(GOOGLE_TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${await googleAssertion(key, nowMs)}` });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.access_token) throw new Said(`Google did not accept the key (${res.status}). Check the key in the function's secrets.`);
  return String(body.access_token);
}

export type Deps = {
  fetch: typeof fetch;
  now: () => number;
  supabaseUrl: string;
  serviceKey: string; // Supabase's service_role key: used for this project's own address only
  publicKey: string;
  gcsBucket: string;
  googleKey: string; // the key file's text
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

// One file: read it from Supabase Storage, write it to Google Cloud. "copied" also when Google already has it.
export async function copyOne(d: Deps, token: string, item: Item): Promise<{ ok: boolean; size: number; error?: string }> {
  if (!BUCKETS.includes(item.bucket)) return { ok: false, size: 0, error: "not one of the app's folders" };
  const src = await d.fetch(`${d.supabaseUrl}/storage/v1/object/${item.bucket}/${encPath(item.path)}`, { headers: { apikey: d.serviceKey, Authorization: `Bearer ${d.serviceKey}` } });
  if (!src.ok) return { ok: false, size: 0, error: `could not be read (${src.status})` };
  const bytes = await src.arrayBuffer();
  const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(d.gcsBucket)}/o?uploadType=media&ifGenerationMatch=0&name=${encodeURIComponent(objectName(item.bucket, item.path))}`;
  const out = await d.fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": src.headers.get("content-type") || "application/octet-stream" }, body: bytes });
  if (out.ok || out.status === 412) return { ok: true, size: bytes.byteLength }; // 412: the copy is already there
  await out.text().catch(() => "");
  return { ok: false, size: bytes.byteLength, error: `Google refused it (${out.status})` };
}

// A whole run. Returns what the status card shows; never throws.
export async function runBackup(d: Deps): Promise<{ copied: number; failed: number; remaining: number | null; error: string | null }> {
  const started = d.now();
  let run: any = null, copied = 0, failed = 0, remaining: number | null = null, error: string | null = null;
  const tried = new Set<string>();
  try {
    run = (await rest(d, "file_backup_runs", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({}) }))?.[0] ?? null;
    const key = parseGoogleKey(d.googleKey);
    if (!d.gcsBucket || !key) throw new Said("Google Cloud is not set up yet: the bucket name or the key is missing from the function's secrets.");
    const token = await googleToken(key, d.fetch, d.now());
    let firstError = "";
    for (;;) {
      const pending: Item[] = ((await rest(d, "rpc/file_backup_pending", { method: "POST", body: JSON.stringify({ max_rows: 200 }) })) ?? []).filter((x: Item) => !tried.has(`${x.bucket}/${x.path}`));
      if (!pending.length) break;
      for (const item of pending) {
        if (d.now() - started > RUN_BUDGET_MS) break;
        tried.add(`${item.bucket}/${item.path}`);
        const r = await copyOne(d, token, item).catch(() => ({ ok: false, size: 0, error: "could not be copied" }));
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
