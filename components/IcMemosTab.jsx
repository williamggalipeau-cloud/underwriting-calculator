"use client";
// 1.2.7 (user, 12/1: "The IC memos should be viewable in the related
// functional areas: Acquisitions and Dispositions."): the IC Memos tab of
// each area. Acquisitions lists the purchase memos, Dispositions the sale
// memos; a deal or sale can be picked to start one. The memos themselves are
// kept on the deal (lib/icMemo.js) and open on the memo page.
import HowThisWorks from "@/components/HowThisWorks";
import { useState } from "react";
import MemoFiles from "@/components/MemoFiles";

export default function IcMemosTab({ side = "acq", rows = [], choices = [], onOpen, scopeName = "" }) {
  const [pick, setPick] = useState("");
  const acq = side === "acq";
  const chosen = choices.find((c) => c.key === pick) ?? null;
  return (
    <div className="space-y-3 text-gray-900" data-testid="ic-memos-tab" data-side={side}>
      <div>
        <h2 className="text-[22px] leading-7 font-semibold">IC Memos</h2>
        <p className="text-xs text-gray-500">{scopeName ? `${scopeName}: e` : "E"}very investment committee memo for {acq ? "a purchase: Preliminary and Final Acquisition IC Memos, by Pipeline deal" : "a sale: Preliminary and Final Disposition IC Memos, by asset for sale"}. Open one to read it, edit it, issue it or download it as PDF or Word.</p>
        <HowThisWorks tab={acq ? "acqmemos" : "dispmemos"} ownLine />
      </div>
      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs" data-testid="ic-memos-start">
        <label className="flex flex-col gap-0.5">{acq ? "Pipeline deal" : "Asset for sale"}
          <select data-view aria-label={acq ? "Memo deal" : "Memo sale"} value={pick} onChange={(e) => setPick(e.target.value)} className="min-w-[14rem] rounded border border-gray-200 bg-white px-1.5 py-1.5 text-xs">
            <option value="">Choose…</option>
            {choices.map((c) => <option key={c.key} value={c.key}>{c.label}{c.count ? ` (${c.count} memo${c.count === 1 ? "" : "s"})` : ""}</option>)}
          </select>
        </label>
        <button type="button" disabled={!chosen} onClick={() => onOpen(chosen.target)} className="rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 font-medium text-white disabled:opacity-40" data-testid="ic-memos-go">Open its memos, or start one</button>
        {choices.length === 0 && <span className="text-gray-500">{acq ? "No deals on the Pipeline yet." : "No assets for sale yet. Start a sale on Assets for Sale."}</span>}
      </div>
      <MemoFiles rows={rows} onOpen={onOpen} where={acq ? "purchases" : "sales"} />
    </div>
  );
}
