// 1.2.25, design step 1 (user, 12/1: "I find text color and headings hard to follow. Particularly the grey font. I find
// the Functional areas sub-menus very hard to follow"; on the trial pictures, "Yes - looks good. Continue"): the rules
// that apply to every page at once. docs/review-1.2/REVIEW.md is the review they come from.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const css = read("app/globals.css"), page = read("app/page.jsx");
const comps = fs.readdirSync(path.join(R, "components")).filter((f) => f.endsWith(".jsx")).map((f) => [f, read("components/" + f)]);

// Contrast of a colour on white (WCAG): the label grey must pass 4.5:1 for small text.
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (hex) => 1.05 / (lum(hex) + 0.05);
const g500 = /--color-gray-500: (#[0-9A-Fa-f]{6});/.exec(css)?.[1], g400 = /--color-gray-400: (#[0-9A-Fa-f]{6});/.exec(css)?.[1];
check(g500 === "#475467" && g400 === "#667085", "the two palest text greys are darkened for the whole app: gray-500 is the template's label grey, gray-400 one step lighter");
check(contrast(g500) >= 7 && contrast(g400) >= 4.5, `both pass on white for small text (${contrast(g500).toFixed(1)}:1 and ${contrast(g400).toFixed(1)}:1; 4.5:1 is the line)`);
check(/--text-xs: 0\.8125rem;/.test(css) && /--text-xs--line-height: 1\.125rem;/.test(css), "small text is 13px, up from 12px, with a line height to match");
check(/main h2:not\(\[data-own-heading\]\) \{ font-size: 1\.375rem; line-height: 1\.75rem; font-weight: 600; color: #101828; \}/.test(css) && /main h3:not\(\[data-own-heading\]\) \{ font-size: 1rem; line-height: 1\.5rem; font-weight: 600; color: #101828; \}/.test(css) && /main h4:not\(\[data-own-heading\]\) \{ font-size: 0\.875rem;[^}]*font-weight: 600; color: #101828; \}/.test(css), "one heading scale inside a page: 22px title, 16px card heading, 14px smaller heading, all in the darkest text colour");
check(css.indexOf("main h2:not") > css.indexOf("@theme") && !/@layer[^{]*\{[^}]*main h2/.test(css), "the heading rule is written outside Tailwind's layers, so it wins over a screen's own size class");
check(/main button:disabled[^{]*\{ background-color: #F2F4F7 !important; color: #667085 !important;/.test(css), "a button that cannot be pressed is grey, whatever colour it has when it can");

// The menu: three levels that differ in more than colour.
// 1.3.2: the menu is one list at the side (components/SideMenu.jsx); the three levels keep their look, on a phone and on a computer.
const menu132 = read("components/SideMenu.jsx");
check(/data-testid="function-area"[\s\S]{0,400}text-\[13px\] font-semibold max-lg:h-11 max-lg:text-\[15px\]/.test(menu132), "phone menu, level 1: an area is 15px and semibold");
check(/data-testid="tab-subgroup" className="[^"]*text-\[11px\] font-bold uppercase tracking-wider text-gray-900 max-lg:bg-gray-200\/70/.test(menu132), "level 2: a group is small bold capitals in the darkest text, on a grey band on a phone");
check(/border-l-\[3px\] py-1\.5 pl-4 pr-2 text-left text-\[13px\] max-lg:min-h-10 max-lg:text-sm \$\{activeTab === tab\.id \? "border-primary bg-primary-soft font-semibold text-primary" : "border-transparent font-normal text-gray-700/.test(menu132), "level 3: a tab is regular weight and indented; the one you are on is bold with a blue bar and a blue tint");

// Titles, wording, colour.
check(/>Asset Return<\/h2>/.test(read("components/ReturnsAnalysis.jsx")) && />Return Sensitivity<\/h2>/.test(read("components/SensitivityTables.jsx")) && />Cash Flow<\/h2>/.test(read("components/CashFlowAnalysis.jsx")), "a page's title is its tab's name: Asset Return, Return Sensitivity, Cash Flow");
const debt = read("components/DebtSizing.jsx");
check(/<h2 className="text-\[22px\] font-semibold leading-7 text-gray-900">Debt<\/h2>/.test(debt) && debt.indexOf(">Debt</h2>") < debt.indexOf("its loan, the tests that size it"), "Debt: the page's name is the title, with the asset in the line under it");
const all = comps.map(([, s]) => s).join("\n") + page;
check(!/Research → Market Data/.test(all) && /Library → Market Data/.test(all), "Market Data is named where it is: Library → Market Data");
check(!/in the repository|docs\/sample-/.test(all), "no screen sends a person to the repository or a docs folder");
const greenButtons = comps.flatMap(([f, s]) => s.split("\n").filter((l) => /<button/.test(l) && /(border-emerald-[23]00|bg-emerald-600)/.test(l)).map(() => f));
check(greenButtons.length === 0, `no button is green: green is for gains and status (${[...new Set(greenButtons)].join(", ") || "none"})`);
check(/text-gray-700">Live rates could not be reached just now; using the curve as published\./.test(page) && !/text-red-600">Couldn&apos;t reach the NY Fed API/.test(page), "the note that live rates could not be reached is a calm line, not red");

// The review and the database script.
const rev = read("docs/review-1.2/REVIEW.md"), sql = read("supabase/release_1_2_25.sql"), setup = read("supabase/setup.sql");
check(["1_pages_against_the_template.md", "2_start_here_and_uploads.md", "3_text_headings_menu.md", "4_visual_review.md"].every((f) => fs.existsSync(path.join(R, "docs/review-1.2", f)) && rev.includes(f)) && /The eight causes/.test(rev) && /Yes on the 3 step process/.test(rev), "the end-to-end review is in docs/review-1.2, with its four detailed reports and the plan the user agreed");
check(/revoke execute on function public\.create_workspace\(text, jsonb\) from authenticated;/.test(sql) && !/\n\s*(drop|delete|update|insert|truncate)\b/i.test(sql) && /\n-- grant execute on function public\.create_workspace\(text, jsonb\) to authenticated;/.test(setup) && !/\ngrant execute on function public\.create_workspace/.test(setup), "the database script only takes one permission away (a signed-in account can no longer make a firm of its own), and setup.sql matches");
check(![...comps.map(([, s]) => s), page, read("lib/cloud.js")].some((s) => /rpc\(\s*["']create_workspace/.test(s)), "the app itself never creates a firm, so nothing in it depends on that permission");
const v = j(R + "/lib/version.js").APP_VERSION, man = read("docs/USER_MANUAL.md");
check(v === require(R + "/package.json").version && v.localeCompare("1.2.25", undefined, { numeric: true }) >= 0, "version 1.2.25 or later");
check(/### 7\.96 /.test(man) && /### What's in 1\.2\.25/.test(man) && /release_1_2_25\.sql/.test(man), "the manual has the release and names the script to run");

console.log(`design1225: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
