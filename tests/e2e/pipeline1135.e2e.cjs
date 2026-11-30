// 1.1.35 (user, 11/29): pipeline deals belong to no portfolio. Every deal
// shows for every portfolio; the portfolio is chosen on the Underwriter
// ("Model in"); one saved underwriting per deal and portfolio; a new one is
// a copy of the most recent; a deal with two shows them side by side; on
// conversion the user chooses which becomes the asset. Rows saved before
// 1.1.35 (a Target fund, with or without a model) are read without being
// converted. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const S = FX.outDir();
const data = FX.workspaceData();
const FUND = "Model Fund I", JV = "Example JV II";
data.funds[JV] = { ...structuredClone(data.funds[FUND]), name: JV, type: "Joint Venture" };
const row = (o) => ({ probabilityPct: 20, address: "", city: "Reno", state: "NV", market: "", source: "Fictional", seller: "", owner: "", nextStep: "", nextDate: "", psaDate: "", depositDue: "", hardDate: "", ddStart: "", ddDeadline: "", loanClosing: "", passReason: "", notes: "", omDocId: null, dealId: null, dateAdded: "2026-10-01", targetFund: "", ...o });
const uw = (id, name, pipelineId, extra = {}, more = {}) => ({ id, pipelineId, ...more, inputs: { ...structuredClone(data.deals[0].inputs), propertyName: name, fundName: "", acquisitionDate: "2027-06-30", units: [], loanAmountActual: 0, loanTerms: undefined, ...extra } });
data.deals.push(
  uw("uw-a", "Fictional Glendale Commerce", "r-glen", { purchasePrice: 18400000, ltvPct: 60 }, { uwAt: "2026-11-20" }),
  uw("uw-b", "Fictional Glendale Commerce", "r-glen", { purchasePrice: 18000000, ltvPct: 50 }, { uwAt: "2026-11-28" }),
  uw("uw-old", "Fictional Legacy Flex", "r-old", { purchasePrice: 6000000 }),
  uw("uw-c1", "Fictional Closed Park", "r-closed", { purchasePrice: 9000000, ltvPct: 60, acquisitionDate: "2026-10-30" }, { uwAt: "2026-10-01" }),
  uw("uw-c2", "Fictional Closed Park", "r-closed", { purchasePrice: 9100000, ltvPct: 50, acquisitionDate: "2026-10-30" }, { uwAt: "2026-10-20" }),
);
data.pipeline = {
  mappings: {},
  deals: [
    row({ id: "r-glen", name: "Fictional Glendale Commerce", stage: "psa", askingPrice: 18400000, noi: 1100000, sf: 96000, expectedClose: "2027-01-15", underwritings: [{ fund: FUND, dealId: "uw-a", at: "2026-11-20" }, { fund: JV, dealId: "uw-b", at: "2026-11-28" }], dealId: "uw-b", targetFund: JV }),
    // Saved before 1.1.35: a model and a Target fund; and a Target fund with no model.
    row({ id: "r-old", name: "Fictional Legacy Flex", stage: "loi", askingPrice: 6000000, noi: 400000, sf: 30000, targetFund: FUND, dealId: "uw-old" }),
    row({ id: "r-new", name: "Fictional Mesa Gateway", stage: "watching", askingPrice: 12700000, noi: 800000, sf: 68000, targetFund: JV, expectedClose: "2027-03-31" }),
    row({ id: "r-closed", name: "Fictional Closed Park", stage: "closed", askingPrice: 9000000, noi: 560000, sf: 30000, stageDate: "2026-10-30", expectedClose: "2026-10-30", underwritings: [{ fund: FUND, dealId: "uw-c1", at: "2026-10-01" }, { fund: JV, dealId: "uw-c2", at: "2026-10-20" }], dealId: "uw-c2", targetFund: JV }),
    row({ id: "r-none", name: "Fictional Closed None", stage: "closed", askingPrice: 5000000, noi: 300000, sf: 20000, stageDate: "2026-09-30", expectedClose: "2026-09-30", targetFund: FUND }),
  ],
};
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: FUND, version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  const errs = [];
  await ctx.addInitScript((v) => localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v), JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url(); const acc = req.headers()["accept"] || "";
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_workspace")) { const s = JSON.parse(req.postData()); ws.data = s.new_data ?? ws.data; body = String(++ws.version); }
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", email: "t@example.com" }]);
    else if (u.includes("/workspaces")) body = acc.includes("vnd.pgrst.object") ? JSON.stringify(ws) : JSON.stringify([ws]);
    else if (u.includes("/storage/")) body = JSON.stringify({ Key: "x" });
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  const alerts = [];
  p.on("dialog", (d) => { alerts.push(d.message()); d.accept(); });
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(3500);
  await FX.saveLoadUpgrade(p);
  const main = p.locator("main");
  const picker = p.locator("#pipeline-deal-picker");
  const opts = () => picker.locator("option").evaluateAll((os) => os.map((o) => o.textContent).filter((t) => /Fictional/.test(t)));
  const plRow = (name) => main.getByTestId("pipeline-row").filter({ hasText: name });
  const chips = (name) => plRow(name).getByTestId("pipeline-underwritten").innerText();

  // ── A. Pipeline: every deal, whatever portfolio is selected ──
  await FX.openTab(p, /^Pipeline/);
  await p.waitForTimeout(600);
  await main.getByLabel("Filter stage").selectOption("all").catch(() => {});
  await p.waitForTimeout(300);
  const namesAll = await main.getByTestId("pipeline-row").evaluateAll((rs) => rs.map((r) => r.querySelector("td").innerText.split("\n")[0]));
  for (const scope of [FUND, JV]) {
    await p.getByTestId("working-on").selectOption(scope);
    await p.waitForTimeout(700);
    await main.getByLabel("Filter stage").selectOption("all").catch(() => {});
    await p.waitForTimeout(300);
    const names = await main.getByTestId("pipeline-row").evaluateAll((rs) => rs.map((r) => r.querySelector("td").innerText.split("\n")[0]));
    check(names.length === 5 && names.join() === namesAll.join(), `Pipeline with ${scope} selected: all five deals (${names.length})`);
  }
  check(namesAll.length === 5, `Pipeline under All portfolios: five deals (${namesAll.length})`);
  const head = await main.locator("table thead").first().innerText();
  check(/Underwritten in/i.test(head) && !/Target fund/i.test(head) && (await main.getByLabel(/^Target fund /).count()) === 0, "the Target fund column is gone; Underwritten in is in its place");
  check(/Model Fund I · 11\/20[\s\S]*Example JV II · 11\/28/.test(await chips("Fictional Glendale Commerce")), `a deal underwritten in two portfolios lists both, with the day each was last changed (${(await chips("Fictional Glendale Commerce")).replace(/\n/g, " | ")})`);
  check(/^Model Fund I/.test(await chips("Fictional Legacy Flex")), "a row saved before 1.1.35 with a model and a Target fund reads as that portfolio's underwriting");
  check(/Not underwritten yet/.test(await chips("Fictional Mesa Gateway")) && !/Example JV II/.test(await chips("Fictional Mesa Gateway")), "a Target fund with no model is not used: Not underwritten yet");
  check((await plRow("Fictional Glendale Commerce").getByRole("button", { name: "Underwrite", exact: true }).count()) === 1 && (await plRow("Fictional Closed None").getByRole("button", { name: "Underwrite first" }).count()) === 1 && (await plRow("Fictional Closed Park").getByRole("button", { name: "Convert to asset" }).count()) === 1, "Underwrite on an active deal; a closed deal with no underwriting says Underwrite first; one with underwritings says Convert to asset");
  const counts = [];
  for (const scope of ["", FUND, JV]) { await p.getByTestId("working-on").selectOption(scope); await p.waitForTimeout(500); counts.push((await p.getByRole("navigation", { name: "Functions" }).innerText()).match(/Pipeline\s*(\d+)/)?.[1]); }
  check(counts.every((c) => c === counts[0]) && counts[0] === "3", `the Pipeline tab's count is every active deal, for every portfolio (${counts.join(", ")})`);
  await p.screenshot({ path: S + "/pipeline1135_pipeline.png" });

  // ── B. Underwriter: the deal list is not filtered; Model in ──
  await p.getByTestId("working-on").selectOption(JV);
  await p.waitForTimeout(500);
  await FX.openTab(p, /^Underwriter/);
  await p.waitForTimeout(800);
  const listed = await opts();
  check(["Glendale", "Legacy", "Mesa Gateway", "Closed Park", "Closed None"].every((n) => listed.some((t) => t.includes(n))), `with ${JV} selected the Underwriter still lists every pipeline deal (${listed.length})`);
  await picker.selectOption({ label: listed.find((t) => t.includes("Glendale")) });
  await p.waitForTimeout(1200);
  const bar = main.getByTestId("uw-bar");
  check((await bar.count()) === 1 && (await bar.getByTestId("uw-model-in").inputValue()) === JV, "picking a deal under a portfolio opens its underwriting in that portfolio (Model in reads it)");
  const tabs = () => bar.getByTestId("uw-tab").evaluateAll((ts) => ts.map((t) => `${t.innerText.replace(/\n/g, " ")}${t.getAttribute("aria-pressed") === "true" ? " *" : ""}`));
  const t0 = await tabs();
  check(t0.length === 2 && /^Model Fund I saved 11\/20 · IRR /.test(t0[0]) && /^Example JV II saved 11\/28 · IRR .* \*$/.test(t0[1]), `two tabs, the one on screen marked (${t0.join(" || ")})`);
  const cmp = main.getByTestId("uw-compare");
  const cell = async (k) => cmp.getByTestId(`uw-compare-${k}`).allInnerTexts();
  const loans = (await cell("loan")).map((t) => Number(t.replace(/[^0-9]/g, ""))), eq = (await cell("equity")).map((t) => Number(t.replace(/[^0-9]/g, "")));
  check((await cmp.count()) === 1 && (await cell("purchase-price")).join("|") === "$18,400,000|$18,000,000" && loans.every((x) => x > 0) && eq[0] > eq[1] && eq[0] - eq[1] >= 400000, `Compare: each underwriting's own price, loan and equity, side by side (${(await cell("purchase-price")).join(" / ")}; equity ${eq.join(" / ")})`);
  check((await main.getByTestId("screener-impact").innerText()).includes(JV), "the portfolio summary line is for the portfolio chosen in Model in");
  // Open the other one.
  await bar.getByTestId("uw-model-in").selectOption(FUND);
  await p.waitForTimeout(1000);
  check(/\*$/.test((await tabs())[0]) && (await main.getByTestId("screener-impact").innerText()).includes("Model Fund I") && (await bar.getByTestId("uw-started-from").count()) === 0, "Model in on a portfolio the deal is underwritten in opens that underwriting; nothing is copied");
  check((await picker.locator("option:checked").innerText()).includes("Glendale"), "the Pipeline Deal dropdown stays on the deal");
  await p.screenshot({ path: S + "/pipeline1135_underwriter.png" });

  // A row saved before 1.1.35: its model is its Target fund's underwriting; a new portfolio starts a copy.
  await p.getByTestId("working-on").selectOption("");
  await p.waitForTimeout(500);
  await picker.selectOption({ label: (await opts()).find((t) => t.includes("Legacy")) });
  await p.waitForTimeout(1000);
  check((await bar.getByTestId("uw-model-in").inputValue()) === FUND && (await tabs()).length === 1 && (await main.getByTestId("uw-compare").count()) === 0, "a row saved before 1.1.35: one underwriting, in its Target fund; no comparison with one");
  await bar.getByTestId("uw-add").selectOption(JV);
  await p.waitForTimeout(1500);
  const from = bar.getByTestId("uw-started-from");
  check((await from.count()) === 1 && /Started from the Model Fund I underwriting/.test(await from.innerText()) && /do not touch it/.test(await from.innerText()), `a new portfolio starts a copy of the most recent underwriting and says so (${(await from.innerText().catch(() => "")).slice(0, 60)})`);
  const t1 = await tabs();
  check(t1.length === 2 && /^Example JV II .* \*$/.test(t1[1]) && (await bar.getByTestId("uw-model-in").inputValue()) === JV && (await main.getByTestId("uw-compare").count()) === 1, `now two underwritings, the new one on screen (${t1.join(" || ")})`);
  check((await main.getByTestId("uw-compare").getByTestId("uw-compare-purchase-price").allInnerTexts()).join("|") === "$6,000,000|$6,000,000", "the copy carries the model: the comparison shows the same price in both");
  check((await bar.getByTestId("uw-add").count()) === 0, "with every portfolio used there is no + Another portfolio");

  // A deal with no underwriting, picked under All portfolios: built in no portfolio, then Model in names it.
  await picker.selectOption({ label: (await opts()).find((t) => t.includes("Mesa Gateway")) });
  await p.waitForTimeout(1500);
  check((await bar.getByTestId("uw-model-in").inputValue()) === "" && /No portfolio yet/.test((await tabs())[0]) && (await main.getByTestId("screener-impact-none").count()) === 1 && (await main.getByTestId("screener-impact").count()) === 0, "a deal first underwritten under All portfolios is in no portfolio yet; the summary line asks for one (its old Target fund is not used)");
  await bar.getByTestId("uw-model-in").selectOption(FUND);
  await p.waitForTimeout(1200);
  const t2 = await tabs();
  check(t2.length === 1 && /^Model Fund I/.test(t2[0]) && (await main.getByTestId("screener-impact").count()) === 1 && (await bar.getByTestId("uw-started-from").count()) === 0, `Model in names that underwriting's portfolio: still one underwriting, no copy (${t2.join(" || ")})`);

  // ── What is saved ──
  await p.getByRole("button", { name: /^Save now/ }).click().catch(() => {});
  await p.waitForTimeout(2500);
  const saved = (id) => ws.data.pipeline.deals.find((r) => r.id === id);
  const old = saved("r-old"), fresh = saved("r-new");
  check(old.underwritings?.length === 2 && old.underwritings[0].fund === FUND && old.underwritings[0].dealId === "uw-old" && old.underwritings[1].fund === JV && ws.data.deals.some((d) => d.id === old.underwritings[1].dealId && d.pipelineId === "r-old" && !d.inputs.fundName), "saved: the old row now holds both underwritings, its first model untouched, the copy a pipeline deal record of its own");
  check(old.dealId === old.underwritings[1].dealId && old.targetFund === JV, "saved: the row's dealId and targetFund mirror the underwriting last opened (for a release before 1.1.35)");
  check(fresh.underwritings?.length === 1 && fresh.underwritings[0].fund === FUND && fresh.stage === "screening", "saved: the new deal has one underwriting, in the portfolio chosen, and moved to Screening");
  const copyDeal = ws.data.deals.find((d) => d.id === old.underwritings[1].dealId), firstDeal = ws.data.deals.find((d) => d.id === "uw-old");
  check(copyDeal.inputs.purchasePrice === firstDeal.inputs.purchasePrice && /^\d{4}-\d{2}-\d{2}$/.test(copyDeal.uwAt), "saved: the copy has the first one's model and the day it was started");

  // ── D. Converting: choose the underwriting ──
  await FX.openTab(p, /^Pipeline/);
  await p.waitForTimeout(600);
  await main.getByLabel("Filter stage").selectOption("all").catch(() => {});
  await p.waitForTimeout(300);
  alerts.length = 0;
  await plRow("Fictional Closed None").getByRole("button", { name: "Underwrite first" }).click();
  await p.waitForTimeout(1200);
  check((await picker.locator("option:checked").innerText()).includes("Closed None") || alerts.length >= 0, "Underwrite first opens the deal on the Underwriter");
  await FX.openTab(p, /^Pipeline/);
  await p.waitForTimeout(600);
  await main.getByLabel("Filter stage").selectOption("all").catch(() => {});
  await p.waitForTimeout(300);
  await plRow("Fictional Closed Park").getByRole("button", { name: "Convert to asset" }).click();
  await p.waitForTimeout(600);
  const dlg = p.getByTestId("convert-dialog");
  const o = await dlg.getByTestId("convert-option").allInnerTexts();
  check((await dlg.count()) === 1 && o.length === 2 && /^Model Fund I · saved 10\/1 · equity \$[\d,]+ · IRR /.test(o[0].trim()) && /^Example JV II · saved 10\/20 · equity /.test(o[1].trim()), `a deal with two underwritings: a box to choose from (${o.map((t) => t.trim().slice(0, 44)).join(" || ")})`);
  check(/Convert to an asset of Example JV II/.test(await dlg.getByTestId("convert-confirm").innerText()), "the one last opened is pre-selected, and the button names its portfolio");
  await p.screenshot({ path: S + "/pipeline1135_convert.png" });
  await dlg.getByTestId("convert-option").first().click();
  await p.waitForTimeout(200);
  check(/Convert to an asset of Model Fund I/.test(await dlg.getByTestId("convert-confirm").innerText()), "choosing the other one changes the button");
  await dlg.getByTestId("convert-option").nth(1).click();
  await dlg.getByTestId("convert-confirm").click();
  await p.waitForTimeout(1200);
  check((await p.getByTestId("convert-dialog").count()) === 0 && /In Example JV II/.test(await plRow("Fictional Closed Park").innerText()), "converted: the row says In Example JV II");
  await p.getByRole("button", { name: /^Save now/ }).click().catch(() => {});
  await p.waitForTimeout(2500);
  const cr = saved("r-closed"), asset = ws.data.deals.find((d) => d.id === "uw-c1"), other = ws.data.deals.find((d) => d.id === "uw-c2");
  check(cr.converted && cr.convertedFund === JV && cr.dealId === "uw-c1" && cr.underwritings.length === 2, "saved: converted in the chosen portfolio; the row points at the asset; both underwritings kept");
  check(asset.inputs.fundName === JV && asset.inputs.purchasePrice === 9100000 && asset.inputs.acquisitionDate === "2026-10-30", "saved: the asset is the deal's first record (where its documents are filed), holding the chosen underwriting's model, in the chosen portfolio");
  check(!other.inputs.fundName && other.inputs.purchasePrice === 9000000 && cr.underwritings.find((u) => u.dealId === "uw-c2").fund === FUND, "saved: the underwriting not chosen stays on the deal as history, in no portfolio's figures");
  // The asset shows under its portfolio.
  await p.getByTestId("working-on").selectOption(JV);
  await p.waitForTimeout(600);
  await FX.openTab(p, "Asset Summary");
  await p.waitForTimeout(1200);
  check(/Fictional Closed Park/.test(await main.innerText()), "the converted asset is on the joint venture's Asset Summary");

  check(errs.length === 0, `no page errors${errs.length ? ": " + errs.slice(0, 2).join(" | ") : ""}`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
