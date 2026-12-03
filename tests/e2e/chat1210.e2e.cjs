// 1.2.10 Playwright (user, 12/1): Chat. The box at the top of every tab opens Chat over the screen. Chat's
// figures are the screens' own, each answer names its screen, a document is quoted with its page, a draft goes
// shown in full with Copy and changes nothing (the report letter it could go into was removed in this release),
// past chats are kept, and at the limit Chat stops with a plain message.
// Only people on the firm's Chat list see the box. The Chat function and Claude are stood in for: what the app
// SENDS to the function is checked (the conversation only ever grows, and the figures tie to the app's own).
// Fictional fixture; Supabase mocked; nothing leaves the machine.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const j = require(FX.R + "/node_modules/jiti")(__filename, { alias: { "@": FX.R } });
const CT = j(FX.R + "/lib/chatTools.js"), SP = j(FX.R + "/lib/samplePortfolio.js");
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
let fails = 0, saved = null;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const FUND = "Model Fund I";
const DRAFT = "The quarter in brief.\n\nThis is the test draft Chat wrote.\n\nEnd.";
const msg = (content, stop_reason = "end_turn") => ({ message: { id: "msg_x", role: "assistant", content, stop_reason, stop_details: null, model: "claude-sonnet-5-5" }, usage: { cost: 0.01, spent: 0.42, limit: 20 } });
const think = (n) => ({ type: "thinking", thinking: "", signature: `sig-${n}` });
const tool = (id, name, input) => ({ type: "tool_use", id, name, input });

