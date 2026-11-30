// 1.2.5 (user, 11/30): the Closing Calendar is the last tab of Acquisitions;
// an event of the user's own, which must belong to a purchase or a sale; and a
// date that has passed is past due only while it is still open (one record
// with Home's "Completed").
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const C = j(R + "/lib/closingCalendar.js");
const H = j(R + "/lib/home.js");
const { TAB_GROUPS } = j(R + "/lib/tabs.js");
const SP = j(R + "/lib/samplePortfolio.js");
const { samplePipelineDeals } = j(R + "/lib/samplePipeline.js");
const read = (f) => fs.readFileSync(R + "/" + f, "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-11-30";

const acq = TAB_GROUPS.find((g) => g.label === "Acquisitions").tabs.map((t) => t.label);
check(acq.at(-1) === "Closing Calendar" && acq[0] === "Pipeline" && acq[1] === "Underwriter", `the Closing Calendar is the last tab of Acquisitions (${acq.join(", ")})`);

// A purchase under contract with two dates gone by and an event of its own.
const buy = { id: "p1", name: "Example Yard", stage: "psa", psaDate: "2026-11-01", ddDeadline: "2026-11-20", expectedClose: "2027-01-15", calendarEvents: [{ id: "e1", name: "Site walk", date: "2026-12-05" }, { id: "e2", name: "Old call", date: "2026-11-10" }, { id: "bad", name: "", date: "2026-12-01" }, { id: "bad2", name: "No date", date: "" }] };
// A sale under contract.
const sale = { id: "s1", stage: "contract", listing: { listDate: "2026-09-01" }, contract: { psaDate: "2026-11-05", depositDue: "2026-11-12", ddDeadline: "2026-12-10", closingDate: "2027-01-20" }, calendarEvents: [{ id: "e3", name: "Buyer's roof inspection", date: "2026-12-02" }] };
const deals = [{ id: "d1", inputs: { propertyName: "Example Depot", fundName: "Fund A", acquisitionDate: "2024-01-01", dispositions: [sale] } }];
const rows0 = C.calendarDeals({ pipeline: [buy], deals, today: T });
const b0 = rows0.find((r) => r.kind === "purchase"), s0 = rows0.find((r) => r.kind === "sale");
const ev = b0.milestones.filter((m) => m.custom);
check(ev.length === 2 && ev.every((m) => m.group === C.EVENT_GROUP) && ev.map((m) => m.label).join() === "Site walk,Old call", "a deal's own events are shown with its milestones, under Other dates; one with no name or no date is left out");
check(s0.milestones.filter((m) => m.custom).map((m) => m.label).join() === "Buyer's roof inspection", "a sale carries its own events too");
check(C.calendarEvents(rows0).some((e) => e.label === "Site walk" && e.deal === "Example Yard" && e.kind === "purchase" && e.custom), "and they are in the month and list views with the rest");
check(!C.eventReady({ rowId: "", name: "Site walk", date: "2026-12-05" }) && !C.eventReady({ rowId: "buy:p1", name: " ", date: "2026-12-05" }) && !C.eventReady({ rowId: "buy:p1", name: "Site walk", date: "" }) && C.eventReady({ rowId: "buy:p1", name: "Site walk", date: "2026-12-05" }), "an event cannot be saved without a purchase or sale, a name and a date");

// Past due only while open.
const past = b0.milestones.filter((m) => m.past).map((m) => m.key);
check(past.join() === "psaDate,ddDeadline,event:e2" && b0.milestones.filter((m) => m.open).map((m) => m.key).join() === "ddDeadline,event:e2" && b0.pastDue === 2 && b0.milestones.every((m) => !m.done), "three dates have gone by and none is marked done: two are past due (the signing of the P&S is something that happened, not something still to do, as on Home)");
const dd = b0.milestones.find((m) => m.key === "ddDeadline");
check(dd.actionKey === "acquisition||2026-11-20|Purchase: Due diligence ends (Example Yard)" && dd.actionText === "Purchase: Due diligence ends (Example Yard)", "a date's record is the one Home keeps for the same date");
const done1 = H.markDone({}, { key: dd.actionKey, text: dd.actionText }, { by: "t@example.com", at: `${T}T12:00:00Z` });
const b1 = C.calendarDeals({ pipeline: [buy], deals, today: T, done: done1 }).find((r) => r.kind === "purchase");
check(b1.pastDue === 1 && b1.milestones.find((m) => m.key === "ddDeadline").done && !b1.milestones.find((m) => m.key === "ddDeadline").open, "ticked Done, it is no longer past due");
check(C.calendarDeals({ pipeline: [buy], deals, today: T, done: H.markDone(done1, { key: dd.actionKey }, { undo: true }) }).find((r) => r.kind === "purchase").pastDue === 2, "unticked, it is past due again");
// A date still to come that is ticked Done is not the deal's next date.
const walk = b0.milestones.find((m) => m.key === "event:e1");
check(b0.next.label === "Site walk" && C.calendarDeals({ pipeline: [buy], deals, today: T, done: H.markDone({}, { key: walk.actionKey, text: walk.actionText }) }).find((r) => r.kind === "purchase").next.label === "Deal closing", "the next date skips one already done");

// Home and the calendar are one record.
const home = (done) => H.actionsAndCalendar(deals, { "Fund A": {} }, {}, { todayISO: T, pipeline: [buy], done });
const hAll = home({});
const items = [...(hAll.actions ?? []), ...(hAll.calendar ?? [])];
const find = (list, text) => list.find((x) => x.text === text);
check(find(items, "Purchase: Site walk (Example Yard)") && find(items, "Sale: Buyer's roof inspection (Example Depot)"), "Home lists the events added on the calendar, for a purchase and for a sale");
const hdd = find(hAll.actions ?? [], "Purchase: Due diligence ends (Example Yard)");
check(hdd && hdd.key === dd.actionKey && hdd.status === "Past Due", "Home shows the passed due diligence date as Past Due, under the same key");
const h1 = home(done1);
check(!find(h1.actions ?? [], "Purchase: Due diligence ends (Example Yard)") && find(h1.actions ?? [], "Purchase: Old call (Example Yard)"), "ticked Done on the calendar, it leaves Home's Past Due; the event still open stays");
// A sale's contract dates use Home's words, so the two agree there too.
const sdd = s0.milestones.find((m) => m.key === "depositDue");
const hs = find(items, "Sale: Deposit due (Example Depot)");
check(sdd.label === "Buyer's deposit due" && sdd.actionKey === hs?.key, "a sale's deposit date: the calendar's label is the buyer's, the record is Home's");
check(s0.milestones.filter((m) => m.date).every((m) => items.some((x) => x.key === m.actionKey)) && b0.milestones.filter((m) => m.date).every((m) => items.some((x) => x.key === m.actionKey)), "every dated milestone of the purchase and of the sale has its Home item under the same key");
check([...b0.milestones, ...s0.milestones].filter((m) => m.date).every((m) => m.open === ((hAll.calendar ?? []).find((x) => x.key === m.actionKey)?.state === "overdue")), "and the calendar calls a date past due exactly when Home does");

// Sample data (version 24).
const pl = samplePipelineDeals(T);
const withEv = pl.filter((d) => C.eventsOf(d).length === 1);
check(SP.SAMPLE_DATA_VERSION >= 24 && withEv.length >= 1 && withEv.every((d) => C.CALENDAR_PURCHASE_STAGES.includes(d.stage) && d.calendarEvents[0].date === C.addDays(d.ddDeadline || d.expectedClose, -10)) && pl.filter((d) => !C.CALENDAR_PURCHASE_STAGES.includes(d.stage)).every((d) => !d.calendarEvents), `sample data: each sample purchase in process has one event, ten days before its due diligence ends (or its closing, with no due diligence date yet) (${withEv.length})`);
check(C.withSampleEvent(withEv[0]) === withEv[0] && C.withSampleEvent({ id: "mine", stage: "psa", ddDeadline: T }).calendarEvents === undefined && C.withSampleEvent({ ...withEv[0], calendarEvents: [] }).calendarEvents.length === 0, "added once, never to a deal of the firm's own, and not again after it is removed");
const ss = { id: "x", startedFrom: "Sample sale", stage: "marketing", listing: { listDate: "2026-10-01" } };
check(C.withSampleSaleEvent(ss).calendarEvents[0].date === "2026-10-15" && C.withSampleSaleEvent({ ...ss, startedFrom: "" }) .calendarEvents === undefined, "a sample sale in process gets one, two weeks after it was listed");
const page = read("app/page.jsx");
check(/fromVersion < 24\)[\s\S]{0,400}withSampleEvent[\s\S]{0,400}withSampleSaleEvent/.test(page) && page.indexOf("fromVersion < 24)") > page.indexOf("fromVersion < 21)"), "the automatic load adds both, after the dates they are worked out from");
check(/onAddEvent=\{locked \? null/.test(page) && /setCalendarEvents\(row/.test(page) && read("components/ClosingCalendar.jsx").includes('data-testid="cal-event-need"'), "the screen: Add event, kept on the deal it is assigned to");

console.log(`calendar125: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
