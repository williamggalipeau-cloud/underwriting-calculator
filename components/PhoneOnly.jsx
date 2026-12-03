"use client";

// 1.3.3, the phone rule (lib/phoneRule.js; mockup docs/mockups/phone_rule_C.png and _E.png).
// PhoneOnly: the grey line where a task cannot be done on a phone, in the user's words.
// PhoneRuleBox: "What you can do on a phone", the list itself, drawn from the one rule.
import { PHONE_LINK, PHONE_ROLE_NOTE, PHONE_RULE, PHONE_SENTENCE } from "@/lib/phoneRule";

export default function PhoneOnly({ title = "", onList = null, className = "" }) {
  return (
    <div role="note" data-testid="phone-only" className={`flex items-start gap-2 rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-[13px] leading-5 text-gray-700 ${className}`}>
      <span aria-hidden="true">🔒</span>
      <p className="min-w-0 flex-1">
        {title && <b className="block text-gray-900" data-testid="phone-only-title">{title}</b>}
        <span data-testid="phone-sentence">{PHONE_SENTENCE}.</span>
        {onList && <>{" "}<button type="button" onClick={onList} data-testid="phone-list-link" className="font-semibold text-primary underline">{PHONE_LINK}</button></>}
      </p>
    </div>
  );
}

export function PhoneRuleBox({ onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/40 sm:items-center" onClick={onClose} data-testid="phone-rule-dim">
      <div role="dialog" aria-modal="true" aria-label={PHONE_LINK} data-testid="phone-rule-box" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 text-gray-900 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold">{PHONE_LINK}</h2>
          <button type="button" autoFocus onClick={onClose} aria-label="Close" data-testid="phone-rule-close" className="flex h-8 w-8 items-center justify-center rounded-md text-gray-600 hover:bg-gray-100">✕</button>
        </div>
        <p className="mt-1 text-[13px] leading-5 text-gray-600">A phone is for viewing and for acting on what is urgent. Everything else is done on a computer.</p>
        <ul className="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-200 text-[13px] leading-5" data-testid="phone-rule-list">
          {PHONE_RULE.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2" data-testid="phone-rule-row" data-phone={r.phone ? "yes" : "computer"}>
              <span className="min-w-0 flex-1">{r.label}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${r.phone ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-gray-700"}`}>{r.phone ? "Yes" : "Computer"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-gray-500">{PHONE_ROLE_NOTE}</p>
      </div>
    </div>
  );
}
