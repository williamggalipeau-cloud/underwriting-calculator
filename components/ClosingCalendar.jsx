"use client";

// 1.2.2 (user, 11/30): the Closing Calendar. Every dated milestone of the
// deals in process: purchases from LOI onward (Pipeline) and sales from
// listing through closing (Assets for Sale). Three views: Month, List and
// By deal; a phone opens on List, a computer on Month. The dates are typed on
// the deal itself; nothing is typed here. lib/closingCalendar.js.
import HowThisWorks from "@/components/HowThisWorks";
import { stampPdf } from "@/lib/pdfHeader";
import { useEffect, useMemo, useState } from "react";
import { calendarDeals, calendarEvents, calendarXlsx, daysFrom, eventReady, listGroups, monthGrid, monthName, shiftMonth } from "@/lib/closingCalendar";
import { downloadBlob } from "@/lib/fundTerms";
import { moneyShort, usDate } from "@/lib/format";
import { todayLocalISO } from "@/lib/today";
import { writeXlsx } from "@/lib/xlsx";

const btn = "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700";
const short = (iso) => usDate(iso).replace(/\/\d{4}$/, "");
const weekday = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleString("en-US", { weekday: "short", timeZone: "UTC" });
const away = (n) => (n === 0 ? "today" : n === 1 ? "tomorrow" : n > 0 ? `in ${n} days` : n === -1 ? "yesterday" : `${-n} days ago`);
const evCls = (e) => (e.risk ? "bg-neg-soft text-neg font-semibold" : e.kind === "sale" ? "bg-pos-soft text-pos" : "bg-primary-soft text-blue-900");
const Pill = ({ e }) => <span data-testid="cal-pill" className={`inline-block whitespace-nowrap rounded-full px-2 text-xs font-medium ${evCls(e)}`}>{e.risk ? "Money at risk" : e.kind === "sale" ? "Sale" : "Purchase"}</span>;
const Legend = () => (
  <div className="flex flex-wrap gap-3 text-xs text-gray-600" data-testid="cal-legend">
    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-primary-soft align-middle ring-1 ring-blue-200" />Purchase</span>
    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-pos-soft align-middle ring-1 ring-emerald-200" />Sale</span>
    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-neg-soft align-middle ring-1 ring-red-200" />Money at risk from this date</span>
    <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-gray-100 align-middle ring-1 ring-gray-300" />✓ Done (ticked under By deal)</span>
  </div>
);

