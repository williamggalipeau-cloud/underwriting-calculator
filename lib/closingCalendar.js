// 1.2.2 (user, 11/30): the closing calendar. Every dated milestone of a deal
// in process, purchases (Pipeline, from LOI onward) and sales (Assets for
// Sale, from listing through closing), in one place. The Closing Calendar
// tab, Home's "Deals in process" and Home's Upcoming Events all read the
// lists below, so a date shows the same everywhere.
import { ACTIVE_SALE_STAGES, allSales, stageLabel as saleStageLabel } from "@/lib/dispositions";
import { MILESTONE_KEYS_122, stageLabel as purchaseStageLabel } from "@/lib/pipeline";
import { CONTRACT_DATES } from "@/lib/contractDates";
import { workflowsOf } from "@/lib/workflows";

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

// 1.2.5 (user, 11/30): "On calendar add an option for a user to create a new
// event. Require the event to be assigned to a purchase or sale." An event is
// kept on its deal (a pipeline deal's or a sale's `calendarEvents`:
// [{ id, name, date }]) and shown with the deal's own milestones.
export const EVENT_GROUP = "Other dates";
export const eventsOf = (holder) => (Array.isArray(holder?.calendarEvents) ? holder.calendarEvents.filter((e) => e && String(e.name ?? "").trim() && isDate(e.date)) : []);
export const makeEvent = ({ name, date }) => ({ id: `ce-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name: String(name ?? "").trim(), date });
export const eventReady = ({ rowId, name, date }) => !!rowId && !!String(name ?? "").trim() && isDate(date);
const eventMilestones = (holder) => eventsOf(holder).map((e) => ({ key: `event:${e.id}`, eventId: e.id, custom: true, label: e.name, homeLabel: e.name, group: EVENT_GROUP, risk: false, date: e.date }));

// The words Home uses for a milestone (lib/home.js), so a date marked
// Completed on Home and a date ticked Done here are one record (the firm's
// `actionsDone`). 1.2.5 (user, 11/30): a date that has passed is past due
// "only if [it is] still open".
const SALE_HOME_LABELS = Object.fromEntries(CONTRACT_DATES);
// Dates that record something that happened (a signing, a start, a closing) rather than something to do by a date:
// once passed they are simply past, never past due. Home reads the same list.
export const EVENT_LABELS = new Set(["P&S signed", "Due diligence starts", "Loan closing", "Deal closing", "Target sale close", "LOI signed", "Listed for sale"]);
export const purchaseActionText = (label, name) => `Purchase: ${label} (${name})`;
export const saleActionText = (label, asset) => `Sale: ${label} (${asset})`;
export const milestoneActionKey = (row, m) => (row.kind === "sale" ? ["sale", row.dealId ?? "", m.date ?? "", saleActionText(m.homeLabel ?? m.label, row.name)] : ["acquisition", "", m.date ?? "", purchaseActionText(m.homeLabel ?? m.label, row.name)]).join("|");

const finish = (row, today, done = {}, approved = null) => {
  const milestones = row.milestones.map((m) => {
    const dated = isDate(m.date);
    const actionKey = dated ? milestoneActionKey(row, m) : "";
    const completed = dated && (!!done?.[actionKey] || (m.key === "icApproval" && !!approved)); // 1.3.3.5.1 (D15): or approved on the workflow
    // done: marked done by a person. past: the date has gone by. open: past and not done (past due).
    return { ...m, actionKey, actionText: dated ? actionKey.split("|").slice(3).join("|") : "", approved: m.key === "icApproval" && !!approved, approvedAt: m.key === "icApproval" && approved ? approved : null, done: completed, past: dated && m.date < today, open: dated && m.date < today && !completed && !EVENT_LABELS.has(m.homeLabel ?? m.label) };
  });
  const ms = milestones.filter((m) => isDate(m.date));
  const upcoming = ms.filter((m) => m.date >= today && !m.done).sort((a, b) => a.date.localeCompare(b.date));
  return { ...row, milestones, dated: ms.length, pastDue: ms.filter((m) => m.open).length, next: upcoming[0] ?? null };
};

// One row per deal in process, purchases first. `pipeline` is the list of
// pipeline deals; `deals` the firm's assets (their sales are on the asset).
export function calendarDeals({ pipeline = [], deals = [], today, done = {}, workflows = null }) {
  const out = [];
  // Approved = an approval step of a workflow on this deal is complete and the workflow was not stopped (bug hunt of
  // 1.3.3.5.1: one yes of two, a later "Not approved" and a reopened approval each left an "Approved" line in the log).
  const icApproved = (kind, id) => icApprovalOf(workflows, kind, id);
  for (const d of pipeline ?? []) {
    if (!CALENDAR_PURCHASE_STAGES.includes(d.stage)) continue;
    out.push(finish({
      id: `buy:${d.id}`, kind: "purchase", tab: "pipeline", pipelineId: d.id, name: d.name || "Pipeline deal", place: [d.city, d.state].filter(Boolean).join(", "), sf: d.sf ?? null,
      stage: d.stage, stageLabel: d.stage === "psa" ? "Under contract" : purchaseStageLabel(d.stage), price: d.askingPrice ?? null, priceLabel: "",
      nextStep: d.nextStep || "", nextDate: isDate(d.nextDate) ? d.nextDate : "", close: isDate(d.expectedClose) ? d.expectedClose : "",
      milestones: [...PURCHASE_MILESTONES.map(([key, label, group, risk]) => ({ key, label, group, risk: !!risk, date: isDate(d[key]) ? d[key] : "" })), ...eventMilestones(d)],
    }, today, done, icApproved("deal", d.id)));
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
      milestones: [...SALE_MILESTONES.map(([part, key, label, group, risk]) => { const target = key === "closingDate" && !isDate(s.contract?.closingDate) && close; return { key, label: target ? "Target sale close" : label, homeLabel: target ? "Target sale close" : part === "contract" && SALE_HOME_LABELS[key] ? SALE_HOME_LABELS[key] : label, group, risk: !!risk, date: key === "closingDate" ? close : isDate(s[part]?.[key]) ? s[part][key] : "" }; }), ...eventMilestones(s)],
    }, today, done, icApproved("sale", s.id)));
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
  return rows.flatMap((r) => r.milestones.filter((m) => m.date).map((m) => ({ id: `${r.id}:${m.key}`, date: m.date, label: m.label, short: SHORT_LABELS[m.key] ?? m.label, risk: m.risk, done: m.done, open: m.open, custom: !!m.custom, kind: r.kind, deal: r.name, rowId: r.id, price: r.price })))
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

// 1.2.5 (sample data version 24): an event of the kind a person adds on the
// calendar, on each sample purchase under contract and each sample sale in
// process. Its date is worked out from a date the deal already holds, and it
// is added only when the deal has no event.
export function withSampleEvent(d) {
  if (!String(d?.id ?? "").startsWith("sample-pl-") || !CALENDAR_PURCHASE_STAGES.includes(d.stage) || Array.isArray(d.calendarEvents)) return d;
  const base = isDate(d.ddDeadline) ? d.ddDeadline : isDate(d.expectedClose) ? d.expectedClose : null;
  return base ? { ...d, calendarEvents: [{ id: `sample-ce-${d.id}`, name: "Site walk with the lender", date: addDays(base, -10) }] } : d;
}
export function withSampleSaleEvent(s) {
  if (!isSampleSale(s) || !CALENDAR_SALE_STAGES.includes(s.stage) || Array.isArray(s.calendarEvents)) return s;
  const base = isDate(s.listing?.listDate) ? s.listing.listDate : isDate(s.targetClose) ? addDays(s.targetClose, -60) : null;
  return base ? { ...s, calendarEvents: [{ id: `sample-ce-${s.id}`, name: "Broker's property tour", date: addDays(base, 14) }] } : s;
}

// 1.3.3.5.2 (sample data version 35, A10): a sample sale now starts the day of its first document, so the two dates
// the sample load worked from the old start (the listing date and the sample tour) follow it. Only a date that
// still equals what the load set is moved: one a person typed is left. before / after: the asset's sales before and
// after the start was moved. Returns `after`, changed only where needed.
export function withSampleSaleStartMoved(before = [], after = []) {
  let changed = false;
  const out = after.map((s) => {
    const was = before.find((x) => x.id === s.id);
    const d0 = String(was?.createdAt ?? "").slice(0, 10), d1 = String(s.createdAt ?? "").slice(0, 10);
    if (!was || !isSampleSale(s) || !isDate(d0) || !isDate(d1) || d0 === d1 || s.listing?.listDate !== d0) return s;
    const ev = s.calendarEvents;
    const tour = Array.isArray(ev) && ev.length === 1 && ev[0].id === `sample-ce-${s.id}` && ev[0].date === addDays(d0, 14);
    changed = true;
    return { ...s, listing: { ...s.listing, listDate: d1 }, ...(tour ? { calendarEvents: [{ ...ev[0], date: addDays(d1, 14) }] } : {}) };
  });
  return changed ? out : after;
}

// An IC approval given on the deal's or sale's workflow: the record ({ at, by }) of its completed approval step, or
// null. A stopped workflow approved nothing. The calendar, Home and the function home pages all read this, so the
// approval shows the same on each (1.3.3.5.1: Home said "Due now" beside the calendar's tick).
export function icApprovalOf(workflows, kind, id) {
  if (!workflows) return null;
  for (const r of workflowsOf(workflows).runs) {
    if (r.subject?.kind !== kind || r.subject?.id !== id || r.status === "stopped") continue;
    const st = (r.steps ?? []).find((x) => x.kind === "approval" && !!r.done?.[x.id]);
    if (st) return r.done[st.id];
  }
  return null;
}
