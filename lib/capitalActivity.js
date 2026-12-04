// ─── Actual capital activity: calls and subscription line draws/repayments ───
// A fund's ledger of what actually happened, entered or imported by the user:
//   { id, date, type: "call" | "draw" | "repay" | "expense", amount (positive $),
//     purpose: "acq:<dealId>" | "fees" | "line-repay" | "line-interest" | "other",
//     notes }
// When a fund has entries, capital called and the sub line balance up to
// today come from the ledger instead of the model (which assumes every
// purchase is drawn on the line and repaid by a call after the max days).
// Only needs dated after today come from the model: the equity for purchases
// not yet made (unless the ledger already funds that asset) and later
// shortfall and fee calls. A purchase the model dates on or before today with
// no entry tagged to it is assumed paid on its model date (and flagged).

import { readXlsxGrid, writeXlsx } from "@/lib/xlsx";
import { parseCSV } from "@/lib/fundTerms";

export const ACTIVITY_TYPES = [
  { value: "call", label: "Capital call" },
  { value: "draw", label: "Sub line draw" },
  { value: "repay", label: "Sub line repayment" },
  { value: "expense", label: "Fund expense paid" },
  { value: "distribution", label: "Distribution paid" }, // phase X; history only
];
export const PURPOSES = [
  { value: "fees", label: "Fees & expenses" },
  { value: "line-repay", label: "Sub line repayment" },
  { value: "line-interest", label: "Sub line interest & fees" },
  { value: "other", label: "Other" },
];

let seq = 0;
export const newActivityId = () => `ca-${Date.now().toString(36)}-${++seq}`;

const sum = (xs) => xs.reduce((s, x) => s + (Number(x.amount) || 0), 0);

// ── Dry powder: ONE rule for every page (the user, 12/4, plan "Dry powder, agreed 12/4") ──
// Dry powder = uncalled capital (commitments less called) less the sub line balance less the purchases already made
// that no capital activity is entered for. Portfolio Return, Portfolio Summary, Home, the Pipeline report, Portfolio
// Impact and the running totals of the capital activity table all read this (through lib/fundPlan fundCapital).
export function dryPowderOf({ commitments, called, line, untagged }) {
  return (Number(commitments) || 0) - (Number(called) || 0) - (Number(line) || 0) - (Number(untagged) || 0);
}

// An entry is tagged when its purpose names an asset, a fee or a repayment. Anything else ("Other", or none) is untagged.
export const isUntagged = (a) => !(a?.purpose?.startsWith("acq:") || a?.purpose === "fees" || a?.purpose === "line-repay" || a?.purpose === "line-interest");

// 1.3.3.5.2 (E33, the user 12/4: "I agree with you"): an untagged capital call or line draw counts against the
// purchases no entry is tagged to, before those purchases are taken off dry powder a second time.
// What can count: the untagged calls and untagged line draws entered up to the day. Money that went to pay down the
// line cannot also have paid for a purchase, so repayments entered are taken off first, except those matched by a
// call tagged "Sub line repayment" (an untagged call that repaid a draw is not counted twice). Never below zero.
// Automatic fund expense entries (and kept ones) are not part of it: they are tagged to fees and repay themselves.
export function untaggedCover(activity, todayISO) {
  const rows = (activity ?? []).filter((a) => a.date && a.date <= todayISO && Number(a.amount) > 0 && !a.auto && a.source !== "kept");
  const raised = sum(rows.filter((a) => (a.type === "call" || a.type === "draw") && isUntagged(a)));
  const repaid = sum(rows.filter((a) => a.type === "repay"));
  const repayCalls = sum(rows.filter((a) => a.type === "call" && a.purpose === "line-repay"));
  return Math.max(0, raised - Math.max(0, repaid - repayCalls));
}

