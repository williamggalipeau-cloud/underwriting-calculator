// 1.2.22 (user, 12/1): the Portfolio Return's Returns tab reads returns first, with what changes the portfolio on the
// Capital tab; the Refinance planner sits right under the Portfolio Debt summary and lists a refinance already set up;
// every page has a "Reset view" button. Mockup: docs/mockups/returns_1222_*.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

const FD = j(R + "/lib/fundDebt.js"), C = j(R + "/lib/calculations.js"), SRF = j(R + "/lib/sampleRefinance.js"), TL = j(R + "/lib/fundTimeline.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const fa = read("components/FundAnalysis.jsx"), fd = read("components/FundDebt.jsx"), page = read("app/page.jsx");
const at = (s, needle) => { const i = s.indexOf(needle); if (i < 0) throw new Error("not found: " + needle); return i; };

// ── A. Portfolio Return › Returns: returns first ──
{
  const header = at(fa, 'data-index="Fund terms and returns"'), look = at(fa, 'data-testid="returns-look"'), roster = at(fa, "{/* Deal roster */}"), attr = at(fa, "{/* Performance attribution */}");
  check(header < look && look < roster && roster < attr, "one portfolio's Returns: the headline, the line that opens, returns by asset, then attribution");
  check(/<span data-sub="capital" data-testid="fund-setup-links">[\s\S]*?Remove fund[\s\S]*?Edit all terms[\s\S]*?Export terms \(Excel\)[\s\S]*?CSV\s*<\/button>\s*<\/span>/.test(fa), "Remove fund, Edit all terms and the exports show on the Capital tab only");
  check(/<div data-sub="capital" data-testid="fund-terms-row"/.test(fa) && !/<div data-sub="returns"[^>]*>\s*<span className="font-semibold text-gray-700">Fund terms<\/span>/.test(fa), "the portfolio's dates (final close, investment period, term, extensions) are on Capital");
  check(/<DealRow key=\{deal\.id\} deal=\{deal\} onRemove=\{null\} fund=\{fund\} \/>/.test(fa) && /\{onRemove && \(\s*<td/.test(fa) && !/"Hold", ""\]/.test(fa), "returns by asset has no Remove column");
  check(/<div data-sub="capital"[^>]*data-testid="fund-assets-setup">[\s\S]*?onClick=\{\(\) => onRemove\(deal\.id\)\}[^>]*data-testid="fund-asset-remove">Remove</.test(fa), "taking an asset out of the portfolio is on Capital, in a list of its assets");
  check(/onClick=\{onNewFund\}[\s\S]{0,120}data-sub="capital"/.test(fa) && /onClick=\{onSave\}\s*data-sub="capital"/.test(fa), "New Portfolio Setup and Add to Fund are on Capital");
  // The warnings: one line each that opens, nothing lost.
  const lookBlock = fa.slice(look - 400, fa.indexOf("</details>", look));
  check(/<details/.test(lookBlock) && ["Acquired outside the investment period:", "using extensions:", "Sold after the fully extended term:"].every((t) => lookBlock.includes(t)) && /a look/.test(lookBlock) && /pastExtensions\.length > 0;?[\s\S]*border-red-200/.test(lookBlock), "the yellow box is one line that opens, with all three reasons; red when an asset is past the fully extended term");
  const un = fa.slice(at(fa, 'data-testid="unassigned-look"') - 100, fa.indexOf("</details>", at(fa, 'data-testid="unassigned-look"')));
  check(/<details/.test(un) && /in any portfolio/.test(un) && /onAssignFund\?\.\(u\.id/.test(un), "assets in no portfolio: one line that opens, with the same Add buttons");
  check(!/rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900/.test(fa), "no yellow block is left in the middle of the page");
  // The page: underwritten against actual comes after the returns.
  const fundTab = page.slice(at(page, 'testId="pr-subtabs"'), page.indexOf("</SubTabs>", at(page, 'testId="pr-subtabs"')));
  check(fundTab.indexOf("<FundAnalysis") < fundTab.indexOf("<FundUwTable") && /<div data-sub="returns" className="mt-5">\s*\{\[\.\.\.new Set/.test(fundTab), "underwritten against actual (or the note that no baseline is frozen) is below the returns");
}

// ── B. Portfolio Debt: the planner under the summary, with what is already planned ──
{
  check(at(fd, 'data-testid="debt-summary"') < at(fd, 'testid="debt-refi"') && at(fd, 'testid="debt-refi"') < at(fd, 'testid="debt-loans"') && fd.split('testid="debt-refi"').length === 2, "the Refinance planner is right under the summary, above the loans, once");
  check(/const planned = loans\.filter\(\(l\) => l\.refinance && !l\.refinanced\);/.test(fd) && /data-testid="refi-planned-row"/.test(fd) && /onClick=\{\(\) => onOpenLoan\(l\.id\)\}[^>]*data-testid="refi-planned-open">Open its New Loan Setup</.test(fd), "a refinance set up on an asset and still ahead is listed, with the way to its Loan setup");
  check(/<FundDebt onOpenLoan=\{async \(id\) => \{ if \(!deals\.some\(\(d\) => d\.id === id\) \|\| !\(await confirmLeave\(\)\)\) return; setActiveDealId\(id\); setActiveTab\("debt"\); \}\}/.test(page), "the link opens that asset's Debt tab, after the save prompt");
  // The figures on that line are the model's.
  const fund = buildSampleFund({ todayISO: "2026-12-01" });
  const loans = FD.fundLoans(fund.deals, fund.valuations, "2026-12-01"), planned = loans.filter((l) => l.refinance && !l.refinanced);
  const d = fund.deals.find((x) => x.id === SRF.SAMPLE_REFI_DEAL), m = C.underwrite(d.inputs).debt.refinance;
  check(planned.length === 1 && planned[0].id === SRF.SAMPLE_REFI_DEAL && planned[0].refinance.loanAmount === d.inputs.refinance.loanAmount && Math.abs(planned[0].refinance.netProceeds - m.netProceeds) < 0.01 && planned[0].lender === (d.inputs.lenderName || ""), "the sample portfolio lists its one planned refinance, at the asset's own figures; the loan in force is still the first");
  const later = FD.fundLoans(fund.deals, fund.valuations, TL.addYears(d.inputs.refinance.date, 1)).filter((l) => l.refinance && !l.refinanced);
  check(!later.some((l) => l.id === SRF.SAMPLE_REFI_DEAL), "once it is in force it is no longer listed as planned");
}

// ── C. Reset view on every page ──
{
  check(/const \[viewKey, setViewKey\] = useState\(0\);/.test(page) && /async function resetView\(\) \{\s*if \(!\(await confirmLeave\("this view"\)\)\) return;\s*setPanelOpen\(false\);\s*setViewKey\(\(k\) => k \+ 1\);/.test(page), "Reset view asks to save unsaved work first, then draws the page afresh");
  check(/<main key=\{viewKey\} ref=\{mainRef\}/.test(page) && /onClick=\{resetView\} data-testid="reset-view" aria-label="Reset view"/.test(page), "the button is in the bar every page shares, and the whole page is redrawn");
  const row = page.slice(at(page, 'data-testid="picker-row"'), at(page, 'data-testid="picker-help"')); // 1.3.2: the saved time moved to the top bar; the row ends at its "How this works" link
  check(row.includes('data-testid="reset-view"') && /h-9 shrink-0/.test(row) && /max-sm:sr-only">Reset view</.test(row), "it sits beside the portfolio picker; on a phone it is the icon alone, with its name for screen readers");
  check(!/setDeals\(|setFunds\(|setValuations\(/.test(page.slice(at(page, "async function resetView()"), at(page, "async function confirmLeave("))), "it changes no data");
}

// ── D. Version ──
{
  const v = j(R + "/lib/version.js").APP_VERSION;
  check(v === require(R + "/package.json").version && v.localeCompare("1.2.22", undefined, { numeric: true }) >= 0, "version 1.2.22 or later, the same in lib/version.js and package.json");
  check(["A-returns", "B-look", "C-capital", "D-planner", "Q-questions"].every((n) => fs.existsSync(path.join(R, `docs/mockups/returns_1222_${n}.png`))) && fs.existsSync(path.join(R, "docs/mockups/returns_1222_mockup.html")), "the mockup the user answered is kept in docs/mockups");
}

console.log(`flow1222: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
