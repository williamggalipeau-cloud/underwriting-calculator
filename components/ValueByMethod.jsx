"use client";

// 1.2.11 (user, 12/1): a value worked out by the app, by a method the person
// chooses, shown beside the value the asset carries. An addition to the
// Valuation screen: it reads the rent roll, the business plan and the
// valuation, and writes only (a) the person's method and rates on the asset
// and (b) a Q1 or Q3 internal value when they press "Use" (lib/valuationMethods.js).
import { useMemo, useState } from "react";
import ProfitSplit from "@/components/ProfitSplit";
import { ExitCapNote } from "@/components/ServiceComps";
import { moneyShort } from "@/lib/format";
import { quarterLabel } from "@/lib/valuations";
import { RATE_FIELDS, SETTING_KEYS, clearUsedMark, markFromWorked, methodWords, ratesText, usableQuarter, withSetting, workedValues } from "@/lib/valuationMethods";

const fmt = (n, d = 0) => (n == null || !isFinite(n) ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
const usd = (n) => (n == null || !isFinite(n) ? "—" : n < 0 ? `($${fmt(-n)})` : `$${fmt(n)}`);
const pct = (n, d = 2) => (n == null || !isFinite(n) ? "—" : `${n.toFixed(d)}%`);
const fmtDate = (iso) => { if (!iso) return "—"; const [y, m, d] = iso.split("-"); return `${m}/${d}/${y}`; };
const vs = (n) => (n == null || !isFinite(n) ? "" : Math.abs(n) < 0.5 ? "in line" : `${n > 0 ? "+" : ""}${n.toFixed(0)}%`);
const vsTone = (n) => (!isFinite(n) || Math.abs(n) < 0.5 ? "text-gray-500" : n > 0 ? "text-emerald-700" : "text-red-600");
const BASIS_WORD = { appraisal: "Appraisal", internal: "Internal value", rollforward: "Rolled forward", cost: "Cost" };

// A rate the person types: kept as typed until they leave the box, then saved.
function RateInput({ label, value, start, onSave, disabled, testid }) {
  const [draft, setDraft] = useState(null);
  const commit = () => { if (draft == null) return; const v = Number(draft); setDraft(null); if (draft !== "" && isFinite(v) && v !== value) onSave(v); };
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-gray-600">{label}</span>
      <span className="flex h-10 items-center overflow-hidden rounded-md border border-gray-300 bg-white">
        <input type="number" inputMode="decimal" step="0.05" min="0" disabled={disabled} data-testid={testid} aria-label={label} value={draft ?? value} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          className="h-full w-full min-w-0 px-2.5 text-right tabular-nums outline-none disabled:bg-gray-50 disabled:text-gray-500" />
        <span className="flex h-full items-center border-l border-gray-300 bg-gray-50 px-2.5 text-gray-500">%</span>
      </span>
      <span className="mt-0.5 block text-xs text-gray-500">{value === start ? "Where it starts" : `Starts at ${pct(start)}`}</span>
    </label>
  );
}
const Fact = ({ k, v }) => (<div className="flex justify-between gap-2 border-b border-dotted border-gray-200 pb-0.5"><dt className="text-xs text-gray-500">{k}</dt><dd className="text-right text-sm font-medium tabular-nums text-gray-900">{v}</dd></div>);
// A table that fits a phone: the extra inner div keeps the app-wide wide-table rule off it.
const Fit = ({ children }) => (<div className="overflow-x-auto border-t border-gray-100"><div><table className="w-full text-xs tabular-nums">{children}</table></div></div>);
const TH = ({ children, left, className = "" }) => <th className={`bg-gray-50 px-2 py-1.5 font-medium text-gray-500 ${left ? "text-left" : "text-right"} ${className}`}>{children}</th>;
const TD = ({ children, left, bold, className = "" }) => <td className={`border-t border-gray-100 px-2 py-1.5 ${left ? "text-left" : "text-right"} ${bold ? "font-semibold text-gray-900" : ""} ${className}`}>{children}</td>;

