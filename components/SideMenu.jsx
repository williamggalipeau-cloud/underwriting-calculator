"use client";

// 1.3.2, Navigation (the user, 12/3: "yes to all your recomendations" on docs/mockups/sidemenu_132_mockup.html).
// ONE menu for every screen: Home, then the functions, each with its pages and groups. On a computer it stays open
// on the left (a small button hides it, and the choice is remembered); on a phone and on a narrow window it is the
// same list behind the ☰ button, sliding in from the left. Only the function the person is in starts open; the
// others fold. Pressing a function's name opens its home page and unfolds its pages; the arrow beside the name
// folds and unfolds without leaving the page.
import { Fragment } from "react";
import { TAB_GROUPS, TAB_COUNT_TITLES } from "@/lib/tabs";
import { functionHomeId } from "@/lib/navHome";

const TAB_COUNT_WORDS = { pipeline: "active", forsale: "in progress", offers: "offers" };
const BADGE = "rounded-full px-1.5 py-0.5 text-xs font-semibold";

export default function SideMenu({
  activeTab, shownArea, onToggleArea, onOpenFunction, onOpenTab, onHome,
  tabCounts = {}, unitCount = 0, fundAssetCount = 0, hideTab = () => false,
  open = false, onClose, hidden = false, onHide, children = null, top = null,
}) {
  const badge = (tab) => {
    const on = activeTab === tab.id;
    const cls = `${BADGE} ${on ? "bg-primary text-white" : "bg-gray-100 text-gray-700"}`;
    return (
      <>
        {/* A number beside a page says what it counts (1.2.0, D17). */}
        {tab.id === "units" && unitCount > 0 && <span className={cls} title="Units on this asset's rent roll">{unitCount}<span aria-hidden="true"> units</span></span>}
        {tabCounts[tab.id] > 0 && <span data-testid={`tab-count-${tab.id}`} title={TAB_COUNT_TITLES[tab.id]} className={cls}>{tabCounts[tab.id]}<span aria-hidden="true"> {TAB_COUNT_WORDS[tab.id]}</span></span>}
        {tab.id === "fund" && fundAssetCount > 0 && <span className={cls} title="Assets in this portfolio">{fundAssetCount}<span aria-hidden="true">{fundAssetCount === 1 ? " asset" : " assets"}</span></span>}
      </>
    );
  };
  return (
    <>
      {/* The grey behind the menu on a phone: a press on it closes the menu. It starts under the top bar (48px, one
          row), so the bar's ✕ button is not covered and can be pressed too. */}
      {open && <button type="button" aria-label="Close the menu" onClick={onClose} className="fixed inset-x-0 bottom-0 top-12 z-40 bg-gray-900/40 lg:hidden" data-testid="menu-dim" />}
      <aside
        data-testid="side-menu" data-open={open ? "true" : "false"} data-hidden={hidden ? "true" : "false"}
        className={`${open ? "max-lg:flex" : "max-lg:hidden"} ${hidden ? "lg:hidden" : "lg:flex"} flex-col border-gray-200 bg-white text-gray-900
          max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:w-[min(20rem,86vw)] max-lg:overflow-y-auto max-lg:border-r max-lg:shadow-2xl
          lg:sticky lg:top-14 lg:max-h-[calc(100vh-4rem)] lg:w-56 lg:shrink-0 lg:overflow-y-auto lg:rounded-2xl lg:border lg:shadow-sm`}
      >
        {top}
        <div className="flex items-center gap-1 px-2 pt-2">
          <button type="button" onClick={onHome} data-testid="home-button" title="Back to Home (saves your edits first)" aria-current={activeTab === "home" ? "page" : undefined}
            className={`flex h-9 flex-1 items-center gap-2 rounded-md px-2 text-left text-[13px] font-semibold max-lg:h-11 max-lg:text-[15px] ${activeTab === "home" ? "bg-primary-soft text-primary" : "text-gray-900 hover:bg-gray-100"}`}>
            <span aria-hidden="true">⌂</span>Home
          </button>
          {onHide && <button type="button" onClick={onHide} data-testid="menu-hide" aria-label="Hide the menu" title="Hide the menu, to give a wide table the full screen. Baywise remembers your choice." className="flex h-9 w-8 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 max-lg:hidden">«</button>}
        </div>
        <nav aria-label="Functions" className="flex flex-col px-2 pb-2" data-testid="function-areas">
          {TAB_GROUPS.filter((g) => g.tabs.length).map((g) => {
            const on = shownArea === g.label;
            const here = g.tabs.some((t) => t.id === activeTab) || activeTab === functionHomeId(g.label);
            const n = g.tabs.reduce((s, t) => s + (tabCounts[t.id] || 0), 0);
            return (
              <Fragment key={g.label}>
                <div className="flex items-center gap-0.5">
                  <button type="button" data-testid="function-area" aria-expanded={on} data-here={here ? "true" : undefined} onClick={() => onOpenFunction(g.label)}
                    title={`${g.label}: ${g.tabs.map((t) => t.label).join(", ")}${here ? " (you are here)" : ""}`}
                    className={`flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 text-left text-[13px] font-semibold max-lg:h-11 max-lg:text-[15px] ${activeTab === functionHomeId(g.label) ? "bg-primary-soft text-primary" : "text-gray-900 hover:bg-gray-100"}`}>
                    {/* The function you are in keeps a small dot when it is folded (1.1.11). */}
                    {here && !on && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" data-testid="area-here-dot" />}
                    <span className="truncate">{g.label}</span>
                    {n > 0 && <span className="rounded-full bg-gray-100 px-1.5 text-xs font-semibold text-gray-700" title="Active pipeline deals, sales in progress and offers in this function">{n}</span>}
                  </button>
                  <button type="button" data-testid="function-fold" aria-expanded={on} aria-label={`${on ? "Fold" : "Unfold"} ${g.label}`} onClick={() => onToggleArea(on ? "" : g.label)}
                    className="flex h-9 w-8 shrink-0 items-center justify-center rounded-md text-xs text-gray-500 hover:bg-gray-100 max-lg:h-11 max-lg:w-11"><span aria-hidden="true">{on ? "⌄" : "›"}</span></button>
                </div>
                {on && (
                  <div role="group" aria-label={g.label} data-testid="tab-group" className="mb-1 flex flex-col">
                    {g.tabs.filter((tab) => !hideTab(tab)).map((tab, i, list) => (
                      <Fragment key={tab.id}>
                        {tab.group && tab.group !== list[i - 1]?.group && <span data-testid="tab-subgroup" className="mt-1.5 rounded px-2 pl-5 text-[11px] font-bold uppercase tracking-wider text-gray-900 max-lg:bg-gray-200/70 max-lg:py-1">{tab.group}</span>}
                        <button type="button" onClick={() => onOpenTab(tab.id)} aria-current={activeTab === tab.id ? "page" : undefined}
                          className={`flex items-center justify-between gap-1.5 rounded-md border-l-[3px] py-1.5 pl-4 pr-2 text-left text-[13px] max-lg:min-h-10 max-lg:text-sm ${activeTab === tab.id ? "border-primary bg-primary-soft font-semibold text-primary" : "border-transparent font-normal text-gray-700 hover:bg-gray-100 hover:text-gray-900"}`}>
                          {tab.label}
                          {badge(tab)}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                )}
              </Fragment>
            );
          })}
        </nav>
        {children}
      </aside>
    </>
  );
}
