"use client";

// Phase Z: the landing page, the Dashboard (opened by Home), for
// the portfolio chosen in the "Working on" picker. Sections (user, 11/24):
// Actions Needed (urgent: overdue, due within 30 days, or an issue now),
// Upcoming Events (critical action and milestone dates, a year back and a
// year ahead) and Asset Watch List (the risk report's watch list). Setup &
// Maintenance sits under the Functions tab bar on every page.
import InfoNote from "@/components/InfoNote";
import { useEffect, useMemo, useState } from "react";
import { actionsAndCalendar, executiveEvents, planWatchList } from "@/lib/home";
import { listLeases } from "@/lib/leaseDocs";
import { listDealDocs } from "@/lib/dealDocs";
import { todayLocalISO } from "@/lib/today";
import { groupByAsset } from "@/lib/navHome";
import { calendarDeals, nextOf } from "@/lib/closingCalendar";

import { moneyShort, usDate as usDateOf } from "@/lib/format";
const usDate = (iso) => usDateOf(iso, { blankAs: "" }); // lib/format.js (1.1.34)
const KIND = {
  rent: ["Rent", "bg-red-50 text-red-700"],
  lease: ["Lease", "bg-amber-50 text-amber-800"],
  leaseended: ["Lease ended", "bg-amber-100 text-amber-900"], // 1.1.24: ended with no newer lease recorded
  leasing: ["Leasing", "bg-gray-100 text-gray-700"],
  covenant: ["Covenant", "bg-red-50 text-red-700"],
  tax: ["Property tax", "bg-orange-50 text-orange-800"],
  insurance: ["Insurance", "bg-gray-100 text-gray-700"],
  tenantins: ["Tenant insurance", "bg-gray-100 text-gray-700"], // 1.1.29
  capital: ["Capital plan", "bg-amber-50 text-amber-800"], // 1.1.30
  contract: ["Contract", "bg-gray-100 text-gray-700"],
  condition: ["Repair", "bg-red-50 text-red-700"],
  extension: ["Extension", "bg-amber-50 text-amber-800"],
  loan: ["Loan", "bg-gray-100 text-gray-700"],
  cap: ["Rate cap", "bg-gray-100 text-gray-700"],
  appraisal: ["Appraisal", "bg-gray-100 text-gray-700"],
  budget: ["Budget", "bg-red-50 text-red-700"],
  milestone: ["Milestone", "bg-gray-100 text-gray-700"],
  acquisition: ["Purchase", "bg-gray-100 text-gray-700"],
  leasedate: ["Lease date", "bg-amber-50 text-amber-800"],
  covenanttest: ["Covenant test", "bg-gray-100 text-gray-700"],
  construction: ["Construction", "bg-orange-50 text-orange-800"],
  sale: ["Sale", "bg-emerald-50 text-emerald-800"],
  fund: ["Fund", "bg-blue-50 text-blue-700"],
  lenderreport: ["Lender report", "bg-gray-100 text-gray-700"],
  entity: ["Legal entity", "bg-blue-50 text-blue-700"],
};
// The asset has its own column: drop "(Asset)" / ", Asset)" from the text.
const shortText = (a) => (a.asset ? a.text.replace(` (${a.asset})`, "").replace(`, ${a.asset})`, ")") : a.text);
// 1.2.0 (the design release): colour only for status. Red past due, amber due now, grey upcoming ("Due now" was solid black, the loudest); action types are plain grey.
const STATUS_CLS = { "Past Due": "bg-neg-soft text-neg", "Due now": "bg-warn-soft text-warn", Completed: "bg-pos-soft text-pos", Upcoming: "bg-gray-100 text-gray-600" };
const Status = ({ s }) => <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${STATUS_CLS[s] ?? ""}`} data-testid="status">{s}</span>;
const Kind = ({ k }) => <span className="inline-block w-28 shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-center text-xs font-medium text-gray-600" data-testid="kind">{KIND[k]?.[0] ?? k}</span>;
const Owner = ({ o }) => (o ? <span>{o}</span> : <span className="text-gray-500" title="Set the asset manager on the asset (Edit asset) or the portfolio manager on the portfolio (Edit Portfolio)">Unassigned</span>);
const TH = "px-2 py-1.5 text-left text-xs font-semibold text-gray-600"; // 1.1.11: title case, like every other table
const Head = () => (
  <thead className="border-b border-gray-200 bg-gray-50">
    <tr>
      <th className={TH}>Asset name</th>
      <th className={TH}>Due date</th>
      <th className={TH}>Action type</th>
      <th className={TH}>Owner</th>
      <th className={TH}>Status</th>
      <th className={`${TH} text-right`}>Details</th>
    </tr>
  </thead>
);
// Status (user, 11/24): the Done button is gone; choosing Completed marks the
// item done (it leaves Actions Needed); choosing its open status again undoes it.
const StatusCell = ({ a, onMarkDone }) => {
  if (!onMarkDone || a.resolved || a.state === "past" || a.done?.workflow) return <Status s={a.done?.workflow ? "Completed" : a.status} />; // approved on the workflow: undone there, not here
  const open = a.date && a.days < 0 ? "Past Due" : a.days != null && a.days > 30 ? "Upcoming" : "Due now";
  const cur = a.done ? "Completed" : a.status;
  return (
    <select data-view aria-label={`Status: ${a.text}`} data-testid="status" value={cur} onChange={(e) => (e.target.value === "Completed" ? onMarkDone(a) : a.done && onMarkDone(a, true))} className={`rounded border-0 px-1.5 py-0.5 text-xs font-semibold ${STATUS_CLS[cur] ?? ""}`}>
      <option value={a.done ? open : cur}>{a.done ? open : cur}</option>
      <option value="Completed">Completed</option>
    </select>
  );
};
const monthLabel = (iso) => new Date(`${iso.slice(0, 7)}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export default function Home({ figures = [], deals = [], funds = {}, valuations = {}, curve, scopeName = "", tabLabels = {}, onOpenTab, onOpenDeal, actions = [], pipeline = [], workspaceId = null, refresh = 0, workflows = null, done = {}, onMarkDone = null, workflowItems = [] }) {
  const todayISO = todayLocalISO();
  // Lease abstracts (critical dates) when signed in to the firm's workspace.
  const [leases, setLeases] = useState(null);
  const [dealDocs, setDealDocs] = useState(null); // 1.1.29: insurance certificates, for tenant insurance
  useEffect(() => {
    if (!workspaceId) return;
    let live = true;
    listLeases(workspaceId).then((l) => live && setLeases(l)).catch(() => {});
    listDealDocs(workspaceId).then((l) => live && setDealDocs(l.filter((x) => x.doc_type === "insurance_cert"))).catch(() => {});
    return () => { live = false; };
  }, [workspaceId, refresh]); // 1.3.3.5.1: read again when a sample load ends (the count was short until Home was opened again)
  // 1.2.2: deals in process, the Closing Calendar's own rows.
  const inProcess = useMemo(() => calendarDeals({ pipeline, deals, today: todayISO, workflows }), [pipeline, deals, todayISO, workflows]);
  const ac = useMemo(() => actionsAndCalendar(deals, funds, valuations, { todayISO, pipeline, leases, dealDocs, done, extra: workflowItems, workflows }), [deals, funds, valuations, todayISO, pipeline, leases, dealDocs, done, workflowItems, workflows]);
  const execCal = useMemo(() => executiveEvents(ac.calendar), [ac.calendar]); // 1.2.23: executive-level dates only
  const pastItems = execCal.filter((x) => x.days < 0);
  // Default view: the next three months (user, 11/24); Show all goes to a year out.
  // 1.2.41 (user, 12/3: "Actions needed gives you choices under the header. Upcoming events give you ability to look
  // forward at the bottom of the card. We need to make those consistent. I like the navigation of actions needed
  // better"): one row of choices under the header, as on Actions Needed. next: three months; year: a year out; past: the last 12 months.
  // 1.3.2 (the user, 12/3: "make the default display show items one month out, and create an additional option to
  // display 3 months out"): the list opens on the next month; three months is the second choice.
  const [calTab, setCalTab] = useState("month");
  const showPast = calTab === "past", allCal = calTab === "year";
  const [phoneAllCal, setPhoneAllCal] = useState(false);
  const d3 = new Date(`${todayISO}T00:00:00Z`); d3.setUTCMonth(d3.getUTCMonth() + 3);
  const in3 = d3.toISOString().slice(0, 10);
  const yearItems = execCal.filter((x) => x.days >= 0);
  const nextItems = yearItems.filter((x) => x.date <= in3);
  const d1 = new Date(`${todayISO}T00:00:00Z`); d1.setUTCMonth(d1.getUTCMonth() + 1);
  const in1 = d1.toISOString().slice(0, 10);
  const monthItems = yearItems.filter((x) => x.date <= in1);
  const calItems = showPast ? pastItems : allCal ? yearItems : calTab === "month" ? monthItems : nextItems;
  // 1.1.34 (user, 11/29): in the three-month view the first month is open and
  // each later month shows its heading and count with a button to expand it.
  // "Show all" and the past 12 months list every month open, as before.
  const [openMonths, setOpenMonths] = useState(() => new Set());
  const collapsible = calTab === "next";
  const toggleMonth = (mo) => setOpenMonths((prev) => { const n = new Set(prev); if (n.has(mo)) n.delete(mo); else n.add(mo); return n; });
  const firstMonth = calItems[0]?.date.slice(0, 7);
  const isClosed = (mo) => collapsible && mo !== firstMonth && !openMonths.has(mo);
  const listed = calItems.filter((x) => !isClosed(x.date.slice(0, 7))); // the events on the screen
  const calIndex = new Map(listed.map((x, i) => [x, i])); // each listed event's place (a phone shows the first 5)
  const attention = ac.actions;
  const buyRows = inProcess.filter((r) => r.kind === "purchase"), sellRows = inProcess.filter((r) => r.kind === "sale");
  const watch = useMemo(() => planWatchList(deals, funds, valuations, { todayISO, calendar: ac.calendar }), [deals, funds, valuations, todayISO, ac.calendar]);
  const [allWatch, setAllWatch] = useState(false);
  const open = (a) => (a.dealId && onOpenDeal ? onOpenDeal(a.dealId, a.tab) : onOpenTab?.(a.tab));
  const [allAtt, setAllAtt] = useState(false);
  // 1.2.0: Actions Needed in two short lists (ten rows each) instead of one long one; "Upcoming" jumps to Upcoming Events.
  const isPast = (a) => a.days != null && a.days < 0;
  const pastDue = attention.filter(isPast), dueNow = attention.filter((a) => !isPast(a));
  const [attTabRaw, setAttTab] = useState(null);
  const attTab = attTabRaw === "past" && pastDue.length ? "past" : attTabRaw === "due" && dueNow.length ? "due" : pastDue.length ? "past" : "due";
  const attList = attTab === "past" ? pastDue : dueNow;
  const groups = useMemo(() => groupByAsset(attList), [attList]);
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const toggleGroup = (key) => setOpenGroups((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const [allGroups, setAllGroups] = useState(false);
  // Day counts and dates change daily, but the page is pre-rendered when the
  // site is built: render them only in the browser, so the pre-rendered HTML
  // never disagrees with today's (no hydration mismatch).
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return <div className="text-xs text-gray-500" data-testid="home-loading">Loading Home…</div>;

  return (
    <div className="space-y-5 text-gray-900" data-testid="home">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold">Home</h2>{/* 1.1.11 (UI review): one name, matching the Home button */}
        <p className="text-sm text-gray-600" data-testid="home-lede">Executive Dashboard<span className="text-gray-500" data-testid="home-scope"> · {scopeName || "All portfolios"}</span></p>{/* user, 11/30; 1.2.39 (user, 12/3): All portfolios is named too */}
      </div>

      {/* 1.2.0: the firm figures live here only (they were chips at the top of every screen). Each opens where it comes from. */}
      {figures.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="firm-figures">
          {figures.map((f) => (
            <button type="button" key={f.key} onClick={f.onOpen} title={f.title} data-testid="firm-figure" className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-left hover:border-blue-300">
              <span className="block text-xs text-gray-600">{f.label}</span>
              <span className="block text-[22px] font-semibold leading-7 tabular-nums text-gray-900">{f.value}</span>
              {f.sub ? <span className="block text-xs text-gray-500">{f.sub}</span> : null}
            </button>
          ))}
        </div>
      )}

      {/* 1. Actions Needed (was "Today · needs attention"; user, 11/24) */}
      <section className="rounded-xl border border-gray-200 bg-white p-4" data-testid="attention">
        <h3 className="mb-0.5 text-sm font-semibold">Actions Needed {attention.length > 0 && <span className="ml-1 rounded-full bg-gray-100 px-1.5 text-xs text-gray-700">{attention.length}</span>}{attention.length > 0 && <span className="ml-1 text-xs font-normal text-gray-600" data-testid="attention-counts">· {attention.filter((a) => a.days != null && a.days < 0).length} past due · {attention.filter((a) => !(a.days != null && a.days < 0)).length} due now</span>}</h3>
        {/* 1.1.11 (UI review): red only on the status chip; the rules behind ⓘ. */}
        <InfoNote short="What needs doing now, most urgent first." testId="attention-info">Past Due = after its date; Due now = within {ac.urgentDays} days, or an issue to fix now. Items roll on as they come due and leave once done{onMarkDone ? " (set Status to Completed)" : ""} or once the data shows them handled. Details opens the item where it&apos;s handled.</InfoNote>
        {attention.length > 0 && (
          <div className="mb-2 flex border-b border-gray-200" role="tablist" aria-label="Actions needed" data-testid="attention-tabs">
            {[["past", "Past due", pastDue.length], ["due", "Due now", dueNow.length]].map(([k, label, n]) => (
              <button key={k} type="button" role="tab" aria-selected={attTab === k} disabled={!n} onClick={() => { setAttTab(k); setAllAtt(false); }} data-testid={`attention-tab-${k}`} className={`-mb-px flex-1 whitespace-nowrap border-b-2 px-2 py-2 text-[13px] font-medium disabled:opacity-50 sm:flex-none sm:px-4 ${attTab === k ? "border-primary text-primary" : "border-transparent text-gray-600 hover:text-gray-900"}`}>{label} {n}</button>
            ))}
            <button type="button" role="tab" aria-selected="false" onClick={() => document.querySelector('[data-testid="calendar"]')?.scrollIntoView({ behavior: "smooth", block: "start" })} data-testid="attention-tab-upcoming" title="Jump to Upcoming Events, below" className="-mb-px flex-1 whitespace-nowrap border-b-2 border-transparent px-2 py-2 text-[13px] font-medium text-gray-600 hover:text-gray-900 sm:flex-none sm:px-4">Upcoming {calItems.length}</button>
          </div>
        )}
        {attention.length === 0 ? (
          <p className="text-xs text-gray-500">Nothing urgent: nothing overdue or due in the next {ac.urgentDays} days, no covenant breaches, immediate repairs, missing marks, rent 60+ days late or budgets in the red.</p>
        ) : (
          <>
            {/* 1.3.2 (the user, 12/3: "group the items by asset ... This should simply the executive dashboard"): one
                group per asset, with its number of items and the function each belongs to. Show all, on a group,
                opens every task of that asset with the fields of the full list; items with no asset are grouped by
                portfolio. "Show all N" under the groups is the full list, as before. */}
            {!allAtt && (
              <div className="space-y-2" data-testid="action-groups">
                {(allGroups ? groups : groups.slice(0, 5)).map((g) => {
                  const openG = openGroups.has(g.key);
                  return (
                    <div key={g.key} className="rounded-lg border border-gray-200 px-3 py-2" data-testid="action-group" data-portfolio={g.portfolio ? "true" : undefined}>
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <p className="text-[13px]"><span className="font-semibold" data-testid="action-group-name">{g.name}</span>{g.portfolio && <span className="text-gray-500"> (portfolio)</span>}{g.pipelineDeal && <span className="text-gray-500"> (pipeline deal)</span>} <span className="text-gray-600" data-testid="action-group-count">· {g.count} item{g.count === 1 ? "" : "s"}{g.pastDue ? ` · ${g.pastDue} past due` : ""}</span></p>
                        <button type="button" aria-expanded={openG} aria-label={`${openG ? "Hide" : "Show"} every item for ${g.name}`} onClick={() => toggleGroup(g.key)} className="text-xs font-semibold text-primary hover:underline" data-testid="action-group-toggle">{openG ? "Hide ⌄" : "Show all ›"}</button>
                      </div>
                      <p className="mt-1 flex flex-wrap gap-1" data-testid="action-group-functions">{g.functions.map(([f, n]) => <span key={f} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">{f} {n}</span>)}</p>
                      {openG && (
                        <div className="mt-2 overflow-x-auto">
                          <table className="phone-cards w-full text-xs" data-testid="action-group-table">
                            <Head />
                            <tbody className="divide-y divide-gray-100">
                {g.items.map((a, i) => {
                  const od = a.days != null && a.days < 0;
                  return (
                    <tr key={`${a.kind}-${a.dealId ?? ""}-${i}`} data-testid="action-row" className="align-top">
                      <td className="px-2 py-1.5 font-medium" data-testid="cell-asset">{a.asset || "—"}</td>
                      <td className="whitespace-nowrap px-2 py-1.5 tabular-nums text-gray-900">{a.date ? <>{usDate(a.date)}<span className="block text-xs text-gray-500">{od ? `${-a.days} d ago` : `${a.days} d`}</span></> : <span className="text-gray-500">Now</span>}</td>
                      <td className="px-2 py-1.5"><div className="flex items-start gap-2"><Kind k={a.kind} /><span className={od ? "font-medium text-gray-900" : "text-gray-900"} data-overdue={od ? "yes" : "no"}>{shortText(a)}</span></div></td>
                      <td className="whitespace-nowrap px-2 py-1.5" data-testid="cell-owner"><Owner o={a.owner} /></td>
                      <td className="px-2 py-1.5"><StatusCell a={a} onMarkDone={onMarkDone} /></td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-right">
                        <button type="button" aria-label={`Open ${tabLabels[a.tab] ?? a.tab}: ${a.text}`} onClick={() => open(a)} className="whitespace-nowrap rounded border border-gray-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">{tabLabels[a.tab] ?? "Open"} →</button>
                      </td>
                    </tr>
                  );
                })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
                {groups.length > 5 && <button type="button" onClick={() => setAllGroups(!allGroups)} className="text-xs text-blue-700 hover:underline" data-testid="action-groups-more">{allGroups ? "Show fewer assets" : `Show ${groups.length - 5} more asset${groups.length - 5 === 1 ? "" : "s"}`}</button>}
              </div>
            )}
            {allAtt && (
          <div className="overflow-x-auto">
            <table className="phone-cards w-full text-xs" data-testid="actions-table">
              <Head />
              <tbody className="divide-y divide-gray-100">
                {attList.map((a, i) => {
                  const od = a.days != null && a.days < 0;
                  return (
                    <tr key={`${a.kind}-${a.dealId ?? ""}-${i}`} data-testid="action-row" className="align-top">
                      <td className="px-2 py-1.5 font-medium" data-testid="cell-asset">{a.asset || "—"}</td>
                      <td className="whitespace-nowrap px-2 py-1.5 tabular-nums text-gray-900">{a.date ? <>{usDate(a.date)}<span className="block text-xs text-gray-500">{od ? `${-a.days} d ago` : `${a.days} d`}</span></> : <span className="text-gray-500">Now</span>}</td>
                      <td className="px-2 py-1.5"><div className="flex items-start gap-2"><Kind k={a.kind} /><span className={od ? "font-medium text-gray-900" : "text-gray-900"} data-overdue={od ? "yes" : "no"}>{shortText(a)}</span></div></td>
                      <td className="whitespace-nowrap px-2 py-1.5" data-testid="cell-owner"><Owner o={a.owner} /></td>
                      <td className="px-2 py-1.5"><StatusCell a={a} onMarkDone={onMarkDone} /></td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-right">
                        <button type="button" aria-label={`Open ${tabLabels[a.tab] ?? a.tab}: ${a.text}`} onClick={() => open(a)} className="whitespace-nowrap rounded border border-gray-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">{tabLabels[a.tab] ?? "Open"} →</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
            )}
          </>
        )}
        {attList.length > 0 && <button type="button" onClick={() => setAllAtt(!allAtt)} className="mt-2 text-xs text-blue-700 hover:underline" data-testid="actions-all">{allAtt ? "Show fewer" : `Show all ${attList.length}`}</button>}
      </section>

      {/* 1a. Deals in process (1.2.2; user, 11/30): purchases at LOI or under contract, sales from listing through closing. The same rows as the Closing Calendar tab. */}
      <section className="rounded-xl border border-gray-200 bg-white p-4" data-testid="deals-in-process">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Deals in process {inProcess.length > 0 && <span className="ml-1 rounded-full bg-gray-100 px-1.5 text-xs text-gray-700">{inProcess.length}</span>}{inProcess.length > 0 && <span className="ml-1 text-xs font-normal text-gray-500" data-testid="dip-split">{buyRows.length} purchase{buyRows.length === 1 ? "" : "s"} · {sellRows.length} sale{sellRows.length === 1 ? "" : "s"}</span>}</h3>
          <button type="button" onClick={() => onOpenTab?.("calendar")} className="text-xs font-medium text-blue-700 hover:underline" data-testid="dip-calendar">Closing calendar →</button>
        </div>
        {inProcess.length === 0 ? <p className="mt-1 text-xs text-gray-500">No deals in process. A purchase shows here from LOI; a sale from its listing through closing.</p> : (
          <div className="mt-2 grid gap-x-6 lg:grid-cols-2">
            {[["Purchases", buyRows], ["Sales", sellRows]].filter(([, list]) => list.length).map(([label, list]) => (
              <div key={label} className="min-w-0">
                <p className="rounded bg-gray-50 px-2 py-1 text-xs font-semibold text-gray-600">{label}</p>
                {list.map((r) => {
                  const nx = nextOf(r, todayISO);
                  return (
                    <button type="button" key={r.id} data-testid="dip-row" data-kind={r.kind} onClick={() => open({ dealId: r.dealId, tab: r.tab })} className="block w-full border-b border-gray-100 px-2 py-2 text-left hover:bg-gray-50">
                      <span className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{r.name}</span><span className={`rounded-full px-2 text-xs font-medium ${r.stage === "psa" || r.stage === "contract" ? "bg-pos-soft text-pos" : "bg-warn-soft text-warn"}`} data-testid="dip-stage">{r.stageLabel}</span></span>
                      <span className="block text-xs text-gray-600" data-testid="dip-facts">{[r.place, r.sf ? `${Math.round(r.sf).toLocaleString("en-US")} SF` : "", r.price ? `${r.priceLabel ? `${r.priceLabel} ` : ""}${moneyShort(r.price)}` : "", r.bestOffer ? `best offer ${moneyShort(r.bestOffer)}` : ""].filter(Boolean).join(" · ")}</span>
                      <span className="flex flex-wrap justify-between gap-2 text-xs"><span data-testid="dip-next" className={nx?.risk ? "font-medium text-neg" : "text-gray-900"}>{nx ? <>Next: {nx.label}{nx.date ? ` ${usDate(nx.date).replace(/\/\d{4}$/, "")}` : ""}</> : <span className="text-gray-500">No next date yet</span>}</span><span className="text-gray-600" data-testid="dip-close">{r.close ? `Close ${usDate(r.close)}` : "No close date yet"}</span></span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 1.2.20 (user, 12/1: "on the home page, move the asset watch list section ahead of upcoming events"). */}
      {/* 2. Asset Watch List (user, 11/24): plan performance only. NOI or IRR
          under plan: up to 10% under is Off Plan, more than 10% At Risk. */}
      <section className="rounded-xl border border-gray-200 bg-white p-4" data-testid="assets-watch">
        <h3 className="mb-0.5 text-sm font-semibold">Asset Watch List {watch.assets.length > 0 && <span className="ml-1 rounded-full bg-gray-100 px-1.5 text-xs text-gray-700">{watch.assets.length}</span>}</h3>
        <InfoNote short="Assets running under their business plan." testId="watch-info">Measured on NOI (year to date vs. the plan) or IRR (at the {usDate(watch.irrAsOf)} mark vs. the underwritten IRR, once held a year). At Risk: more than {watch.atRiskPct}% under; Off Plan: up to {watch.atRiskPct}% under.</InfoNote>
        {watch.assets.length === 0 ? (
          <p className="text-xs text-gray-600" data-testid="watch-empty">No assets under plan on NOI or IRR. An asset is measured once it has a business plan with actuals or a valuation.{onOpenTab && <> <button type="button" onClick={() => onOpenTab("plan")} className="font-medium text-blue-700 hover:underline">Open Asset Business Plan →</button></>}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs" data-testid="watch-table">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    <th className={TH}>Asset name</th>
                    <th className={TH}>Owner</th>
                    <th className={TH}>Plan status</th>
                    <th className={`${TH} text-right`}>NOI vs. plan</th>
                    <th className={`${TH} text-right`}>IRR vs. plan</th>
                    <th className={TH}>Other goals missed</th>
                    <th className={TH}>Next event</th>
                    <th className={`${TH} text-right`}>Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(allWatch ? watch.assets : watch.assets.slice(0, 8)).map((w) => (
                    <tr key={w.id} data-testid="watch-asset" className="align-top">
                      <td className="px-2 py-1.5 font-medium" data-testid="cell-asset">{w.name}<span className="block text-xs font-normal text-gray-500">{w.fund}</span></td>
                      <td className="whitespace-nowrap px-2 py-1.5" data-testid="cell-owner"><Owner o={w.owner} /></td>
                      <td className="px-2 py-1.5"><span data-testid="plan-status" className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${w.status === "At Risk" ? "bg-red-600 text-white" : "bg-amber-100 text-amber-800"}`}>{w.status}</span></td>
                      <td className={`whitespace-nowrap px-2 py-1.5 text-right tabular-nums ${w.noi?.pct < 0 ? "text-red-700" : ""}`}>{w.noi ? <>{w.noi.pct.toFixed(1)}%<span className="block text-xs text-gray-500">${Math.round(w.noi.actual / 1000).toLocaleString("en-US")}K vs ${Math.round(w.noi.plan / 1000).toLocaleString("en-US")}K · {w.noi.months} mo</span></> : <span className="text-gray-500">—</span>}</td>
                      <td className={`whitespace-nowrap px-2 py-1.5 text-right tabular-nums ${w.irr?.pct < 0 ? "text-red-700" : ""}`}>{w.irr ? <>{w.irr.actual.toFixed(1)}%<span className="block text-xs text-gray-500">vs {w.irr.plan.toFixed(1)}% plan</span></> : <span className="text-gray-500">—</span>}</td>
                      <td className="px-2 py-1.5 text-gray-700">{w.goals.length ? w.goals.join(" · ") : <span className="text-gray-500">None</span>}</td>
                      <td className="px-2 py-1.5">{w.next ? <>{usDate(w.next.date)}<span className="block text-xs text-gray-500">{shortText({ ...w.next, asset: w.name })}</span></> : <span className="text-gray-500">—</span>}</td>
                      <td className="whitespace-nowrap px-2 py-1.5 text-right">{onOpenDeal && <button type="button" aria-label={`Open ${w.name}`} onClick={() => onOpenDeal(w.id, "plan")} className="whitespace-nowrap rounded border border-gray-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">{tabLabels.plan ?? "Open"} →</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {watch.assets.length > 8 && <button type="button" onClick={() => setAllWatch(!allWatch)} className="mt-1 text-xs text-blue-700 hover:underline">{allWatch ? "Show fewer" : `Show all ${watch.assets.length}`}</button>}
          </>
        )}
      </section>

      {/* 1b. Upcoming Events (was Calendar): critical action and milestone dates, a year back to a year ahead (user, 11/24) */}
      <section className="rounded-xl border border-gray-200 bg-white p-4" data-testid="calendar">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="mb-0.5 text-sm font-semibold">Upcoming Events {calItems.length > 0 && <span className="ml-1 rounded-full bg-gray-100 px-1.5 text-xs text-gray-700">{calItems.length}</span>}</h3>
        </div>
        <InfoNote short="Executive-level dates in the next month. Next 3 months, a year out and the past 12 months are one click away." testId="events-info">Show all: a year ahead; the past 12 months on request. Since 1.2.23 this list holds only: a portfolio&apos;s own dates, purchases and sales (key dates and closings), loans (a closing or refinance, a maturity, an extension notice), construction completion, and a lease expiration when the lease is 10% or more of its portfolio&apos;s rent. Everything else (other lease dates, rate caps, covenant tests, lender reporting, appraisals, property management, plan milestones) is on its own tab and comes up in Actions Needed within {ac.urgentDays} days of its date. Status: Past Due, Due now (within {ac.urgentDays} days), Upcoming, or Completed (in gray). Owner: the asset&apos;s asset manager or the fund&apos;s portfolio manager, unless the item names one.</InfoNote>
        <div className="mb-2 flex border-b border-gray-200" role="tablist" aria-label="Upcoming events" data-testid="calendar-tabs">
          {[["month", "Next month", monthItems.length], ["next", "Next 3 months", nextItems.length], ["year", "A year out", yearItems.length], ["past", "Past 12 months", pastItems.length]].map(([k, label, n]) => (
            <button key={k} type="button" role="tab" aria-selected={calTab === k} disabled={!n && calTab !== k} onClick={() => { setCalTab(k); setPhoneAllCal(false); }} data-testid={`calendar-tab-${k}`} className={`-mb-px flex-1 border-b-2 px-1 py-2 text-[13px] leading-4 sm:whitespace-nowrap font-medium disabled:opacity-50 sm:flex-none sm:px-4 ${calTab === k ? "border-primary text-primary" : "border-transparent text-gray-600 hover:text-gray-900"}`}>{label} <span className="tabular-nums">({n})</span></button>
          ))}
        </div>
        {calItems.length === 0 ? <p className="text-xs text-gray-500" data-testid="calendar-none">{showPast ? "Nothing in the past 12 months." : allCal ? "Nothing scheduled in the next 12 months." : calTab === "month" ? "Nothing scheduled in the next month." : "Nothing scheduled in the next three months."}</p> : (
          <div className="space-y-2 text-xs">
            <div className="overflow-x-auto">
              <table className="phone-cards w-full text-xs" data-testid="calendar-table">
                <Head />
                {Object.entries(calItems.reduce((m, x) => { (m[x.date.slice(0, 7)] ??= []).push(x); return m; }, {})).map(([mo, xs], mi) => {
                  const closed = isClosed(mo);
                  return (
                  <tbody key={mo} data-testid="calendar-month" data-open={closed ? "false" : "true"} data-phone-more={!phoneAllCal && !closed && calIndex.get(xs[0]) >= 5 ? "true" : undefined} className="divide-y divide-gray-100">
                    <tr><td colSpan={6} className="px-2 pb-0.5 pt-2 text-xs font-semibold text-gray-500">{monthLabel(mo)}{collapsible && mi > 0 && <span className="ml-1 font-normal normal-case tracking-normal">· {xs.length} {xs.length === 1 ? "event" : "events"}</span>}</td></tr>
                    {collapsible && mi > 0 && <tr><td colSpan={6} className="px-2 pb-1.5"><button type="button" aria-expanded={!closed} onClick={() => toggleMonth(mo)} className="text-xs text-blue-700 hover:underline" data-testid="calendar-month-toggle">{closed ? `Show ${monthLabel(mo)} (${xs.length})` : `Hide ${monthLabel(mo)}`}</button></td></tr>}
                    {!closed && xs.map((a, i) => {
                      const cls = a.state === "overdue" ? "font-medium text-gray-900" : a.state === "done" || a.state === "past" ? "text-gray-500" : "text-gray-900";
                      return (
                        <tr key={`${a.key}-${i}`} data-testid="calendar-item" data-state={a.state} data-days={a.days} data-phone-more={!phoneAllCal && calIndex.get(a) >= 5 ? "true" : undefined} className="align-top">
                          <td className={`px-2 py-1.5 font-medium ${a.state === "done" || a.state === "past" ? "text-gray-500" : ""}`} data-testid="cell-asset">{a.asset || "—"}</td>
                          <td className={`whitespace-nowrap px-2 py-1.5 tabular-nums ${cls}`}>{usDate(a.date)}<span className="block text-xs text-gray-500">{a.days < 0 ? `${-a.days} d ago` : `${a.days} d`}</span></td>
                          <td className="px-2 py-1.5"><div className="flex items-start gap-2"><Kind k={a.kind} /><span className={cls}>{shortText(a)}{a.state === "done" && a.done && <span className="ml-1 text-emerald-700">✓ {a.done.workflow ? "approved on the workflow" : "done"}{a.done.at ? ` ${usDate(String(a.done.at).slice(0, 10))}` : ""}{a.done.by ? ` by ${a.done.by}` : ""}</span>}</span></div></td>
                          <td className="whitespace-nowrap px-2 py-1.5" data-testid="cell-owner"><Owner o={a.owner} /></td>
                          <td className="px-2 py-1.5"><StatusCell a={a} onMarkDone={onMarkDone} /></td>
                          <td className="whitespace-nowrap px-2 py-1.5 text-right">
                            <button type="button" aria-label={`Open ${tabLabels[a.tab] ?? a.tab}: ${a.text}`} onClick={() => open(a)} className="whitespace-nowrap rounded border border-gray-200 px-1.5 py-0.5 text-xs text-blue-700 hover:bg-blue-50">{tabLabels[a.tab] ?? "Open"} →</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  );
                })}
              </table>
            </div>
            {listed.length > 5 && <button type="button" onClick={() => setPhoneAllCal(!phoneAllCal)} className="mr-3 text-xs text-blue-700 hover:underline sm:hidden" data-testid="calendar-phone-more">{phoneAllCal ? "Show fewer" : `Show all ${listed.length}`}</button>}{/* 1.1.31: a phone shows the first 5 */}
          </div>
        )}
      </section>

    </div>
  );
}

// Setup & Maintenance (1.1.1: the last Functions area; this is the row it
// opens): New / Edit asset and fund, uploads, marks, capital activity, reports.
