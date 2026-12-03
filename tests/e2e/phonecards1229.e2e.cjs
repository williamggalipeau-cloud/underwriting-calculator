// 1.2.29, design step 2, third part (user, 12/2: "I confirm all of your suggestions."; "Merge and continue"): the
// money pages on a phone. Portfolio Debt's loans, recourse and SNDA lists, Distribution Analysis's assets and the
// capital activity are a card per row; a computer keeps the tables. Measured in a real browser; Supabase is mocked.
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

  // ── 1. A phone ──
  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);

    // Portfolio Debt.
    await phoneTab(p, "Portfolio Debt"); await p.waitForTimeout(1800);
    const loans = p.getByTestId("debt-loan-row"); const n = await loans.count();
    check(n > 0 && /card-list/.test(await p.getByTestId("debt-loans-table").getAttribute("class")), `Portfolio Debt opens as cards on a phone (${n} loans)`);
    const l0 = loans.first(), ll = await shownCards(l0);
    check(["title", "Lender", "Balance", "Rate", "Maturity", "DSCR", "Break-even occ.", "LTV", "Next extension test"].every((k) => ll.includes(k)) && (await shownPlain(l0)) === 0, `a loan's card: the asset, lender, balance, rate, maturity, DSCR, break-even occupancy, LTV and the next extension test (${ll.join(", ")})`);
    check((await firstShown(l0)) === "title" && (await style(l0, ["display"])).display === "grid", "the asset is the first line");
    const inside = await l0.locator("td[data-card]").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").every((t) => { const r = t.getBoundingClientRect(), c = t.closest("tr").getBoundingClientRect(); return r.right <= c.right + 1 && [...t.children].every((ch) => ch.getBoundingClientRect().right <= c.right + 1); }));
    check(inside, "every figure sits inside its card");
    const tiles = p.getByTestId("debt-summary").locator("> *");
    const t0 = await tiles.nth(0).boundingBox(), t1 = await tiles.nth(1).boundingBox(), t2 = await tiles.nth(2).boundingBox();
    check(Math.abs(t0.y - t1.y) < 2 && t1.x > t0.x + t0.width - 1 && t2.y > t0.y + 10, "the summary tiles sit two across");
    for (const [id, row, name] of [["debt-recourse-table", "debt-recourse-row", "recourse"], ["debt-snda-table", "debt-snda-row", "SNDA"]]) {
      const t = p.getByTestId(id);
      if (await t.count()) check(/card-list/.test(await t.getAttribute("class")) && (await shownPlain(p.getByTestId(row).first())) === 0 && (await firstShown(p.getByTestId(row).first())) === "title", `the ${name} list is cards too, the asset first`);
    }
    check(await noSideScroll(p), "Portfolio Debt: nothing runs off the side");
    const bal = (await l0.locator('td[data-card="Balance"]').innerText()).trim();
    await p.getByTestId("debt-card-bar").getByTestId("card-switch").locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
    check(!/card-list/.test(await p.getByTestId("debt-loans-table").getAttribute("class")) && (await l0.locator('td[data-card="Balance"]').innerText()).trim() === bal && (await l0.locator("td").evaluateAll((tds) => tds.filter((t) => getComputedStyle(t).display !== "none").length)) === 12 && await noSideScroll(p), `Table brings back all twelve columns with the same balance (${bal})`);

    // Distribution Analysis.
    await phoneTab(p, "Distribution Analysis"); await p.waitForTimeout(1800);
    const assets = p.getByTestId("dist-asset-row"); const an = await assets.count();
    check(an > 0 && /card-list/.test(await p.getByTestId("dist-assets-table").getAttribute("class")), `Distribution Analysis opens as cards on a phone (${an} assets)`);
    const a0 = assets.first(), al = await shownCards(a0);
    check(al.join(", ") === "title, Cash at quarter end, Source, Lender reserves, Committed TI / capex, Working capital, Distributable" && (await shownPlain(a0)) === 0, `an asset's card: cash, its source, reserves, committed, working capital and what can be distributed (${al.join(", ")})`);
    const before = (await a0.locator('td[data-card="Distributable"]').innerText()).trim();
    const reserves = a0.locator('td[data-card="Lender reserves"] input');
    await FX.onComputer(p, async () => { await reserves.fill("1000"); await reserves.blur(); await p.waitForTimeout(600); }); // typed on a computer: a phone views (1.3.3)
    const after = (await a0.locator('td[data-card="Distributable"]').innerText()).trim();
    check(before !== after, `a reserve typed on the card changes what can be distributed, as in the table (${before} to ${after})`);
    const tot = p.getByTestId("dist-asset-total");
    check((await firstShown(tot)) === "title" && (await shownCards(tot)).includes("Distributable"), "the total has its own card");
    check(await noSideScroll(p), "Distribution Analysis: nothing runs off the side");
    await p.getByTestId("dist-card-bar").getByTestId("card-switch").locator('.tog[data-on="false"]').click(); await p.waitForTimeout(400);
    check(!/card-list/.test(await p.getByTestId("dist-assets-table").getAttribute("class")) && (await a0.locator('td[data-card="Distributable"]').innerText()).trim() === after, "Table shows the same figure");

    // Capital activity (Portfolio Return, Capital).
    await phoneTab(p, "Portfolio Return"); await p.waitForTimeout(1500);
    await p.getByTestId("pr-subtabs").getByRole("tab", { name: "Capital" }).click(); await p.waitForTimeout(900);
    const cap = p.getByTestId("capital-row");
    if (await cap.count()) {
      const c0 = cap.first(), cl = await shownCards(c0);
      check(/card-list/.test(await p.getByTestId("capital-table").getAttribute("class")) && ["title", "Date", "Amount ($)", "Purpose", "chip", "Called to date"].every((k) => cl.includes(k)) && (await shownPlain(c0)) === 0, `capital activity: a card per entry with its type, date, amount, purpose, source and the running total called (${cl.join(", ")})`);
      check((await firstShown(c0)) === "title", "the entry's type is the first line");
    } else check(false, "the sample fixture has capital activity to show");
    check(await noSideScroll(p), "Capital: nothing runs off the side");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── 2. A computer: the tables, as before ──
  {
    const { p, errs, ctx } = await open(b, { viewport: WIDE, user });
    await FX.saveLoadUpgrade(p);
    await FX.openTab(p, "Portfolio Debt"); await p.waitForTimeout(1800);
    check((await style(p.getByTestId("debt-loan-row").first(), ["display"])).display === "table-row" && !(await p.getByTestId("debt-card-bar").isVisible()), "Portfolio Debt on a computer: rows of a table, no Cards / Table switch");
    await FX.openTab(p, "Distribution Analysis"); await p.waitForTimeout(1800);
    check((await style(p.getByTestId("dist-asset-row").first(), ["display"])).display === "table-row" && !(await p.getByTestId("dist-card-bar").isVisible()), "Distribution Analysis on a computer: rows of a table, no switch");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
