// 1.2.33, design step 3, second part (user, 12/3: "Ok to build as recommended"; "Ok to merge then proceed as
// planned"): Valuation opens on the answer. The portfolio's value at the quarter shown comes first, then four
// figures, then the appraisal schedule as a fold, then the assets. Supabase is mocked.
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
const phoneTab = async (p, name) => { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300); await FX.openTab(p, name); };
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  const user = { id: "u1", email: "t@example.com", app_metadata: { provider: "email", providers: ["email"] }, identities: [{ provider: "email" }] };
  const style = (loc, props) => loc.evaluate((el, ps) => { const cs = getComputedStyle(el); return Object.fromEntries(ps.map((k) => [k, cs[k]])); }, props);
  const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

  const shownCards = (row) => row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").map((t) => t.getAttribute("data-card")));
  const shownPlain = (row) => row.locator("td:not([data-card])").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").length);
  const firstShown = (row) => row.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top || x.getBoundingClientRect().left - y.getBoundingClientRect().left)[0].getAttribute("data-card"));

  const num = (t) => { const m = /(-|−|\()?\$([\d.,]+)([MK]?)/.exec(t); if (!m) return NaN; const v = Number(m[2].replace(/,/g, "")) * (m[3] === "M" ? 1e6 : m[3] === "K" ? 1e3 : 1); return m[1] ? -v : v; };
  for (const [vp, name] of [[PHONE, "a phone"], [WIDE, "a computer"]]) {
    const { p, errs, ctx } = await open(b, { viewport: vp, user });
    await FX.saveLoadUpgrade(p);
    if (vp === PHONE) await phoneTab(p, "Valuation"); else await FX.openTab(p, "Valuation");
    await p.waitForTimeout(1800);
    const main = p.locator("main");
    const ans = p.getByTestId("val-answer"), tiles = p.getByTestId("val-tiles"), sched = p.getByTestId("val-fold-schedule"), table = p.getByTestId("val-assets-table");
    const y = async (l) => (await l.boundingBox()).y;
    const title = main.getByRole("heading", { name: /^Valuation/ }).first();
    check((await y(title)) < (await y(ans)) && (await y(ans)) < (await y(tiles)) && (await y(tiles)) < (await y(sched)) && (await y(sched)) < (await y(table)), `${name}: the order is the title, the answer, four figures, the appraisal schedule, then the assets`);
    const value = (await p.getByTestId("val-answer-value").innerText()).trim();
    check(/^\$[\d.,]+[MK]?$/.test(value) && /Portfolio value · \d{4} Q[1-4]/i.test(await ans.innerText()) && /against cost · \d+ assets?/.test(await ans.innerText()), `${name}: the answer is the portfolio's value at the quarter shown, its change against cost and the number of assets (${value})`);
    // The answer is the sum of the rows under it.
    if (vp === PHONE) { await p.getByTestId("val-card-bar").getByTestId("card-switch").locator('.tog[data-on="false"]').click(); await p.waitForTimeout(300); }
    const rows = p.getByTestId("val-asset-row"), n = await rows.count();
    const fair = await rows.locator('td[data-card="Fair value"]').allInnerTexts();
    const sum = fair.reduce((t, x) => t + num(x), 0);
    check(n > 0 && Math.abs(sum - num(value)) <= 0.006e6 * n + 0.01e6, `${name}: it is the sum of the assets' fair values below (${n} assets, ${(sum / 1e6).toFixed(2)}M against ${value})`);
    check(new RegExp(`${n} assets?`).test(await ans.innerText()), `${name}: and it counts the same ${n} assets`);
    const st = p.getByTestId("val-answer-appraisals"), status = await st.getAttribute("data-status"), stText = (await st.innerText()).trim();
    check((status === "good" && stText === "Appraisals up to date") || (status === "warn" && /due now/.test(stText)) || (status === "bad" && /overdue/.test(stText)), `${name}: it says whether the appraisals are up to date (${stText})`);
    const tileText = await tiles.locator("> div").evaluateAll((ds) => ds.map((d) => d.querySelector("p").textContent));
    check(tileText.join(", ") === "Cost, Loans, Equity NAV, Appraisals", `${name}: four figures under it (${tileText.join(", ")})`);
    const open0 = await sched.evaluate((d) => d.open), sumText = (await p.getByTestId("val-fold-schedule-summary").innerText()).trim();
    check(/^\d+ overdue · \d+ due now · \d+ done/.test(sumText) && open0 === (status !== "good"), `${name}: the schedule is a fold that says what is in it, open only when an appraisal is overdue or due ("${sumText}", ${open0 ? "open" : "closed"})`);
    if (!open0) { await sched.locator("summary").click(); await p.waitForTimeout(300); }
    check(await sched.getByText(/An appraisal is due at each Q2 and Q4/).isVisible(), `${name}: opened, it shows the schedule as before`);
    const ab = await ans.boundingBox();
    check(ab.y + ab.height < vp.height, `${name}: the answer is on the first screen, without scrolling`);
    if (vp === PHONE) { const t = tiles.locator("> div"); const a = await t.nth(0).boundingBox(), c = await t.nth(1).boundingBox(), d = await t.nth(2).boundingBox(); check(Math.abs(a.y - c.y) < 2 && d.y > a.y + 10, "on a phone the four figures sit two across"); check(await noSideScroll(p), "nothing runs off the side"); }
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
