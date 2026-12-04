// 1.3.3.5.1 (third review): an IC approval given on a deal's workflow, seen on the pages. The Closing Calendar marks
// it "✓ Approved on the workflow" with no Done box to untick, and Home does not list it in Actions Needed. A second
// deal with the same date and no approval is the control: it keeps its Done box and is past due on Home.
// Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const data = FX.workspaceData();
const deal = (id, name) => ({ id, name, stage: "loi", city: "Madeup", state: "CA", sf: 50000, askingPrice: 9_000_000, loiDate: "2026-11-01", icApproval: "2026-11-20" });
data.pipeline = { mappings: {}, deals: [deal("p-yes", "Example Approved Park"), deal("p-no", "Example Waiting Park")] };
// The approval is given with the app's own workflow functions (start the acquisition workflow, complete the steps
// before the committee's, vote yes), so the record is what a firm would have saved.
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const W = j(FX.R + "/lib/workflows.js");
let w = W.startRun(W.EMPTY_WORKFLOWS, "acquisitions", { kind: "deal", id: "p-yes", name: "Example Approved Park" }, { by: "t@example.com", at: "2026-11-01" });
for (let guard = 0; guard < 40; guard++) {
  const r = W.runFor(w, { kind: "deal", id: "p-yes" }); const st = W.currentStep(r);
  if (!st) break;
  if (st.kind === "approval") { w = W.vote(w, r.id, { by: "t@example.com", at: "2026-11-19T10:00:00Z", ok: true }); break; }
  if (st.kind === "check") { w = { ...W.workflowsOf(w), runs: W.workflowsOf(w).runs.map((x) => (x.id === r.id ? { ...x, done: { ...x.done, [st.id]: { at: "2026-11-10", by: "Baywise" } } } : x)) }; continue; }
  w = W.completeStep(w, r.id, { by: "t@example.com", at: "2026-11-10" });
}
data.workflows = w;
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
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
  const main = p.locator("main");

  // Home, Actions Needed: the deal approved on its workflow is not there as past due; the other deal is.
  const need = await main.locator('section[data-testid="attention"]').innerText();
  check(/Example Waiting Park[^\n]*1 past due/.test(need), "Home: the deal with no approval is in Actions Needed, 1 past due");
  check(!need.includes("Example Approved Park"), "Home: the deal approved on its workflow is not in Actions Needed");

  // Closing Calendar, By deal.
  await FX.openTab(p, "Closing Calendar");
  await p.waitForTimeout(500);
  await main.getByRole("tablist", { name: "Calendar view" }).getByRole("tab", { name: "By deal" }).click();
  await p.waitForTimeout(300);
  const card = (name) => main.getByTestId("cal-deal").filter({ hasText: name });
  const ic = (name) => card(name).locator('[data-testid="cal-milestone"][data-key="icApproval"]');
  check((await main.getByTestId("cal-approved").count()) === 1 && /Approved on the workflow/.test(await ic("Example Approved Park").innerText()), "Calendar: only the approved deal's IC approval says Approved on the workflow");
  check((await ic("Example Approved Park").getByTestId("cal-done").count()) === 0 && (await ic("Example Approved Park").getByTestId("cal-past-due").count()) === 0, "Calendar: that line has no Done box and is not past due");
  check((await ic("Example Waiting Park").getByTestId("cal-done").count()) === 1 && (await ic("Example Waiting Park").getByTestId("cal-past-due").count()) === 1, "Calendar: the other deal's IC approval keeps its Done box and is past due");
  check((await card("Example Approved Park").locator('[data-testid="cal-milestone"][data-key="loiDate"]').getByTestId("cal-done").count()) === 1, "Calendar: the approved deal's other dates keep their Done box");
  check(errs.length === 0, `no page errors (${errs.join("; ")})`);
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})();
