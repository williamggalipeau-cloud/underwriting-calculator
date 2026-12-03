// 1.1.31: the fixes from the end-to-end review of 1.1.30, on the screens and
// the save path (the calculations are in tests/node/review1131.test.cjs).
// - an edit made while a save is out is saved straight after it (A1);
// - a colleague's save arriving while this person has an unsaved edit does
//   not strip that edit's change-log rows (A7);
// - an emptied Hold Period does not stop the screen (B19);
// - the page uses the app's own font (D1); New Portfolio Setup's traps (D12);
// - on a phone, Home fits the screen and its actions are readable (D3), and
//   the asset inputs panel fits (D4).
// Fictional fixture; Supabase mocked (the firm saved record by record).
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const Q = j(R + "/lib/records.js");

const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

// One mocked firm per browser context.
async function firmContext(b, viewport) {
  const data = FX.workspaceData();
  data.activeDealId = "sample-deal-1";
  const rows = Q.recordsFromData(data).map((r) => ({ ...r, deleted: false, version: 2, updated_at: "2026-11-22T20:00:00Z", updated_by_email: "t@example.com" }));
  const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 20, updated_at: "2026-11-22T20:00:00Z" };
  const st = { saves: [], delayMs: 0, inFlight: 0, rows };
  const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  const ctx = await b.newContext({ viewport });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__BAYWISE_TEST__ = true; } catch {} }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request();
    const u = decodeURIComponent(req.url());
    const single = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      st.inFlight++;
      if (st.delayMs) await new Promise((res) => setTimeout(res, st.delayMs));
      st.inFlight--;
      st.saves.push({ at: Date.now(), ...p });
      body = JSON.stringify(p.items.map((i) => {
        const row = findRow(i.kind, i.key);
        if (row) { row.version += 1; if (i.data) row.data = i.data; if (i.sort != null) row.sort = i.sort; row.deleted = !!i.deleted; return { kind: i.kind, key: i.key, version: row.version }; }
        rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data, deleted: false, version: 1 });
        return { kind: i.kind, key: i.key, version: 1 };
      }));
    } else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/firm_records")) {
      const kind = u.match(/kind=eq\.([^&]+)/)?.[1], key = u.match(/key=eq\.([^&]+)/)?.[1];
      body = kind ? JSON.stringify(findRow(kind, key) ?? null) : JSON.stringify(rows);
    } else if (u.includes("/workspaces")) body = single ? JSON.stringify(firm) : JSON.stringify([firm]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  return { ctx, p, st, errs, findRow };
}
const lastDeal = (st, key) => st.saves.slice().reverse().find((s) => s.items.some((i) => i.kind === "deal" && i.key === key))?.items.find((i) => i.key === key);

