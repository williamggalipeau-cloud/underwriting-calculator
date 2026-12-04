// Phase Z: the Home page (the app opens on it). Everything here is computed
// from data already loaded, for the portfolio chosen in the "Working on"
// picker (callers pass the scoped deals and funds). Nothing is saved.
import { loanInForce } from "@/lib/refinance";
import { agreementEvents } from "@/lib/portfolioSetup";
import { tenantInsuranceItems } from "@/lib/tenantInsurance";
import { capitalOverBudget } from "@/lib/capitalProjects";
import { endedLeases, unitsToday } from "@/lib/leaseHistory";
import { DEFAULT_FUND_TERMS } from "@/lib/fundTerms";
import { fundType } from "@/lib/fundTypes";
import { fundValuation } from "@/lib/valuations";
import { capitalSummary, keyDates } from "@/lib/fundSummary";
import { fundVariance, kpiActuals, milestoneStatus, planDates, varianceReport, waltVsPlan } from "@/lib/businessPlan";
import { assetValuation, distributionPolicy } from "@/lib/valuations";
import { underwrite } from "@/lib/calculations";
import { aggregate as aggregateDelinquency } from "@/lib/delinquency";
import { late60 } from "@/lib/agedRent";
import { STAGES, totalsByStage } from "@/lib/pipeline";
import { activeSales, allSales } from "@/lib/dispositions";
import { ACTIVE_PROSPECT_STAGES, allProspects, planTarget } from "@/lib/leasing";
import { debtAlerts, fundLoans } from "@/lib/fundDebt";
import { criticalDates } from "@/lib/leaseViews";
import { ACTIVE_STAGES as PIPELINE_ACTIVE } from "@/lib/pipeline";
import { EVENT_LABELS, NEW_SALE_FIELDS, PURCHASE_MILESTONES, SALE_MILESTONES, eventsOf, icApprovalOf, purchaseActionText, saleActionText } from "@/lib/closingCalendar";
import { CONTRACT_DATES } from "@/lib/contractDates";
export { CONTRACT_DATES };
import { conditionSummary, insuranceSummary, pmDates } from "@/lib/propertyMgmt";
import { delinquencyDates, delinquencyTab } from "@/lib/rentDelinquency";
const PM_KINDS = new Set(["tax", "insurance", "tenantins", "contract", "condition", "delinquency"]);
// "Quarterly within 45 days; annual within 120 days" → { quarterlyDays: 45, annualDays: 120 }; null when no days are stated.
export function lenderReporting(text) {
  const t = String(text ?? "");
  const q = t.match(/quarter\w*[^;.]*?within\s+(\d+)\s+days/i), a = t.match(/annual\w*[^;.]*?within\s+(\d+)\s+days/i);
  return q || a ? { quarterlyDays: q ? Number(q[1]) : 0, annualDays: a ? Number(a[1]) : 0 } : null;
}
import { submarketSummary } from "@/lib/market";
import { isSold } from "@/lib/assetStatus";

const DAY = 86400000;
const days = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const addYears = (iso, y) => {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  const whole = Math.floor(y);
  d.setUTCFullYear(d.getUTCFullYear() + whole);
  d.setUTCMonth(d.getUTCMonth() + Math.round((y - whole) * 12));
  return d.toISOString().slice(0, 10);
};
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const termsOf = (funds, name) => ({ ...DEFAULT_FUND_TERMS, ...(funds[name] ?? {}), name });
const held = (d, today) => d.inputs?.fundName && d.inputs.acquisitionDate && d.inputs.acquisitionDate <= today && !isSold(d.inputs, today); // 1.1.26: a sold asset is no longer held
// Last completed calendar quarter end on or before today.
export function lastQuarterEnd(today) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  const q = Math.floor((m - 1) / 3); // 0..3 = the current quarter
  const ends = ["03-31", "06-30", "09-30", "12-31"];
  return q === 0 ? `${y - 1}-12-31` : `${y}-${ends[q - 1]}`;
}

