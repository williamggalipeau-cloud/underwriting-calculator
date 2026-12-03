// 1.3.3.1 Playwright (the user, 12/3: "ok. Do that"; "Same asset or portfolio"; "Ask before saving"): two people of
// one firm, each in their own browser, on the sample firm. Each sees who else is on the same asset or portfolio; a
// save the app starts itself waits for "Save anyway" while someone else is there. Fictional fixture; Supabase mocked.
// The live channel is stood in for by a small hub here (the page takes it from window.__baywisePresence).
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const P = jj(FX.R + "/lib/presence.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const sessOf = (id, email, name) => ({ access_token: `${b64({ alg: "HS256" })}.${b64({ sub: id, email, role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id, email, user_metadata: name ? { full_name: name } : {} } });
const ME = sessOf("u1", "t@example.com", "Terry Example"), ED = sessOf("u2", "ed@example.com", "Ed Example"), ZOE = sessOf("u3", "zoe@example.com", "");
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const people = [ME, ED, ZOE].map((s, i) => ({ workspace_id: "w1", email: s.user.email, role: "owner", developer: i === 0, added_at: "2026-11-01T00:00:00Z" }));

// The hub: every page's place, sent to every page whenever one changes (what the firm's channel does).
const hub = { pages: new Map(), topics: new Set() };
const tell = async () => { const all = [...hub.pages.values()].filter(Boolean); await Promise.all([...hub.pages.keys()].map((p) => p.evaluate((s) => window.__presenceOn && window.__presenceOn(s), all).catch(() => {}))); };

const open = async (b, sess, viewport = { width: 1280, height: 900 }) => {
  const saves = [];
  const ws = { id: "w1", name: "Test Capital Partners LLC", version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => {
    try {
      localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); localStorage.setItem("baywise-phone-line", "seen");
      window.__baywiseLeaveModal = true; window.__baywiseSaveSeconds = 2;
      window.__baywisePresence = { join(topic, state, on) { window.__presenceOn = on; window.__presenceSend(JSON.stringify({ topic, state })); return { update(s) { window.__presenceSend(JSON.stringify({ topic, state: s })); }, leave() { window.__presenceSend(JSON.stringify({ topic, state: null })); } }; } };
    } catch { /* a frame of another site */ }
  }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => saves.push(s) });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify(u.includes("user_id=eq") ? people.filter((m2) => m2.email === sess.user.email) : people);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  await p.exposeFunction("__presenceSend", async (msg) => { const { topic, state } = JSON.parse(msg); hub.topics.add(topic); hub.pages.set(p, state); await tell(); });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(5000);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(2500);
  return { p, errs, ctx, saves, close: async () => { hub.pages.delete(p); await ctx.close(); await tell(); } };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(900); };
// Choose the sample portfolio in "Working on:" (a portfolio page needs one).
const pick = async (p) => { const v = await p.getByTestId("working-on").evaluate((s2) => [...s2.options].map((o) => o.value).find(Boolean)); await p.getByTestId("working-on").selectOption(v); await p.waitForTimeout(700); return v; };
const badge = (p) => p.getByTestId("presence-badge");
const badgeText = async (p) => ((await badge(p).count()) ? (await badge(p).first().innerText()).replace(/\s+/g, " ").trim() : "");
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

