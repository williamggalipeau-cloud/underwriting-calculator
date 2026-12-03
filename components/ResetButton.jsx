"use client";

// 1.3.3.2: the one Reset button of every page where figures are tried out (lib/reset.js has the list, the words and
// what goes back on each). The look is Return Stress Testing's. Greyed out when nothing has been changed. Where the
// figures are saved for the whole firm it asks first. On a phone it is not shown (data-edit: a phone views).
import { RESET_LABEL, RESET_NOTHING, resetHint, resetPage, resetQuestion } from "@/lib/reset";

export default function ResetButton({ page, changed, onReset }) {
  const def = resetPage(page);
  if (!def) return null;
  const go = () => {
    const ask = resetQuestion(page);
    if (ask && !window.confirm(ask)) return;
    onReset();
  };
  return (
    <button type="button" data-edit data-reset={page} data-testid={def.testId} onClick={go} disabled={!changed} title={changed ? resetHint(page) : RESET_NOTHING}
      className="h-9 shrink-0 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40">{RESET_LABEL}</button>
  );
}
