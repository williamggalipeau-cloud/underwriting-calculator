// 1.3.1 Playwright (the user, 12/3: "yes to all your 7 questions" on docs/mockups/setup_131_mockup.html):
// Setup in tabs; People and the four roles; only an Admin sets up a portfolio; Setup → Workflows (the
// defaults, Copy, a new workflow, the step list); a workflow in use on a pipeline deal (steps ticked in
// order, the IC's approval, the check Baywise does) and its step on Home. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const jj = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const W = jj(FX.R + "/lib/workflows.js"), SP = jj(FX.R + "/lib/samplePipeline.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
// A pipeline deal of the firm's own (not a sample one, so the automatic sample load leaves it alone).
const DEAL = { ...SP.samplePipelineDeals("2026-11-27")[1], id: "pl-e2e-1", name: "Example Alder Street" };
let fails = 0, saved = null, rpc = [];
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
// The firm's people: the person signed in, a second Admin, a User and a Read Only person.
const people = (role) => [
  { workspace_id: "w1", email: "t@example.com", role, developer: role === "owner", added_at: "2026-11-01T00:00:00Z" },
  { workspace_id: "w1", email: "boss@example.com", role: "owner", developer: false, added_at: "2026-11-02T00:00:00Z" },
  { workspace_id: "w1", email: "pat@example.com", role: "editor", developer: false, added_at: "2026-11-03T00:00:00Z" },
  { workspace_id: "w1", email: "lender@example.com", role: "viewer", developer: false, added_at: "2026-11-04T00:00:00Z" },
].filter((m, i) => i === 0 || m.email !== "t@example.com");
const open = async (b, viewport, role = "owner", workflows = undefined) => {
  const data = FX.workspaceData();
  data.pipeline = { deals: [DEAL], mappings: {} };
  if (workflows) data.workflows = workflows;
  const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    if (u.includes("/rpc/add_member") || u.includes("/rpc/remove_member")) { rpc.push({ fn: u.split("/rpc/")[1], ...JSON.parse(req.postData() || "{}") }); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify("added") }); }
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify(u.includes("user_id=eq") ? people(role).slice(0, 1) : people(role));
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx };
};
const shown = (loc) => loc.first().isVisible().catch(() => false);
// A change made in Setup is saved before leaving the page, as a person would (the leave prompt asks otherwise).
const setup = async (p, tab) => { await FX.saveLoadUpgrade(p); await FX.openSetup(p); await p.waitForTimeout(300); await FX.setupTab(p, tab); await p.waitForTimeout(300); };
const pipelineCard = async (p) => {
  await FX.saveLoadUpgrade(p);
  await FX.openTab(p, "Pipeline");
  await p.waitForTimeout(600);
  const row = p.getByTestId("pipeline-row").filter({ hasText: DEAL.name });
  if (process.env.DBG131) { console.log("DBG rows:", JSON.stringify(await p.getByTestId("pipeline-row").allInnerTexts()).slice(0, 600)); console.log("DBG main:", (await p.locator("main").innerText()).slice(0, 700)); }
  if (!(await row.getByTestId("workflow-card").count())) { await row.getByTestId("pipeline-details-link").click(); await p.waitForTimeout(300); }
  return row.getByTestId("workflow-card");
};

