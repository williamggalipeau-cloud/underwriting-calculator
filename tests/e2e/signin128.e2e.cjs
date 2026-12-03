// 1.2.8 Playwright (user, 12/1): sign in with Google or Apple beside email and password. The two buttons leave
// for the provider's own page and come back to the app's address; a sign-in that comes back with a reason says
// why; the account panel lists the ways a person signs in; someone whose email is in no firm sees why, with the
// note for Apple's Hide My Email. Supabase and the providers are mocked: nothing leaves the machine.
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

  // ── 1. Signed out, on a phone: the two buttons, with email and password still there ──
  for (const id of ["google", "apple"]) {
    const { p, errs, ctx, seen } = await open(b);
    // 1.2.24: signed out, the sign-in screen is the page itself; there is no app behind it and no button to press first.
    await p.getByTestId("sign-in-gate").waitFor({ timeout: 15000 });
    await p.waitForTimeout(400);
    const box = p.getByTestId("signin-providers");
    if (id === "google") {
      check((await p.getByTestId("cloud-title").innerText()) === "Sign in" && /Sign in to open your firm's data\./.test(await p.locator("body").innerText()), "signed out, the panel is headed Sign in, as in the mockup");
      check((await box.getByRole("button").allInnerTexts()).map((t) => t.replace(/^G\s*/, "").trim()).join("|").replace(/\s+/g, " ") === "Continue with Google|Continue with Apple · coming soon", "signed out: Continue with Google and Continue with Apple (coming soon), in that order");
      check(/or with your email/.test(await box.innerText()) && (await p.locator('input[type="email"]').count()) === 1 && (await p.locator('input[type="password"]').count()) === 1 && (await p.getByRole("button", { name: "Forgot password?" }).count()) === 1, "email and password stay under them, with Forgot password?");
      check((await p.getByRole("button", { name: "Create an account" }).count()) === 0 && /Need an account\? Ask your firm's Admin\./.test(await p.getByTestId("need-account").innerText()), "1.2.9: no Create an account link (new sign-ups are off); it says who to ask");
      const g = await p.getByTestId("signin-google").boundingBox(), e = await p.locator('input[type="email"]').boundingBox();
      check(g.y < e.y && g.height >= 40 && (await noSideScroll(p)), `the buttons are above the email box, 40px or taller, and the phone does not scroll sideways (${Math.round(g.height)}px)`);
      await p.getByRole("button", { name: "Forgot password?" }).click();
      await p.waitForTimeout(200);
      check((await p.getByTestId("signin-providers").count()) === 0, "the reset-link form does not show them");
      await p.getByRole("button", { name: "Back to sign in" }).click();
      await p.waitForTimeout(200);
    }
    if (id === "apple") {
      // 1.3.2.2: Apple's side is not set up, so its button is greyed out and pressing it goes nowhere.
      const a = p.getByTestId("signin-apple");
      // Grey: its own colours, not the black of the working Apple button nor the white of Google's.
      const grey = await a.evaluate((e) => { const g = document.querySelector('[data-testid="signin-google"]'); const c = (x) => getComputedStyle(x).backgroundColor; return e.classList.contains("bg-gray-100") && e.classList.contains("text-gray-400") && !e.classList.contains("bg-black") && c(e) !== c(g) ? "grey" : c(e); });
      await a.click({ force: true }).catch(() => {});
      await p.waitForTimeout(800);
      check((await a.isDisabled()) && (await a.getAttribute("data-ready")) === "no" && grey === "grey" && seen.authorize.length === 0 && (await p.getByTestId("sign-in-gate").count()) === 1, `Continue with Apple is greyed out and cannot be pressed: nothing leaves the page (${grey}, ${seen.authorize.length})`);
      check(!(await p.getByTestId("signin-google").isDisabled()) && (await p.getByTestId("signin-google").getAttribute("data-ready")) === "yes", "Continue with Google is not greyed out");
      check(errs.length === 0, `no page errors (${id}: ${errs.join("; ") || "none"})`);
      await ctx.close();
      continue;
    }
    await p.getByTestId(`signin-${id}`).click();
    await p.waitForSelector("#provider", { timeout: 15000 }).catch(() => {});
    const u = new URL(seen.authorize[0] ?? "http://none/");
    check(seen.authorize.length === 1 && u.searchParams.get("provider") === id && u.searchParams.get("redirect_to") === FX.BASE_URL, `Continue with ${id}: leaves for the provider's page and asks to come back to the app's own address (${u.searchParams.get("provider")}, ${u.searchParams.get("redirect_to")})`);
    check(errs.length === 0, `no page errors (${id}: ${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. Sent back with no account for the email ──
  {
    const { p, errs, ctx } = await open(b, { url: FX.BASE_URL + "?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance#error=access_denied&error_code=signup_disabled" });
    const text = await p.locator("body").innerText();
    check(/There is no Baywise account for that email yet\. Ask your firm's Admin to add you\./.test(text) && /Share My Email/.test(text), "sent back with no account: the sign-in form opens by itself and says why, with the Apple note");
    check((await p.getByTestId("signin-providers").count()) === 1 && p.url() === FX.BASE_URL, `the form is ready to try again, and the address is tidied (${p.url()})`);
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }
  {
    const { p, ctx } = await open(b, { url: FX.BASE_URL + "?error=access_denied" });
    check(/The sign-in was cancelled\. Nothing was changed\./.test(await p.locator("body").innerText()), "a sign-in the person cancelled says so");
    await ctx.close();
  }

  // ── 3. Signed in, in the firm: the ways this person signs in ──
  {
    const user = { id: "u1", email: "t@example.com", app_metadata: { provider: "email", providers: ["email", "google"] }, identities: [{ provider: "email" }, { provider: "google" }] };
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.openSetup(p);
    await FX.setupTab(p, "firm"); // 1.3.1: Setup is in tabs
    await p.getByTestId("setup-firm").getByRole("button", { name: /Database/ }).click();
    await p.waitForTimeout(500);
    const ways = p.getByTestId("signin-ways");
    const state = async (id) => `${await ways.getByTestId(`signin-way-${id}`).getAttribute("data-on")}:${(await ways.getByTestId(`signin-way-${id}`).innerText()).replace(/\s+/g, " ")}`;
    check((await state("email")) === "yes:Email and password On" && (await state("google")) === "yes:Google On" && (await state("apple")) === "no:Apple Not used yet", `signed in: How you sign in lists email and Google as on, Apple as not used yet (${await state("email")} | ${await state("google")} | ${await state("apple")})`);
    check((await p.getByTestId("cloud-title").innerText()) === "Database", "signed in, the panel is still headed Database");
    check((await p.getByTestId("firm-status").count()) === 1 && (await p.getByTestId("no-firm").count()) === 0 && /Signed in as t@example\.com/.test(await p.locator("body").innerText()), "the same account and the same firm as with the password");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 4. Signed in with Apple's hidden email, in no firm ──
  {
    const user = { id: "u9", email: "x7k2@privaterelay.appleid.com", app_metadata: { provider: "apple", providers: ["apple"] }, identities: [{ provider: "apple" }] };
    const { p, errs, ctx, seen } = await open(b, { user, member: false });
    // 1.2.24: an account in no firm gets the No access page itself, not the sample app with a Database button.
    await p.getByTestId("gate-noaccess").waitFor({ timeout: 15000 });
    check((await p.getByTestId("sign-in-gate").getAttribute("data-state")) === "noaccess" && (await p.getByTestId("cloud-title").innerText()) === "No access yet" && (await p.getByTestId("top-bar").count()) === 0, "signed in but in no firm: a No access yet page, and nothing of the app behind it");
    const box = p.getByTestId("no-firm");
    const text = (await box.innerText()).replace(/\s+/g, " ");
    check(/This email is not part of a firm yet\. Ask your firm's Admin to add x7k2@privaterelay\.appleid\.com, then sign in again\./.test(text), "an email nobody has added opens no firm's data, and is told who to ask");
    check((await p.getByTestId("hidden-email-note").count()) === 1 && /Hide My Email/.test(text) && /Share My Email/.test(text), "Apple's hidden address gets the note asking to share the real email");
    check((await p.getByTestId("firm-status").count()) === 0 && (await p.getByTestId("signin-way-apple").getAttribute("data-on")) === "yes" && (await noSideScroll(p)), "no firm is shown; Apple is the way signed in; the phone does not scroll sideways");
    await p.getByTestId("signin-different").click();
    await p.waitForTimeout(1500);
    check(seen.logout >= 1 && (await p.getByTestId("signin-providers").count()) === 1 && (await p.getByTestId("no-firm").count()) === 0, "Sign in with a different account signs out and shows the sign-in form");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }
  {
    const user = { id: "u8", email: "pat@example.com", app_metadata: { provider: "google", providers: ["google"] }, identities: [{ provider: "google" }] };
    const { p, ctx } = await open(b, { user, member: false });
    await p.getByTestId("gate-noaccess").waitFor({ timeout: 15000 });
    check((await p.getByTestId("no-firm").count()) === 1 && (await p.getByTestId("hidden-email-note").count()) === 0, "an ordinary email in no firm sees the same message without the Apple note");
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
