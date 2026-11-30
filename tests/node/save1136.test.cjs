// 1.1.36: the old one-file save mode is gone from the app (review item H7),
// every browser suite saves record by record through one mock (H4), the asset
// on screen is remembered through a reload, and the sample IC memo lists the
// capital projects (sample data version 19).
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { mockFirm } = require(R + "/tests/e2e/mockFirm.cjs");
const Q = j(R + "/lib/records.js");
const { SAMPLE_DATA_VERSION } = j(R + "/lib/samplePortfolio.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const src = (f) => fs.readFileSync(R + "/" + f, "utf8");

// ── The app has no one-file save mode ──
{
  const page = src("app/page.jsx"), cloud = src("lib/cloud.js"), rec = src("lib/records.js");
  const code = (s) => s.split("\n").filter((l) => !/^\s*(\/\/|\*|\{\/\*)/.test(l)).join("\n");
  for (const gone of ["openDbWorkspace", "overwriteDb", "importFromOldApp", "DB_SAVE_SECONDS", "dbSaveWorkspace", "dbLoadWorkspace", "listWorkspaces", "loadLegacyJson", "importPending", "Open latest", "Keep mine"]) check(!code(page).includes(gone), `app/page.jsx no longer has ${gone}`);
  check(!/export async function (listWorkspaces|loadWorkspace|saveWorkspace)\b/.test(cloud) && !/rpc\("save_workspace"/.test(cloud + page + rec), "nothing in the app calls save_workspace, and its three functions are gone from lib/cloud.js");
  check(!/export async function loadLegacyJson/.test(rec) && !/select\("data, version"\)/.test(rec), "nothing reads the old one-file copy");
  check(/firm\.storage !== "records"[\s\S]{0,260}no longer opens/.test(page), "a firm still in the one-file format is told so, not opened");
  check(/return saveRecordsNow\(l, data, snap, \[\.\.\.notes, \.\.\.changes\], 0, through\);/.test(page), "every save goes through the record save");
  check(/activeDealId && dbLinkRef\.current\?\.id\) localStorage\.setItem\(ACTIVE_DEAL_KEY/.test(page), "the asset on screen is written to the browser only once the firm is open (it used to replace the remembered one at start-up)");
  check(/window\.__baywiseSaveSeconds/.test(page) && /navigator\.webdriver \? 1 : 120/.test(page), "the save delay: 2 minutes for people, 1 second under automation, or what a test sets");
}

// ── No browser suite mocks the old mode ──
{
  const dir = R + "/tests/e2e";
  const suites = fs.readdirSync(dir).filter((f) => f.endsWith(".e2e.cjs"));
  const old = suites.filter((f) => /new_data \?\? ws\.data|String\(\+\+ws\.version\)/.test(src(`tests/e2e/${f}`)));
  check(old.length === 0, `no browser suite answers the old one-file save${old.length ? ": " + old.join(", ") : ""}`);
  const onMock = suites.filter((f) => /mockFirm/.test(src(`tests/e2e/${f}`)));
  const own = suites.filter((f) => !onMock.includes(f) && /save_records|firm_records/.test(src(`tests/e2e/${f}`)));
  const neither = suites.filter((f) => !onMock.includes(f) && !own.includes(f));
  check(onMock.length === 49 && own.length === 6 && onMock.length + own.length === suites.length - neither.length, `${onMock.length} suites use the shared mock and ${own.length} mock records themselves (${suites.length} in all)`);
  check(neither.every((f) => !/supabase\.co/.test(src(`tests/e2e/${f}`)) || /firm-at-|firm-base/.test(src(`tests/e2e/${f}`))), `the rest need no firm or read one from a fixture${neither.length ? " (" + neither.join(", ") + ")" : ""}`);
}

// ── The mock behaves as the database does ──
{
  const data = { v: 1, deals: [{ id: "d1", inputs: { propertyName: "One" } }, { id: "d2", inputs: { propertyName: "Two" } }], savedDeals: [], funds: { F: { name: "F" } }, valuations: {}, comps: { comps: [] }, auditLog: [] };
  const ws = { id: "w1", name: "Firm", version: 1, data };
  const seen = [];
  const DB = mockFirm(ws, { onSave: (s) => seen.push(s) });
  const req = (url, body, accept = "") => ({ url: () => "https://x.supabase.co" + url, postData: () => JSON.stringify(body), headers: () => ({ accept }) });
  const firm = JSON.parse(DB.handle(req("/rest/v1/workspaces?select=id", null, "application/vnd.pgrst.object+json")).body);
  check(firm.storage === "records" && firm.id === "w1" && !firm.archived, "the firm is one saved record by record");
  const rows = JSON.parse(DB.handle(req("/rest/v1/firm_records?workspace_id=eq.w1")).body);
  check(rows.length === Q.recordsFromData(data).length && rows.every((r) => r.version === 1 && r.deleted === false), `it serves the firm's records (${rows.length})`);
  check(JSON.parse(DB.handle(req("/rest/v1/firm_records?kind=eq.deal&key=eq.d2", null)).body).data.inputs.propertyName === "Two", "and one record by kind and key");
  check(DB.handle(req("/rest/v1/workspace_members")) === null && DB.handle(req("/rest/v1/deal_documents")) === null, "other tables are left to the suite");
  const save = (items, changes = []) => DB.handle(req("/rest/v1/rpc/save_records", { ws: "w1", items, changes }));
  const ok = save([{ kind: "deal", key: "d1", data: { id: "d1", inputs: { propertyName: "Renamed" } }, expected_version: 1 }], [{ area: "Asset", item: "One", field: "Property Name" }]);
  check(ok.status === 200 && JSON.parse(ok.body)[0].version === 2 && ws.data.deals.find((d) => d.id === "d1").inputs.propertyName === "Renamed" && ws.data.deals.length === 2, "a save changes that record only, and ws.data is the whole firm again");
  check(seen.length === 1 && seen[0].changes.length === 1 && seen[0].items.length === 1 && seen[0].new_data === ws.data && DB.saves.length === 1, "onSave gets the data after the save, the change-log lines sent with it and the records");
  const blind = save([{ kind: "deal", key: "d2", data: { id: "d2", inputs: {} } }]);
  check(blind.status === 400 && /conflict: deal\/d2 is at version 1/.test(blind.body) && ws.data.deals.find((d) => d.id === "d2").inputs.propertyName === "Two", "a save with no version for a record that exists is refused (1.1.15), and nothing changes");
  const stale = save([{ kind: "deal", key: "d1", data: { id: "d1", inputs: { propertyName: "Stale" } }, expected_version: 1 }]);
  check(stale.status === 400 && /conflict: deal\/d1 is at version 2/.test(stale.body) && seen.length === 1, "a save from an older version of a record is refused");
  save([{ kind: "deal", key: "d3", data: { id: "d3", inputs: { propertyName: "New" } }, sort: 3 }]);
  save([{ kind: "deal", key: "d2", deleted: true, expected_version: 1 }]);
  check(ws.data.deals.map((d) => d.id).join() === "d1,d3" && DB.rows.find((r) => r.key === "d2").deleted === true, "a new record is added; a deleted one leaves the data and stays in the database marked deleted");
}

// ── The sample IC memo (version 19) ──
{
  const changes = require(R + "/lib/sampleDocChanges.json");
  check(SAMPLE_DATA_VERSION === 19 && JSON.stringify(changes["19"]) === JSON.stringify(["airport-flex-ic-memo.pdf"]), "sample data version 19 replaces one document: the IC memo");
  const fund = JSON.parse(src("scripts/sample-deal-docs/fund.json"));
  const af = fund.assets.find((a) => a.name === "Airport Flex Park");
  check(af.capitalProjects.length === 4 && af.capitalProjects.reduce((s, p) => s + p.budget, 0) === af.capex, `the exported fund carries the asset's capital projects, totalling its capex budget (${af.capex})`);
  check(fund.assets.every((a) => Array.isArray(a.capitalProjects) && a.capitalProjects.reduce((s, p) => s + p.budget, 0) === a.capex), "and every sample asset's projects total its capex budget");
  const abs = JSON.parse(src("docs/sample-deal-docs/deals/abstracts/airport-flex-ic-memo.json"));
  check(abs.fields.find((f) => f.key === "capex").value === `$${af.capex.toLocaleString("en-US")}` && abs.app.made_with === "Sample (fictional)", "the memo's abstract is unchanged: the same capex figure, marked sample");
}

// ── A revert's line names the change it put back (user, 11/30: "database log too") ──
{
  const RV = j(R + "/lib/revert.js");
  check(RV.revertLabel({ at: "2026-11-05T14:03:00Z", user: "pat@example.com" }) === "Revert of the change of 11/5/2026 by pat@example.com", "the note names the day of the change and who made it");
  check(RV.revertLabel({ at: "2026-11-05T14:03:00Z" }) === "Revert of the change of 11/5/2026" && RV.revertLabel({ user: "pat@example.com" }) === "Revert of the change by pat@example.com" && RV.revertLabel({}) === "Revert" && RV.revertLabel(null) === "Revert", "with only one of the two, or neither, it says what it can");
  check(/label: revertLabel\(entry\)/.test(src("app/page.jsx")), "the Change Log's Revert logs with that note, which is sent to the database with the save");
}

// ── A change-log line written while a save is out is still sent ──
{
  const A = j(R + "/lib/audit.js");
  const log = [
    { at: "2026-11-30T10:00:01.000Z", item: "A", field: "Cover photo", note: "n1" },
    { at: "2026-11-30T10:00:03.000Z", item: "A", field: "Map location", note: "n2" },
    { at: "2026-11-30T10:00:04.000Z", item: "A", field: "Rent", source: "Lease abstract" },
    { at: "2026-11-30T10:00:05.000Z", item: "A", field: "plain" },
  ];
  // Save 1 was taken with only the first line and finished at 10:00:04.
  const first = A.linesToSend(log.slice(0, 1), null);
  check(first.notes.length === 1 && first.through === "2026-11-30T10:00:01.000Z", "the marker is the newest line in the data sent, not the time the save finished");
  const next = A.linesToSend(log, first.through);
  check(next.notes.map((e) => e.field).join() === "Map location" && next.sourced.map((e) => e.field).join() === "Rent" && next.through === "2026-11-30T10:00:05.000Z", "the next save sends the lines written while the first was out, once each");
  const byFinish = log.filter((e) => e.note && e.at > "2026-11-30T10:00:04.000Z");
  check(byFinish.length === 0, "(measured from the save's finish, the Map location line was lost: the old rule)");
  check(A.linesToSend(log, next.through).notes.length === 0 && A.linesToSend([], null).through === null && A.linesToSend(undefined, "x").through === "x", "nothing is sent twice; an empty log keeps the marker");
  const page = src("app/page.jsx");
  check(/linesToSend\(data\.auditLog, notesThrough\.current \?\? l\.savedAt\)/.test(page) && /if \(through\) notesThrough\.current = through;/.test(page) && /notesThrough\.current = null;/.test(page), "the save uses it, moves the marker only when the save went through, and resets it when a firm is opened");
}

console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
