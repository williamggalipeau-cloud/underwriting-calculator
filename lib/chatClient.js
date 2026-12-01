// 1.2.10: Chat's calls to the firm's Supabase project.
//   - the Chat function (supabase/functions/chat), which is the only thing
//     that talks to Claude. The app sends it the conversation with the
//     person's own sign-in token; the function holds the Anthropic key.
//   - the database, for whether this person may use Chat, their past chats
//     (private to them) and, for administrators, the Chat settings.
// Set up by supabase/release_1_2_10.sql. Nothing here holds a key of
// Anthropic's.
import { SUPABASE_KEY, SUPABASE_URL, getSession, supabase } from "@/lib/cloud";

export const CHAT_URL = `${SUPABASE_URL}/functions/v1/chat`;
export const CHAT_MODELS = [["claude-sonnet-5-5", "Claude Sonnet"], ["claude-haiku-5-5", "Claude Haiku (faster, costs less)"], ["claude-opus-5-5", "Claude Opus (costs more)"]];
export const DEFAULT_CHAT_SETTINGS = { model: "claude-sonnet-5-5", monthly_limit_usd: 20 };
const notSetUp = (msg) => /does not exist|schema cache|Could not find the function|404/i.test(String(msg ?? ""));

// May this person use Chat? { allowed, reason, role, email, model, limit, spent }.
// reason: not_member | not_on_list | limit_reached | not_set_up | failed.
export async function chatGate(workspaceId) {
  try {
    const { data, error } = await supabase().rpc("chat_gate", { ws: workspaceId });
    if (error) return { allowed: false, reason: notSetUp(error.message) ? "not_set_up" : "failed" };
    return data && typeof data === "object" && !Array.isArray(data) ? data : { allowed: false, reason: "not_set_up" };
  } catch { return { allowed: false, reason: "failed" }; }
}

// One round with the Chat function. Throws { code, message, detail }.
export async function postChat(workspaceId, messages) {
  const sess = await getSession();
  if (!sess?.access_token) throw { code: "not_signed_in", message: "Sign in to use Chat." };
  let res;
  try {
    res = await fetch(CHAT_URL, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.access_token}`, apikey: SUPABASE_KEY }, body: JSON.stringify({ workspace_id: workspaceId, messages }) });
  } catch { throw { code: "busy", message: "Chat could not be reached. Check your connection and try again." }; }
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  if (res.ok && body?.message) return body;
  if (body?.error) throw { code: body.error, message: body.message || "Chat could not answer just now. Try again.", detail: body.detail || "" };
  if (res.status === 404) throw { code: "not_set_up", message: "Chat is not set up yet: its function has not been added to Supabase. An administrator can add it." };
  if (res.status === 401) throw { code: "not_signed_in", message: "Your sign-in has run out. Sign in again to use Chat." };
  throw { code: "failed", message: "Chat could not answer just now. Try again.", detail: `The Chat function answered ${res.status}.` };
}

// ── Past chats (each person's own) ──
export async function listThreads(workspaceId) {
  const { data, error } = await supabase().from("chat_threads").select("id, title, scope, updated_at, messages").eq("workspace_id", workspaceId).order("updated_at", { ascending: false }).limit(50);
  if (error) return [];
  return data ?? [];
}
// Saves a chat; returns its id. A new chat gets its id from the database.
export async function saveThread(workspaceId, { id = null, title, scope = "", messages }) {
  const sb = supabase();
  if (id) {
    const { error } = await sb.from("chat_threads").update({ title, scope, messages }).eq("id", id);
    if (error) throw new Error(error.message);
    return id;
  }
  const { data, error } = await sb.from("chat_threads").insert({ workspace_id: workspaceId, title, scope, messages }).select("id").single();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}
export async function deleteThread(id) {
  const { error } = await supabase().from("chat_threads").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Setup (administrators) ──
// { ready, settings, people: [{ email, added_by, added_at }], usage: { cost_usd, questions } | null }
export async function loadChatSetup(workspaceId) {
  const sb = supabase();
  const month = `${new Date().toISOString().slice(0, 7)}-01`;
  const [s, a, u] = await Promise.all([
    sb.from("chat_settings").select("model, monthly_limit_usd, updated_at, updated_by").eq("workspace_id", workspaceId).maybeSingle(),
    sb.from("chat_access").select("email, added_by, added_at").eq("workspace_id", workspaceId).order("added_at"),
    sb.from("chat_usage").select("month, questions, requests, cost_usd").eq("workspace_id", workspaceId).eq("month", month).maybeSingle(),
  ]);
  if (s.error && notSetUp(s.error.message)) return { ready: false, settings: DEFAULT_CHAT_SETTINGS, people: [], usage: null };
  return { ready: !s.error && !a.error, settings: { ...DEFAULT_CHAT_SETTINGS, ...(s.data ?? {}) }, people: a.data ?? [], usage: u.data ?? null };
}
export async function saveChatSettings(workspaceId, patch) {
  const { error } = await supabase().from("chat_settings").upsert({ workspace_id: workspaceId, ...patch }, { onConflict: "workspace_id" });
  if (error) throw new Error(error.message);
}
export async function addChatPerson(workspaceId, email) {
  const { error } = await supabase().from("chat_access").insert({ workspace_id: workspaceId, email: String(email).trim().toLowerCase() });
  if (error && !/duplicate|already exists/i.test(error.message)) throw new Error(error.message);
}
export async function removeChatPerson(workspaceId, email) {
  const { error } = await supabase().from("chat_access").delete().eq("workspace_id", workspaceId).eq("email", String(email).trim().toLowerCase());
  if (error) throw new Error(error.message);
}
