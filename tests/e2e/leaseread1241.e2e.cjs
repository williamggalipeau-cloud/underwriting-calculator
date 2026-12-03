// 1.2.41 (mockup docs/mockups/leaseread_1241_*, confirmed by the user on 12/3), in the browser: a lease read where it
// lives (three parts, joined, reviewed, then saved); a PDF rent roll read on Rent Roll with its changes ticked one by
// one; a viewer sees the chat box and the Read button greyed; Home's Upcoming Events has its choices under the header;
// Return Stress Testing sits next to Portfolio Return. The "reading" is stood in for (tests/e2e/mockFirm.cjs
// chat.reply) and built by the function's own code (supabase/functions/chat/readDoc.ts abstractFrom); every expected
// figure is worked out from the asset.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const RD = j(FX.R + "/supabase/functions/chat/readDoc.ts"), LR = j(FX.R + "/lib/leaseRead.js"), LA = j(FX.R + "/lib/leaseAbstract.js"), DA = j(FX.R + "/lib/dealDocApply.js"), TABS = j(FX.R + "/lib/tabs.js");
const S = FX.outDir();
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const ASSET = "sample-deal-1";
const PDF = { name: "Rent roll 2026-11.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n") };
const answer = (o) => ({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(o) }] });
const ev = (quote, page = 1) => [{ quote, page }];

