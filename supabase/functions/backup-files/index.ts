// Baywise 1.3.1.2: the nightly copy of uploaded files to the backup folder. The entry point Supabase runs;
// everything it does is in core.ts. Deployed with "Verify JWT" off: the function checks who is calling itself
// (core.ts mayRun). It needs no secret of its own: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and the public key are
// given to every Edge Function by Supabase. This is the only place Baywise reads the service_role key (the user,
// 12/3, for this one use).
import { makeHandler } from "./core.ts";

const publicKey = (() => {
  try { return String(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")?.default ?? ""); } catch { return ""; }
})() || (Deno.env.get("SUPABASE_ANON_KEY") ?? "");

Deno.serve(makeHandler({
  fetch,
  now: () => Date.now(),
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
  serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  publicKey,
  extraOrigins: (Deno.env.get("CHAT_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
}));