// ── Today: what needs attention ──
// kinds: lease (expiring ≤ 90 days), loan (maturing ≤ 18 months), cap
// (expiring ≤ 12 months), appraisal (no mark for the last quarter), rent
// (60+ days late), budget (NOI behind plan). Each item opens its tab.
export function attentionList(deals, funds, valuations = {}, { todayISO, leaseDays = 90, loanDays = 548, capDays = 366, leasingDays = 7, pmWithin = 60, lookbackDays = 0 } = {}) {
  const items = [];
  const push = (x) => items.push({ days: x.date ? days(todayISO, x.date) : null, ...x });
  const own = deals.filter((d) => held(d, todayISO));
  // 1.2.23: each lease's share of its portfolio's rent today, so the Executive Dashboard can keep the very large ones (executiveEvents).
  const rentOf = (u) => (u.leaseStatus === "occupied" && isFinite(u.currentRentPSF) && u.squareFeet > 0 ? u.currentRentPSF * u.squareFeet : 0);
  const fundRent = {};
  for (const d of own) { const f = d.inputs.fundName || ""; fundRent[f] = (fundRent[f] ?? 0) + unitsToday(d.inputs, todayISO).reduce((t, u) => t + rentOf(u), 0); }
  for (const d of own) {
    const inp = d.inputs;
    const asset = inp.propertyName || d.id;
    // 1.1.24: leases are read as of today (a lease signed since purchase is
    // the one that expires next), and leases that have ended with nothing
    // newer recorded are one item per asset (before 1.1.24 each was its own
    // "expires" item, past due, for a year after it ended).
    const ended = endedLeases(inp, todayISO);
    if (ended.length) push({ kind: "leaseended", tab: "units", dealId: d.id, asset, date: null, count: ended.length, text: `${ended.length} lease${ended.length === 1 ? " has" : "s have"} ended with no newer lease recorded (${asset}): add the lease signed since on the Rent Roll` });
    for (const u of unitsToday(inp, todayISO)) {
      if (u.leaseStatus !== "occupied" || !u.leaseEnd) continue;
      if (u.leaseEnd < todayISO) continue; // already ended: counted in the one item above, not listed unit by unit
      const n = days(todayISO, u.leaseEnd);
      if (n >= -lookbackDays && n <= leaseDays) push({ kind: "lease", tab: "leases", dealId: d.id, asset, date: u.leaseEnd, rentShare: fundRent[inp.fundName || ""] > 0 ? rentOf(u) / fundRent[inp.fundName || ""] : 0, text: `${u.tenantName || u.name || "Lease"} expires (${asset})` });
    }
    // 1.2.21: the dates of the loan in force today; a refinance still ahead is a date of its own.
    const force = loanInForce(inp, todayISO);
    if (force.refinanced ? force.loan.maturity : Number(inp.loanTermYears) > 0) {
      const m = force.refinanced ? force.loan.maturity : addYears(inp.acquisitionDate, Number(inp.loanTermYears));
      const n = days(todayISO, m);
      if (n >= -lookbackDays && n <= loanDays) push({ kind: "loan", tab: "debt", dealId: d.id, asset, date: m, text: `Loan matures (${asset})` });
    }
    if (force.refinance && !force.refinanced && force.start) {
      const n = days(todayISO, force.start);
      if (n >= 0 && n <= loanDays) push({ kind: "loan", tab: "debt", dealId: d.id, asset, date: force.start, text: `${force.refinance.status === "closed" ? "Refinance starts" : "Planned refinance"} (${asset})` });
    }
    const capped = !force.refinanced && ((Number(inp.capStrikeRatePct) || 0) > 0 || (inp.capStrikeRatesByYear ?? []).some((x) => x > 0));
    if (capped) {
      const term = Number(inp.capTermYears) || 1;
      const yearsIn = Math.max(0, days(inp.acquisitionDate, todayISO) / 365.25);
      const end = addYears(inp.acquisitionDate, (Math.floor(yearsIn / term) + 1) * term);
      const n = days(todayISO, end);
      if (n >= 0 && n <= capDays) push({ kind: "cap", tab: "debt", dealId: d.id, asset, date: end, text: `Rate cap expires (${asset})` });
    }
  }
  // Leasing: an active prospect's next step due within 7 days (or overdue).
  for (const x of allProspects(own)) {
    const p = x.p;
    if (!ACTIVE_PROSPECT_STAGES.includes(p.stage) || !p.nextDate) continue;
    if (days(todayISO, p.nextDate) <= leasingDays) push({ kind: "leasing", tab: "leasing", dealId: x.dealId, asset: x.asset, date: p.nextDate, text: `${p.nextStep || "Next step"}: ${p.tenant || "prospect"} (${x.asset})` });
  }
  // Property management: tax bills, renewals and contract notices within 60 days; immediate repairs.
  for (const x of pmDates(own, todayISO, { within: pmWithin })) push(x);
  // Debt: covenant breaches now, and extension tests failing within 18 months.
  try { for (const a of debtAlerts(own, valuations, todayISO)) push({ ...a, tab: "funddebt" }); } catch { /* keep the rest */ }
  // Appraisals: held since before the last quarter end with no mark for it.
  const lq = lastQuarterEnd(todayISO);
  const unmarked = own.filter((d) => d.inputs.acquisitionDate <= lq && !(valuations[d.id] ?? {})[lq]);
  if (unmarked.length) push({ kind: "appraisal", tab: "valuations", date: addDays(lq, 45), text: `${unmarked.length} asset${unmarked.length === 1 ? "" : "s"} without a ${lq} valuation`, assets: unmarked.map((d) => d.inputs.propertyName) });
  // Rent 60+ days late, from each fund's latest delinquency report.
  for (const [name, f] of Object.entries(funds)) {
    const dq = f?.delinquency;
    const ms = Object.keys(dq?.months ?? {}).sort();
    if (!ms.length) continue;
    const agg = aggregateDelinquency(dq.months[ms.at(-1)], dq.mapping, own.filter((d) => d.inputs.fundName === name));
    for (const t of agg.tenants) {
      // 61+ days (the 61–90, 91–180 and over-180 buckets); before 1.1.8 this
      // also counted 31–60 by mistake.
      const late = late60(t.buckets);
      if (late > 0) push({ kind: "rent", tab: "units", dealId: t.dealId, asset: t.asset, date: null, amount: late, text: `${t.tenant}: $${Math.round(late).toLocaleString("en-US")} 60+ days late (${t.asset})` });
    }
  }
  // Budget: NOI behind plan year to date (red flag).
  const v = fundVariance(own, { kind: "ytd", end: todayISO.slice(0, 7) });
  for (const r of v.rows) if (r.flag === "red") push({ kind: "budget", tab: "plan", dealId: r.dealId, asset: r.asset, date: null, text: `NOI ${r.variancePct != null ? `${r.variancePct.toFixed(1)}% vs. budget` : "behind budget"}, year to date (${r.asset})` });
  const ORDER = { covenant: 0, condition: 1, rent: 2, lease: 3, leaseended: 3.5, leasing: 4, tax: 5, insurance: 6, contract: 7, extension: 8, loan: 9, cap: 10, appraisal: 11, budget: 12 };
  // Urgent undated items (a covenant breach, an immediate repair) first, then dated ones soonest first, then the rest.
  const URGENT = new Set(["covenant", "condition"]);
  const group = (x) => (!x.date && URGENT.has(x.kind) ? 0 : x.date ? 1 : 2);
  return items.sort((a, b) => group(a) - group(b) || (a.date && b.date ? (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) : ORDER[a.kind] - ORDER[b.kind]));
}

