// 1.3.1.2 Playwright (the user, 12/3: uploaded files are not in Supabase's backups; "do it in supabase"): the backup
// of uploaded files as an Admin sees it. Setup → Firm shows the count with Back up now, and Download all files saves
// a zip; Home warns an Admin when the copy is late or the download is old; a User sees neither. Fictional fixture;
// Supabase and the backup function are mocked.
const { chromium } = require("playwright");
const fs = require("fs");
const FX = require("./fixture.cjs");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

const open = async (b, viewport, role, world) => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    if (u.includes("/functions/v1/backup-files")) {
      if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
      world.calls.push(JSON.parse(req.postData() || "{}"));
      world.status = { ...world.status, copied: world.status.files, last_ok_at: new Date().toISOString(), last_error: null };
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ copied: 2, failed: 0, remaining: 0, error: null }) });
    }
    if (u.includes("/rpc/file_backup_status")) return role === "owner" && world.status ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(world.status) }) : r.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ message: "Only an Admin of the firm can see the file backup." }) });
    // Download all files: the list of the firm's files, each file's own bytes, and the note of the download.
    if (u.includes("/rpc/file_backup_list")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FILES.map((f) => ({ bucket: f.bucket, path: f.path, size: f.body.length }))) });
    if (u.includes("/rpc/file_backup_downloaded")) { world.noted = JSON.parse(req.postData() || "{}"); world.status = { ...world.status, last_download_at: new Date().toISOString(), last_download_by: "t@example.com" }; return r.fulfill({ status: 204, body: "" }); }
    const sf = FILES.find((f) => u.includes(`/storage/v1/object/${f.bucket}/${f.path.split("/").map(encodeURIComponent).join("/")}`));
    if (sf) return r.fulfill({ status: 200, contentType: "application/pdf", body: Buffer.from(sf.body) });
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx };
};
// The firm's stored files in this test (made up; named for the sample fund's assets).
const FILES = [{ bucket: "deal-docs", path: "w1/sample-deal-1/Purchase agreement.pdf", body: "%PDF purchase agreement" }, { bucket: "leases", path: "w1/sample-deal-1/l1/Lease.pdf", body: "%PDF lease" }, { bucket: "asset-photos", path: "w1/sample-deal-1/photos/front.png", body: "PNG front" }];
// On a phone Setup is a line of the Menu, so the Menu is opened first.
const openSetup = async (p) => { const b = p.getByTestId("setup-area"); if (!(await b.isVisible().catch(() => false))) { await p.getByRole("button", { name: "Menu", exact: true }).click(); await p.waitForTimeout(200); } await FX.openSetup(p); };
// 1.3.3, the phone rule: Setup is for a computer, so the Firm tab is reached with the window made wide.
const wide = async (p) => { if ((p.viewportSize()?.width ?? 1280) < 640) { await p.setViewportSize({ width: 1280, height: 844 }); await p.waitForTimeout(300); } };
const toFirm = async (p) => { await wide(p); await openSetup(p); await p.waitForTimeout(300); await FX.setupTab(p, "firm"); await p.waitForTimeout(300); };

