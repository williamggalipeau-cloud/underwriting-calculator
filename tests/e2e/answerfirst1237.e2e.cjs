// 1.2.37, design step 3, sixth part (user, 12/3: "Ok to build as recommended"; "do it!"): Leases and the Document
// Library open on the answer. Leases: how many, how many abstracted, and the dates coming up; four figures; then the
// views, with adding a lease in a fold. Document Library: how many and where, and what awaits review; the counts you
// can press; uploading and the filters in folds. Supabase is mocked.
const { chromium } = require("playwright");
const fs = require("fs");
const FX = require("./fixture.cjs");
const S = FX.outDir();
const R = FX.R;
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
// 1.1.13: these flows read, compare and apply documents that differ from the model, so they use the
// test-only copies (tests/fixtures/deal-docs). The documents the app loads tie to Model Fund I and are
// checked in tests/node/sampleTieOut.test.cjs and tests/e2e/sampleSync.e2e.cjs.
const D = R + "/tests/fixtures/deal-docs";
const abs = (n) => JSON.parse(fs.readFileSync(`${D}/abstracts/${n}.json`));
const lease02 = JSON.parse(fs.readFileSync(R + "/tests/fixtures/sample-leases/abstracts/02-airport-flex-park-desert-aero.json"));
const LEASE_ID = "00000000-0000-0000-0000-0000000000aa";
const leases = [{ id: LEASE_ID, workspace_id: "w1", deal_id: "sample-deal-1", unit_ids: [], tenant: "Desert Aero Parts LLC", title: "", files: [{ path: "w1/x/a.pdf", name: "02.pdf", size: 9, kind: "lease" }], status: "abstracted", abstract: lease02, created_at: "2026-11-22T00:00:00Z" }];
let seq = 0;
const mkDoc = (n, extra = {}) => ({ id: `00000000-0000-0000-0000-00000000${String(100 + ++seq)}`, workspace_id: "w1", deal_id: "sample-deal-1", fund_name: "Model Fund I", doc_type: abs(n).doc_type, title: abs(n).title, lease_id: null, files: [{ path: `w1/sample-deal-1/x/${n}.pdf`, name: `${n}.pdf`, size: 20000 }], status: "abstracted", abstract: abs(n), applied_fields: {}, created_at: "2026-11-22T00:00:00Z", created_by_email: "t@example.com", ...extra });
const docs = [
  mkDoc("airport-flex-t12"), mkDoc("airport-flex-ic-memo"), mkDoc("airport-flex-psa"), mkDoc("airport-flex-insurance-desert-aero", { lease_id: LEASE_ID }),
  mkDoc("model-fund-i-lpa", { deal_id: null }),
  { ...mkDoc("airport-flex-om"), status: "uploaded", abstract: null },
];
const omId = docs[5].id;
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let saved = null; const uploads = [];
const allChanges = []; // 1.1.36: each record save carries only its own change-log lines, so they are collected across saves
let fails = 0; const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
  const LV = j(R + "/lib/leaseViews.js");
  for (const [vp, name] of [[{ width: 390, height: 844 }, "a phone"], [{ width: 1440, height: 1000 }, "a computer"]]) {
    const ctx = await b.newContext({ viewport: vp });
    const errs = [];
    await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
    const DB = require("./mockFirm.cjs").mockFirm(JSON.parse(JSON.stringify(ws)));
    await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
      const req = r.request(); const u = decodeURIComponent(req.url());
      const m = DB.handle(req);
      if (m) return r.fulfill(m);
      let body = "[]";
      if (u.includes("/rpc/claim_invites")) body = "0";
      else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
      else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
      else if (u.includes("/deal_documents")) body = JSON.stringify(docs);
      else if (u.includes("/lease_documents")) body = JSON.stringify(leases);
      r.fulfill({ status: 200, contentType: "application/json", body });
    });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(FX.BASE_URL);
    await p.waitForTimeout(3500);
    const main = p.locator("main");
    const tab = async (t) => { if (vp.width < 600) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(300); } await FX.openTab(p, t); await p.waitForTimeout(1500); };
    const y = async (l) => (await l.first().boundingBox()).y;
    const noSideScroll = async () => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;

    // ── Leases ──
    await tab("Current Leases");
    await main.getByTestId("leases-answer").scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -120)); await p.waitForTimeout(200);
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/leases1237-${vp.width < 600 ? "phone" : "wide"}.png` });
    const la = main.getByTestId("leases-answer"), lt = main.getByTestId("leases-tiles"), tabs = main.getByRole("tablist").last(), add = main.getByTestId("leases-fold-add");
    check((await y(main.getByRole("heading", { name: "Current Leases", exact: true }))) < (await y(la)) && (await y(la)) < (await y(lt)) && (await y(lt)) < (await y(tabs)) && (vp.width < 640 ? !(await add.first().isVisible().catch(() => false)) : (await y(tabs)) < (await y(add))), `${name}, Leases: the order is the title, the answer, four figures, the views, then Add a lease (not shown on a phone, 1.3.3)`);
    const mine = leases.filter((l) => l.deal_id === "sample-deal-1"), abst = mine.filter((l) => l.abstract).length;
    check((await main.getByTestId("leases-answer-count").innerText()).trim() === `${mine.length} lease${mine.length === 1 ? "" : "s"}` && (await main.getByTestId("leases-answer-line").innerText()).trim() === `${abst} abstracted, ${mine.length - abst} waiting for an abstract`, `${name}, Leases: the answer is the asset's leases and how many are abstracted (${mine.length}, ${abst})`);
    const tl = await lt.getByTestId("leases-tile").evaluateAll((ds) => ds.map((d) => d.querySelector("p").textContent)), tv = await lt.getByTestId("leases-tile-value").allInnerTexts();
    check(tl.join(", ") === "Abstracted, Dates within 90 days, Dates past, Risk flags" && tv[0] === `${abst} of ${mine.length}`, `${name}, Leases: four figures under it (${tl.join(", ")})`);
    check(Number(tv[3]) === LV.riskFlags(mine, {}).length, `${name}, Leases: the risk flags figure is the count the Risk flags view lists (${tv[3]})`);
    await main.getByRole("tab", { name: "Critical dates" }).click(); await p.waitForTimeout(500);
    const cd = (await main.getByTestId("critical-dates").innerText()), mm = /(\d+) dates · (\d+) past · (\d+) within 90 days/.exec(cd);
    check(!!mm && Number(tv[2]) === Number(mm[2]) && Number(tv[1]) === Number(mm[3]), `${name}, Leases: the dates figures are the ones the Critical dates view opens on (${tv[2]} past, ${tv[1]} within 90 days; the view: ${mm ? mm[0] : "not found"})`);
    const chip = main.getByTestId("leases-answer-dates"), st = await chip.getAttribute("data-status"), ct = (await chip.innerText()).trim();
    check(mm && ((Number(mm[2]) > 0 && st === "bad" && ct === `${mm[2]} date${mm[2] === "1" ? "" : "s"} past`) || (Number(mm[2]) === 0 && Number(mm[3]) > 0 && st === "warn" && ct === `${mm[3]} date${mm[3] === "1" ? "" : "s"} within 90 days`) || (Number(mm[2]) === 0 && Number(mm[3]) === 0 && st === "good" && ct === "No dates within 90 days")), `${name}, Leases: the answer says what is past or coming up ("${ct}")`);
    await main.getByRole("tab", { name: /^Leases \(/ }).click(); await p.waitForTimeout(400);
    if (vp.width < 640) check(!(await add.isVisible().catch(() => false)) && !(await main.getByRole("button", { name: /^Upload lease/ }).isVisible().catch(() => false)), `${name}, Leases: adding a lease is for a computer, so its fold is not shown (1.3.3)`);
    else {
      check(!(await add.evaluate((d) => d.open)) && (await main.getByTestId("leases-fold-add-summary").innerText()).trim() === "The lease's PDF and the units it covers", `${name}, Leases: Add a lease is a fold, closed when the asset has a lease`);
      await add.locator("summary").click(); await p.waitForTimeout(300);
      check(await main.getByRole("button", { name: /^Upload lease/ }).isVisible() && await main.getByPlaceholder("Tenant name").isVisible(), `${name}, Leases: Open shows the upload form, as before`);
    }
    const ab = await la.boundingBox();
    check(ab.y + ab.height < vp.height, `${name}, Leases: the answer is on the first screen, without scrolling`);
    check(await noSideScroll(), `${name}, Leases: nothing runs off the side`);


    // ── Document Library ──
    await tab("Documents");
    await main.getByTestId("docs-answer").scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -120)); await p.waitForTimeout(200);
    await p.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/docs1237-${vp.width < 600 ? "phone" : "wide"}.png` });
    const da = main.getByTestId("docs-answer"), dc = main.getByTestId("docs-counts"), fu = main.getByTestId("docs-fold-upload"), ff = main.getByTestId("docs-fold-filters"), lib = main.getByTestId("doc-library");
    check((await y(main.getByRole("heading", { name: "Document Library" }))) < (await y(da)) && (await y(da)) < (await y(dc)) && (vp.width < 640 ? !(await fu.first().isVisible().catch(() => false)) && (await y(dc)) < (await y(ff)) : (await y(dc)) < (await y(fu)) && (await y(fu)) < (await y(ff))) && (await y(ff)) < (await y(lib)), `${name}, Documents: the order is the title, the answer, the counts, Upload, Filter and group, then the list (no Upload on a phone, 1.3.3)`);
    const n = async (k) => Number((await main.getByTestId(`doc-count-${k}`).locator("b").innerText()).trim());
    const all = await n("all"), pf = await n("portfolio"), as = await n("asset"), ls = await n("leases"), rv = await n("review");
    check((await main.getByTestId("docs-answer-count").innerText()).trim() === `${all} documents` && all === docs.length + leases.length, `${name}, Documents: the answer is every document filed, leases included (${all})`);
    check((await main.getByTestId("docs-answer-line").innerText()).trim() === `${pf} at portfolio level, ${as} at asset level, ${ls} lease${ls === 1 ? "" : "s"}` && pf + as === all, `${name}, Documents: under it, where they are filed; the two levels add up to the total (${pf} + ${as} = ${all})`);
    const rc = main.getByTestId("docs-answer-review");
    check((await rc.innerText()).trim() === (rv > 0 ? `${rv} awaiting review` : "Nothing awaiting review") && (await rc.getAttribute("data-status")) === (rv > 0 ? "warn" : "good"), `${name}, Documents: it says what awaits review, the same count as the button under it (${rv})`);
    check((vp.width < 640 || !(await fu.evaluate((d) => d.open))) && !(await ff.evaluate((d) => d.open)), `${name}, Documents: Upload and Filter and group are folds, closed when the library has documents`);
    const fs0 = (await main.getByTestId("docs-fold-filters-summary").innerText()).trim();
    check(fs0 === `${all} of ${all} shown · no filter · grouped by portfolio`, `${name}, Documents: the filter fold says what is shown ("${fs0}")`);
    await main.getByTestId("doc-count-review").click(); await p.waitForTimeout(400);
    const rowsNow = await lib.getByTestId("doc-row").count(), fs1 = (await main.getByTestId("docs-fold-filters-summary").innerText()).trim();
    check(rowsNow === rv && fs1 === `${rv} of ${all} shown · 1 filter on · grouped by portfolio` && (await main.getByTestId("docs-answer-count").innerText()).trim() === `${all} documents`, `${name}, Documents: pressing "awaiting review" lists those ${rv}; the fold says 1 filter on; the answer does not change ("${fs1}")`);
    await main.getByTestId("doc-count-all").click(); await p.waitForTimeout(300);
    await ff.locator("summary").click(); await p.waitForTimeout(300);
    check(await main.getByLabel("Filter asset").isVisible() && await main.getByLabel("Group by").isVisible(), `${name}, Documents: Open shows the filters, as before`);
    await main.getByLabel("Group by").selectOption("asset"); await p.waitForTimeout(300);
    check((await main.getByTestId("docs-fold-filters-summary").innerText()).trim() === `${all} of ${all} shown · no filter · grouped by asset` && await ff.evaluate((d) => d.open), `${name}, Documents: the fold's line follows the grouping, and the fold stays open`);
    if (vp.width < 640) check(!(await main.getByTestId("doc-upload").getByRole("button", { name: "Upload", exact: true }).isVisible().catch(() => false)), `${name}, Documents: uploading is for a computer, so its form is not shown (1.3.3)`);
    else {
      await fu.locator("summary").click(); await p.waitForTimeout(300);
      check(await main.getByTestId("doc-upload").getByRole("button", { name: "Upload", exact: true }).isVisible(), `${name}, Documents: Open shows the upload form, as before`);
    }
    const db = await da.boundingBox();
    check(db.y + db.height < vp.height, `${name}, Documents: the answer is on the first screen, without scrolling`);
    check(await noSideScroll(), `${name}, Documents: nothing runs off the side`);
    check(errs.length === 0, `${name}: no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
