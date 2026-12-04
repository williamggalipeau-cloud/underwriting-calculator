// 1.2.32, design step 3, first part (user, 12/3, on the mockup docs/mockups/step3_*.png: "Ok to build as
// recommended"): Debt opens on the answer. The loan and whether it passes come first, then four figures, then Loan
// setup, then what was a long page, folded, each fold saying in a line what is inside. Supabase is mocked.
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
  // 1.3.3: the one-time line a phone shows on a first visit has been dismissed, as it is from the second visit on.
  await ctx.addInitScript(() => { try { localStorage.setItem("baywise-phone-line", "seen"); } catch { /* a frame of another site */ } });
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

  for (const [vp, name] of [[PHONE, "a phone"], [WIDE, "a computer"]]) {
    const { p, errs, ctx } = await open(b, { viewport: vp, user });
    await FX.saveLoadUpgrade(p);
    if (vp === PHONE) await phoneTab(p, "Debt"); else await FX.openTab(p, "Debt");
    await p.waitForTimeout(1800);
    const main = p.locator("main");
    const ans = p.getByTestId("debt-answer"), tiles = p.getByTestId("debt-tiles"), setup = p.getByTestId("loan-setup"), folds = p.getByTestId("debt-folds");
    const y = async (l) => (await l.boundingBox()).y;
    const title = main.getByRole("heading", { name: "Debt", exact: true }).first();
    check((await y(title)) < (await y(ans)) && (await y(ans)) < (await y(tiles)) && (await y(tiles)) < (await y(setup)) && (await y(setup)) < (await y(folds)), `${name}: the order is the title, the answer, four figures, Loan setup, then the folds`);
    const loan = (await p.getByTestId("debt-answer-loan").innerText()).trim();
    check(/^\$[\d.,]+[MK]?$/.test(loan) && /of the price · sized by (LTV|DSCR|LTC|Debt Yield)/.test(await ans.innerText()), `${name}: the answer is the loan, its share of the price and the test that sized it (${loan})`);
    const tests = p.getByTestId("debt-answer-tests"), status = await tests.getAttribute("data-status"), tt = (await tests.innerText()).trim();
    check(["good", "warn", "bad"].includes(status) && (status === "good" ? tt === "All tests pass" : /DSCR|LTV/.test(tt)), `${name}: and whether it passes (${tt})`);
    const tileText = await tiles.locator("> div").evaluateAll((ds) => ds.map((d) => d.querySelector("p").textContent));
    check(tileText.join(", ") === "DSCR, LTV, Debt yield, Rate", `${name}: four figures under it (${tileText.join(", ")})`);
    if (vp === PHONE) { const t = tiles.locator("> div"); const a = await t.nth(0).boundingBox(), c = await t.nth(1).boundingBox(), d = await t.nth(2).boundingBox(); check(Math.abs(a.y - c.y) < 2 && d.y > a.y + 10, "on a phone the four figures sit two across"); }
    if ((await ans.boundingBox()).y + (await ans.boundingBox()).height < vp.height) check(true, `${name}: the answer is on the first screen, without scrolling`); else check(false, `${name}: the answer is on the first screen (bottom ${Math.round((await ans.boundingBox()).y + (await ans.boundingBox()).height)} of ${vp.height})`);
    // The folds: closed, each with a one-line summary; opening one shows what the page used to show at length.
    const fig = p.getByTestId("debt-fold-figures"), tst = p.getByTestId("debt-fold-tests");
    check(!(await fig.evaluate((d) => d.open)) && !(await tst.evaluate((d) => d.open)), `${name}: the folds start closed`);
    const sumFig = (await p.getByTestId("debt-fold-figures-summary").innerText()).trim(), sumTst = (await p.getByTestId("debt-fold-tests-summary").innerText()).trim();
    check(/^\$[\d,]+ of debt service in year 1 \(on the loan as it is drawn through the year\) · loan constant [\d.]+% on the full loan$/.test(sumFig) && /sets the loan/.test(sumTst), `${name}: each says in a line what is inside (the debt service and the loan constant each with its basis, since 1.3.3.5.2: "${sumFig}"; "${sumTst}")`);
    check(!(await fig.getByText("Annual Debt Service", { exact: true }).isVisible()), `${name}: the long list of loan figures is not in the way`);
    await fig.locator("summary").click(); await p.waitForTimeout(300);
    check(await fig.getByText("Annual Debt Service", { exact: true }).isVisible() && await fig.getByText("Loan Amount", { exact: true }).isVisible() && /Close/.test(await fig.locator("summary").innerText()), `${name}: Open shows every loan figure, and the fold then says Close`);
    const full = (await fig.getByText("Loan Amount", { exact: true }).locator("xpath=ancestor::div[contains(@class,'justify-between')][1]").innerText()).replace(/[^\d]/g, "");
    check(full.length >= 6 && full.startsWith(loan.replace(/[^\d]/g, "").slice(0, 2)), `${name}: the loan in the list is the loan in the answer (${loan})`);
    await tst.locator("summary").click(); await p.waitForTimeout(300);
    check(await tst.getByText("Sizing Constraints — Implied Loan").isVisible() && await tst.getByText("binding").first().isVisible(), `${name}: Sizing tests opens on the tests and which one binds`);
    const cap = p.getByTestId("debt-fold-cap");
    if (await cap.count()) check(/^Rate cap/.test((await p.getByTestId("debt-fold-cap-summary").innerText()).trim()), `${name}: rate protection is a fold of its own`);
    if (vp === PHONE) {
      const hist = p.getByTestId("loan-history").locator("table");
      check(/card-list/.test(await hist.getAttribute("class")) && (await hist.locator("tbody tr").first().evaluate((tr) => getComputedStyle(tr).display)) === "grid", "on a phone the loan under Loan setup is a card, not a table cut off at the side");
      check(await noSideScroll(p), "nothing runs off the side");
    }
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
