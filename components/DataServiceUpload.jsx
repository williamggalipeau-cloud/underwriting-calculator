"use client";

// 1.2.14 (user, 12/1; mockup docs/mockups/service_1214_*): upload from a data
// service, on Market Data. The person chooses files as they came from the
// service; the app works out what each is, lists what it holds, pairs the
// firm's submarkets with the service's markets (suggested by name, confirmed
// once, remembered) and keeps the matched markets' figures in the firm's own
// data. Green Street first (lib/dataService.js).
import { useEffect, useState } from "react";
import HowThisWorks from "@/components/HowThisWorks";
import { usDate } from "@/lib/format";
import { describeFile, importServiceFile, pruneMapping, readServiceFile, removeServiceFile, serviceSummary, suggestMatches } from "@/lib/dataService";
import { sampleGivesWay } from "@/lib/sampleDataService";
import { NOT_SET_UP, extendServices, listServiceFiles, loadServiceFiles, removeServiceFiles, saveServiceFile, withoutServices } from "@/lib/serviceStore";
import { todayLocalISO } from "@/lib/today";

const Chip = ({ tone = "gray", children }) => <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone === "green" ? "bg-emerald-50 text-emerald-700" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-600"}`}>{children}</span>;

export default function DataServiceUpload({ market, setMarket, canEdit = false, email = "", workspaceId = null, isOwner = false }) {
  const [queue, setQueue] = useState([]); // files chosen and not yet dealt with
  const [cur, setCur] = useState(null); // { parsed, items, ticked, matches }
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const sum = serviceSummary(market);
  const subs = market.submarkets ?? [];
  // 1.2.20: the files kept whole, every market (public.service_files). null until looked up; { setUp: false } when the
  // database script has not been run yet.
  const [whole, setWhole] = useState(null);
  const [wholeBusy, setWholeBusy] = useState(false);
  const refreshWhole = async () => {
    if (!workspaceId) { setWhole(null); return; }
    const r = await listServiceFiles(workspaceId);
    setWhole(r.ok ? { setUp: true, files: r.files } : { setUp: r.reason !== NOT_SET_UP, files: [], error: r.reason !== NOT_SET_UP ? r.reason : "" });
  };
  useEffect(() => { refreshWhole(); }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps
  const wholeNames = new Set((whole?.files ?? []).map((f) => f.name));
  // A submarket matched to a market after the upload: the figures come from the files held, with no second upload.
  async function matchLater(submarketId, name) {
    if (!workspaceId) return;
    setWholeBusy(true); setMsg(null);
    try {
      const r = await loadServiceFiles(workspaceId);
      if (!r.ok) { setMsg(r.reason === NOT_SET_UP ? "Every market is kept once the database script supabase/release_1_2_20.sql has been run. Until then, upload the file again to bring a new market in." : `The files held could not be read: ${r.reason}`); return; }
      setMarket((m) => extendServices(m, r.files, { ...serviceSummary(m).mapping, [submarketId]: name }));
      setMsg(name ? `Matched to ${name}: its figures were brought in from the ${r.files.length} file${r.files.length === 1 ? "" : "s"} held.` : "Match taken off.");
    } finally { setWholeBusy(false); }
  }
  async function removeService(service) {
    const files = sum.files.filter((f) => (f.service || "Data service") === service).map((f) => f.name);
    const extra = (whole?.files ?? []).filter((f) => (f.service || "Data service") === service).map((f) => f.name);
    const names = [...new Set([...files, ...extra])];
    if (!window.confirm(`Remove everything from ${service}? ${names.length} file${names.length === 1 ? "" : "s"}, every figure brought in from ${names.length === 1 ? "it" : "them"} and the matches to its markets will go. Your own history and comps are not touched.`)) return;
    setWholeBusy(true);
    try {
      setMarket((m) => { let next = m; for (const n of files) next = removeServiceFile(next, n); return serviceSummary(next).files.length ? pruneMapping(next) : withoutServices(next); });
      if (workspaceId && whole?.setUp) { const r = await removeServiceFiles(workspaceId, names); if (!r.ok) setMsg(`The figures were taken out of your firm's data, but the files held could not be removed: ${r.reason}`); else setMsg(`Removed everything from ${service}.`); }
      else setMsg(`Removed everything from ${service}.`);
      await refreshWhole();
    } finally { setWholeBusy(false); }
  }
  const allMarkets = [...new Set((whole?.files ?? []).flatMap((f) => f.marketNames ?? []))];

  async function open(files) {
    const [file, ...rest] = files;
    setQueue(rest);
    if (!file) { setCur(null); return; }
    setBusy(true); setMsg(null);
    try {
      const parsed = await readServiceFile(await file.arrayBuffer(), file.name, { today: todayLocalISO() });
      if (!parsed.kind) { setMsg(`"${file.name}" is not a file Baywise recognises. It reads Green Street's Standardized Downloads and its sales comps, rent comps and grades downloads. For another service, send a sample of its export and a reader is added.`); setBusy(false); return open(rest); }
      const items = describeFile(parsed);
      setCur({ parsed, items, ticked: new Set(items.filter((i) => i.kind !== "other").map((i) => i.id)), matches: suggestMatches(subs, parsed.markets, sum.mapping) });
    } catch (e) { setMsg(`"${file.name}" could not be read: ${e.message}`); setBusy(false); return open(rest); }
    setBusy(false);
  }
  function bringIn() {
    const { parsed, ticked, matches } = cur;
    // 1.2.20: the made-up sample service gives way to a real one, so no made-up figure sits beside a real one.
    const base = sampleGivesWay(market, parsed);
    const next = importServiceFile(base, parsed, matches, { by: email, at: todayLocalISO(), pick: ticked });
    setMarket(() => next);
    const held = next.services.files.find((f) => f.name === parsed.fileName)?.held ?? {};
    setMsg(Object.keys(held).length ? `Brought in ${parsed.fileName}: ${Object.keys(held).length} kinds of figure for your matched markets.` : `Nothing in ${parsed.fileName} is for a market you have matched. Match a submarket to one of its markets and upload it again.`);
    open(queue);
    // 1.2.20: the whole file is kept too, every market, so a new market needs no second upload.
    if (workspaceId) saveServiceFile(workspaceId, parsed).then((r) => { if (!r.ok && r.reason !== NOT_SET_UP) setMsg(`${parsed.fileName} was brought in for your matched markets, but could not be kept whole: ${r.reason}`); refreshWhole(); });
  }
  const matched = cur ? subs.filter((sm) => cur.matches[sm.id]).length : 0;

  return (
    <section className="space-y-2" data-testid="data-service">
      <div>
        <h3 className="text-sm font-semibold">Upload from a data service</h3>
        <p className="text-xs text-gray-500">Choose files as they came from the service. Baywise works out what each is. Licensed figures are saved with your firm&apos;s data only.</p>
        <HowThisWorks tab="dataservice" />
      </div>
      {canEdit && !cur && (
        <label className="upload-btn inline-block cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium">
          {busy ? "Reading…" : "Upload data service files"}
          <input type="file" accept=".xlsx" multiple className="hidden" data-testid="service-file" disabled={busy} onChange={(e) => { const fs = [...e.target.files]; e.target.value = ""; open(fs); }} />
        </label>
      )}
      {msg && <p role="status" className="text-xs text-gray-700" data-testid="service-msg">{msg}</p>}
      {cur && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3" data-testid="service-panel">
          <div className="text-xs text-gray-500">{cur.parsed.fileName}</div>
          <div className="text-sm font-semibold" data-testid="service-what">{cur.parsed.service} · as of {usDate(cur.parsed.asOf)}{cur.parsed.asOfAssumed ? " (today: the file gives no date)" : ""}</div>
          <div className="mt-2 divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white">
            {cur.items.map((it) => (
              <label key={it.id} className="flex items-start gap-2 px-3 py-2 text-sm" data-testid="service-item">
                <input type="checkbox" className="mt-1" disabled={it.kind === "other"} checked={cur.ticked.has(it.id)} onChange={(e) => setCur((c) => { const t = new Set(c.ticked); if (e.target.checked) t.add(it.id); else t.delete(it.id); return { ...c, ticked: t }; })} />
                <span className="min-w-0 flex-1"><span className="font-medium">{it.label}</span><span className="block text-xs text-gray-500">{it.detail}</span></span>
                {it.kind === "history" && <Chip tone="green">{it.years} years</Chip>}
                {it.kind === "other" && <Chip>Not brought in</Chip>}
              </label>
            ))}
          </div>
          <div className="mt-3 text-sm font-semibold">Match your markets</div>
          {subs.length === 0 ? <p className="text-xs text-gray-600">Add your submarkets above first: a file&apos;s figures are kept for the markets you match.</p> : (
            <div className="mt-1 divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white text-xs">
              <div className="hidden bg-gray-50 px-2 py-1.5 font-medium text-gray-500 sm:flex sm:justify-between"><span>Your submarket</span><span>{cur.parsed.service} market</span></div>
              {/* On a phone the choice sits under the submarket's name, so it is on screen without swiping. */}
              {subs.map((sm) => (
                <div key={sm.id} className="flex flex-col gap-1 px-2 py-1.5 sm:flex-row sm:items-center sm:justify-between" data-testid="service-match">
                  <span>{sm.name}</span>
                  {!cur.matches[sm.id] && sum.mapping[sm.id] && !cur.parsed.markets.includes(sum.mapping[sm.id]) ? <span className="text-gray-500" data-testid="service-kept-match">{sum.mapping[sm.id]} (not in this file; the match is kept)</span> : <select aria-label={`Market for ${sm.name}`} className="w-full max-w-[16rem] rounded border border-gray-200 px-1.5 py-1 sm:w-auto" value={cur.matches[sm.id] ?? ""} onChange={(e) => setCur((c) => ({ ...c, matches: { ...c.matches, [sm.id]: e.target.value } }))}>
                    <option value="">Not matched</option>{cur.parsed.markets.filter((m) => !/average/i.test(m)).map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>}
                </div>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs text-gray-600" data-testid="service-matched">{matched} of {subs.length} matched to a market in this file, by name or by you. Figures are kept for matched markets only.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50" disabled={!cur.ticked.size} onClick={bringIn} data-testid="service-import">Bring in the ticked items</button>
            <button type="button" className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium" onClick={() => open(queue)}>Skip this file</button>
            {queue.length > 0 && <span className="self-center text-xs text-gray-500">{queue.length} more file{queue.length === 1 ? "" : "s"} waiting</span>}
          </div>
        </div>
      )}
      {sum.files.length > 0 && (
        <div className="rounded-xl border border-gray-200" data-testid="service-held">
          <div className="border-b border-gray-200 px-3 py-2 text-sm font-semibold">Held from data services</div>
          {sum.files.map((f) => (
            <div key={f.name} className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 px-3 py-2 text-xs last:border-b-0" data-testid="service-held-file">
              <div className="min-w-0"><div className="font-medium text-gray-900">{f.name}</div><div className="text-gray-500">{f.service} · as of {usDate(f.asOf)} · brought in {usDate(f.at)}{f.by ? ` by ${f.by}` : ""}</div></div>
              <div className="flex items-center gap-3">
                {whole?.setUp && <span className={wholeNames.has(f.name) ? "text-emerald-700" : "text-gray-500"} data-testid="service-whole-file">{wholeNames.has(f.name) ? "Every market kept" : "Matched markets only"}</span>}
                {canEdit && <button type="button" className="text-red-600 underline" onClick={() => { if (window.confirm(`Remove the figures brought in from ${f.name}?`)) { setMarket((m) => removeServiceFile(m, f.name)); if (workspaceId && whole?.setUp && isOwner) removeServiceFiles(workspaceId, [f.name]).then(refreshWhole); } }}>Remove</button>}
              </div>
            </div>
          ))}
          <div className="rounded-b-xl bg-gray-50 px-3 py-2 text-xs text-gray-600" data-testid="service-held-what">
            {[...sum.series.map((s) => `${s.label} (${s.markets} market${s.markets === 1 ? "" : "s"})`), ...sum.tables.map((t) => `${t.label} (${t.rows.toLocaleString("en-US")}${t.of && t.of !== t.rows ? ` of ${t.of.toLocaleString("en-US")}` : ""} rows)`)].join(" · ") || "Nothing kept yet: no market matched."}
            <span className="block">Cap rates, rent growth and supply and demand feed the Return Stress Testing odds. Comps, grades and local cap rates show beside your own figures.</span>
          </div>
        </div>
      )}
      {/* 1.2.20: every market kept, matches after the upload, and removing a service's data. */}
      {workspaceId && whole && !whole.setUp && sum.files.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="service-not-set-up">Figures are kept for your matched markets only. To keep every market, so a new market needs no second upload, the database script <span className="font-mono">supabase/release_1_2_20.sql</span> has to be run once.</p>
      )}
      {whole?.setUp && whole.files.length > 0 && (
        <div className="rounded-xl border border-gray-200" data-testid="service-matches">
          <div className="border-b border-gray-200 px-3 py-2 text-sm font-semibold">Your submarkets and the service&apos;s markets</div>
          <p className="px-3 pt-2 text-xs text-gray-600" data-testid="service-whole">{whole.files.length} file{whole.files.length === 1 ? "" : "s"} kept whole, every market. Match a submarket here at any time: its figures are brought in from what is held.</p>
          {subs.map((sm) => {
            const now = sum.mapping[sm.id] ?? "", hint = now ? "" : suggestMatches([sm], allMarkets, {})[sm.id];
            return (
              <div key={sm.id} className="flex flex-col gap-1 border-t border-gray-100 px-3 py-1.5 text-xs first:border-t-0 sm:flex-row sm:items-center sm:justify-between" data-testid="service-match-later">
                <span className="font-medium text-gray-900">{sm.name}</span>
                <span className="flex flex-wrap items-center gap-2">
                  {hint && canEdit && <button type="button" disabled={wholeBusy} onClick={() => matchLater(sm.id, hint)} className="rounded-md border border-blue-600 bg-blue-600 px-2 py-1 font-medium text-white disabled:opacity-50" data-testid="service-match-yes">Yes, use {hint}</button>}
                  <select aria-label={`Market for ${sm.name}`} value={allMarkets.find((m) => m === now) ?? (now ? now : "")} disabled={!canEdit || wholeBusy} onChange={(e) => matchLater(sm.id, e.target.value)} className="h-9 max-w-[15rem] rounded-md border border-gray-300 bg-white px-2">
                    <option value="">Not matched</option>
                    {now && !allMarkets.includes(now) && <option value={now}>{now}</option>}
                    {allMarkets.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </span>
              </div>
            );
          })}
        </div>
      )}
      {isOwner && [...new Set([...sum.files.map((f) => f.service || "Data service"), ...(whole?.files ?? []).map((f) => f.service || "Data service")])].map((service) => (
        <div key={service} className="rounded-xl border border-gray-200 px-3 py-2 text-xs" data-testid="service-remove">
          <p className="text-gray-700">Remove this service&apos;s data: every file, figure and match from <span className="font-semibold">{service}</span>. Your own history and comps are not touched.</p>
          <button type="button" disabled={wholeBusy} onClick={() => removeService(service)} className="mt-2 h-9 rounded-lg border border-red-300 bg-white px-3 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50" data-testid="service-remove-button">Remove {service}…</button>
        </div>
      ))}
    </section>
  );
}
