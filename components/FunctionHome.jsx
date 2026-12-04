"use client";

// 1.3.2, Navigation (the user, 12/3): a home page for each function. View only: nothing is typed in here. At the
// top a box asks what the person wants to work on, with a button to each of the function's pages; the summary is
// below (the user: "Only summary plus the what do you want to work on link that brings them to the sub functional
// tab"). It shows all portfolios, whatever "Working on:" says.
// Every list is the app's own: Actions needed is Home's list (lib/home.js) for this function's pages; the pipeline,
// the deals in progress, the closing calendar, active leasing and the assets for sale are the same functions their
// own pages call, so a figure here is the figure there.
import { useEffect, useMemo, useState } from "react";
import { TAB_GROUPS } from "@/lib/tabs";
import { actionsOfFunction } from "@/lib/navHome";
import { actionsAndCalendar, availableUnits } from "@/lib/home";
import { listLeases } from "@/lib/leaseDocs";
import { listDealDocs } from "@/lib/dealDocs";
import { todayLocalISO } from "@/lib/today";
import { calendarDeals, nextOf } from "@/lib/closingCalendar";
import { totalsByStage, ACTIVE_STAGES } from "@/lib/pipeline";
import { allProspects, pipelineTotals, PROSPECT_STAGES, ACTIVE_PROSPECT_STAGES } from "@/lib/leasing";
import { activeSales, stageLabel as saleStageLabel } from "@/lib/dispositions";
import { moneyShort, usDate as usDateOf } from "@/lib/format";

const usDate = (iso) => usDateOf(iso, { blankAs: "" });
// What each function's summary holds, as the user listed it on 12/3. Every function has Actions needed.
export const FUNCTION_SUMMARY = {
  Acquisitions: ["pipeline", "progress", "closings"],
  "Asset Management": ["leasing"],
  "Property Management": [],
  "Portfolio Management": [],
  Dispositions: ["forsale", "closings"],
  Finance: [],
  Library: [],
};

const Card = ({ title, note, testId, children }) => (
  <section className="rounded-xl border border-gray-200 bg-white p-4" data-testid={testId}>
    <h3 className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-semibold">{title}{note && <span className="text-xs font-normal text-gray-500" data-own-heading="">{note}</span>}</h3>
    {children}
  </section>
);
const Row = ({ left, right, red = false, onClick, testId }) => (
  <button type="button" onClick={onClick} data-testid={testId} className="flex w-full items-baseline justify-between gap-3 border-t border-dotted border-gray-300 py-1.5 text-left text-[13px] first:border-t-0 hover:bg-gray-50">
    <span className="min-w-0 text-gray-900">{left}</span>
    <span className={`shrink-0 whitespace-nowrap tabular-nums ${red ? "font-semibold text-neg" : "text-gray-600"}`}>{right}</span>
  </button>
);
const None = ({ children }) => <p className="text-xs text-gray-500">{children}</p>;