const nextQuarterEndAfter = (iso) => {
  const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7));
  const ends = [`${y}-03-31`, `${y}-06-30`, `${y}-09-30`, `${y}-12-31`, `${y + 1}-03-31`];
  return ends.find((e) => e > iso);
};

// ── Actions Needed and Calendar (user, 11/24) ──
// Calendar: every critical action and milestone date from a year back to a
// year ahead (rolling): leases (rent roll and abstracts), leasing next steps,
// debt (maturities, extension notices, covenant tests, rate caps, the sub
// line), appraisals, property taxes, insurance, contracts, construction,
// business plan milestones, purchase and sale contract dates, fund dates.
// Actions Needed: what needs doing now: issues with no date (a covenant
// breach, an immediate repair, late rent, NOI behind budget), deadlines due
// within urgentDays (30), and deadlines already past (overdue) until they're
// marked done or the data clears them (a mark entered, a milestone done, a
// sale closed…). Past events that aren't deadlines (a P&S signed, a fund
// date, a completed job) are history on the Calendar only.
// done: { [actionKey]: { by, at, text } }, the firm's record of actions done.
// Status column (user, 11/24): Past Due, Due now (within urgentDays, or an
// issue to fix now), Completed (marked done, cleared by the data, or a past
// event); Upcoming beyond urgentDays (Upcoming Events only).
export const STATUS = { overdue: "Past Due", soon: "Due now", done: "Completed", past: "Completed", upcoming: "Upcoming" };
const IC_LABEL_SALE = SALE_MILESTONES.find((m) => m[1] === "icApproval")?.[2] ?? "";
export const actionKey = (x) => [x.kind, x.dealId ?? "", x.date ?? "", x.text].join("|");
export function actionsAndCalendar(deals, funds, valuations = {}, { todayISO, urgentDays = 30, horizonDays = 365, lookbackDays = 365, pipeline = [], leases = null, dealDocs = null, done = {}, extra = [], workflows = null } = {}) {
  const all = attentionList(deals, funds, valuations, { todayISO, leaseDays: horizonDays, loanDays: horizonDays, capDays: horizonDays, leasingDays: horizonDays, pmWithin: horizonDays, lookbackDays });
  const own = deals.filter((d) => held(d, todayISO));
  const add = (x) => all.push({ days: x.date ? days(todayISO, x.date) : null, ...x });
  // Asset and Owner columns (user, 11/24): the item's own owner (a plan
  // milestone's, a pipeline deal's), else the asset's asset manager, else the
  // fund's portfolio manager.
  const dealOf = (id) => (id ? deals.find((d) => d.id === id) : null);
  const fundOfAll = (ls) => { const f = [...new Set(ls.map((l) => dealOf(l.id)?.inputs?.fundName).filter(Boolean))]; return f.length === 1 ? f[0] : null; };
  const assetOf = (x) => x.asset || (x.assets?.length ? `${x.assets.length} asset${x.assets.length === 1 ? "" : "s"}` : "") || x.fund || "";
  const ownerOf = (x) => {
    if (x.owner) return x.owner;
    const d = dealOf(x.dealId);
    // 1.1.13: property management items (tax bills, insurance, contracts,
    // repairs) belong to the asset's property manager when one is set.
    if (PM_KINDS.has(x.kind) && String(d?.inputs?.propertyManager ?? "").trim()) return d.inputs.propertyManager.trim();
    if (d?.inputs?.assetManager) return d.inputs.assetManager;
    const fund = d?.inputs?.fundName || x.fund;
    return (fund && funds?.[fund]?.portfolioManager) || "";
  };
  const inWindow = (d) => d && days(todayISO, d) >= -lookbackDays && days(todayISO, d) <= horizonDays;
  // Business plan milestones still open (late ones are overdue).
  for (const m of planDates(own, todayISO)) if (inWindow(m.date)) add({ kind: "milestone", tab: "plan", dealId: m.dealId, asset: m.asset, owner: m.owner || "", date: m.date, text: `${m.label} (${m.asset})` });
  // Dispositions: contract dates (user, 11/24), else the target close.
  // A sale's dates stay on the Calendar after it closes (1.1.26: the sold asset is no longer in `own`).
  for (const x of allSales(deals.filter((d) => d.inputs?.fundName && d.inputs.acquisitionDate && d.inputs.acquisitionDate <= todayISO))) {
    const s = x.sale;
    if (s.stage === "withdrawn") continue;
    const c = s.contract ?? {};
    // 1.2.2: and the closing calendar's added dates of a sale (the same labels as the Closing Calendar tab).
    const dates = [...CONTRACT_DATES.map(([k, l]) => [c[k], l]), ...NEW_SALE_FIELDS.map(([part, k]) => [s[part]?.[k], SALE_MILESTONES.find((m) => m[1] === k)[2]])].filter(([d]) => d);
    if (!dates.length && s.targetClose && s.stage !== "closed") dates.push([s.targetClose, "Target sale close"]);
    const saleOk = icApprovalOf(workflows, "sale", s.id); // approved on the sale's workflow
    for (const [d, l] of dates) if (inWindow(d)) add({ kind: "sale", tab: "forsale", dealId: x.dealId, asset: x.asset, date: d, event: EVENT_LABELS.has(l) || s.stage === "closed", text: `Sale: ${l} (${x.asset})`, approved: l === IC_LABEL_SALE ? saleOk : null });
    // 1.2.5: the events added on the Closing Calendar for this sale.
    for (const e of eventsOf(s)) if (inWindow(e.date)) add({ kind: "sale", tab: "forsale", dealId: x.dealId, asset: x.asset, date: e.date, event: s.stage === "closed", text: saleActionText(e.name, x.asset) });
  }
  // Acquisitions: pipeline deals' contract dates (user, 11/24).
  for (const pl of pipeline ?? []) {
    if (["passed", "lost"].includes(pl.stage)) continue;
    const name = pl.name || "Pipeline deal";
    const closed = !PIPELINE_ACTIVE.includes(pl.stage);
    for (const [k, l] of PURCHASE_MILESTONES) { // 1.2.2: every milestone of the closing calendar
      if (inWindow(pl[k])) add({ kind: "acquisition", tab: "pipeline", asset: name, owner: pl.owner || "", date: pl[k], event: EVENT_LABELS.has(l) || closed, text: `Purchase: ${l} (${name})`, approved: k === "icApproval" ? icApprovalOf(workflows, "deal", pl.id) : null });
    }
    for (const e of eventsOf(pl)) if (inWindow(e.date)) add({ kind: "acquisition", tab: "pipeline", asset: name, owner: pl.owner || "", date: e.date, event: closed, text: purchaseActionText(e.name, name) }); // 1.2.5: events added on the Closing Calendar
  }
  // Tenant insurance (1.1.29; user, 11/28), when signed in (the leases and
  // certificates are the firm's documents): a tenant on the rent roll with no
  // lease on file, no proof, or proof below the lease is an action; a
  // certificate's expiry is a dated event.
  if (leases && dealDocs) {
    for (const d of own) for (const x of tenantInsuranceItems(d.inputs, { dealId: d.id, asset: d.inputs.propertyName, leases, certs: dealDocs, asOf: todayISO })) if (x.date == null || inWindow(x.date)) add(x);
  }
  // Rent Delinquency (1.1.37; user, 11/30): each past-due tenant's "next step by" date.
  for (const x of delinquencyDates(funds, (name) => own.filter((d) => d.inputs.fundName === name))) if (inWindow(x.date)) add(x);
  // Capital plan above the underwritten budget (1.1.30): a project added
  // after underwriting, or budgets raised past the Capex Budget.
  for (const d of own) {
    const t = capitalOverBudget(d.inputs);
    if (t) add({ kind: "capital", tab: "plan", dealId: d.id, asset: d.inputs.propertyName, date: null, text: `Capital plan ${t.diff > 0.5 ? `$${Math.round(t.diff).toLocaleString("en-US")} above the underwritten budget` : "holds projects added after underwriting"}${t.unbudgetedCount ? ` (${t.unbudgetedCount} unbudgeted project${t.unbudgetedCount === 1 ? "" : "s"})` : ""} (${d.inputs.propertyName})` });
  }
  // Leases: critical dates from the abstracts, when signed in (user, 11/24).
  if (leases?.length) {
    const ids = new Set(own.map((d) => d.id));
    const nameOf = (id) => own.find((d) => d.id === id)?.inputs.propertyName ?? id;
    for (const r of criticalDates(leases.filter((l) => ids.has(l.deal_id)), { assetName: nameOf, asOf: todayISO, includeHistory: false })) {
      if (!r.date || !inWindow(r.date) || r.kind === "expiration") continue; // expirations come from the rent roll
      add({ kind: "leasedate", tab: "leases", dealId: r.dealId, asset: r.asset, date: r.date, event: ["rent_increase", "abatement_end"].includes(r.kind), text: `${r.kindLabel}: ${r.label || r.tenant} (${r.tenant}, ${r.asset})${r.notice ? ` · ${r.notice}` : ""}` });
    }
  }
  // Debt (user, 11/24): extension notices, quarterly covenant tests,
  // replacement rate caps; each fund's sub line maturity is with the fund dates.
  let loans = [];
  try { loans = fundLoans(own, valuations, todayISO); } catch { /* keep the rest */ }
  for (const l of loans) {
    if (l.extensionsLeft > 0 && l.currentMaturity) {
      const set = Number(l.inputs?.extensionNoticeDays) > 0;
      const nd = set ? Number(l.inputs.extensionNoticeDays) : 60;
      const d = addDays(l.currentMaturity, -nd);
      if (inWindow(d)) add({ kind: "extension", tab: "debt", dealId: l.id, asset: l.name, date: d, text: `Extension notice due, ${nd} days before the ${l.currentMaturity} maturity${set ? "" : " (60 days assumed; set it on the loan)"} (${l.name})` });
    }
    // One line per cap (user, 11/24): when the loan runs past the cap, the
    // expiry line says a replacement is needed.
    if (l.capEnd && l.currentMaturity && l.capEnd < (l.finalMaturity || l.currentMaturity)) {
      for (const x of all) if (x.kind === "cap" && x.dealId === l.id && /^Rate cap expires/.test(x.text)) x.text = `Rate cap expires: buy a replacement (the loan runs to ${l.finalMaturity || l.currentMaturity}) (${l.name})`;
    }
  }
  const tested = loans.filter((l) => Object.values(l.tests ?? {}).some((v) => v != null));
  if (tested.length) {
    for (let q = nextQuarterEndAfter(addDays(todayISO, -lookbackDays)); days(todayISO, q) <= horizonDays; q = nextQuarterEndAfter(q)) {
      add({ kind: "covenanttest", tab: "funddebt", asset: tested.length === 1 ? tested[0].name : `${tested.length} loans`, fund: fundOfAll(tested), date: q, event: true, text: `Quarterly covenant tests: ${tested.length} loan${tested.length === 1 ? "" : "s"} (${tested.slice(0, 3).map((l) => l.name).join(", ")}${tested.length > 3 ? "…" : ""})` });
    }
  }
  // 1.1.13: lender reporting deadlines, from the reporting terms read from
  // each loan agreement ("Quarterly within 45 days; annual within 120 days"):
  // each quarter end + the quarterly days, each year end + the annual days.
  for (const d of own) {
    const rep = lenderReporting(d.inputs?.loanTerms?.reporting);
    if (!rep) continue;
    const name = d.inputs.propertyName, lender = d.inputs.loanTerms?.lender || d.inputs.lenderName || "the lender";
    if (rep.quarterlyDays) {
      for (let q = nextQuarterEndAfter(addDays(todayISO, -lookbackDays - rep.quarterlyDays)); days(todayISO, q) <= horizonDays; q = nextQuarterEndAfter(q)) {
        const due = addDays(q, rep.quarterlyDays);
        if (q >= (d.inputs.acquisitionDate || "") && inWindow(due)) add({ kind: "lenderreport", tab: "debt", dealId: d.id, asset: name, date: due, text: `Quarterly statements due to ${lender} for the quarter ended ${q} (${name})` });
      }
    }
    if (rep.annualDays) {
      for (let y = Number(todayISO.slice(0, 4)) - 2; y <= Number(todayISO.slice(0, 4)) + 1; y++) {
        const due = addDays(`${y}-12-31`, rep.annualDays);
        if (`${y}-12-31` >= (d.inputs.acquisitionDate || "") && inWindow(due)) add({ kind: "lenderreport", tab: "debt", dealId: d.id, asset: name, date: due, text: `Annual statements due to ${lender} for ${y} (${name})` });
      }
    }
  }
  // 1.1.13: each legal entity's annual report (Portfolio Summary → legal entities).
  for (const name of Object.keys(funds)) {
    for (const e of funds[name]?.entities ?? []) {
      if (inWindow(e.annualReportDue)) add({ kind: "entity", tab: "fundsummary", dealId: e.dealId ?? undefined, asset: e.dealId ? dealOf(e.dealId)?.inputs?.propertyName || name : name, fund: name, date: e.annualReportDue, text: `Annual report: ${e.name}${e.state ? ` (${e.state})` : ""}` });
    }
  }
  // Appraisals from the schedule (due 60 days after quarter end); done ones are history.
  for (const name of Object.keys(funds)) {
    try {
      const v = fundValuation(own.filter((d) => d.inputs.fundName === name), valuations, termsOf(funds, name), { todayISO });
      for (const sc of v.schedule) if (inWindow(sc.dueBy)) add({ kind: "appraisal", tab: "valuations", dealId: sc.assetId, asset: sc.asset, date: sc.dueBy, event: sc.status === "done", resolved: sc.status === "done", text: `Appraisal due for ${sc.quarterEnd} (${sc.asset})` });
    } catch { /* keep the rest */ }
  }
  // Construction: open jobs' scheduled completion; completed jobs as history.
  for (const d of own) {
    for (const j of d.inputs?.construction?.jobs ?? []) {
      const complete = j.status === "Complete";
      const when = complete ? j.completion : j.scheduledCompletion || j.completion;
      if (inWindow(when)) add({ kind: "construction", tab: "condition", dealId: d.id, asset: d.inputs.propertyName, date: when, event: complete, resolved: complete, text: `Job completion: ${j.name || j.code}${j.unit ? `, unit ${j.unit}` : ""} (${d.inputs.propertyName})` });
    }
  }
  // Fund key dates and the sub line maturity.
  for (const name of Object.keys(funds)) {
    const kd = keyDates(termsOf(funds, name), todayISO);
    for (const [d, l] of [[kd.investmentPeriodEnd, "Investment period ends"], [kd.fundEnd, "End of fund term"], [kd.outsideDate, "Fund outside date"], [funds[name]?.subLineMaturity, "Sub line matures"], ...agreementEvents(termsOf(funds, name))]) {
      if (inWindow(d)) add({ kind: "fund", tab: "fundsummary", asset: name, fund: name, date: d, event: l !== "Sub line matures", text: `${l} (${name})` });
    }
  }
  // 1.3.1: the workflow steps that wait for this person (lib/workflows.js runActions; the page builds them).
  for (const x of extra) add(x);
  const seen = new Set();
  const items = all
    .filter((x) => x.date == null || inWindow(x.date))
    .map((x) => ({ ...x, key: actionKey(x) }))
    .filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)))
    .map((x) => ({ ...x, done: done?.[x.key] ?? (x.approved ? { at: x.approved.at ?? "", by: x.approved.by ?? "", text: x.text, workflow: true } : null) })) // done by a person, or approved on the workflow
    .map((x) => ({ ...x, asset: assetOf(x), owner: ownerOf(x) }));
  // An action: not done, not resolved by the data, not a past event; undated,
  // overdue or due within urgentDays.
  const isAction = (x) => !x.done && !x.resolved && !(x.event && x.days != null && x.days < 0) && (x.date == null || x.days <= urgentDays);
  const actions = items.filter(isAction).map((x) => ({ ...x, status: x.date && x.days < 0 ? STATUS.overdue : STATUS.soon }));
  const URG = new Set(["covenant", "condition"]);
  const g = (x) => (!x.date && URG.has(x.kind) ? 0 : x.date && x.days < 0 ? 1 : x.date ? 2 : 3);
  actions.sort((a, b) => g(a) - g(b) || (a.date && b.date ? (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) : 0));
  // Calendar: every dated item in the window, with its state.
  const calendar = items.filter((x) => x.date).map((x) => {
    const state = x.done ? "done" : x.resolved ? "done" : x.days < 0 ? (x.event ? "past" : "overdue") : x.days <= urgentDays ? "soon" : "upcoming";
    return { ...x, state, status: STATUS[state] };
  }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { actions, calendar, urgentDays, horizonDays, lookbackDays };
}
// 1.2.23 (user, 12/1: "This should only tag executive level items, like launching a new portfolio, or buying/selling
// assets, loan document execution, or other meaningful events"): the Executive Dashboard's Upcoming Events keeps a
// portfolio's own dates, purchases, sales, loans (a closing or refinance, a maturity, an extension notice), construction
// completion, and a lease expiration only when the lease is a very large share of its portfolio's rent. Rate caps and
// covenant tests are out ("both out"), with lease dates, leasing steps, lender reporting, entity filings, appraisals and
// plan milestones: each stays on its own tab and in Actions Needed when it falls due.
export const EXECUTIVE_KINDS = new Set(["fund", "acquisition", "sale", "loan", "extension", "construction"]);
export const BIG_LEASE_SHARE = 0.1; // of the portfolio's rent today
// An item a person marked Completed stays listed (in the past 12 months) whatever its kind: that row is where it is reopened.
export const isExecutiveEvent = (x) => EXECUTIVE_KINDS.has(x.kind) || (x.kind === "lease" && (x.rentShare ?? 0) >= BIG_LEASE_SHARE) || !!x.done;
export const executiveEvents = (calendar) => (calendar ?? []).filter(isExecutiveEvent);
// Mark an action done (or undo): the firm's record, kept with its settings.
export function markDone(doneMap, item, { by = "", at = new Date().toISOString(), undo = false } = {}) {
  const next = { ...(doneMap ?? {}) };
  if (undo) delete next[item.key];
  else next[item.key] = { by, at, text: item.text };
  // Keep the record to about two years.
  const cutoff = new Date(Date.parse(at) - 730 * DAY).toISOString();
  for (const [k, v] of Object.entries(next)) if (v.at < cutoff) delete next[k];
  return next;
}

