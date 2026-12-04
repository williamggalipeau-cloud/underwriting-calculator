// One mock of the firm's database for the browser suites, in the mode the
// firm really uses: record by record (public.firm_records, save_records).
// 1.1.36 (review item H4): the suites used to mock the old one-file save
// (workspaces.data, save_workspace), which no firm can reach any more.
//
//   const ws = { id: "w1", name: "Model Fund I", version: 1, data, ... };
//   const DB = mockFirm(ws, { onSave: (saved) => { ... } });
//   await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
//     const m = DB.handle(r.request());
//     if (m) return r.fulfill(m);
//     ...the suite's own tables (documents, storage, members)...
//   });
//
// After every save `ws.data` is the firm's data again in the shape the app
// holds it (deals, savedDeals, funds, valuations, settings), so a suite reads
// what was saved as before. onSave gets { new_data, changes, items }: the
// data after the save, the change-log lines sent with it, and the records.
// A save with no version for a record that exists is refused, as the
// database refuses it (1.1.15).
const path = require("path");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const Q = j(R + "/lib/records.js");

// 1.2.10, Chat: the firm's Chat tables and the Chat function are stood in for too.
//   chat.gate    what chat_gate answers (an object, or a function returning one). By default the person may use Chat.
//   chat.reply   (body, n) => what the Chat function answers to its n-th request: { message, usage } or { status, body }.
//                With no reply the function is "not added yet" (404).
//   DB.chat      { posts: every request body sent to the function, threads, people, settings, usage }
function mockFirm(ws, { onSave = null, email = "t@example.com", chat = {}, ...opts } = {}) {
  const chatDb = { posts: [], threads: [], people: chat.people ?? [{ email, added_by: email, added_at: new Date().toISOString() }], settings: chat.settings ?? null, usage: chat.usage ?? null, seq: 0 };
  const chatGateNow = () => (typeof chat.gate === "function" ? chat.gate(chatDb) : chat.gate ?? { allowed: true, reason: null, role: "owner", email, model: "claude-sonnet-5-5", limit: 20, spent: 0, month: `${new Date().toISOString().slice(0, 7)}-01`, questions: 0 });
  const stamp = () => new Date().toISOString();
  const rows = Q.recordsFromData(ws.data).map((r) => ({ ...r, deleted: false, version: 1, updated_at: ws.updated_at ?? stamp(), updated_by_email: ws.updated_by_email ?? email }));
  const firm = { id: ws.id, name: ws.name, version: ws.version ?? 1, storage: "records", archived: false, records_from_version: ws.version ?? 1, updated_at: ws.updated_at ?? stamp() };
  const find = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  const saves = [];
  const serviceDb = { rows: [...(opts.serviceRows ?? [])], calls: [], removed: [], missing: !!opts.noServiceTable };
  const sync = () => { ws.data = Q.dataFromRecords(rows); };
  const reportDb = { rows: (opts.reports ?? []).map((r, i) => ({ id: i + 1, done_at: null, done_by: null, context: {}, ...r })), sent: [], seq: (opts.reports ?? []).length };
  const json = (body, status = 200) => ({ status, contentType: "application/json", body: typeof body === "string" ? body : JSON.stringify(body) });

  function handle(req) {
    const u = decodeURIComponent(req.url());
    const single = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
    // ── Chat ──
    if (u.includes("/functions/v1/chat")) {
      if (req.method() === "OPTIONS") return { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, OPTIONS" }, body: "" };
      const body = JSON.parse(req.postData() || "{}");
      chatDb.posts.push(body);
      const r = chat.reply ? chat.reply(body, chatDb.posts.length, chatDb) : null;
      if (!r) return json({ message: "Function not found" }, 404);
      return r.status ? json(r.body ?? {}, r.status) : json(r);
    }
    if (u.includes("/rpc/chat_gate")) return json(chatGateNow());
    if (u.includes("/rest/v1/chat_threads")) {
      const id = u.match(/[?&]id=eq\.([^&]+)/)?.[1];
      if (req.method() === "GET") return json([...chatDb.threads].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)));
      if (req.method() === "POST") { const row = { id: `00000000-0000-4000-8000-${String(++chatDb.seq).padStart(12, "0")}`, ...JSON.parse(req.postData()), updated_at: new Date(Date.now() + chatDb.seq).toISOString() }; chatDb.threads.push(row); return json(single ? { id: row.id } : [{ id: row.id }], 201); }
      if (req.method() === "PATCH") { const row = chatDb.threads.find((t) => t.id === id); if (row) Object.assign(row, JSON.parse(req.postData()), { updated_at: new Date(Date.now() + ++chatDb.seq).toISOString() }); return json([]); }
      if (req.method() === "DELETE") { chatDb.threads = chatDb.threads.filter((t) => t.id !== id); return json([]); }
    }
    if (u.includes("/rest/v1/chat_settings")) {
      if (req.method() === "GET") return json(chatDb.settings ? [chatDb.settings] : []);
      chatDb.settings = { ...(chatDb.settings ?? {}), ...JSON.parse(req.postData()), updated_by: email };
      return json([], 201);
    }
    if (u.includes("/rest/v1/chat_access")) {
      if (req.method() === "GET") return json(chatDb.people);
      if (req.method() === "POST") { const b = JSON.parse(req.postData()); if (!chatDb.people.some((p) => p.email === b.email)) chatDb.people.push({ email: b.email, added_by: email, added_at: new Date().toISOString() }); return json([], 201); }
      if (req.method() === "DELETE") { const em = u.match(/[?&]email=eq\.([^&]+)/)?.[1]; chatDb.people = chatDb.people.filter((p) => p.email !== em); return json([]); }
    }
    if (u.includes("/rest/v1/chat_usage")) return json(chatDb.usage ? [chatDb.usage] : []);
    if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      const blind = (p.items ?? []).find((i) => i.expected_version == null && find(i.kind, i.key) && !find(i.kind, i.key).deleted);
      if (blind) return json({ code: "PT409", message: `conflict: ${blind.kind}/${blind.key} is at version ${find(blind.kind, blind.key).version}`, details: null, hint: null }, 400);
      const stale = (p.items ?? []).find((i) => i.expected_version != null && find(i.kind, i.key) && find(i.kind, i.key).version !== i.expected_version);
      if (stale) return json({ code: "PT409", message: `conflict: ${stale.kind}/${stale.key} is at version ${find(stale.kind, stale.key).version}`, details: null, hint: null }, 400);
      const out = (p.items ?? []).map((i) => {
        const row = find(i.kind, i.key);
        if (row) {
          row.version += 1;
          if (i.data !== undefined && i.data !== null) row.data = i.data;
          if (i.sort != null) row.sort = i.sort;
          if (i.deleted != null) row.deleted = !!i.deleted;
          row.updated_at = stamp(); row.updated_by_email = email;
          return { kind: i.kind, key: i.key, version: row.version };
        }
        rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data ?? {}, deleted: !!i.deleted, version: 1, updated_at: stamp(), updated_by_email: email });
        return { kind: i.kind, key: i.key, version: 1 };
      });
      ws.version = (ws.version ?? 1) + 1;
      sync();
      const saved = { new_data: ws.data, changes: p.changes ?? [], items: p.items ?? [], at: Date.now() };
      saves.push(saved);
      if (onSave) onSave(saved);
      return json(out);
    }
    // ── 1.2.20: a data service's files, kept whole (public.service_files). opts.noServiceTable: the script has not been run. ──
    if (u.includes("/rpc/save_service_parts") || u.includes("/rpc/remove_service_files") || u.includes("/rest/v1/service_files")) {
      if (serviceDb.missing) return json({ code: u.includes("/rpc/") ? "PGRST202" : "PGRST205", message: u.includes("/rpc/") ? "Could not find the function public.save_service_parts in the schema cache" : "Could not find the table 'public.service_files' in the schema cache", details: null, hint: null }, 404);
      if (u.includes("/rpc/save_service_parts")) {
        const p = JSON.parse(req.postData());
        if (p.fresh) serviceDb.rows = serviceDb.rows.filter((r) => r.file !== p.file_name);
        for (const x of p.parts ?? []) { serviceDb.rows = serviceDb.rows.filter((r) => !(r.file === p.file_name && r.part === x.part)); serviceDb.rows.push({ file: p.file_name, part: x.part, data: x.data }); }
        serviceDb.calls.push({ file: p.file_name, parts: (p.parts ?? []).length, fresh: !!p.fresh, bytes: (req.postData() || "").length });
        return json((p.parts ?? []).length);
      }
      if (u.includes("/rpc/remove_service_files")) {
        const p = JSON.parse(req.postData()), n = serviceDb.rows.length;
        serviceDb.rows = serviceDb.rows.filter((r) => p.files && !p.files.includes(r.file));
        serviceDb.removed.push(p.files ?? null);
        return json(n - serviceDb.rows.length);
      }
      const file = u.match(/[?&]file=eq\.([^&]+)/)?.[1], part = u.match(/[?&]part=eq\.([^&]+)/)?.[1];
      return json(serviceDb.rows.filter((r) => (!file || r.file === file) && (!part || r.part === part)));
    }
    // ── 1.3.3: "Report a problem" (public.problem_reports, supabase/release_1_3_3.sql). Stood in for only when the
    // suite asks: opts.reports is the list to start from ([] for none); opts.noReportsTable: the script has not been
    // run. opts.reportRole is the person's role in the firm ("owner" by default): only an Admin reads or marks. ──
    if (u.includes("/rpc/problem_report_") && (opts.reports || opts.noReportsTable)) {
      if (opts.noReportsTable) return json({ code: "PGRST202", message: "Could not find the function public.problem_report_list in the schema cache" }, 404);
      const p = JSON.parse(req.postData() || "{}"), admin = (opts.reportRole ?? "owner") === "owner";
      if (u.includes("/rpc/problem_report_send")) {
        const row = { id: ++reportDb.seq, at: stamp(), by_email: email, body: String(p.body ?? "").trim().slice(0, 2000), context: p.context ?? {}, done_at: null, done_by: null };
        if (!row.body) return json({ code: "22023", message: "A report needs some words." }, 400);
        reportDb.rows.push(row); reportDb.sent.push(row);
        return json(row.id);
      }
      if (!admin) return json({ code: "42501", message: "Only an Admin of the firm can read its reports." }, 403);
      if (u.includes("/rpc/problem_report_done")) { const row = reportDb.rows.find((r) => r.id === p.report); if (row) { row.done_at = p.done ? stamp() : null; row.done_by = p.done ? email : null; } return json(null); }
      return json([...reportDb.rows].sort((x, y) => (!!x.done_at - !!y.done_at) || (x.at < y.at ? 1 : -1)));
    }
    if (u.includes("/firm_records")) {
      const kind = u.match(/kind=eq\.([^&]+)/)?.[1], key = u.match(/key=eq\.([^&]+)/)?.[1];
      return json(kind ? find(kind, key) ?? null : rows);
    }
    if (u.includes("/rest/v1/workspaces")) {
      // The old one-file copy is asked for only by the one-time import; there is none to import.
      if (u.includes("select=data")) return json(single ? { data: ws.data, version: firm.records_from_version } : [{ data: ws.data, version: firm.records_from_version }]);
      return json(single ? firm : [firm]);
    }
    return null;
  }
  return { handle, rows, firm, saves, find, sync, chat: chatDb, service: serviceDb, reports: reportDb };
}

module.exports = { mockFirm };
