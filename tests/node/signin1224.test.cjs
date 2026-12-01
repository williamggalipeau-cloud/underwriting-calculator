// 1.2.24 (user, 12/1: "Should we layer a login screen in front of it?"): the sign-in screen in front of the app.
// These checks read the code for the order of things: the gate is decided before the app is drawn, an account in no
// firm gets No access and not the sample portfolio, and the table-hint watcher follows the page that is on screen.
// tests/e2e/signin1224.e2e.cjs checks the same in a browser.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };

const page = read("app/page.jsx"), gate = read("components/SignInGate.jsx"), panel = read("components/CloudPanel.jsx");
const { REQUIRE_SIGN_IN } = j(R + "/lib/cloud.js");
check(REQUIRE_SIGN_IN === true, "sign-in is required (lib/cloud.js)");
const iShown = page.indexOf("const appShown = !REQUIRE_SIGN_IN || (authReady && !!session && !!dbLink?.id);"), iGate = page.indexOf("if (gate) return <SignInGate"), iApp = page.indexOf('<header className="sticky top-0 z-30 bg-ink text-white" data-testid="top-bar">');
check(iShown > 0 && iGate > iShown && iApp > iGate, "the app is drawn only when a person is signed in and their firm's data has opened; otherwise the gate is returned first");
check(/const gate = appShown \? null : !authReady \? "loading" : !session \? "signin" : dbLink\?\.error \? "noaccess" : "loading";/.test(page), "the gate's three states: checking, the sign-in form, and No access for an account whose firm could not be opened");
check(/if \(!supabase\(\)\) \{ if \(!stop\) setAuthReady\(true\); return; \}/.test(page) && /if \(!stop\) \{ setSession\(sess\); setAuthReady\(true\); \}/.test(page) && /\.catch\(\(\) => \{ if \(!stop\) setAuthReady\(true\); \}\)/.test(page), "the first look at who is signed in always finishes, so the page never stays on Opening");
check(/useEffect\(\(\) => \(appShown \? watchTableHints\(mainRef\.current\) : undefined\), \[appShown, viewKey\]\);/.test(page) && !/watchTableHints\(mainRef\.current\), \[\]\)/.test(page), "the column hint's watcher starts when the page is drawn and again after Reset view");
check(/data-testid="sign-in-gate" data-state=\{state\}/.test(gate) && /<LogoMark /.test(gate) && /\{TAGLINE\}/.test(gate) && /state === "signin"/.test(gate) && /state === "noaccess"/.test(gate) && /state === "loading"/.test(gate), "the gate shows the logo, the name and the headline in each of its states");
check(!/sample|Model Fund|deals|funds/i.test(gate.replace(/\/\/.*$/gm, "")), "the gate's own code holds nothing of the app's data");
check(/page = false \}\)/.test(panel) && /\{!page && <button type="button" onClick=\{onClose\}/.test(panel) && /e\.key === "Escape" && !page && onClose\(\)/.test(panel) && /page && !link \? "No access yet"/.test(panel), "as a page the panel has no Close and ignores Escape, and an account in no firm is headed No access yet");
const v = j(R + "/lib/version.js").APP_VERSION, man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
check(v === require(R + "/package.json").version && v.localeCompare("1.2.24", undefined, { numeric: true }) >= 0, "version 1.2.24 or later");
check(/### 7\.95 The sign-in screen/.test(man) && /### What's in 1\.2\.24/.test(man) && /Nothing works without signing in \(since 1\.2\.24\)/.test(man) && /What this does not do/.test(man) && /In review: version 1\.2\.24|Live .*version 1\.2\.24/.test(plan), "the manual and the plan have the release, and say plainly what the screen does not do");
check(read("public/USER_MANUAL.md") === man, "the manual the app serves is the manual");

console.log(`signin1224: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
