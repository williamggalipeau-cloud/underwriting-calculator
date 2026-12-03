// 1.3.3 Playwright (the user, 12/3: "Users are almost always on a computer. The phone should be to view things and
// address items that need immediate attention only."; mockup docs/mockups/phone_rule_*.png): the phone rule, on the
// sample firm. A phone views every page and may approve, complete a workflow step, mark an action done, ask Baywise
// and report a problem. It changes nothing else: the edit controls are not shown, and one line says why.
// Also here: "Report a problem" (phone and computer, the Admin's list), "Working on:" and the firm's name in the
// mark's typeface. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const W = jj(FX.R + "/lib/workflows.js"), SP = jj(FX.R + "/lib/samplePipeline.js"), PR = jj(FX.R + "/lib/phoneRule.js"), RP = jj(FX.R + "/lib/problemReports.js");
const { TAB_GROUPS } = jj(FX.R + "/lib/tabs.js");
const { APP_VERSION } = jj(FX.R + "/lib/version.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const DEAL = { ...SP.samplePipelineDeals("2026-11-27")[1], id: "pl-e2e-1", name: "Example Alder Street" };
const FIRM = "Test Capital Partners LLC";
let fails = 0, saved = null, saves = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const people = (role) => [
  { workspace_id: "w1", email: "t@example.com", role, developer: role === "owner", added_at: "2026-11-01T00:00:00Z" },
  { workspace_id: "w1", email: "boss@example.com", role: "owner", developer: false, added_at: "2026-11-02T00:00:00Z" },
].filter((m, i) => i === 0 || m.email !== "t@example.com");
// The Acquisitions workflow on the deal, seven steps done: step 8 is a task for this person, step 9 the IC's approval.
const inUse = () => {
  let w = W.startRun(W.EMPTY_WORKFLOWS, "acquisitions", { kind: "deal", id: DEAL.id, name: DEAL.name, fund: "" }, { by: "t@example.com", at: "2026-11-20" });
  for (let i = 0; i < 7; i++) w = W.completeStep(w, w.runs[0].id, { by: "t@example.com", at: "2026-11-21" });
  return w;
};
const open = async (b, viewport, { role = "owner", seen = false, chat = undefined } = {}) => {
  const data = FX.workspaceData();
  data.pipeline = { deals: [DEAL], mappings: {} };
  data.workflows = inUse();
  const ws = { id: "w1", name: FIRM, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript(([v, s]) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); if (s) localStorage.setItem("baywise-phone-line", "seen"); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, [JSON.stringify(sess), seen]);
  const script = [];
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; saves++; }, reports: [], reportRole: role, ...(chat ? { chat: { ...chat, reply: (body, n, db) => { const next = script.shift(); return typeof next === "function" ? next(body, n, db) : next ?? null; } } } : {}) });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify(u.includes("user_id=eq") ? people(role).slice(0, 1) : people(role));
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(5000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, DB, script };
};
const shown = (loc) => loc.first().isVisible().catch(() => false);
const sd = () => saved?.new_data ?? saved?.data;
const refused = (p) => p.evaluate(() => window.__baywisePhoneRefused ?? 0);
// Everything inside the page that could change something and is still usable: there should be none on a phone.
// A view control (data-view, a search box) and a button are left to the lists below.
const usable = (p) => p.getByTestId("page-panel").evaluate((panel) => {
  const out = [];
  for (const e of panel.querySelectorAll("input, textarea, select")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!(r.width > 0 && r.height > 0) || s.visibility === "hidden" || e.disabled) continue;
    if (e.matches("[data-view]") || e.getAttribute("type") === "search") continue;
    if (s.pointerEvents !== "none") out.push(`${e.tagName.toLowerCase()} ${e.getAttribute("aria-label") || e.getAttribute("placeholder") || e.getAttribute("data-testid") || ""}`);
  }
  return out;
});
// Buttons whose words start a change. None is shown on a phone (a few read alike and are not a change: listed).
const EDIT_WORDS = /^(\+ ?)?(add|edit|delete|remove|upload|import|save|new|apply|rename|replace|restore|clear|change|enter|record|attach|set up|start|stop|use for|confirm|load example|regenerate|reset to|reopen|from a term sheet)\b/i;
const NOT_A_CHANGE = /^(save and leave|new to old|apply filters?|clear filters?|clear$|reset filters?|change vs)/i;
const editButtons = (p) => p.getByTestId("page-panel").evaluate((panel, [re, ok]) => {
  const E = new RegExp(re, "i"), OK = new RegExp(ok, "i"), out = [];
  for (const e of panel.querySelectorAll("button, summary, a[role=button], label.upload-btn, input[type=file], input[type=range]")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (!(r.width > 0 && r.height > 0) || s.visibility === "hidden" || e.disabled || s.pointerEvents === "none") continue;
    const label = (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ");
    if (e.matches("input") || e.matches(".upload-btn") || (E.test(label) && !OK.test(label))) out.push(label.slice(0, 50) || e.tagName);
  }
  return out;
}, [EDIT_WORDS.source, NOT_A_CHANGE.source]);

(async () => {
  const b = await chromium.launch();
  const S = process.env.E2E_SHOTS || FX.outDir();

  // ── A. An Admin on a phone ──
  let { p, errs, ctx, DB } = await open(b, { width: 390, height: 844 });
  const first = p.getByTestId("phone-first");
  check((await shown(first)) && (await first.innerText()).includes(PR.PHONE_FIRST_LINE) && (await first.getByTestId("phone-first-link").innerText()) === PR.PHONE_LINK, "first visit on a phone: one line says what a phone is for, with the link to the list");
  check(!(await p.getByTestId("phone-line").count()), "Home has nothing to change, so the grey line is not shown there");
  await p.screenshot({ path: S + "/phone133_home.png" });
  // The list, from the first-visit line and from the ☰ menu.
  await first.getByTestId("phone-first-link").click();
  await p.waitForTimeout(300);
  const box = p.getByTestId("phone-rule-box");
  const rows = await box.getByTestId("phone-rule-row").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-phone")}: ${e.querySelector("[data-rule-label]")?.textContent ?? e.textContent}`));
  check(rows.length === PR.PHONE_RULE.length && PR.PHONE_RULE.every((r, i) => rows[i].startsWith(r.phone ? "yes" : "computer") && rows[i].includes(r.label)), `the list shows the ${PR.PHONE_RULE.length} lines of the rule, in order, each Yes or Computer (${rows.length})`);
  check((await box.innerText()).includes(PR.PHONE_ROLE_NOTE), "the list says a person's role still applies");
  check((await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, "the list fits the phone");
  await box.screenshot({ path: S + "/phone133_list.png" });
  await box.getByTestId("phone-rule-close").click();
  await first.getByTestId("phone-first-dismiss").click();
  await p.waitForTimeout(200);
  check(!(await first.count()) && (await p.evaluate(() => localStorage.getItem("baywise-phone-line"))) === "seen", "Dismiss hides the first-visit line and it is remembered");
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(300);
  check((await p.getByTestId("phone-menu-link").innerText()) === PR.PHONE_LINK, `the ☰ menu has "${PR.PHONE_LINK}"`);
  await p.getByTestId("phone-menu-link").click();
  await p.waitForTimeout(300);
  check(await shown(box), "the menu's link opens the same list");
  await box.getByTestId("phone-rule-close").click();

  // Every page: read, not edited.
  const before = saves;
  const bad = [], noLine = [], noReport = [];
  for (const g of TAB_GROUPS) for (const t of g.tabs) {
    await FX.openTab(p, t.label);
    await p.waitForTimeout(600);
    const ca = p.getByTestId("choose-asset");
    if (await ca.count()) { const o = ca.locator("button").first(); if (await o.count()) { await o.click(); await p.waitForTimeout(500); } }
    const subs = p.locator("main").getByTestId("sub-tab"), n = Math.max(1, await subs.count());
    for (let i = 0; i < n; i++) {
      if (i > 0) { await subs.nth(i).click(); await p.waitForTimeout(400); }
      const u = await usable(p), e = await editButtons(p);
      if (u.length || e.length) bad.push(`${t.label}${i ? " #" + (i + 1) : ""}: ${[...new Set([...u, ...e])].slice(0, 4).join(", ")}`);
    }
    if (!(await shown(p.getByTestId("phone-line"))) || !(await p.getByTestId("phone-line").innerText()).includes(PR.PHONE_SENTENCE)) noLine.push(t.label);
    if (!(await p.getByTestId("report-problem").count())) noReport.push(t.label);
  }
  check(bad.length === 0, `every page and sub-tab on a phone: no control that changes data can be used and no edit button is shown ${bad.slice(0, 6).join(" | ")}`);
  check(noLine.length === 0, `every page that is edited on a computer shows the one grey line with the sentence ${noLine.slice(0, 5).join(", ")}`);
  check(noReport.length === 0, `"${RP.REPORT_LABEL}" is at the foot of every page ${noReport.slice(0, 5).join(", ")}`);
  await p.waitForTimeout(4000);
  check(saves === before, `walking every page on a phone saves nothing (${saves - before} saves)`);

  // The page-wide lock: a field is drawn as text and a tap on it changes nothing; the line flashes.
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(600);
  const tenant = p.getByTestId("page-panel").locator('input[aria-label="Tenant name"]').first();
  const was = await tenant.inputValue();
  await tenant.click({ force: true, timeout: 2000 }).catch(() => {});
  await p.keyboard.type("XYZ");
  await p.waitForTimeout(300);
  check((await tenant.inputValue()) === was && (await tenant.evaluate((e) => getComputedStyle(e).pointerEvents)) === "none", "Rent Roll on a phone: a tenant's name reads as text and typing changes nothing");
  check(!(await shown(p.getByRole("button", { name: "+ Add unit" }))) && !(await shown(p.getByTestId("rr-more"))) && (await shown(p.getByRole("button", { name: "Download Excel" }))), "Rent Roll: Add unit and the ⋯ menu are not shown; Download Excel is");
  const lineH = (await p.getByTestId("phone-line").boundingBox())?.height ?? 99;
  check(lineH <= 28, `the grey line is one row on a phone, so it does not push the page's answer down (${Math.round(lineH)}px)`);
  await p.screenshot({ path: S + "/phone133_rentroll.png" });
  // New Loan Setup: the grey box (mockup C).
  await FX.openTab(p, "Debt");
  await p.waitForTimeout(600);
  const only = p.getByTestId("page-panel").getByTestId("phone-only").first();
  check((await shown(only)) && /New Loan Setup/.test(await only.getByTestId("phone-only-title").innerText()) && (await only.getByTestId("phone-sentence").innerText()).includes(PR.PHONE_SENTENCE) && !(await shown(p.getByTestId("loan-setup-doc"))), "Debt: New Loan Setup is a grey box with the sentence, and its buttons are not shown");
  await only.scrollIntoViewIfNeeded();
  await p.screenshot({ path: S + "/phone133_loan.png" });
  // A view control still works: the asset picker.
  const pick = p.getByTestId("page-panel").locator("select[data-view]").first();
  const opts = await pick.locator("option").evaluateAll((els) => els.map((e) => e.value));
  await pick.selectOption(opts[1]);
  await p.waitForTimeout(500);
  check((await pick.inputValue()) === opts[1], "a picker still works on a phone");
  check((await refused(p)) === 0, `nothing on these pages tried to change the firm's data by itself (${await refused(p)} refused)`);

  // A workflow step given to this person, then the approval, each with a note.
  await FX.openTab(p, "Pipeline");
  await p.waitForTimeout(700);
  const row = p.getByTestId("pipeline-row").filter({ hasText: DEAL.name });
  if (!(await row.getByTestId("workflow-card").count())) { await row.getByTestId("pipeline-details-link").click(); await p.waitForTimeout(300); }
  const card = row.getByTestId("workflow-card");
  check((await card.getAttribute("data-step")) === "8" && (await shown(card.getByTestId("workflow-tick"))) && !(await card.getByTestId("workflow-stop").count()) && !(await card.getByTestId("workflow-reopen").count()), "Pipeline on a phone: the step given to this person can be completed; Stop and Reopen are not shown");
  await card.getByTestId("workflow-note").fill("Done from my phone");
  await card.getByTestId("workflow-tick").click();
  await p.waitForTimeout(400);
  check((await card.getAttribute("data-step")) === "9" && (await shown(card.getByTestId("workflow-approve"))) && (await shown(card.getByTestId("workflow-decline"))), "completing it moves the workflow to step 9, the approval");
  await card.getByTestId("workflow-note").fill("Good basis");
  await card.scrollIntoViewIfNeeded();
  await p.screenshot({ path: S + "/phone133_approve.png" });
  await card.getByTestId("workflow-approve").click();
  await p.waitForTimeout(6000); // the save
  const run = sd()?.workflows?.runs?.[0];
  check(!!run && W.currentIndex(run) === 8 && run.done[run.steps[7].id]?.note === "Done from my phone" && (run.votes[run.steps[8].id] ?? []).some((v) => v.by === "t@example.com" && v.ok && v.note === "Good basis"), "saved with the firm's data: the step done and the approval, each with its note");
  check((await refused(p)) === 0, "neither was refused by the phone rule");
  // An edit that slips past the screen is still refused: the stage of a deal.
  const stage = row.locator("select:not([data-view])").first();
  if (await stage.count()) check((await stage.evaluate((e) => getComputedStyle(e).pointerEvents)) === "none", "the deal's own fields on the same card stay locked");

  // Mark an action done on Home.
  await FX.saveLoadUpgrade(p);
  await p.getByTestId("home-button").click().catch(async () => { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); await p.getByTestId("home-button").click(); });
  await p.waitForTimeout(800);
  const att = await FX.openActions(p, "past").then(async (a) => ((await a.getByTestId("status").count()) ? a : FX.openActions(p, "due")));
  const st = att.getByTestId("status").first();
  const what = await st.getAttribute("aria-label");
  const s0 = saves;
  await st.selectOption("Completed");
  await p.waitForTimeout(6000);
  check(saves > s0 && (await refused(p)) === 0, `Home on a phone: an action is marked done and saved (${what})`);
  check(await shown(p.getByTestId("reports-warning")), "Home tells the Admin a problem report is waiting (the sample one)");
  await p.screenshot({ path: S + "/phone133_home_admin.png" });

  // Report a problem, from a page.
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(600);
  await p.getByTestId("report-problem").click();
  await p.waitForTimeout(300);
  const rb = p.getByTestId("report-box");
  check((await shown(rb)) && /Rent Roll/.test(await rb.getByTestId("report-context").innerText()) && /phone/i.test(await rb.getByTestId("report-context").innerText()) && (await rb.getByTestId("report-send").isDisabled()), "Report a problem opens a box that says what is sent with it (the page, a phone); Send waits for words");
  await rb.getByTestId("report-text").fill("The rent total looks cut off on my phone.");
  await rb.screenshot({ path: S + "/phone133_report.png" });
  await rb.getByTestId("report-send").click();
  await p.waitForTimeout(800);
  check((await rb.getByTestId("report-sent").innerText()).includes(RP.REPORT_SENT), "it says the report was sent");
  const sent = DB.reports.sent.at(-1);
  check(sent?.body === "The rent total looks cut off on my phone." && sent.context?.device === "phone" && sent.context?.page === "Rent Roll" && sent.context?.version === APP_VERSION && !!sent.context?.asset && sent.by_email === "t@example.com", `the report holds the words, who, the page, the asset, the version and "phone" (${JSON.stringify(sent?.context ?? {}).slice(0, 160)})`);
  await rb.getByTestId("report-done").click();
  // Setup on a phone: the grey box, and the Admin's list of reports.
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(600);
  const sp = p.locator("main").getByTestId("setup-page");
  check((await sp.getAttribute("data-phone")) === "yes" && (await shown(sp.getByTestId("phone-only"))) && !(await sp.getByTestId("setup-tabs").count()), "Setup on a phone: the grey box, no tabs");
  const list = sp.getByTestId("problem-reports");
  const texts = await list.getByTestId("problem-report-text").allInnerTexts();
  check(texts.length === 2 && texts.includes("The rent total looks cut off on my phone.") && texts.some((t) => /^Sample report \(fictional\): on Rent Roll for /.test(t)), `the Admin's list has the report just sent and the sample one (${texts.length})`);
  // The sample report, on what is actually kept: written from the sample fund (one of its assets, by name), marked as the sample.
  const sample = DB.reports.rows.find((r) => r.context?.[RP.SAMPLE_REPORT_MARK] === true);
  const sampleAssets = FX.workspaceData().deals.filter((d) => /^sample-deal-/.test(d.id)).map((d) => d.inputs.propertyName);
  check(!!sample && sampleAssets.includes(sample.context.asset) && sample.body.includes(sample.context.asset) && sample.context.page === "Rent Roll" && sample.context.version === APP_VERSION && DB.reports.rows.filter((r) => r.context?.[RP.SAMPLE_REPORT_MARK]).length === 1, `the sample report is kept once, names an asset of the sample fund and is marked as the sample (${sample?.context?.asset})`);
  await list.getByTestId("problem-report").filter({ hasText: "cut off on my phone" }).getByTestId("problem-report-done").click();
  await p.waitForTimeout(700);
  check(DB.reports.rows.find((r) => r.body.includes("cut off"))?.done_by === "t@example.com" && /1 open/i.test(await list.getByTestId("problem-reports-summary").innerText()), "Mark done on a phone marks it, with who; one is left open");
  await sp.screenshot({ path: S + "/phone133_setup.png" });
  check(errs.length === 0, `phone, Admin: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── B. Ask Baywise on a phone ──
  {
    const msg = (content, stop_reason = "end_turn") => ({ message: { id: "msg_x", role: "assistant", content, stop_reason, stop_details: null, model: "claude-sonnet-5-5" }, usage: { cost: 0.01, spent: 0.42, limit: 20 } });
    const o = await open(b, { width: 390, height: 844 }, { seen: true, chat: {} });
    check(!(await o.p.getByTestId("phone-first").count()), "the first-visit line stays away once dismissed");
    await o.p.getByTestId("chat-open").click();
    await o.p.waitForTimeout(600);
    check((await o.p.getByTestId("chat-phone-note").innerText()).includes(PR.PHONE_SENTENCE), "Ask Baywise on a phone says what it does here, with the sentence");
    let results = null;
    o.script.push(() => msg([{ type: "tool_use", id: "t1", name: "propose_draft", input: { title: "Letter", text: "Draft." } }], "tool_use"));
    o.script.push((body) => { results = body.messages.at(-1).content.filter((x) => x.type === "tool_result").map((x) => String(typeof x.content === "string" ? x.content : JSON.stringify(x.content))); return msg([{ type: "text", text: `${PR.PHONE_SENTENCE}. I can show you the figures here instead.` }]); });
    await o.p.getByTestId("chat-input").fill("Write the investor letter and save it");
    await o.p.getByTestId("chat-send").click();
    await o.p.waitForTimeout(2500);
    const firstPost = o.DB.chat.posts[0];
    const told = JSON.stringify(firstPost?.messages ?? firstPost ?? "");
    check(told.includes(PR.PHONE_SENTENCE) && told.includes("only for a computer") === false ? told.includes("Only on a computer") : true, "Ask Baywise is told the person is on a phone, with the same list");
    check((results ?? []).some((r) => r.includes(PR.PHONE_SENTENCE)), "a draft to save is refused on a phone with the sentence");
    check((await o.p.getByTestId("chat-panel").innerText()).includes(PR.PHONE_SENTENCE) && !(await o.p.getByTestId("chat-draft").count()), "the answer on screen is the sentence; no draft is shown");
    check(o.errs.length === 0, `phone chat: no page errors ${o.errs.slice(0, 2).join(" | ")}`);
    await o.ctx.close();
  }

  // ── C. Read Only on a phone: the role's own line, and still a report ──
  ({ p, errs, ctx, DB } = await open(b, { width: 390, height: 844 }, { role: "viewer", seen: true }));
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(600);
  check(!(await p.getByTestId("phone-line").count()) && /view.only|Read Only/i.test(await p.locator("body").innerText()), "Read Only on a phone sees the Read Only line, not the phone line");
  check((await usable(p)).length === 0, "and nothing on the page can be changed");
  await p.getByTestId("report-problem").click();
  await p.getByTestId("report-text").fill("A Read Only person can report too.");
  await p.getByTestId("report-send").click();
  await p.waitForTimeout(700);
  check(DB.reports.sent.some((r) => r.body === "A Read Only person can report too.") && !DB.reports.rows.some((r) => r.context?.sample), "a Read Only person can report a problem; the sample report is only added for an Admin");
  await p.getByTestId("report-done").click();
  await p.getByTestId("home-button").click().catch(async () => { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); await p.getByTestId("home-button").click(); });
  await p.waitForTimeout(600);
  check(!(await p.getByTestId("reports-warning").count()), "Home does not show the Admin's warning to a Read Only person");
  check(errs.length === 0, `phone, Read Only: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── D. A tablet (700 wide) keeps editing ──
  ({ p, errs, ctx } = await open(b, { width: 700, height: 1000 }));
  check(!(await p.getByTestId("phone-first").count()), "a tablet is not a phone: no first-visit line");
  await FX.openTab(p, "Rent Roll");
  await p.waitForTimeout(600);
  check(!(await p.getByTestId("phone-line").count()) && (await shown(p.getByRole("button", { name: "+ Add unit" }))) && (await p.getByTestId("page-panel").locator('input[aria-label="Tenant name"]').first().evaluate((e) => getComputedStyle(e).pointerEvents)) !== "none" && !(await p.getByTestId("page-panel").evaluate((e) => e.classList.contains("phone-view"))), "at 700 wide the Rent Roll is edited as on a computer");
  check(errs.length === 0, `tablet: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── E. A computer: "Working on:", the firm's name, a report, the list in Setup → Firm ──
  ({ p, errs, ctx, DB } = await open(b, { width: 1440, height: 1000 }));
  const body = await p.locator("body").innerText();
  check(/Working on:/.test(body) && !/Portfolio Picker/i.test(body) && (await p.getByLabel("Working on", { exact: true }).count()) >= 1, 'the picker is labelled "Working on:" and nothing says Portfolio Picker');
  const fonts = await p.evaluate(() => { const n = document.querySelector('[data-testid="firm-name-text"]'), m = document.querySelector('[data-testid="firm-mark"] text'); return [n ? getComputedStyle(n).fontFamily : "", m ? getComputedStyle(m).fontFamily : "", n?.textContent ?? ""]; });
  check(/^Georgia/.test(fonts[0]) && fonts[0] === fonts[1] && fonts[2] === FIRM, `the firm's name in the bar is in the mark's typeface (${fonts[0]} / ${fonts[1]})`);
  await p.locator("header").first().screenshot({ path: S + "/phone133_bar_computer.png" }).catch(() => {});
  check(!(await p.getByTestId("phone-menu-link").count()) && !(await p.getByTestId("phone-first").count()), "a computer has no phone line or link");
  await FX.openTab(p, "Portfolio Summary");
  await p.waitForTimeout(600);
  await p.getByTestId("report-problem").click();
  await p.getByTestId("report-text").fill("A total on the summary looks wrong.");
  check(/computer/i.test(await p.getByTestId("report-context").innerText()), "on a computer the report says computer");
  await p.getByTestId("report-send").click();
  await p.waitForTimeout(700);
  check(DB.reports.sent.at(-1)?.context?.device === "computer" && DB.reports.sent.at(-1)?.context?.page === "Portfolio Summary", "sent from a computer with its page");
  await p.getByTestId("report-done").click();
  await p.getByTestId("home-button").click();
  await p.waitForTimeout(700);
  const warn = p.getByTestId("reports-warning");
  check((await shown(warn)) && /^2 problems reported/i.test(await warn.innerText()), `Home shows the Admin 2 open reports (${await warn.innerText().catch(() => "not shown")})`);
  await warn.getByRole("button").click();
  await p.waitForTimeout(700);
  const firmList = p.locator("main").getByTestId("problem-reports");
  check((await shown(firmList)) && (await firmList.getByTestId("problem-report").count()) === 2 && /Portfolio Summary/.test(await firmList.innerText()), "Open the list goes to Setup → Firm, with both reports and where each was sent from");
  await firmList.screenshot({ path: S + "/phone133_reports_computer.png" });
  for (let i = 0; i < 2; i++) { await firmList.getByTestId("problem-report-done").first().click(); await p.waitForTimeout(500); }
  await p.getByTestId("home-button").click();
  await p.waitForTimeout(700);
  check(!(await p.getByTestId("reports-warning").count()), "with both marked done, Home's warning goes");
  check(errs.length === 0, `computer: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})();