const open = async (b, { viewport = { width: 1280, height: 900 }, role = "owner", chat = {}, signedIn = true, docs = [] } = {}) => {
  const ws = { id: "w1", name: FUND, version: 1, data: FX.workspaceData(), updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
  const ctx = await b.newContext({ viewport });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  if (signedIn) await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const script = [];
  const DB = require("./mockFirm.cjs").mockFirm(ws, { onSave: (s) => { saved = s; }, chat: { ...chat, reply: chat.reply === null ? null : (body, n, db) => { const next = script.shift(); return typeof next === "function" ? next(body, n, db) : next ?? null; } } });
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role, email: "t@example.com" }]);
    else if (u.includes("/rest/v1/deal_documents")) body = JSON.stringify(docs);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  if (signedIn) await FX.saveLoadUpgrade(p);
  return { p, errs, ctx, DB, script, ws };
};
const sd = () => saved?.new_data ?? saved?.data;
const save = async (p) => { await FX.saveLoadUpgrade(p); await p.waitForTimeout(500); };
const tab = async (p, name) => { if (!(await p.getByTestId("function-area").first().isVisible())) { await p.getByTestId("phone-menu").click(); await p.waitForTimeout(200); } await FX.openTab(p, name); await p.waitForTimeout(1200); };
const ask = async (p, text, wait = 1500) => { await p.getByTestId("chat-input").fill(text); await p.getByTestId("chat-send").click(); await p.waitForTimeout(wait); };
const resultsOf = (body) => body.messages.at(-1).content.filter((x) => x.type === "tool_result").map((x) => JSON.parse(x.content));
const noSideScroll = async (p) => (await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1;
// The same figures, worked out here from what the firm has saved, by the app's own function.
const expected = (topic, extra = {}) => {
  const d = sd();
  const deals = [...d.deals.filter((x) => x.inputs.fundName?.trim()).map((x) => SP.snapshotDeal(x.inputs, x.id)), ...(d.savedDeals ?? [])]; // as app/page.jsx firmFundDeals
  return CT.getFigures({ topic, portfolio: FUND, asset: null, months: null, ...extra }, { todayISO: new Date().toLocaleDateString("en-CA"), scopeName: "", funds: d.funds, deals, valuations: d.valuations ?? {}, pipeline: d.pipeline?.deals ?? [], canSeeRisk: true, documents: [] });
};

(async () => {
  const b = await chromium.launch();
  {
    const doc = { id: "d1", workspace_id: "w1", deal_id: "sample-deal-1", doc_type: "loan", title: "Loan Agreement", status: "uploaded", created_at: "2026-11-01T10:00:00Z", files: [{ path: "w1/sample-deal-1/loan-agreement.pdf", name: "loan-agreement.pdf" }, { path: "w1/sample-deal-1/notes.docx", name: "notes.docx" }] };
    const { p, errs, ctx, DB, script } = await open(b, { docs: [doc] });
    const posts = DB.chat.posts;

    // ── The box, on every tab; it opens Chat over the screen ──
    const box = p.getByTestId("chat-placeholder");
    check((await box.count()) === 1 && (await p.getByTestId("chat-prompt").innerText()) === "Ask a question or say what you want to do" && !/Coming later/.test(await box.innerText()), "the chat box is at the top with its words, and no longer says it is coming later");
    await tab(p, "Rent Roll");
    check((await box.count()) === 1, "it is on every tab");
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(600);
    const panel = p.getByTestId("chat-panel");
    check((await panel.count()) === 1 && (await p.getByTestId("chat-try").count()) === 5 && (await p.getByTestId("chat-input").evaluate((el) => el === document.activeElement)), "tapping it opens Chat over the screen, with five questions to try and the cursor in the box");
    check(/cannot change anything/.test(await panel.innerText()) && /does not search the internet/.test(await panel.innerText()), "it says what it cannot do: change anything, or search the internet");

    // ── A question: the app answers Claude's request for figures with the screen's own ──
    script.push(msg([think(1), tool("t1", "get_figures", { topic: "leases_expiring", portfolio: FUND, asset: null, months: 12 })], "tool_use"));
    script.push(msg([{ type: "text", text: "**3 leases** expire in the next 12 months. [[Leases]]\n\n| Asset | Unit | Ends |\n|---|---|---|\n| Test Asset | 001 | 10/30/2027 |\n\nGeneral knowledge: Small-bay leases usually run three to five years.\n\n- First point\n- Second point" }]));
    await p.getByTestId("chat-try").first().click();
    await p.waitForTimeout(2500);
    check(posts.length === 2 && posts[0].workspace_id === "w1" && posts[0].messages.length === 1 && posts[0].messages[0].role === "user", "the first request carries the firm and one message, the person's");
    const first = posts[0].messages[0].content;
    check(first.length === 2 && /^<baywise_context>/.test(first[0].text) && /Today is \d{4}-\d{2}-\d{2}/.test(first[0].text) && /t@example\.com \(administrator\)/.test(first[0].text) && first[1].text === "Which leases expire in the next 12 months?", "it starts with the day, who is asking and the portfolio chosen, then the question as typed");
    const r1 = resultsOf(posts[1])[0], want = expected("leases_expiring", { months: 12 });
    check(r1.screen === "Leases" && r1.portfolio === FUND && r1.leases === want.leases && r1.square_feet === want.square_feet && JSON.stringify(r1.rows) === JSON.stringify(want.rows) && r1.leases > 0, `the figures sent back are the app's own, worked out here from what is saved (${r1.leases} leases, ${r1.square_feet} SF, from ${r1.screen})`);
    check(JSON.stringify(posts[1].messages[0]) === JSON.stringify(posts[0].messages[0]) && JSON.stringify(posts[1].messages[1].content) === JSON.stringify([think(1), tool("t1", "get_figures", { topic: "leases_expiring", portfolio: FUND, asset: null, months: 12 })]) && posts[1].messages.length === 3, "the conversation only grows: Claude's turn goes back exactly as it came, its reasoning block included");
    const ans = p.getByTestId("chat-answer").last();
    check((await p.getByTestId("chat-question").innerText()) === "Which leases expire in the next 12 months?" && /Looked at Leases · Model Fund I/.test(await p.getByTestId("chat-step").innerText()), "on screen: the question, then one line saying what Chat looked at");
    check((await ans.locator("strong").innerText()) === "3 leases" && (await ans.locator("table tbody tr").count()) === 1 && (await ans.locator("li").count()) === 2 && (await ans.getByTestId("chat-general").count()) === 1 && !/\[\[|\*\*/.test(await ans.innerText()), "the answer shows bold, a table, a list and a General knowledge tag; no raw marks");
    check(DB.chat.threads.length === 1 && DB.chat.threads[0].title === "Which leases expire in the next 12 months?" && DB.chat.threads[0].messages.length === 4 && DB.chat.threads[0].workspace_id === "w1", "the chat is saved to the person's past chats");
    await ans.getByTestId("chat-source").click();
    await p.waitForTimeout(1200);
    check((await p.getByTestId("chat-panel").count()) === 0 && /bg-primary/.test((await p.getByRole("button", { name: "Leases", exact: true }).first().getAttribute("class")) ?? ""), "the screen's name in the answer is a link: it opens Leases and closes Chat");

    // ── A draft: nothing changes until the person taps ──
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(500);
    check((await p.getByTestId("chat-answer").count()) === 1 && (await p.getByTestId("chat-question").count()) === 1, "coming back from the screen, the chat is still there");
    await p.getByTestId("chat-new").click();
    await p.waitForTimeout(300);
    await p.getByTestId("chat-past").click();
    await p.waitForTimeout(600);
    check((await p.getByTestId("chat-past-row").count()) === 1 && /Only you can see yours/.test(await p.getByTestId("chat-past-list").innerText()), "Past chats lists the chat, private to the person");
    await p.getByTestId("chat-past-row").locator("button").first().click();
    await p.waitForTimeout(500);
    check((await p.getByTestId("chat-answer").count()) === 1 && (await p.getByTestId("chat-step").count()) === 1, "opening it shows the chat as it was");
    let quarter = "";
    script.push(msg([think(2), tool("t2", "get_figures", { topic: "performance_report", portfolio: FUND, asset: null, months: null })], "tool_use"));
    script.push((body) => { quarter = resultsOf(body)[0].quarter; return msg([tool("t3", "propose_draft", { kind: "other", title: "The quarter in brief", text: DRAFT })], "tool_use"); });
    script.push(msg([{ type: "text", text: "The draft covers the quarter's results. [[Reports]]" }]));
    await ask(p, "Summarize the latest Performance Report in a few paragraphs", 3500);
    const rep = resultsOf(posts[3])[0], wantRep = expected("performance_report");
    check(rep.screen === "Reports" && rep.quarter === wantRep.quarter && rep.quarter === quarter && rep.lp_nav.end_of_quarter === wantRep.lp_nav.end_of_quarter && rep.property_debt === wantRep.property_debt && rep.gross_asset_value === wantRep.gross_asset_value && rep.operations.length >= 4 && rep.activity.length >= 4 && !/Dear Investors/.test(JSON.stringify(rep)), `the Performance Report Chat is given is the app's own (${rep.quarter}, gross asset value ${Math.round(rep.gross_asset_value)}), with no letter`);
    check(posts.length === 5 && posts[2].messages.length === 5 && JSON.stringify(posts[2].messages.slice(0, 4)) === JSON.stringify(DB.chat.threads[0].messages.slice(0, 4)) && /shown/.test(JSON.stringify(resultsOf(posts[4])[0])), "a later question is added to the same conversation; the draft tool is answered with: shown, nothing changed");
    const draft = p.getByTestId("chat-draft");
    check((await draft.count()) === 1 && (await draft.getByTestId("chat-draft-text").innerText()) === DRAFT && /Chat changes nothing by itself: copy the draft/.test(await draft.innerText()) && (await draft.locator("button").count()) === 1 && (await p.getByTestId("chat-draft-use").count()) === 0, "the draft is on screen in full with Copy, and no button that would put it anywhere");
    await save(p);
    const before = JSON.stringify(sd().funds[FUND].reports ?? null);
    await draft.getByTestId("chat-draft-copy").click();
    await p.waitForTimeout(500);
    check((await draft.getByTestId("chat-draft-msg").innerText()) === "Copied." && (await p.evaluate(() => navigator.clipboard.readText())) === DRAFT, "Copy puts the draft on the clipboard");
    await p.getByTestId("chat-close").click();
    await save(p);
    check(JSON.stringify(sd().funds[FUND].reports ?? null) === before && !JSON.stringify(sd()).includes("The quarter in brief."), "saved: the firm's data holds nothing of the draft");
    await tab(p, /^Reports/);
    check((await p.getByTestId("reports").getByLabel("Letter").count()) === 0 && !/Dear Investors/.test(await p.getByTestId("reports").innerText()), "and the Performance Report has no letter");

    // ── A document: its PDF is asked for by reference, and quoted with its page ──
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(500);
    script.push(msg([tool("t4", "list_documents", { asset: null, search: "loan" })], "tool_use"));
    script.push((body) => msg([tool("t5", "read_document", { id: resultsOf(body)[0].rows[0].id })], "tool_use"));
    script.push(msg([{ type: "text", text: "The loan is non-recourse." }, { type: "text", text: " The agreement says so in its recourse section.", citations: [{ type: "page_location", cited_text: "without recourse to Borrower or any Guarantor", document_index: 0, document_title: "Loan Agreement, Airport Flex Park", start_page_number: 41, end_page_number: 42 }] }]));
    await ask(p, "What does the loan agreement say about recourse?", 3500);
    const list = resultsOf(posts[6])[0], read = posts[7].messages.at(-1).content;
    check(list.screen === "Documents" && list.documents === 1 && list.rows[0].id === "doc-d1" && list.rows[0].files === 1 && list.rows[0].asset === "Airport Flex Park", "list_documents: the Library's document, with only its PDF counted");
    check(read.length === 2 && read[0].type === "tool_result" && JSON.stringify(read[1]) === JSON.stringify({ type: "baywise_document", source: "storage", bucket: "deal-docs", path: "w1/sample-deal-1/loan-agreement.pdf", title: "Loan Agreement, Airport Flex Park" }), "read_document: the app sends where the PDF is kept, not the PDF; the function fetches it as the person asking");
    const q = p.getByTestId("chat-quote");
    check((await q.count()) === 1 && /without recourse to Borrower or any Guarantor/.test(await q.innerText()) && /From the document Loan Agreement, Airport Flex Park, page 41/.test(await q.innerText()) && /Read Loan Agreement/.test((await p.getByTestId("chat-step").allInnerTexts()).join(" ")), "the answer quotes the document, with its name and page");

    // ── A new chat; an error and Try again; a refusal ──
    await p.getByTestId("chat-new").click();
    await p.waitForTimeout(300);
    check((await p.getByTestId("chat-try").count()) === 5 && (await p.getByTestId("chat-answer").count()) === 0, "New chat starts clean");
    script.push({ status: 503, body: { error: "busy", message: "Claude is busy right now. Try again in a minute." } });
    await ask(p, "What rent is past due?");
    const n0 = posts.length;
    check(/Claude is busy right now/.test(await p.getByTestId("chat-error").innerText()) && (await p.getByTestId("chat-retry").count()) === 1 && DB.chat.threads.length === 1, "when the function cannot answer, Chat says so in plain words and offers Try again; nothing is saved for it");
    script.push(msg([{ type: "text", text: "Nothing is past due." }]));
    await p.getByTestId("chat-retry").click();
    await p.waitForTimeout(1500);
    check(posts.length === n0 + 1 && JSON.stringify(posts.at(-1).messages) === JSON.stringify(posts.at(-2).messages) && /Nothing is past due/.test(await p.getByTestId("chat-answer").innerText()) && (await p.getByTestId("chat-error").count()) === 0 && DB.chat.threads.length === 2, "Try again sends the same conversation; the answer arrives and the chat is saved");
    script.push(msg([], "refusal"));
    await ask(p, "Write me a poem about my dog");
    check(/I can't help with that one\./.test(await p.getByTestId("chat-note").innerText()), "a request Claude declines is met with one plain line");
    await p.getByTestId("chat-past").click();
    await p.waitForTimeout(600);
    check((await p.getByTestId("chat-past-row").count()) === 2, "Past chats now lists two");
    await p.getByTestId("chat-past-delete").first().click();
    await p.waitForTimeout(800);
    check((await p.getByTestId("chat-past-row").count()) === 1 && DB.chat.threads.length === 1, "deleting one removes it");
    await p.getByTestId("chat-close").click();

    // ── Setup: the month's cost, who may use Chat, the model ──
    await FX.openSetup(p);
    await p.waitForTimeout(800);
    const sc = p.getByTestId("setup-chat");
    check((await sc.count()) === 1 && /Administrators only/.test(await sc.innerText()) && /About \$0\.00 of the \$20\.00 limit/.test(await sc.getByTestId("setup-chat-usage").innerText()) && (await sc.getByTestId("setup-chat-person").count()) === 1 && /No web search\. No outside connectors\./.test(await sc.getByTestId("setup-chat-may").innerText()), "Setup has a Chat card for administrators: the month's cost against the limit, who may use it, and what it may use");
    await sc.getByTestId("setup-chat-add").fill("Colleague@Example.com");
    await sc.getByRole("button", { name: "Add", exact: true }).click();
    await p.waitForTimeout(800);
    check(DB.chat.people.map((x) => x.email).join() === "t@example.com,colleague@example.com" && (await sc.getByTestId("setup-chat-person").count()) === 2, "a person is added to the Chat list (by email, in lower case)");
    await sc.getByTestId("setup-chat-limit").fill("35");
    await sc.getByRole("button", { name: "Save", exact: true }).click();
    await p.waitForTimeout(800);
    await sc.getByTestId("setup-chat-model-pick").selectOption("claude-haiku-5-5");
    await p.waitForTimeout(800);
    check(DB.chat.settings?.monthly_limit_usd === 35 && DB.chat.settings?.model === "claude-haiku-5-5" && /\$35\.00 limit/.test(await sc.getByTestId("setup-chat-usage").innerText()), "the monthly limit and the model are saved from here, with no new release");
    check(errs.length === 0, `no page errors (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  // ── At the monthly limit ──
  {
    const { p, ctx, script } = await open(b);
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(500);
    script.push({ status: 429, body: { error: "limit_reached", message: "This month's limit has been reached." } });
    await ask(p, "Which loans mature first?");
    check(/This month's limit has been reached\./.test(await p.getByTestId("chat-limit").innerText()) && /Everything else in Baywise works as usual/.test(await p.getByTestId("chat-limit").innerText()) && (await p.getByTestId("chat-input").isDisabled()), "at the limit: a plain message, and the box stops taking questions");
    await ctx.close();
  }
  {
    const { p, ctx } = await open(b, { chat: { gate: { allowed: false, reason: "limit_reached", role: "owner", email: "t@example.com", limit: 20, spent: 20.4 } } });
    check((await p.getByTestId("chat-placeholder").count()) === 1, "someone on the list still sees the box when the month's limit is reached");
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(500);
    check((await p.getByTestId("chat-limit").count()) === 1 && (await p.getByTestId("chat-try").count()) === 0 && (await p.getByTestId("chat-input").isDisabled()), "and opening it shows the limit message, with nothing to tap");
    await ctx.close();
  }

  // ── The function not added yet ──
  {
    const { p, ctx } = await open(b, { chat: { reply: null } });
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(500);
    await ask(p, "Which loans mature first?");
    check(/Chat is not set up yet: its function has not been added to Supabase/.test(await p.getByTestId("chat-error").innerText()), "before the Chat function is added to Supabase, Chat says so");
    await ctx.close();
  }

  // ── Not on the list, the database not set up, signed out: no box ──
  for (const [why, opts] of [["someone not on the Chat list", { chat: { gate: { allowed: false, reason: "not_on_list", role: "editor", email: "t@example.com" } }, role: "editor" }], ["a firm whose database has no Chat tables yet", { chat: { gate: [] } }], ["a signed-out visitor", { signedIn: false }]]) {
    const { p, ctx } = await open(b, opts);
    check((await p.getByTestId("chat-placeholder").count()) === 0 && (await p.getByTestId("chat-open").count()) === 0, `${why} sees no chat box`);
    if (opts.role === "editor") { await FX.openSetup(p); await p.waitForTimeout(500); check((await p.getByTestId("setup-chat").count()) === 0, "and no Chat card on Setup: it is for administrators"); }
    await ctx.close();
  }

  // ── A viewer on the list: can ask; is not given the Risk Report ──
  {
    const { p, ctx, script } = await open(b, { role: "viewer" });
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(500);
    script.push(msg([tool("v1", "get_figures", { topic: "watch_list", portfolio: FUND, asset: null, months: null }), tool("v2", "propose_draft", { kind: "ic_memo_text", title: "Memo wording", text: DRAFT })], "tool_use"));
    let both = null;
    script.push((body) => { both = resultsOf(body); return msg([{ type: "text", text: "Done." }]); });
    await ask(p, "Draft the memo's risk paragraph", 2500);
    check(both?.length === 2 && /administrators and editors/.test(both[0].error) && (await p.getByTestId("chat-draft-copy").count()) === 1 && (await p.getByTestId("chat-draft").getByRole("button", { name: "Open IC Memos" }).count()) === 1, "a viewer is not given the Risk Report's watch list; a memo draft has Copy and a way to IC Memos; two tool calls are answered in one message");
    await ctx.close();
  }

  // ── A phone ──
  {
    const { p, errs, ctx } = await open(b, { viewport: { width: 390, height: 844 } });
    await p.getByTestId("chat-open").click();
    await p.waitForTimeout(600);
    const tryBox = await p.getByTestId("chat-try").first().boundingBox(), panelBox = await p.getByTestId("chat-panel").locator('[role="dialog"]').boundingBox();
    check(panelBox.width >= 389 && tryBox.height >= 40 && (await noSideScroll(p)), `phone: Chat fills the screen, questions are easy to tap (${Math.round(tryBox.height)}px), and the page does not scroll sideways`);
    check(errs.length === 0, `no page errors on the phone (${errs.join("; ") || "none"})`);
    await ctx.close();
  }

  await b.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASS");
  process.exit(fails ? 1 : 0);
})();
