// Baywise 1.2.10: Chat. The entry point Supabase runs; everything it does is
// in core.ts. The Anthropic key is read here, from this project's secrets
// (ANTHROPIC_API_KEY), and nowhere else. SUPABASE_URL and the project's public
// key are given to every Edge Function by Supabase (SUPABASE_PUBLISHABLE_KEYS,
// or SUPABASE_ANON_KEY on an older project); it is the key the app itself
// uses, and the function prefers the one the app sends. CHAT_ORIGINS
// (optional) adds addresses the app may call from, separated by commas.
import Anthropic from "npm:@anthropic-ai/sdk@1.15.0";
import { makeCaller, makeHandler } from "./core.ts";

const key = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const publicKey = (() => {
  try { return String(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")?.default ?? ""); } catch { return ""; }
})() || (Deno.env.get("SUPABASE_ANON_KEY") ?? "");
const caller = key ? makeCaller(Anthropic, key) : null;

Deno.serve(makeHandler({
  fetch,
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
  anonKey: publicKey,
  callModel: caller?.callModel ?? null,
  errorOf: caller?.errorOf,
  extraOrigins: (Deno.env.get("CHAT_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
}));
