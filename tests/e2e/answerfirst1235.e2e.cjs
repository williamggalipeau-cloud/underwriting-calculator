// 1.2.35, design step 3, fourth part (user, 12/3: "Ok to build as recommended"; "published", proceed):
// Return Stress Testing opens on the answer: the IRR under the stress, its change against the plan and the odds; then four
// figures, the replay and the factors (the things you do), and last three folds. Supabase is mocked.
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

  const pct = (t) => { const m = /(-?[\d.]+)%/.exec(t); return m ? Number(m[1]) : NaN; };
  for (const [vp, name] of [[PHONE, "a phone"], [WIDE, "a computer"]]) {
    const { p, errs, ctx } = await open(b, { viewport: vp, user });
    await FX.saveLoadUpgrade(p);
    if (vp === PHONE) await phoneTab(p, "Return Stress Testing"); else await FX.openTab(p, "Return Stress Testing");
    await p.waitForTimeout(1800);
    const main = p.locator("main");
    const ans = p.getByTestId("stress-answer"), tiles = p.getByTestId("stress-tiles"), replay = p.getByTestId("stress-replay"), reset = p.getByTestId("stress-reset"), fo = p.getByTestId("stress-fold-odds"), fr = p.getByTestId("stress-fold-risk"), fp = p.getByTestId("stress-fold-portfolio");
    const y = async (l) => (await l.boundingBox()).y;
    const title = main.getByRole("heading", { name: /^Return Stress Testing/ }).first();
    check((await y(title)) < (await y(ans)) && (await y(ans)) < (await y(tiles)) && (await y(tiles)) < (await y(replay)) && (await y(replay)) < (await y(reset)) && (await y(reset)) < (await y(fo)) && (await y(fo)) < (await y(fr)) && (await y(fr)) < (await y(fp)), `${name}: the order is the title, the answer, four figures, the replay, the factors, then the three folds`);
    // Before anything is moved.
    const base = (await p.getByTestId("stress-answer-irr").innerText()).trim(), chip = p.getByTestId("stress-answer-odds");
    check(/^-?[\d.]+%$/.test(base) && /IRR, base case/i.test(await ans.innerText()) && (await chip.getAttribute("data-status")) === "base" && (await chip.innerText()).trim() === "Base case", `${name}: with no factor moved the answer is the plan's IRR, and says Base case (${base})`);
    const labels = await tiles.getByTestId("stress-tile").evaluateAll((ds) => ds.map((d) => d.querySelector("p").textContent));
    check(labels.join(", ") === "Eq. Multiple, CoC Year 1, DSCR, Portfolio IRR", `${name}: four figures under it (${labels.join(", ")})`);
    const ab = await ans.boundingBox();
    check(ab.y + ab.height < vp.height, `${name}: the answer is on the first screen, without scrolling`);
    check(!(await fo.evaluate((d) => d.open)) && !(await fr.evaluate((d) => d.open)) && !(await fp.evaluate((d) => d.open)), `${name}: the three folds start closed`);
    check((await p.getByTestId("stress-fold-odds-summary").innerText()).trim() === "Base case: no factor is moved", `${name}: the odds fold says nothing is moved`);
    const sumP0 = (await p.getByTestId("stress-fold-portfolio-summary").innerText()).trim(), tileP0 = (await tiles.getByTestId("stress-tile-value").nth(3).innerText()).trim();
    check(/^\d+ assets? · portfolio IRR -?[\d.]+%$/.test(sumP0) && sumP0.endsWith(`portfolio IRR ${tileP0}`), `${name}: the portfolio IRR in the fourth figure is the one on the portfolio fold ("${sumP0}", ${tileP0})`);
    // Replay a year: the answer moves, and it is the figure the simulation and the folds show.
    await p.getByTestId("replay-2008").click();
    await p.waitForFunction(() => /^(plausible|unlikely|highly)$/.test(document.querySelector('[data-testid="stress-answer-odds"]')?.getAttribute("data-status") ?? ""), null, { timeout: 30000 });
    const stressed = (await p.getByTestId("stress-answer-irr").innerText()).trim(), line = (await p.getByTestId("stress-answer-line").innerText()).trim();
    check(/IRR under this stress/i.test(await ans.innerText()) && stressed !== base, `${name}: after replaying 2008 the answer is the IRR under that stress (${base} to ${stressed})`);
    const m = /^(-?[\d.]+%) in the plan, ([+-][\d.]+) points$/.exec(line);
    check(!!m && m[1] === base && Math.abs(Number(m[2]) - (pct(stressed) - pct(base))) <= 0.11, `${name}: the line under it gives the plan's IRR and the change, and they add up ("${line}")`);
    const head = await p.getByTestId("sim-headline").evaluate((e) => e.textContent), fig = await p.getByTestId("odds-return-figure").evaluate((e) => e.textContent), word = await p.getByTestId("odds-return").getByTestId("odds-word").evaluate((e) => e.textContent);
    const chipText = (await chip.innerText()).trim();
    check(head.includes(`Stressed IRR ${stressed}`), `${name}: it is the simulation's own stressed IRR (${head})`);
    check(chipText === `${word}: ${fig}`, `${name}: the odds beside it are the odds in the fold, word for word ("${chipText}")`);
    const sumO = (await p.getByTestId("stress-fold-odds-summary").innerText()).trim(), comb = await p.getByTestId("combined-sigma").evaluate((e) => e.textContent);
    check(/^All shocks together: [\d.]+σ from the base case$/.test(sumO) && sumO === comb, `${name}: the odds fold's line is the figure inside it ("${sumO}")`);
    const sumP = (await p.getByTestId("stress-fold-portfolio-summary").innerText()).trim(), tileP = (await tiles.getByTestId("stress-tile-value").nth(3).innerText()).trim();
    check(sumP.endsWith(`, ${tileP} stressed`) && sumP.includes(`portfolio IRR ${tileP0}`), `${name}: the fourth figure is now the stressed portfolio IRR, the one on the fold ("${sumP}")`);
    // The folds open on what was there before.
    await fo.locator("summary").click(); await fr.locator("summary").click(); await fp.locator("summary").click(); await p.waitForTimeout(400);
    check(await p.getByTestId("scenario-odds").isVisible() && await p.getByTestId("held-up").isVisible() && (await p.getByTestId("vol-row").count()) === 6, `${name}: Open shows the odds, the six standard deviations and "Has the bell curve held up?"`);
    await p.waitForFunction(() => !!document.querySelector('[data-testid="ra-sharpe"]'), null, { timeout: 30000 });
    const sumR = (await p.getByTestId("stress-fold-risk-summary").innerText()).trim();
    check(sumR === `Expected IRR ${await p.getByTestId("ra-mean").innerText()} · Sharpe ${await p.getByTestId("ra-sharpe").innerText()} · Sortino ${await p.getByTestId("ra-sortino").innerText()}` && await p.getByTestId("ra-histogram").isVisible(), `${name}: the risk-adjusted fold's line is the three figures inside it ("${sumR}")`);
    check(/Portfolio IRR Impact/.test(await fp.innerText()), `${name}: the portfolio fold holds the assets, base against stressed`);
    // Reset puts the answer back.
    await reset.click(); await p.waitForTimeout(600);
    check((await p.getByTestId("stress-answer-irr").innerText()).trim() === base && (await chip.innerText()).trim() === "Base case", `${name}: Reset puts the answer back to the plan (${base})`);
    if (vp === PHONE) {
      const t = tiles.getByTestId("stress-tile"); const a = await t.nth(0).boundingBox(), c = await t.nth(1).boundingBox(), d = await t.nth(2).boundingBox();
      check(Math.abs(a.y - c.y) < 2 && d.y > a.y + 10, "on a phone the four figures sit two across");
      check(await noSideScroll(p), "nothing runs off the side");
    }
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
