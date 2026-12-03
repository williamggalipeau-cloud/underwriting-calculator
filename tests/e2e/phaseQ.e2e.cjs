// Phase Q: one firm, saved record by record (mocked Supabase).
// - sign-in opens the firm straight from firm_records (no workspace picker);
// - an edit saves within ~2 s, only the changed record, via save_records;
// - a newer version elsewhere (conflict) reloads that record with a notice;
// - a remote change (realtime) appears on screen and isn't saved back;
// - the one-time "import what the old app saved" banner is gone (1.1.36): it is
//   not offered even when the firm's version is above records_from_version, and
//   the old save_workspace is never called.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const Q = j(R + "/lib/records.js");

const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
const rows = Q.recordsFromData(data).map((r) => ({ ...r, deleted: false, version: 2, updated_at: "2026-11-22T20:00:00Z", updated_by_email: "t@example.com" }));
// A deal deleted earlier: kept in the database, marked deleted (Recently deleted).
rows.push({ kind: "deal", key: "gone-1", sort: 99, data: { ...data.deals[1], id: "gone-1", inputs: { ...data.deals[1].inputs, propertyName: "Fictional Retired Dock" } }, deleted: true, version: 3, updated_at: "2026-11-21T18:00:00Z", updated_by_email: "colleague@example.com" });
const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 19, updated_at: "2026-11-22T20:00:00Z" };