// ── Fund cards ──
export function fundCards(deals, funds, valuations = {}, { todayISO, curve } = {}) {
  return Object.keys(funds).sort().map((name) => {
    const terms = termsOf(funds, name);
    const fd = deals.filter((d) => d.inputs?.fundName === name);
    let nav = null, netIrr = null;
    try {
      const val = fundValuation(fd, valuations, terms, { todayISO, curve });
      const q = [...(val.quarters ?? [])].reverse().find((x) => x.quarterEnd <= todayISO);
      if (q) { nav = q.nav; netIrr = isFinite(q.net?.irr) ? q.net.irr : null; }
    } catch { /* keep blanks */ }
    const cap = capitalSummary(terms, fd, todayISO, { curve });
    const kd = keyDates(terms, todayISO);
    const next = [["Investment period ends", kd.investmentPeriodEnd], ["End of term", kd.fundEnd], ["Outside date", kd.outsideDate]].find(([, dt]) => dt && dt >= todayISO) ?? null;
    return {
      name, type: fundType(terms.type), assets: cap.assets, nav, netIrr, targetNetIrr: terms.fundPlanTargets?.netIrrPct ?? null,
      pctCalled: cap.pctCalled, dryPowder: cap.dryPowder, lineDrawn: cap.lineDrawn, lineSize: cap.lineSize, nextDate: next ? { label: next[0], date: next[1] } : null,
    };
  });
}