// What the function would answer for one part of a lease: every term of the part, one unclear, one not in the lease.
const leasePart = (part) => RD.abstractFrom(answer({
  title: "Industrial Lease: Example Tenant Co.", summary: "A made-up lease of one unit for five years.",
  fields: RD.leaseFields(part).map(([k, label]) => (k === "purchase_option" ? { key: k, value: "", status: "not_in_lease", clause: "", calculation: "", evidence: [] }
    : { key: k, value: k === "tenant" ? "Example Tenant Co." : k === "commencement_date" ? "March 1, 2025" : k === "expiration_date" ? "February 28, 2030" : k === "base_rent" ? "$14.50 per rentable square foot" : k === "sic_code" ? "4225 General warehousing" : `${label} as stated`,
      status: k === "renewal_option" ? "unclear" : "found", clause: "1", calculation: k === "renewal_option" ? "Two clauses differ on the notice period." : "", evidence: ev(`${label}: as stated in the lease`, part) })),
  rent_schedule: [{ period: "Lease Year 1", start: "2025-03-01", end: "2026-02-28", rate: 14.5, monthly_rent: 4833.33, status: "found", clause: "4.1", evidence: ev("$14.50") }, { period: "Lease Year 2", start: "2026-03-01", end: "2027-02-28", rate: 14.94, monthly_rent: 4980, status: "found", clause: "4.1", evidence: ev("$14.94") }],
  critical_dates: [{ date: "2025-03-01", kind: "commencement", label: "Commencement", notice: "", action: "", status: "found", clause: "2", evidence: ev("March 1, 2025") }, { date: "2030-02-28", kind: "expiration", label: "Expiration", notice: "", action: "", status: "found", clause: "2", evidence: ev("February 28, 2030") }],
  risks: [{ severity: "medium", title: "Relocation right", clause: "22", detail: "The landlord may relocate the tenant on 90 days' notice.", evidence: ev("Landlord may relocate Tenant", 9) }],
}), "lease", part);
const joined = LR.joinLease([1, 2, 3].map(leasePart), { files: [{ name: "lease.pdf" }] });
const sum = LR.readSummary(joined);

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner" } = {}) => {
  saved = null;
  const data = FX.workspaceData();
  data.activeDealId = ASSET;
  // The rent roll "in the PDF", made when it is asked for (the sample rent roll loads by itself first): the asset's own
  // units, the first one's rent a dollar higher, and one unit the asset does not have.
  const st = { units: null, asset: null, rollAbs: null, expected: null };
  const makeRoll = () => {
    st.asset = sd(ws).deals.find((d) => d.id === ASSET); st.units = JSON.parse(JSON.stringify(st.asset.inputs.units));
    const roll = { title: "Rent Roll", summary: "A made-up rent roll.", fields: [{ key: "as_of", value: "11/30/2026", status: "found", clause: "Header", evidence: ev("As of 11/30/2026") }], critical_dates: [],
      units: [...st.units.map((u, i) => ({ name: u.name, tenant: u.leaseStatus === "occupied" ? u.tenantName || "" : "", sf: String(u.squareFeet), status: u.leaseStatus === "occupied" ? "occupied" : "vacant", lease_type: u.leaseType || "", rent_psf: String(i === 0 ? u.currentRentPSF + 1 : u.currentRentPSF), lease_start: u.leaseStart || "", lease_end: u.leaseEnd || "", escalation_pct: String(u.annualEscalationPct ?? ""), business: u.businessDescription || "", page: 1 })),
        { name: "NEW-9", tenant: "Example Parts Inc.", sf: "4200", status: "occupied", lease_type: "NNN", rent_psf: "15", lease_start: "2026-01-01", lease_end: "2030-12-31", escalation_pct: "3", business: "", page: 2 }] };
    st.rollAbs = RD.abstractFrom(answer(roll), "rent_roll");
    st.expected = DA.rentRollDiff(st.rollAbs, st.units, st.asset.inputs, (name, sf) => ({ id: "x", name, squareFeet: sf }));
    return st.rollAbs;
  };
  const leases = [{ id: "L1", workspace_id: "w1", deal_id: ASSET, unit_ids: [], tenant: "Example Tenant Co.", title: "", files: [{ path: `w1/${ASSET}/L1/a.pdf`, name: "lease.pdf", size: 9000, kind: "lease" }, { path: `w1/${ASSET}/L1/b.pdf`, name: "first amendment.pdf", size: 4000, kind: "amendment" }], status: "uploaded", abstract: null, created_at: "2026-12-01T00:00:00Z" }];
  const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport, deviceScaleFactor: viewport.width < 500 ? 2 : 1 });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const docs = [], uploads = [], patches = [], abstracts = [];
  const chat = {
    gate: role === "viewer" ? { allowed: false, reason: "viewer", role: "viewer", email: "t@example.com" } : undefined,
    reply: (body) => (body.mode !== "read_document" ? null : body.doc_type === "lease" ? { abstract: leasePart(body.part), usage: { cost: 0.2, spent: 0.2 * body.part, limit: 20 } } : body.doc_type === "rent_roll" ? { abstract: makeRoll(), usage: { cost: 0.1, spent: 0.1, limit: 20 } } : null),
  };
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; }, chat });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = decodeURIComponent(req.url()); const acc = req.headers()["accept"] || "";
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    const one = (x) => (acc.includes("vnd.pgrst.object") ? JSON.stringify(x) : JSON.stringify([x]));
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, developer: role === "owner", email: "t@example.com" }]);
    else if (u.includes("/storage/v1/object/deal-docs/")) { uploads.push(u); body = JSON.stringify({ Key: "x" }); }
    else if (u.includes("/rpc/save_deal_abstract")) { const a = JSON.parse(req.postData()); const d = docs.find((x) => x.id === a.doc); if (d) { d.abstract = a.abstract; d.status = "abstracted"; } body = JSON.stringify(d ?? null); }
    else if (u.includes("/rpc/save_lease_abstract")) { const a = JSON.parse(req.postData()); abstracts.push(a); const l = leases.find((x) => x.id === a.lease); if (l) { l.abstract = a.abstract; l.status = a.abstract ? "abstracted" : "uploaded"; } body = JSON.stringify(l ?? null); }
    else if (u.includes("/lease_documents")) body = JSON.stringify(leases);
    else if (u.includes("/deal_documents")) {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), applied_fields: {}, status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; docs.push(row); body = one(row); }
      else if (req.method() === "PATCH") { const id = u.match(/id=eq\.([^&]+)/)[1]; const d = docs.find((x) => x.id === id); const patch = JSON.parse(req.postData()); patches.push({ id, patch }); Object.assign(d, patch); body = one(d); }
      else body = JSON.stringify(docs);
    }
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  if (role !== "viewer") await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, ws, DB, docs, uploads, patches, abstracts, st };
};
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const sd = (ws) => saved?.new_data ?? saved?.data ?? ws.data;
const text = async (loc) => (await loc.innerText()).replace(/\s+/g, " ").trim();

