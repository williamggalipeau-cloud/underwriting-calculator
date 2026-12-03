// The letters on a firm's mark (components/FirmMark.jsx): the first letter of up to three words of its name.
// The legal form (LLC, Inc, LP…) and small joining words are left out: "Test Capital Partners LLC" is TCP.
const SKIP = new Set(["llc", "l.l.c.", "inc", "inc.", "lp", "l.p.", "llp", "ltd", "ltd.", "co", "co.", "corp", "corp.", "plc", "and", "&", "of", "the"]);
export function firmInitials(name) {
  return String(name ?? "").split(/[\s,]+/).filter((w) => w && !SKIP.has(w.toLowerCase()) && /[A-Za-z0-9]/.test(w[0])).slice(0, 3).map((w) => w[0].toUpperCase()).join("");
}