// The purchases made by the day that no entry is tagged to, each with what is still not covered by an untagged call
// or draw (oldest purchase covered first). purchases: [{ date, amount (>0), dealId }]. One sum, used for dry powder
// (actualCapital below) and for the fund's cash flows (lib/fundFlows), so the two can never count them differently.
export function untaggedPurchases(purchases, activity, todayISO) {
  const funded = new Set((activity ?? []).filter((a) => a.date && Number(a.amount) > 0 && a.purpose?.startsWith("acq:")).map((a) => a.purpose.slice(4)));
  let cover = untaggedCover(activity, todayISO);
  return (purchases ?? [])
    .filter((c) => c.dealId && c.date <= todayISO && !funded.has(c.dealId) && Number(c.amount) > 0)
    .map((c, i) => ({ c, i }))
    .sort((x, y) => (x.c.date < y.c.date ? -1 : x.c.date > y.c.date ? 1 : x.i - y.i))
    .map(({ c }) => {
      const covered = Math.min(Number(c.amount), cover);
      cover -= covered;
      return { ...c, covered, left: Number(c.amount) - covered };
    });
}

// activity: ledger entries. modelCalls: [{ date, amount (>0), dealId?, purchase? }]
// LP + GP capital needs from the model before the sub line (purchase equity,
// shortfalls, fund fees).
export function actualCapital(activity, { todayISO, ipEndISO, commitments, modelCalls }) {
  const rows = (activity ?? []).filter((a) => a.date && Number(a.amount) > 0);
  const upTo = (iso) => rows.filter((a) => a.date <= iso);
  const calledBy = (iso) => sum(upTo(iso).filter((a) => a.type === "call"));
  const lineBy = (iso) => {
    const r = upTo(iso);
    return Math.max(0, sum(r.filter((a) => a.type === "draw")) - sum(r.filter((a) => a.type === "repay")));
  };
  // Assets the ledger has already funded (by a call or a line draw).
  const funded = new Set(rows.filter((a) => a.purpose?.startsWith("acq:")).map((a) => a.purpose.slice(4)));
  const future = (modelCalls ?? []).filter(
    (c) => c.date > todayISO && !(c.purchase && c.dealId && funded.has(c.dealId))
  );
  const needsAfter = sum(future);
  // Purchases the model dates on or before today that no entry is tagged to, and what of them no untagged call or
  // draw covers (E33).
  const purchaseCalls = (modelCalls ?? []).filter((c) => c.purchase);
  const untaggedPast = untaggedPurchases(purchaseCalls, rows, todayISO);
  const needsThroughIP = sum(future.filter((c) => c.date <= ipEndISO));

  const calledToDate = calledBy(todayISO);
  const lineToday = lineBy(todayISO);
  // Past purchases with no tagged entry: what untagged calls and draws do not cover is assumed paid on the model's date.
  const untaggedTotal = sum(untaggedPast);
  const untaggedAmount = untaggedPast.reduce((s, c) => s + c.left, 0);
  const dryPowderToday = dryPowderOf({ commitments, called: calledToDate, line: lineToday, untagged: untaggedAmount });
  const ipPassed = ipEndISO < todayISO;
  return {
    hasActuals: rows.some((a) => a.type !== "distribution" && a.type !== "expense"), // 1.1.31: a recorded distribution or fund expense alone does not switch capital called to the ledger (it read $0); the same rule as hasCapitalActivity in lib/fundFlows
    lastDate: rows.reduce((m, a) => (a.date > m ? a.date : m), ""),
    calledToDate,
    lineToday,
    dryPowderToday,
    futureNeeds: needsAfter,
    projectedCalls: calledToDate + lineToday + untaggedAmount + needsAfter,
    untaggedAmount,
    untaggedTotal, // the purchases with no entry tagged, before the untagged calls and draws are counted against them
    untaggedCovered: untaggedTotal - untaggedAmount,
    uncommitted: dryPowderToday - needsAfter,
    dryPowderAtIPEnd: ipPassed
      ? dryPowderOf({ commitments, called: calledBy(ipEndISO), line: lineBy(ipEndISO), untagged: untaggedPurchases(purchaseCalls, rows, ipEndISO).reduce((s, c) => s + c.left, 0) })
      : dryPowderToday - needsThroughIP,
    pctCalledToDate: commitments > 0 ? (calledToDate / commitments) * 100 : NaN,
    fundedAssets: funded,
    untaggedPast,
    totals: {
      calls: sum(rows.filter((a) => a.type === "call")),
      draws: sum(rows.filter((a) => a.type === "draw")),
      repays: sum(rows.filter((a) => a.type === "repay")),
    },
  };
}