function Lines({ m, kind }) {
  const [all, setAll] = useState(false);
  const cols = kind === "term" ? [["Term", "term"], ["Reversion", "reversion"]] : [["Hardcore", "core"], ["Top slice", "top"]];
  const shown = all ? m.lines : m.lines.slice(0, 6);
  return (
    <Fit>
      <thead><tr><TH left>Unit</TH>{cols.map(([h]) => <TH key={h}>{h}</TH>)}</tr></thead>
      <tbody>
        {shown.map((l, i) => (
          <tr key={i} data-testid="vm-lease-line">
            <TD left><span className="font-medium text-gray-800">{l.unit}</span> <span className="text-gray-500">{l.tenant}</span><span className="block text-gray-500">{l.occupied ? (l.leaseEnd ? `Lease ends ${fmtDate(l.leaseEnd)}` : "No lease end entered") : "Market rent after its downtime"}{l.over ? " · above market" : ""}</span></TD>
            {cols.map(([h, k]) => <TD key={h}>{usd(l[k])}</TD>)}
          </tr>
        ))}
        {m.lines.length > 6 && (
          <tr><td colSpan={3} className="border-t border-gray-100 px-2 py-1.5 text-left"><button type="button" onClick={() => setAll((v) => !v)} className="text-xs font-medium text-blue-700 hover:underline" data-testid="vm-lines-more">{all ? "Show fewer" : `Show all ${m.lines.length} units`}</button></td></tr>
        )}
        <tr data-testid="vm-lines-total"><TD left bold>Total</TD>{cols.map(([h, k]) => <TD key={h} bold>{usd(m[k])}</TD>)}</tr>
      </tbody>
    </Fit>
  );
}

