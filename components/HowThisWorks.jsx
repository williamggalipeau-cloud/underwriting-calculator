"use client";

// 1.2.6: the "ⓘ How this works" link of a tab (lib/howItWorks.js), as on Home.
import InfoNote from "@/components/InfoNote";
import { HOW_IT_WORKS } from "@/lib/howItWorks";

// `ownLine`: the page already has its own line under the heading that says what the page is, so only the link shows
// until the note is opened, where the note's own line is its first line
// (1.3.2: the same sentence twice pushed the Debt page's answer off a phone's first screen; the consistency walk
// now fails on any page that repeats itself).
export default function HowThisWorks({ tab, className = "mt-1 max-w-4xl", ownLine = false }) {
  const h = HOW_IT_WORKS[tab];
  if (!h) return null;
  return (
    <InfoNote short={ownLine ? null : h.short} testId={`how-${tab}`} className={className}>
      {ownLine && <p className="mb-1">{h.short}</p>}
      <ul className="list-disc space-y-1 pl-4">{h.points.map((p) => <li key={p}>{p}</li>)}</ul>
    </InfoNote>
  );
}