export function purposeLabel(purpose, deals) {
  if (purpose?.startsWith("acq:")) {
    const d = deals.find((x) => x.id === purpose.slice(4));
    return `Acquisition – ${d?.inputs?.propertyName || "removed asset"}`;
  }
  return PURPOSES.find((p) => p.value === purpose)?.label ?? "Other";
}

// ── Import / export ──
const norm = (s) => String(s ?? "").toLowerCase().replace(/[\s_]+/g, " ").replace(/[()$]/g, "").trim();
const COLS = {
  date: ["date", "call date", "value date", "transaction date", "due date"],
  type: ["type", "transaction type", "activity", "transaction"],
  amount: ["amount", "amount $", "total", "call amount", "capital called"],
  purpose: ["purpose", "asset", "use", "use of proceeds", "description", "investment"],
  notes: ["notes", "note", "memo", "comments", "details"],
};
function toDate(v) {
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? 2000 + Number(m[3]) : m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const n = Number(s);
  if (n > 20000 && n < 80000) return new Date(Date.UTC(1899, 11, 30) + n * 86_400_000).toISOString().slice(0, 10);
  return null;
}
const money = (v) => {
  const s = String(v ?? "").trim();
  const neg = /^\(.*\)$/.test(s) || s.startsWith("-");
  const n = parseFloat(s.replace(/[$,()\s-]/g, ""));
  return isFinite(n) ? (neg ? -n : n) : null;
};
function typeOf(v) {
  const t = norm(v);
  if (/repay|paydown|pay down/.test(t)) return "repay";
  if (/draw|borrow|advance/.test(t)) return "draw";
  if (/call|contribution|capital/.test(t) || !t) return "call";
  return null;
}
function purposeOf(v, deals) {
  const t = norm(v);
  if (!t) return "other";
  const d = deals.find((x) => norm(x.inputs?.propertyName) && t.includes(norm(x.inputs.propertyName)));
  if (d) return `acq:${d.id}`;
  if (/interest|unused|commitment fee/.test(t)) return "line-interest";
  if (/line|facility|sub/.test(t) && /repay|paydown/.test(t)) return "line-repay";
  if (/fee|expense|organi[sz]ation|management/.test(t)) return "fees";
  return "other";
}

export async function activityFromFile(file, deals) {
  const grid = /\.xlsx$/i.test(file.name) ? await readXlsxGrid(await file.arrayBuffer()) : parseCSV(await file.text());
  let header = -1, idx = {};
  for (let r = 0; r < Math.min(grid.length, 25); r++) {
    const h = (grid[r] ?? []).map(norm);
    const found = {};
    for (const [k, syn] of Object.entries(COLS)) {
      const i = h.findIndex((x) => syn.includes(x) || syn.some((w) => x.startsWith(`${w} `)));
      if (i >= 0) found[k] = i;
    }
    if (found.date != null && found.amount != null) {
      header = r;
      idx = found;
      break;
    }
  }
  if (header < 0) throw new Error("Couldn't find Date and Amount columns. Use the template.");
  const out = [];
  let skipped = 0;
  for (const row of grid.slice(header + 1)) {
    if (!row?.some((v) => String(v ?? "").trim())) continue;
    const g = (k) => (idx[k] != null ? row[idx[k]] : "");
    const date = toDate(g("date"));
    const amt = money(g("amount"));
    const type = typeOf(g("type"));
    if (!date || !amt || !type) { skipped++; continue; }
    out.push({ id: newActivityId(), date, type, amount: Math.abs(amt), purpose: purposeOf(g("purpose"), deals), notes: String(g("notes") ?? "").trim(), source: "import" });
  }
  return { rows: out, skipped };
}

