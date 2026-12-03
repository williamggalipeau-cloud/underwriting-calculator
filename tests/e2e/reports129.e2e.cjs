// 1.2.9 Playwright (user, 12/1): one Reports screen with no inner tabs; the Performance Report's four parts,
// any of which can be left out; the Custom Report (a row per asset, a total, a chart), saved, run and filed;
// issued reports and custom runs listed under the report and in the Document Library. On what is saved.
// Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const os = require("os"), fs = require("fs"), path = require("path");
const FX = require("./fixture.cjs");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "r129-"));
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const num = (s) => Number(String(s).replace(/[^0-9.-]/g, "")) || 0;
const open = async (b, viewport, role = "owner") => {
  const ws = { id: "w1", name: "Model Fund I", version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, acceptDownloads: true });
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
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  return { p, errs, ctx };
};
const sd = () => saved?.new_data ?? saved?.data;
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(500); };
const tab = async (p, name) => {
  if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); }
  await FX.openTab(p, name);
  await p.waitForTimeout(1500);
};
const cells = async (loc) => (await loc.locator("td").allInnerTexts()).map((t) => t.trim());
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
const pdfText = async (p, click, name) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), click()]); const f = path.join(TMP, name); await d.saveAs(f); return execFileSync("pdftotext", ["-layout", f, "-"]).toString(); };

