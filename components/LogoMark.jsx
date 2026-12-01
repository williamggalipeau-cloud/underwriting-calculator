// The Baywise mark (lib/logo.js), drawn in the page. ink and accent default to the app's two colours.
import { LOGO_B_PATH, LOGO_B_WIDTH, LOGO_BLUE, LOGO_INK, LOGO_SLATS, LOGO_SLAT_WIDTH, LOGO_VIEWBOX } from "@/lib/logo";

export default function LogoMark({ className = "h-5 w-5", ink = LOGO_INK, accent = LOGO_BLUE }) {
  return (
    <svg className={className} viewBox={LOGO_VIEWBOX} aria-hidden="true" data-testid="logo-mark">
      <path d={LOGO_B_PATH} fill="none" stroke={ink} strokeWidth={LOGO_B_WIDTH} strokeLinejoin="round" strokeLinecap="round" />
      {LOGO_SLATS.map(([a, b, y], i) => <line key={i} x1={a} x2={b} y1={y} y2={y} stroke={accent} strokeWidth={LOGO_SLAT_WIDTH} />)}
    </svg>
  );
}