function Working({ w, m }) {
  const b = w.basis, s = w.settings;
  if (!m.available) return <p className="px-4 py-3 text-sm text-gray-600" data-testid="vm-unavailable">{m.why}</p>;
  const buyers = m.buyersCosts > 0 ? <p className="px-4 pb-2 text-xs text-gray-500">Less buyer&apos;s costs at {pct(s.buyersCostsPct, 1)}: {usd(m.gross)} before, {usd(m.value)} after.</p> : null;
  if (m.id === "dcf") {
    return (
      <>
        <p className="px-4 pb-3 text-xs text-gray-500">The cash flows are the Cash Flow tab&apos;s own, before debt (NOI less leasing costs and capital), discounted to {fmtDate(w.asOf)}. The exit cap rate and the period are the asset&apos;s business plan&apos;s; the discount rate starts at that exit cap rate plus the plan&apos;s rent growth. Changing a rate here does not change the plan.{isFinite(b.planIrrPct) ? ` For comparison, the plan's own return before debt is ${pct(b.planIrrPct)} (Cash Flow tab).` : ""}</p>
        <Fit>
          <thead><tr><TH left>Year</TH><TH className="hidden sm:table-cell">NOI</TH><TH>Cash flow</TH><TH>Discounted</TH></tr></thead>
          <tbody>
            {m.rows.map((r) => (
              <tr key={r.year} data-testid="vm-dcf-row"><TD left>{r.year}{r.share < 1 ? <span className="block text-gray-500">{r.monthsLeft} months left</span> : null}</TD><TD className="hidden sm:table-cell">{usd(r.noi)}</TD><TD>{usd(r.cashFlow)}</TD><TD>{usd(r.pv)}</TD></tr>
            ))}
            <tr data-testid="vm-dcf-sale"><TD left>Sale, end of year {b.hold}<span className="block text-gray-500">{usd(m.sale.noi)} ÷ {pct(m.sale.capPct)}, less {pct(b.sellingCostsPct, 1)} costs</span></TD><TD className="hidden sm:table-cell" /><TD>{usd(m.sale.net)}</TD><TD>{usd(m.sale.pv)}</TD></tr>
            {m.undrawn > 0 && <tr data-testid="vm-dcf-undrawn"><TD left>Capital budget not yet drawn</TD><TD className="hidden sm:table-cell" /><TD /><TD>{usd(-m.undrawn)}</TD></tr>}
            <tr data-testid="vm-dcf-total"><TD left bold>Value</TD><TD className="hidden sm:table-cell" /><TD /><TD bold>{usd(m.gross)}</TD></tr>
          </tbody>
        </Fit>
        {buyers}
        <p className="px-4 py-2 text-xs text-gray-500" data-testid="vm-dcf-share"><b className="font-semibold text-gray-900" data-testid="vm-share-bold">{pct(m.salePct, 0)} of the value is the sale.</b></p>
      </>
    );
  }
  if (m.id === "dcf10") {
    return (
      <>
        <p className="px-4 pb-3 text-xs text-gray-500">Ten years of cash flow before debt from {fmtDate(w.asOf)}, then a sale. The years the business plan holds are the Cash Flow tab&apos;s own; the shaded years carry the same underwriting on past the plan&apos;s sale date (leases roll to market rent, rents grow, vacancy and costs as the plan has them, and no capital projects beyond the plan&apos;s). The discount rate is the one DCF (Remaining Hold) uses; the cap rate at year 10 starts at the plan&apos;s exit cap rate.</p>
        <Fit>
          <thead><tr><TH left>Plan year</TH><TH className="hidden sm:table-cell">NOI</TH><TH>Cash flow</TH><TH>Discounted</TH></tr></thead>
          <tbody>
            {m.rows.map((r) => (
              <tr key={r.year} data-testid="vm-dcf10-row" data-past={r.inPlan ? undefined : "1"} className={r.inPlan ? "" : "bg-gray-50"}><TD left>{r.year}{r.share < 1 - 1e-9 ? <span className="block text-gray-500">{r.months} months</span> : null}</TD><TD className="hidden sm:table-cell">{usd(r.noi)}</TD><TD>{usd(r.cashFlow)}</TD><TD>{usd(r.pv)}</TD></tr>
            ))}
            <tr data-testid="vm-dcf10-sale"><TD left>Sale, end of year 10<span className="block text-gray-500">{usd(m.sale.noi)} ÷ {pct(m.sale.capPct)}, less {pct(b.sellingCostsPct, 1)} costs</span></TD><TD className="hidden sm:table-cell" /><TD>{usd(m.sale.net)}</TD><TD>{usd(m.sale.pv)}</TD></tr>
            {m.undrawn > 0 && <tr data-testid="vm-dcf10-undrawn"><TD left>Capital budget not yet drawn</TD><TD className="hidden sm:table-cell" /><TD /><TD>{usd(-m.undrawn)}</TD></tr>}
            <tr data-testid="vm-dcf10-total"><TD left bold>Value</TD><TD className="hidden sm:table-cell" /><TD /><TD bold>{usd(m.gross)}</TD></tr>
          </tbody>
        </Fit>
        {buyers}
        <p className="px-4 py-2 text-xs text-gray-500" data-testid="vm-dcf10-share"><b className="font-semibold text-gray-900" data-testid="vm-share-bold">{pct(m.salePct, 0)} of the value is the sale</b>{w.byId.dcf.available ? `, against ${pct(w.byId.dcf.salePct, 0)} for DCF (Remaining Hold)` : ""}. Shaded years are past the business plan&apos;s sale date; the sale is priced on the NOI of the 12 months after year 10.</p>
      </>
    );
  }
  if (m.id === "initial") {
    return (
      <>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-4 pb-3 sm:grid-cols-2">
          <Fact k={`Plan NOI, year ${m.planYear}`} v={usd(m.noi)} />
          <Fact k="Value on the plan's NOI" v={usd(m.gross)} />
          {m.actualMonths > 0 && <Fact k={`Actual NOI${m.actualMonths < 12 ? ` (${m.actualMonths} months, annualized)` : " (last 12 months)"}`} v={usd(m.actualNoi)} />}
          {m.actualMonths > 0 && <Fact k="Value on actual NOI" v={<span data-testid="vm-on-actual">{usd(m.onActual)}</span>} />}
        </dl>
        {buyers}
        <p className="px-4 pb-3 text-xs text-gray-500">One year of NOI ÷ the yield. The plan&apos;s NOI is the forward NOI this screen&apos;s implied cap rate uses, so at that cap rate this method gives the value carried.{m.actualMonths > 0 ? " The value on actual NOI is what the income really produced supports; the gap between the two is how much of the value rests on the plan." : " No actual NOI is entered for this asset yet (Asset Business Plan)."}</p>
      </>
    );
  }
  const t = m.totals;
  return (
    <>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-4 pb-2 sm:grid-cols-2">
        <Fact k="Passing rent" v={`$${fmt(t.passingPSF, 2)}/SF`} />
        <Fact k="Market rent" v={`$${fmt(t.marketPSF, 2)}/SF`} />
        <Fact k="Owner's costs and vacancy" v={`${pct(s.costPct, 1)} of rent`} />
        <Fact k="Average term left" v={`${fmt(t.termYears, 1)} years`} />
      </dl>
      <p className="px-4 pb-3 text-xs text-gray-500">
        {m.id === "term"
          ? "Each lease: its net passing rent for the years it has left, at the term yield; then net market rent for ever, at the reversion yield, put back to the date."
          : "Each lease: the rent that is there now and after the lease ends, for ever, at the hardcore yield; plus the uplift to market rent from the lease end, at the top slice yield. Where a unit is let above market, the overage counts for the lease term only."}
        {" "}Rents and lease ends are the rent roll&apos;s on {fmtDate(w.asOf)}; market rent is the asset&apos;s. A lease that has ended and holds over reverts at once; a vacant unit earns market rent after its downtime.
      </p>
      <Lines m={m} kind={m.id} />
      {buyers}
      <p className="px-4 py-2 text-xs text-gray-500" data-testid="vm-yields">On this value: initial yield {pct(m.yields.initialPct, 1)} · reversionary yield {pct(m.yields.reversionaryPct, 1)} · equivalent yield {pct(m.yields.equivalentPct, 1)}.</p>
    </>
  );
}