(async () => {
  const b = await chromium.launch();
  {
    const { p, errs, ctx } = await open(b, { width: 1280, height: 900 });
    await tab(p, /^Reports/);
    const rp = p.getByTestId("reports");
    const kind = rp.getByTestId("report-kind");

    // ── One screen, one chooser ──
    check((await rp.locator('[role="tablist"]').count()) === 0 && (await kind.locator("option").allInnerTexts()).join("|") === "Performance Report|Risk Report|Custom Report" && (await kind.inputValue()) === "performance", "Reports: no inner tabs; one chooser with Performance Report, Risk Report and Custom Report, opening on the Performance Report");
    check((await rp.getByLabel("Portfolio").count()) === 1 && (await rp.getByLabel("Report on").count()) === 1 && (await rp.getByLabel("Quarter").count()) === 1, "beside it: the portfolio, the whole portfolio or one asset, and the quarter");

    // ── The four parts ──
    const parts = rp.getByTestId("report-parts");
    check((await parts.locator('[data-testid^="report-part-"]:not([data-testid="report-part-picker"])').count()) === 3 && /Performance/.test(await rp.getByTestId("report-part-picker").innerText()), "the Performance Report shows Operations, Debt and risk, and Activity under the performance figures");
    const av = parts.getByTestId("part-table-available"), avRows = av.locator("tbody tr"), nAv = await avRows.count();
    let sfSum = 0; for (let i = 0; i < nAv; i++) sfSum += num((await cells(avRows.nth(i)))[2]);
    check(nAv > 0 && sfSum === num((await cells(av.getByTestId("part-total-available")))[2]), `Operations: units able to lease at the quarter end, and their SF adds up to the total row (${nAv} units, ${sfSum.toLocaleString("en-US")} SF)`);
    const loans = parts.getByTestId("part-table-loans"), lr = loans.locator("tbody tr"); let loanSum = 0; for (let i = 0; i < (await lr.count()); i++) loanSum += num((await cells(lr.nth(i)))[2]);
    check((await lr.count()) > 0 && Math.abs(loanSum - num((await cells(loans.getByTestId("part-total-loans")))[2])) <= (await lr.count()), `Debt and risk: each loan with its maturity, adding up to the total (${await lr.count()} loans)`);
    check(/The detail is in the Risk Report/.test(await parts.getByTestId("part-pointer-debt").innerText()) && (await parts.getByTestId("part-table-watch").count()) === 1, "it carries the watch list and points to the Risk Report for the detail");
    check((await parts.getByTestId("part-table-purchases").locator("tbody tr").count()) > 0 && (await parts.getByTestId("part-table-coming").count()) === 1 && (await parts.getByTestId("part-table-memos").count()) === 1, "Activity: purchases closed in the quarter, IC memos, and what is coming next");
    check((await parts.getByTestId("part-empty-sold").count()) === 1, "a table with nothing to show says so in words");

    // ── Leave a part out ──
    await parts.getByTestId("part-on-activity").uncheck();
    await p.waitForTimeout(600);
    check((await parts.getByTestId("report-part-activity").count()) === 0 && (await parts.getByTestId("report-part-operations").count()) === 1, "unticking Activity takes it out of the report");
    await save(p);
    const fund = () => sd()?.funds?.["Model Fund I"], q = "2026-Q3";
    check((fund()?.reports?.drafts?.[q]?.omit ?? []).join() === "activity", `saved: the part left out is kept with the quarter's draft (${JSON.stringify(fund()?.reports?.drafts?.[q]?.omit)})`);
    const txt = await pdfText(p, () => rp.getByRole("button", { name: /PDF \(draft\)/ }).click(), "perf-less.pdf");
    check(/Performance Report/.test(txt) && /Able to lease at the quarter end/.test(txt) && /Loans and maturities/.test(txt) && !/Purchases closed in the quarter/.test(txt), "the PDF is headed Performance Report and holds Operations and Debt and risk, not the part left out");
    await parts.getByTestId("part-on-activity").check();
    await p.waitForTimeout(600);

    // ── Issue: frozen with its parts, and listed ──
    const before = (await rp.getByTestId("shelf-row").count());
    await rp.getByRole("button", { name: "Issue report" }).click();
    await p.waitForTimeout(800);
    await save(p);
    const issued = (fund()?.reports?.issued ?? []).filter((x) => x.quarter === q && !x.assetId).at(-1);
    check(/v\d+ · Performance Report/.test(await rp.getByTestId("issued-report").last().innerText()) && (issued?.report?.parts ?? []).map((x) => x.key).join() === "operations,debt,activity", "issued: listed as a Performance Report, and saved with its three added parts as they stood");
    check((await rp.getByTestId("shelf-row").count()) === before + 1 && /Performance Report/.test(await rp.getByTestId("shelf-row").first().innerText()), "and it joins the list of issued reports under the report");

    // ── One asset ──
    await rp.getByLabel("Report on").selectOption({ index: 1 });
    await p.waitForTimeout(1500);
    const ar = rp.getByTestId("asset-report");
    check((await ar.getByTestId("part-table-rentroll").locator("tbody tr").count()) > 0 && (await ar.getByTestId("part-table-recourse").count()) === 1 && (await ar.getByTestId("part-table-purchases").count()) === 0, "one asset: the same parts, with its rent roll at the quarter end and its loan's recourse");
    await rp.getByLabel("Report on").selectOption("");
    await p.waitForTimeout(800);

    // ── Risk Report ──
    await kind.selectOption("risk");
    await p.waitForTimeout(1500);
    check((await rp.getByTestId("risk-report").count()) === 1 && /Performance Report/.test(await rp.getByTestId("risk-pointer").innerText()) && (await rp.getByLabel("Report on").count()) === 0 && (await rp.getByTestId("report-parts").count()) === 0, "Risk Report: its own screen from the same chooser, pointing back to the Performance Report");

    // ── Custom Report ──
    await kind.selectOption("custom");
    await p.waitForTimeout(1500);
    const cr = rp.getByTestId("custom-report");
    const rows = cr.getByTestId("part-table-custom").locator("tbody tr"), n = await rows.count();
    let vSum = 0; for (let i = 0; i < n; i++) vSum += num((await cells(rows.nth(i)))[1]);
    const total = await cells(cr.getByTestId("part-total-custom"));
    check(n > 1 && vSum === num(total[1]) && total[0] === `Total (${n} assets)` && total[2] === "", `Custom Report: a row per asset and a total; values add up; a return has no total (${n} assets, $${vSum.toLocaleString("en-US")})`);
    check((await cr.getByTestId("custom-bar").count()) === n && /Value by asset/.test(await cr.getByTestId("custom-chart").innerText()), "one chart: the chosen measure, a bar per asset");
    const headers = async () => (await cr.getByTestId("part-table-custom").locator("th").allInnerTexts()).map((t) => t.trim());
    const h0 = await headers();
    await cr.getByTestId("custom-measure-loan").click();
    await cr.getByTestId("custom-measure-irr").click();
    await p.waitForTimeout(500);
    const h1 = await headers();
    check(h0.includes("IRR") && !h0.includes("Loan") && h1.includes("Loan") && !h1.includes("IRR"), `measures switch on and off (${h1.join(", ")})`);
    await cr.getByTestId("custom-quarters").selectOption("1");
    await cr.getByTestId("custom-chart-pick").selectOption("loan");
    await p.waitForTimeout(500);
    check(/Loan by asset/.test(await cr.getByTestId("custom-chart").innerText()) && /2026 Q3/.test(await cr.getByTestId("custom-result").locator("h3").innerText()) && !/ to /.test(await cr.getByTestId("custom-result").locator("h3").innerText()), "the period and the charted measure are chosen");
    const boxes = cr.getByTestId("custom-asset");
    await boxes.nth(0).uncheck();
    await p.waitForTimeout(500);
    check((await rows.count()) === n - 1, "an unticked asset leaves the report");
    await cr.getByTestId("custom-name").fill("Loans by asset (test)");
    await cr.getByTestId("custom-file-btn").click();
    await p.waitForTimeout(800);
    await save(p);
    const rs = fund()?.reports ?? {}, mine = (rs.custom ?? []).find((x) => x.name === "Loans by asset (test)"), run = (rs.customRuns ?? []).find((x) => x.reportId === mine?.id);
    check(!!mine && mine.quarters === 1 && mine.chart === "loan" && mine.assetIds?.length === (await boxes.count()) - 1 && mine.measures.includes("loan") && !mine.measures.includes("irr"), "saved: the report keeps its assets, the length of its period, its measures and its chart");
    check(!!run && run.by === "t@example.com" && run.result.rows.length === n - 1 && Math.abs(run.result.total.loan - run.result.rows.reduce((t, r) => t + r.values.loan, 0)) < 1, "saved: the run is filed with who ran it, a row per asset, and a total that is their sum");
    check((await cr.getByTestId("custom-saved-row").filter({ hasText: "Loans by asset (test)" }).count()) === 1 && (await cr.getByTestId("custom-run-row").filter({ hasText: "Loans by asset (test)" }).count()) === 1, "on screen: listed under saved custom reports and under filed runs");
    await cr.getByTestId("custom-run-row").filter({ hasText: "Loans by asset (test)" }).getByTestId("custom-run-open").click();
    await p.waitForTimeout(600);
    check(/figures are as they stood that day/.test(await cr.getByTestId("custom-run-banner").innerText()) && (await cr.getByTestId("custom-measures").count()) === 0, "a filed run opens as it stood, without the builder");
    const ctxt = await pdfText(p, () => cr.getByTestId("custom-pdf").click(), "custom.pdf");
    check(/Loans by asset \(test\)/.test(ctxt) && /Loan by asset/.test(ctxt) && /Total \(\d+ assets\)/.test(ctxt) && /run v1/.test(ctxt), "its PDF: the name, the chart, the table with its total, and the run it is");

    // ── The Document Library ──
    await tab(p, "Documents");
    const lib = p.getByTestId("report-files");
    const libRows = lib.getByTestId("report-file");
    check((await libRows.count()) >= 2 && (await lib.locator('[data-kind="custom"]').filter({ hasText: "Loans by asset (test)" }).count()) === 1 && (await lib.locator('[data-kind="performance"]').count()) >= 1 && num(await lib.getByTestId("report-files-count").innerText()) === (await libRows.count()), `Document Library: issued reports and filed custom runs are listed (${await libRows.count()})`);
    await lib.locator('[data-kind="custom"]').filter({ hasText: "Loans by asset (test)" }).getByTestId("report-file-open").click();
    await p.waitForTimeout(2000);
    check((await p.getByTestId("reports").getByTestId("report-kind").inputValue()) === "custom" && /Loans by asset \(test\)/.test(await p.getByTestId("custom-run-banner").innerText()), "Open goes to that run on the Reports screen");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── A phone ──
  {
    const { p, errs, ctx } = await open(b, { width: 390, height: 844 });
    await tab(p, /^Reports/);
    const rp = p.getByTestId("reports");
    check((await rp.getByTestId("report-parts").count()) === 1 && (await noSideScroll(p)), "phone: the Performance Report with its parts, and the page does not scroll sideways");
    await rp.getByTestId("report-kind").selectOption("custom");
    await p.waitForTimeout(1200);
    const chip = await rp.getByTestId("custom-measure-value").boundingBox();
    check((await rp.getByTestId("custom-bar").count()) > 0 && chip.height >= 32 && (await noSideScroll(p)), `phone: the Custom Report with its chart; measures are easy to tap (${Math.round(chip.height)}px); no sideways scroll`);
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── A viewer ──
  {
    const { p, ctx } = await open(b, { width: 1280, height: 900 }, "viewer");
    await tab(p, /^Reports/);
    const rp = p.getByTestId("reports");
    check((await rp.getByTestId("report-kind").locator("option").allInnerTexts()).join("|") === "Performance Report|Custom Report" && (await rp.getByTestId("part-on-activity").isDisabled()) && (await rp.getByRole("button", { name: "Issue report" }).count()) === 0, "a viewer: no Risk Report, cannot leave a part out, cannot issue");
    await rp.getByTestId("report-kind").selectOption("custom");
    await p.waitForTimeout(1200);
    check((await rp.getByTestId("custom-save").count()) === 0 && (await rp.getByTestId("part-table-custom").count()) === 1, "a viewer can build a custom report on screen but cannot save or file one");
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
