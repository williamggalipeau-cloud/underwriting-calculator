// Baywise 1.2.10: Chat. The entry point Supabase runs; everything it does is
// in core.ts. The Anthropic key is read here, from this project's secrets
// (ANTHROPIC_API_KEY), and nowhere else. SUPABASE_URL and SUPABASE_ANON_KEY
// are given to every Edge Function by Supabase; the anon key is the public
// one the app itself uses. CHAT_ORIGINS (optional) adds addresses the app may
// call from, separated by commas.
import Anthropic from "npm:@anthropic-ai/sdk@1.15.0";
import { makeCaller, makeHandler } from "./core.ts";

const key = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const caller = key ? makeCaller(Anthropic, key) : null;

Deno.serve(makeHandler({
  fetch,
  supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
  anonKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  callModel: caller?.callModel ?? null,
  errorOf: caller?.errorOf,
  extraOrigins: (Deno.env.get("CHAT_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
}));