(async () => {
  const b = await chromium.launch();

  // ── A lease read where it lives ──
  {
    const { p, errs, DB, abstracts } = await open(b);
    // Upcoming Events: the choices are under the header, as on Actions Needed
    const cal = p.getByTestId("calendar");
    const tabsText = await text(cal.getByTestId("calendar-tabs"));
    // 1.3.2 (the user, 12/3): the list opens on the next month; "Next 3 months" is the second of four choices.
    const calN = (label) => Number(new RegExp(`${label} \\((\\d+)\\)`).exec(tabsText)?.[1] ?? NaN);
    check(/^Next month \(\d+\) Next 3 months \(\d+\) A year out \(\d+\) Past 12 months \(\d+\)$/.test(tabsText) && (await cal.getByTestId("calendar-tab-month").getAttribute("aria-selected")) === "true" && (await cal.getByTestId("calendar-tab-next").getAttribute("aria-selected")) === "false" && calN("Next month") <= calN("Next 3 months") && calN("Next 3 months") <= calN("A year out") && !/Show all \d+, a year out|Show the past 12 months/.test(await text(cal)), `Upcoming Events has its four choices under the header and opens on the next month (${tabsText})`);
    const nNext = await cal.getByTestId("calendar-item").count();
    // (tests/e2e/phaseZ.e2e.cjs walks the three choices on a firm with events in each; a choice with nothing in it is greyed)
    const yearN = Number(tabsText.match(/A year out \((\d+)\)/)[1]);
    if (yearN > 0) { await cal.getByTestId("calendar-tab-year").click(); await p.waitForTimeout(300); }
    const nYear = await cal.getByTestId("calendar-item").count();
    check(yearN > 0 ? nYear === yearN && nYear >= nNext && (await cal.getByTestId("calendar-tab-year").getAttribute("aria-selected")) === "true" : (await cal.getByTestId("calendar-tab-year").isDisabled()) && nNext === 0 && /Nothing scheduled in the next month/.test(await text(cal)), `A year out lists the year's ${yearN} events`);
    // Return Stress Testing, next to Portfolio Return
    const pm = TABS.TAB_GROUPS?.flatMap?.((g) => g.groups ?? [g]).find((g) => g.label === "Portfolio Management") ?? null;
    const labels = (pm?.tabs ?? []).map((t) => t.label);
    check(labels.indexOf("Return Stress Testing") === labels.indexOf("Portfolio Return") + 1 && !labels.includes("Stress Testing"), `the menu has Return Stress Testing right after Portfolio Return (${labels.join(", ")})`);
    await tab(p, "Return Stress Testing");
    check(/Return Stress Testing/.test(await text(p.locator("main"))), "the page opens under its new name");
    await tab(p, "Current Leases");
    const card = p.locator("main").locator("div.rounded-xl", { hasText: "Example Tenant Co." }).first();
    await card.getByRole("button", { name: "Read this lease", exact: true }).click();
    await p.waitForTimeout(300);
    const panel = card.getByTestId("abstract-panel");
    check(/Read this lease here/.test(await text(panel)) && /2 files together, in order, so an amendment overrides the lease/.test(await text(panel)) && (await panel.getByTestId("lease-read-other").getAttribute("open")) === null, "the lease card offers Read this lease first; the copy-and-paste way is folded away");
    await panel.getByTestId("lease-read-go").click();
    await panel.getByTestId("lease-read-review").waitFor({ timeout: 15000 });
    const posts = DB.chat.posts.filter((x) => x.doc_type === "lease");
    check(posts.length === 3 && posts.map((x) => x.part).join() === "1,2,3" && posts.every((x) => x.mode === "read_document" && x.documents.length === 2 && x.documents.every((d) => d.type === "baywise_document" && d.bucket === "leases")), "the lease is asked for in three parts, each with both files from the leases store, in order");
    const counts = await text(panel.getByTestId("lease-read-counts"));
    check(counts.includes(`${sum.terms} terms read`) && counts.includes(`${sum.toCheck} to check`) && counts.includes(`${sum.notInLease} not in the lease`) && counts.includes(`${sum.rentRows} rent steps`) && counts.includes(`${sum.risks} risk flag`), `the review counts what was read (${counts})`);
    const terms = await text(panel.getByTestId("lease-read-review"));
    check(terms.includes("Example Tenant Co.") && terms.includes("March 1, 2025") && terms.includes("$14.50 per rentable square foot") && /Check/.test(terms) && /p\. 1/.test(terms), "the main terms show with the words and page they came from; the unclear one is marked Check");
    check(abstracts.length === 0, "nothing is saved before Save abstract");
    await p.screenshot({ path: S + "/leaseread1241_review.png" });
    await panel.getByTestId("lease-read-save").click();
    await p.waitForTimeout(1200);
    const a = abstracts[0]?.abstract;
    check(abstracts.length === 1 && abstracts[0].lease === "L1" && a.fields.length === LA.TEMPLATE_KEYS.length && a.fields.map((f) => f.key).join() === LA.TEMPLATE_KEYS.join() && a.rent_schedule.length === 2 && a.critical_dates.length === 2 && a.risks.length === 1 && a.app.made_with === "Baywise (read in the app)" && a.app.sic_code === "4225" && a.app.files.join() === "lease.pdf,first amendment.pdf", "Save abstract saves the joined abstract: every term of the template in order, the rent steps, dates and risk flag");
    check(await card.getByRole("button", { name: "View abstract" }).count() === 1, "the saved abstract opens with View abstract, as before");
    check(errs.length === 0, `no page errors ${errs.slice(0, 2).join(" | ")}`);
    await p.context().close();
  }

  // ── A PDF rent roll, its changes ticked one by one ──
  {
    const { p, errs, ws, DB, docs, uploads, patches, st } = await open(b);
    await tab(p, "Rent Roll");
    await p.getByLabel("Import rent roll (CSV, Excel or PDF)").setInputFiles(PDF);
    const box = p.getByTestId("rr-read");
    await box.getByTestId("rr-read-counts").waitFor({ timeout: 15000 });
    check(docs.length === 1 && docs[0].doc_type === "rent_roll" && docs[0].deal_id === ASSET && uploads.length === 1 && DB.chat.posts.some((x) => x.doc_type === "rent_roll" && x.documents[0].bucket === "deal-docs"), "the PDF is filed in the asset's documents as a Rent roll and read from there");
    const { units, expected, asset } = st;
    const counts = await text(box.getByTestId("rr-read-counts"));
    check(expected.changed.length === 1 && expected.added.length === 1 && counts.startsWith(`${expected.unchanged} match · 1 changed · 1 new`), `the review counts the Document Library's own comparison (${counts})`);
    const ch = await text(box.getByTestId("rr-read-changed"));
    check(ch.includes(`Unit ${units[0].name}`) && ch.includes(`$${units[0].currentRentPSF.toFixed(2)}`) && ch.includes(`$${(units[0].currentRentPSF + 1).toFixed(2)}`), `the changed unit shows its rent before and after (${ch})`);
    check(/Unit NEW-9/.test(await text(box.getByTestId("rr-read-added"))) && /Example Parts Inc\. · 4,200 SF · \$15\.00 \/ SF · to 12\/31\/2030/.test(await text(box.getByTestId("rr-read-added"))), "the new unit shows its tenant, size, rent and lease end");
    check((await text(box.getByTestId("rr-read-apply"))) === "Apply 2 changes" && asset.inputs.units.length === units.length, "both are ticked to start, and nothing has changed yet");
    if ((await p.viewportSize()).width > 500) await box.screenshot({ path: S + "/leaseread1241_rentroll.png" });
    await box.getByLabel("Take unit NEW-9").uncheck();
    check((await text(box.getByTestId("rr-read-apply"))) === "Apply 1 change", "unticking the new unit leaves one change");
    await box.getByTestId("rr-read-apply").click();
    await p.waitForTimeout(600);
    check(/1 change applied to the rent roll/.test(await text(box.getByTestId("rr-read-done"))), "Apply says what was done");
    await p.waitForTimeout(400); await p.getByTestId("save-button").click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(1200);
    const after = sd(ws).deals.find((d) => d.id === ASSET).inputs.units;
    check(after.length === units.length && after[0].currentRentPSF === units[0].currentRentPSF + 1 && after[0].id === units[0].id && !after.some((u) => u.name === "NEW-9") && JSON.stringify(after.slice(1)) === JSON.stringify(units.slice(1)), "saved: only the ticked unit changed (its rent), it kept its id, and the unticked unit was not added");
    check(patches.some((x) => x.patch.status === "applied"), "the filed PDF is marked applied");
    check(errs.length === 0, `no page errors ${errs.slice(0, 2).join(" | ")}`);
    await p.context().close();
  }

  // ── A viewer sees it, greyed; Home and the menu ──
  {
    const { p, errs, DB } = await open(b, { role: "viewer" });
    const bar = p.getByTestId("chat-placeholder");
    check((await bar.count()) === 1 && (await bar.getAttribute("data-viewer")) === "true" && (await bar.getByTestId("chat-open").isDisabled()) && /Viewers can't use this\. Ask an owner for edit access\./.test(await text(bar)), "a viewer sees the Ask Baywise box greyed, with the reason, and cannot open it");
    await tab(p, "Current Leases");
    const v = p.getByTestId("lease-read-viewer").first();
    check((await v.count()) === 1 && (await v.getByRole("button", { name: "Read this lease" }).isDisabled()) && /Viewers can't use this/.test(await text(v)), "a viewer sees Read this lease greyed on a lease, with the reason");
    check(DB.chat.posts.length === 0, "nothing was sent to the function for a viewer");
    check(errs.length === 0, `no page errors ${errs.slice(0, 2).join(" | ")}`);
    await p.context().close();
  }

  // ── On a phone ──
  {
    const { p, errs } = await open(b, { viewport: { width: 390, height: 844 } });
    await tab(p, "Rent Roll");
    await p.getByLabel("Import rent roll (CSV, Excel or PDF)").setInputFiles(PDF);
    const box = p.getByTestId("rr-read");
    await box.getByTestId("rr-read-counts").waitFor({ timeout: 15000 });
    await box.scrollIntoViewIfNeeded();
    check((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, "phone: the rent roll review fits the screen");
    await box.screenshot({ path: S + "/leaseread1241_rentroll_phone.png" });
    await tab(p, "Current Leases");
    const card = p.locator("main").locator("div.rounded-xl", { hasText: "Example Tenant Co." }).first();
    await card.getByRole("button", { name: "Read this lease", exact: true }).click();
    await card.getByTestId("lease-read-go").click();
    await card.getByTestId("lease-read-review").waitFor({ timeout: 15000 });
    await card.getByTestId("lease-read").scrollIntoViewIfNeeded();
    check((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, "phone: the lease review fits the screen");
    await card.getByTestId("lease-read").screenshot({ path: S + "/leaseread1241_lease_phone.png" });
    await p.getByRole("button", { name: "Home", exact: true }).first().click().catch(() => {});
    check(errs.length === 0, `phone: no page errors ${errs.slice(0, 2).join(" | ")}`);
    await p.context().close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nAll passed");
  process.exit(fails ? 1 : 0);
})();
