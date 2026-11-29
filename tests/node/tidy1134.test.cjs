// 1.1.34: the tidy-up release.
//   the business plan PDF's Capital plan is the screen's (source, spent from
//   the invoices, status, tie-out);
//   F4  the database's own change-log lines are left out unless asked;
//   F9  the fund terms CSV cannot carry a formula, and reads back the same;
//   D16 pipeline stages read by their names; D9 old screen names are gone.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const CP = j(R + "/lib/capitalProjects.js");
const A = j(R + "/lib/audit.js");
const FT = j(R + "/lib/fundTerms.js");
const SF = j(R + "/lib/sampleFund.js");
const { stageLabel } = j(R + "/lib/pipeline.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const num = (s) => Number(String(s).replace(/[^0-9.\-]/g, ""));

// ── The plan PDF's Capital plan = the screen's ──
const fund = SF.buildSampleFund({ todayISO: "2026-11-27" });
let withPlan = 0;
for (const d of fund.deals) {
  const bp = d.inputs.businessPlan;
  const plan = bp?.revisions?.at(-1)?.plan;
  if (!plan?.capital?.length) continue;
  withPlan++;
  const t = CP.capitalPdfTable(d.inputs, plan, bp);
  const tie = CP.capitalTieOut(d.inputs, plan, bp);
  const rows = t.body.slice(0, -1), total = t.body.at(-1);
  const n = d.inputs.propertyName;
  check(rows.length === tie.rows.length && rows.every((r, i) => r[0] === tie.rows[i].project && num(r[4]) === Math.round(tie.rows[i].budget) && num(r[5]) === Math.round(tie.rows[i].spent) && num(r[6]) === Math.round(tie.rows[i].remaining)), `${n}: each PDF row is the screen's project, budget, spent and remaining`);
  check(total[0] === "Total" && num(total[4]) === Math.round(tie.budget) && num(total[5]) === Math.round(tie.spent) && Math.abs(rows.reduce((s, r) => s + num(r[4]), 0) - num(total[4])) <= rows.length, `${n}: the total row is the sum of the rows (${total[4]} budget, ${total[5]} spent)`);
  check(t.note === tie.text && num(total[4]) === Math.round(d.inputs.capexBudget) && /^Ties to the underwritten budget/.test(t.note), `${n}: the note is the screen's tie-out and the total is the Capex Budget`);
  check(rows.every((r) => ["Underwriting", "Unbudgeted"].includes(r[2])) && rows.every((r, i) => (tie.rows[i].spentFrom === "invoices") === /\(invoices\)$/.test(r[5])), `${n}: source and where spent comes from are printed`);
}
check(withPlan >= 9, `every sample asset with a capital plan is checked (${withPlan})`);
{
  // An unbudgeted project shows as such and the note says the plan is above budget.
  const d = fund.deals.find((x) => x.inputs.businessPlan?.revisions?.at(-1)?.plan?.capital?.length);
  const bp = d.inputs.businessPlan, plan = bp.revisions.at(-1).plan;
  const p2 = { ...plan, capital: [...plan.capital, { id: "new1", project: "Signage", type: "Other", scope: "", budget: 38000, spent: 0 }] };
  const t = CP.capitalPdfTable(d.inputs, p2, bp);
  check(t.body.at(-2)[2] === "Unbudgeted" && /\$38,000 above the underwritten budget/.test(t.note) && num(t.body.at(-1)[4]) === Math.round(d.inputs.capexBudget) + 38000, "a project added after underwriting prints as Unbudgeted, in the total and in the note");
  const none = CP.capitalPdfTable({ capexBudget: 0 }, { capital: [] }, null);
  check(none.body.length === 0 && none.note === "", "no projects and no budget: no rows and no note");
}
check(/capitalPdfTable\(inputs, p, bp/.test(fs.readFileSync(R + "/lib/businessPlanPdf.js", "utf8")), "the business plan PDF prints that table");

// ── F4: the database's own lines ──
{
  const log = [{ area: "Asset", item: "A" }, { area: "Saved record", item: "deal/x", field: "Changed" }, { area: "Portfolio", item: "F" }, { area: "Saved record", item: "fund/F", field: "Created" }];
  const off = A.splitDbOwnLines(log, false), on = A.splitDbOwnLines(log, true);
  check(off.rows.length === 2 && off.own === 2 && off.rows.every((e) => e.area !== "Saved record"), "the Change Log leaves the database's own lines out, and counts them");
  check(on.rows.length === 4 && on.own === 2, "ticked: all lines");
  check(A.splitDbOwnLines(null, false).rows.length === 0 && A.isDbOwnLine({ area: A.DB_OWN_AREA }), "an empty log is an empty list");
  const sql = fs.readFileSync(R + "/supabase/release_1_1_34.sql", "utf8");
  check(sql.includes(`'${A.DB_OWN_AREA}'`) && /create trigger firm_records_audit after insert or update on public\.firm_records/.test(sql) && /if new\.kind = 'local_log' then return null/.test(sql), "the script writes that area, on every insert and update, and skips the working log");
  check(/revoke all on function public\.firm_records_audit\(\) from public, anon, authenticated/.test(sql) && /security definer set search_path = public/.test(sql), "nobody can call the trigger's function directly");
  check(/credit_update[\s\S]*with check[\s\S]*lease_documents l where l\.id = lease_id and l\.workspace_id = lease_credit_documents\.workspace_id/.test(sql), "F5: a changed credit row is checked against its lease's firm");
}

// ── F9: the fund terms CSV ──
{
  const terms = { ...FT.DEFAULT_FUND_TERMS, name: "=HYPERLINK(\"http://x\")" };
  const csv = FT.termsToCSV(terms);
  const cells = FT.parseCSV(csv).flat();
  check(!cells.some((c) => /^[=+@]/.test(c)) && cells.some((c) => c.startsWith("'=HYPERLINK")), "a name that starts with = is written with a leading apostrophe");
  check(!cells.some((c) => /^'-?\d/.test(c)), "numbers, negative ones included, are left as they are");
  const back = FT.rowsToTerms(FT.parseCSV(csv)).terms;
  const plain = FT.rowsToTerms(FT.parseCSV(FT.termsToCSV({ ...FT.DEFAULT_FUND_TERMS, name: "Plain Fund" }))).terms;
  check(back.name === terms.name && plain.name === "Plain Fund", `read back, the name is what was typed (${back.name})`);
  const strip = ({ name, ...rest }) => JSON.stringify(rest);
  check(strip(back) === strip(plain), "and nothing else in the terms differs");
}

// ── Names ──
check(stageLabel("loi") === "LOI" && stageLabel("psa") === "Under contract (PSA)", "pipeline stages read LOI and Under contract (PSA), not Loi and Psa");
{
  const src = (f) => fs.readFileSync(R + "/" + f, "utf8");
  const ui = ["components/UnitRoll.jsx", "components/Pipeline.jsx", "components/Home.jsx", "components/PropertyMgmt.jsx", "components/FundTermsEditor.jsx", "components/AssetMedia.jsx", "components/CloudPanel.jsx", "components/RiskReport.jsx", "components/ScreenerFundImpact.jsx"].map(src).join("\n");
  const shown = ui.split("\n").filter((l) => !/^\s*(\/\/|\{\/\*|\*)/.test(l)).join("\n");
  for (const old of ["Unit Lease Roll", "Open in Screener", "the Dashboard", "Dashboard&apos;s", "on Portfolio Limits", "KRI Trending", "within about a second", "Unit Roll update"]) check(!shown.includes(old), `"${old}" is no longer shown`);
  check(/stageLabel\(r\.stage\)/.test(src("components/ScreenerFundImpact.jsx")), "the Underwriter's deal picker uses the stage names");
  check(/if \(!d\.quick\) return d;/.test(src("app/page.jsx")), "H8: the rate curve is put only on a deal that has a screening copy");
  check(!fs.existsSync(R + "/components/CapitalAnalysis.jsx") && !fs.existsSync(R + "/public/next.svg") && !fs.existsSync(R + "/scripts/sample-leases/abstract_07.py"), "H6: the unused screen and leftover files are gone");
}

// ── H1: one number reader, one year helper, two named month counts ──
{
  const F = j(R + "/lib/format.js"), TL = j(R + "/lib/fundTimeline.js"), L = j(R + "/lib/leases.js");
  const cases = [["(1,234)", -1234], ["$1,234.50", 1234.5], ["12%", 12], [" 1 234 ", 1234], ["-5", -5], ["", null], ["n/a", null], ["—", null], ["-", null], [null, null], [7, 7], ["abc", null], ["($2,500.75)", -2500.75]];
  for (const [inp, want] of cases) check(F.parseNumber(inp) === want, `parseNumber(${JSON.stringify(inp)}) = ${want} (got ${F.parseNumber(inp)})`);
  const src = (f) => fs.readFileSync(R + "/" + f, "utf8");
  for (const f of ["comps", "pipeline", "valuations", "benchmarks", "market", "construction"]) check(/const num = parseNumber;/.test(src(`lib/${f}.js`)), `lib/${f}.js reads numbers with the shared reader`);
  const C = j(R + "/lib/comps.js"), V = j(R + "/lib/valuations.js");
  check(typeof C === "object" && typeof V === "object", "the import readers still load");
  check(TL.addYears("2024-02-29", 1) === "2025-02-28" && TL.addYears("2024-02-29", 4) === "2028-02-29" && TL.addYears("2026-01-31", 2) === "2028-01-31", "Feb 29 plus a year is Feb 28; plus four years is Feb 29");
  for (const f of ["tenantCredit", "samplePropertyMgmt", "sampleVentureData"]) check(/import \{ addYears \} from "@\/lib\/fundTimeline"/.test(src(`lib/${f}.js`)) && !/const addYears = /.test(src(`lib/${f}.js`)), `lib/${f}.js uses the one addYears`);
  check(Math.abs(TL.monthsHeld("2026-01-30", "2026-09-30") - 243 / 30.4375) < 1e-9 && TL.monthsHeld("2026-01-30", "2026-01-30") === 0, "months held is days over the average month");
  check(L.monthsBetween("2026-01-15", "2027-01-15") === 12 && Math.abs(L.monthsBetween("2026-01-15", "2026-03-30") - 2.5) < 1e-9, "months between two dates is calendar months plus days over 30");
  for (const f of ["riskReport", "dispositionCandidates", "fundDebt"]) check(!/const monthsBetween = /.test(src(`lib/${f}.js`)) && /monthsBetween \}? ?from "@\/lib\/leases"|monthsBetween \} from "@\/lib\/leases"/.test(src(`lib/${f}.js`)), `lib/${f}.js has no month count of its own`);
  check(/monthsHeld\(acq, q\)/.test(src("lib/valuations.js")) && /monthsHeld\(acq, asOf\)/.test(src("lib/fundDebt.js")) && !/30\.4375/.test(src("lib/valuations.js") + src("lib/fundDebt.js")), "the valuation and Portfolio Debt count months held with the same function");
  const copies = fs.readdirSync(R + "/components").filter((f) => /iso\.slice\(5, 7\)\)\}\/\$\{Number\(iso\.slice\(8, 10\)/.test(src(`components/${f}`)));
  check(copies.length === 0, `no screen has its own copy of the date format${copies.length ? ": " + copies.join(", ") : ""}`);
  check(F.usDate("2026-09-30") === "9/30/2026" && F.usDate("", { blankAs: "" }) === "" && F.usDate("TBD") === "—", "a date reads 9/30/2026; a blank or malformed one is blank, never NaN/NaN");
}

console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass})`);
process.exit(fail ? 1 : 0);
