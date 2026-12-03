"use client";

// 1.2.10: Chat (user, 12/1; mockup docs/mockups/chat_1210_*, "yes to all").
// The box sits where it has been since 1.2.2, at the top of every tab; tapping
// it opens Chat over the screen the person is on. Chat reads what the person
// can see, names the screen each figure is from, quotes documents with their
// page, and changes nothing: a draft is shown in full for the person to copy
// (the report letter a draft could be put into was removed in this release).
// The conversation is lib/chatTalk.js; the figures are lib/chatTools.js; the
// only thing that talks to Claude is the function in the firm's Supabase
// project (supabase/functions/chat), reached through lib/chatClient.js.
import { PHONE_SENTENCE } from "@/lib/phoneRule";
import { useEffect, useMemo, useRef, useState } from "react";
import { addQuestion, awaitingAnswer, converse, parseAnswer, startMessages, threadTitle, viewOf } from "@/lib/chatTalk";
import { suggestedQuestions } from "@/lib/chatTools";
import { deleteThread, listThreads, postChat, saveThread } from "@/lib/chatClient";
import { usDate } from "@/lib/format";

// 1.2.39 (user, 12/3: "next to the chat box, we need a label so users see it"; "yes" to Ask Baywise and this hint).
export const CHAT_LABEL = "Ask Baywise";
export const CHAT_PROMPT = "Ask a question or say what you want to do";
const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40";

// The box at the top of every tab. Only people on the firm's Chat list see it.
export const CHAT_VIEWER_LINE = "Viewers can't use this. Ask an owner for edit access.";
// viewer (1.2.41; user, 12/3: "I'd like view only user to be able to see that the function exists, just not use it"):
// the box is shown greyed, with the reason; it does not open.
export function ChatBox({ onOpen, viewer = false }) {
  return (
    <div className="border-b border-gray-200 bg-white" data-testid="chat-placeholder" data-viewer={viewer || undefined}>
      <div className="mx-auto flex max-w-screen-2xl items-center gap-2 px-4 py-2 sm:px-6">
        <span className="shrink-0 text-xs font-semibold text-gray-800" data-testid="chat-label" aria-hidden="true">{CHAT_LABEL}</span>
        <button type="button" onClick={viewer ? undefined : onOpen} disabled={viewer} title={viewer ? CHAT_VIEWER_LINE : undefined} data-testid="chat-open" aria-label={viewer ? `${CHAT_LABEL}: ${CHAT_VIEWER_LINE}` : `${CHAT_LABEL}: open Chat`} className={`flex h-10 min-w-0 flex-1 items-center overflow-hidden rounded-full border text-left text-sm ${viewer ? "cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400" : "border-gray-300 bg-white text-gray-500 hover:border-primary"}`}>
          <span className="min-w-0 flex-1 truncate px-4" data-testid="chat-prompt">{viewer ? CHAT_VIEWER_LINE : CHAT_PROMPT}</span>
          <span aria-hidden="true" className={`mr-1 flex h-8 items-center rounded-full px-4 text-sm font-semibold text-white ${viewer ? "bg-gray-300" : "bg-primary"}`}>Ask</span>
        </button>
      </div>
    </div>
  );
}

function Parts({ parts, onGo }) {
  return parts.map((p, i) => {
    if (p.t === "bold") return <strong key={i}>{p.v}</strong>;
    if (p.t === "screen") return p.tab && onGo
      ? <button key={i} type="button" data-testid="chat-source" onClick={() => onGo(p.tab)} className="mx-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-semibold text-primary hover:underline">{p.v}</button>
      : <span key={i} className="mx-0.5 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-700">{p.v}</span>;
    return <span key={i}>{p.v}</span>;
  });
}
function Answer({ text, quotes, onGo }) {
  const blocks = useMemo(() => parseAnswer(text), [text]);
  const seen = new Set();
  const shown = quotes.filter((q) => { const k = `${q.title}|${q.page}|${q.text}`; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 4);
  return (
    <div className="mr-6 space-y-2 rounded-2xl rounded-bl-md border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900" data-testid="chat-answer">
      {blocks.map((b, i) => {
        if (b.type === "ul") return <ul key={i} className="list-disc space-y-0.5 pl-5">{b.items.map((it, k) => <li key={k}><Parts parts={it} onGo={onGo} /></li>)}</ul>;
        if (b.type === "table") return (
          // The inner box keeps the app's phone rule for wide tables (40rem, scrolled sideways) off an answer's small table: it fits the panel and its cells wrap.
          <div key={i} className="overflow-x-auto"><div><table className="w-full text-xs tabular-nums">
            <thead className="text-gray-500"><tr>{b.head.map((c, k) => <th key={k} className="px-1.5 py-1 text-left font-medium"><Parts parts={c} onGo={onGo} /></th>)}</tr></thead>
            <tbody>{b.rows.map((r, k) => <tr key={k} className="border-t border-gray-100">{r.map((c, n) => <td key={n} className="px-1.5 py-1 align-top"><Parts parts={c} onGo={onGo} /></td>)}</tr>)}</tbody>
          </table></div></div>
        );
        return <p key={i}>{b.general && <span className="mr-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600" data-testid="chat-general">General knowledge</span>}<Parts parts={b.parts} onGo={onGo} /></p>;
      })}
      {shown.map((q, i) => (
        <blockquote key={i} className="border-l-2 border-gray-300 pl-2 text-xs text-gray-600" data-testid="chat-quote">
          <span className="italic">“{q.text.length > 280 ? `${q.text.slice(0, 277)}…` : q.text}”</span>
          <span className="block not-italic text-gray-500">From the document {q.title}{q.page ? `, page ${q.page}` : ""}</span>
        </blockquote>
      ))}
    </div>
  );
}

// A draft is shown in full with Copy. It goes nowhere by itself (1.2.10: the report letter it could be put into is gone).
function Draft({ draft, onGo }) {
  const [msg, setMsg] = useState("");
  return (
    <div className="mr-6 space-y-2 rounded-2xl rounded-bl-md border border-blue-200 bg-blue-50/40 px-3 py-2.5 text-sm" data-testid="chat-draft">
      <p className="font-semibold text-gray-900">Draft: {draft.title}</p>
      <div className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800" data-testid="chat-draft-text">{draft.text}</div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="chat-draft-copy" onClick={async () => { try { await navigator.clipboard.writeText(draft.text); setMsg("Copied."); } catch { setMsg("Could not copy: select the text and copy it."); } }}>Copy</button>
        {draft.kind === "ic_memo_text" && onGo && <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} onClick={() => onGo("acqmemos")}>Open IC Memos</button>}
      </div>
      {msg && <p className="text-xs text-emerald-800" data-testid="chat-draft-msg">{msg}</p>}
      <p className="text-xs text-gray-500">Chat changes nothing by itself: copy the draft to where you want it.</p>
    </div>
  );
}

