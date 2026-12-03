// 1.2.34, design step 3, third part (user, 12/3: "Ok to build as recommended"; "Ok to merge then proceed"):
// Distribution Analysis opens on the answer. What can be distributed comes first, then four figures, then the box
// where a distribution is proposed, the history and proposals, and last the cash boxes, folded. Supabase is mocked.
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
    if (vp === PHONE) await phoneTab(p, "Distribution Analysis"); else await FX.openTab(p, "Distribution Analysis");
    await p.waitForTimeout(1800);
    const main = p.locator("main");
    const ans = p.getByTestId("dist-answer"), tiles = p.getByTestId("dist-tiles"), box = p.getByTestId("dist-total"), props = p.getByTestId("dist-proposals"), fa = p.getByTestId("dist-fold-assets"), ff = p.getByTestId("dist-fold-fund");
    const y = async (l) => (await l.boundingBox()).y;
    const title = main.getByRole("heading", { name: /^Distribution Analysis/ }).first();
    check((await y(title)) < (await y(ans)) && (await y(ans)) < (await y(tiles)) && (await y(tiles)) < (await y(box)) && (await y(box)) <= (await y(props)) + 1 && (await y(props)) < (await y(fa)) && (await y(fa)) < (await y(ff)), `${name}: the order is the title, the answer, four figures, the proposal box, the proposals, then the two folds of cash boxes`);
    const total = (await p.getByTestId("dist-answer-total").innerText()).trim();
    check(/^\(?-?\$[\d.,]+[MK]?\)?$/.test(total) && /Distributable cash · \d{4} Q[1-4]/i.test(await ans.innerText()) && /Proposed .* to LPs, .* to the GP/.test(await ans.innerText()), `${name}: the answer is the distributable cash for the quarter and how the proposed amount splits (${total})`);
    const st = p.getByTestId("dist-answer-cash"), status = await st.getAttribute("data-status"), stText = (await st.innerText()).trim();
    check((status === "good" && stText === "All cash balances entered") || (status === "warn" && /^\d+ cash balances? projected$/.test(stText)), `${name}: it says whether the cash balances are entered or projected (${stText})`);
    const tileText = await tiles.locator("> div").evaluateAll((ds) => ds.map((d) => d.querySelector("p").textContent));
    check(tileText.join(", ") === "From the assets, Fund cash available, Sub line repayment, Yield to LPs", `${name}: four figures under it (${tileText.join(", ")})`);
    const tv = await tiles.locator("> div").evaluateAll((ds) => ds.map((d) => d.querySelectorAll("p")[1].textContent));
    check(Math.abs(num(tv[0]) + num(tv[1]) + num(tv[2]) - num(total)) <= 2, `${name}: the assets' cash, plus the fund's, less the sub line repayment, is the answer (${tv[0]} + ${tv[1]} + ${tv[2]} = ${total})`);
    check(/Propose a distribution/.test(await box.innerText()) && (await box.innerText()).includes(`of ${total} distributable`) && Math.abs(num(await p.getByTestId("dist-amount").innerText()) - num(total)) <= 1, `${name}: the proposal box starts at the whole amount, and names the same total`);
    const ab = await ans.boundingBox();
    check(ab.y + ab.height < vp.height, `${name}: the answer is on the first screen, without scrolling`);
    // The folds.
    const openA = await fa.evaluate((d) => d.open), sumA = (await p.getByTestId("dist-fold-assets-summary").innerText()).trim(), sumF = (await p.getByTestId("dist-fold-fund-summary").innerText()).trim();
    check(/^\d+ assets? · .* entered, .* projected · .* distributable$/.test(sumA) && openA === (status === "warn"), `${name}: the asset cash fold says what is in it, and is open only while a balance is projected ("${sumA}", ${openA ? "open" : "closed"})`);
    check(/^Fund cash available .* · sub line repayment /.test(sumF) && !(await ff.evaluate((d) => d.open)), `${name}: the fund cash fold starts closed ("${sumF}")`);
    if (!openA) { await fa.locator("summary").click(); await p.waitForTimeout(300); }
    const rows = p.getByTestId("dist-asset-row"), n = await rows.count();
    check(n > 0 && new RegExp(`^${n} assets?`).test(sumA) && await rows.first().isVisible(), `${name}: inside are the ${n} assets, as before`);
    await ff.locator("summary").click(); await p.waitForTimeout(300);
    check(await p.getByTestId("dist-fund").getByLabel("Fund cash").isVisible() && await p.getByTestId("dist-fund").getByLabel("Sub line rule").isVisible(), `${name}: Open shows the fund cash box and the sub line rule`);
    // A reserve typed in the fold changes the answer at the top.
    const r0 = rows.first().locator('td[data-card="Lender reserves"] input');
    await FX.onComputer(p, async () => { await r0.fill("1000"); await r0.blur(); await p.waitForTimeout(700); }); // typed on a computer: a phone views (1.3.3)
    const after = (await p.getByTestId("dist-answer-total").innerText()).trim();
    check(Math.abs((num(total) - num(after)) - 1000) <= 2, `${name}: $1,000 of reserves typed on an asset takes $1,000 off the answer (${total} to ${after})`);
    if (vp === PHONE) {
      const t = tiles.locator("> div"); const a = await t.nth(0).boundingBox(), c = await t.nth(1).boundingBox(), d = await t.nth(2).boundingBox();
      check(Math.abs(a.y - c.y) < 2 && d.y > a.y + 10, "on a phone the four figures sit two across");
      check(/card-list/.test(await p.getByTestId("dist-history-table").getAttribute("class")), "on a phone the distribution history is cards, not a table cut off at the side");
      check(await noSideScroll(p), "nothing runs off the side");
    }
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