// ── Workflow lanes (one per tab header that has tabs) ──
export function lanes({ deals, funds, pipeline, attention, cards, firm, todayISO, market = null }) {
  const pl = pipeline?.deals ?? [];
  const byStage = Object.fromEntries(totalsByStage(pl).map((t) => [t.stage, t]));
  const active = pl.filter((d) => !["closed", "passed"].includes(d.stage));
  const year = todayISO.slice(0, 4);
  const own = deals.filter((d) => held(d, todayISO));
  const expiringThisYear = own.reduce((s, d) => s + (d.inputs.units ?? []).filter((u) => u.leaseStatus === "occupied" && u.leaseEnd?.slice(0, 4) === year && u.leaseEnd >= todayISO).length, 0);
  const v = fundVariance(own, { kind: "ytd", end: todayISO.slice(0, 7) });
  const sum = (k) => cards.reduce((s, c) => s + (Number(c[k]) || 0), 0);
  const count = (k) => attention.filter((a) => a.kind === k).length;
  const stageLabel = Object.fromEntries(STAGES);
  return [
    { label: "Acquisitions", tabs: ["pipeline", "quick", "impact"], stats: [
      { label: "Active pipeline", value: `${active.length} deal${active.length === 1 ? "" : "s"}` },
      { label: "By stage", value: STAGES.filter(([k]) => !["closed", "passed"].includes(k)).map(([k]) => `${stageLabel[k]} ${byStage[k]?.count ?? 0}`).join(" · ") },
      { label: "Dry powder", value: money(sum("dryPowder")) },
    ] },
    { label: "Dispositions", tabs: ["sellhold", "forsale", "offers", "trackrecord", "dispdocs"], stats: [
      { label: "Assets for sale", value: String(activeSales(deals).length) },
      { label: "Offers received", value: String(activeSales(deals).reduce((t, x) => t + (x.sale.offers ?? []).length, 0)) },
      { label: `Closed in ${year}`, value: String(allSales(deals).filter((x) => x.sale.stage === "closed" && x.sale.closing?.date?.slice(0, 4) === year).length) },
    ] },
    { label: "Asset Management", tabs: ["assets", "plan", "units", "leases", "leasing", "valuations"], stats: [
      { label: "Leasing prospects (active)", value: String(allProspects(own).filter((x) => ACTIVE_PROSPECT_STAGES.includes(x.p.stage)).length) },
      { label: "Occupancy", value: isFinite(firm?.occupancy) ? `${firm.occupancy.toFixed(1)}%` : "—" },
      { label: `Leases expiring in ${year}`, value: String(expiringThisYear) },
      { label: "NOI vs. budget (YTD)", value: v.total.variancePct != null ? `${v.total.variancePct >= 0 ? "+" : ""}${v.total.variancePct.toFixed(1)}%` : "no actuals yet" },
      { label: "Appraisals due", value: String(attention.find((a) => a.kind === "appraisal")?.assets?.length ?? 0) },
    ] },
    { label: "Property Management", tabs: ["delinquency", "taxes", "insurance", "condition", "contracts"], stats: [
      { label: "Rent past due", value: (() => { const t = Object.keys(funds).map((name) => delinquencyTab(name, funds[name]?.delinquency, own.filter((d) => d.inputs.fundName === name))).filter(Boolean); return t.length ? `${money(t.reduce((s, x) => s + x.totals.pastDue, 0))} · ${t.reduce((s, x) => s + x.totals.tenants, 0)} tenants` : "no report yet"; })() },
      { label: "Insurance premium (annual)", value: money(own.reduce((t, d) => t + insuranceSummary(d.inputs).premium, 0)) },
      { label: "Open condition items", value: (() => { const c = own.map((d) => conditionSummary(d.inputs)); return `${c.reduce((t, x) => t + x.open, 0)} · ${money(c.reduce((t, x) => t + x.openCost, 0))}`; })() },
      { label: "Dates in 60 days", value: String(pmDates(own, todayISO, { within: 60 }).filter((x) => x.date).length) },
    ] },
    { label: "Portfolio Management", tabs: ["fundsummary", "fund", "funddebt", "distributions", "stress"], stats: [
      { label: "NAV", value: money(sum("nav")) },
      { label: "Loans maturing in 18 months", value: String(count("loan")) },
      { label: "Sub line drawn", value: cards.some((c) => c.lineDrawn != null) ? money(sum("lineDrawn")) : "—" },
      { label: "Rate caps expiring in 12 months", value: String(count("cap")) },
    ] },
    { label: "Market", tabs: ["market"], stats: (() => {
      const subs = market?.submarkets ?? [];
      const tagged = own.filter((d) => d.inputs.submarketId && subs.some((x) => x.id === d.inputs.submarketId)).length;
      const vac = subs.map((x) => submarketSummary(market, x.id).vacancy.latest).filter((v) => v != null);
      return [
        { label: "Submarkets tracked", value: String(subs.length) },
        { label: "Assets tagged to a submarket", value: `${tagged} of ${own.length}` },
        { label: "Average submarket vacancy", value: vac.length ? `${(vac.reduce((a, b) => a + b, 0) / vac.length).toFixed(1)}%` : "—" },
      ];
    })() },
    { label: "Library", tabs: ["documents", "reports"], stats: [
      { label: "Quarterly and risk reports", value: "Reports tab" },
      { label: "Leases, loans, appraisals, OMs", value: "Documents tab" },
    ] },
  ];
}

