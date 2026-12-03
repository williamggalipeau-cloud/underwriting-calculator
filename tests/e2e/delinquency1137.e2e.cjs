// 1.1.37 Playwright: Property Management → Rent Delinquency (user, 11/30).
// The tab on a sample portfolio with the sample collection records: totals
// against the model, the property manager, status / next step / notes saved
// and logged, the upload from MRI and from an unknown layout, all portfolios.
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { addSampleCredit } = j(R + "/lib/sampleCredit.js");
const { samplePropertyManager } = j(R + "/lib/sampleFund.js");
const SDQ = j(R + "/lib/sampleDelinquency.js");
const RD = j(R + "/lib/rentDelinquency.js");
const FUND = "Model Fund I";
const T = new Date().toISOString().slice(0, 10);
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
// The fixture's sample assets carry no rent roll: give them the sample rent rolls (as phaseH does).
const sp = j(R + "/lib/samplePortfolio.js"); const { TEST_INPUTS } = j(R + "/lib/testScenario.js");
const built = sp.buildSampleDeals(TEST_INPUTS);
data.deals = data.deals.map((d) => { const x = built.find((y) => y.id === d.id); return x ? { ...d, inputs: { ...x.inputs, fundName: d.inputs.fundName } } : d; });
// Managers on every asset but the last (so "Not assigned" shows), then the sample aged report and the sample work.
const cr = addSampleCredit(data.deals, { todayISO: T, funds: data.funds, fundName: FUND });
data.deals = data.deals.map((d, i) => { const m = d.id.startsWith("sample-deal-") && d.id !== "sample-deal-9" ? samplePropertyManager(i) : {}; return cr.updates[d.id] ? { ...d, inputs: { ...d.inputs, ...cr.updates[d.id], ...m } } : d; });
const fundDeals = () => data.deals.filter((d) => d.inputs.fundName === FUND);
data.funds = { ...data.funds, [FUND]: SDQ.withSampleDelinquencyWork(FUND, { ...data.funds[FUND], delinquency: cr.delinquency }, fundDeals(), { todayISO: T }), "Model Fund II": { ...(data.funds[FUND] ?? {}) } };
const tab = RD.delinquencyTab(FUND, data.funds[FUND].delinquency, fundDeals());
const usd = (n) => `$${Math.round(n).toLocaleString("en-US")}`;

