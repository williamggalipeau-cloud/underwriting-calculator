// 1.3.2 Playwright: the page loads on first open. While the side menu was being built the app read a value above the
// line that defines it; the build and every Node suite passed, and the browser showed "This page couldn't load". The
// other browser suites all end on "no page errors", but each first walks through the app, so a page that never loads
// shows up as a time-out with no reason given. This suite opens the app and does nothing else: signed out, signed in
// on a computer and on a phone, and as a viewer. It says in one line that the page did not load, and why.
// The static side is tests/node/load132.test.cjs. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const BROKEN = /This page couldn.t load|Application error|client-side exception|Something went wrong/i;

async function firstOpen(b, name, { width, signedIn = true, role = "owner" }) {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport: { width, height: 844 } });
  if (signedIn) await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(signedIn ? sess.user : {});
    else if (u.includes("/workspace_members")) body = JSON.stringify(signedIn ? [{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }] : []);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [], logged = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && /is not defined|before initialization|Minified React error|Uncaught/i.test(m.text())) logged.push(m.text().slice(0, 200)); });
  const resp = await p.goto(FX.BASE_URL);
  // Before anything is pressed: the first paint, then the firm's data.
  await p.waitForTimeout(1500);
  const early = await p.locator("body").innerText();
  check(resp.status() === 200 && errs.length === 0 && !BROKEN.test(early) && early.trim().length > 20, `${name}: the page is drawn on first open, with no error (${errs.concat(logged).join(" | ").slice(0, 300) || "none"})`);
  await p.waitForTimeout(3500);
  const text = await p.locator("body").innerText();
  check(errs.length === 0 && logged.length === 0 && !BROKEN.test(text), `${name}: still no page error once the firm's data is in (${errs.concat(logged).join(" | ").slice(0, 300) || "none"})`);
  if (!signedIn) {
    // Signed out there is no firm: the sign-in page, or the app saying nothing is saved. Either way a page, not an error.
    const gate = await p.getByTestId("sign-in-gate").count(), bar = await p.getByTestId("top-bar").count();
    check(gate + bar >= 1 && /Sign in|Not saved/.test(text), `${name}: signed out, the page asks for a sign-in (${gate ? "the sign-in page" : "the app, not saved"})`);
  } else {
    const wide = width >= 1024;
    check((await p.getByTestId("top-bar").count()) === 1 && (await p.locator("header h1").innerText()).trim() === "Baywise" && (await p.getByTestId("home").count()) === 1 && /^Home/.test(await p.getByTestId("home").locator("h2").innerText()), `${name}: the bar and Home are on the screen`);
    // 1.3.2.3: on a computer the firm's mark (its initials) follows the name, so the name is read from its own span.
    check((await p.getByTestId("firm-name").locator("span").first().innerText()).trim() === "Model Fund I" && (await p.getByTestId("firm-name").getByTestId("firm-mark").isVisible()) === wide, `${name}: the firm's name is in the bar${wide ? ", with its mark" : " (no mark on a phone)"}`);
    // The line that broke: the saved time. On a computer it is in the bar; on a phone it is the first line of the menu.
    if (wide) check(await p.getByTestId("side-menu").isVisible() && (await p.getByTestId("top-bar").getByTestId("saved-at").count()) === 0 && (await p.getByTestId("page-footer").getByTestId("saved-at").count()) === 1 && (await p.getByTestId("saved-at").count()) === 1, `${name}: the side menu is open and the saved time has its place in the page's footer (1.3.2.3; it was in the bar)`);
    else check(!(await p.getByTestId("side-menu").isVisible()) && await p.getByTestId("phone-menu").isVisible(), `${name}: the menu is behind the ☰ button`);
    if (role !== "viewer") {
      // One edit (an action marked Completed on Home), so the bar holds "Unsaved changes" and the Save button as well.
      // On a phone that box once pushed ☰ off the right edge of the screen.
      await FX.saveLoadUpgrade(p);
      const att = await FX.openActions(p, "due");
      await att.getByTestId("status").first().selectOption("Completed");
      await p.waitForTimeout(500);
      const dirty = await p.getByTestId("save-bar").isVisible().catch(() => false) && /Unsaved changes/.test(await p.getByTestId("save-bar").innerText());
      const mb = wide ? null : await p.getByTestId("phone-menu").boundingBox(), over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(dirty && over <= 1 && (await p.getByTestId("top-bar").boundingBox()).height <= 52 && await p.locator("header h1").isVisible() && (wide || (mb.x >= 0 && mb.x + mb.width <= width)), `${name}: with unsaved changes in the bar it is still one row, no wider than the screen${wide ? "" : `, and ☰ is on it (☰ ends at ${Math.round(mb.x + mb.width)} of ${width})`}`);
      // A save writes the time: the function that was read before its line (savedClock) now runs.
      await p.getByTestId("save-button").click(); await p.waitForTimeout(1500);
      if (!wide) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300); }
      const at = (await p.getByTestId("saved-at").innerText()).trim();
      check(/^Saved \d{1,2}:\d{2}\s?(AM|PM)$/.test(at) && errs.length === 0, `${name}: after a save the page's footer says when (${at || "nothing"})`);
    } else if (!wide) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300); }
    if (!wide) {
      check(await p.getByTestId("side-menu").isVisible() && (await p.getByTestId("menu-top").getByTestId("saved-at").count()) === 0 && (await p.getByTestId("page-footer").getByTestId("saved-at").count()) === 1 && (await p.getByTestId("saved-at").count()) === 1 && (await p.getByTestId("menu-top").getByTestId("sign-out-menu").count()) === 1, `${name}: ☰ opens the menu, with Sign out on its first line; the saved time is in the page's footer (1.3.2.3)`);
      // The ✕ in the bar closes the menu (it was under the grey behind the menu).
      await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300);
      check(!(await p.getByTestId("side-menu").isVisible()), `${name}: ✕ in the bar closes the menu`);
      await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300);
    }
    check((await p.getByTestId("function-area").count()) === 7 && errs.length === 0, `${name}: the seven functions are in the menu, and no page error to the end (${errs.join(" | ").slice(0, 200) || "none"})`);
  }
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  await firstOpen(b, "signed out", { width: 1280, signedIn: false });
  await firstOpen(b, "a computer", { width: 1280 });
  await firstOpen(b, "a phone", { width: 390 });
  await firstOpen(b, "a viewer", { width: 1280, role: "viewer" });
  await b.close();
  console.log(`${fails ? "FAILED" : "ok"}: ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
