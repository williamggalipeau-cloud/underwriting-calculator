// 1.3.2 Playwright (the user, 12/3: "We need to focus on consistency throughout the app"; "in future end-to-end
// tests, I want you to pick up on these UI inconsistencies. I shouldn't be finding them at this stage"): the
// consistency walk. Every page of lib/tabs.js and every function's home page is opened on the sample firm, on a phone
// (390 wide) and on a computer (1280 wide), and measured against the rules every page shares. A page that breaks a
// rule is named in the failure. Fictional fixture; Supabase mocked.
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const { TAB_GROUPS } = j(R + "/lib/tabs.js");
const data = FX.workspaceData();
data.activeDealId = "sample-deal-1";
data.pipeline = { mappings: {}, deals: j(R + "/lib/samplePipeline.js").samplePipelineDeals("2026-11-27") };
const now = Math.floor(Date.now() / 1000);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`;
const sess = { access_token: jwt, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
const ws = { id: "w1", name: "Model Fund I", version: 1, data, updated_at: new Date().toISOString(), updated_by_email: "t@example.com" };
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
// Known differences still to close, each with the release that closes it. Entries are only ever removed.
const KNOWN = { wide: [], heading: [], cards: [] };

async function walk(b, W) {
  const where = W < 1024 ? "phone" : "computer";
  const ctx = await b.newContext({ viewport: { width: W, height: 844 } });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__baywiseLeaveModal = true; } catch { /* a frame of another site */ } }, JSON.stringify(sess));
  const DB = require("./mockFirm.cjs").mockFirm(ws, {});
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", (r) => {
    const req = r.request(); const u = req.url();
    const m = DB.handle(req);
    if (m) return r.fulfill(m);
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  await ctx.route("**/maps.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html></html>" }));
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(FX.BASE_URL);
  await p.waitForTimeout(4000);
  await FX.saveLoadUpgrade(p);
  const main = p.locator("main");
  const bad = { wide: [], heading: [], blank: [], cards: [], back: [], buttons: [], repeat: [], size: [], footer: [], picker: [], report: [], phone: [], presence: [], firm: [], reset: [] };
  const resetSeen = new Set();
  let pages = 0;
  // What every page is measured on.
  const measure = async (name, { home = false } = {}) => {
    pages++;
    const m = await p.evaluate(() => {
      const main = document.querySelector("main");
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const tables = [...main.querySelectorAll("table")].filter(vis);
      // A table is fine on a phone when it is a card list, or sits in a box that scrolls sideways on its own.
      const scrolls = (t) => { for (let e = t.parentElement; e && e !== main; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === "auto" || o === "scroll") return true; } return false; };
      const small = [...main.querySelectorAll("button, a[href], select, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file])")].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 24; }).length;
      return {
        over: document.documentElement.scrollWidth - window.innerWidth,
        heading: [...main.querySelectorAll("h2")].filter(vis).map((h) => h.textContent.trim())[0] ?? "",
        // 1.3.2.1: the page's name is the same size on every page (22px).
        size: (() => { const h = [...main.querySelectorAll("h2")].filter(vis)[0]; return h ? Math.round(parseFloat(getComputedStyle(h).fontSize)) : 0; })(),
        // 1.3.2.3: the saved time is only ever in the page's footer, and the footer is the last thing on the page.
        footer: (() => { const f = [...document.querySelectorAll('[data-testid="page-footer"]')], at = [...document.querySelectorAll('[data-testid="saved-at"]')]; return f.length > 1 || at.length > 1 || at.some((e) => !e.closest('[data-testid="page-footer"]')) || (f.length === 1 && f[0] !== main.lastElementChild) ? `${f.length} footer, ${at.length} saved time` : ""; })(),
        text: main.innerText.trim().length,
        loose: tables.filter((t) => !t.classList.contains("card-list") && !scrolls(t)).length,
        back: !!document.querySelector('[data-testid="function-back"]'),
        // The "How this works" line must not say again what the line above it already says (six words in a row).
        repeat: (() => {
          const words = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
          for (const n of main.querySelectorAll('[data-testid^="how-"]')) {
            if (!vis(n) || /-body$/.test(n.getAttribute("data-testid"))) continue;
            const above = words(n.previousElementSibling?.textContent).join(" "), mine = words(n.firstChild?.textContent);
            for (let i = 0; i + 6 <= mine.length; i++) if (above.includes(mine.slice(i, i + 6).join(" "))) return true;
          }
          return false;
        })(),
        small,
        // 1.3.3: nothing says "Portfolio Picker" (it is "Working on:"); "Report a problem" is in every page's footer; the
        // firm's name is in the typeface of its mark; on a phone no field that changes data can be used and nothing
        // marked as an edit is shown (the phone rule, lib/phoneRule.js), on a computer no page is locked that way.
        picker: /portfolio picker/i.test(document.body.innerText) || !/Working on:/.test(document.body.innerText),
        report: document.querySelectorAll('[data-testid="page-footer"] [data-testid="report-problem"]').length,
        firm: (() => { const n = document.querySelector('[data-testid="firm-name-text"]'); return n ? getComputedStyle(n).fontFamily : ""; })(),
        phoneView: !!document.querySelector('[data-testid="page-panel"].phone-view'),
        // 1.3.3.1: with nobody else of the firm on the page, no page shows the "is also on this" badge or its question.
        presence: document.querySelectorAll('[data-testid="presence-badge"], [data-testid="save-ask"], [data-testid="save-anyway"]').length,
        // 1.3.3.2: a page's Reset is always named "Reset", is the size of Return Stress Testing's and says what it does
        // (components/ResetButton.jsx, lib/reset.js). The only other buttons that may start with "Reset" are Reset all
        // (Return Stress Testing), Reset to flat (the Underwriter's SOFR curve) and Reset to market (a choice of a rate cap's
        // renewal strike, not a button that resets anything). On a phone a page's Reset is not shown, except Return Stress Testing's: a replay can be run on a phone and
        // moves the factors, so its Reset stays (at the phone's 40px button height).
        reset: (() => {
          const out = [];
          for (const b of [...main.querySelectorAll("button")].filter(vis)) {
            const t = b.textContent.trim();
            if (b.matches("[data-reset]")) { const r = b.getBoundingClientRect(); if (t !== "Reset" || Math.round(r.height) !== (innerWidth < 640 ? 40 : 36) || !b.title) out.push(`"${t}" ${Math.round(r.height)}px`); }
            else if (/^reset\b/i.test(t) && !["Reset all", "Reset to flat", "Reset to market"].includes(t)) out.push(`"${t}" is not the page's Reset`);
          }
          return out.join(", ");
        })(),
        resets: [...main.querySelectorAll("[data-reset]")].filter(vis).map((b) => b.getAttribute("data-reset")),
        resetsOnPhone: [...main.querySelectorAll("[data-reset][data-edit]")].filter(vis).length,
        usable: [...document.querySelectorAll('[data-testid="page-panel"] :is(input, select, textarea)')].filter((e) => vis(e) && !e.disabled && !e.matches("[data-view]") && e.getAttribute("type") !== "search" && getComputedStyle(e).pointerEvents !== "none").length,
        edits: [...document.querySelectorAll('[data-testid="page-panel"] :is([data-edit], .upload-btn, input[type=file], input[type=range])')].filter(vis).length,
      };
    });
    if (m.over > 1) bad.wide.push(`${name} (+${m.over}px)`);
    if (!m.heading) bad.heading.push(name);
    if (m.heading && m.size !== 22) bad.size.push(`${name} (${m.size}px)`);
    if (m.text < 40) bad.blank.push(name);
    if (W < 640 && m.loose) bad.cards.push(`${name} (${m.loose})`);
    if (!home && !m.back) bad.back.push(name);
    if (m.repeat) bad.repeat.push(name);
    if (m.footer) bad.footer.push(`${name} (${m.footer})`);
    if (m.picker) bad.picker.push(name);
    if (m.report !== 1) bad.report.push(`${name} (${m.report})`);
    if (m.presence) bad.presence.push(name);
    if (m.reset || (W < 640 && m.resetsOnPhone)) bad.reset.push(`${name} (${m.reset || `${m.resetsOnPhone} shown on a phone`})`);
    for (const r of m.resets) resetSeen.add(r);
    if (!/^Georgia/.test(m.firm)) bad.firm.push(`${name} (${m.firm})`);
    if (W < 640 ? (!m.phoneView || m.usable > 0 || m.edits > 0) : m.phoneView) bad.phone.push(`${name} (${m.phoneView ? "" : "not locked, "}${m.usable} usable, ${m.edits} edit buttons)`);
  };
  for (const g of TAB_GROUPS.filter((x) => x.tabs.length)) {
    // The function's home page: its name in the menu.
    await FX.saveLoadUpgrade(p);
    await FX.showMenu(p);
    await p.getByTestId("function-area").filter({ hasText: g.label }).first().click();
    await p.waitForTimeout(500);
    check((await p.getByTestId("function-home").getAttribute("data-function").catch(() => null)) === g.label && (await p.getByTestId("work-on-page").count()) > 0 && (await p.getByTestId("function-actions").count()) === 1, `${where}: ${g.label} has a home page with its pages to work on and its actions needed`);
    await measure(`${g.label} home`, { home: true });
    for (const t of g.tabs) {
      await FX.saveLoadUpgrade(p);
      await FX.openTab(p, t.label);
      await p.waitForTimeout(600);
      await measure(`${g.label} › ${t.label}`);
    }
  }
  // An item on a function's home page names its asset: pressed with "All portfolios" chosen, it opens its page on
  // that asset and asks nothing.
  {
    await FX.saveLoadUpgrade(p);
    await p.getByTestId("working-on").selectOption(""); await p.waitForTimeout(500);
    await FX.showMenu(p);
    await p.getByTestId("function-area").filter({ hasText: "Asset Management" }).first().click(); await p.waitForTimeout(600);
    const more = p.getByTestId("function-home").getByTestId("function-actions-all");
    if ((await more.count()) && /^Show all/.test(await more.innerText())) { await more.click(); await p.waitForTimeout(200); }
    // An item about one asset has the asset's name in it (an item about several assets, such as "9 assets without a
    // valuation", names none, and its page rightly asks for a portfolio).
    const names = data.deals.filter((d) => /^sample-deal-/.test(d.id)).map((d) => d.inputs.propertyName).filter(Boolean);
    const acts = p.getByTestId("function-home").getByTestId("function-action"), texts = await acts.allInnerTexts();
    const i = texts.findIndex((t) => names.some((nm) => t.includes(nm))), asset = i < 0 ? "" : names.find((nm) => texts[i].includes(nm));
    const what = i < 0 ? "" : texts[i].replace(/\s+/g, " ").slice(0, 70);
    if (i >= 0) { await acts.nth(i).click(); await p.waitForTimeout(900); }
    const asked = (await p.getByTestId("choose-portfolio").count()) + (await p.getByTestId("choose-asset").count());
    // The picker moves to the asset's portfolio only in a firm with more than one (tests/e2e/design120.e2e.cjs has two).
    const portfolios = (await p.getByTestId("working-on").locator("option").count()) - 1;
    check(i >= 0 && asked === 0 && (await p.getByTestId("function-home").count()) === 0 && (await p.getByTestId("function-back").count()) === 1 && (await p.getByTestId("working-on").inputValue()) === (portfolios > 1 ? "Model Fund I" : "") && (await main.innerText()).includes(asset), `${where}: an action about one asset on Asset Management's home page opens its page on that asset, asking nothing (${what}; ${portfolios} portfolio${portfolios === 1 ? ", so the picker stays on All portfolios" : `s, picker: ${await p.getByTestId("working-on").inputValue()}`})`);
  }
  const left = (k) => bad[k].filter((x) => !(KNOWN[k] ?? []).some((n) => x.startsWith(n)));
  // The count is lib/tabs.js's own: every page of every function, and one home page per function.
  const groupsWithPages = TAB_GROUPS.filter((x) => x.tabs.length), wantPages = groupsWithPages.reduce((n, x) => n + x.tabs.length, 0) + groupsWithPages.length;
  check(pages === wantPages && wantPages >= 45 + 7, `${where}: every page and every function home page was opened (${pages} of ${wantPages})`);
  check(left("wide").length === 0, `${where}: no page is wider than the screen (${left("wide").join("; ")})`);
  check(left("heading").length === 0, `${where}: every page has its name as a heading (${left("heading").join("; ")})`);
  check(left("size").length === 0, `${where}: every page's name is the same size, 22px (${left("size").join("; ")})`);
  check(left("footer").length === 0, `${where}: the saved time is only in the page's footer, the last thing on every page (${left("footer").join("; ")})`);
  check(left("blank").length === 0, `${where}: no page opens empty on the sample firm (${left("blank").join("; ")})`);
  check(left("back").length === 0, `${where}: every page of a function has the way back to the function's home (${left("back").join("; ")})`);
  if (W < 640) check(left("cards").length === 0, `${where}: every table is cards, or scrolls inside its own box (${left("cards").join("; ")})`);
  check(left("repeat").length === 0, `${where}: no page says the same line twice under its heading (${left("repeat").join("; ")})`);
  check(left("picker").length === 0, `${where}: every page says "Working on:" and none says Portfolio Picker (${left("picker").join("; ")})`);
  check(left("report").length === 0, `${where}: "Report a problem" is in every page's footer, once (${left("report").join("; ")})`);
  check(left("firm").length === 0, `${where}: the firm's name is in the typeface of its mark (${left("firm").slice(0, 2).join("; ")})`);
  check(left("phone").length === 0, W < 640 ? `${where}: the phone rule on every page: locked, no field that changes data can be used, no edit button shown (${left("phone").join("; ")})` : `${where}: no page is locked by the phone rule (${left("phone").join("; ")})`);
  check(left("presence").length === 0, `${where}: working alone, no page shows the "is also on this" badge (${left("presence").join("; ")})`);
  check(left("reset").length === 0, `${where}: a page's Reset is named "Reset", looks the same on every page, and is not shown on a phone (${left("reset").join("; ")})`);
  if (W >= 640) check(["impact", "valuation", "stress", "refiplanner", "distribute", "sellhold"].every((r) => resetSeen.has(r)), `${where}: the pages where figures are tried out each showed their Reset (${[...resetSeen].join(", ")})`);
  check(errs.length === 0, `${where}: no page errors (${errs.join(" | ").slice(0, 300)})`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch();
  await walk(b, 390);
  await walk(b, 1280);
  await b.close();
  console.log(`${fails ? "FAILED" : "ok"}: ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
