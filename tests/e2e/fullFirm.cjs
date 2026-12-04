// 1.3.3.5, the testing overhaul. The sample firm as a person sees it: every sample record the automatic load adds
// (documents, leases, plans, reports, workflows, market data), not the cut-down fixture most suites open, which
// leaves the load switched off. The pages are then walked on what the load really saved.
//
//   const FF = require("./fullFirm.cjs");
//   const b = await chromium.launch();
//   const firm = await FF.open(b, { width: 1280 });          // waits for the load to finish
//   firm.p  the page    firm.errs  page errors    firm.ws.data  the firm as saved    firm.docs / firm.leases  the files
//   const again = await FF.open(b, { width: 390, state: firm.state });   // the same firm again, already loaded
//
// `data` replaces the firm (tests/e2e/awkward1335.e2e.cjs opens an awkward one, with the load left off).
// Fictional data only; Supabase is stood in for by tests/e2e/mockFirm.cjs.
const FX = require("./fixture.cjs");
const { mockFirm } = require("./mockFirm.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });

const session = () => {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 36000, aud: "authenticated" })}.sig`;
  return { access_token: jwt, token_type: "bearer", expires_in: 36000, expires_at: now + 36000, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
};

// The firm before "Load Model Fund I" is pressed: the fixture, with the sample pipeline a new firm starts with.
function freshData() {
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  data.pipeline = { mappings: {}, deals: j(FX.R + "/lib/samplePipeline.js").samplePipelineDeals(new Date().toISOString().slice(0, 10)) };
  return data;
}

async function open(browser, { width = 1280, height = 900, data = null, state = null, load = true, role = "owner", name = "Test Capital Partners LLC" } = {}) {
  const sess = session();
  const st = state ?? { ws: { id: "w1", name, version: 1, data: data ?? freshData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" }, docs: [], leases: [], files: new Map(), loaded: false };
  const { ws, docs, leases, files } = st;
  // The firm is loaded the way a person loads theirs: Setup -> Firm -> Sample data -> "Load Model Fund I", then
  // "Load test scenario". Only those buttons add the market data, plans, prospects, marks and photos; the automatic
  // load then tops the firm up, as it does on the next visit.
  if (load && !st.loaded && !st.pressed && !data) {
    const first = await open(browser, { width: 1280, height: 900, state: st, load: false, role, name });
    const press = async (re) => {
      await FX.openSetup(first.p); await FX.setupTab(first.p, "firm");
      const sm = first.p.getByTestId("sample-data-menu");
      await sm.getByRole("button", { name: /Sample data/ }).click(); await first.p.waitForTimeout(200);
      await sm.getByRole("menuitem", { name: re }).click();
    };
    await press(/^Load Model Fund I/);
    for (let i = 0; i < 360 && !first.alerts.some((a) => /Model Fund I loaded/.test(a)); i++) await first.p.waitForTimeout(500);
    await first.p.waitForTimeout(2000); await FX.saveLoadUpgrade(first.p);
    await press(/^Load test scenario/);
    await first.p.waitForTimeout(5000); await FX.saveLoadUpgrade(first.p); await first.p.waitForTimeout(1500);
    st.pressed = first.alerts.some((a) => /Model Fund I loaded/.test(a));
    st.pressErrs = first.errs;
    await first.ctx.close();
  }
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  await ctx.addInitScript(([v, sync]) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; if (sync) window.__baywiseSampleSync = true; } catch { /* a frame of another site */ } }, [JSON.stringify(sess), load && !st.loaded]);
  const DB = mockFirm(ws, {});
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url(); const acc = req.headers()["accept"] || "";
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    const one = (x) => (acc.includes("vnd.pgrst.object") ? JSON.stringify(x) : JSON.stringify([x]));
    const idOf = () => decodeURIComponent(u).match(/[?&]id=eq\.([^&]+)/)?.[1];
    const table = (rows) => {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; rows.push(row); return one(row); }
      if (req.method() === "DELETE") { const i = rows.findIndex((d) => d.id === idOf()); if (i >= 0) rows.splice(i, 1); return "[]"; }
      if (req.method() === "PATCH") { const row = rows.find((d) => d.id === idOf()); if (row) Object.assign(row, JSON.parse(req.postData())); return row ? one(row) : "[]"; }
      return JSON.stringify(rows);
    };
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_deal_abstract")) { const b = JSON.parse(req.postData()); const row = docs.find((d) => d.id === b.doc); if (row) { row.abstract = b.abstract; row.status = "abstracted"; } body = '"abstracted"'; }
    else if (u.includes("/rpc/save_lease_abstract")) { const b = JSON.parse(req.postData()); const row = leases.find((d) => d.id === (b.lease ?? b.doc)); if (row) { row.abstract = b.abstract; row.status = "abstracted"; } body = '"abstracted"'; }
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
    else if (u.includes("/storage/v1/object/sign/")) { const path = decodeURIComponent(u.split("/storage/v1/object/sign/")[1].split("?")[0]); body = JSON.stringify({ signedURL: `/object/held/${encodeURI(path)}?token=t` }); }
    else if (u.includes("/storage/v1/object/held/") || (u.includes("/storage/v1/object/") && req.method() === "GET")) {
      const path = decodeURIComponent(u.split(/\/storage\/v1\/object\/(?:held\/|authenticated\/|public\/)?/)[1].split("?")[0]);
      const f = files.get(path);
      return r.fulfill(f ? { status: 200, contentType: f.type, body: f.body } : { status: 404, contentType: "application/json", body: '{"error":"not found"}' });
    }
    else if (u.includes("/storage/v1/object/")) {
      if (req.method() === "POST" || req.method() === "PUT") { const path = decodeURIComponent(u.split("/storage/v1/object/")[1].split("?")[0]); files.set(path, { type: req.headers()["content-type"] || "application/pdf", body: req.postDataBuffer() ?? Buffer.alloc(0) }); }
      body = JSON.stringify({ Key: "x" });
    }
    else if (u.includes("/deal_documents")) body = table(docs);
    else if (u.includes("/lease_documents")) body = table(leases);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [], logs = [], alerts = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") logs.push(m.text()); });
  p.on("dialog", (d) => { alerts.push(d.message()); d.accept().catch(() => {}); });
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  await FX.saveLoadUpgrade(p);
  let notice = "";
  if (load && !st.loaded) {
    // The load runs by itself; nothing is clicked. It says so when it is done.
    const done = () => p.getByText(/sample data updated:/).first();
    for (let i = 0; i < 240 && !(await done().isVisible().catch(() => false)); i++) await p.waitForTimeout(500);
    notice = (await done().locator("xpath=..").innerText().catch(() => "")) || "";
    await p.waitForTimeout(1500);
    await FX.saveLoadUpgrade(p);
    st.loaded = !!notice;
  }
  return { p, ctx, DB, ws, docs, leases, files, errs, logs, alerts, notice, state: st };
}

// Every page of lib/tabs.js, in menu order, with its function: [{ area, id, label }].
const pages = () => j(FX.R + "/lib/tabs.js").TAB_GROUPS.filter((g) => g.tabs.length).flatMap((g) => g.tabs.map((t) => ({ area: g.label, id: t.id, label: t.label })));

// Open a page of a function by its name in the menu. Two pages share a name (IC Memos, Closing Calendar), so the
// function is given too.
async function goto(p, area, label, opts = {}) {
  await FX.saveLoadUpgrade(p);
  // The portfolio is chosen at the top first ("" for All portfolios), as a person would.
  if (opts.portfolio !== undefined) { const w = p.getByTestId("working-on"); if ((await w.inputValue()) !== opts.portfolio) { await w.selectOption(opts.portfolio); await p.waitForTimeout(400); } }
  await FX.showMenu(p);
  const btn = p.getByTestId("function-area").filter({ hasText: area }).first();
  if ((await btn.getAttribute("aria-expanded")) !== "true") { await btn.locator("xpath=following-sibling::button[@data-testid='function-fold']").click(); await p.waitForTimeout(150); }
  const re = new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(\\s*\\d+)?$`);
  await p.getByRole("group", { name: area }).getByRole("button", { name: re }).first().click();
  await p.waitForTimeout(300);
  if (opts.choose === false) return;
  const ask = p.getByTestId("choose-portfolio");
  if (await ask.count()) {
    const mine = ask.getByTestId("choose-portfolio-option").filter({ hasText: opts.portfolio ?? "Model Fund I" });
    await ((await mine.count()) ? mine.first() : ask.getByTestId("choose-portfolio-option").first()).click();
    await p.waitForTimeout(400);
  }
  const which = p.getByTestId("choose-asset");
  if (await which.count()) {
    const opt = which.getByTestId("choose-asset-option");
    const mine = opts.asset ? opt.filter({ hasText: opts.asset }) : which.locator('[data-testid="choose-asset-option"][data-current="true"]');
    await ((await mine.count()) ? mine.first() : opt.first()).click();
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(opts.wait ?? 500);
}

