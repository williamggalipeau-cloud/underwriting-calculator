// 1.3.3, "Report a problem" (the user, 12/3: "ok. Do that"; agreed the same day: a list in Setup, with the page
// and context added by Baywise): the rules (lib/problemReports.js) against a made-up database, the database
// script, and the sample report written from the sample portfolio.
const fs = require("fs");
const path = require("path");
const R = path.resolve(__dirname, "../..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };
const PR = j(R + "/lib/problemReports.js");
const SP = j(R + "/lib/samplePortfolio.js");
const { TABS } = j(R + "/lib/tabs.js");
const { TEST_INPUTS } = j(R + "/lib/testScenario.js");

// A made-up database: the three functions of supabase/release_1_3_3.sql, with the same role checks.
function world({ role = "owner", email = "dana@example.com", missing = false } = {}) {
  const w = { rows: [], seq: 0, role, email };
  w.rpc = async (name, args) => {
    if (missing) return { data: null, error: { code: "PGRST202", message: `Could not find the function public.${name} in the schema cache` } };
    if (!["owner", "editor", "viewer"].includes(w.role)) return { data: null, error: { code: "42501", message: "not of the firm" } };
    if (name === "problem_report_send") { const row = { id: ++w.seq, at: new Date(Date.UTC(2026, 11, 3, 20, 0, w.seq)).toISOString(), by_email: w.email, body: args.body, context: args.context, done_at: null, done_by: null, ws: args.ws }; w.rows.push(row); return { data: row.id, error: null }; }
    if (w.role !== "owner") return { data: null, error: { code: "42501", message: "Only an Admin" } };
    if (name === "problem_report_list") return { data: w.rows.filter((r) => r.ws === args.ws), error: null };
    if (name === "problem_report_done") { const r = w.rows.find((x) => x.id === args.report && x.ws === args.ws); if (r) { r.done_at = args.done ? "2026-12-04T01:00:00.000Z" : null; r.done_by = args.done ? w.email : null; } return { data: null, error: null }; }
    return { data: null, error: { code: "PGRST202", message: "no such function" } };
  };
  return w;
}

(async () => {
  // ── What is kept ──
  check(PR.cleanReport("  The total is cut off \r\n on my screen  ") === "The total is cut off \n on my screen" && PR.cleanReport("x".repeat(5000)).length === PR.REPORT_MAX && !PR.canSend("   \n ") && PR.canSend("a"), "a report is the person's words, trimmed, at most 2,000 letters, and never empty");
  const c = PR.reportContext({ page: "Debt", portfolio: "Model Fund I", asset: "Airport Flex Park", version: "1.3.3", onPhone: true, role: "User" });
  check(c.page === "Debt" && c.portfolio === "Model Fund I" && c.asset === "Airport Flex Park" && c.version === "1.3.3" && c.device === "phone" && c.role === "User" && Object.keys(c).length === 6, "Baywise adds the page, the portfolio, the asset, the version, phone or computer and the role, and nothing else");
  check(PR.reportContext({}).page === "Home" && PR.reportContext({}).portfolio === "All portfolios" && PR.reportContext({}).device === "computer", "with nothing open a report says Home, All portfolios, on a computer");
  check(PR.contextLine(c) === "Debt · Model Fund I · Airport Flex Park · v1.3.3 · on a phone" && PR.contextLine(PR.reportContext({ page: "Home", version: "1.3.3" })) === "Home · All portfolios · v1.3.3 · on a computer", "the line under a report reads as one sentence");

  // ── Send, list, mark done ──
  const w = world();
  check((await PR.sendReport("", "x", c, { rpc: w.rpc })).ok === false && (await PR.sendReport("w1", "   ", c, { rpc: w.rpc })).ok === false && w.rows.length === 0, "nothing is sent without a firm or without words");
  check((await PR.sendReport("w1", " First ", c, { rpc: w.rpc })).ok && (await PR.sendReport("w1", "Second", PR.reportContext({ page: "Home" }), { rpc: w.rpc })).ok && w.rows.length === 2 && w.rows[0].body === "First" && w.rows[0].context.page === "Debt", "a report is sent with its words and what Baywise added");
  let rows = await PR.listReports("w1", { rpc: w.rpc });
  check(rows.length === 2 && rows[0].text === "Second" && rows[0].by === "dana@example.com" && rows[1].context.device === "phone" && PR.openReports(rows).length === 2, "an Admin reads the firm's reports, newest first, each with who sent it");
  check(PR.reportWarning(rows) === "2 problems reported by your colleagues are waiting for an Admin." && PR.reportWarning([rows[0]]) === "1 problem reported by your colleagues is waiting for an Admin." && PR.reportWarning([]) === "" && PR.reportWarning(null) === "", "Home tells an Admin how many are open, and nothing when none is");
  check((await PR.markReport("w1", rows[0].id, true, { rpc: w.rpc })) === true, "an Admin marks a report done");
  rows = await PR.listReports("w1", { rpc: w.rpc });
  check(rows[0].text === "First" && !rows[0].doneAt && rows[1].text === "Second" && rows[1].doneAt && rows[1].doneBy === "dana@example.com" && PR.openReports(rows).length === 1, "a done report goes below the open ones, with who marked it and when");
  await PR.markReport("w1", rows[1].id, false, { rpc: w.rpc });
  check(PR.openReports(await PR.listReports("w1", { rpc: w.rpc })).length === 2, "a done report can be opened again");
  check((await PR.listReports("other-firm", { rpc: w.rpc })).length === 0, "one firm's list never holds another firm's reports");

  // ── Roles ──
  const v = world({ role: "viewer", email: "ro@example.com" });
  check((await PR.sendReport("w1", "I cannot open the lease", c, { rpc: v.rpc })).ok && v.rows.length === 1, "a Read Only person can report a problem");
  check((await PR.listReports("w1", { rpc: v.rpc })) === null && (await PR.markReport("w1", 1, true, { rpc: v.rpc })) === false && v.rows[0].done_at === null, "only an Admin reads the list or marks a report done");
  const none = world({ missing: true });
  const r = await PR.sendReport("w1", "x", c, { rpc: none.rpc });
  check(!r.ok && r.error === PR.REPORT_NOT_SET_UP && (await PR.listReports("w1", { rpc: none.rpc })) === null, "before the database script is run the person is told reports are not set up, and nothing breaks");
  check((await PR.sendReport("w1", "x", c, { rpc: async () => { throw new Error("offline"); } })).ok === false, "with no connection the person is told the report was not sent");

  // ── The sample report: written from the sample portfolio, carrying no figure of its own ──
  const deals = SP.buildSampleDeals(TEST_INPUTS).map((d) => ({ id: d.id, inputs: { ...d.inputs, fundName: SP.SAMPLE_FUND_NAME } }));
  const page = TABS.find((t) => t.id === "units").label;
  const s = PR.sampleReport({ deals, fundName: SP.SAMPLE_FUND_NAME, pageLabel: page, version: "1.3.3" });
  check(!!s && s.context.portfolio === SP.SAMPLE_FUND_NAME && deals.some((d) => d.inputs.propertyName === s.context.asset) && s.text.includes(s.context.asset) && s.text.includes(page) && TABS.some((t) => t.label === s.context.page), "the sample report names the sample portfolio, one of its assets and a page of the app, as the app holds them");
  check(s.context.sample === true && /fictional/i.test(s.text) && !/\d/.test(s.text.replace(s.context.asset, "")), "it is marked as a sample, says it is fictional and carries no figure");
  check(PR.sampleReport({ deals: [], fundName: SP.SAMPLE_FUND_NAME }) === null && PR.sampleReport({ deals: [{ id: "deal-1", inputs: { propertyName: "Mine", fundName: SP.SAMPLE_FUND_NAME } }], fundName: SP.SAMPLE_FUND_NAME }) === null, "a firm without the sample portfolio gets no sample report");
  const sw = world();
  check((await PR.keepSampleReport("w1", [], s, { rpc: sw.rpc })) === true && sw.rows.length === 1 && sw.rows[0].context.sample === true, "the sample report is added by the same function a person's report uses");
  const after = await PR.listReports("w1", { rpc: sw.rpc });
  check(PR.hasSampleReport(after) && (await PR.keepSampleReport("w1", after, s, { rpc: sw.rpc })) === false && sw.rows.length === 1, "it is added once");
  await PR.markReport("w1", after[0].id, true, { rpc: sw.rpc });
  check((await PR.keepSampleReport("w1", await PR.listReports("w1", { rpc: sw.rpc }), s, { rpc: sw.rpc })) === false && sw.rows.length === 1, "once marked done it does not come back");
  check((await PR.keepSampleReport("w1", null, s, { rpc: sw.rpc })) === false, "nothing is added while the list cannot be read (not an Admin, or not set up)");

  // ── The database script ──
  const sql = read("supabase/release_1_3_3.sql");
  check(/create table if not exists public\.problem_reports/.test(sql) && /alter table public\.problem_reports enable row level security;/.test(sql) && /revoke all on public\.problem_reports from anon, authenticated;/.test(sql) && !/create policy/.test(sql), "the table is closed to everyone signed in: it is reached through the functions only");
  check(/function public\.problem_report_send\(ws uuid, body text, context jsonb[^)]*\)[\s\S]*?ws_can\(ws, array\['owner', 'editor', 'viewer'\]\)/.test(sql), "anyone of the firm can send, Read Only too");
  check(/function public\.problem_report_list\(ws uuid\)[\s\S]*?ws_can\(ws, array\['owner'\]\)[\s\S]*?where r\.workspace_id = ws/.test(sql) && /function public\.problem_report_done\(ws uuid, report bigint, done boolean[^)]*\)[\s\S]*?ws_can\(ws, array\['owner'\]\)[\s\S]*?where r\.id = report and r\.workspace_id = ws/.test(sql), "only an Admin of that firm reads or marks, and only that firm's rows");
  check(/auth\.jwt\(\) ->> 'email'/.test(sql) && !/by_email\s*:=|by_email text\s*,\s*body/.test(sql.split("create or replace function public.problem_report_send")[1].split("returns")[0]), "the sender's name is the signed-in person's, never one the app sends");
  check(/revoke execute on function[^;]*from public, anon;/.test(sql) && /grant execute on function[^;]*to authenticated;/.test(sql) && !/service_role/.test(sql) && /safe to run again/i.test(sql), "nobody signed out can call the functions; the script uses no service key and can be run again");

  // ── On the page ──
  const app = read("app/page.jsx"), setup = read("components/SetupPage.jsx"), ui = read("components/ReportProblem.jsx");
  check(/data-testid="report-problem"[^\n]*\{REPORT_LABEL\}/.test(app) && /\(activeTab === "home" \|\| savedText \|\| canReport\)/.test(app) && /const canReport = !!\(session && dbLink\?\.id\);/.test(app), "the button is in the footer of every page, for anyone signed in to a firm");
  check(/reportContext\(\{ page: pageName, portfolio: scope, asset: DEAL_TABS\.has\(activeTab\) \? inputs\?\.propertyName : "", version: APP_VERSION, onPhone: phoneLock, role: roleLabel\(appRole\) \}\)/.test(app), "the context is taken from what is on the screen");
  check(/data-testid="reports-warning"/.test(app) && /activeTab === "home" && isAdmin && problemWarning/.test(app) && /\{hasFirm && reports\}/.test(setup) && /isAdmin && reports/.test(setup), "an Admin sees the count on Home and the list in Setup → Firm, on a phone too");
  check(/keepSampleReport\(backupFirm, problemReports, sample\)/.test(app) && /holdsSampleFund/.test(app) && !/onClick=\{[^}]*keepSampleReport/.test(app), "the sample report loads by itself on the sample firm; nobody clicks to load it");
  check(/data-testid="report-context">Baywise adds: \{contextLine\(context\)\}/.test(ui) && /data-testid="problem-report-done"/.test(ui), "the person sees what Baywise adds before sending; an Admin has Mark done on each report");

  console.log(`report133: ${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
})();
