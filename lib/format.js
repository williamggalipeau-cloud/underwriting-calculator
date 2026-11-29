// 1.1.33 (finding H1): ONE set of number and date formats for the screens.
// These helpers were copied about 80 times across the components and had
// drifted apart: $1,500 printed as $1,500, $2k, $1.5k or $0.00M depending on
// the screen, a negative four different ways, and a blank as —, -, n/a or $0.
//
// The rules:
//   blank (null, undefined, NaN, ±Infinity)  →  "—"
//   negative money                            →  in parentheses: ($1,234)
//   money under $1,000,000                    →  whole dollars: $1,500
//   money of $1,000,000 or more               →  $1.23M
//   a portfolio page that states everything in $M (wholeM) keeps $M from
//     $5,000 up, so $132,000 reads $0.13M beside $91.23M (1.1.11), and
//     shows whole dollars below that instead of $0.00M
// A component imports from here; it does not define its own.
const blank = (v) => v == null || v === "" || !Number.isFinite(Number(v));
export const DASH = "—";

// Whole dollars: $1,500 / ($1,500) / —.
export function money(v, { blankAs = DASH } = {}) {
  if (blank(v)) return blankAs;
  const n = Math.round(Number(v));
  const s = `$${Math.abs(n).toLocaleString("en-US")}`;
  return n < 0 ? `(${s})` : s;
}

// Short money: $1.23M from a million up, whole dollars below.
export function moneyShort(v, { wholeM = false, blankAs = DASH } = {}) {
  if (blank(v)) return blankAs;
  const n = Number(v), a = Math.abs(n);
  const s = a >= (wholeM ? 5e3 : 1e6) ? `$${(a / 1e6).toFixed(2)}M` : `$${Math.round(a).toLocaleString("en-US")}`;
  return n < 0 && Math.round(a) !== 0 ? `(${s})` : s;
}

// 12.3% (d decimals).
export const pct = (v, d = 1, { blankAs = DASH } = {}) => (blank(v) ? blankAs : `${Number(v).toFixed(d)}%`);
// 1.85x.
export const multiple = (v, d = 2, { blankAs = DASH } = {}) => (blank(v) ? blankAs : `${Number(v).toFixed(d)}x`);
// 1,234 (d decimals).
export const number = (v, d = 0, { blankAs = DASH } = {}) => (blank(v) ? blankAs : Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
// An ISO date (2026-09-30) as 9/30/2026; a blank or malformed date as "—" (never "undefined/undefined/0").
export function usDate(iso, { blankAs = DASH } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${Number(m[2])}/${Number(m[3])}/${m[1]}` : blankAs;
}

// 1.1.34 (H1): one reader for a number typed or pasted from a spreadsheet.
// "$1,234.50", "12%" and " 1 234 " read as numbers; "(1,234)" is negative
// (six of the import readers used to drop it); blank, "n/a", "-" and "—"
// are null.
export function parseNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v ?? "").trim();
  if (!s || /^(n\/a|na|-|—)$/i.test(s)) return null;
  const neg = /^\(.*\)$/.test(s);
  const n = parseFloat(s.replace(/[$,%\s()]/g, ""));
  return Number.isFinite(n) ? (neg ? -Math.abs(n) : n) : null;
}