// Entries in date order (ties keep their entry order), each with the running
// totals after it: capital called to date, sub line balance (draws −
// repayments) and, when commitments are known, dry powder: the fund's one dry
// powder rule (dryPowderOf above) as of that entry.
// purchases (optional): the fund's purchases [{ date, amount (>0), dealId }]. When given, the purchases made by an
// entry's date that no entry is tagged to (less what untagged calls and draws cover) come off its dry powder, as on
// the fund's dry powder figure; without them the column is commitments − called − line balance.
export function withRunningTotals(activity, commitments = 0, { purchases = null } = {}) {
  let called = 0;
  let line = 0;
  const all = activity ?? [];
  return [...all]
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (x.a.date < y.a.date ? -1 : x.a.date > y.a.date ? 1 : x.i - y.i))
    .map(({ a }) => {
      const amt = Number(a.amount) || 0;
      if (a.type === "call") called += amt;
      else if (a.type === "draw") line += amt;
      else if (a.type === "repay") line -= amt;
      const untagged = purchases && a.date ? untaggedPurchases(purchases, all, a.date).reduce((s, c) => s + c.left, 0) : 0;
      return { ...a, run: { called, line, dryPowder: commitments > 0 ? dryPowderOf({ commitments, called, line, untagged }) : null } };
    });
}

export function activityXlsx(activity, deals, commitments = 0) {
  const header = [
    "Date", "Type (Capital call / Sub line draw / Sub line repayment)", "Amount ($)", "Purpose (asset name, Fees, Sub line repayment, Sub line interest, Other)", "Notes",
    "Source (calculated)",
    "Running: called to date (calculated)", "Running: sub line balance (calculated)", ...(commitments > 0 ? ["Running: dry powder (calculated)"] : []),
  ];
  const rows = withRunningTotals(activity, commitments).map((a) => [
    a.date,
    ACTIVITY_TYPES.find((t) => t.value === a.type)?.label ?? a.type,
    Number(a.amount) || 0,
    a.purpose?.startsWith("acq:") ? deals.find((d) => d.id === a.purpose.slice(4))?.inputs?.propertyName ?? "" : purposeLabel(a.purpose, deals),
    a.notes ?? "",
    a.auto ? "Automatic" : a.source === "kept" ? "Automatic, kept" : a.source === "import" ? "User imported" : "User added",
    a.run.called,
    a.run.line,
    ...(commitments > 0 ? [a.run.dryPowder] : []),
  ]);
  return writeXlsx([header, ...rows], { sheetName: "Capital activity", colWidths: [12, 34, 14, 40, 40, 16, 20, 20, 20] });
}

// 1.3.3.3 (the user, 12/3: "the called to date $ is not adding up to the commitments used. Is that because assets have
// been purchased on the sub line, and the sub line hasn't been paid down yet?"): the parts of "Commitments used incl.
// plans", each as an amount, so the sum can be checked on the card. Called to date is always listed; the others only
// when there is an amount. They add to `projectedCalls` (checked in tests/node/tieout).
export function commitmentsUsedParts(capital) {
  const c = capital ?? {};
  return [
    { id: "called", label: "called to date", amount: Number(c.calledToDate) || 0, always: true },
    { id: "line", label: "on the sub line, not yet repaid", amount: Number(c.lineToday) || 0 },
    { id: "untagged", label: "purchases with no entry tagged", amount: Number(c.untaggedAmount) || 0 },
    { id: "future", label: "needs after today", amount: Number(c.futureNeeds) || 0 },
  ].filter((p) => p.always || Math.abs(p.amount) >= 0.5).map(({ always: _a, ...p }) => p);
}
