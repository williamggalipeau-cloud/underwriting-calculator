// 1.2.10: a Chat conversation, as the app keeps it and shows it.
//
// The conversation is the list of messages exactly as Anthropic's API takes
// them, and it only ever grows: a message, once in the list, is never edited
// or removed. Claude's own turns are kept exactly as they came (its reasoning
// blocks and its document quotes included) and sent back unchanged, which is
// what the API requires of a conversation that is continued.
// Nothing here talks to the network: `send` is handed in (lib/chatClient.js).
import { contextNote, isContextNote, runTool, stepLabel, tabOfLabel } from "@/lib/chatTools";
import { PHONE_SENTENCE, phoneChatNote } from "@/lib/phoneRule";

export const MAX_ROUNDS = 8;
export const NOTES = {
  refusal: "I can't help with that one.",
  max_tokens: "That answer ran out of room and stops short. Ask for the rest, or ask a narrower question.",
  rounds: "That took more steps than Chat allows in one go. Here is what it found so far.",
};
const TOO_MANY = "Stop here: this question has used every step it is allowed. Answer now with what you already have, and say what you could not check.";

const textBlock = (text) => ({ type: "text", text });
const scopeNote = (name) => `<baywise_context>\nThe portfolio chosen at the top of the screen is now: ${name || "All portfolios"}.\n</baywise_context>`;

// The first question of a chat carries the context note (the day, who is asking, the portfolio chosen).
export function startMessages(ctx, question) {
  return [{ role: "user", content: [textBlock(contextNote(ctx)), textBlock(String(question).trim())] }];
}
// A later question. If the person has changed the portfolio at the top since the chat began, a line says so; nothing earlier is touched.
export function addQuestion(messages, question, { scopeName = null, lastScope = null, phone = false } = {}) {
  const content = [];
  // 1.3.3: a chat begun on a computer and carried on from a phone is told the phone rule, once.
  if (phone && !messages.some((m) => m.role === "user" && (Array.isArray(m.content) ? m.content : []).some((b) => b?.type === "text" && String(b.text).includes(PHONE_SENTENCE)))) content.push(textBlock(`<baywise_context>\n${phoneChatNote()}\n</baywise_context>`));
  if (scopeName !== null && lastScope !== null && scopeName !== lastScope) content.push(textBlock(scopeNote(scopeName)));
  content.push(textBlock(String(question).trim()));
  return [...messages, { role: "user", content }];
}

// Claude asked for tools: answer every one in a single message, then any documents it asked to read.
export function toolTurn(assistantContent, ctx, { stop = false } = {}) {
  const results = [], docs = [];
  for (const b of assistantContent ?? []) {
    if (b?.type !== "tool_use") continue;
    if (stop) { results.push({ type: "tool_result", tool_use_id: b.id, content: TOO_MANY, is_error: true }); continue; }
    let out;
    try { out = runTool(b.name, b.input ?? {}, ctx); } catch (e) { out = { result: { error: `Baywise could not do that (${String(e?.message ?? e).slice(0, 120)}).` }, blocks: [], isError: true }; }
    results.push({ type: "tool_result", tool_use_id: b.id, content: JSON.stringify(out.result), ...(out.isError ? { is_error: true } : {}) });
    docs.push(...(out.blocks ?? []));
  }
  return { role: "user", content: [...results, ...docs] };
}
const hasToolUse = (content) => (content ?? []).some((b) => b?.type === "tool_use");

// Runs one question to its answer. `send(messages)` returns { message, usage } or throws { code, message }.
// Returns { messages, note, usage, error }: on an error the messages are as they stood, so the same call can be made again.
export async function converse({ messages, ctx, send, onUpdate = () => {}, maxRounds = MAX_ROUNDS }) {
  let list = messages, usage = null, rounds = 0;
  for (;;) {
    let res;
    try { res = await send(list); } catch (e) { return { messages: list, note: "", usage, error: { code: e?.code ?? "failed", message: e?.message ?? "Chat could not answer just now. Try again.", detail: e?.detail ?? "" } }; }
    usage = res.usage ?? usage;
    const m = res.message ?? {};
    list = [...list, { role: "assistant", content: m.content ?? [] }];
    onUpdate(list);
    // A refusal or a cut-off answer can leave a tool call half written: never run that turn's tools.
    if (m.stop_reason === "refusal" || m.stop_reason === "max_tokens") {
      if (hasToolUse(m.content)) list = [...list, toolTurn(m.content, ctx, { stop: true })];
      return { messages: list, note: NOTES[m.stop_reason], usage, error: null, stopped: m.stop_reason };
    }
    if (m.stop_reason !== "tool_use" || !hasToolUse(m.content)) return { messages: list, note: rounds > maxRounds ? NOTES.rounds : "", usage, error: null };
    rounds += 1;
    list = [...list, toolTurn(m.content, ctx, { stop: rounds > maxRounds })];
    onUpdate(list);
    if (rounds > maxRounds + 1) return { messages: list, note: NOTES.rounds, usage, error: null }; // it kept asking after being told to stop
  }
}
// A chat can be sent on only when its last message is the person's (a question, or the app's answers to tools).
export const awaitingAnswer = (messages) => messages.length > 0 && messages[messages.length - 1].role === "user";

