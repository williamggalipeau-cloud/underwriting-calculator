"use client";

// 1.2.17 (user, 12/1: "yes to all 6" on docs/mockups/comps_1217_*): what the
// firm's data service says, beside the firm's own figures. Three cards and one
// line, all read-only (lib/serviceComps.js): sales comps on the Comps tab,
// rent comps on Active Leasing, the market view on Asset Summary and the
// Underwriter, and one comparison line on the Rent Roll. The only thing a
// person can do here is copy a sale into the deal's own comps.
import { useMemo, useState } from "react";
import { exitCapCheck, heldFor, marketView, serviceSource, sourceLine, rentComps, rentLine, rentSummary, salesComps, salesSummary, serviceLocation } from "@/lib/serviceComps";
import { servicesOf } from "@/lib/dataService";
import { writeXlsx } from "@/lib/xlsx";
import { downloadBlob } from "@/lib/fundTerms";
import { usDate as dayOf } from "@/lib/format";

const fmt = (n, d = 0) => (n == null || !isFinite(n) ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pct = (n, d = 1) => (n == null || !isFinite(n) ? "—" : `${n.toFixed(d)}%`);
const usd = (n, d = 0) => (n == null || !isFinite(n) ? "—" : `$${fmt(n, d)}`);
const monthOf = (iso) => (iso ? `${Number(iso.slice(5, 7))}/${iso.slice(0, 4)}` : "—");
const backFrom = (iso, months) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - months); return d.toISOString().slice(0, 10); };
const Tile = ({ label, value, sub, testid }) => (
  <div className="rounded-lg border border-gray-200 px-3 py-2">
    <div className="text-xs text-gray-500">{label}</div>
    <div className="text-lg font-semibold tabular-nums text-gray-900" data-testid={testid}>{value}</div>
    {sub ? <div className="text-xs text-gray-500">{sub}</div> : null}
  </div>
);
const Chip = ({ on, onClick, children, testid }) => (
  <button type="button" aria-pressed={on} onClick={onClick} data-testid={testid} className={`rounded-full border px-3 py-1 text-xs ${on ? "border-blue-600 bg-blue-50 font-medium text-blue-700" : "border-gray-300 bg-white text-gray-600"}`}>{children}</button>
);
const serviceName = (market) => servicesOf(market).files.at(-1)?.service || "your data service";
// 1.2.20: every card of a data service's figures ends with where they come from and the file's date.
const Shell = ({ title, testid, children, right = null, source = "" }) => (
  <section className="rounded-xl border border-gray-200 bg-white" data-testid={testid}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3"><h3 className="text-base font-semibold text-gray-900">{title}</h3>{right}</div>
    {children}
    {source && <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500" data-testid="service-source">{source}</p>}
  </section>
);

// ── Sales comps, on the Comps tab ──
// place: { submarketId, zip }; subject: { price, sf, name }; onAdd(comp): copies one sale into the deal's own comps (absent for a read-only person).
export function ServiceSalesComps({ market, place, subject = {}, todayISO, onAdd = null, added = [] }) {
  const loc = useMemo(() => serviceLocation(market, place), [market, place]);
  const [f, setF] = useState({ submarket: false, size: false, recent: true });
  const [all, setAll] = useState(false);
  const held = heldFor(market).sales;
  const sf = Number(subject.sf) || 0;
  const comps = useMemo(() => (loc.market ? salesComps(market, {
    marketName: loc.market, submarket: f.submarket ? loc.submarket : "", minSF: f.size && sf > 0 ? sf / 2 : 0, maxSF: f.size && sf > 0 ? sf * 2 : Infinity, since: f.recent ? backFrom(todayISO, 24) : "",
  }) : []), [market, loc, f, sf, todayISO]);
  if (!held || !loc.market) return null; // nothing brought in for this market: the card is not shown
  const sum = salesSummary(comps), askPsf = sf > 0 && subject.price > 0 ? subject.price / sf : NaN;
  const table = servicesOf(market).tables.sales;
  const shown = all ? comps : comps.slice(0, 5);
  const exportXlsx = async () => downloadBlob(await writeXlsx([[`Sales comps from ${serviceName(market)}, ${loc.market}; file as of ${table.asOf}. For the firm's own use.`], [], ["Property", "Address", "City", "State", "Zip", "Submarket", "Sold", "Square feet", "Price ($)", "Price per SF ($)", "Cap rate (%)", "Cap rate type", "Year built", "Occupancy (%)", "Buyer", "Seller"],
    ...comps.map((c) => [c.name, c.address, c.city, c.state, c.zip, c.submarket, c.date, isFinite(c.sf) ? c.sf : "", isFinite(c.price) ? Math.round(c.price) : "", isFinite(c.psf) ? Number(c.psf.toFixed(2)) : "", isFinite(c.capPct) ? Number(c.capPct.toFixed(2)) : "", c.capType, c.yearBuilt ?? "", isFinite(c.occupancyPct) ? Number(c.occupancyPct.toFixed(1)) : "", c.buyer, c.seller])], { sheetName: "Service sales comps" }), `service-sales-comps-${todayISO}.xlsx`);
  return (
    <Shell title={`Sales comps from ${serviceName(market)}`} testid="service-sales" source={sourceLine(serviceName(market), table.asOf)}>
      <div className="space-y-3 px-4 py-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label={f.recent ? "Sales in 24 months" : "Sales held"} value={fmt(sum.count)} sub={`${loc.market}${f.submarket && loc.submarket ? ` · ${loc.submarket}` : ""}`} testid="ss-count" />
          <Tile label="Median price" value={isFinite(sum.medianPsf) ? `${usd(sum.medianPsf)}/SF` : "—"} sub={isFinite(askPsf) ? `this deal ${usd(askPsf)}/SF` : `${sum.withPsf} with a price`} testid="ss-psf" />
          <Tile label="Median cap rate" value={pct(sum.medianCapPct)} sub={`${sum.withCap} with a cap rate`} testid="ss-cap" />
          <Tile label="File as of" value={dayOf(table.asOf)} sub={table.file} testid="ss-asof" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip on={f.submarket} onClick={() => loc.submarket && setF((x) => ({ ...x, submarket: !x.submarket }))} testid="ss-chip-submarket">{loc.submarket ? `This submarket (${loc.submarket})` : "This submarket (no zip match)"}</Chip>
          <Chip on={f.size} onClick={() => sf > 0 && setF((x) => ({ ...x, size: !x.size }))} testid="ss-chip-size">Similar size{sf > 0 ? ` (${fmt(sf / 2)} to ${fmt(sf * 2)} SF)` : ""}</Chip>
          <Chip on={f.recent} onClick={() => setF((x) => ({ ...x, recent: !x.recent }))} testid="ss-chip-recent">Last 24 months</Chip>
        </div>
      </div>
      <ul className="divide-y divide-gray-100 border-t border-gray-100">
        {shown.map((c, i) => {
          const isAdded = added.includes(`${c.name}|${c.date}`);
          return (
            <li key={`${c.name}-${c.date}-${i}`} className="px-4 py-2.5" data-testid="ss-row">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><div className="text-sm font-semibold text-gray-900">{c.name || c.address}</div><div className="text-xs text-gray-500">{[c.submarket || c.city, isFinite(c.sf) ? `${fmt(c.sf)} SF` : "", c.yearBuilt ? `built ${c.yearBuilt}` : ""].filter(Boolean).join(" · ")}</div></div>
                {onAdd && <button type="button" disabled={isAdded} onClick={() => onAdd(c)} data-testid="ss-add" className="h-9 flex-none rounded-md border border-gray-300 bg-white px-2.5 text-xs font-medium text-blue-700 hover:bg-gray-50 disabled:text-gray-400">{isAdded ? "Added" : "Add to this deal's comps"}</button>}
              </div>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums"><span><span className="mr-1 text-xs text-gray-500">Sold</span>{monthOf(c.date)}</span><span><span className="mr-1 text-xs text-gray-500">Price</span>{isFinite(c.psf) ? `${usd(c.psf)}/SF` : usd(c.price)}</span><span><span className="mr-1 text-xs text-gray-500">Cap</span>{pct(c.capPct)}</span></div>
            </li>
          );
        })}
        {!comps.length && <li className="px-4 py-3 text-sm text-gray-600" data-testid="ss-none">No sale matches these choices. Turn one off to see more.</li>}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-4 py-2 text-xs">
        {comps.length > 5 ? <button type="button" onClick={() => setAll((v) => !v)} className="font-medium text-blue-700 hover:underline" data-testid="ss-more">{all ? "Show fewer" : `Show all ${comps.length}`}</button> : <span />}
        <button type="button" onClick={exportXlsx} className="font-medium text-blue-700 hover:underline" data-testid="ss-export">Export Excel</button>
      </div>
      <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500">Read-only: the service&apos;s sales for the market matched to this asset&apos;s submarket. Your own comps below are not changed{onAdd ? "; \"Add\" copies one sale into them, marked with where it came from" : ""}. Licensed figures, kept with your firm&apos;s data only.</p>
    </Shell>
  );
}
// The deal's own comp made from a service sale (lib/comps.js makeComp takes it).
export const compFromSale = (c, service) => ({ name: c.name || c.address, city: c.city, state: c.state, submarket: c.submarket || c.market, propertyType: c.subsector || "Industrial", saleDate: c.date, price: isFinite(c.price) ? Math.round(c.price) : null, sf: isFinite(c.sf) ? c.sf : null, pricePSF: isFinite(c.psf) ? c.psf : null, capRate: isFinite(c.capPct) ? Number(c.capPct.toFixed(2)) : null, yearBuilt: c.yearBuilt, occupancy: isFinite(c.occupancyPct) ? c.occupancyPct : null, buyer: c.buyer, seller: c.seller, source: service });

