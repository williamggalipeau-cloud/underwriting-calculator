// E63. (1) Pipeline: a stage change replaced a probability typed by hand (Harbor Small Bay: typed 50 at Screening,
// moved to LOI, became 40). (2) Closing Calendar: the List and Month views did not show that a date is Done, and a
// Month entry was cut after about 18 characters ("Deposit due · Exa…"), so the deal could not be told.
// The probability rule is checked against values written out by hand here.
const { lib, ok, done, pipe, src, TODAY } = require("./_c.cjs");
const PL = lib("pipeline"), CC = lib("closingCalendar");
ok(typeof PL.probabilityOnStageChange === "function", "lib/pipeline.js has probabilityOnStageChange");
const f = PL.probabilityOnStageChange ?? (() => NaN);
const cases = [
  [{ stage: "screening", probabilityPct: 50 }, "loi", 50, "typed 50 at Screening, moved to LOI: stays 50 (the reviewer's case)"],
  [{ stage: "screening", probabilityPct: 20 }, "loi", 40, "on Screening's own 20, moved to LOI: LOI's 40"],
  [{ stage: "loi", probabilityPct: 40 }, "psa", 75, "on LOI's own 40, moved to Under contract: 75"],
  [{ stage: "loi", probabilityPct: 65 }, "psa", 65, "typed 65 at LOI, moved to Under contract: stays 65"],
  [{ stage: "psa", probabilityPct: 60 }, "closed", 100, "closed is 100 whatever was typed"],
  [{ stage: "loi", probabilityPct: 55 }, "passed", 0, "passed is 0 whatever was typed"],
  [{ stage: "passed", probabilityPct: 0 }, "loi", 40, "a passed deal brought back to LOI: 40"],
  [{ stage: "watching", probabilityPct: null }, "screening", 20, "no figure yet: the new stage's 20"],
];
for (const [deal, to, want, why] of cases) ok(f(deal, to) === want, `${why} (got ${f(deal, to)})`);
const page = src("components/Pipeline.jsx");
ok(!/probabilityPct: STAGE_PROBABILITY\[/.test(page) && (page.match(/probabilityOnStageChange\(d, /g) ?? []).length === 2, "both stage controls on the page (the list's stage box and the phone's Move button) use it");
// The calendar: a date ticked Done carries done on its event, and the two views print it.
const P = pipe(), row = P.rows.find((r) => r.id === "sample-pl-1");
const rows0 = CC.calendarDeals({ pipeline: [row], deals: [], today: TODAY, done: {} });
const m = rows0[0].milestones.find((x) => x.key === "envReportDue");
const rows1 = CC.calendarDeals({ pipeline: [row], deals: [], today: TODAY, done: { [m.actionKey]: { at: TODAY } } });
const ev = CC.calendarEvents(rows1).find((e) => e.id === `${rows1[0].id}:envReportDue`);
ok(m && ev && ev.done === true && CC.calendarEvents(rows0).find((e) => e.id === ev.id).done === false, "control: the event of a date ticked Done carries done (the views had it and did not print it)");
const cal = src("components/ClosingCalendar.jsx");
ok(/data-testid="cal-list-done"/.test(cal) && /data-done=\{e\.done/.test(cal), "List prints a Done mark and Month marks a done entry");
const monthBtn = cal.split("\n").find((l) => l.includes('data-testid="cal-event"')) ?? "";
ok(!/sm:whitespace-nowrap/.test(monthBtn) && /cal-event-deal/.test(monthBtn), "a Month entry is no longer cut to one line: the deal's name has its own line");
done();
