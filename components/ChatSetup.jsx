"use client";

// 1.2.10: Setup → Chat, for administrators (mockup picture G): what Chat has
// cost this month, who may use it, and the model. The settings are kept in
// the database (supabase/release_1_2_10.sql); the Anthropic key is not here
// or anywhere in the app: it is a secret of the firm's Supabase project.
import { useEffect, useState } from "react";
import { CHAT_MODELS, addChatPerson, loadChatSetup, removeChatPerson, saveChatSettings } from "@/lib/chatClient";

const card = "rounded-xl border border-gray-200 bg-white p-4 text-sm";
const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40";
const usd = (v) => `$${(Number(v) || 0).toFixed(2)}`;

export default function ChatSetup({ workspaceId, email, onChanged }) {
  const [state, setState] = useState(null);
  const [msg, setMsg] = useState(null);
  const [person, setPerson] = useState("");
  const [limit, setLimit] = useState("");
  const [busy, setBusy] = useState(false);
  const load = async () => { try { const s = await loadChatSetup(workspaceId); setState(s); setLimit(String(s.settings.monthly_limit_usd ?? 20)); } catch (e) { setState({ ready: false, settings: {}, people: [], usage: null }); setMsg({ ok: false, text: e.message || String(e) }); } };
  useEffect(() => {
    let stop = false;
    loadChatSetup(workspaceId).then((s) => { if (!stop) { setState(s); setLimit(String(s.settings.monthly_limit_usd ?? 20)); } }).catch(() => { if (!stop) setState({ ready: false, settings: {}, people: [], usage: null }); });
    return () => { stop = true; };
  }, [workspaceId]);
  const act = async (fn, ok) => { setBusy(true); setMsg(null); try { await fn(); await load(); onChanged?.(); if (ok) setMsg({ ok: true, text: ok }); } catch (e) { setMsg({ ok: false, text: /row-level security|permission/i.test(e.message ?? "") ? "Only an administrator can change this." : e.message || String(e) }); } finally { setBusy(false); } };

  if (!state) return <section className={card} data-testid="setup-chat"><h3 className="font-semibold">Chat</h3><p className="mt-1 text-xs text-gray-500">Reading the Chat settings…</p></section>;
  const spent = Number(state.usage?.cost_usd) || 0, cap = Number(state.settings.monthly_limit_usd) || 0;
  const me = String(email ?? "").toLowerCase();
  const onList = state.people.some((p) => p.email === me);
  return (
    <section className={card} data-testid="setup-chat">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold text-gray-900">Chat <span className="ml-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Administrators only</span></h3>
        <span className="text-xs text-gray-500">Who may use it, and what it has cost.</span>
      </div>
      {msg && <p className={`mt-2 rounded-lg border px-3 py-2 text-xs ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} data-testid="setup-chat-msg">{msg.text}</p>}
      {!state.ready ? (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="setup-chat-not-ready">Chat is not set up in your database yet. Run <code>supabase/release_1_2_10.sql</code> in the Supabase SQL editor, then add the Chat function and its key (user manual, §12.2).</p>
      ) : (
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-gray-200 p-3" data-testid="setup-chat-usage">
            <p className="font-medium">This month</p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-2 rounded-full bg-primary" style={{ width: `${cap > 0 ? Math.min(100, (spent / cap) * 100) : 0}%` }} /></div>
            <p className="mt-1.5 text-xs text-gray-600">About {usd(spent)} of the {usd(cap)} limit · {state.usage?.questions ?? 0} question{(state.usage?.questions ?? 0) === 1 ? "" : "s"}.</p>
            <form className="mt-2 flex flex-wrap items-center gap-2 text-xs" onSubmit={(e) => { e.preventDefault(); const v = Number(limit); if (isFinite(v) && v >= 0) act(() => saveChatSettings(workspaceId, { model: state.settings.model, monthly_limit_usd: v }), "Limit saved."); }}>
              <label className="flex items-center gap-1 text-gray-700">Monthly limit $<input aria-label="Monthly limit" data-testid="setup-chat-limit" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} className="w-20 rounded-md border border-gray-300 px-2 py-1.5" /></label>
              <button type="submit" disabled={busy} className={`${btn} border-gray-300 bg-white text-gray-700`}>Save</button>
            </form>
            <p className="mt-1.5 text-xs text-gray-500">At the limit Chat stops until next month. This limit is Baywise&apos;s own count, at Anthropic&apos;s list prices; the limit that stops spending is the one set in your Anthropic account. Set both.</p>
          </div>
          <div className="rounded-lg border border-gray-200 p-3" data-testid="setup-chat-people">
            <p className="font-medium">Who may use Chat</p>
            <ul className="mt-1.5 space-y-1 text-xs">
              {state.people.length === 0 && <li className="text-gray-500">Nobody yet. Nobody sees the chat box.</li>}
              {state.people.map((p) => (
                <li key={p.email} className="flex items-center justify-between rounded bg-gray-50 px-2 py-1" data-testid="setup-chat-person">
                  <span>{p.email} <span className="rounded-full bg-emerald-50 px-1.5 text-emerald-800">On</span></span>
                  <button type="button" disabled={busy} className="text-gray-500 hover:text-red-600" onClick={() => act(() => removeChatPerson(workspaceId, p.email), `${p.email} can no longer use Chat.`)}>Remove</button>
                </li>
              ))}
            </ul>
            {!onList && me && <button type="button" disabled={busy} data-testid="setup-chat-me" className={`${btn} mt-2 border-blue-600 bg-blue-600 text-white`} onClick={() => act(() => addChatPerson(workspaceId, me), "Chat is on for you.")}>Turn Chat on for me</button>}
            <form className="mt-2 flex flex-wrap gap-2 text-xs" onSubmit={(e) => { e.preventDefault(); if (person.trim()) act(() => addChatPerson(workspaceId, person).then(() => setPerson("")), `${person.trim().toLowerCase()} can use Chat.`); }}>
              <input type="email" aria-label="Add a person" data-testid="setup-chat-add" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Add a person: colleague@company.com" className="w-60 rounded-md border border-gray-300 px-2 py-1.5" />
              <button type="submit" disabled={busy || !person.trim()} className={`${btn} border-gray-300 bg-white text-gray-700`}>Add</button>
            </form>
            <p className="mt-1.5 text-xs text-gray-500">The person must already be in your firm (People with access). Everyone else sees no chat box. A viewer (read only access) can&apos;t use Chat or have a document read, even on this list: a viewer sees them greyed.</p>
          </div>
          <div className="rounded-lg border border-gray-200 p-3" data-testid="setup-chat-model">
            <label className="block font-medium" htmlFor="chat-model">Model</label>
            <select id="chat-model" data-testid="setup-chat-model-pick" disabled={busy} value={state.settings.model} onChange={(e) => act(() => saveChatSettings(workspaceId, { model: e.target.value, monthly_limit_usd: cap }), "Model saved.")} className="mt-1.5 rounded-md border border-gray-300 px-2 py-1.5 text-xs">
              {CHAT_MODELS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <p className="mt-1.5 text-xs text-gray-500">Can be changed here without a new release.</p>
          </div>
          <div className="rounded-lg border border-gray-200 p-3" data-testid="setup-chat-may">
            <p className="font-medium">What Chat may use</p>
            <p className="mt-1.5 text-xs text-gray-600">Your firm&apos;s data in Baywise and its uploaded documents, limited to what the person asking can see. No web search. No outside connectors. It cannot change anything. Past chats are private to each person.</p>
          </div>
        </div>
      )}
    </section>
  );
}
