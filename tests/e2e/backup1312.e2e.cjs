// 1.3.1.2 Playwright (the user, 12/3: "can we back it up to google cloud"): the copy of uploaded files to Google
// Cloud as an Admin sees it. Setup → Firm shows the count and Back up now; Home warns an Admin when the copy is
// late; a User sees neither. Fictional fixture; Supabase and the backup function are mocked.
const { chromium } = require("playwright");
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
// On a phone Setup is a line of the Menu, so the Menu is opened first.
const openSetup = async (p) => { const b = p.getByTestId("setup-area"); if (!(await b.isVisible().catch(() => false))) { await p.getByRole("button", { name: "Menu", exact: true }).click(); await p.waitForTimeout(200); } await FX.openSetup(p); };
const toFirm = async (p) => { await openSetup(p); await p.waitForTimeout(300); await FX.setupTab(p, "firm"); await p.waitForTimeout(300); };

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
    await FX.setupTab(p, "firm");
    await p.waitForTimeout(300);
    const row = p.getByTestId("file-backup");
    check(/2 of 4 uploaded files are copied to Google Cloud · last copy /.test(await row.getByTestId("file-backup-summary").innerText()), `${where}: Setup → Firm says 2 of 4 files are copied, and when`);
    check((await row.getByTestId("file-backup-warning").count()) === 1, `${where}: the row carries the same warning`);
    await row.getByTestId("file-backup-now").click();
    await row.getByTestId("file-backup-said").waitFor({ timeout: 8000 });
    check(world.calls.length === 1 && world.calls[0].ws === "w1", `${where}: Back up now calls the function once, for this firm`);
    check(/2 files copied\./.test(await row.getByTestId("file-backup-said").innerText()) && /4 of 4 uploaded files are copied/.test(await row.getByTestId("file-backup-summary").innerText()) && (await row.getByTestId("file-backup-warning").count()) === 0, `${where}: it says 2 files copied, the count reads 4 of 4 and the warning is gone`);
    check(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${where}: Setup → Firm is not wider than the screen`);
    check(errs.length === 0, `${where}: no page errors (${errs.join(" | ").slice(0, 200)})`);
    await ctx.close();
    // An Admin whose copy is in order: no warning. Not set up: the row says so and the button is off.
    ({ p, ctx } = await open(b, { width, height: 844 }, "owner", { status: { set_up: true, files: 4, copied: 4, last_ok_at: daysAgo(0), last_run_at: daysAgo(0), last_error: null }, calls: [] }));
    check((await p.getByTestId("backup-warning").count()) === 0, `${where}: no warning on Home when the copy is in order`);
    await ctx.close();
    ({ p, ctx } = await open(b, { width, height: 844 }, "owner", { status: null, calls: [] }));
    await toFirm(p);
    check(/Not set up yet/.test(await p.getByTestId("file-backup-summary").innerText()) && (await p.getByTestId("file-backup-now").isDisabled()), `${where}: before it is set up the row says so and Back up now is off`);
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