// 1.2.5 (user, 11/30): "On calendar add an option for a user to create a new event. Require the event to be
// assigned to a purchase or sale." And a Done tick on each date: a date that has passed is past due only while it is
// still open. The tick and Home's "Completed" are the same record (done / onMarkDone).
export default function ClosingCalendar({ pipeline = [], deals = [], onOpenTab, onOpenDeal, done = {}, workflows = null, onMarkDone = null, onAddEvent = null, onRemoveEvent = null, startOn = "all", pageTab = "calendar" }) {
  const today = todayLocalISO();
  const allRows = useMemo(() => calendarDeals({ pipeline, deals, today, done, workflows }), [pipeline, deals, today, done, workflows]);
  // 1.2.6 (user, 11/30): the calendar is a tab of Acquisitions and of Dispositions. It is one calendar: it opens on
  // purchases in one and on sales in the other, and All is one tap away.
  const [kind, setKind] = useState(startOn);
  const rows = useMemo(() => (kind === "all" ? allRows : allRows.filter((r) => r.kind === kind)), [allRows, kind]);
  const [adding, setAdding] = useState(null); // the new event being typed: { rowId, name, date }
  const events = useMemo(() => calendarEvents(rows), [rows]);
  const allDates = useMemo(() => calendarEvents(allRows).length, [allRows]);
  // A phone opens on List, a computer on Month (known only in the browser).
  const [view, setView] = useState(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); setView((v) => v ?? (window.matchMedia("(max-width: 639px)").matches ? "list" : "month")); }, []);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [allLater, setAllLater] = useState(false);
  const open = (rowId) => { const r = rows.find((x) => x.id === rowId); if (!r) return; if (r.dealId && onOpenDeal) onOpenDeal(r.dealId, r.tab); else onOpenTab?.(r.tab); };
  if (!mounted) return <div className="text-xs text-gray-500">Loading the calendar…</div>;

  const buys = allRows.filter((r) => r.kind === "purchase").length, sells = allRows.length - buys;
  const kindTab = (k, l, n) => <button type="button" role="tab" aria-selected={kind === k} data-testid="cal-kind" data-kind={k} onClick={() => setKind(k)} data-on={kind === k} className="tog">{l} <span className="tabular-nums">{n}</span></button>;
  const tab = (k, l) => <button type="button" role="tab" aria-selected={view === k} data-testid="cal-view" onClick={() => setView(k)} data-on={view === k} className="tog">{l}</button>;
  const groups = listGroups(events, today);
  const shownGroups = allLater ? groups : groups.slice(0, 3);
  const hidden = groups.slice(3);

  async function exportPdf() {
    const { jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");
    const t = (s) => String(s ?? "").replace(/[—–]/g, "-").replace(/[^\x20-\xFF\n]/g, "");
    const doc = new jsPDF({ unit: "pt", format: "letter" });
    doc.setFont("helvetica", "bold").setFontSize(16).text("Closing calendar", 40, 46);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90).text(t(`As of ${usDate(today)} · ${rows.length} deal${rows.length === 1 ? "" : "s"} in process (${buys} purchase${buys === 1 ? "" : "s"}, ${sells} sale${sells === 1 ? "" : "s"}) · Baywise`), 40, 62);
    autoTable(doc, { startY: 74, margin: { left: 40, right: 40 }, theme: "grid", styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [30, 64, 120], textColor: 255 },
      head: [["Date", "Milestone", "Deal", "Purchase or sale", "Money at risk"]], body: events.map((e) => [usDate(e.date), e.label, e.deal, e.kind === "sale" ? "Sale" : "Purchase", e.risk ? "Yes" : ""].map(t)) });
    stampPdf(doc); // 1.2.16: the logo, the date created and the version, on every page
    downloadBlob(doc.output("blob"), `closing-calendar-${today}.pdf`);
  }

  return (
    <section className="space-y-4 text-gray-900" data-testid="closing-calendar">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[22px] leading-7 font-semibold">Closing Calendar</h2>
          <p className="text-sm text-gray-600" data-testid="cal-count">{allRows.length} deal{allRows.length === 1 ? "" : "s"} in process · {buys} purchase{buys === 1 ? "" : "s"} · {sells} sale{sells === 1 ? "" : "s"} · {allDates} dates</p>
          <HowThisWorks tab={pageTab} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onAddEvent && <button type="button" data-testid="cal-add-event" disabled={!allRows.length} title={allRows.length ? "Add a date of your own to a purchase or a sale" : "There is no purchase or sale in process to add an event to"} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40" onClick={() => setAdding({ rowId: "", name: "", date: "" })}>Add event</button>}
          <button type="button" className={btn} onClick={async () => downloadBlob(await writeXlsx(calendarXlsx(rows), { sheetName: "Closing calendar", title: "Baywise · Closing calendar" }), `closing-calendar-${today}.xlsx`)}>Export Excel</button>
          <button type="button" className={btn} onClick={exportPdf}>Export PDF</button>
        </div>
      </div>
      <p className="text-xs text-gray-500">Purchases from LOI onward and sales from listing through closing. Each date is typed on the deal: Pipeline (Contract dates) for a purchase, Assets for Sale for a sale. A blank date is left off. Add event adds a date of your own to a deal. Under By deal, tick a date Done when it is finished: a date that has passed stays past due until then.</p>
      {adding && (
        <form data-testid="cal-event-form" className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-3" onSubmit={(e) => { e.preventDefault(); if (!eventReady(adding)) return; onAddEvent(allRows.find((r) => r.id === adding.rowId), { name: adding.name.trim(), date: adding.date }); setAdding(null); }}>
          <p className="text-sm font-semibold">New event</p>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_auto]">
            <label className="text-xs font-medium text-gray-700">Purchase or sale (required)
              <select aria-label="Event's purchase or sale" required value={adding.rowId} onChange={(e) => setAdding((a) => ({ ...a, rowId: e.target.value }))} className="mt-0.5 block w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm">
                <option value="">Choose the deal…</option>
                {allRows.map((r) => <option key={r.id} value={r.id}>{r.kind === "sale" ? "Sale" : "Purchase"}: {r.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-gray-700">Event
              <input aria-label="Event name" required maxLength={80} value={adding.name} onChange={(e) => setAdding((a) => ({ ...a, name: e.target.value }))} placeholder="Site walk with the lender" className="mt-0.5 block w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm" />
            </label>
            <label className="text-xs font-medium text-gray-700">Date
              <input aria-label="Event date" type="date" required value={adding.date} onChange={(e) => setAdding((a) => ({ ...a, date: e.target.value }))} className="mt-0.5 block w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" data-testid="cal-event-save" disabled={!eventReady(adding)} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40">Save event</button>
            <button type="button" className={btn} onClick={() => setAdding(null)}>Cancel</button>
            {!adding.rowId && <span className="text-xs text-gray-600" data-testid="cal-event-need">An event has to belong to a purchase or a sale.</span>}
          </div>
        </form>
      )}
      <div role="tablist" aria-label="Purchases or sales" className="tog-group" data-testid="cal-kinds">{kindTab("all", "All", allRows.length)}{kindTab("purchase", "Purchases", buys)}{kindTab("sale", "Sales", sells)}</div>
      <div role="tablist" aria-label="Calendar view" className="tog-group">{tab("month", "Month")}{tab("list", "List")}{tab("deal", "By deal")}</div>

      {!rows.length && allRows.length > 0 && <p className="rounded-xl border border-gray-200 bg-white px-4 py-6 text-sm text-gray-600" data-testid="cal-none-of-kind">No {kind === "sale" ? "sales" : "purchases"} in process. <button type="button" className="font-medium text-blue-700 hover:underline" onClick={() => setKind("all")}>Show all {allRows.length}</button></p>}
      {!allRows.length && <p className="rounded-xl border border-gray-200 bg-white px-4 py-6 text-sm text-gray-600" data-testid="cal-empty">No deals in process. A purchase shows here once it reaches LOI in Pipeline; a sale once it is listed in Assets for Sale.</p>}

      {rows.length > 0 && view === "month" && (
        <div className="space-y-2" data-testid="cal-month">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous month" className={btn} onClick={() => setMonth((m) => shiftMonth(m, -1))}>‹</button>
            <p className="min-w-[9.5rem] text-center text-base font-semibold" data-testid="cal-month-name">{monthName(month)}</p>
            <button type="button" aria-label="Next month" className={btn} onClick={() => setMonth((m) => shiftMonth(m, 1))}>›</button>
            <button type="button" className={btn} onClick={() => setMonth(today.slice(0, 7))}>Today</button>
          </div>
          <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-gray-200 bg-white">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="border-b border-gray-200 bg-gray-50 py-1 text-center text-xs text-gray-600"><span className="sm:hidden">{d[0]}</span><span className="max-sm:hidden">{d}</span></div>)}
            {monthGrid(month, events).flat().map((d) => (
              <div key={d.iso} data-testid="cal-day" data-date={d.iso} className={`min-h-[56px] min-w-0 border-b border-r border-gray-100 p-0.5 text-xs sm:min-h-[96px] sm:p-1 ${d.inMonth ? "" : "bg-gray-50/70"}`}>
                <span className={d.iso === today ? "rounded-full bg-ink px-1.5 text-white" : d.inMonth ? "text-gray-600" : "text-gray-400"}>{d.day}</span>
                {d.events.map((e) => (
                  <button type="button" key={e.id} data-testid="cal-event" data-risk={e.risk ? "1" : undefined} data-done={e.done ? "1" : undefined} title={`${e.label} · ${e.deal}${e.done ? " · done" : ""}`} onClick={() => open(e.rowId)} className={`mt-0.5 block w-full overflow-hidden rounded px-0.5 text-left text-[10px] leading-3 sm:px-1 sm:text-xs sm:leading-4 ${e.done ? "bg-gray-100 text-gray-500" : evCls(e)}`}><span className="sm:hidden">{e.done ? "✓ " : ""}<span className={e.done ? "line-through" : ""}>{e.short}</span></span><span className="max-sm:hidden">{e.done ? "✓ " : ""}<span className={e.done ? "line-through" : ""}>{e.label}</span><span className="block break-words font-normal" data-testid="cal-event-deal">{e.deal}</span></span></button>
                ))}
              </div>
            ))}
          </div>
          <Legend />
        </div>
      )}

      {rows.length > 0 && view === "list" && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white" data-testid="cal-list">
          {!groups.length && <p className="px-4 py-4 text-sm text-gray-600">No dates from today onward. Past dates are under By deal.</p>}
          {shownGroups.map((g) => (
            <div key={g.label}>
              <p className="border-b border-gray-100 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-600" data-testid="cal-group">{g.label}</p>
              {g.days.map((day) => (
                <div key={day.date} className="grid grid-cols-[4.5rem_1fr] gap-3 border-b border-gray-100 px-3 py-2.5" data-testid="cal-list-day">
                  <div className="text-sm font-semibold">{weekday(day.date)} {short(day.date)}<span className="block text-xs font-normal text-gray-500">{away(daysFrom(today, day.date))}</span></div>
                  <div className="min-w-0 space-y-1.5">
                    {day.events.map((e) => (
                      <button type="button" key={e.id} data-testid="cal-list-event" data-risk={e.risk ? "1" : undefined} onClick={() => open(e.rowId)} className="block w-full text-left">
                        <span className={`text-sm font-medium ${e.done ? "text-gray-500 line-through" : ""}`}>{e.label}</span> <Pill e={e} />{e.done && <span data-testid="cal-list-done" className="ml-1 inline-block whitespace-nowrap rounded-full bg-pos-soft px-2 text-xs font-medium text-pos">✓ Done</span>}
                        <span className="block text-xs text-gray-500">{e.deal}{e.price ? ` · ${moneyShort(e.price)} ${e.kind === "sale" ? "sale" : "purchase"}` : ""}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
          {!allLater && hidden.length > 0 && <button type="button" data-testid="cal-later" onClick={() => setAllLater(true)} className="block w-full px-3 py-2.5 text-left text-sm font-medium text-blue-700">Later: {hidden.reduce((s, g) => s + g.days.reduce((n, d) => n + d.events.length, 0), 0)} more dates · Show</button>}
          <div className="px-3 py-2"><Legend /></div>
        </div>
      )}

      {rows.length > 0 && view === "deal" && (
        <div className="grid gap-3 lg:grid-cols-2" data-testid="cal-deals">
          {rows.map((r) => {
            const groupNames = [...new Set(r.milestones.map((m) => m.group))];
            return (
              <div key={r.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white" data-testid="cal-deal">
                <button type="button" onClick={() => open(r.id)} className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-left">
                  <span className="text-base font-semibold">{r.name}{r.pastDue > 0 && <span className="ml-2 rounded-full bg-neg-soft px-2 text-xs font-medium text-neg" data-testid="cal-deal-past-due">{r.pastDue} past due</span>}</span>
                  <span className="flex items-center gap-1.5"><span className={`rounded-full px-2 text-xs font-medium ${r.kind === "sale" ? "bg-pos-soft text-pos" : "bg-primary-soft text-blue-900"}`}>{r.kind === "sale" ? "Sale" : "Purchase"}</span><span className="rounded-full bg-gray-100 px-2 text-xs font-medium text-gray-700">{r.stageLabel}</span></span>
                </button>
                {groupNames.map((g) => (
                  <div key={g}>
                    <p className="border-t border-gray-100 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-600">{g}</p>
                    {r.milestones.filter((m) => m.group === g).map((m) => {
                      const n = m.date ? daysFrom(today, m.date) : null;
                      return (
                        <div key={m.key} data-testid="cal-milestone" data-key={m.key} className="flex items-center justify-between gap-2 border-t border-gray-100 px-3 py-1.5 text-sm">
                          <span className={m.date ? (m.done ? "text-gray-500 line-through" : "") : "text-gray-500"}>{m.label}{m.custom && onRemoveEvent && <button type="button" aria-label={`Remove ${m.label}`} onClick={() => onRemoveEvent(r, m.eventId)} className="ml-2 text-xs text-red-700 no-underline hover:underline">Remove</button>}</span>
                          <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
                            {m.date ? usDate(m.date) : !m.approved && <span className="text-xs text-gray-500">No date yet</span>}
                            {m.approved && <span data-testid="cal-approved" className="text-xs text-pos">✓ Approved on the workflow</span>}
                            {m.open && <span data-testid="cal-past-due" className="rounded-full bg-neg-soft px-1.5 text-xs font-medium text-neg">past due</span>}
                            {m.date && !m.done && n >= 0 && n <= 30 && <span className={`rounded-full px-1.5 text-xs font-medium ${m.risk ? "bg-neg-soft text-neg" : "bg-warn-soft text-warn"}`}>{n === 0 ? "today" : `${n} day${n === 1 ? "" : "s"}`}</span>}
                            {m.date && !m.approved && (onMarkDone
                              ? <label className="flex items-center gap-1 text-xs text-gray-600"><input type="checkbox" data-testid="cal-done" aria-label={`Done: ${m.label}, ${r.name}`} checked={m.done} onChange={(e) => onMarkDone({ key: m.actionKey, text: m.actionText }, !e.target.checked)} />Done</label>
                              : m.done && <span className="text-pos" aria-label="done">✓ Done</span>)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
