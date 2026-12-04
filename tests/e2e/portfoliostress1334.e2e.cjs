// 1.3.3.4 Playwright (the user, 12/3: "all scenarios should be able to run on an asset and portfolio basis. Right now
// the system just allows asset level testing."; 12/4: "Yes to all six questions" on docs/mockups/stress_1334_*.png),
// on the sample firm: Return Stress Testing opens on the whole portfolio; a factor is the same move on every asset; a
// year is replayed from each asset's own market; the odds and the risk-adjusted return are the portfolio's; an asset
// carries the portfolio's stress and adds its own. Every figure is worked here by the app's own functions and compared
// with what the page shows. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const ST = j(FX.R + "/lib/stress.js"), C = j(FX.R + "/lib/calculations.js"), P = j(FX.R + "/lib/stressPortfolio.js"), SP = j(FX.R + "/lib/samplePortfolio.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = "Model Fund I";

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner" } = {}) => {
  saved = null;
  const data = FX.workspaceData();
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
const tab = async (p, name, opts) => { await FX.showMenu(p); await FX.openTab(p, name, opts); await p.waitForTimeout(1200); };
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(800); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const LABEL = { vacancyDelta: "Higher Unit Vacancy", rentEscDelta: "Lower Rent Increases", rateDelta: "Interest Rate Rise", exitCapDelta: "Exit Cap Rate Expansion", opexDelta: "Operating Expense Overrun", constructionDelta: "Construction / TI Overrun" };
const row = (p, k) => p.locator("div", { has: p.locator(`> div.flex.items-center.gap-4:has-text("${LABEL[k]}")`) }).last();
const setFactor = async (p, k, v) => { await row(p, k).locator("input[type=number]").fill(String(v)); await p.waitForTimeout(500); };