// ── What the person sees ──
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
// The conversation as a list of things to draw:
//   { kind: "me", text }                         the person's question
//   { kind: "step", text }                       one thing Chat looked at
//   { kind: "ai", text, quotes: [{ text, title, page }] }
//   { kind: "draft", id, draft: { kind, title, text } }
export function viewOf(messages) {
  const out = [];
  const resultOf = (i, id) => {
    const next = messages[i + 1];
    const r = next?.role === "user" ? (next.content ?? []).find((b) => b?.type === "tool_result" && b.tool_use_id === id) : null;
    return r ? parse(typeof r.content === "string" ? r.content : "") : null;
  };
  messages.forEach((m, i) => {
    if (m.role === "user") {
      for (const b of typeof m.content === "string" ? [textBlock(m.content)] : m.content ?? []) if (b?.type === "text" && !isContextNote(b.text) && b.text.trim()) out.push({ kind: "me", text: b.text });
      return;
    }
    for (const b of m.content ?? []) {
      if (b?.type === "text" && String(b.text ?? "").trim()) {
        const quotes = (b.citations ?? []).filter((c) => c?.cited_text).map((c) => ({ text: String(c.cited_text).trim(), title: c.document_title || "Document", page: c.type === "page_location" ? c.start_page_number ?? null : null }));
        const last = out[out.length - 1];
        if (last?.kind === "ai") { last.text += b.text; last.quotes.push(...quotes); } else out.push({ kind: "ai", text: b.text, quotes });
      } else if (b?.type === "tool_use") {
        const name = String(b.name ?? "").toLowerCase();
        if (name === "propose_draft" && resultOf(i, b.id)?.error) continue; // a draft the phone rule refused is not shown (1.3.3)
        if (name === "propose_draft" && b.input?.text) out.push({ kind: "draft", id: b.id, draft: { kind: b.input.kind ?? "other", title: b.input.title || "Draft", text: String(b.input.text) } });
        else out.push({ kind: "step", text: stepLabel(name, b.input ?? {}, resultOf(i, b.id)) });
      }
    }
  });
  return out;
}
export function threadTitle(messages) {
  const first = viewOf(messages).find((x) => x.kind === "me")?.text ?? "Chat";
  const t = first.replace(/\s+/g, " ").trim();
  return t.length > 70 ? `${t.slice(0, 67)}…` : t;
}

// An answer's text as blocks the screen can draw. Chat is told to use only
// paragraphs, **bold**, "- " lists and | tables; anything else shows as written.
//   blocks: { type: "p", general, parts } | { type: "ul", items: [parts] } | { type: "table", head: [parts], rows: [[parts]] }
//   parts:  { t: "text" | "bold" | "screen", v, tab }
export function inlineParts(text) {
  const parts = [];
  const re = /\*\*([^*]+)\*\*|\[\[([^\]]+)\]\]/g;
  let at = 0, m;
  const s = String(text ?? "");
  while ((m = re.exec(s))) {
    if (m.index > at) parts.push({ t: "text", v: s.slice(at, m.index) });
    if (m[1] != null) parts.push({ t: "bold", v: m[1] });
    else parts.push({ t: "screen", v: m[2].trim(), tab: tabOfLabel(m[2]) });
    at = m.index + m[0].length;
  }
  if (at < s.length) parts.push({ t: "text", v: s.slice(at) });
  return parts;
}
const GENERAL = /^\s*(\*\*)?General knowledge:(\*\*)?\s*/i;
const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isRule = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
export function parseAnswer(text) {
  const blocks = [];
  const lines = String(text ?? "").replace(/\r/g, "").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    if (line.includes("|") && i + 1 < lines.length && isRule(lines[i + 1])) {
      const head = cells(line).map(inlineParts), rows = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) { rows.push(cells(lines[i]).map(inlineParts)); i += 1; }
      blocks.push({ type: "table", head, rows });
      continue;
    }
    if (/^\s*[-•]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-•]\s+/.test(lines[i])) { items.push(inlineParts(lines[i].replace(/^\s*[-•]\s+/, ""))); i += 1; }
      blocks.push({ type: "ul", items });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^\s*[-•]\s+/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && isRule(lines[i + 1]))) { para.push(lines[i].replace(/^#+\s*/, "")); i += 1; }
    const joined = para.join(" ");
    const general = GENERAL.test(joined);
    blocks.push({ type: "p", general, parts: inlineParts(general ? joined.replace(GENERAL, "") : joined) });
  }
  return blocks;
}
