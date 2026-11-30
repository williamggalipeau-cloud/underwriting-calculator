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

function mockFirm(ws, { onSave = null, email = "t@example.com" } = {}) {
  const stamp = () => new Date().toISOString();
  const rows = Q.recordsFromData(ws.data).map((r) => ({ ...r, deleted: false, version: 1, updated_at: ws.updated_at ?? stamp(), updated_by_email: ws.updated_by_email ?? email }));
  const firm = { id: ws.id, name: ws.name, version: ws.version ?? 1, storage: "records", archived: false, records_from_version: ws.version ?? 1, updated_at: ws.updated_at ?? stamp() };
  const find = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  const saves = [];
  const sync = () => { ws.data = Q.dataFromRecords(rows); };
  const json = (body, status = 200) => ({ status, contentType: "application/json", body: typeof body === "string" ? body : JSON.stringify(body) });

  function handle(req) {
    const u = decodeURIComponent(req.url());
    const single = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
    if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      const blind = (p.items ?? []).find((i) => i.expected_version == null && find(i.kind, i.key) && !find(i.kind, i.key).deleted);
      if (blind) return json({ code: "40001", message: `conflict: ${blind.kind}/${blind.key} is at version ${find(blind.kind, blind.key).version}`, details: null, hint: null }, 400);
      const stale = (p.items ?? []).find((i) => i.expected_version != null && find(i.kind, i.key) && find(i.kind, i.key).version !== i.expected_version);
      if (stale) return json({ code: "40001", message: `conflict: ${stale.kind}/${stale.key} is at version ${find(stale.kind, stale.key).version}`, details: null, hint: null }, 400);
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
  return { handle, rows, firm, saves, find, sync };
}

module.exports = { mockFirm };
