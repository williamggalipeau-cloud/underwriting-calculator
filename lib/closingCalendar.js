// 1.2.2 (user, 11/30): the closing calendar. Every dated milestone of a deal
// in process, purchases (Pipeline, from LOI onward) and sales (Assets for
// Sale, from listing through closing), in one place. The Closing Calendar
// tab, Home's "Deals in process" and Home's Upcoming Events all read the
// lists below, so a date shows the same everywhere.
import { ACTIVE_SALE_STAGES, allSales, stageLabel as saleStageLabel } from "@/lib/dispositions";
import { MILESTONE_KEYS_122, stageLabel as purchaseStageLabel } from "@/lib/pipeline";

// A purchase's milestones, in the order they are shown on the deal.
// [key on the pipeline deal, label, group, money at risk from this date]
export const PURCHASE_MILESTONES = [
  ["loiDate", "LOI signed", "Offer and contract"],
  ["psaDate", "P&S signed", "Offer and contract"],
  ["depositDue", "Deposit due", "Offer and contract"],
  ["ddStart", "Due diligence starts", "Due diligence"],
  ["titleObjection", "Title and survey objection deadline", "Due diligence"],
  ["envReportDue", "Environmental report due", "Due diligence"],
  ["pcaReportDue", "Property condition report due", "Due diligence"],
  ["appraisalDue", "Appraisal due", "Due diligence"],
  ["estoppelsDue", "Estoppels due", "Due diligence"],
  ["ddDeadline", "Due diligence ends", "Due diligence", true],
  ["hardDate", "Hard money due", "Due diligence", true],
  ["icApproval", "IC approval", "Approval"],
  ["loanApplication", "Loan application", "Loan"],
  ["loanCommitment", "Loan commitment", "Loan"],
  ["rateLock", "Rate lock", "Loan"],
  ["loanClosing", "Loan closing", "Loan"],
  ["insuranceBound", "Insurance bound", "Closing"],
  ["expectedClose", "Deal closing", "Closing"],
];
// The seven kinds of date added in 1.2.2 (eleven fields).
export const NEW_PURCHASE_KEYS = MILESTONE_KEYS_122;
// The dates typed in Pipeline's "Contract dates" box (the closing date has its own box).
export const PURCHASE_DATE_FIELDS = PURCHASE_MILESTONES.filter(([k]) => k !== "expectedClose");

// A sale's milestones. The loan dates are the buyer's, so they are left off
// (user, 11/30). [where on the sale, key, label, group, at risk]
export const SALE_MILESTONES = [
  ["listing", "listDate", "Listed for sale", "Marketing"],
  ["marketing", "callForOffers", "Offers due", "Marketing"],
  ["contract", "icApproval", "IC approval of the sale", "Approval"],
  ["contract", "psaDate", "P&S signed", "Contract"],
  ["contract", "depositDue", "Buyer's deposit due", "Contract"],
  ["contract", "estoppelsDue", "Estoppels due", "Contract"],
  ["contract", "ddDeadline", "Buyer's due diligence ends", "Contract", true],
  ["contract", "closingDate", "Deal closing", "Closing"],
];
export const NEW_SALE_FIELDS = [["listing", "listDate"], ["contract", "estoppelsDue"], ["contract", "icApproval"]];

// Short names for the month grid on a phone, where a day is about 45 pixels wide.
export const SHORT_LABELS = { loiDate: "LOI", psaDate: "P&S", depositDue: "Deposit", ddStart: "DD starts", titleObjection: "Title", envReportDue: "Phase I", pcaReportDue: "PCA", appraisalDue: "Appraisal", estoppelsDue: "Estoppels", ddDeadline: "DD ends", hardDate: "Hard", icApproval: "IC", loanApplication: "Loan app", loanCommitment: "Commit", rateLock: "Rate lock", loanClosing: "Loan close", insuranceBound: "Insurance", expectedClose: "Closing", listDate: "Listed", callForOffers: "Offers", closingDate: "Closing" };

export const CALENDAR_PURCHASE_STAGES = ["loi", "psa"];
export const CALENDAR_SALE_STAGES = ACTIVE_SALE_STAGES.filter((s) => s !== "preparing");

