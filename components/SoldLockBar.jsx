"use client";
// 1.2.7: the bar on every tab of a sold asset (user, 12/1). Read everything,
// change nothing; an administrator can unlock for 24 hours with a reason.
// The rules are lib/soldLock.js; this only shows them.
import { useState } from "react";
import { lockInfo, lockHistory, UNLOCK_HOURS } from "@/lib/soldLock";
import { usDate } from "@/lib/format";

const money = (v) => (v == null ? "" : `$${Math.round(v).toLocaleString("en-US")}`);
const when = (iso) => (String(iso).length > 10 ? `${usDate(String(iso).slice(0, 10))} ${new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : usDate(iso));
const btn = "rounded-lg border px-3 py-1.5 text-xs font-medium";

export default function SoldLockBar({ inputs, isAdmin = false, canEdit = true, onUnlock = null, onRelock = null, blocked = 0, nowISO = new Date().toISOString() }) {
  const info = lockInfo(inputs, nowISO);
  const [ask, setAsk] = useState(false);
  const [reason, setReason] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  if (!info.applies) return null;
  const history = lockHistory(inputs, nowISO);
  const name = inputs.propertyName || "This asset";
  const title = info.open
    ? `Unlocked until ${when(info.unlockedUntil)}`
    : info.sold ? `Sold ${usDate(info.soldDate)} · locked` : `${info.soldUnits.length} unit${info.soldUnits.length === 1 ? "" : "s"} sold · locked`;
  const text = info.open
    ? "Open for a correction after closing. It locks again by itself."
    : info.sold
      ? `Sold${info.buyer ? ` to ${info.buyer}` : ""}${info.price ? ` for ${money(info.price)}` : ""}. This asset is kept as it was at closing and cannot be changed. Every screen, report and export still works.`
      : "The units sold are kept as they were at closing and cannot be changed. The rest of the asset stays open.";
  return (
    <div className={`mb-4 rounded-lg border border-l-4 px-3 py-2 text-xs ${info.open ? "border-gray-200 border-l-gray-500 bg-gray-50 text-gray-900" : "border-amber-200 border-l-amber-600 bg-amber-50 text-amber-900"}`} data-testid="sold-lock" data-state={info.open ? "open" : "locked"}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><b className="block text-sm" data-testid="sold-lock-title"><span aria-hidden="true">{info.open ? "🔓" : "🔒"}</span> {title}</b><span>{text}</span></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setShowHistory((v) => !v)} className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="sold-lock-history-btn">{showHistory ? "Hide history" : "Lock history"}</button>
          {isAdmin && canEdit && !info.open && onUnlock && <button type="button" onClick={() => setAsk(true)} className={`${btn} border-gray-300 bg-white text-gray-700`} data-testid="sold-unlock">Unlock</button>}
          {isAdmin && canEdit && info.open && onRelock && <button type="button" onClick={onRelock} className={`${btn} border-blue-600 bg-blue-600 text-white`} data-testid="sold-relock">Lock now</button>}
        </div>
      </div>
      {blocked > 0 && !info.open && <p className="mt-1 font-semibold" role="status" data-testid="sold-lock-blocked">Nothing was changed: {info.sold ? "this asset is" : "the units sold are"} locked.</p>}
      {!isAdmin && !info.open && <p className="mt-1 text-gray-600">Only an administrator can unlock it for a correction.</p>}
      {ask && (
        <div className="mt-2 rounded-lg border border-gray-200 bg-white p-3 text-gray-900" data-testid="sold-unlock-form">
          <b className="block text-sm">Unlock {name}?</b>
          <p className="my-1 text-gray-600">For a correction after closing. Changes can move the portfolio&apos;s realized results. Say why; the reason is kept.</p>
          <input aria-label="Reason for unlocking" placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm" />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => { setAsk(false); setReason(""); }} className={`${btn} border-gray-300 bg-white`}>Cancel</button>
            <button type="button" disabled={!reason.trim()} onClick={() => { onUnlock(reason.trim()); setAsk(false); setReason(""); }} className={`${btn} border-blue-600 bg-blue-600 text-white disabled:opacity-40`} data-testid="sold-unlock-confirm">Unlock for {UNLOCK_HOURS} hours</button>
          </div>
        </div>
      )}
      {showHistory && (
        <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white text-gray-900" data-testid="sold-lock-history">
          {history.map((e, i) => (
            <li key={i} className="px-3 py-1.5" data-action={e.action}>
              <b className="font-medium">{e.action === "closed" ? (e.partial ? `Locked at closing (${e.units} unit${e.units === 1 ? "" : "s"} sold)` : "Locked at closing") : e.action === "unlock" ? "Unlocked" : e.auto ? "Locked again by itself" : "Locked again"}</b>
              <span className="block text-gray-500">{when(e.at)}{e.action === "closed" ? " · by the sale being closed" : ""}{e.by ? ` · ${e.by}` : ""}{e.reason ? ` · "${e.reason}"` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
