"use client";

// 1.2.6: the "ⓘ How this works" link of a tab (lib/howItWorks.js), as on Home.
import InfoNote from "@/components/InfoNote";
import { HOW_IT_WORKS } from "@/lib/howItWorks";

export default function HowThisWorks({ tab, className = "mt-1 max-w-4xl" }) {
  const h = HOW_IT_WORKS[tab];
  if (!h) return null;
  return (
    <InfoNote short={h.short} testId={`how-${tab}`} className={className}>
      <ul className="list-disc space-y-1 pl-4">{h.points.map((p) => <li key={p}>{p}</li>)}</ul>
    </InfoNote>
  );
}
