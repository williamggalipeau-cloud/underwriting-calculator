// 1.3.2.3 (the user, 12/3: "Come up with a ficticious logo and add it to the right of the firm's name. Make the logo
// noticeably different than Baywise's logo, and use colors other than blue."): a mark for your firm, drawn from its
// name: a round green seal with a gold ring and the firm's initials in gold. Baywise's own mark is a square with a
// blue B. A firm's own uploaded logo is a later release (the plan, row 1.3.3.3).
import { firmInitials } from "@/lib/firmMark";

export const FIRM_GREEN = "#14532d";
export const FIRM_GOLD = "#fbbf24";
// 1.3.3 (the user, 12/3): the firm's name in the bar is set in the same typeface as the initials here.
export const FIRM_FONT = "Georgia, 'Times New Roman', serif";

export default function FirmMark({ name = "", className = "h-7 w-7" }) {
  const letters = firmInitials(name);
  if (!letters) return null;
  return (
    <svg className={className} viewBox="0 0 40 40" role="img" aria-label={`${name} mark`} data-testid="firm-mark" data-initials={letters}>
      <circle cx="20" cy="20" r="19" fill={FIRM_GREEN} />
      <circle cx="20" cy="20" r="15.5" fill="none" stroke={FIRM_GOLD} strokeWidth="1.5" />
      <text x="20" y="20" textAnchor="middle" dominantBaseline="central" fill={FIRM_GOLD} fontFamily={FIRM_FONT} fontWeight="700" fontSize={letters.length > 2 ? 12.5 : 15} letterSpacing="0.5">{letters}</text>
    </svg>
  );
}
