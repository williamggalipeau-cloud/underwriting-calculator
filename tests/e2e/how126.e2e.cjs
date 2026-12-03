// 1.2.6 Playwright (user, 11/30): the "How this works" link on the Underwriter, Portfolio Impact, Distribution
// Analysis, Return Stress Testing, Sell/Hold Analysis and the four Finance tabs. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
// A pipeline deal with an underwriting, so the Underwriter has a deal to show (it shows its model once a deal is picked).
{
  const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
  const Q = j(FX.R + "/lib/quickUnderwrite.js"), PL = j(FX.R + "/lib/pipeline.js"), { DEFAULT_INPUTS } = j(FX.R + "/lib/defaultInputs.js");
  const TODAY = new Date().toISOString().slice(0, 10);
  const rows = j(FX.R + "/lib/samplePipeline.js").samplePipelineDeals(TODAY);
  const row = rows.find((r) => r.id === "sample-pl-2");
  const quick = { ...Q.QUICK_DEFAULTS, ...PL.toQuickInputs(row), acquisitionDate: row.expectedClose };
  const uw = { id: "sample-uw-sample-pl-2", linked: true, pipelineId: row.id, quick, inputs: Q.toMainInputs(quick, { ...DEFAULT_INPUTS, propertyName: row.name, address: row.address, city: row.city, state: row.state, squareFootage: row.sf, fundName: "", units: [] }) };
  data.deals.push(uw);
  data.pipeline = { mappings: {}, deals: rows.map((r) => (r.id === row.id ? { ...r, underwritings: [{ fund: "Model Fund I", dealId: uw.id, at: TODAY }] } : r)) };
}
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const open = async (b, viewport, role = "owner") => {
  const ctx = await b.newContext({ viewport });
  // try: the map on Photos and map is a frame of another site, where this script may not use storage
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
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
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx };
};
const shown = (loc) => loc.first().isVisible().catch(() => false);
const selected = (p, id) => p.getByTestId(id).getByRole("tab", { selected: true }).innerText();
const pageWidth = (p) => p.evaluate(() => document.documentElement.scrollWidth);
// On a phone the tabs are in the ☰ menu.
const phoneTab = async (p, name) => {
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  await FX.openTab(p, name);
  await p.waitForTimeout(500);
};

const HW = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } })(FX.R + "/lib/howItWorks.js");
// tab name on the bar → the note's test id (the two Finance tabs that had the link before keep their own).
const TABS = [["Portfolio Impact", "how-impact", "impact"], ["Distribution Analysis", "how-distributions", "distributions"], ["Return Stress Testing", "how-stress", "stress"], ["Sell/Hold Analysis", "how-sellhold", "sellhold"],
  ["GP Economics", "how-gpecon", "gpecon"], ["GP Partners", "gpp-info", null], ["Operator Economics", "how-sponsorecon", "sponsorecon"], ["Total Economics", "fe-info", null],
  ["Underwriter", "how-quick", "quick"]]; // last: picking its pipeline deal makes that deal the one the asset tabs show

const pickDeal = async (p) => {
  const picker = p.locator("main").getByLabel("Pipeline Deal");
  await picker.selectOption({ label: (await picker.locator("option").allInnerTexts()).find((t) => t.includes("Canyon Flex")) });
  await p.waitForTimeout(700);
};

(async () => {
  const b = await chromium.launch();
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  for (const [name, id, key] of TABS) {
    await FX.openTab(p, name);
    await p.waitForTimeout(700);
    if (name === "Underwriter") await pickDeal(p);
    const note = main.getByTestId(id);
    if (!(await shown(note))) { check(name === "Total Economics", `${name}: the note is shown${name === "Total Economics" ? " (the tab needs a firm that is both GP and operator; not in this fixture)" : ""}`); continue; }
    const link = note.getByRole("button", { name: /How this works/ });
    check(await shown(link), `${name}: the "How this works" link is under the heading`);
    await link.click();
    const body = main.getByTestId(`${id}-body`);
    const text = (await body.innerText().catch(() => "")).replace(/\s+/g, " ");
    if (key) check(HW.HOW_IT_WORKS[key].points.every((pt) => text.includes(pt.replace(/\s+/g, " "))) && (await note.innerText()).includes(HW.HOW_IT_WORKS[key].short), `${name}: it opens the tab's note, every line of it (${HW.HOW_IT_WORKS[key].points.length})`);
    else check(text.length > 40, `${name}: it opens the tab's note`);
    await note.getByRole("button", { name: /Hide/ }).click();
    check(!(await shown(body)), `${name}: Hide closes it`);
  }
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── Phone: the open note fits the screen ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }));
  const m2 = p.locator("main");
  for (const [name, id] of TABS.filter(([, , k]) => k)) {
    await phoneTab(p, name);
    if (name === "Underwriter") await pickDeal(p);
    const note = m2.getByTestId(id);
    if (!(await shown(note))) { check(false, `phone: ${name} shows its note`); continue; }
    await note.getByRole("button", { name: /How this works/ }).click();
    check((await pageWidth(p)) <= 390 && (await shown(m2.getByTestId(`${id}-body`))), `phone: ${name}'s note opens and fits (${await pageWidth(p)})`);
  }
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