function Range({ range, label }) {
  if (!range) return null;
  const isMid = (i, j) => i === range.mid[0] && j === range.mid[1];
  return (
    <div className="border-t border-gray-100" data-testid="vm-range">
      <h4 className="px-4 py-2.5 text-sm font-semibold text-gray-900">If the rates move <span className="font-normal text-gray-500">· {label}</span></h4>
      <Fit>
        <thead><tr>{range.rowField && <TH left>{range.rowField.label}</TH>}{range.cols.map((c, j) => <TH key={j}>{j === 0 ? `${range.colField.label} ` : ""}{pct(c)}</TH>)}</tr></thead>
        <tbody>
          {range.rows.map((r, i) => (
            <tr key={i}>{range.rowField && <TD left>{pct(r.rate)}</TD>}{r.values.map((v, j) => <TD key={j} bold={isMid(i, j)} className={isMid(i, j) ? "bg-blue-50" : ""}>{moneyShort(v)}</TD>)}</tr>
          ))}
        </tbody>
      </Fit>
    </div>
  );
}

// deals: the portfolio's assets; assets: their valuations held on the quarter
// shown (lib/valuations.js); asOf: that quarter end; marks: { [dealId]: { [quarterEnd]: mark } }.
export default function ValueByMethod({ deals, assets, asOf, marks = {}, onAssetMarks, onDealInputs = null, pick = null, onPick, email = "", onExport = null, market = null }) {
  const asset = assets.find((a) => a.id === pick) ?? assets[0] ?? null;
  const deal = asset ? deals.find((d) => d.id === asset.id) : null;
  const row = asset?.byQuarter.get(asOf) ?? null;
  const w = useMemo(() => (deal && row ? workedValues(deal, asset, { asOf, row }) : null), [deal, asset, asOf, row]);
  // A method opened to look at without making it the asset's method; it is forgotten when the asset or the quarter changes.
  const [viewed, setViewed] = useState(null);
  const viewKey = `${asset?.id}|${asOf}`;
  const view = viewed?.key === viewKey ? viewed.id : null;
  const setView = (id) => setViewed({ key: viewKey, id });
  if (!w) return null;

  const s = w.settings, chosen = w.chosen;
  const shown = w.byId[view] ?? chosen;
  const canEdit = typeof onDealInputs === "function";
  const save = (key, value) => onDealInputs?.(deal.id, (inp) => withSetting(inp, key, value, w.defaults));
  const changed = SETTING_KEYS.some((k) => s[k] !== w.defaults[k]);
  const assetMarks = marks[asset.id] ?? {};
  const latest = asset.rows.at(-1)?.quarterEnd === asOf;
  const u = usableQuarter(asset, assetMarks);
  const qLabel = quarterLabel(asOf);
  const used = latest && u.ok && u.usedMethod ? assetMarks[asOf] : null;
  const setMark = (mark) => { const next = { ...assetMarks }; if (mark && Object.keys(mark).length) next[asOf] = mark; else delete next[asOf]; onAssetMarks(asset.id, next); };
  const use = () => {
    if (!chosen.available) return;
    if (!window.confirm(`Use ${usd(Math.round(chosen.value))} (${methodWords(chosen.id)}) as ${asset.name}'s value for ${qLabel}?\n\n${qLabel}'s NAV and returns will follow it. You can take it off again at any time. Appraisals are not changed.`)) return;
    setMark(markFromWorked(assetMarks[asOf], chosen, { by: email, at: new Date().toISOString(), asOf }));
  };

  return (
    <section className="rounded-xl border border-gray-200 bg-white" data-testid="value-by-method">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Value by method</h3>
          <p className="text-xs text-gray-500">A value worked out by the app, beside the value the asset carries. As of {fmtDate(asOf)} ({qLabel}).</p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <select data-view value={asset.id} onChange={(e) => onPick?.(e.target.value)} aria-label="Asset" data-testid="vm-asset" className="h-10 max-w-full rounded-md border border-gray-300 bg-white px-2 text-sm">
            {assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {onExport && <button type="button" onClick={() => onExport(asset.id)} data-testid="vm-export" title="Every asset's value by each method, and this asset's working" className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 hover:bg-gray-50">Export Excel</button>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 pt-3">
        <div className="rounded-lg border border-gray-200 px-3 py-2">
          <div className="text-xs text-gray-500">Value carried</div>
          <div className="text-xl font-semibold tabular-nums text-gray-900" data-testid="vm-carried">{moneyShort(row.value)}</div>
          <div className="text-xs text-gray-500">{row.heldAtCost ? "Cost (first 6 months)" : BASIS_WORD[row.basis]}{row.mark?.method ? `: ${methodWords(row.mark.method)}` : ""}</div>
        </div>
        <div className="rounded-lg border border-gray-200 px-3 py-2">
          <div className="text-xs text-gray-500">Worked value</div>
          <div className="text-xl font-semibold tabular-nums text-gray-900" data-testid="vm-worked">{chosen.available ? moneyShort(chosen.value) : "—"}</div>
          <div className="text-xs text-gray-500">{chosen.label}</div>
        </div>
      </div>

      <div className="mt-3 border-t border-gray-100" role="radiogroup" aria-label="Method">
        {w.methods.map((m) => {
          const on = m.id === s.method, open = m.id === shown.id;
          return (
            <button key={m.id} type="button" role="radio" aria-checked={on} data-testid={`vm-method-${m.id}`} onClick={() => { if (canEdit && !on) save("method", m.id); setView(m.id); }}
              className={`flex w-full items-center gap-3 border-t border-gray-100 px-4 py-2.5 text-left first:border-t-0 ${open ? "bg-blue-50/60" : "hover:bg-gray-50"}`}>
              <span className={`h-4 w-4 flex-none rounded-full bg-white ${on ? "border-[5px] border-blue-600" : "border-2 border-gray-300"}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900">{m.label}</span>
                <span className="block text-xs text-gray-500">{m.note}</span>
              </span>
              <span className="text-right tabular-nums">
                <span className="block text-sm font-semibold text-gray-900" data-testid={`vm-value-${m.id}`}>{m.available ? usd(Math.round(m.value)) : "Not available"}</span>
                {m.available && <span className="block text-xs text-gray-500">${fmt(m.psf)}/SF{isFinite(m.vsCarriedPct) ? <> · <span className={vsTone(m.vsCarriedPct)}>{vs(m.vsCarriedPct)}</span></> : null}</span>}
                {m.id === "initial" && isFinite(m.onActual) && <span className="block text-xs text-gray-500">{usd(Math.round(m.onActual))} on actual NOI</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="px-4 py-2 text-xs text-gray-500">The dot marks this asset&apos;s method. The percentage is against the value carried. {canEdit ? "Tap a method to make it the asset's and see its working." : "Tap a method to see its working."}</p>

      <div className="border-t border-gray-100" data-testid="vm-working">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3">
          <h4 className="text-sm font-semibold text-gray-900">{shown.label}: the working</h4>
          {shown.available && <span className="text-sm font-semibold tabular-nums text-gray-900" data-testid="vm-working-value">{usd(Math.round(shown.value))}</span>}
        </div>
        <div className="grid grid-cols-2 gap-3 px-4 py-3">
          {RATE_FIELDS[shown.id].map((f) => <RateInput key={`${asset.id}-${f.key}`} label={f.label} value={s[f.key]} start={w.defaults[f.key]} disabled={!canEdit} onSave={(v) => save(f.key, v)} testid={`vm-rate-${f.key}`} />)}
        </div>
        <Working w={w} m={shown} />
        {/* 1.2.20: the plan's exit cap rate against the data service's market cap rate */}
        <div className="px-4 pb-2"><ExitCapNote market={market} inputs={deal.inputs} testId="vm-exit-cap" /></div>
        {/* 1.2.18: the profit split, beside the sale share of the two DCF workings. */}
        <ProfitSplit inputs={deal.inputs} testId="vm-profit-split" className="border-t border-gray-100 px-4 py-3" />
        <details className="border-t border-gray-100 px-4 py-2 text-xs text-gray-600">
          <summary className="cursor-pointer font-medium text-blue-700" data-testid="vm-more">More settings</summary>
          <div className="grid grid-cols-2 gap-3 py-2">
            <RateInput label="Owner's costs and vacancy" value={s.costPct} start={w.defaults.costPct} disabled={!canEdit} onSave={(v) => save("costPct", v)} testid="vm-rate-costPct" />
            <RateInput label="Buyer's costs" value={s.buyersCostsPct} start={w.defaults.buyersCostsPct} disabled={!canEdit} onSave={(v) => save("buyersCostsPct", v)} testid="vm-rate-buyersCostsPct" />
          </div>
          <p className="pb-1 text-gray-500">Owner&apos;s costs and vacancy is the share of gross rent that does not reach NOI in the plan&apos;s last year; the two rent-roll methods take it off each rent. Buyer&apos;s costs is zero unless you value net of a purchaser&apos;s costs; it then comes off every method.</p>
          {canEdit && changed && <button type="button" onClick={() => onDealInputs(deal.id, (inp) => { const next = { ...inp }; const keep = inp.valueMethod?.method; if (keep) next.valueMethod = { method: keep }; else delete next.valueMethod; return next; })} className="pb-1 font-medium text-blue-700 hover:underline" data-testid="vm-reset">Put every rate back to where it starts</button>}
        </details>
      </div>

      {shown.id === chosen.id && w.range && <Range range={w.range} label={chosen.label} />}

      <div className="border-t border-gray-100 px-4 py-3" data-testid="vm-use">
        <h4 className="text-sm font-semibold text-gray-900">Use it as the quarter&apos;s value</h4>
        {!latest ? (
          <p className="mt-1 text-sm text-gray-600" data-testid="vm-use-why">A worked value can be used for the latest quarter only. Choose it in &quot;As of&quot; at the top of this screen.</p>
        ) : !u.ok ? (
          <p className="mt-1 text-sm text-gray-600" data-testid="vm-use-why">{u.why}</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-600">Q1 and Q3 are the firm&apos;s own value: the last value rolled forward, unless one is entered. You can use the worked value instead, one quarter at a time.</p>
            <dl className="mt-2 space-y-1.5">
              <Fact k={`${qLabel} now (${used ? `${methodWords(used.method)}, used ${fmtDate(String(used.methodAt ?? "").slice(0, 10))}${used.methodBy ? ` by ${used.methodBy}` : ""}` : (BASIS_WORD[row.basis] ?? "").toLowerCase()})`} v={<span data-testid="vm-use-now">{usd(row.value)}</span>} />
              <Fact k={`${qLabel} if used (${methodWords(chosen.id)})`} v={<span data-testid="vm-use-then">{chosen.available ? usd(Math.round(chosen.value)) : "—"}</span>} />
            </dl>
            {used && <p className="mt-2 text-xs text-gray-500" data-testid="vm-used-note">Rates used: {ratesText({ id: used.method, rates: used.methodRates })}.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" data-edit onClick={use} disabled={!chosen.available || (used && Math.round(chosen.value) === used.value && used.method === chosen.id)} data-testid="vm-use-btn" className="h-10 flex-1 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">{used ? `Update ${qLabel}` : `Use for ${qLabel}`}</button>
              {used && <button type="button" onClick={() => setMark(clearUsedMark(assetMarks[asOf]))} data-testid="vm-unuse-btn" className="h-10 rounded-md border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50">{used.methodWas?.value > 0 ? `Back to ${usd(used.methodWas.value)}, entered before` : "Back to the roll-forward"}</button>}
            </div>
            {u.entered && <p className="mt-2 text-xs text-amber-700" data-testid="vm-entered-note">A value was entered by hand for {qLabel}. Using the worked value replaces it; you can put it back afterwards.</p>}
          </>
        )}
        <p className="mt-2 text-xs text-gray-500">Never automatic, and never over an appraisal: Q2 and Q4 stay the independent appraisal. Until you press the button, the value carried, NAV and returns are exactly as they were.</p>
      </div>
    </section>
  );
}