const DAY = 86400000;
const t = (iso) => Date.parse(`${iso}T00:00:00Z`);
export const daysFrom = (today, iso) => Math.round((t(iso) - t(today)) / DAY);
export const addDays = (iso, n) => new Date(t(iso) + n * DAY).toISOString().slice(0, 10);
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? ""));

const finish = (row, today) => {
  const ms = row.milestones.filter((m) => isDate(m.date));
  const upcoming = ms.filter((m) => m.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return { ...row, milestones: row.milestones.map((m) => ({ ...m, done: isDate(m.date) && m.date < today })), dated: ms.length, next: upcoming[0] ?? null };
};

// One row per deal in process, purchases first. `pipeline` is the list of
// pipeline deals; `deals` the firm's assets (their sales are on the asset).
export function calendarDeals({ pipeline = [], deals = [], today }) {
  const out = [];
  for (const d of pipeline ?? []) {
    if (!CALENDAR_PURCHASE_STAGES.includes(d.stage)) continue;
    out.push(finish({
      id: `buy:${d.id}`, kind: "purchase", tab: "pipeline", pipelineId: d.id, name: d.name || "Pipeline deal", place: [d.city, d.state].filter(Boolean).join(", "), sf: d.sf ?? null,
      stage: d.stage, stageLabel: d.stage === "psa" ? "Under contract" : purchaseStageLabel(d.stage), price: d.askingPrice ?? null, priceLabel: "",
      nextStep: d.nextStep || "", nextDate: isDate(d.nextDate) ? d.nextDate : "", close: isDate(d.expectedClose) ? d.expectedClose : "",
      milestones: PURCHASE_MILESTONES.map(([key, label, group, risk]) => ({ key, label, group, risk: !!risk, date: isDate(d[key]) ? d[key] : "" })),
    }, today));
  }
  for (const x of allSales(deals ?? [])) {
    const s = x.sale;
    if (!CALENDAR_SALE_STAGES.includes(s.stage)) continue;
    const offers = (s.offers ?? []).filter((o) => o.price > 0);
    const sel = offers.find((o) => o.selected);
    const best = offers.reduce((m, o) => Math.max(m, o.price), 0);
    const price = s.contract?.price ?? sel?.price ?? s.targetPrice ?? null;
    const close = isDate(s.contract?.closingDate) ? s.contract.closingDate : isDate(s.targetClose) ? s.targetClose : "";
    out.push(finish({
      id: `sell:${x.dealId}:${s.id}`, kind: "sale", tab: "forsale", dealId: x.dealId, saleId: s.id, name: x.asset, place: x.fund || "", sf: null,
      stage: s.stage, stageLabel: saleStageLabel(s.stage), price, priceLabel: s.contract?.price != null || sel ? "offer" : s.targetPrice != null ? "target" : "", bestOffer: !sel && best > 0 ? best : null,
      nextStep: s.stage === "offers" && !sel && offers.length ? "Choose an offer" : "", nextDate: "", close,
      // A sale with no closing date in the contract yet shows its target close as the closing.
      milestones: SALE_MILESTONES.map(([part, key, label, group, risk]) => ({ key, label: key === "closingDate" && !isDate(s.contract?.closingDate) && close ? "Target sale close" : label, group, risk: !!risk, date: key === "closingDate" ? close : isDate(s[part]?.[key]) ? s[part][key] : "" })),
    }, today));
  }
  return out;
}

// The line under a deal on Home: its next dated milestone, or the next step typed on the deal.
export function nextOf(row, today) {
  const step = row.nextStep ? { label: row.nextStep, date: row.nextDate && row.nextDate >= today ? row.nextDate : "" } : null;
  const m = row.next ? { label: row.next.label, date: row.next.date, risk: row.next.risk } : null;
  if (step && m) return !step.date || step.date <= m.date ? step : m;
  return step ?? m;
}

// Every dated milestone, one row each, in date order.
export function calendarEvents(rows) {
  return rows.flatMap((r) => r.milestones.filter((m) => m.date).map((m) => ({ id: `${r.id}:${m.key}`, date: m.date, label: m.label, short: SHORT_LABELS[m.key] ?? m.label, risk: m.risk, done: m.done, kind: r.kind, deal: r.name, rowId: r.id, price: r.price })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.deal.localeCompare(b.deal) || a.label.localeCompare(b.label));
}

// A month as weeks of seven days, Sunday first; each day carries its events.
export function monthGrid(month, events = []) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = addDays(first.toISOString().slice(0, 10), -first.getUTCDay());
  const byDay = new Map();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const days = Array.from({ length: 7 }, (_, i) => { const iso = addDays(start, w * 7 + i); return { iso, day: Number(iso.slice(8)), inMonth: iso.slice(0, 7) === month, events: byDay.get(iso) ?? [] }; });
    if (w > 3 && !days.some((d) => d.inMonth)) break;
    weeks.push(days);
  }
  return weeks;
}
export const shiftMonth = (month, n) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
export const monthName = (month) => new Date(`${month}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

// The list view's headings: this week, next week, then by month.
export function listGroups(events, today) {
  const upcoming = events.filter((e) => e.date >= today);
  const endOfWeek = addDays(today, 6 - new Date(`${today}T00:00:00Z`).getUTCDay());
  const groupOf = (e) => (e.date <= endOfWeek ? "This week" : e.date <= addDays(endOfWeek, 7) ? "Next week" : monthName(e.date.slice(0, 7)));
  const out = [];
  for (const e of upcoming) {
    const g = groupOf(e);
    if (out.at(-1)?.label !== g) out.push({ label: g, days: [] });
    const days = out.at(-1).days;
    if (days.at(-1)?.date !== e.date) days.push({ date: e.date, events: [] });
    days.at(-1).events.push(e);
  }
  return out;
}

export function calendarXlsx(rows) {
  return [["Deal", "Purchase or sale", "Stage", "Milestone", "Date", "Money at risk from this date"], ...calendarEvents(rows).map((e) => { const r = rows.find((x) => x.id === e.rowId); return [e.deal, e.kind === "sale" ? "Sale" : "Purchase", r?.stageLabel ?? "", e.label, e.date, e.risk ? "Yes" : ""]; })];
}

// ── Sample data ──
// The new dates of a sample deal are worked out from the dates the deal
// already holds (never typed separately), and only fill a blank.
export function withSampleMilestones(d) {
  const set = {};
  const put = (k, base, n) => { if (!isDate(d[k]) && isDate(base)) set[k] = addDays(base, n); };
  put("loiDate", d.psaDate, -15);
  put("titleObjection", d.ddStart, 20);
  put("loanApplication", d.psaDate, 5);
  put("icApproval", d.ddDeadline, -5);
  put("envReportDue", d.ddDeadline, -4);
  put("pcaReportDue", d.ddDeadline, -4);
  put("appraisalDue", d.ddDeadline, -3);
  put("estoppelsDue", d.ddDeadline, -3);
  put("loanCommitment", d.ddDeadline, 7);
  put("rateLock", d.loanClosing, -16);
  put("insuranceBound", d.expectedClose, -7);
  return Object.keys(set).length ? { ...d, ...set } : d;
}
export const isSampleSale = (s) => /^Sample/.test(String(s?.startedFrom ?? ""));
export function withSampleSaleMilestones(s) {
  if (!isSampleSale(s) || !CALENDAR_SALE_STAGES.includes(s.stage)) return s;
  const c = s.contract ?? {}, l = s.listing ?? {};
  const listDate = !isDate(l.listDate) && s.createdAt ? String(s.createdAt).slice(0, 10) : null;
  const est = !isDate(c.estoppelsDue) && isDate(c.ddDeadline) ? addDays(c.ddDeadline, -3) : null;
  const ic = !isDate(c.icApproval) && isDate(c.psaDate) ? addDays(c.psaDate, -5) : null;
  if (!listDate && !est && !ic) return s;
  return { ...s, ...(listDate ? { listing: { ...l, listDate } } : {}), ...(est || ic ? { contract: { ...c, ...(est ? { estoppelsDue: est } : {}), ...(ic ? { icApproval: ic } : {}) } } : {}) };
}
