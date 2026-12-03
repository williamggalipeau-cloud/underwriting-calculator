// 1.3.3, "Report a problem" (the user, 12/3: "ok. Do that"; agreed the same day: the reports are kept in a list in
// Setup, with the page and context added by Baywise). A button on every page, on a computer and on a phone: a
// colleague types what went wrong and presses Send. Baywise adds who, when, the page, the portfolio and asset
// open, the version and phone or computer. The firm's Admins see how many are open on Home and the list in
// Setup → Firm, and mark each one done. Anyone in the firm can send, Read Only people too.
// The database side is supabase/release_1_3_3.sql (one table and three functions). No email is sent.
import { supabase } from "@/lib/cloud";

export const REPORT_LABEL = "Report a problem";
export const REPORT_MAX = 2000; // letters in a report
export const REPORT_SENT = "Sent. Your firm's Admins have it in their list.";
export const REPORT_NOT_SET_UP = "Reports are not set up yet. Ask an Admin to run the 1.3.3 database script.";

// What the person typed, as it is kept: trimmed, and no longer than the limit.
export const cleanReport = (text) => String(text ?? "").replace(/\r/g, "").trim().slice(0, REPORT_MAX);
export const canSend = (text) => cleanReport(text).length > 0;

// What Baywise adds to a report by itself. Only names the person already sees on the screen.
export function reportContext({ page = "", portfolio = "", asset = "", version = "", onPhone = false, role = "" } = {}) {
  return { page: String(page || "Home"), portfolio: String(portfolio || "All portfolios"), asset: String(asset || ""), version: String(version || ""), device: onPhone ? "phone" : "computer", role: String(role || "") };
}
// The same, as one line under a report: "Debt · Model Fund I · Airport Flex Park · v1.3.3 · on a phone".
export function contextLine(context = {}) {
  const c = context ?? {};
  return [c.page, c.portfolio, c.asset, c.version ? `v${String(c.version).replace(/^v/, "")}` : "", c.device ? `on a ${c.device}` : ""].filter(Boolean).join(" · ");
}

// A row as the app holds it: { id, at, by, text, context, doneAt, doneBy }.
const rowOf = (r) => ({ id: r.id, at: r.at ?? "", by: r.by_email ?? "", text: r.body ?? "", context: r.context && typeof r.context === "object" ? r.context : {}, doneAt: r.done_at ?? null, doneBy: r.done_by ?? "" });
const notSetUp = (error) => /problem_report|schema cache|does not exist|PGRST202|42883/i.test(`${error?.code ?? ""} ${error?.message ?? ""}`);

// Send one. Returns { ok, error }.
export async function sendReport(workspaceId, text, context, { rpc = null } = {}) {
  const body = cleanReport(text);
  if (!workspaceId) return { ok: false, error: "Sign in to your firm to send a report." };
  if (!body) return { ok: false, error: "Say what went wrong first." };
  try {
    const call = rpc ?? ((name, args) => supabase().rpc(name, args));
    const { error } = await call("problem_report_send", { ws: workspaceId, body, context: context ?? {} });
    if (error) return { ok: false, error: notSetUp(error) ? REPORT_NOT_SET_UP : "The report could not be sent. Check your connection and try again." };
    return { ok: true, error: null };
  } catch { return { ok: false, error: "The report could not be sent. Check your connection and try again." }; }
}
// The firm's reports, newest first, for an Admin. null: not set up, or not an Admin.
export async function listReports(workspaceId, { rpc = null } = {}) {
  if (!workspaceId) return null;
  try {
    const call = rpc ?? ((name, args) => supabase().rpc(name, args));
    const { data, error } = await call("problem_report_list", { ws: workspaceId });
    if (error || !Array.isArray(data)) return null;
    return sortReports(data.map(rowOf));
  } catch { return null; }
}
// Mark one done, or open again. Returns true when it was saved.
export async function markReport(workspaceId, id, done, { rpc = null } = {}) {
  try {
    const call = rpc ?? ((name, args) => supabase().rpc(name, args));
    const { error } = await call("problem_report_done", { ws: workspaceId, report: id, done: !!done });
    return !error;
  } catch { return false; }
}

// Open reports first, then done ones; newest first within each.
export function sortReports(rows = []) {
  return [...rows].sort((a, b) => (!!a.doneAt - !!b.doneAt) || (String(a.at) < String(b.at) ? 1 : String(a.at) > String(b.at) ? -1 : 0));
}
export const openReports = (rows) => (rows ?? []).filter((r) => !r.doneAt);
// The line an Admin sees on Home, or "" when nothing is open.
export function reportWarning(rows) {
  const n = openReports(rows).length;
  return n ? `${n} problem${n === 1 ? "" : "s"} reported by your colleagues ${n === 1 ? "is" : "are"} waiting for an Admin.` : "";
}
// "12/3/2026" from a timestamp, in the person's own time zone.
export function reportDay(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" }); }

// ── Sample data (AGENTS.md: sample data for everything, written from what is in the application) ──
// One made-up report on the sample firm, so the list in Setup and the line on Home can be seen without typing.
// It names a page of lib/tabs.js and the first asset of the sample portfolio as the app holds it; it carries no
// figure. It is sent by the same function a person's report uses, once, and never again after it is marked done.
export const SAMPLE_REPORT_MARK = "sample";
export function sampleReport({ deals = [], fundName = "", pageLabel = "Rent Roll", version = "" } = {}) {
  const asset = deals.find((d) => /^sample-deal-/.test(String(d.id)) && String(d.inputs?.fundName ?? "").trim() === fundName) ?? null;
  const name = asset?.inputs?.propertyName ?? "";
  if (!name) return null;
  return {
    text: `Sample report (fictional): on ${pageLabel} for ${name} the table is hard to read on my screen. Could the unit column stay in view when I scroll?`,
    context: { ...reportContext({ page: pageLabel, portfolio: fundName, asset: name, version, onPhone: false, role: "User" }), [SAMPLE_REPORT_MARK]: true },
  };
}
export const hasSampleReport = (rows) => (rows ?? []).some((r) => r.context?.[SAMPLE_REPORT_MARK] === true);
// Adds the sample report when the firm holds the sample portfolio and has none. Returns true when it added one.
export async function keepSampleReport(workspaceId, rows, sample, opts = {}) {
  if (!workspaceId || !Array.isArray(rows) || !sample || hasSampleReport(rows)) return false;
  return (await sendReport(workspaceId, sample.text, sample.context, opts)).ok;
}