export function money(v) {
  if (v == null || !isFinite(v)) return "—";
  const a = Math.abs(v);
  return `${v < 0 ? "-" : ""}$${a >= 1e9 ? `${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${Math.round(a / 1e3)}K` : Math.round(a)}`;
}

// Last n changes, newest first.
export function recentActivity(log, n = 10) {
  return [...(log ?? [])].filter((e) => e && e.at).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, n);
}

// Asset Watch List (user, 11/24): plan performance only. An asset is listed
// when its NOI or IRR is under plan. More than 10% under (relative) on either
// is At Risk; up to 10% under is Off Plan. Other plan goals missed (occupancy,
// rent, WALT, late milestones, capital over budget) are shown as reasons.
//   NOI: actual vs the plan (revision 1's budget), year to date, when actuals exist.
//   IRR: the interim IRR at the last quarter's mark (an appraisal or internal
//   mark, held a year or more) vs the plan's underwritten IRR.
export const WATCH_AT_RISK_PCT = 10;
export function planWatchList(deals, funds, marks = {}, { todayISO, calendar = [], atRiskPct = WATCH_AT_RISK_PCT } = {}) {
  const own = deals.filter((d) => held(d, todayISO));
  const lq = lastQuarterEnd(todayISO);
  const out = [];
  for (const d of own) {
    const inp = d.inputs, bp = inp.businessPlan;
    const plan = bp?.revisions?.[0]?.plan, cur = bp?.revisions?.[bp.revisions.length - 1]?.plan;
    const kpi = (k) => (cur?.kpis ?? plan?.kpis ?? []).find((x) => x.key === k)?.target;
    // NOI vs plan, year to date
    let noi = null;
    try {
      const v = varianceReport(bp, { kind: "ytd", end: todayISO.slice(0, 7), sf: inp.squareFootage });
      const r = v.rows.find((x) => x.key === "noi");
      if (r?.actual != null && r.plan) noi = { actual: r.actual, plan: r.plan, pct: ((r.actual - r.plan) / Math.abs(r.plan)) * 100, months: v.months.length };
    } catch { /* no plan */ }
    // IRR vs plan
    let irr = null;
    try {
      const terms = termsOf(funds, inp.fundName);
      const av = assetValuation(d, marks[d.id] ?? {}, { todayISO, fund: terms, policy: distributionPolicy(terms) });
      const row = av.byQuarter.get(lq);
      const target = Number(kpi("irr")) || underwrite(inp).returns?.irr;
      if (row && ["appraisal", "internal"].includes(row.basis) && row.yearsHeld >= 1 && isFinite(row.irr) && target) irr = { actual: row.irr, plan: target, pct: ((row.irr - target) / Math.abs(target)) * 100, basis: row.basis };
    } catch { /* keep the rest */ }
    const shortfall = Math.max(noi && noi.pct < 0 ? -noi.pct : 0, irr && irr.pct < 0 ? -irr.pct : 0);
    if (!(shortfall > 0)) continue;
    // Other goals missed
    const goals = [];
    const k = kpiActuals(inp, todayISO);
    // Missed only when short at the precision shown (not "$42.49 vs $42.49").
    const under = (key, label, d, fmt) => { const t = Number(kpi(key)); if (t && isFinite(k[key]) && Number(k[key].toFixed(d)) < Number(t.toFixed(d))) goals.push(`${label} ${fmt(k[key].toFixed(d))} vs ${fmt(t.toFixed(d))}`); };
    under("occupancy", "Occupancy", 1, (x) => `${x}%`);
    under("rentPSF", "Rent", 2, (x) => `$${x}/SF`);
    // 1.3.3.5.2 (E38, the owner's rule): WALT is compared with the target at closing less the time since closing (lib/businessPlan waltVsPlan), never with the closing figure itself.
    { const w = waltVsPlan(inp, todayISO, k.walt); if (w && w.status === "behind") goals.push(`WALT ${w.actual.toFixed(1)} yrs vs ${w.expected.toFixed(1)} yrs expected (${w.target.toFixed(1)} at closing)`); }
    const capT = Number(kpi("capex"));
    if (capT && k.capex > capT) goals.push(`Capital $${Math.round(k.capex).toLocaleString("en-US")} vs $${Math.round(capT).toLocaleString("en-US")} budget`);
    const late = (cur?.milestones ?? []).filter((m) => milestoneStatus(m, todayISO) === "late");
    if (late.length) goals.push(`${late.length} milestone${late.length === 1 ? "" : "s"} late (${late.slice(0, 2).map((m) => m.label).join("; ")}${late.length > 2 ? "…" : ""})`);
    const next = calendar.filter((x) => x.dealId === d.id && x.days >= 0 && !x.done && !x.resolved).sort((a, b) => (a.date < b.date ? -1 : 1))[0] ?? null;
    out.push({
      id: d.id, dealId: d.id, name: inp.propertyName || d.id, fund: inp.fundName,
      owner: inp.assetManager || funds?.[inp.fundName]?.portfolioManager || "",
      status: shortfall > atRiskPct ? "At Risk" : "Off Plan", shortfall, noi, irr, goals, next,
    });
  }
  out.sort((a, b) => b.shortfall - a.shortfall || a.name.localeCompare(b.name));
  return { assets: out, asOf: todayISO, irrAsOf: lq, atRiskPct };
}

