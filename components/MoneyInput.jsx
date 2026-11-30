"use client";

// 1.2.0 (finding D6): the one box for a dollar amount. Commas appear as you
// type and stay when you leave; "$7.2M" and "7,200,000" can both be pasted.
// It stands in for <input type="number">: onChange gets an event whose
// target.value is the plain number ("7200000"), so the screens' own handlers
// are unchanged.
import { useLayoutEffect, useRef, useState } from "react";
import { plainAmount, withCommas, shownAmount, caretAfter } from "@/lib/moneyInput";

export default function MoneyInput({ value: valueProp, defaultValue, onChange, min, step, type, allowNegative, onBlur, onFocus, ...rest }) {
  void step; void type; // a number box's settings that a text box has no use for
  const neg = allowNegative ?? !(min != null && Number(min) >= 0);
  const [own, setOwn] = useState(defaultValue ?? ""); // a box with a starting value only keeps its own
  const value = valueProp === undefined ? own : valueProp;
  const [draft, setDraft] = useState(null); // what is being typed, while the box has the cursor
  const ref = useRef(null);
  const caret = useRef(null);
  useLayoutEffect(() => {
    if (caret.current != null && ref.current && document.activeElement === ref.current) {
      try { ref.current.setSelectionRange(caret.current, caret.current); } catch {}
    }
    caret.current = null;
  });
  return (
    <input
      {...rest}
      ref={ref}
      type="text"
      inputMode={neg ? "text" : "decimal"}
      autoComplete="off"
      data-money="true"
      value={draft ?? shownAmount(value)}
      onFocus={(e) => { setDraft(shownAmount(value)); onFocus?.(e); }}
      onBlur={(e) => { setDraft(null); onBlur?.({ target: { value: plainAmount(e.target.value, { allowNegative: neg }).replace(/^-$/, "") }, currentTarget: e.currentTarget }); }} // a handler that reads the box on leaving gets the plain number too
      onChange={(e) => {
        const raw = e.target.value;
        const plain = plainAmount(raw, { allowNegative: neg });
        const shown = withCommas(plain);
        const digitsBefore = raw.slice(0, e.target.selectionStart ?? raw.length).replace(/[^0-9.]/g, "").length;
        caret.current = /[kmb]\s*$/i.test(raw) ? shown.length : caretAfter(shown, digitsBefore);
        setDraft(shown);
        if (valueProp === undefined) setOwn(plain === "-" ? "" : plain);
        onChange?.({ target: { value: plain === "-" ? "" : plain }, currentTarget: e.currentTarget });
      }}
    />
  );
}
