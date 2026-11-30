// 1.2.0 (finding D6): dollar amounts are typed and shown with commas
// (7,200,000, not 7200000). The pure part of components/MoneyInput.jsx.

// What is typed or pasted, as a plain number string ("" when there is none):
// "$7,200,000" → "7200000", "7.2M" → "7200000", "450k" → "450000", "(1,250)" → "-1250".
export function plainAmount(raw, { allowNegative = true } = {}) {
  let s = String(raw ?? "").trim();
  if (!s) return "";
  const neg = allowNegative && (/^\(.*\)$/.test(s) || /^-/.test(s.replace(/^\$/, "")));
  const unit = /([kmb])\s*$/i.exec(s)?.[1]?.toLowerCase();
  s = s.replace(/[^0-9.]/g, "");
  const dot = s.indexOf(".");
  if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
  if (!s || s === ".") return neg ? "-" : "";
  if (unit) {
    const n = Number(s) * { k: 1e3, m: 1e6, b: 1e9 }[unit];
    if (!Number.isFinite(n)) return "";
    s = String(Math.round(n * 100) / 100);
  }
  return (neg ? "-" : "") + s;
}

// A plain number string with commas, keeping what is being typed ("1234." stays "1,234.").
export function withCommas(plain) {
  const s = String(plain ?? "");
  if (!s) return "";
  const neg = s.startsWith("-");
  const [whole, frac] = (neg ? s.slice(1) : s).split(".");
  const w = whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + w + (frac !== undefined ? "." + frac : "");
}

// A stored value on the screen: 7200000 → "7,200,000"; "" or null → "".
export function shownAmount(value) {
  if (value === "" || value == null) return "";
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 4 }) : "";
}

// Where the cursor goes after the commas are put in: after the same number of digits as before.
export function caretAfter(formatted, digitsBefore) {
  if (digitsBefore <= 0) return formatted.startsWith("-") ? 1 : 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/[0-9.]/.test(formatted[i]) && ++seen === digitsBefore) return i + 1;
  }
  return formatted.length;
}
