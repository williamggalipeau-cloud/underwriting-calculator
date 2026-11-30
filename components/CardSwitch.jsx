"use client";

// 1.2.1 (the phone pass, mockup F): on a phone a list shows a card per row
// with its main figures; "Table" shows the full table in its scroll box. The
// switch only shows on a phone: on a computer the list is always the table.
// A table marked className="card-list" is drawn as cards by app/globals.css:
// a cell shows on the card when it has data-card (its label, or "title",
// "chip", "sub" or "actions").
export default function CardSwitch({ cards, onChange, className = "" }) {
  const b = (on) => `px-3 py-1.5 text-sm font-medium ${on ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`;
  return (
    <div role="group" aria-label="Show as" data-testid="card-switch" className={`inline-flex shrink-0 overflow-hidden rounded-lg border border-gray-300 bg-gray-100 p-0.5 sm:hidden ${className}`}>
      <button type="button" aria-pressed={cards} onClick={() => onChange(true)} className={`rounded-md ${b(cards)}`}>Cards</button>
      <button type="button" aria-pressed={!cards} onClick={() => onChange(false)} className={`rounded-md ${b(!cards)}`}>Table</button>
    </div>
  );
}
