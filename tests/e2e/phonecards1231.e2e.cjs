// 1.2.31, design step 2, last part: on a phone, no list drawn as cards has an empty card, a cell that runs past its
// card, or a page wider than the screen. Every tab is opened. Supabase is mocked.
const path = require("path");
const jiti = require(path.resolve(__dirname, "..", "..", "node_modules", "jiti"))(__filename, { alias: { "@": path.resolve(__dirname, "..", "..") } });
const { TAB_GROUPS } = jiti(path.resolve(__dirname, "..", "..", "lib", "tabs.js"));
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

  {
    const { p, errs, ctx } = await open(b, { viewport: PHONE, user });
    await FX.saveLoadUpgrade(p);
    const empty = [], past = [], wide = []; let lists = 0, cards = 0;
    const seen = new Set();
    for (const t of TAB_GROUPS.flatMap((g) => g.tabs.map((x) => x.label))) {
      if (seen.has(t)) continue; seen.add(t);
      await phoneTab(p, t); await p.waitForTimeout(700);
      const r = await p.evaluate(() => {
        const out = { lists: 0, cards: 0, empty: [], past: [] };
        for (const tb of document.querySelectorAll("main table.card-list")) {
          if (!tb.offsetParent) continue;
          out.lists++;
          const id = tb.getAttribute("data-testid") || "table";
          for (const tr of tb.querySelectorAll(":scope > tbody > tr, :scope > tfoot > tr")) {
            if (!tr.offsetParent && getComputedStyle(tr).display === "none") continue;
            out.cards++;
            const shown = [...tr.children].filter((c) => getComputedStyle(c).display !== "none");
            if (!shown.length || !tr.innerText.trim()) out.empty.push(id);
            const box = tr.getBoundingClientRect();
            if (tr.getAttribute("data-card-row") !== "plain" && shown.some((c) => c.getBoundingClientRect().right > box.right + 1 || c.scrollWidth > c.clientWidth + 2)) out.past.push(`${id}: ${shown.find((c) => c.getBoundingClientRect().right > box.right + 1 || c.scrollWidth > c.clientWidth + 2).getAttribute("data-card")}`);
          }
        }
        return out;
      });
      lists += r.lists; cards += r.cards;
      for (const e of new Set(r.empty)) empty.push(`${t} / ${e}`);
      for (const e of new Set(r.past)) past.push(`${t} / ${e}`);
      if (!(await noSideScroll(p))) wide.push(t);
    }
    check(lists >= 12 && cards >= 40, `the sample fixture shows lists as cards on a phone (${lists} lists, ${cards} cards over ${seen.size} tabs)`);
    check(empty.length === 0, `no card is empty (${empty.join("; ") || "none"})`);
    check(past.length === 0, `no figure runs past its card (${past.join("; ") || "none"})`);
    check(wide.length === 0, `no tab is wider than the screen (${wide.join(", ") || "none"})`);
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