const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const saves = [];
const blindSaves = []; // saves that tried to replace a live record without its version
let conflictOnce = null; // { kind, key } to refuse once
const workspaceSaves = []; // calls of the old save_workspace: there must be none
const oldCopyReads = []; // reads of the old one-file copy (workspaces.data): there must be none
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const nameInput0 = async (p) => p.locator("aside div.flex.flex-col", { has: p.locator("label", { hasText: /^Property Name$/ }) }).locator("input").inputValue().catch((e) => "ERR " + e.message.slice(0, 80));
const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  const errs = [];
  await ctx.addInitScript((v) => {
    localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v);
    window.__BAYWISE_TEST__ = true;
  }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request();
    const u = decodeURIComponent(req.url());
    const acc = req.headers()["accept"] || "";
    const single = acc.includes("vnd.pgrst.object");
    let body = "[]";
    let status = 200;
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      if (conflictOnce && p.items.some((i) => i.kind === conflictOnce.kind && i.key === conflictOnce.key)) {
        const c = conflictOnce;
        conflictOnce = null;
        const row = findRow(c.kind, c.key);
        row.version += 1;
        row.data = { ...row.data, inputs: { ...row.data.inputs, propertyName: "Renamed by a colleague", city: "Colleague City" } };
        row.updated_by_email = "colleague@example.com";
        status = 400;
        body = JSON.stringify({ code: "40001", message: `conflict: ${c.kind}/${c.key} is at version ${row.version}`, details: null, hint: null });
      } else if (p.items.some((i) => i.expected_version == null && findRow(i.kind, i.key) && !findRow(i.kind, i.key).deleted)) {
        // 1.1.15, as save_records does: a save with no version can't replace a live record.
        const i = p.items.find((x) => x.expected_version == null && findRow(x.kind, x.key) && !findRow(x.kind, x.key).deleted);
        blindSaves.push(`${i.kind}/${i.key}`);
        status = 400;
        body = JSON.stringify({ code: "40001", message: `conflict: ${i.kind}/${i.key} is at version ${findRow(i.kind, i.key).version}`, details: null, hint: null });
      } else {
        saves.push({ at: Date.now(), ...p });
        body = JSON.stringify(p.items.map((i) => {
          const row = findRow(i.kind, i.key);
          if (row) { row.version += 1; if (i.data) row.data = i.data; if (i.sort != null) row.sort = i.sort; row.deleted = !!i.deleted; return { kind: i.kind, key: i.key, version: row.version }; }
          rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data, deleted: false, version: 1 });
          return { kind: i.kind, key: i.key, version: 1 };
        }));
      }
    } else if (u.includes("/rpc/save_workspace")) { workspaceSaves.push(1); body = "1"; }
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/firm_records")) {
      const kind = u.match(/kind=eq\.([^&]+)/)?.[1];
      const key = u.match(/key=eq\.([^&]+)/)?.[1];
      body = kind ? JSON.stringify(findRow(kind, key) ?? null) : JSON.stringify(rows);
    } else if (u.includes("/workspaces")) {
      if (u.includes("select=data")) oldCopyReads.push(u); // the old one-file copy: nothing asks for it any more
      body = single ? JSON.stringify(firm) : JSON.stringify([firm]);
    } else if (u.includes("/audit_log")) body = "[]";
    r.fulfill({ status, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);

  // Opens the firm directly; no workspace picker anywhere.
  const head = await p.locator("header").innerText();
  check(/Baywise/.test(await p.locator("body").innerText()) && (await p.getByText("Your workspaces").count()) === 0, "opens the firm (Baywise) with no workspace list");
  // The Database panel is on the Setup page, for administrators, since 1.2.4 (it was under ⋯ More).
  await FX.openSetup(p);
  await FX.setupTab(p, "firm"); // 1.3.1: Setup is in tabs
  await p.getByTestId("setup-firm").getByRole("button", { name: /Database/ }).click();
  await p.waitForTimeout(500);
  const panel = await p.locator("body").innerText();
  check(!/Your workspaces|Create a workspace|Save to database/.test(panel) && /Saving to Baywise/.test(panel) && /People with access/.test(panel), "Database panel: no workspace list, create or delete; members stay");
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  check(workspaceSaves.length === 0, "nothing is saved to the old workspace JSON");
  // The first saves after opening carry the app's own updates on load (e.g. the
  // curve anchored to today's rate); wait for them to settle.
  await p.waitForTimeout(2500);
  const settled = saves.length;
  if (process.env.DEBUG) console.log("DBG settled saves", JSON.stringify(saves.map((s) => s.items.map((i) => i.kind + "/" + i.key))), (await p.locator("header").innerText()).slice(0, 300), await nameInput0(p));

  // An edit saves within ~2 s, only that deal, with its version.
  // The asset inputs open from Edit asset (phase O slide-over).
  await FX.openSetup(p);
  await p.getByLabel("Edit asset").selectOption("sample-deal-1");
  await p.waitForTimeout(500);
  const nameInput = p.locator("aside div.flex.flex-col", { has: p.locator("label", { hasText: /^Property Name$/ }) }).locator("input");
  const t0 = Date.now();
  await nameInput.fill("Airport Flex Park (renamed)");
  await p.waitForTimeout(2200);
  const s1 = saves.slice(settled);
  if (process.env.DEBUG) console.log("DBG after edit", JSON.stringify(s1.map((s) => s.items.map((i) => i.kind + "/" + i.key))), await nameInput0(p), (await p.locator("body").innerText()).match(/☁[^\n]*/g));
  const dealSave = s1.find((s) => s.items.some((i) => i.kind === "deal" && i.key === "sample-deal-1"));
  check(!!dealSave && dealSave.at - t0 < 2500, `edit saved within ${dealSave ? ((dealSave.at - t0) / 1000).toFixed(1) : "—"} s`);
  check(dealSave && dealSave.items.length === 1 && dealSave.items[0].expected_version >= 2 && dealSave.items[0].data.inputs.propertyName === "Airport Flex Park (renamed)", "only the changed deal is saved, with the version it started from");
  check(dealSave && (dealSave.changes ?? []).some((c) => /Property/i.test(c.field ?? "") || /renamed/.test(JSON.stringify(c.to ?? ""))), "the change is logged (audit_log via save_records)");
  check((await p.getByText("Unsaved changes").count()) === 0, "nothing is left marked unsaved after the save (1.1.31: this check could not fail before)");

  // Conflict: someone saved this deal first → reload it, notice, keep other edits.
  conflictOnce = { kind: "deal", key: "sample-deal-1" };
  await nameInput.fill("My second rename");
  await p.waitForTimeout(3500);
  const notice = await p.getByTestId("record-notice").innerText().catch(() => "");
  // 1.1.12: both sets of changes are merged; on the same field, mine is kept.
  check(/also changed by colleague@example\.com\. Both sets of changes were merged; where you both changed the same field \(propertyName\), yours was kept/.test(notice), `conflict notice: "${notice.slice(0, 160)}"`);
  check((await nameInput.inputValue()) === "My second rename", "my change to the same field is kept");
  await p.waitForTimeout(2500);
  const merged = saves.slice().reverse().find((x) => x.items.some((i) => i.kind === "deal" && i.key === "sample-deal-1"))?.items.find((i) => i.key === "sample-deal-1");
  check(merged?.data?.inputs?.propertyName === "My second rename" && merged?.data?.inputs?.city === "Colleague City", `the merged record is saved: my name, the colleague's other change (${merged?.data?.inputs?.propertyName} / ${merged?.data?.inputs?.city})`);

  // Realtime: a colleague's change to another deal appears and isn't saved back.
  const before = saves.length;
  const r9 = findRow("deal", "sample-deal-2");
  const remote = { ...r9, version: r9.version + 5, data: { ...r9.data, inputs: { ...r9.data.inputs, propertyName: "Route 9 (live update)" } } };
  await p.evaluate((row) => window.__baywiseApplyRemote(row), remote);
  await p.waitForTimeout(2500);
  const body = await p.locator("body").innerText();
  check(body.includes("Route 9 (live update)"), "a remote change appears on screen (live update)");
  check(saves.slice(before).every((s) => !s.items.some((i) => i.key === "sample-deal-2")), "the remote change isn't saved back");

  // Close the asset slide-over (phase O) before using the page behind it.
  await p.getByRole("button", { name: "Done" }).click();
  await p.waitForTimeout(300);

  // 1.1.36: the one-time import of the old app's later save is removed. The
  // database has refused old-mode saves for a record-mode firm since 1.1.31, so
  // there is never anything to import: no banner, even with the firm's version
  // (20) above records_from_version (19), and the old copy is not read.
  check(firm.version > firm.records_from_version && (await p.getByTestId("import-old-app").count()) === 0, "no import from the old app is offered, even with the firm's version above records_from_version");
  check(oldCopyReads.length === 0, `the old one-file copy is not read (${oldCopyReads.length} reads)`);

  // Recently deleted (Change log): listed, and Restore brings it back.
  check(!(await p.locator("body").innerText()).includes("Fictional Retired Dock"), "a deleted deal isn't loaded");
  await p.getByRole("button", { name: "Change log" }).click();
  await p.waitForTimeout(1500);
  const rd = p.getByTestId("recently-deleted");
  await rd.locator("summary").click();
  const rdText = await rd.innerText();
  check(/Asset\s+Fictional Retired Dock/.test(rdText) && /colleague@example\.com/.test(rdText), "Recently deleted lists it, with who deleted it");
  const before2 = saves.length;
  await rd.locator("tr", { hasText: "Fictional Retired Dock" }).getByRole("button", { name: "Restore" }).click();
  await p.waitForTimeout(2500);
  const back = saves.slice(before2).flatMap((x) => x.items).find((i) => i.kind === "deal" && i.key === "gone-1");
  check(back && back.deleted === false && back.expected_version === 3 && back.data.inputs.propertyName === "Fictional Retired Dock", "Restore saves it back as it was (undeleted, with its version)");
  check(!(await p.getByTestId("recently-deleted").innerText().catch(() => "")).includes("Fictional Retired Dock"), "and it leaves the list");

  check(workspaceSaves.length === 0, "the old save_workspace is never called, to the end of the session");
  check(blindSaves.length === 0, `no save tried to replace a live record without its version${blindSaves.length ? ` (${blindSaves.join(", ")})` : ""}`);
  console.log("errors", errs);
  if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  await b.close(); process.exitCode = fails ? 1 : 0;
})();