(async () => {
  const b = await chromium.launch();
  for (const width of [390, 1280]) {
    const where = width < 640 ? "phone" : "computer";
    // An Admin whose copy is late: 2 of 4 files, last copy 9 days ago.
    const world = { status: { set_up: true, files: 4, copied: 2, last_ok_at: daysAgo(9), last_run_at: daysAgo(9), last_error: null }, calls: [] };
    let { p, errs, ctx } = await open(b, { width, height: 844 }, "owner", world);
    const warn = p.getByTestId("backup-warning");
    check((await warn.count()) === 1 && /last ran 9 days ago/.test(await warn.innerText()), `${where}: Home warns an Admin that the copy last ran 9 days ago`);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${where}: the warning does not make Home wider than the screen`);
    await warn.getByRole("button", { name: "Open Setup" }).click();
    await p.waitForTimeout(400);
    check((await p.getByTestId("setup-page").count()) === 1, `${where}: the warning's button opens Setup`);
    if (width < 640) {
      check((await p.getByTestId("setup-page").getByTestId("phone-only").isVisible()) && (await p.getByTestId("file-backup").count()) === 0, "phone: Setup says it is for a computer; the backup rows are not shown (1.3.3). The rest is checked with the window made wide");
      await wide(p);
    }
    await FX.setupTab(p, "firm");
    await p.waitForTimeout(300);
    const row = p.getByTestId("file-backup");
    check(/2 of 4 uploaded files are copied to the backup folder · last copy /.test(await row.getByTestId("file-backup-summary").innerText()), `${where}: Setup → Firm says 2 of 4 files are copied, and when`);
    check((await row.getByTestId("file-backup-warning").count()) === 1, `${where}: the row carries the same warning`);
    await row.getByTestId("file-backup-now").click();
    await row.getByTestId("file-backup-said").waitFor({ timeout: 8000 });
    check(world.calls.length === 1 && world.calls[0].ws === "w1", `${where}: Back up now calls the function once, for this firm`);
    check(/2 files copied\./.test(await row.getByTestId("file-backup-said").innerText()) && /4 of 4 uploaded files are copied/.test(await row.getByTestId("file-backup-summary").innerText()) && (await row.getByTestId("file-backup-warning").count()) === 0, `${where}: it says 2 files copied, the count reads 4 of 4 and the warning is gone`);
    // Download all files: never downloaded yet, so the row reminds; the button saves a zip of every file.
    const dl = p.getByTestId("file-download");
    check(/Never downloaded/.test(await dl.getByTestId("file-download-summary").innerText()) && /never been downloaded/.test(await dl.getByTestId("file-download-warning").innerText()), `${where}: the Download all files row says the files were never downloaded`);
    const [file] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }), dl.getByTestId("file-download-all").click()]);
    const bytes = fs.readFileSync(await file.path());
    check(/^Baywise files Model Fund I \d{4}-\d\d-\d\d\.zip$/.test(file.suggestedFilename()), `${where}: the zip is named for the firm and the day (${file.suggestedFilename()})`);
    check(bytes.readUInt32LE(0) === 0x04034b50 && FILES.every((f) => bytes.includes(Buffer.from(f.body)) && bytes.includes(Buffer.from(`${f.bucket}/${f.path.split("/").slice(1).join("/")}`))), `${where}: the zip holds each of the three files, under its folder and asset`);
    await dl.getByTestId("file-download-said").filter({ hasText: "downloaded in" }).waitFor({ timeout: 8000 });
    check(/3 files downloaded in 1 zip file\. Keep it somewhere outside Supabase\./.test(await dl.getByTestId("file-download-said").innerText()) && world.noted?.ws === "w1" && world.noted?.files === 3, `${where}: it says 3 files downloaded, and the download is noted for this firm`);
    check(/Last downloaded .* by t@example\.com/.test(await dl.getByTestId("file-download-summary").innerText()) && (await dl.getByTestId("file-download-warning").count()) === 0, `${where}: the row now says when and by whom, and the reminder is gone`);
    // The two rows look the same: the same button, the same height, on the same line of the card.
    const same = await p.evaluate(() => { const a = document.querySelector('[data-testid="file-backup-now"]'), b2 = document.querySelector('[data-testid="file-download-all"]'); const ra = a.getBoundingClientRect(), rb = b2.getBoundingClientRect(); return a.className === b2.className && Math.abs(ra.height - rb.height) < 1 && Math.abs(ra.right - rb.right) < 2; });
    check(same, `${where}: Back up now and Download all files are the same kind of button, lined up`);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${where}: Setup → Firm is not wider than the screen`);
    check(errs.length === 0, `${where}: no page errors (${errs.join(" | ").slice(0, 200)})`);
    await ctx.close();
    // An Admin whose copy is in order: no warning. Not set up: the row says so and the button is off.
    ({ p, ctx } = await open(b, { width, height: 844 }, "owner", { status: { set_up: true, files: 4, copied: 4, last_ok_at: daysAgo(0), last_run_at: daysAgo(0), last_error: null, last_download_at: daysAgo(3), last_download_by: "t@example.com" }, calls: [] }));
    check((await p.getByTestId("backup-warning").count()) === 0, `${where}: no warning on Home when the copy is in order and the files were downloaded this month`);
    await ctx.close();
    ({ p, ctx } = await open(b, { width, height: 844 }, "owner", { status: { set_up: true, files: 4, copied: 4, last_ok_at: daysAgo(0), last_run_at: daysAgo(0), last_error: null, last_download_at: daysAgo(40), last_download_by: "t@example.com" }, calls: [] }));
    check(/last downloaded 40 days ago/.test(await p.getByTestId("backup-warning").innerText().catch(() => "")), `${where}: Home reminds an Admin when the download is 40 days old`);
    await ctx.close();
    ({ p, ctx } = await open(b, { width, height: 844 }, "owner", { status: null, calls: [] }));
    await toFirm(p);
    check(/Not set up yet/.test(await p.getByTestId("file-backup-summary").innerText()) && (await p.getByTestId("file-backup-now").isDisabled()) && (await p.getByTestId("file-download-all").isDisabled()), `${where}: before it is set up the rows say so and both buttons are off`);
    await ctx.close();
    // A User: no warning on Home, and no Firm tab.
    ({ p, ctx } = await open(b, { width, height: 844 }, "editor", world));
    check((await p.getByTestId("backup-warning").count()) === 0, `${where}: a User sees no backup warning on Home`);
    await openSetup(p);
    await p.waitForTimeout(400);
    check((await p.getByTestId("setup-tab-firm").count()) === 0 && (await p.getByTestId("file-backup").count()) === 0, `${where}: a User has no Firm tab and no backup row`);
    await ctx.close();
  }
  await b.close();
  console.log(`${fails ? "FAILED" : "ok"}: ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