// workspaceId: the firm. ctx: what Chat may read (lib/chatTools.js ctx), as it is now.
// gate: the database's answer for this person. onGo(tabId): open a tab.
// open: whether it is on screen. The panel stays in place while closed, so a chat is still there when the person
// comes back from the screen an answer pointed to.
export default function ChatPanel({ open = true, workspaceId, ctx, gate, onGo, onClose, onGate }) {
  const [messages, setMessages] = useState([]);
  const [threadId, setThreadId] = useState(null);
  const [startScope, setStartScope] = useState(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState(null);
  const [past, setPast] = useState(null); // null: not shown; []: the list
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const atLimit = gate?.reason === "limit_reached" || error?.code === "limit_reached";
  const items = useMemo(() => viewOf(messages), [messages]);
  const ctxRef = useRef(ctx);
  useEffect(() => { ctxRef.current = ctx; }, [ctx]);
  const tries = useMemo(() => suggestedQuestions(ctx), [ctx]);

  useEffect(() => { if (open) { inputRef.current?.focus(); endRef.current?.scrollIntoView?.({ block: "end" }); } }, [open]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [items.length, busy, note, error]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function run(list, scopeAtStart) {
    setBusy(true); setError(null); setNote("");
    setMessages(list);
    const out = await converse({ messages: list, ctx: ctxRef.current, send: (m) => postChat(workspaceId, m), onUpdate: setMessages });
    setMessages(out.messages);
    setNote(out.note || "");
    setError(out.error);
    setBusy(false);
    if (out.usage) onGate?.(out.usage);
    if (!out.error) {
      try { const id = await saveThread(workspaceId, { id: threadId, title: threadTitle(out.messages), scope: scopeAtStart ?? "", messages: out.messages }); setThreadId(id); } catch { /* the chat stays on screen; it is not in Past chats */ }
    }
    inputRef.current?.focus();
  }
  function ask(text) {
    const q = String(text ?? "").trim();
    if (!q || busy || atLimit) return;
    setInput("");
    if (!messages.length) { setStartScope(ctx.scopeName ?? ""); run(startMessages(ctx, q), ctx.scopeName ?? ""); return; }
    // A chat whose last request failed is sent again with the same messages before anything is added.
    if (awaitingAnswer(messages)) { run(messages, startScope); return; }
    const lastScope = [...messages].reverse().flatMap((m) => (m.role === "user" ? m.content : [])).map((b) => /now: (.*)\.\n<\/baywise_context>/.exec(b?.text ?? "")?.[1]).find(Boolean) ?? (startScope || "All portfolios");
    run(addQuestion(messages, q, { scopeName: ctx.scopeName || "All portfolios", lastScope, phone: !!ctx.phone }), startScope);
  }
  const newChat = () => { setMessages([]); setThreadId(null); setStartScope(null); setNote(""); setError(null); setPast(null); inputRef.current?.focus(); };
  const openPast = async () => { setPast([]); setPast(await listThreads(workspaceId)); };
  const openThread = (t) => { setMessages(Array.isArray(t.messages) ? t.messages : []); setThreadId(t.id); setStartScope(t.scope ?? ""); setNote(""); setError(null); setPast(null); };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose} data-testid="chat-panel">
      <div className="flex h-full w-full flex-col bg-gray-50 text-gray-900 shadow-xl sm:max-w-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Chat">
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-3">
          <h2 className="text-base font-semibold">{past ? "Past chats" : "Chat"} <span className="text-xs font-normal text-gray-500">· {ctx.scopeName || "All portfolios"}</span></h2>
          <span className="flex items-center gap-2">
            {past ? <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} onClick={() => setPast(null)}>Back</button> : (
              <>
                <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="chat-new" disabled={busy || !messages.length} onClick={newChat}>New chat</button>
                <button type="button" className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="chat-past" disabled={busy} onClick={openPast}>Past chats</button>
              </>
            )}
            <button type="button" onClick={onClose} className="px-1 text-lg leading-none text-gray-500 hover:text-gray-800" aria-label="Close Chat" data-testid="chat-close">✕</button>
          </span>
        </div>

        {past ? (
          <div className="flex-1 space-y-2 overflow-y-auto p-4" data-testid="chat-past-list">
            <p className="text-xs text-gray-500">Only you can see yours. Kept until you delete them.</p>
            {past.length === 0 ? <p className="text-sm text-gray-500">No past chats yet.</p> : past.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2" data-testid="chat-past-row">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openThread(t)}>
                  <span className="block truncate text-sm font-medium">{t.title || "Chat"}</span>
                  <span className="text-xs text-gray-500">{t.scope || "All portfolios"} · {usDate(String(t.updated_at ?? "").slice(0, 10))} · {viewOf(t.messages ?? []).filter((x) => x.kind === "me" || x.kind === "ai").length} messages</span>
                </button>
                <button type="button" className="text-xs text-gray-500 hover:text-red-600" data-testid="chat-past-delete" onClick={async () => { if (!window.confirm("Delete this chat? It cannot be brought back.")) return; try { await deleteThread(t.id); } catch { /* it stays in the list */ } if (t.id === threadId) { setMessages([]); setThreadId(null); setStartScope(null); setNote(""); setError(null); } setPast(await listThreads(workspaceId)); }}>Delete</button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex-1 space-y-3 overflow-y-auto p-4" data-testid="chat-thread">
            {items.length === 0 && !atLimit && (
              <div data-testid="chat-tries">
                <p className="mb-2 text-xs text-gray-500">Try one of these. Chat answers from your firm&apos;s data in Baywise and names the screen each figure is from.</p>
                <div className="space-y-1.5">{tries.map((q) => <button key={q} type="button" data-testid="chat-try" onClick={() => ask(q)} className="block min-h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-left text-sm hover:border-primary">{q}</button>)}</div>
              </div>
            )}
            {items.map((x, i) => {
              if (x.kind === "me") return <div key={i} className="ml-10 rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-white" data-testid="chat-question">{x.text}</div>;
              if (x.kind === "step") return <p key={i} className="text-xs text-gray-500" data-testid="chat-step">· {x.text}</p>;
              if (x.kind === "draft") return <Draft key={i} draft={x.draft} onGo={(tab) => { onGo(tab); onClose(); }} />;
              return <Answer key={i} text={x.text} quotes={x.quotes} onGo={(tab) => { onGo(tab); onClose(); }} />;
            })}
            {busy && <p className="text-xs text-gray-500" data-testid="chat-busy">Working…</p>}
            {note && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="chat-note">{note}</p>}
            {atLimit ? (
              <div className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm" data-testid="chat-limit">
                <p className="font-semibold">This month&apos;s limit has been reached.</p>
                <p className="text-xs text-gray-500">Chat is back at the start of next month. Everything else in Baywise works as usual.</p>
              </div>
            ) : error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800" data-testid="chat-error">
                <p>{error.message}</p>
                {error.detail && <p className="mt-0.5 text-red-700/80">{error.detail}</p>}
                {awaitingAnswer(messages) && <button type="button" className={`${btn} mt-1.5 border-red-300 bg-white text-red-800`} data-testid="chat-retry" disabled={busy} onClick={() => run(messages, startScope)}>Try again</button>}
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}

        {!past && (
          <form className="border-t border-gray-200 bg-white p-3" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <div className="flex items-center gap-2 rounded-full border border-gray-300 bg-white py-1 pl-4 pr-1 focus-within:border-primary">
              <input ref={inputRef} aria-label="Ask Chat" data-testid="chat-input" value={input} onChange={(e) => setInput(e.target.value)} disabled={atLimit} placeholder={CHAT_PROMPT} className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" />
              <button type="submit" data-testid="chat-send" disabled={busy || atLimit || !input.trim()} className="h-9 rounded-full bg-primary px-4 text-sm font-semibold text-white disabled:opacity-40">Ask</button>
            </div>
            <p className="mt-1.5 text-center text-xs text-gray-500">Chat reads your firm&apos;s data in Baywise. It cannot change anything, and it does not search the internet.</p>
            {/* 1.3.3, the phone rule: the same list the pages follow. */}
            {ctx.phone && <p className="mt-1 text-center text-xs text-gray-500" data-testid="chat-phone-note">On a phone it answers and opens pages. For anything else: {PHONE_SENTENCE}.</p>}
          </form>
        )}
      </div>
    </div>
  );
}