// ── Rent comps, on Active Leasing ──
// own: { marketRentPSF, termMonths, tiPSF, freeMonths } as the asset's leasing assumptions have them.
export function ServiceRentComps({ market, place, own = {}, todayISO }) {
  const loc = useMemo(() => serviceLocation(market, place), [market, place]);
  const [all, setAll] = useState(false);
  const comps = useMemo(() => (loc.market ? rentComps(market, { marketName: loc.market }) : []), [market, loc]);
  if (!heldFor(market).rents || !loc.market || !comps.length) return null;
  const sum = rentSummary(comps), table = servicesOf(market).tables.rents;
  const d = own.marketRentPSF > 0 && sum.medianRentPSF > 0 ? (own.marketRentPSF / sum.medianRentPSF - 1) * 100 : NaN;
  const shown = all ? comps : comps.slice(0, 4);
  const exportXlsx = async () => downloadBlob(await writeXlsx([[`Rent comps from ${serviceName(market)}, ${loc.market}; file as of ${table.asOf}. For the firm's own use.`], [], ["Address", "City", "State", "Zip", "As of", "Building SF", "Effective rent ($/SF)", "Average lease SF", "Term (months)", "Work ($/SF)", "Free months", "Year built"],
    ...comps.map((c) => [c.address, c.city, c.state, c.zip, c.asOf, isFinite(c.sf) ? c.sf : "", c.rentPSF, isFinite(c.dealSF) ? c.dealSF : "", isFinite(c.termMonths) ? c.termMonths : "", isFinite(c.tiPSF) ? c.tiPSF : "", isFinite(c.freeMonths) ? c.freeMonths : "", c.yearBuilt ?? ""])], { sheetName: "Service rent comps" }), `service-rent-comps-${todayISO}.xlsx`);
  return (
    <Shell title={`Rent comps from ${serviceName(market)}`} testid="service-rents" source={sourceLine(serviceName(market), table.asOf)}>
      <div className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-4">
        <Tile label="Median effective rent" value={`${usd(sum.medianRentPSF, 2)}/SF`} sub={`${sum.count} lease${sum.count === 1 ? "" : "s"}, ${loc.market}`} testid="sr-rent" />
        <Tile label="Your market rent" value={own.marketRentPSF > 0 ? `${usd(own.marketRentPSF, 2)}/SF` : "—"} sub={isFinite(d) ? (Math.round(Math.abs(d)) === 0 ? "in line with the median" : `${Math.round(Math.abs(d))}% ${d > 0 ? "above" : "below"} the median`) : ""} testid="sr-own" />
        <Tile label="Typical term" value={isFinite(sum.medianTermMonths) ? `${fmt(sum.medianTermMonths)} months` : "—"} sub={own.termMonths > 0 ? `yours: ${fmt(own.termMonths)}` : ""} testid="sr-term" />
        <Tile label="Work and free rent" value={`${isFinite(sum.medianTiPSF) ? `${usd(sum.medianTiPSF, 2)}/SF` : "—"} · ${isFinite(sum.medianFreeMonths) ? `${fmt(sum.medianFreeMonths, 1)} mo` : "—"}`} sub={own.tiPSF >= 0 && own.tiPSF != null ? `yours: ${usd(own.tiPSF, 2)} · ${fmt(own.freeMonths ?? 0, 1)} mo` : ""} testid="sr-ti" />
      </div>
      <ul className="divide-y divide-gray-100 border-t border-gray-100">
        {shown.map((c, i) => (
          <li key={`${c.address}-${i}`} className="px-4 py-2.5" data-testid="sr-row">
            <div className="text-sm font-semibold text-gray-900">{c.address}</div>
            <div className="text-xs text-gray-500">{[`${c.city} ${c.zip}`.trim(), isFinite(c.dealSF) ? `${fmt(c.dealSF)} SF` : "", c.yearBuilt ? `built ${c.yearBuilt}` : ""].filter(Boolean).join(" · ")}</div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm tabular-nums"><span><span className="mr-1 text-xs text-gray-500">As of</span>{monthOf(c.asOf)}</span><span><span className="mr-1 text-xs text-gray-500">Eff. rent</span>{usd(c.rentPSF, 2)}</span><span><span className="mr-1 text-xs text-gray-500">Term</span>{isFinite(c.termMonths) ? `${fmt(c.termMonths)} mo` : "—"}</span><span><span className="mr-1 text-xs text-gray-500">Work</span>{isFinite(c.tiPSF) ? usd(c.tiPSF, 2) : "—"}</span><span><span className="mr-1 text-xs text-gray-500">Free</span>{isFinite(c.freeMonths) ? `${fmt(c.freeMonths, 1)} mo` : "—"}</span></div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-4 py-2 text-xs">
        {comps.length > 4 ? <button type="button" onClick={() => setAll((v) => !v)} className="font-medium text-blue-700 hover:underline" data-testid="sr-more">{all ? "Show fewer" : `Show all ${comps.length}`}</button> : <span />}
        <button type="button" onClick={exportXlsx} className="font-medium text-blue-700 hover:underline" data-testid="sr-export">Export Excel</button>
      </div>
      <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500">Read-only. Effective rent is the service&apos;s, per square foot a year as it states it; work is tenant improvements. Your own rent comps above are not changed. File as of {dayOf(table.asOf)}.</p>
    </Shell>
  );
}
// One line for the Rent Roll.
export function serviceRentLineFor(market, place, marketRentPSF) {
  const loc = serviceLocation(market, place);
  if (!loc.market) return "";
  const line = rentLine(Number(marketRentPSF) || 0, rentSummary(rentComps(market, { marketName: loc.market })));
  return line ? `${line} · ${serviceSource(market)}` : ""; // 1.2.20: with its source
}

// ── The market view, on Asset Summary and the Underwriter ──
// rows: [{ id, name, place: { submarketId, zip }, own: { exitCapPct, rentGrowthPct, impliedCapPct } }].
export function ServiceMarketView({ market, rows = [] }) {
  const views = useMemo(() => rows.map((r) => ({ ...r, v: marketView(market, r.place, r.own) })).filter((r) => r.v?.has), [market, rows]);
  if (!views.length) return null;
  const Row = ({ k, a, b }) => (<tr><td className="border-t border-gray-100 px-2 py-1.5 text-left text-gray-600">{k}</td><td className="border-t border-gray-100 px-2 py-1.5 text-right tabular-nums">{a}</td><td className="border-t border-gray-100 px-2 py-1.5 text-right tabular-nums">{b}</td></tr>);
  return (
    <Shell title={`Market view · ${views[0].v.service || serviceName(market)}`} testid="service-view" source={serviceSource(market)}>
      <div className="grid grid-cols-1 gap-3 px-4 py-3 lg:grid-cols-2">
        {views.map(({ id, name, v }) => (
          <div key={id} className="rounded-lg border border-gray-200" data-testid="sv-asset">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 pt-2"><h4 className="text-sm font-semibold text-gray-900">{name}</h4><span className="text-xs text-gray-500">{[v.market, v.submarket, v.zip].filter(Boolean).join(" · ")}</span></div>
            <div className="grid grid-cols-2 gap-2 px-3 py-2">
              <Tile label="Market grade" value={v.marketGrade?.grade || "—"} sub={v.marketGrade?.rank ? `rank ${v.marketGrade.rank}${v.marketGrade.of ? ` of ${v.marketGrade.of}` : ""}` : ""} testid="sv-mgrade" />
              <Tile label="Submarket grade" value={v.submarketGrade?.grade || "—"} sub={v.submarket || "no zip match"} testid="sv-sgrade" />
            </div>
            <div className="overflow-x-auto"><div><table className="w-full text-xs">
              <thead><tr><th className="bg-gray-50 px-2 py-1.5 text-left font-medium text-gray-500">Cap rate</th><th className="bg-gray-50 px-2 py-1.5 text-right font-medium text-gray-500">Service</th><th className="bg-gray-50 px-2 py-1.5 text-right font-medium text-gray-500">Yours</th></tr></thead>
              <tbody>
                <Row k={`Market${v.cap.marketAsOf ? ` (${monthOf(v.cap.marketAsOf)})` : ""}`} a={<span data-testid="sv-cap-market">{pct(v.cap.marketPct, 2)}</span>} b="" />
                <Row k="Submarket" a={<span data-testid="sv-cap-sub">{pct(v.cap.submarketPct, 2)}</span>} b="" />
                <Row k={`Zip code${v.zip ? ` ${v.zip}` : ""}`} a={<span data-testid="sv-cap-zip">{pct(v.cap.zipPct, 2)}</span>} b="" />
                {isFinite(v.own.impliedCapPct) && <Row k="Value carried implies" a="" b={pct(v.own.impliedCapPct, 2)} />}
                <Row k="Business plan exit" a="" b={<span data-testid="sv-own-exit">{pct(v.own.exitCapPct, 2)}</span>} />
              </tbody>
              <thead><tr><th className="bg-gray-50 px-2 py-1.5 text-left font-medium text-gray-500">Forecast</th><th className="bg-gray-50 px-2 py-1.5 text-right font-medium text-gray-500">Service</th><th className="bg-gray-50 px-2 py-1.5 text-right font-medium text-gray-500">Your plan</th></tr></thead>
              <tbody>
                <Row k={`Rent growth, a year${v.forecast.rentThrough ? ` (to ${monthOf(v.forecast.rentThrough)})` : ""}`} a={<span data-testid="sv-fc-rent">{pct(v.forecast.rentGrowthPct)}</span>} b={<span data-testid="sv-own-rent">{pct(v.own.rentGrowthPct)}</span>} />
                <Row k={`Cap rate${v.forecast.capThrough ? ` at ${monthOf(v.forecast.capThrough)}` : ""}`} a={pct(v.forecast.capPct, 2)} b={pct(v.own.exitCapPct, 2)} />
              </tbody>
            </table></div></div>
            {v.note && <p className="bg-blue-50 px-3 py-1.5 text-xs text-blue-800" data-testid="sv-note">{v.note}</p>}
          </div>
        ))}
      </div>
      <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-500">Shown beside your figures. Nothing here changes an assumption, a value or a return. Forecasts are the service&apos;s opinion and are kept apart from its history. Each asset&apos;s submarket is found from its zip code in the service&apos;s own zip table.</p>
    </Shell>
  );
}

// 1.2.20: a line where an asset's exit cap rate is below the data service's market cap rate, with its source.
export function ExitCapNote({ market, inputs, redPts, className = "", testId = "exit-cap-note" }) {
  const c = useMemo(() => exitCapCheck(market, { submarketId: inputs?.submarketId, zip: inputs?.zip }, inputs?.exitCapRatePct, redPts != null ? { redPts } : undefined), [market, inputs, redPts]);
  if (!c || c.level === "ok") return null;
  return (
    <p className={`rounded-lg px-3 py-2 text-xs ${c.level === "red" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"} ${className}`} data-testid={testId} data-level={c.level}>
      {c.text} <span className="block opacity-80" data-testid="exit-cap-note-source">{c.source}</span>
    </p>
  );
}
