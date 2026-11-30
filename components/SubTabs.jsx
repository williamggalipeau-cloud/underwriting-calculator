"use client";

// 1.2.1 (the phone pass, mockup E): a long screen in sub-tabs. Each section
// inside is marked data-sub="key" (or several keys, space separated) and only
// the sections of the open sub-tab are shown (app/globals.css). Everything
// stays on the page, so nothing a section holds (an open editor, a typed
// value) is lost when you change sub-tab. A section with no data-sub shows on
// every sub-tab.
import { useState } from "react";

export default function SubTabs({ tabs, label, testId = "sub-tabs", children, className = "" }) {
  const [open, setOpen] = useState(tabs[0][0]);
  return (
    <div data-subtab={open} className={className}>
      <div role="tablist" aria-label={label} data-testid={testId} className="-mx-1 mb-4 flex overflow-x-auto border-b border-gray-200">
        {tabs.map(([key, text]) => (
          <button key={key} type="button" role="tab" aria-selected={open === key} data-testid="sub-tab" onClick={() => setOpen(key)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium max-sm:flex-1 max-sm:px-2 ${open === key ? "border-primary text-primary" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
            {text}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