(async () => {
  const b = await chromium.launch();
  const S = process.env.E2E_SHOTS || FX.outDir();

  // ── A. An Admin who is the Developer, on a computer ──
  let { p, errs, ctx } = await open(b, { width: 1440, height: 1000 });
  const main = p.locator("main");
  await setup(p, "roles");
  const tabs = (await main.getByTestId("setup-tabs").getByRole("tab").allInnerTexts()).join(" | ");
  check(tabs === "Setup | People | Roles | Workflows | Chat | Firm", `Setup's tabs for an Admin: ${tabs}`);
  const roles = main.getByTestId("setup-roles");
  check(/You are a Developer/.test(await roles.getByTestId("setup-roles-mine").innerText()) && (await roles.locator("tbody tr").count()) === 11, "Roles: the table of eleven things a person can do, and the person's own role");
  const on = async (perm, role) => roles.getByTestId(`perm-${perm}`).locator(`td[data-role="${role}"]`).getAttribute("data-on");
  check((await on("portfolio", "owner")) === "yes" && (await on("portfolio", "editor")) === "no" && (await on("export", "viewer")) === "yes" && (await on("edit", "viewer")) === "no" && (await on("diagnostics", "owner")) === "no" && (await on("diagnostics", "developer")) === "yes", "the table: only an Admin sets up a portfolio, Read Only opens and exports, only a Developer has the sample data");
  await roles.screenshot({ path: S + "/setup131_roles.png" });

  // People
  await FX.setupTab(p, "people");
  await p.waitForTimeout(600);
  const pp = main.getByTestId("setup-people");
  const rows = pp.getByTestId("person");
  const roleOfRow = async (email) => pp.locator(`[data-testid="person"][data-email="${email}"]`).getByTestId("person-role").innerText();
  check((await rows.count()) === 4 && (await roleOfRow("t@example.com")) === "Developer" && (await roleOfRow("boss@example.com")) === "Admin" && (await roleOfRow("pat@example.com")) === "User" && (await roleOfRow("lender@example.com")) === "Read Only", "People: everyone at the firm with one role each, in the new words");
  const me = pp.locator('[data-testid="person"][data-email="t@example.com"]');
  check(/\(you\)/.test(await me.innerText()) && (await me.getByTestId("person-change-role").isDisabled()) && (await me.getByTestId("person-remove").isDisabled()), "the Developer's role is not changed from the app");
  const pat = pp.locator('[data-testid="person"][data-email="pat@example.com"]');
  await pat.getByTestId("person-change-role").click();
  check((await pat.getByTestId("person-change").getByRole("button").allInnerTexts()).join(" | ") === "Admin | User | Read Only | Cancel" && (await pat.getByTestId("person-make-editor").isDisabled()), "Change role offers Admin, User and Read Only (not Developer), with the present one greyed");
  await pat.getByTestId("person-make-viewer").click();
  await p.waitForTimeout(600);
  check(rpc.some((x) => x.fn === "add_member" && x.member_email === "pat@example.com" && x.member_role === "viewer") && /pat@example\.com is now Read Only/.test(await pp.getByTestId("setup-people-msg").innerText()), "choosing Read Only saves it for that person and says so");
  await pp.getByTestId("person-add").click();
  await pp.getByTestId("person-add-email").fill("new@example.com");
  check((await pp.getByTestId("person-add-role").locator("option").allInnerTexts()).join(" | ") === "Admin | User | Read Only", "Add a person: an email and one of the three roles an Admin can give");
  await pp.getByTestId("person-add-form").getByRole("button", { name: "Add", exact: true }).click();
  await p.waitForTimeout(600);
  check(rpc.some((x) => x.fn === "add_member" && x.member_email === "new@example.com" && x.member_role === "editor"), "a person is added as a User unless another role is chosen");
  await pp.locator('[data-testid="person"][data-email="lender@example.com"]').getByTestId("person-remove").click();
  await p.waitForTimeout(600);
  check(rpc.some((x) => x.fn === "remove_member" && x.member_email === "lender@example.com"), "Remove takes a person off the firm");
  await pp.screenshot({ path: S + "/setup131_people.png" });

  // The Firm tab keeps the database, the backup and the restore; the sample data is the Developer's.
  await FX.setupTab(p, "firm");
  const firm = main.getByTestId("setup-firm");
  check((await firm.getByRole("button", { name: "Download backup" }).count()) === 1 && (await firm.getByTestId("sample-data-menu").count()) === 1 && /Developers only/.test(await firm.innerText()), "Firm: the database, backup and restore, and the sample data marked Developers only");

  // Workflows
  await FX.setupTab(p, "workflows");
  await p.waitForTimeout(300);
  const wf = () => main.getByTestId("setup-workflows");
  const sub = async (id) => wf().locator(`[data-testid="workflow-row"][data-id="${id}"]`).getByTestId("workflow-row-sub").innerText();
  check((await wf().getByTestId("workflow-row").count()) === 3 && /^26 steps · 2 approvals · for a deal · not in use$/.test(await sub("acquisitions")) && /^25 steps · 3 approvals · for a sale/.test(await sub("dispositions")) && /^15 steps · 1 approval · for a lease/.test(await sub("leasing")), `Workflows: the three defaults Baywise ships (${await sub("acquisitions")})`);
  await wf().locator('[data-testid="workflow-row"][data-id="acquisitions"]').getByTestId("workflow-copy").click();
  await p.waitForTimeout(300);
  const copyRow = wf().getByTestId("workflow-row").filter({ hasText: "Acquisitions, copy" });
  check((await wf().getByTestId("workflow-row").count()) === 4 && /Your firm's/.test(await copyRow.innerText()) && /26 steps · 2 approvals · for a deal · copied from Acquisitions · not in use/.test(await copyRow.innerText()) && (await copyRow.getByTestId("workflow-delete").isEnabled()), "Copy makes the firm's own workflow, which can be deleted while it is not in use");
  // A new workflow from blank, with one approval step.
  await wf().getByTestId("workflow-new-open").click();
  const nw = main.getByTestId("workflow-new");
  check((await nw.getByTestId("workflow-new-continue").isDisabled()) && (await nw.getByRole("radio").count()) === 5 && (await nw.getByTestId("workflow-from-blank").getAttribute("aria-checked")) === "true", "Set up a new workflow: a name, what it is used for, and a start from any workflow or from blank");
  await nw.getByTestId("workflow-new-name").fill("Lease renewal");
  await nw.getByTestId("workflow-new-subject").selectOption("lease");
  await nw.getByTestId("workflow-new-continue").click();
  const ed = main.getByTestId("workflow-editor");
  check((await ed.getByTestId("workflow-save").isDisabled()) && /Add at least one step/.test(await ed.getByTestId("workflow-problems").innerText()), "the step list opens empty and cannot be saved without a step");
  await ed.getByTestId("step-add").click();
  await ed.getByTestId("step-name").fill("Terms agreed");
  await ed.getByTestId("step-kind").selectOption("approval");
  await ed.getByTestId("step-approvers").getByLabel("boss@example.com", { exact: true }).check();
  await ed.getByTestId("step-approvers").getByLabel("t@example.com", { exact: true }).check();
  await ed.getByTestId("step-need").selectOption("any");
  await ed.getByTestId("step-due").fill("5");
  await ed.getByTestId("step-remind").fill("2");
  check(!(await ed.getByTestId("step-approvers").getByLabel("lender@example.com", { exact: true }).count()), "a Read Only person is not offered as an approver");
  await ed.getByTestId("step-done").click();
  await ed.getByTestId("step-add").click();
  await ed.getByTestId("step-name").fill("Amendment signed");
  await ed.getByTestId("step-kind").selectOption("document");
  await ed.getByTestId("step-done").click();
  const stepTexts = async () => (await ed.getByTestId("workflow-step").allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
  check((await stepTexts()).length === 2 && /Terms agreed Approval ?boss@example\.com, t@example\.com, any one · due 5 days after the start · remind after 2 days/.test((await stepTexts())[0]), `a step's line says its kind, who approves, when it is due and when to remind (${(await stepTexts())[0]})`);
  await ed.getByTestId("workflow-step").nth(1).getByTestId("step-up").click();
  check(/Amendment signed/.test((await stepTexts())[0]) && /due 5 days after step 1/.test((await stepTexts())[1]), "the arrows reorder the steps, and the due date follows the step now before it");
  await ed.getByTestId("workflow-step").nth(0).getByTestId("step-down").click();
  await ed.screenshot({ path: S + "/setup131_steps.png" });
  await ed.getByTestId("workflow-save").click();
  await p.waitForTimeout(300);
  check((await wf().getByTestId("workflow-row").count()) === 5 && /2 steps · 1 approval · for a lease · not in use/.test(await wf().getByTestId("workflow-row").filter({ hasText: "Lease renewal" }).innerText()), "saved, it joins the list");
  // A default is edited for the firm, and put back.
  await wf().locator('[data-testid="workflow-row"][data-id="acquisitions"]').getByTestId("workflow-edit").click();
  await ed.getByTestId("workflow-step").nth(5).getByTestId("step-open").click();
  await ed.getByTestId("step-remove").click();
  check((await ed.getByTestId("workflow-editor-count").innerText()) === "25 steps", "a step is removed from the Acquisitions default");
  await ed.getByTestId("workflow-save").click();
  await p.waitForTimeout(300);
  check(/^25 steps/.test(await sub("acquisitions")) && /Baywise default, edited/.test(await wf().locator('[data-testid="workflow-row"][data-id="acquisitions"]').innerText()), "the list shows the default as edited for this firm");
  await wf().locator('[data-testid="workflow-row"][data-id="acquisitions"]').getByTestId("workflow-edit").click();
  await ed.getByTestId("workflow-reset").click();
  await p.waitForTimeout(300);
  check(/^26 steps/.test(await sub("acquisitions")) && !/edited/.test(await wf().locator('[data-testid="workflow-row"][data-id="acquisitions"]').innerText()), "Put back the Baywise default restores its 26 steps");
  await wf().screenshot({ path: S + "/setup131_workflows.png" });

  // A workflow in use on a pipeline deal.
  let card = await pipelineCard(p);
  check((await card.getAttribute("data-state")) === "none" && (await card.getByTestId("workflow-pick").locator("option").allInnerTexts()).join(" | ") === "Acquisitions (26 steps) | Acquisitions, copy (26 steps)", "on a pipeline deal: no workflow yet, and the workflows for a deal to start");
  await card.getByTestId("workflow-start").click();
  await p.waitForTimeout(300);
  check((await card.getAttribute("data-step")) === "1" && (await card.getByTestId("workflow-progress").innerText()) === "Step 1 of 26", "Start puts the deal on step 1 of 26");
  for (let i = 0; i < 8; i++) { await card.getByTestId("workflow-tick").click(); await p.waitForTimeout(120); }
  check((await card.getAttribute("data-step")) === "9" && (await shown(card.getByTestId("workflow-approve"))) && (await shown(card.getByTestId("workflow-decline"))) && !(await card.getByTestId("workflow-tick").count()) && /waiting for (boss@example\.com, t@example\.com|t@example\.com, boss@example\.com)/.test(await card.innerText()), `eight steps ticked in order; step 9 is the IC's vote, with Approve and Do not approve for an approver (step ${await card.getAttribute("data-step")}: ${(await card.innerText()).replace(/\n/g, " / ").slice(0, 260)})`);
  // It waits on Home.
  await FX.saveLoadUpgrade(p);
  await p.getByTestId("home-button").click();
  // Home saves first. On a slow machine the last tick's save can still be on its way, and the app then asks before
  // leaving (GitHub, 12/3: the page stayed on Pipeline): answer "Save and leave", then wait for Home itself.
  await p.waitForTimeout(400);
  const leave = p.getByTestId("leave-dialog");
  if (await leave.count()) await leave.getByRole("button", { name: "Save and leave" }).click();
  await p.getByTestId("attention").first().waitFor({ timeout: 15000 }).catch(() => {});
  if (!(await p.getByTestId("attention").count())) console.log("DBG home:", (await p.locator("body").innerText()).slice(0, 500).replace(/\n/g, " / "));
  const att = await FX.attentionText(p);
  check(/Approve: The IC votes[^\n]*\(Example Alder Street, step 9 of 26\)/.test(att), "Home, Actions Needed lists the approval that waits for this person");
  card = await pipelineCard(p);
  await card.getByTestId("workflow-note").fill("Good basis");
  await card.getByTestId("workflow-approve").click();
  await p.waitForTimeout(300);
  check((await card.getAttribute("data-step")) === "9" && /t@example\.com approved/.test(await card.innerText()) && /waiting for boss@example\.com/.test(await card.innerText()) && !(await card.getByTestId("workflow-approve").count()) && /Approved · The IC votes[^\n]* · t@example\.com · [^\n]*"Good basis"/.test(await card.getByTestId("workflow-approvals").innerText()), "all of them: one approval is kept with the name, the date and the note, and the step waits for the other Admin");
  await card.screenshot({ path: S + "/setup131_card.png" });
  await p.waitForTimeout(5000); // the save
  const sw = saved?.new_data?.workflows;
  check((sw?.defs ?? []).length === 2 && (sw?.runs ?? []).length === 1 && sw.runs[0].subject.id === DEAL.id && W.currentIndex(sw.runs[0]) === 8 && (sw.runs[0].votes[sw.runs[0].steps[8].id] ?? []).length === 1 && !sw.defs.some((d) => d.id === "acquisitions"), `saved with the firm's data: the two workflows of its own and the workflow in use on step 9 (${(sw?.defs ?? []).length} workflows, ${(sw?.runs ?? []).length} in use)`);
  // The list on Setup now counts it as in use.
  await setup(p, "workflows");
  check(/in use on 1$/.test(await sub("acquisitions")), "Setup → Workflows counts the workflow as in use");
  check(errs.length === 0, `Admin: no page errors ${errs.slice(0, 2).join(" | ")}`);
  const inUse = JSON.parse(JSON.stringify(sw ?? W.EMPTY_WORKFLOWS));
  await ctx.close();

  // ── B. A User: no People, Workflows, Chat or Firm; cannot set up a portfolio; can tick a step, cannot approve one for the Admins ──
  ({ p, errs, ctx } = await open(b, { width: 1440, height: 1000 }, "editor", inUse));
  await setup(p, "setup");
  const pe = p.locator("main").getByTestId("setup-page");
  check((await pe.getByTestId("setup-tabs").getByRole("tab").allInnerTexts()).join(" | ") === "Setup | Roles", "a User's Setup: the Setup and Roles tabs only");
  check((await pe.getByRole("button", { name: "New Portfolio Setup" }).isDisabled()) && /Only an Admin can set up a portfolio\. Your Admin is boss@example\.com\./.test(await pe.getByTestId("setup-reason").innerText()) && (await pe.getByRole("button", { name: "New asset" }).isEnabled()), "New Portfolio Setup is grey for a User, with the reason and the Admin's name; New asset still works");
  await FX.setupTab(p, "roles");
  check(/You are a User/.test(await pe.getByTestId("setup-roles-mine").innerText()), `the Roles tab tells a User their role (${await pe.getByTestId("setup-roles-mine").innerText().catch(() => "not shown")})`);
  card = await pipelineCard(p);
  check((await card.getAttribute("data-step")) === "9" && !(await card.getByTestId("workflow-approve").count()) && /This approval is for the people named/.test(await card.getByTestId("workflow-not-yours").innerText()) && !(await card.getByTestId("workflow-stop").count()), "a User who is not an approver sees the vote waiting, with no Approve button");
  check(errs.length === 0, `User: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── C. Read Only: follows the workflow, cannot act ──
  ({ p, errs, ctx } = await open(b, { width: 1440, height: 1000 }, "viewer", inUse));
  card = await pipelineCard(p);
  check((await card.getAttribute("data-step")) === "9" && (await card.getByRole("button").allInnerTexts()).join(" | ") === "Show all 26 steps" && /Read Only: you can follow the workflow, not act on it/.test(await card.innerText()), "Read Only follows the workflow and has no button that changes it");
  await card.getByTestId("workflow-all").click();
  check((await card.getByTestId("workflow-card-step").count()) === 26, "Show all lists the 26 steps");
  check(errs.length === 0, `Read Only: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  // ── D. A phone: nothing runs off the side ──
  ({ p, errs, ctx } = await open(b, { width: 390, height: 844 }, "owner", inUse));
  await p.getByTestId("phone-menu").click();
  await p.waitForTimeout(200);
  await p.getByTestId("setup-area").click();
  await p.waitForTimeout(500);
  const width = () => p.evaluate(() => document.documentElement.scrollWidth);
  for (const t of ["people", "roles", "workflows"]) {
    await FX.setupTab(p, t);
    await p.waitForTimeout(400);
    check((await width()) <= 390, `phone: Setup, ${t} fits the screen (${await width()}px)`);
    await p.locator("main").screenshot({ path: `${S}/setup131_phone_${t}.png` });
  }
  await p.locator("main").locator('[data-testid="workflow-row"][data-id="acquisitions"]').getByTestId("workflow-edit").click();
  await p.locator("main").getByTestId("workflow-step").nth(8).getByTestId("step-open").click();
  await p.waitForTimeout(300);
  check((await width()) <= 390 && (await shown(p.getByTestId("step-form"))), `phone: the step list and an open step fit the screen (${await width()}px)`);
  await p.locator("main").getByTestId("workflow-step").nth(8).screenshot({ path: `${S}/setup131_phone_step.png` });
  check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
  await ctx.close();

  await b.close();
  console.log(fails ? `${fails} FAILED` : "All passed");
  process.exit(fails ? 1 : 0);
})();
