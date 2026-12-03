// 1.2.23 (user, 12/1): "add a second called Treasury, for which will serve as a placeholder now until we scope out
// treasury in a future release." The page follows the page template of 12/1 (docs/mockups/template_*): the title,
// one line on what the page is for, then the "nothing here yet" piece. It holds no figures and saves nothing.
import HowThisWorks from "@/components/HowThisWorks";
export default function Treasury() {
  return (
    <div className="space-y-3 text-gray-900" data-testid="treasury">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold">Treasury</h2>
        <p className="text-sm text-gray-700">The firm&apos;s cash and credit in one place.</p>
        <HowThisWorks tab="treasury" ownLine />
      </div>
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center" data-testid="treasury-placeholder">
        <p className="text-sm font-semibold">Treasury is not built yet</p>
        <p className="mt-1 text-sm text-gray-700">This page holds its place in Finance. What it covers will be scoped in a later release.</p>
      </div>
    </div>
  );
}