// Vacant Units (user, 11/25, 1.1.2): every vacant unit on the owned assets'
// rent rolls, with its asking rent (the asset's market rent), the business
// plan's lease-up target, the asset's rent comps (average), its leasing manager (the unit's, else the asset's), and the leasing activity on it (the furthest-along
// active prospect, how many, and the next step due soonest).
const STAGE_ORDER = ["inquiry", "tour", "proposal", "loi", "leaseout"];
export function vacantUnits(deals, { todayISO } = {}) {
  const rows = [];
  for (const d of deals.filter((x) => held(x, todayISO))) {
    const inp = d.inputs;
    const prospects = (inp.leasing?.prospects ?? []).filter((p) => STAGE_ORDER.includes(p.stage));
    for (const u of unitsToday(inp, todayISO)) { // 1.1.25: vacant today, on the leases signed since purchase
      if (u.leaseStatus === "occupied") continue;
      const ps = prospects.filter((p) => p.unitId === u.id);
      const best = [...ps].sort((a, b) => STAGE_ORDER.indexOf(b.stage) - STAGE_ORDER.indexOf(a.stage))[0] ?? null;
      const next = ps.filter((p) => p.nextDate).sort((a, b) => (a.nextDate < b.nextDate ? -1 : 1))[0] ?? null;
      const target = planTarget(inp, u.id)?.targetRentPSF;
      // Rent comps belong to the asset and apply to whichever unit is leased.
      const near = (inp.leasing?.comps ?? []).filter((c) => c.include !== false && Number(c.rentPSF) > 0);
      const compAvg = near.length ? near.reduce((s, c) => s + Number(c.rentPSF), 0) / near.length : null;
      // Days vacant: from the unit's Vacant since date, else a lease end that
      // has passed, else the acquisition (vacant when bought).
      const since = (u.vacantSince && u.vacantSince <= todayISO && u.vacantSince) || (u.leaseEnd && u.leaseEnd <= todayISO && u.leaseEnd) || "";
      const vacantFrom = since || inp.acquisitionDate;
      rows.push({
        dealId: d.id, asset: inp.propertyName || d.id, fund: inp.fundName || "", unitId: u.id, unit: u.name || "", sf: Number(u.squareFeet) || 0,
        vacantSince: vacantFrom, vacantBasis: since ? "date" : "acquisition", daysVacant: Math.max(0, days(vacantFrom, todayISO)),
        askingRentPSF: Number(u.marketRentPSF) || Number(inp.rentPerSF) || null, planTargetPSF: Number(target) || null,
        comps: near.length, compAvgPSF: compAvg,
        leasingManager: String(u.leasingManager ?? "").trim() || String(inp.leasingManager ?? "").trim(),
        signed: u.leaseTodayStatus === "gap", // a lease is signed and has not started yet
        prospects: ps.length, best: best ? { stage: best.stage, tenant: best.tenant } : null,
        next: next ? { text: next.nextStep || "Next step", date: next.nextDate, days: days(todayISO, next.nextDate), tenant: next.tenant } : null,
      });
    }
  }
  rows.sort((a, b) => a.asset.localeCompare(b.asset) || a.unit.localeCompare(b.unit, undefined, { numeric: true }));
  return rows;
}
// 1.2.7 (user, 12/1): what can be leased now, longest vacant first. Vacant
// today in an asset still held; a unit whose next lease is signed and has not
// started is left out (counted in `signed`).
export function availableUnits(deals, { todayISO } = {}) {
  const all = vacantUnits(deals, { todayISO });
  const rows = all.filter((v) => !v.signed).sort((a, b) => b.daysVacant - a.daysVacant || a.asset.localeCompare(b.asset) || a.unit.localeCompare(b.unit, undefined, { numeric: true }));
  return { rows, signed: all.length - rows.length, sf: rows.reduce((s, v) => s + v.sf, 0) };
}
