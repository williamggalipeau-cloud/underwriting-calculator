// 1.2.24 (user, 12/1: "if anyone on the internet pulls up the site what will they see? The entire app? Should we layer
// a login screen in front of it?"): the sign-in screen in front of the app. Signed out, nothing of the app is on the
// page: no bar, no menu, no sample portfolio. Signed in and in a firm, the app opens. Signed in but in no firm, a
// No access yet page. Supabase is mocked: nothing leaves the machine.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const session = (user) => ({ access_token: `${b64({ alg: "HS256" })}.${b64({ sub: user.id, email: user.email, role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user });
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const PHONE = { width: 390, height: 844 }, WIDE = { width: 1280, height: 900 };

// user: null (signed out) or the signed-in person; member: whether their email is in the firm.
const open = async (b, { viewport = PHONE, user = null, member = true, url = FX.BASE_URL } = {}) => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  const seen = { authorize: [], logout: 0 };
  if (user) await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); sessionStorage.setItem("seeded", "1"); } window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(session(user)));
  const DB = require("./mockFirm.cjs").mockFirm(ws);
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    if (u.includes("/auth/v1/authorize")) { seen.authorize.push(u); return r.fulfill({ status: 200, contentType: "text/html", body: "<html><body><h1 id='provider'>The provider's own sign-in page</h1></body></html>" }); }
    if (u.includes("/auth/v1/logout")) { seen.logout++; return r.fulfill({ status: 204, body: "" }); }
    if (u.includes("/auth/v1/user")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user ?? {}) });
    if (u.includes("/workspace_members") && !member) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    if (!member && u.includes("/rest/v1/workspaces")) return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: user?.email ?? "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url);
  await p.waitForTimeout(4000);
  return { p, errs, ctx, seen };
};
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  const appParts = async (p) => (await p.getByTestId("top-bar").count()) + (await p.getByTestId("picker-row").count()) + (await p.getByTestId("chat-placeholder").count()) + (await p.getByTestId("home").count()) + (await p.locator("main").count()) + (await p.getByTestId("function-area").count());

  // ── 1. Signed out: the sign-in screen, and nothing else ──
  for (const viewport of [WIDE, PHONE]) {
    const { p, errs, ctx } = await open(b, { viewport });
    const gate = p.getByTestId("sign-in-gate");
    const where = viewport === PHONE ? "phone" : "desk";
    check((await gate.count()) === 1 && (await gate.getAttribute("data-state")) === "signin" && (await appParts(p)) === 0, `${where}: signed out, the page is the sign-in screen: no bar, no menu, no Chat, no Home`);
    const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
    const data = FX.workspaceData();
    const names = [...data.deals.map((d) => d.inputs.propertyName), ...Object.keys(data.funds)].filter(Boolean);
    check(names.length > 3 && names.every((n) => !text.includes(n)) && !/sample data|View only|IRR|Rent Roll|Pipeline/i.test(text), `${where}: no asset, portfolio, figure or tab name is on the page (${names.length} names looked for)`);
    check((await gate.getByTestId("logo-mark").count()) === 1 && /Baywise/.test(text) && (await gate.getByTestId("gate-tagline").innerText()) === "CRE Intelligence and Analytics" && (await p.getByTestId("cloud-title").innerText()) === "Sign in", `${where}: the logo, the name and the headline, over a form headed Sign in`);
    check((await p.getByTestId("signin-google").count()) === 1 && (await p.getByTestId("signin-apple").count()) === 1 && (await p.locator('input[type="email"]').count()) === 1 && (await p.locator('input[type="password"]').count()) === 1 && (await p.getByRole("button", { name: "Close" }).count()) === 0, `${where}: Google, Apple, and email with password; no Close button, since there is nothing behind it`);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(300);
    check((await gate.count()) === 1 && (await appParts(p)) === 0 && (await noSideScroll(p)), `${where}: Escape does not get past it, and the page does not scroll sideways`);
    check(errs.length === 0, `${where}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. Signed in and in a firm: the app ──
  {
    const user = { id: "u1", email: "t@example.com", app_metadata: { provider: "email", providers: ["email"] }, identities: [{ provider: "email" }] };
    const { p, errs, ctx, seen } = await open(b, { viewport: WIDE, user });
    check((await p.getByTestId("sign-in-gate").count()) === 0 && (await p.getByTestId("top-bar").count()) === 1 && (await p.getByTestId("home").count()) === 1 && (await p.getByTestId("view-only").count()) === 0, "signed in and in a firm: the app opens on Home, with no sign-in screen and no view-only strip");
    // Signing out goes back to the sign-in screen.
    await p.getByRole("button", { name: "Database…" }).first().click().catch(() => {});
    await p.waitForTimeout(500);
    const out = p.getByRole("button", { name: /^Sign out$/ }).first();
    if (await out.count()) { await out.click(); await p.waitForTimeout(1500); }
    check(seen.logout >= 1 && (await p.getByTestId("sign-in-gate").getAttribute("data-state").catch(() => "")) === "signin" && (await appParts(p)) === 0, "signing out puts the sign-in screen back, with nothing of the app left on the page");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 3. Signed in, in no firm: No access yet ──
  {
    const user = { id: "u8", email: "pat@example.com", app_metadata: { provider: "google", providers: ["google"] }, identities: [{ provider: "google" }] };
    const { p, errs, ctx, seen } = await open(b, { viewport: PHONE, user, member: false });
    const gate = p.getByTestId("sign-in-gate");
    const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
    check((await gate.getAttribute("data-state")) === "noaccess" && (await appParts(p)) === 0 && (await p.getByTestId("cloud-title").innerText()) === "No access yet" && /pat@example\.com/.test(text) && /Ask your firm's Admin to add pat@example\.com/.test(text), "signed in but in no firm: No access yet, naming the account and who to ask; nothing of the app");
    check(!/Model Fund I|sample data/i.test(text) && (await noSideScroll(p)), "the made-up sample portfolio is not shown to an account in no firm; the phone does not scroll sideways");
    await p.getByTestId("signin-different").click();
    await p.waitForTimeout(1500);
    check(seen.logout >= 1 && (await gate.getAttribute("data-state")) === "signin", "Sign in with a different account signs out and shows the sign-in form");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