const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let saved = null; const changes = [];
let fails = 0; const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  // SHOT=<folder>: phone-width pictures of the tab for the release notes (the checks still run).
  const SHOT = process.env.SHOT || "";
  const ctx = await b.newContext({ viewport: { width: 1500, height: 1100 }, ...(SHOT ? { deviceScaleFactor: 2 } : {}) });
  const shot = async (loc, name) => { if (!SHOT) return; await p.setViewportSize({ width: 430, height: 900 }); await p.waitForTimeout(300); await loc.screenshot({ path: `${SHOT}/${name}.png` }); await p.setViewportSize({ width: 1500, height: 1100 }); await p.waitForTimeout(300); };
  const errs = [];
  await ctx.addInitScript((v) => localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v), JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; changes.push(...(s.changes ?? [])); } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = decodeURIComponent(req.url());
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  await FX.saveLoadUpgrade(p);
  const main = p.locator("main");

  // ── First tab of Property Management ──
  const area = (await p.getByTestId("function-area").evaluateAll((els) => els.map((e) => e.getAttribute("title") ?? ""))).find((t) => t.startsWith("Property Management"));
  check(/^Property Management: Rent Delinquency, Property Taxes, Insurance, Property Condition, Service Contracts$/.test(area ?? ""), `Rent Delinquency is the first tab of Property Management (${area})`);
  await p.getByTestId("working-on").selectOption(FUND);
  await p.waitForTimeout(600);
  await FX.openTab(p, "Rent Delinquency");
  await p.waitForTimeout(1200);
  const rd = main.getByTestId("rent-delinquency");

  // ── Totals, by charge, by manager: the model's figures ──
  check((await rd.getByTestId("dq-pastdue").innerText()).includes(usd(tab.totals.pastDue)) && (await rd.getByTestId("dq-net").innerText()).includes(usd(tab.totals.net)) && (await rd.getByTestId("dq-late60").innerText()).includes(usd(tab.totals.late60)), `tiles: past due ${usd(tab.totals.pastDue)}, net ${usd(tab.totals.net)}, 61+ days ${usd(tab.totals.late60)}`);
  check(/Sample aged receivables/.test(await rd.getByTestId("dq-asof").innerText()) && /Yardi Voyager/.test(await rd.getByTestId("dq-asof").innerText()), "the header names the report: its date, system and file");
  const bc = await rd.getByTestId("dq-bycharge").innerText();
  const cam = tab.byCharge.find((c) => c.key === "cam"), late = tab.byCharge.find((c) => c.key === "late");
  check(cam.pastDue > 0 && late.pastDue > 0 && bc.includes(usd(cam.pastDue)) && bc.includes(usd(late.pastDue)) && /Utilities/.test(bc) && /Repairs billed back/.test(bc), `by charge: CAM ${usd(cam.pastDue)} and late fees ${usd(late.pastDue)} beside rent; every charge type listed`);
  const bm = await rd.getByTestId("dq-bymanager").innerText();
  check(tab.byManager.every((m) => bm.includes(m.manager) && bm.includes(usd(m.pastDue))), `by property manager: ${tab.byManager.map((m) => `${m.manager} ${usd(m.pastDue)}`).join("; ")}`);
  const rows = rd.getByTestId("dq-tenant");
  check((await rows.count()) === tab.tenants.length && (await rd.getByTestId("dq-manager").allInnerTexts()).join("|") === tab.tenants.map((t) => t.manager).join("|"), `every tenant past due is listed with its property manager (${tab.tenants.length})`);
  check((await rd.getByTestId("dq-status-chip").allInnerTexts()).join("|") === tab.tenants.map((t) => RD.statusLabel(t.work.status)).join("|"), "each shows its status");
  check(tab.byManager.some((m) => m.manager === RD.NOT_ASSIGNED) === bm.includes(RD.NOT_ASSIGNED), "an asset with no manager entered reads Not assigned");

  // At phone width nothing on the tab is wider than the screen (tables scroll inside their own box).
  await p.setViewportSize({ width: 430, height: 900 }); await p.waitForTimeout(300);
  const wide = await p.evaluate(() => { const el = document.querySelector('[data-testid="rent-delinquency"]'); return { doc: document.documentElement.scrollWidth, boxes: [...el.querySelectorAll(".rounded-xl, .rounded-lg")].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).length }; });
  const seen = await p.evaluate(() => ["dq-bycharge", "dq-bymanager"].map((id) => { const t = document.querySelector(`[data-testid="${id}"] table`); return t.getBoundingClientRect().right <= window.innerWidth; }));
  check(seen.every(Boolean), "phone width: the by-charge and by-manager tables show all their columns without scrolling");
  check(wide.doc <= 430 && wide.boxes === 0, `phone width: the tab fits the screen (page ${wide.doc}px wide, ${wide.boxes} boxes past the edge)`);
  if (SHOT) await p.screenshot({ path: `${SHOT}/1137-built-view.png`, fullPage: true });
  await p.setViewportSize({ width: 1500, height: 1100 }); await p.waitForTimeout(300);
  // ── Filter by manager ──
  const first = tab.byManager[0];
  await rd.getByTestId("dq-filter-manager").selectOption(first.manager);
  await p.waitForTimeout(300);
  check((await rows.count()) === first.tenants && (await rd.getByTestId("dq-count").innerText()) === `${first.tenants} of ${tab.tenants.length}`, `filter by manager: ${first.manager}'s ${first.tenants} tenant(s)`);
  await rd.getByTestId("dq-filter-manager").selectOption("");

  // ── One tenant: status, next step, note ──
  const t0 = tab.tenants[0];
  await rows.first().getByRole("button").first().click();
  await p.waitForTimeout(300);
  const det = rd.getByTestId("dq-detail");
  check((await det.getByTestId("dq-status").inputValue()) === t0.work.status && (await det.getByTestId("dq-nextby").inputValue()) === t0.work.nextBy && (await det.getByTestId("dq-note").count()) === t0.work.history.length, "opened: the sample status, next step and notes");
  check((await det.getByTestId("dq-detail-manager").innerText()).includes(t0.manager) && /CAM/.test(await det.getByTestId("dq-charges").innerText()) && /Late fees/.test(await det.getByTestId("dq-charges").innerText()), "opened: the property manager and the charges behind the balance");
  const to = t0.work.status === "writeoff" ? "legal" : "writeoff";
  await det.getByTestId("dq-status").selectOption(to);
  await p.waitForTimeout(300);
  await det.getByTestId("dq-nextby").fill("2027-01-15");
  await det.getByTestId("dq-note-text").fill("Spoke with the owner; proposal to the committee.");
  await det.getByTestId("dq-note-add").click();
  await p.waitForTimeout(400);
  check((await rows.first().getByTestId("dq-status-chip").innerText()) === RD.statusLabel(to) && /next step by 1\/15\/2027/.test(await rows.first().innerText()), "the row shows the new status and next step");
  const notes = await det.getByTestId("dq-note").allInnerTexts();
  check(notes.length === t0.work.history.length + 2 && /Spoke with the owner/.test(notes[0]) && /t@example\.com/.test(notes[0]) && new RegExp(`→ ${RD.statusLabel(to)}`).test(notes[1]), "the note and the status change are in the history, newest first, with the day and the person");

  await shot(rows.first(), "1137-built-tenant");
  await p.waitForTimeout(6000);
  const w = saved?.new_data?.funds?.[FUND]?.delinquency?.work?.[t0.tenantCode];
  check(w && w.status === to && w.nextBy === "2027-01-15" && w.history.length === t0.work.history.length + 2 && w.history.at(-1).by === "t@example.com", "saved on the portfolio: status, next step and the two new history entries");
  check(JSON.stringify(saved.new_data.funds[FUND].delinquency.months) === JSON.stringify(data.funds[FUND].delinquency.months), "saved: the reports themselves are unchanged");
  const fields = changes.filter((c) => c.area === "Rent delinquency").map((c) => c.field);
  check(["Collection status", "Next step by", "Collection note"].every((f) => fields.includes(f)) && changes.some((c) => c.field === "Collection status" && c.to === RD.statusLabel(to) && c.item?.includes(t0.tenant)), `change log: status, next step and note, each its own line naming the tenant (${fields.join(", ")})`);

  // ── Upload from MRI: the same upload, the system recorded ──
  await rd.getByTestId("delinquency-system").selectOption("mri");
  await p.waitForTimeout(300);
  await rd.getByLabel("Upload aged receivables").setInputFiles(`${R}/docs/sample-mri/aged-delinquency-2026-10.csv`);
  await p.waitForTimeout(700);
  const draft = main.getByTestId("delinquency-draft");
  check(/8 rows as of 2026-10-31/.test(await draft.innerText()) && /Over 90 column only/.test(await draft.innerText()), `MRI report read: ${(await draft.innerText()).slice(0, 90).replace(/\s+/g, " ")}`);
  await draft.getByRole("button", { name: "Cancel" }).click();

  // ── An unknown layout: matched by hand ──
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "dq-")), "ledger-export.csv");
  const a1 = fundDeals().find((d) => d.id === "sample-deal-2"), u = a1.inputs.units.find((x) => x.leaseStatus === "occupied" && x.tenantName);
  fs.writeFileSync(tmp, `Receivables\nas of 11/30/2026\n\nBldg,Who,Space,What,Under 30,Month 2,Month 3,Older,Sum\n"${a1.inputs.propertyName}","${u.tenantName}",${u.name},rent,100,50,25,10,185\nGrand Total,,,,100,50,25,10,185\n`);
  await rd.getByTestId("delinquency-system").selectOption("other");
  await rd.getByLabel("Upload aged receivables").setInputFiles(tmp);
  await p.waitForTimeout(700);
  const match = main.getByTestId("delinquency-match");
  check((await match.count()) === 1, "an unknown layout opens the column matching form");
  for (const [label, col] of [["Property code", "Bldg"], ["Tenant name", "Who"], ["Unit", "Space"], ["Charge code", "What"], ["1–30 days", "Under 30"], ["31–60 days", "Month 2"], ["61–90 days", "Month 3"], ["Over 90 days (when the report stops there)", "Older"], ["Total", "Sum"]]) await match.getByLabel(`Column for ${label}`, { exact: true }).selectOption(col);
  await match.getByRole("button", { name: "Read the report" }).click();
  await p.waitForTimeout(600);
  check(/1 rows as of 2026-11-30/.test(await draft.innerText()) && !/Choose asset|Choose unit/.test(await draft.innerText()), "with the columns matched it reads, and finds the asset and unit by name");
  await draft.getByRole("button", { name: /^Save / }).click();
  await p.waitForTimeout(800);
  check(/Other/.test(await rd.getByTestId("dq-asof").innerText()) && /ledger-export\.csv/.test(await rd.getByTestId("dq-asof").innerText()) && (await rd.getByTestId("dq-pastdue").innerText()).includes("$185"), "saved: the tab is on the new report, from Other, uploaded by this user");
  check((await rd.getByTestId("dq-month").locator("option").count()) === 3, "three reports to choose from");

  // ── All portfolios ──
  // 1.3.2 (the "All portfolios" rule, lib/tabs.js PORTFOLIO_FIRST_TABS): in a firm with more than one portfolio every
  // Property Management page asks for a portfolio first and shows no figures, so the roll-up across portfolios is no
  // longer what this page opens on. Choosing the portfolio brings the same report back, each tenant naming it.
  await p.getByTestId("working-on").selectOption("");
  await p.waitForTimeout(700);
  const ask = main.getByTestId("choose-portfolio");
  const askOpts = await ask.getByTestId("choose-portfolio-option").allInnerTexts();
  check((await ask.count()) === 1 && askOpts.length > 1 && askOpts.some((o) => o.includes(FUND)) && (await main.getByTestId("rent-delinquency").count()) === 0 && !/\$\d/.test(await main.innerText()), `all portfolios: the page asks which portfolio (${askOpts.length} to choose from) and shows no figures`);
  await ask.getByTestId("choose-portfolio-option").filter({ hasText: FUND }).first().click();
  await p.waitForTimeout(700);
  check((await p.getByTestId("working-on").inputValue()) === FUND && (await rd.getByTestId("dq-pastdue").innerText()).includes("$185") && (await rd.getByTestId("dq-rollup").count()) === 0, "choosing Model Fund I shows its report again ($185), one portfolio and so no roll-up table");
  check((await rows.count()) > 0 && /ledger-export\.csv/.test(await rd.getByTestId("dq-asof").innerText()), "and its tenants are listed from the report just saved");

  // ── Rent Roll: the line and the link ──
  await FX.openTab(p, /^Rent Roll/);
  await p.waitForTimeout(1200);
  const line = main.getByTestId("delinquency-line");
  check(/as of 11\/30\/2026/.test(await line.innerText()) && (await main.getByTestId("delinquency-tenants").count()) === 0, `Rent Roll: one line (${(await line.innerText()).replace(/\s+/g, " ")}), no tables`);
  await main.getByTestId("delinquency-open").click();
  await p.waitForTimeout(900);
  check((await main.getByTestId("rent-delinquency").count()) === 1, "its link opens Rent Delinquency");

  await p.waitForTimeout(4000);
  const dq = saved?.new_data?.funds?.[FUND]?.delinquency;
  check(dq && dq.mapping.system === "other" && dq.mapping.columns?.d30 === "Under 30" && dq.months["2026-11-30"]?.system === "other" && dq.months["2026-11-30"].by === "t@example.com" && dq.work?.[t0.tenantCode]?.status === to, "saved: the system, the matched columns (kept for next month), the new report with who uploaded it, and the earlier work kept");
  console.log("errors", errs);
  if (errs.length) fails++;
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  await b.close(); process.exitCode = fails ? 1 : 0;
})();