export default function FunctionHome({ label, deals = [], funds = {}, valuations = {}, pipeline = [], done = {}, workflowItems = [], workspaceId = null, refresh = 0, workflows = null, hideTab = () => false, onOpenTab, onOpenDeal }) {
  const todayISO = todayLocalISO();
  const group = TAB_GROUPS.find((g) => g.label === label);
  const parts = FUNCTION_SUMMARY[label] ?? [];
  // The same lease and certificate records Home reads, so the two lists agree.
  const [leases, setLeases] = useState(null);
  const [dealDocs, setDealDocs] = useState(null);
  useEffect(() => {
    if (!workspaceId) return;
    let live = true;
    listLeases(workspaceId).then((l) => live && setLeases(l)).catch(() => {});
    listDealDocs(workspaceId).then((l) => live && setDealDocs(l.filter((x) => x.doc_type === "insurance_cert"))).catch(() => {});
    return () => { live = false; };
  }, [workspaceId, refresh]); // 1.3.3.5.1: read again when a sample load ends (the count was short until Home was opened again)
  const ac = useMemo(() => actionsAndCalendar(deals, funds, valuations, { todayISO, pipeline, leases, dealDocs, done, extra: workflowItems, workflows }), [deals, funds, valuations, todayISO, pipeline, leases, dealDocs, done, workflowItems, workflows]);
  const actions = useMemo(() => actionsOfFunction(ac.actions, label), [ac.actions, label]);
  const [allActions, setAllActions] = useState(false);
  const shown = allActions ? actions : actions.slice(0, 8);
  const pastDue = actions.filter((a) => a.days != null && a.days < 0).length;
  const inProcess = useMemo(() => calendarDeals({ pipeline, deals, today: todayISO, workflows }), [pipeline, deals, todayISO, workflows]);
  const kind = label === "Dispositions" ? "sale" : "purchase";
  const rows = inProcess.filter((r) => r.kind === kind);
  const stages = useMemo(() => totalsByStage(pipeline).filter((s) => ACTIVE_STAGES.includes(s.stage)), [pipeline]);
  const prospects = useMemo(() => allProspects(deals), [deals]);
  const leasing = useMemo(() => pipelineTotals(prospects), [prospects]);
  const vacant = useMemo(() => availableUnits(deals, { todayISO }), [deals, todayISO]);
  const sales = useMemo(() => activeSales(deals), [deals]);
  if (!group) return null; // (never pre-rendered: the app opens on Home, so day counts are always the browser's)
  const open = (a) => (a.dealId && onOpenDeal ? onOpenDeal(a.dealId, a.tab) : onOpenTab?.(a.tab));
  const when = (a) => (a.days == null ? "Now" : a.days < 0 ? `${-a.days} d late` : a.days === 0 ? "Today" : `in ${a.days} d`);
  const activeStages = stages.reduce((s, x) => ({ count: s.count + x.count, value: s.value + x.value }), { count: 0, value: 0 });

  return (
    <div className="space-y-4 text-gray-900" data-testid="function-home" data-function={label}>
      <div>
        <h2 className="text-[22px] font-semibold leading-7">{label}</h2>
        <p className="text-xs text-gray-500" data-testid="function-home-scope">Summary · all portfolios · view only</p>
      </div>
      <section className="rounded-xl border border-gray-900 bg-white p-4" data-testid="work-on">
        <h3 className="mb-2 text-sm font-semibold">What do you want to work on?</h3>
        <div className="flex flex-wrap gap-2">
          {group.tabs.filter((t) => !hideTab(t)).map((t) => (
            <button key={t.id} type="button" onClick={() => onOpenTab?.(t.id)} data-testid="work-on-page" className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-semibold text-primary hover:bg-primary-soft">{t.label}</button>
          ))}
        </div>
      </section>

      <Card title="Actions needed" note={`${label} only${actions.length ? ` · ${actions.length}${pastDue ? ` · ${pastDue} past due` : ""}` : ""}`} testId="function-actions">
        {actions.length === 0 ? <None>Nothing past due or due now in {label}.</None> : (
          <>
            {shown.map((a, i) => <Row key={`${a.kind}-${a.dealId ?? ""}-${i}`} testId="function-action" left={a.text} right={when(a)} red={a.days != null && a.days < 0} onClick={() => open(a)} />)}
            {actions.length > 8 && <button type="button" onClick={() => setAllActions(!allActions)} className="mt-1 text-xs font-semibold text-primary hover:underline" data-testid="function-actions-all">{allActions ? "Show fewer" : `Show all ${actions.length}`}</button>}
          </>
        )}
      </Card>

      {parts.includes("pipeline") && (
        <Card title="Pipeline summary" note={`${activeStages.count} active deal${activeStages.count === 1 ? "" : "s"} · ${moneyShort(activeStages.value)}`} testId="function-pipeline">
          {activeStages.count === 0 ? <None>No active deals in the pipeline.</None> : stages.map((s) => <Row key={s.stage} testId="function-pipeline-stage" left={s.label} right={`${s.count} · ${moneyShort(s.value)}`} onClick={() => onOpenTab?.("pipeline")} />)}
        </Card>
      )}
      {parts.includes("progress") && (
        <Card title="Deals in progress" note={rows.length ? `${rows.length}` : ""} testId="function-progress">
          {rows.length === 0 ? <None>No purchase at LOI or under contract.</None> : rows.map((r) => { const nx = nextOf(r, todayISO); return <Row key={r.id} testId="function-deal" left={`${r.name} · ${r.stageLabel}`} right={nx ? `${nx.label}${nx.date ? ` ${usDate(nx.date)}` : ""}` : ""} red={!!nx?.risk} onClick={() => onOpenTab?.("pipeline")} />; })}
        </Card>
      )}
      {parts.includes("leasing") && (
        <Card title="Active leasing" note={`${ACTIVE_PROSPECT_STAGES.reduce((s, k) => s + leasing[k].count, 0)} prospects in progress · ${vacant.rows.length} available unit${vacant.rows.length === 1 ? "" : "s"}`} testId="function-leasing">
          {PROSPECT_STAGES.filter(([k]) => ACTIVE_PROSPECT_STAGES.includes(k)).map(([k, l]) => <Row key={k} testId="function-leasing-stage" left={l} right={`${leasing[k].count} · ${Math.round(leasing[k].sf).toLocaleString("en-US")} SF`} onClick={() => onOpenTab?.("leasing")} />)}
          <Row testId="function-leasing-vacant" left="Available units" right={`${vacant.rows.length} · ${Math.round(vacant.sf).toLocaleString("en-US")} SF`} onClick={() => onOpenTab?.("leasing")} />
        </Card>
      )}
      {parts.includes("forsale") && (
        <Card title="Assets for sale" note={sales.length ? `${sales.length} in progress` : ""} testId="function-forsale">
          {sales.length === 0 ? <None>No sale in progress.</None> : sales.map((x) => <Row key={`${x.dealId}-${x.sale.id}`} testId="function-sale" left={`${x.asset}${x.sale.scope === "partial" ? " (part)" : ""}`} right={saleStageLabel(x.sale.stage)} onClick={() => onOpenTab?.("forsale")} />)}
        </Card>
      )}
      {parts.includes("closings") && (
        <Card title="Closing calendar" testId="function-closings">
          {rows.filter((r) => r.close).length === 0 ? <None>No closing date set.</None> : rows.filter((r) => r.close).sort((a, b) => a.close.localeCompare(b.close)).map((r) => <Row key={r.id} testId="function-closing" left={`${r.name}: closing`} right={usDate(r.close)} onClick={() => onOpenTab?.(kind === "sale" ? "dispcalendar" : "calendar")} />)}
        </Card>
      )}
    </div>
  );
}
