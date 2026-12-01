// Stand-ins for Anthropic's API in the Chat tests: a canned answer as the
// server-sent events the real SDK reads, and an error as the API words it.
// No request leaves the machine.
function sseOf(message) {
  const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  let out = ev("message_start", { message: { id: message.id ?? "msg_test", type: "message", role: "assistant", model: message.model ?? "claude-sonnet-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: message.usage?.input_tokens ?? 0, output_tokens: 0, cache_creation_input_tokens: message.usage?.cache_creation_input_tokens ?? 0, cache_read_input_tokens: message.usage?.cache_read_input_tokens ?? 0 } } });
  (message.content ?? []).forEach((b, index) => {
    if (b.type === "text") {
      out += ev("content_block_start", { index, content_block: { type: "text", text: "", ...(b.citations ? { citations: [] } : {}) } });
      for (const c of b.citations ?? []) out += ev("content_block_delta", { index, delta: { type: "citations_delta", citation: c } });
      out += ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text } });
    } else if (b.type === "tool_use") {
      out += ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
      out += ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input ?? {}) } });
    } else if (b.type === "thinking") {
      out += ev("content_block_start", { index, content_block: { type: "thinking", thinking: "", signature: "" } });
      out += ev("content_block_delta", { index, delta: { type: "signature_delta", signature: b.signature ?? "sig" } });
    }
    out += ev("content_block_stop", { index });
  });
  out += ev("message_delta", { delta: { stop_reason: message.stop_reason ?? "end_turn", stop_sequence: null, ...(message.stop_details ? { stop_details: message.stop_details } : {}) }, usage: { output_tokens: message.usage?.output_tokens ?? 0 } });
  out += ev("message_stop", {});
  return out;
}
const sseResponse = (message) => new Response(sseOf(message), { status: 200, headers: { "content-type": "text/event-stream" } });
const errorResponse = (status, type, message = "x", details = null) => new Response(JSON.stringify({ type: "error", error: { type, message, ...(details ? { details } : {}) } }), { status, headers: { "content-type": "application/json" } });
module.exports = { sseOf, sseResponse, errorResponse };