// What no page may show a person, whatever the data: a figure that could not be worked printed as code, or a record's
// internal name. Returns { bad: [the words around each], over: px wider than the screen, len: characters of text,
// asks: the page is asking for a portfolio or an asset }.
const BAD_TEXT = String.raw`\bNaN\b|\bundefined\b|\bInfinity\b|∞|Invalid Date|\[object Object\]|\bnull\b|\$-|%%|\$\$|—%|\b(?:sample-(?:deal|jv|sma|pl)-\d+|test-active|deal-\d+)\b(?![\w.-])`;
async function scanPage(p) {
  return p.evaluate((src) => {
    const main = document.querySelector("main"), re = () => new RegExp(src, "g"), bad = [];
    const t = main.innerText; let m; const g = re();
    while ((m = g.exec(t))) bad.push(t.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\s+/g, " ").trim());
    for (const e of main.querySelectorAll("input:not([type=file]):not([type=hidden]), select, textarea")) { const v = e.tagName === "SELECT" ? (e.selectedOptions[0]?.textContent ?? "") : String(e.value ?? ""); if (re().test(v)) bad.push(`in the field "${e.getAttribute("aria-label") || e.name || e.id || ""}": ${v.slice(0, 60)}`); }
    for (const e of main.querySelectorAll("[title]")) { const v = e.getAttribute("title"); if (re().test(v)) bad.push(`in a hover note: ${v.slice(0, 80)}`); }
    // 1.3.3.5.2 (consistency): "1 assets", "1 loans": a count of one is written in the singular, anywhere on the screen
    // (the tab row is outside <main>; the walk found "1 assets" beside Portfolio Return on a one-asset portfolio).
    const one = /(^|[^0-9.,$])1 (assets|units|deals|leases|tenants|documents|offers|sales|portfolios|loans|comps|rows|items|months|years|quarters|days)(?![a-z])/gm;
    const all = document.body.innerText; let o;
    while ((o = one.exec(all))) bad.push(`a count of one in the plural: "${all.slice(o.index, o.index + 40).replace(/\s+/g, " ").trim()}"`);
    return { bad: [...new Set(bad)].slice(0, 5), over: document.documentElement.scrollWidth - window.innerWidth, len: t.trim().length, asks: !!document.querySelector('[data-testid="choose-portfolio"], [data-testid="choose-asset"]') };
  }, BAD_TEXT);
}

// A loaded firm kept in a file, so a walk-through opens it in seconds instead of loading it again.
const fs = require("fs");
const saveState = (st, file) => fs.writeFileSync(file, JSON.stringify({ ws: st.ws, docs: st.docs, leases: st.leases, loaded: st.loaded, pressed: st.pressed, files: [...st.files].map(([k, f]) => [k, f.type, f.body.toString("base64")]) }));
const loadState = (file) => { const o = JSON.parse(fs.readFileSync(file, "utf8")); return { ws: o.ws, docs: o.docs, leases: o.leases, loaded: o.loaded, pressed: o.pressed, files: new Map(o.files.map(([k, type, b]) => [k, { type, body: Buffer.from(b, "base64") }])) }; };

module.exports = { open, pages, goto, freshData, session, saveState, loadState, scanPage, BAD_TEXT };
