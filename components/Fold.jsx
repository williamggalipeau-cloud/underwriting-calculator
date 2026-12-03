"use client";

// 1.2.32, design step 3 (the answer first): what sits under a page's answer is folded, each fold showing in one line
// what is inside it (docs/mockups/step3_B-answer.png). 1.2.33: its own file, shared by the pages of step 3; a fold
// that holds something to do (an overdue appraisal) starts open (defaultOpen).
export default function Fold({ title, summary, testId, children, defaultOpen = false }) {
  return (
    <details open={defaultOpen || undefined} className="group rounded-xl border border-gray-200 bg-white" data-testid={testId}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0"><span className="block text-sm font-semibold text-gray-900">{title}</span><span className="block text-xs text-gray-700" data-testid={`${testId}-summary`}>{summary}</span></span>
        <span className="shrink-0 text-[13px] font-semibold text-primary"><span className="group-open:hidden">Open ›</span><span className="hidden group-open:inline">Close</span></span>
      </summary>
      <div className="border-t border-gray-100 px-4 py-3">{children}</div>
    </details>
  );
}
