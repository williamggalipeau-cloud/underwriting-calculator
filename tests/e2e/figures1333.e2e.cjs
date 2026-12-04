// 1.3.3.3 Playwright (the user, 12/3: "In the stress testing card, the IRR doesn't change regardless of what risk
// factor adjustment I make. Why is that? Seems wrong."; "the called to date $ is not adding up to the commitments
// used"; "Rate cap should be SOFR Only"), on the sample firm: the chosen asset is listed once on Return Stress Testing
// and its factors move the Portfolio IRR; the line under Interest Rate Rise says what the IRR then does; the parts of
// "Commitments used incl. plans" add to it on the card. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const ST = j(FX.R + "/lib/stress.js"), C = j(FX.R + "/lib/calculations.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = "Model Fund I";

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner" } = {}) => {
  saved = null;
  // A pipeline candidate for Portfolio Impact: the sample fund's own first asset, not yet in a portfolio (no figure made up).
  const data = FX.workspaceData();
  const first = data.deals.find((d) => d.id === "sample-deal-1");
  data.deals.push({ id: "fx-candidate", inputs: { ...first.inputs, propertyName: `${first.inputs.propertyName} (candidate)`, fundName: "" } });
  // The sample fund's capital activity as the sample has it: each purchase drawn on the sub line for its equity, on its date.
  data.funds = { ...data.funds, [FUND]: { ...(data.funds?.[FUND] ?? {}), capitalActivity: data.deals.filter((d) => d.inputs.fundName === FUND && d.inputs.acquisitionDate).map((d, i) => ({ id: `fx-ca-${i}`, date: d.inputs.acquisitionDate, type: "draw", amount: Math.round(C.underwrite(d.inputs).debt.equityRequired), purpose: `acq:${d.id}`, notes: "" })) } };
  const ws = { id: "w1", name: "Test Capital Partners LLC", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); localStorage.setItem("baywise-phone-line", "seen"); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [], dialogs = [], say = { yes: true };
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { dialogs.push(d.message()); if (say.yes) d.accept(); else d.dismiss(); });
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4500);
  await FX.saveLoadUpgrade(p);
  await p.waitForTimeout(1500);
  return { p, errs, ctx, ws, dialogs, say };
};
const tab = async (p, name) => { await FX.showMenu(p); await FX.openTab(p, name); await p.waitForTimeout(1200); };
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(800); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const LABEL = { vacancyDelta: "Higher Unit Vacancy", rateDelta: "Interest Rate Rise" };
const row = (p, k) => p.locator("div", { has: p.locator(`> div.flex.items-center.gap-4:has-text("${LABEL[k]}")`) }).last();
const setFactor = async (p, k, v) => { await row(p, k).locator("input[type=number]").fill(String(v)); await p.waitForTimeout(500); };
const money = (t) => { const m = /(-?)\$([\d,.]+)\s*([KMB]?)/.exec(t.replace("−", "-")); return m ? (m[1] ? -1 : 1) * Number(m[2].replace(/,/g, "")) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[3]] ?? 1) : NaN; };

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, ctx, ws } = await open(b);
    await tab(p, "Return Stress Testing");
    const main = p.locator("main"), pick = main.locator("select[data-view]").first();
    const names = await pick.locator("option").allInnerTexts();
    const chosen = ws.data.deals.find((d) => d.id === (ws.data.activeDealId ?? "sample-deal-1")) ?? ws.data.deals[0];
    check(new Set(names).size === names.length && names.filter((n) => n === chosen.inputs.propertyName).length === 1, `each asset is in the page's list once (${names.length} entries, "${chosen.inputs.propertyName}" once)`);
    check((await pick.inputValue()) === chosen.id, `the page opens on the asset chosen at the top of the app, by its own id (${await pick.inputValue()})`);
    const tile = p.getByTestId("stress-tiles").getByTestId("stress-tile-value").nth(3), irr = p.getByTestId("stress-answer-irr");
    const p0 = (await tile.innerText()).trim(), a0 = (await irr.innerText()).trim();
    await setFactor(p, "vacancyDelta", 15);
    const p1 = (await tile.innerText()).trim(), a1 = (await irr.innerText()).trim();
    check(a1 !== a0, `+15 points of vacancy moves the asset's IRR (${a0} to ${a1})`);
    check(p1 !== p0, `and the Portfolio IRR, on the asset the page opens on (${p0} to ${p1})`);
    check((await p.getByTestId("stress-fold-portfolio-summary").innerText()).includes(`${p1} stressed`), "the portfolio fold says the same stressed figure");
    await p.getByTestId("stress-reset").click(); await p.waitForTimeout(500);
    check((await tile.innerText()).trim() === p0 && (await irr.innerText()).trim() === a0, "Reset puts both back");

    // Interest Rate Rise on each asset: the line under the factor says what the IRR does.
    let seenFull = 0, seenNone = 0, seenPart = 0;
    const num = (t) => Number(t.replace("%", "").replace("−", "-"));
    for (const d of ws.data.deals.filter((x) => x.inputs.fundName === FUND).slice(0, 6)) {
      await pick.selectOption(d.id); await p.waitForTimeout(700);
      const want = ST.rateRiseNote(d.inputs), note = p.getByTestId("rate-rise-note");
      const base = (await irr.innerText()).trim();
      await setFactor(p, "rateDelta", 150);
      const up = (await irr.innerText()).trim();
      const shown = (await note.count()) ? (await note.innerText()).trim() : null;
      check((want?.text ?? null) === shown, `${d.inputs.propertyName}: the line under Interest Rate Rise is the model's own (${shown ? shown.slice(0, 70) : "none"})`);
      if (want?.full) { seenFull++; check(up === base, `${d.inputs.propertyName}: capped every year, +150 bps leaves the IRR at ${base}`); }
      if (want && !want.full) { seenPart++; check(Math.abs(num(up) - num(base)) <= 0.1, `${d.inputs.propertyName}: the cap takes most of it, +150 bps moves the IRR by no more than 0.1 point (${base} to ${up}; a rise counts in year ${want.openYears.join(", ")})`); }
      if (!want) { seenNone++; check(up !== base, `${d.inputs.propertyName}: no cap in the way, +150 bps moves the IRR (${base} to ${up})`); }
      await p.getByTestId("stress-reset").click(); await p.waitForTimeout(300);
    }
    check(seenFull + seenPart === 6, `every sample loan is capped, and the page says so on each (${seenFull} in every year, ${seenPart} in some)`);
    check((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, "no side scroll");

    // ── Capital & dry powder: the parts add to the figure ──
    await tab(p, "Portfolio Return");
    await FX.openSub(p, "Capital"); await p.waitForTimeout(800);
    const parts = main.getByTestId("commitments-used-parts");
    check((await parts.count()) === 1, "the card lists the parts of Commitments used incl. plans");
    const rows = await parts.locator("[data-part]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-part"), e.textContent.trim()]));
    const total = money(await parts.locator("xpath=../preceding-sibling::p[1]").innerText());
    const sum = rows.reduce((s, [, t]) => s + money(t), 0);
    check(rows[0]?.[0] === "called" && rows.length >= 2 && Math.abs(sum - total) <= 0.1e6 * rows.length, `they add to the figure, to the rounding of the card (${rows.map(([, t]) => t).join(" ")} = ${total})`);
    check(rows.some(([id]) => id === "line"), "on the sample fund the purchases are on the sub line, and the card shows that amount");
    check(errs.length === 0, `no page errors (${errs.join(" | ").slice(0, 300)})`);
    await ctx.close();
  }
  // ── On a phone: the line shows and nothing is wider than the screen ──
  {
    const { p, errs, ctx } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Return Stress Testing");
    check((await p.getByTestId("rate-rise-note").count()) <= 1 && (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, "on a phone, Return Stress Testing: no side scroll");
    await tab(p, "Portfolio Return"); await FX.openSub(p, "Capital"); await p.waitForTimeout(600);
    check((await p.getByTestId("commitments-used-parts").count()) === 1 && (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, "on a phone, Portfolio Return: no side scroll");
    check(errs.length === 0, `no page errors on a phone (${errs.join(" | ").slice(0, 300)})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} failed` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