(async () => {
  const b = await chromium.launch();
  const me = await open(b, ME);

  // ── A. Alone: no badge anywhere ──
  check((await badgeText(me.p)) === "", "alone on Home: no badge");
  await tab(me.p, "Rent Roll");
  check((await badgeText(me.p)) === "", "alone on an asset's Rent Roll: no badge");

  // ── B. A colleague opens the same asset ──
  const ed = await open(b, ED);
  check([...hub.topics].join() === P.presenceTopic("w1"), `both joined the firm's own channel (${[...hub.topics].join()})`);
  check((await badgeText(me.p)) === "", "a colleague on Home is not on this asset: no badge");
  await tab(ed.p, "Rent Roll");
  check((await badgeText(me.p)) === "Ed Example is also on this asset (Rent Roll)", `I see who is on the asset and their page (${await badgeText(me.p)})`);
  check((await badgeText(ed.p)) === "Terry Example is also on this asset (Rent Roll)", `and Ed sees me (${await badgeText(ed.p)})`);
  check((await badge(me.p).getAttribute("role")) === "status" && (await badge(me.p).evaluate((e) => !!e.closest("[data-testid=picker-row]"))), "the badge is in the Working on: row, announced as a status");
  await me.p.screenshot({ path: FX.outDir() + "/presence1331_badge.png" });
  await tab(ed.p, "Debt");
  check((await badgeText(me.p)) === "Ed Example is also on this asset (Debt)", `another page of the same asset: still shown, with that page (${await badgeText(me.p)})`);
  await tab(me.p, "Cash Flow");
  check((await badgeText(me.p)) === "Ed Example is also on this asset (Debt)" && (await badgeText(ed.p)) === "Terry Example is also on this asset (Cash Flow)", "the badge follows me to my other pages of the asset, and Ed sees my new page");

  // ── C. The save question ──
  await tab(me.p, "Rent Roll");
  await tab(ed.p, "Rent Roll");
  const before = me.saves.length;
  const first = me.p.locator("main").getByLabel("Tenant name").first();
  await first.fill("Example Changed Tenant");
  await first.blur();
  await me.p.waitForTimeout(4500); // autosave waits 2 seconds in this test
  const ask = me.p.getByTestId("save-ask");
  check(me.saves.length === before && (await ask.count()) === 1 && (await ask.innerText()).trim() === "Ed Example is also on this asset. Save anyway?", `with Ed on the asset my change is not saved by itself; the badge asks (${(await ask.count()) ? await ask.innerText() : "no question"}; saves ${me.saves.length - before})`);
  check((await me.p.getByTestId("save-anyway").innerText()).trim() === "Save anyway" && (await ask.evaluate((e) => !!e.closest("[data-testid=presence-badge]"))) && (await me.p.getByTestId("save-button").innerText()).trim() === "Save changes", "the badge itself asks, with a Save anyway button; the bar still says Unsaved changes");
  const firmBox = await me.p.getByTestId("firm-name").first().boundingBox().catch(() => null), barBox = await me.p.getByTestId("save-bar").boundingBox();
  check(!firmBox || firmBox.x + firmBox.width <= barBox.x || firmBox.x >= barBox.x + barBox.width, "the firm's name in the bar is not covered by the save box");
  // With the save box showing, the firm's name must not run under the links on the right (it did at 1280px in 1.3.3).
  const linkBoxes = await me.p.getByTestId("bar-buttons").locator("button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ x: r.x, w: r.width })));
  const under = !firmBox ? [] : linkBoxes.filter((b) => firmBox.x < b.x + b.w && firmBox.x + firmBox.width > b.x);
  check(!!firmBox && linkBoxes.length >= 3 && under.length === 0, `with the save box showing, the firm's name is clear of the links in the bar (${under.length} under it)`);
  await me.p.screenshot({ path: FX.outDir() + "/presence1331_ask.png" });
  await me.p.getByTestId("save-anyway").click();
  await me.p.waitForTimeout(2000);
  check(me.saves.length === before + 1 && (await ask.count()) === 0, `Save anyway saves it, and the question goes (saves ${me.saves.length - before})`);
  await first.fill("Example Changed Again");
  await first.blur();
  await me.p.waitForTimeout(4500);
  check(me.saves.length === before + 2 && (await me.p.getByTestId("save-ask").count()) === 0, `the answer holds while the same person is on the asset: the next change saves by itself (saves ${me.saves.length - before})`);

  // A third person arrives: asked again. They leave before an answer: the waiting save goes on.
  const zoe = await open(b, ZOE);
  await tab(zoe.p, "Debt");
  check((await badgeText(me.p)) === "Ed Example and 1 other are also on this asset" && /zoe@example\.com/.test(await badge(me.p).getAttribute("title")), `two colleagues: the first and how many others, each named in the hint (${await badgeText(me.p)})`);
  await first.fill("Example Third Change");
  await first.blur();
  await me.p.waitForTimeout(4500);
  check(me.saves.length === before + 2 && (await me.p.getByTestId("save-ask").innerText()).trim() === "Ed Example and 1 other are also on this asset. Save anyway?", "someone new on the asset: asked again");
  await zoe.close();
  await tab(ed.p, "Pipeline");
  await me.p.waitForTimeout(2500);
  check((await badgeText(me.p)) === "" && (await me.p.getByTestId("save-ask").count()) === 0 && me.saves.length === before + 3, `they both left before I answered: the badge and the question go, and the waiting change is saved (saves ${me.saves.length - before})`);

  // ── D. Another asset, a portfolio ──
  await tab(ed.p, "Rent Roll");
  check((await badgeText(me.p)) !== "", "Ed is back on the asset: the badge is back");
  await ed.p.evaluate(() => { const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === "sample-deal-2")); if (s) { s.value = "sample-deal-2"; s.dispatchEvent(new Event("change", { bubbles: true })); } });
  await ed.p.waitForTimeout(900);
  const edPlace = hub.pages.get(ed.p)?.key;
  check(edPlace === "asset:sample-deal-2" && (await badgeText(me.p)) === "" && (await badgeText(ed.p)) === "", `Ed on another asset: neither sees a badge (Ed is on ${edPlace})`);
  const fund = await pick(me.p);
  await pick(ed.p);
  await tab(me.p, "Portfolio Return");
  await tab(ed.p, "Portfolio Debt");
  const myPlace = hub.pages.get(me.p)?.key;
  if (myPlace === `portfolio:${fund}`) check((await badgeText(me.p)) === "Ed Example is also on this portfolio (Portfolio Debt)" && (await badgeText(ed.p)) === "Terry Example is also on this portfolio (Portfolio Return)", `two pages of the same portfolio: each sees the other (${await badgeText(me.p)})`);
  else check(false, `a portfolio was expected to be chosen on Portfolio Return (place: ${myPlace})`);
  check(Object.keys(hub.pages.get(me.p)).sort().join() === "email,key,name,page", "what a page sends: who and where, nothing else");

  // ── E. On a phone: the badge shows and fits ──
  const ph = await open(b, ZOE, { width: 390, height: 844 });
  await pick(ph.p);
  await tab(ph.p, "Portfolio Return");
  const pt = await badgeText(ph.p);
  check(/^Ed Example and 1 other are also on this portfolio$|^Terry Example and 1 other are also on this portfolio$/.test(pt) && (await fits(ph.p)), `phone: the badge shows and the page fits the screen (${pt})`);
  await ph.p.screenshot({ path: FX.outDir() + "/presence1331_phone.png" });
  check((await badgeText(me.p)) === "Ed Example and 1 other are also on this portfolio", "and the people on computers see the person on the phone");
  await ph.close();
  await me.p.waitForTimeout(600);
  check((await badgeText(me.p)) === "Ed Example is also on this portfolio (Portfolio Debt)", "closing the page takes the person off the badge");

  for (const [n, x] of [["me", me], ["Ed", ed]]) check(x.errs.length === 0, `no page errors (${n}) ${x.errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