(async () => {
  const b = await chromium.launch();

  // ── Desktop ──
  const { ctx, p, st, errs, findRow } = await firmContext(b, { width: 1600, height: 1100 });
  await p.waitForTimeout(2500); // the app's own saves on opening settle

  // D1: the page font is the app's own, not Arial.
  const font = await p.evaluate(() => getComputedStyle(document.body).fontFamily);
  check(/geist/i.test(font.split(",")[0]) && !/^\s*arial/i.test(font), `the page is set in the app's own font: ${font.slice(0, 60)}`);

  await FX.openSetup(p);
  await p.getByLabel("Edit asset").selectOption("sample-deal-1");
  await p.waitForTimeout(500);
  const aside = p.getByTestId("asset-panel");
  const nameInput = aside.locator("div.flex.flex-col", { has: p.locator("label", { hasText: /^Property Name$/ }) }).locator("input");

  // A1: an edit made while a save is out.
  st.delayMs = 1800;
  const n0 = st.saves.length;
  await nameInput.fill("First edit");
  for (let i = 0; i < 40 && st.inFlight === 0; i++) await p.waitForTimeout(100); // the autosave (1 s in tests) is now out
  check(st.inFlight === 1, "a save is on its way");
  await nameInput.fill("Second edit, typed during the save");
  await p.waitForTimeout(700);
  check(st.inFlight === 1, "the second edit was made while that save was still out");
  st.delayMs = 0;
  await p.waitForTimeout(5000);
  const after = st.saves.slice(n0).filter((s) => s.items.some((i) => i.key === "sample-deal-1"));
  check(after.length >= 2 && after[0].items.find((i) => i.key === "sample-deal-1").data.inputs.propertyName === "First edit", `the first save carried the first edit (${after.length} saves of the asset)`);
  check(lastDeal(st, "sample-deal-1")?.data?.inputs?.propertyName === "Second edit, typed during the save", `the edit made during the save was saved straight after it: "${lastDeal(st, "sample-deal-1")?.data?.inputs?.propertyName}"`);
  check(findRow("deal", "sample-deal-1").data.inputs.propertyName === "Second edit, typed during the save", "the database holds what is on screen");
  check((await p.getByText("Unsaved changes").count()) === 0, "and nothing is left marked unsaved");

  // A7: a colleague's save arrives while this person has an unsaved edit to another record.
  const n1 = st.saves.length;
  await nameInput.fill("Third edit");
  await p.waitForTimeout(250); // seen as unsaved, not yet saved (the autosave waits 1 s)
  const r2 = findRow("deal", "sample-deal-2");
  await p.evaluate((row) => window.__baywiseApplyRemote(row), { ...r2, version: r2.version + 5, data: { ...r2.data, inputs: { ...r2.data.inputs, propertyName: "Changed by a colleague" } } });
  await p.waitForTimeout(3500);
  const mine = st.saves.slice(n1).find((s) => s.items.some((i) => i.key === "sample-deal-1"));
  check(mine && mine.items.find((i) => i.key === "sample-deal-1").data.inputs.propertyName === "Third edit", "my edit is saved after the colleague's change arrives");
  check(mine && (mine.changes ?? []).some((c) => /Third edit/.test(JSON.stringify(c.to ?? "")) || /Property/i.test(c.field ?? "")), `and its change-log row is sent with it (${(mine?.changes ?? []).length} row${(mine?.changes ?? []).length === 1 ? "" : "s"}; it used to be dropped)`);
  if (process.env.DEBUG) { const back = st.saves.slice(n1).flatMap((s) => s.items).find((i) => i.key === "sample-deal-2"); const rr = findRow("deal", "sample-deal-2"); if (back) { const A = JSON.stringify(r2.data.inputs), B = back.data.inputs; console.log("DBG item", JSON.stringify({ ...back, data: undefined }), "row sort", r2.sort, "saves:", JSON.stringify(st.saves.slice(n1).map((x) => x.items.map((i) => `${i.kind}/${i.key}@${i.expected_version}`)))); console.log("DBG saved back; name:", B.propertyName, "keys differing:", Object.keys({ ...r2.data.inputs, ...B }).filter((k) => JSON.stringify(r2.data.inputs[k]) !== JSON.stringify(B[k])).join(","), "top keys:", Object.keys({ ...r2.data, ...back.data }).filter((k) => JSON.stringify(r2.data[k]) !== JSON.stringify(back.data[k])).join(","), rr.version, A.length); } }
  check(st.saves.slice(n1).every((s) => !s.items.some((i) => i.key === "sample-deal-2")), "the colleague's record is not saved back");

  // B19: an emptied Hold Period does not stop the screen.
  if (process.env.DEBUG) console.log("DBG labels", JSON.stringify(await aside.locator("label").evaluateAll((els) => els.map((e) => e.textContent.trim()).filter((t) => /hold|exit/i.test(t)))));
  const hold = aside.locator("label", { hasText: "Hold Period" }).locator("xpath=following-sibling::div//input");
  const before = errs.length;
  if (process.env.DEBUG) console.log("DBG html", await aside.locator("label", { hasText: "Hold Period" }).first().evaluate((e) => e.parentElement.outerHTML.slice(0, 700)));
  await hold.fill("");
  await p.waitForTimeout(600);
  if (process.env.DEBUG) console.log("DBG errs after empty", JSON.stringify(errs.slice(before)).slice(0, 600), await p.getByTestId("asset-panel").count());
  await hold.fill("0");
  await p.waitForTimeout(600);
  check(errs.length === before && (await p.getByTestId("asset-panel").count()) === 1 && (await p.locator("main").innerText()).length > 200, `an empty or zero Hold Period leaves the screen working (${errs.slice(before)[0] ?? "no error"})`);
  await hold.fill("4");
  await p.waitForTimeout(400);
  // D4: the City / State / ZIP row fits the panel.
  const zip = await aside.getByLabel("ZIP code").boundingBox(), box = await aside.boundingBox();
  check(zip && box && zip.x + zip.width <= box.x + box.width - 8, "the ZIP box is inside the asset inputs panel");
  await aside.getByRole("button", { name: "Done" }).click();
  await p.waitForTimeout(600);

  // D12: New Portfolio Setup.
  await FX.openSetup(p);
  await p.getByRole("button", { name: "New Portfolio Setup", exact: true }).first().click();
  await p.waitForTimeout(500);
  const dlg = p.getByRole("dialog", { name: "New portfolio setup" });
  await dlg.getByTestId("type-fund").click();
  await p.waitForTimeout(300);
  check(!/name is required/i.test(await dlg.innerText()), "\"name is required\" is not shown before anything is typed");
  const addCur = dlg.getByRole("checkbox", { name: /Add the current deal/ });
  check((await addCur.count()) === 0 || !(await addCur.isChecked()), "\"Add the current deal\" is not ticked for you");
  const stepBefore = await dlg.getByTestId("setup-steps").innerText().catch(() => "");
  await dlg.getByTestId("step-next").click();
  await p.waitForTimeout(300);
  check(/name is required/i.test(await dlg.innerText()) && (await dlg.getByLabel("Portfolio name").count()) === 1, "Next with no name stays on the first step and says the name is needed");
  check(!/\(1\.1\.10\)/.test(await dlg.innerText()) && stepBefore.length > 0, "no version number in the text");
  await dlg.getByRole("button", { name: "Cancel" }).click();
  check(errs.length === before, `no page errors on the desktop walk${errs.length ? ": " + errs[0] : ""}`);
  await ctx.close();

  // ── Phone ──
  const ph = await firmContext(b, { width: 390, height: 844 });
  await ph.p.waitForTimeout(1500);
  const w = await ph.p.evaluate(() => document.documentElement.scrollWidth);
  check(w <= 392, `Home is no wider than the phone's screen: ${w}px`);
  const row = ph.p.getByTestId("action-row").first();
  if (await row.count()) {
    const what = await row.locator("td").nth(2).boundingBox();
    check(what && what.width >= 250, `the column that says what to do is readable: ${Math.round(what?.width ?? 0)}px wide (it was one letter wide)`);
    check((await ph.p.getByTestId("actions-table").locator("thead").isVisible()) === false, "the list is stacked cards, with no column headings");
  } else check(true, "no actions on this fixture's Home");
  const cal = await ph.p.getByTestId("calendar-item").count();
  const calShown = await ph.p.getByTestId("calendar-item").evaluateAll((els) => els.filter((e) => e.offsetParent !== null).length);
  check(cal <= 5 || calShown === 5, `Upcoming Events shows the first 5 of ${cal} on a phone (${calShown} shown)`);
  if (cal > 5) {
    await ph.p.getByTestId("calendar-phone-more").click();
    await ph.p.waitForTimeout(300);
    check((await ph.p.getByTestId("calendar-item").evaluateAll((els) => els.filter((e) => e.offsetParent !== null).length)) === cal, "Show all lists the rest");
  }
  check(ph.errs.length === 0, `no page errors on the phone${ph.errs.length ? ": " + ph.errs[0] : ""}`);
  await ph.ctx.close();

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