const pct = (v) => `${v.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
const oddsDone = async (p) => { for (let i = 0; i < 90; i++) { if ((await p.getByTestId("stress-answer-odds").getAttribute("data-status")) !== "working") return true; await p.waitForTimeout(1000); } return false; };
const Z = P.ZERO_FACTORS;

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, ctx, ws } = await open(b);
    // Independent of this page: the IRR that Portfolio Return itself shows, read off its screen first.
    await tab(p, "Portfolio Return"); await FX.openSub(p, "Returns"); await p.waitForTimeout(900);
    const returnPage = (await p.locator("main").innerText()).replace(/\s+/g, " ");
    await tab(p, "Return Stress Testing", { portfolio: true });
    // The portfolio's assets as the app holds them, worked here by the same functions (none of these figures is typed in).
    // (The test firm's portfolio is the nine sample assets and three saved ones; the sample fund's own figures, 34.0%
    // and the rest, are pinned in tests/node/portfoliostress1334.test.cjs.)
    const firm = sd(ws);
    const deals = [...firm.deals.filter((d) => d.inputs.fundName === FUND).map((d) => ({ ...d, ...SP.snapshotDeal(d.inputs, d.id) })), ...(firm.savedDeals ?? []).filter((d) => d.inputs.fundName === FUND)];
    const pick = p.getByTestId("stress-picker"), irr = p.getByTestId("stress-answer-irr"), label = p.getByTestId("stress-answer").locator("p").first();
    const rows = p.getByTestId("pf-asset-row");
    const shown = async () => rows.evaluateAll((els) => els.map((e) => [e.getAttribute("data-id"), e.querySelector('[data-testid="pf-asset-base"]').textContent.trim(), e.querySelector('[data-testid="pf-asset-irr"]').textContent.trim()]));

    // ── Choice 1: the page opens on the whole portfolio, the first line of its picker ──
    const opts = await pick.locator("option").allInnerTexts();
    check((await pick.inputValue()) === "portfolio" && opts[0] === `Whole portfolio · ${deals.length} assets`, `the page opens on "${opts[0]}", the first line of its picker`);
    check(new Set(opts).size === opts.length && opts.length === deals.length + 1, "each asset is listed once under it");
    const base = P.portfolioStress(deals);
    check(/PORTFOLIO IRR, BASE CASE/i.test(await label.innerText()) && (await irr.innerText()).trim() === pct(base.irr), `the answer is the portfolio's IRR with no factor moved (${await irr.innerText()} = ${pct(base.irr)})`);
    const plan = (await irr.innerText()).trim(), planN = Number(plan.replace("%", ""));
    check(/^\d+\.\d%$/.test(plan) && returnPage.includes(`Gross ${plan}`), `tied: the plan's IRR here is the Gross IRR that Portfolio Return shows on its own page (${plan})`);
    check(Math.abs(P.savedPortfolioIrr(deals) - base.irr) < 0.05, `the plan from the saved cash flows and from the assets underwritten again agree, so the first touch of a factor does not jump (${P.savedPortfolioIrr(deals).toFixed(2)}% and ${base.irr.toFixed(2)}%)`);
    // Every factor does something on its own, and in the right direction (read off the screen, not from the functions).
    for (const [k, v] of [["vacancyDelta", 3], ["rentEscDelta", 1], ["rateDelta", 100], ["exitCapDelta", 0.5], ["opexDelta", 5], ["constructionDelta", 10]]) {
      await setFactor(p, k, v);
      const line = (await p.getByTestId("stress-answer-line").innerText()).replace(/\s+/g, " ");
      const now = Number((await irr.innerText()).replace("%", ""));
      check(now <= planN && !/No factor is moved/.test(line) && (k === "rateDelta" || now < planN), `${LABEL[k]} +${v} alone moves the answer down (${plan} to ${now.toFixed(1)}%)`);
      if (k === "rateDelta") check(/of the \d+ loans/.test(await p.getByTestId("pf-rate-note").innerText()), "and a note says how many loans have a cap or swap, so a small move from rates is explained");
      await p.getByTestId("stress-reset").click(); await p.waitForTimeout(400);
    }
    let list = await shown();
    check(list.length === deals.length && list.every(([id, b0, s0], i) => id === deals[i].id && b0 === pct(base.rows[i].irr) && s0 === b0), "each asset is listed with its own IRR in the plan");
    check((await p.getByTestId("factor-odds").count()) === 0 && (await p.getByTestId("rate-rise-note").count()) === 0, "the factors show no single market's odds on the whole portfolio");

    // ── Choice 2: one move, on every asset ──
    const move = { ...Z, vacancyDelta: 3, rateDelta: 100, exitCapDelta: 0.5 };
    await setFactor(p, "vacancyDelta", 3); await setFactor(p, "rateDelta", 100);
    await p.locator("div", { has: p.locator('> div.flex.items-center.gap-4:has-text("Exit Cap Rate Expansion")') }).last().locator("input[type=number]").fill("0.5"); await p.waitForTimeout(600);
    const all = P.portfolioStress(deals, () => move);
    check(/PORTFOLIO IRR UNDER THIS STRESS/i.test(await label.innerText()) && (await irr.innerText()).trim() === pct(all.irr), `+3 vacancy, +100 bps, +0.50 exit cap: the portfolio IRR is ${await irr.innerText()} (worked here: ${pct(all.irr)})`);
    check((await p.getByTestId("stress-answer-line").innerText()).includes(`${pct(base.irr)} in the plan`), "the line under it gives the plan's IRR and the change");
    list = await shown();
    check(list.every(([, b0, s0], i) => b0 === pct(base.rows[i].irr) && s0 === pct(all.rows[i].irr)), "every asset takes the same move: each IRR is that asset's own under it");
    const tiles = await p.getByTestId("stress-tile").evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
    check(tiles.length === 2 && tiles[0].includes("Lowest asset IRR") && tiles[0].includes(pct(all.lowestIrr.irr)) && tiles[0].includes(all.lowestIrr.name) && tiles[1].includes("Lowest DSCR") && tiles[1].includes(`${all.lowestDscr.dscr.toFixed(2)}x`) && tiles[1].includes(all.lowestDscr.name), `the tiles are the lowest asset IRR and the lowest DSCR, with whose they are (${tiles.join(" | ")})`);
    check((await p.getByTestId("stress-fold-portfolio-summary").innerText()).includes(`${pct(all.irr)} stressed`), "the Portfolio impact fold says the same stressed figure");

    // ── Choice 4: the odds, and the return for the risk, for the portfolio ──
    check(await oddsDone(p), "the odds are worked out (a thousand simulated years)");
    const chip = (await p.getByTestId("stress-answer-odds").innerText()).trim();
    const inN = Number(/1 year in (\d+)/.exec(chip)?.[1]);
    check(/^(Plausible|Unlikely): /.test(chip) && inN >= 2 && inN <= 20, `the answer carries the odds of a portfolio return this bad: a bad year, not a freak one (about 1 in 4 on the sample fund; "${chip}" on the test firm)`);
    await FX.openFolds(p, "stress-folds"); await p.waitForTimeout(500);
    const fig = (await p.getByTestId("odds-return-figure").innerText()).trim();
    check(chip.toLowerCase().endsWith(fig.toLowerCase()) && (await p.getByTestId("pf-odds").getByTestId("sim-result").count()) === 1 && /every market takes the same draw/.test(await p.getByTestId("pf-odds-note").innerText()), `the fold gives the same odds, the simulated years and how they were drawn ("${fig}")`);
    check((await p.getByTestId("stress-sigma").count()) === 0, "one market's standard deviations are not shown for the whole portfolio");
    const mean = (await p.getByTestId("ra-mean").innerText()).trim(), sharpe = (await p.getByTestId("ra-sharpe").innerText()).trim();
    check(Math.abs(Number(mean.replace("%", "")) - planN) < 8 && Number(sharpe) > 0 && Number(sharpe) < 10 && /The whole portfolio/.test(await p.getByTestId("stress-risk-adjusted").innerText()), `the risk-adjusted return is the portfolio's (expected IRR ${mean}, Sharpe ${sharpe})`);
    const meanBefore = mean;

    // ── Choice 5: an asset carries the portfolio's stress, and its own adds to it ──
    const third = deals[2];
    await rows.nth(2).click(); await p.waitForTimeout(900);
    check((await pick.inputValue()) === third.id, `pressing an asset in the list opens it (${third.inputs.propertyName})`);
    const strip = p.getByTestId("pf-carried");
    check((await strip.innerText()).includes("vacancy +3.0 pts, rate +100 bp, exit cap +0.50 pts"), `a strip says what it carries from the whole portfolio ("${(await strip.innerText()).replace(/\s+/g, " ").slice(0, 90)}")`);
    const u = (f) => C.underwrite(ST.applyStress(third.inputs, f)).returns.irr;
    check((await irr.innerText()).trim() === pct(u(move)), `its IRR is under the portfolio's stress (${await irr.innerText()})`);
    check((await row(p, "vacancyDelta").locator("input[type=number]").inputValue()) === "0", "its own sliders start at 0");
    await setFactor(p, "vacancyDelta", 2);
    const sum = P.addFactors(move, { ...Z, vacancyDelta: 2 });
    check((await irr.innerText()).trim() === pct(u(sum)), `+2 points of its own vacancy adds to the portfolio's +3 (${await irr.innerText()}, the asset under +5)`);
    check(/\+3\.0 pts from the whole portfolio, \+5\.0 pts in total/.test(await row(p, "vacancyDelta").innerText()), "the factor says how much is the portfolio's and the total");
    // Reset all on an asset clears its own stress and keeps what it carries from the whole portfolio.
    await p.getByTestId("stress-reset-all").click(); await p.waitForTimeout(700);
    check((await irr.innerText()).trim() === pct(u(move)) && (await strip.count()) === 1, "Reset all on an asset clears its own stress and keeps the whole portfolio's");
    await setFactor(p, "vacancyDelta", 2);
    await p.getByTestId("pf-carried-change").click(); await p.waitForTimeout(900);
    const withOwn = P.portfolioStress(deals, (d) => (d.id === third.id ? sum : move));
    check((await pick.inputValue()) === "portfolio" && (await irr.innerText()).trim() === pct(withOwn.irr), `back on the whole portfolio, its IRR counts that asset's own stress (${await irr.innerText()})`);
    check((await rows.nth(2).getByTestId("pf-own").count()) === 1 && (await p.getByTestId("pf-own").count()) === 1, "and the asset is marked \"own stress\" in the list, alone");

    // ── Reset, and Reset all ──
    await p.getByTestId("stress-reset").click(); await p.waitForTimeout(700);
    const onlyOwn = P.portfolioStress(deals, (d) => (d.id === third.id ? { ...Z, vacancyDelta: 2 } : Z));
    check((await irr.innerText()).trim() === pct(onlyOwn.irr) && (await p.getByTestId("pf-own").count()) === 1 && (await p.getByTestId("stress-reset").isDisabled()), "Reset puts the portfolio's factors back to 0 and keeps the asset's own stress");
    await p.getByTestId("stress-reset-all").click(); await p.waitForTimeout(700);
    check((await irr.innerText()).trim() === pct(base.irr) && (await p.getByTestId("pf-own").count()) === 0 && /No factor is moved/.test(await p.getByTestId("stress-answer-line").innerText()), "Reset all also clears every asset's own stress: the base case again");

    // ── Choice 3: a year replayed, each asset from its own market ──
    await p.getByTestId("replay-2009").click(); await p.waitForTimeout(900);
    const res = p.getByTestId("replay-result");
    check(/PORTFOLIO IRR IN A REPLAY OF 2009/i.test(await label.innerText()) && (await p.getByTestId("replay-2009").getAttribute("aria-pressed")) === "true", "replaying 2009 names the year in the answer");
    check((await res.getByTestId("replay-row").count()) === 6 && /2009, as it happened in each asset's market/.test(await res.innerText()), "the replay lists the six factors as they moved across the assets' markets");
    const replayed = (await irr.innerText()).trim();
    check(replayed === pct(P.portfolioStress(deals, (d) => P.portfolioReplay(deals, firm.market ?? firm.comps?.market ?? null, 2009).byId[d.id]).irr) && Number(replayed.replace("%", "")) < planN - 5, `a replay of 2009 is a hard year: well below the plan, and the figure worked here (${replayed})`);
    list = await shown();
    check(replayed !== pct(base.irr) && list.some(([, b0, s0]) => b0 !== s0), `the replay moves the portfolio's IRR and the assets' (${pct(base.irr)} to ${replayed})`);
    await rows.first().click(); await p.waitForTimeout(800);
    check(/a replay of 2009/.test(await p.getByTestId("pf-carried").innerText()), "an asset opened from it says it carries a replay of 2009");
    await pick.selectOption("portfolio"); await p.waitForTimeout(600);
    await setFactor(p, "opexDelta", 5);
    check((await p.getByTestId("replay-2009").getAttribute("aria-pressed")) !== "true" && (await res.count()) === 0 && /UNDER THIS STRESS/i.test(await label.innerText()), "moving a factor by hand ends the replay");
    await p.getByTestId("stress-reset-all").click(); await p.waitForTimeout(500);
    // Portfolio +3 and own +2 reads the same as the asset at +5 on its own (two routes to one figure, off the screen).
    await setFactor(p, "vacancyDelta", 3); await rows.nth(2).click(); await p.waitForTimeout(800); await setFactor(p, "vacancyDelta", 2);
    const viaBoth = (await irr.innerText()).trim();
    await pick.selectOption("portfolio"); await p.waitForTimeout(600); await p.getByTestId("stress-reset-all").click(); await p.waitForTimeout(600);
    await rows.nth(2).click(); await p.waitForTimeout(800); await setFactor(p, "vacancyDelta", 5);
    check((await irr.innerText()).trim() === viaBoth && (await p.getByTestId("pf-carried").count()) === 0, `portfolio +3 with own +2 is the asset at +5 alone (${viaBoth})`);
    await p.getByTestId("stress-reset-all").click(); await p.waitForTimeout(400); await pick.selectOption("portfolio"); await p.waitForTimeout(600);
    check(await oddsDone(p), "settled");
    check((await p.getByTestId("ra-mean").innerText()).trim() === meanBefore, "the portfolio's risk-adjusted return does not move with the stress");
    check(await noSideScroll(p), "no side scroll");
    check(errs.length === 0, `no page errors (${errs.join(" | ").slice(0, 300)})`);
    await ctx.close();
  }
  // ── On a phone: view, and replay a year ──
  {
    const { p, errs, ctx } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Return Stress Testing", { portfolio: true });
    const pick = p.getByTestId("stress-picker"), irr = p.getByTestId("stress-answer-irr");
    check((await pick.inputValue()) === "portfolio" && await pick.isEnabled(), "on a phone the page opens on the whole portfolio and the picker works");
    const a0 = (await irr.innerText()).trim();
    await p.getByTestId("replay-2009").click(); await p.waitForTimeout(900);
    check((await irr.innerText()).trim() !== a0 && await p.getByTestId("pf-assets").isVisible(), `on a phone a year can be replayed on the whole portfolio (${a0} to ${await irr.innerText()})`);
    check(await noSideScroll(p), "on a phone, the replay: no side scroll");
    const sr = p.getByTestId("stress-reset");
    check(await sr.isVisible() && !(await sr.isDisabled()), "on a phone Reset is shown after the replay");
    await p.getByTestId("pf-asset-row").first().click(); await p.waitForTimeout(800);
    check((await pick.inputValue()) !== "portfolio" && await p.getByTestId("pf-carried").isVisible() && await noSideScroll(p), "on a phone an asset opens from the list with the strip, no side scroll");
    await FX.openFolds(p, "stress-folds"); await p.waitForTimeout(400);
    check(await noSideScroll(p), "on a phone, the folds open: no side scroll");
    check(errs.length === 0, `no page errors on a phone (${errs.join(" | ").slice(0, 300)})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} failed` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
