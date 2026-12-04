// 1.2.12 Playwright (user, 12/1): odds on the Return Stress Testing tab. Each factor that is moved shows the odds of a
// move that large or larger in a year, with the word for it (Plausible, Unlikely, Highly unlikely). The whole
// stress has two answers: a return this bad or worse (from the simulation, which now runs by itself), and the
// moves all together. Every figure is checked against the app's own function run here on the standard
// deviations the screen shows. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const S = j(FX.R + "/lib/stressSigma.js");
const SMK = j(FX.R + "/lib/sampleMarket.js");
const PH = j(FX.R + "/lib/publicHistory.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const LABEL = { vacancyDelta: "Higher Unit Vacancy", rentEscDelta: "Lower Rent Increases", rateDelta: "Interest Rate Rise", exitCapDelta: "Exit Cap Rate Expansion", opexDelta: "Operating Expense Overrun", constructionDelta: "Construction / TI Overrun" };

const open = async (b, viewport = { width: 1280, height: 900 }) => {
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  // The sample submarkets and their eight quarters, tagged to the sample assets, as the sample portfolio has them.
  const mk = SMK.sampleMarket(data.deals, { todayISO: "2026-11-27" });
  data.comps = { ...data.comps, market: { submarkets: mk.submarkets, stats: mk.stats, mapping: null } };
  data.deals = data.deals.map((d) => (mk.tags[d.id] ? { ...d, inputs: { ...d.inputs, submarketId: mk.tags[d.id] } } : d));
  const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  await FX.openTab(p, "Return Stress Testing");
  await FX.openFolds(p, "stress-folds"); // 1.2.35: the odds, the risk-adjusted return and the portfolio are folds
  await p.waitForTimeout(1200);
  return { p, errs, ctx };
};
// A factor's row (the slider and box, with the odds line under them).
const row = (p, k) => p.locator("div", { has: p.locator(`> div.flex.items-center.gap-4:has-text("${LABEL[k]}")`) }).last();
const setFactor = async (p, k, v) => { await row(p, k).locator("input[type=number]").fill(String(v)); await p.waitForTimeout(350); };
const oddsOf = async (p, k) => (await row(p, k).getByTestId("factor-odds").innerText()).replace(/\s+/g, " ").trim();
// The standard deviations the screen is using, read off the screen.
const volsOf = async (p) => { const out = {}; for (const k of S.FACTORS) out[k] = Number(await p.getByTestId("stress-sigma").getByLabel(`${S.FACTOR_LABELS[k]} volatility`).inputValue()); return out; };
const sd = (s) => `${s.toFixed(1)} standard deviation${Math.abs(s - 1) < 0.05 ? "" : "s"}`;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, ctx } = await open(b);
    const zero = Object.fromEntries(S.FACTORS.map((k) => [k, 0]));
    const all = await p.getByTestId("factor-odds").allInnerTexts();
    check(all.length === 6 && all.every((t) => t.trim() === "Not moved") && /Move a factor to see the odds/.test(await p.getByTestId("odds-return").innerText()) && /Move a factor to see the odds/.test(await p.getByTestId("odds-joint").innerText()),
      "before anything is moved: six factors, each \"Not moved\", and no odds for the stress");
    const vol = await volsOf(p);
    check(S.FACTORS.every((k) => vol[k] > 0), `the screen's standard deviations are read (${S.FACTORS.map((k) => vol[k]).join(", ")})`);
    // 1.2.13: rent growth has a national public series below the firm's own history, so it is measured rather than the default.
    const natRent = PH.nationalFigure(null, "rentEscDelta");
    check(vol.vacancyDelta === 1.5 && vol.rentEscDelta === (natRent ? Math.round(natRent.sd * 100) / 100 : 2) && (await p.getByTestId("vol-row").filter({ hasText: "too flat to measure from" }).count()) >= 1,
      "the sample submarket's flat history is set aside: vacancy keeps 1.5 points and the table says why; rent growth falls to the next rung of the ladder");

    // One factor.
    await setFactor(p, "vacancyDelta", 3);
    const f1 = { ...zero, vacancyDelta: 3 }, o1 = S.factorOdds(f1, vol).vacancyDelta;
    const want1 = `${sd(o1.sigma)} · ${S.oddsText(o1.prob)} ${o1.band.label}`;
    check((await oddsOf(p, "vacancyDelta")) === want1, `vacancy +3 points shows its standard deviations, odds and word (${want1})`);
    const j1 = (await p.getByTestId("odds-joint").innerText()).replace(/\s+/g, " ");
    check(/This one move, this large or larger/.test(j1) && (await p.getByTestId("odds-joint-figure").innerText()).trim() === cap(S.oddsText(o1.prob)) && j1.includes(o1.band.label), "one move: the stress's odds are that move's own");

    // The return's odds appear by themselves, with no button pressed.
    await p.waitForSelector("[data-testid=odds-return-figure]", { timeout: 20000 });
    const ret = (await p.getByTestId("odds-return").innerText()).replace(/\s+/g, " ");
    const fig = (await p.getByTestId("odds-return-figure").innerText()).trim();
    check(/^(About 1 year in [\d,]+(, or more often)?|Rarer than 1 year in [\d,]+)$/.test(fig) && /(Plausible|Unlikely|Highly unlikely)/.test(ret) && /IRR -?[\d.]+% against -?[\d.]+% in the plan/.test(ret), `the odds of a return this bad or worse are worked out by themselves (${fig})`);
    // The vacancy stress reaches this rent-roll asset's return (it did nothing before 1.2.12).
    const [, sIrr, bIrr] = /IRR (-?[\d.]+)% against (-?[\d.]+)% in the plan/.exec(ret) ?? [];
    check(Number(sIrr) < Number(bIrr) - 0.5, `vacancy +3 points lowers the return of an asset with a rent roll (${sIrr}% against ${bIrr}%)`);
    // The section's own How this works.
    const how = p.getByTestId("how-stressodds");
    await how.getByRole("button").click(); await p.waitForTimeout(200);
    const howTxt = await p.getByTestId("how-stressodds-body").innerText();
    check((await how.innerText()).includes("How likely a stress like this is in any one year.") && /about 1 year in 44/.test(howTxt) && /2,000 years are simulated/.test(howTxt) && /100,000 simulated years/.test(howTxt) && (await p.getByTestId("how-stressodds-body").locator("li").count()) === 8 && /For the whole portfolio: 1,000 years are simulated/.test(howTxt), "the section has a How this works link with its eight rules (1.3.3.4 added the whole portfolio's)");
    await how.getByRole("button").click();
    const head = (await p.getByTestId("sim-headline").innerText()).trim();
    const n = /1 year in (\d+)$/.exec(head)?.[1];
    check(/^Stressed IRR/.test(head) && (!n || Number(n) >= 100 || fig === `About 1 year in ${n}`), `and agree with the simulation line below (${head})`);

    // Two factors: the moves together, by the app's own function on the screen's figures.
    await setFactor(p, "rateDelta", 150);
    const f2 = { ...f1, rateDelta: 150 }, jo = S.jointOdds(f2, vol), o2 = S.factorOdds(f2, vol).rateDelta;
    check((await oddsOf(p, "rateDelta")) === `${sd(o2.sigma)} · ${S.oddsText(o2.prob)} ${o2.band.label}`, `rates +150 bp shows its own odds (${S.oddsText(o2.prob)}, ${o2.band.label})`);
    const j2 = (await p.getByTestId("odds-joint").innerText()).replace(/\s+/g, " ");
    check(/These 2 moves all together, each this large or larger/.test(j2) && (await p.getByTestId("odds-joint-figure").innerText()).trim() === cap(S.oddsText(jo.prob, { draws: jo.draws })) && j2.includes(jo.band.label) && jo.prob < o1.prob && jo.prob < o2.prob,
      `two moves together are rarer than either alone, and the figure is the app's own (${S.oddsText(jo.prob)}, ${jo.band.label})`);
    // While the new stress is being worked out, the old return's odds are not shown as if they were its own.
    await p.waitForSelector("[data-testid=odds-return-figure]", { timeout: 20000 });
    const fig2 = (await p.getByTestId("odds-return-figure").innerText()).trim();
    check(/^(About|Rarer)/.test(fig2), `the return's odds follow the new stress (${fig2})`);

    // A standard deviation the person edits changes the odds.
    await p.getByTestId("stress-sigma").getByLabel("Interest rate volatility").fill("75");
    await p.waitForTimeout(400);
    const o3 = S.factorOdds(f2, { ...vol, rateDelta: 75 }).rateDelta;
    check((await oddsOf(p, "rateDelta")) === `${sd(2)} · about 1 year in 44 Unlikely` && o3.sigma === 2, "with the rate's standard deviation edited to 75 bp, +150 bp reads 2.0 standard deviations, about 1 year in 44, Unlikely");
    await setFactor(p, "rateDelta", 175);
    check(/Highly unlikely/.test(await oddsOf(p, "rateDelta")), "one step further is over 2 standard deviations: Highly unlikely");
    check(/does not mean "cannot happen"/.test(await p.getByTestId("odds-note").innerText()) && /= \d\.\dσ/.test(await row(p, "rateDelta").innerText()) && /All shocks together: \d\.\dσ from the base case/.test(await p.getByTestId("combined-sigma").innerText()),
      "the caution is on the screen, and the standard deviation labels the tab had are still there");

    // Reset: one button at the top of the factors (user, 12/1: "Just name it Reset"), always there.
    const reset = p.getByTestId("stress-reset");
    const box = await reset.boundingBox(), first = await row(p, "vacancyDelta").boundingBox();
    check((await reset.innerText()).trim() === "Reset" && (await reset.isEnabled()) && box.y < first.y && (await p.getByRole("button", { name: /^Reset$/ }).count()) === 1 && (await p.getByRole("button", { name: /^Reset all$/ }).count()) === 1, "a Reset button sits at the top of the factors, above the first one (1.2.20: with Reset all beside it, as the user asked)");
    await reset.click();
    await p.waitForTimeout(400);
    const boxes = await p.locator("div.flex.items-center.gap-4 input[type=number]").evaluateAll((els) => els.map((e) => e.value));
    check(boxes.length === 6 && boxes.every((v) => Number(v) === 0) && (await p.getByTestId("factor-odds").allInnerTexts()).every((t) => t.trim() === "Not moved") && (await p.getByTestId("odds-return-figure").count()) === 0 && (await reset.isDisabled()), "pressed, every factor is back at 0, the odds are gone, and the button rests until a factor is moved again");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }
  {
    const { p, errs, ctx } = await open(b, { width: 390, height: 844 });
    // 1.3.3, the phone rule: scenarios are set on a computer; a phone shows the result.
    await FX.onComputer(p, async () => { await setFactor(p, "vacancyDelta", 3); await setFactor(p, "exitCapDelta", 0.5); });
    await p.waitForSelector("[data-testid=odds-return-figure]", { timeout: 20000 });
    const box = await row(p, "vacancyDelta").getByTestId("factor-odds").boundingBox();
    const cards = await p.getByTestId("scenario-odds").locator("> div").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.right), Math.round(r.top)]));
    check((await noSideScroll(p)) && box.x >= 0 && box.x + box.width <= 390 && cards.length === 2 && cards.every((c) => c[0] >= 0 && c[1] <= 390) && cards[1][2] > cards[0][2], `on a phone the odds fit under each factor and the two answers stack, with no sideways scroll (${JSON.stringify(box)} ${JSON.stringify(cards)} ${await p.evaluate(() => document.documentElement.scrollWidth)})`);
    check(/about 1 year in \d+/.test(await oddsOf(p, "vacancyDelta")) && /These 2 moves all together/.test(await p.getByTestId("odds-joint").innerText()), "with the same figures");
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
