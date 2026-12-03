"use client";

// 1.2.13 (user, 12/1; mockup docs/mockups/history_1213_*): history for stress
// testing, on Market Data. The public series that ship with the app, the
// firm's own history from its uploads, and the source data: one snapshot and
// one Excel file to check the app's figures against ("Make it simple").
import { useEffect, useRef, useState } from "react";
import HowThisWorks from "@/components/HowThisWorks";
import { downloadBlob } from "@/lib/fundTerms";
import { usDate } from "@/lib/format";
import { fetchRefresh, historySummary, refreshDue, withRefresh } from "@/lib/publicHistory";
import { fullSourceDataRows, serviceSummary } from "@/lib/dataService";
import { todayLocalISO } from "@/lib/today";
import { writeXlsx } from "@/lib/xlsx";

const figureText = (f) => (f ? `One standard deviation ${f.unit === "bp" ? `${Math.round(f.sd)} bp` : `${f.sd.toFixed(1)}${f.unit === "%" ? "%" : " pts"}`}, ${f.years} years` : "");
const Chip = ({ tone = "gray", children }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone === "green" ? "bg-emerald-50 text-emerald-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-600"}`}>{children}</span>;

export default function MarketHistory({ market, setMarket, canEdit = false }) {
  const [open, setOpen] = useState(false);
  const asked = useRef(false);
  // The overnight rates refresh by themselves once a quarter has finished since the newest figure held.
  useEffect(() => {
    if (!canEdit || asked.current) return;
    asked.current = true;
    const today = todayLocalISO();
    if (!refreshDue(market, today)) return;
    fetchRefresh(market, today).then((r) => { if (r) setMarket((m) => (refreshDue(m, today) ? withRefresh(m, r) : m)); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const h = historySummary(market), svc = serviceSummary(market);
  const years = h.ownYears;
  return (
    <section className="space-y-2" data-testid="market-history">
      <div>
        <h3 className="text-sm font-semibold">History for stress testing</h3>
        <p className="text-xs text-gray-500">Public history loads by itself. Yours comes from the uploads above. The Return Stress Testing tab measures its odds from both.</p>
        <HowThisWorks tab="markethistory" />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200" data-testid="history-public">
          <div className="border-b border-gray-200 px-3 py-2 text-sm font-semibold">Public history (free)</div>
          {h.groups.map((g) => (
            <div key={g.id} className="border-b border-gray-100 px-3 py-2 last:border-b-0" data-testid="history-series">
              <div className="flex items-start justify-between gap-2 text-sm font-medium"><span>{g.label}</span>{g.loaded ? <Chip tone={g.rough ? "amber" : "green"}>{g.rough ? "Last resort" : "Loaded"}</Chip> : <Chip>Not loaded yet</Chip>}</div>
              {!g.loaded && <p className="text-xs text-gray-500">From the {g.from}. It was not in the snapshot when this version was built, so the factor keeps its default until the series is loaded.</p>}
              {g.loaded && <p className="text-xs text-gray-500">{g.detail} · {g.source}</p>}
              {g.figure && <p className="text-xs text-gray-700" data-testid="history-figure">{figureText(g.figure)}</p>}
              {g.rough && g.loaded && <p className="text-xs text-gray-500">A rough series: used only when your own history is thin.</p>}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl bg-gray-50 px-3 py-2 text-xs text-gray-900" data-testid="history-snapshot">
            <span>Snapshot {usDate(h.snapshot.takenAt)}. Rates refresh by themselves.</span>
            <button type="button" className="font-semibold underline" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="history-see">{open ? "Hide the source data" : "See the source data"}</button>
          </div>
        </div>
        <div className="rounded-xl border border-gray-200" data-testid="history-own">
          <div className="border-b border-gray-200 px-3 py-2 text-sm font-semibold">Your history (uploads)</div>
          <div className="px-3 py-2">
            <div className="flex items-start justify-between gap-2 text-sm font-medium"><span>Vacancy, asking rents, cap rates</span><Chip>{years ? `${Number.isInteger(years) ? years : years.toFixed(1)} year${years === 1 ? "" : "s"}` : "None yet"}</Chip></div>
            <p className="text-xs text-gray-500">{h.own.length ? `${h.own.length} submarket${h.own.length === 1 ? "" : "s"} with quarterly figures; the longest has ${Math.max(...h.own.map((x) => x.quarters))} quarters.` : "No quarterly figures yet."}</p>
            <p className="mt-1 text-xs text-gray-500">No free public source has vacancy or cap rates by market. The further back your uploads go, the more the odds rest on your own markets: each year of history takes a tenth of the weight.</p>
          </div>
        </div>
      </div>
      {open && (
        <div className="rounded-xl border border-gray-200 p-3" data-testid="history-source">
          <div className="text-sm font-semibold">Source data</div>
          <dl className="mt-1 grid max-w-md grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <dt className="text-gray-500">Snapshot taken</dt><dd className="text-right font-medium tabular-nums">{usDate(h.snapshot.takenAt)}</dd>
            <dt className="text-gray-500">Public series</dt><dd className="text-right font-medium tabular-nums">{h.public}</dd>
            <dt className="text-gray-500">Your uploads</dt><dd className="text-right font-medium tabular-nums">{h.own.length} submarket{h.own.length === 1 ? "" : "s"}</dd>
            {svc.files.length > 0 && <><dt className="text-gray-500">Data services</dt><dd className="text-right font-medium tabular-nums" data-testid="history-services">{svc.markets.length} market{svc.markets.length === 1 ? "" : "s"}, as of {usDate(svc.files.at(-1).asOf)}</dd></>}
          </dl>
          <button type="button" className="mt-2 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white" data-testid="history-export"
            onClick={async () => downloadBlob(await writeXlsx(fullSourceDataRows(market), { sheetName: "Source data", colWidths: [34, 22, 20, 16, 14, 14, 44] }), `stress-history-source-data-${h.snapshot.takenAt}.xlsx`)}>Export to Excel</button>
          <p className="mt-1 max-w-2xl text-xs text-gray-500">One file: the figures as received, each with its source and date, and the working down to every standard deviation as live formulas. A refresh adds to what is held; it never overwrites.</p>
        </div>
      )}
    </section>
  );
}
