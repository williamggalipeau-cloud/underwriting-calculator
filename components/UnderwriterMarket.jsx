"use client";
// 1.2.20 (user, 12/1: "If a deal is added to the aquisition pipelline in a new
// submarket the app should load the corresponding market data"; mockup
// docs/mockups/dataservice_1220_B): a pipeline deal's submarket and zip code on
// the Underwriter. A submarket new to the firm is added to Market Data and the
// data service's market for it is suggested; nothing is used until a person
// says yes. Then the Market view Asset Summary has (1.2.17) shows here.
import { useEffect, useMemo, useState } from "react";
import { ServiceMarketView } from "@/components/ServiceComps";
import { servicesOf, suggestMatches } from "@/lib/dataService";
import { NOT_SET_UP, ensureSubmarket, listServiceFiles, matchFromHeld } from "@/lib/serviceStore";
import { zip5 } from "@/lib/serviceComps";

const NEW = "__new__";

export default function UnderwriterMarket({ market, setMarket, deal, onInputs, row = null, onRowChange = null, canEdit = false, workspaceId = null }) {
  const inp = deal?.inputs ?? {};
  const subs = useMemo(() => market?.submarkets ?? [], [market]);
  const sm = subs.find((s) => s.id === inp.submarketId) ?? null;
  const sv = servicesOf(market), matchedTo = sm ? sv.mapping?.[sm.id] ?? "" : "";
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState("");
  const [held, setHeld] = useState(null); // { setUp, markets, service }
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    let live = true;
    if (!workspaceId) { setHeld(null); return undefined; }
    listServiceFiles(workspaceId).then((r) => { if (live) setHeld(r.ok ? { setUp: true, markets: [...new Set(r.files.flatMap((f) => f.marketNames ?? []))].sort(), service: r.files[0]?.service ?? "" } : { setUp: r.reason !== NOT_SET_UP, markets: [], service: "" }); });
    return () => { live = false; };
  }, [workspaceId]);
  const hint = sm && !matchedTo && held?.markets.length ? suggestMatches([sm], held.markets, {})[sm.id] : "";
  const service = held?.service || sv.files[0]?.service || "your data service";

  const pick = (id) => {
    if (id === NEW) { setTyping(true); return; }
    onInputs((i) => ({ ...i, submarketId: id || undefined }));
    if (onRowChange) onRowChange({ market: subs.find((s) => s.id === id)?.name ?? row?.market ?? "" });
  };
  const add = () => {
    const metro = [row?.city, row?.state].filter(Boolean).join(", ");
    const r = ensureSubmarket(market, name, { metro });
    if (!r.submarket) return;
    if (r.added) setMarket(() => r.market);
    onInputs((i) => ({ ...i, submarketId: r.submarket.id }));
    if (onRowChange) onRowChange({ market: r.submarket.name });
    setTyping(false); setName("");
  };
  const use = async (marketName) => {
    if (!sm || !workspaceId) return;
    setBusy(true); setMsg("");
    try {
      const r = await matchFromHeld(workspaceId, market, sm.id, marketName);
      if (!r.ok) { setMsg(r.reason === NOT_SET_UP ? "Every market is kept once the database script supabase/release_1_2_20.sql has been run. Until then, upload the service's file again on Market Data to bring this market in." : `The files held could not be read: ${r.reason}`); return; }
      setMarket(() => r.market);
      setMsg(marketName ? `Using ${marketName}: its figures were brought in from the ${r.files} file${r.files === 1 ? "" : "s"} held.` : "Match taken off.");
      setChoosing(false);
    } finally { setBusy(false); }
  };
  const rows = sm ? [{ id: deal.id, name: inp.propertyName || row?.name || "This deal", place: { submarketId: sm.id, zip: inp.zip }, own: { exitCapPct: inp.exitCapRatePct, rentGrowthPct: inp.annualRentEscalationPct } }] : [];

  return (
    <section className="space-y-3" data-testid="uw-market">
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-gray-900">Market</h3>
        <p className="text-xs text-gray-500">The deal&apos;s submarket and zip code. They pick up the market history for the Return Stress Testing odds and the market view below.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-gray-600">Submarket
            {typing ? (
              <span className="mt-1 flex gap-2">
                <input aria-label="New submarket name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Submarket name" className="h-10 min-w-0 flex-1 rounded-md border border-gray-300 px-2 text-sm" data-testid="uw-submarket-new" />
                <button type="button" onClick={add} disabled={!name.trim()} className="h-10 rounded-md border border-blue-600 bg-blue-600 px-3 text-xs font-medium text-white disabled:opacity-50" data-testid="uw-submarket-add">Add</button>
                <button type="button" onClick={() => { setTyping(false); setName(""); }} className="h-10 rounded-md border border-gray-300 px-3 text-xs">Cancel</button>
              </span>
            ) : (
              <select aria-label="Submarket" value={sm?.id ?? ""} disabled={!canEdit} onChange={(e) => pick(e.target.value)} className="mt-1 block h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-sm" data-testid="uw-submarket">
                <option value="">Not set</option>
                {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {canEdit && <option value={NEW}>New submarket…</option>}
              </select>
            )}
          </label>
          <label className="block text-xs text-gray-600">Zip code
            <input aria-label="Zip code" inputMode="numeric" defaultValue={inp.zip ?? ""} key={`${deal.id}|${inp.zip ?? ""}`} disabled={!canEdit} onBlur={(e) => { const z = zip5(e.target.value); if (z !== (inp.zip ?? "")) onInputs((i) => ({ ...i, zip: z || undefined })); }} className="mt-1 block h-10 w-full rounded-md border border-gray-300 px-2 text-sm" data-testid="uw-zip" />
          </label>
        </div>
        {sm && matchedTo && !choosing && (
          <p className="mt-3 text-xs text-gray-600" data-testid="uw-matched">Matched to <span className="font-semibold text-gray-900">{matchedTo}</span> in {service}.{canEdit && held?.markets.length ? <> <button type="button" className="text-blue-700 underline" onClick={() => setChoosing(true)}>Change</button></> : null}</p>
        )}
        {sm && !matchedTo && hint && !choosing && (
          <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-900" data-testid="uw-suggest">
            <p>{sm.name} is not matched yet. Suggested: <span className="font-semibold">{hint}</span> in {service}.</p>
            {canEdit && <div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => use(hint)} className="h-9 rounded-md border border-blue-600 bg-blue-600 px-3 font-medium text-white disabled:opacity-50" data-testid="uw-suggest-yes">Yes, use {hint}</button><button type="button" onClick={() => setChoosing(true)} className="h-9 rounded-md border border-gray-300 bg-white px-3 font-medium text-gray-700">Choose another</button></div>}
          </div>
        )}
        {sm && !matchedTo && !hint && held?.setUp && held.markets.length > 0 && !choosing && canEdit && (
          <p className="mt-3 text-xs text-gray-600" data-testid="uw-nohint">No market in {service} matches {sm.name} by name. <button type="button" className="text-blue-700 underline" onClick={() => setChoosing(true)}>Choose one</button></p>
        )}
        {sm && choosing && (
          <label className="mt-3 block text-xs text-gray-600">Market in {service}
            <select aria-label="Data service market" defaultValue={matchedTo} disabled={busy} onChange={(e) => use(e.target.value)} className="mt-1 block h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-sm" data-testid="uw-choose">
              <option value="">Not matched</option>
              {(held?.markets ?? []).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
        {sm && held && !held.setUp && !matchedTo && sv.files.length > 0 && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="uw-not-set-up">Figures are kept for the markets matched at upload only. To bring a new market in without a second upload, the database script <span className="font-mono">supabase/release_1_2_20.sql</span> has to be run once.</p>
        )}
        {msg && <p role="status" className="mt-2 text-xs text-gray-700" data-testid="uw-market-msg">{msg}</p>}
      </div>
      <ServiceMarketView market={market} rows={rows} />
    </section>
  );
}
