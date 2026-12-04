// 1.3.3.5, the testing overhaul (the user, 12/4, after a stress slider that changed nothing: "The whole point of
// the end-to-end test is to identify the user facing gaps."). Every list, slider, tick box, tab and fold on every
// page (lib/tabs.js) of the loaded sample firm is used, and the page must change. A slider must change something
// outside its own row: a slider that only moves its own label is the defect this was written for.
// Buttons are not pressed here (they save, upload and delete; each feature's own suite presses its buttons).
// KNOWN lists a control that rightly changes nothing, with the reason; it only ever gets shorter.
const { chromium } = require("playwright");
const FF = require("./fullFirm.cjs");
let pass = 0, fail = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); c ? pass++ : fail++; };
const KNOWN = [
  // page › control: why it may change nothing. Each was replayed by hand on 12/4 with every choice tried.
  // A choice on a form: it is used when the form's button is pressed or a file is chosen (each form's own suite presses it).
  'Acquisitions › Pipeline › list "Upload source"',
  'Acquisitions › Acquisition Documents › list "Upload for deal"',
  'Acquisitions › Acquisition Documents › list "Upload type"',
  'Asset Management › Asset Business Plan › list "Unit to place"',
  'Dispositions › Assets for Sale › list "Sale asset"',
  'Dispositions › Assets for Sale › list "Sale reason"',
  'Portfolio Management › Distribution Analysis › list "Distribution basis"', // % or $ for the box beside it
  // Picks what the buttons beside it open; nothing else shows until one is pressed (docs/OPEN_LIST.md K27).
  'Acquisitions › IC Memos › list "Memo deal"',
  'Dispositions › IC Memos › list "Memo sale"',
  // The two bases are the same until another pipeline asset is ticked.
  'Acquisitions › Portfolio Impact › list "Compare against"',
  // The sample firm has no closed or withdrawn sale to show (docs/OPEN_LIST.md S8, closes in 1.3.3.5.2).
  'Dispositions › Assets for Sale › tick box "Include closed and withdrawn"',
  'Dispositions › Offers › tick box "Include closed and withdrawn"',
  // Model Fund I has no outside GP; the box matters on "All portfolios" (docs/OPEN_LIST.md T15).
  'Finance › GP Economics › tick box "Show portfolios with an outside GP',
];
const isKnown = (page, what) => KNOWN.some((k) => `${page} › ${what}`.includes(k));
const knownUsed = new Set();

// The page as a person sees it, WITHOUT the control being used and its own row: the change must be somewhere else.
// (Review of this test, 12/4: with the control's own value in the print, a tick box that ticks and does nothing
// passed.) The row is the largest box around the control that holds no other control of its kind; for a slider it
// takes in the number box, the "+5%" label and the odds line beside it.
const print = (p, index, sel) => p.evaluate(([sel, index]) => {
  const main = document.querySelector("main");
  const e = index == null ? null : document.querySelectorAll(sel)[index];
  let row = null;
  if (e) {
    const kind = e.tagName === "SUMMARY" ? "details" : e.getAttribute("role") === "tab" ? "[role=tab]" : e.type === "range" ? "input[type=range]" : e.tagName === "SELECT" ? "select" : `input[type=${e.type}]`;
    row = e;
    if (e.tagName !== "SUMMARY" && e.getAttribute("role") !== "tab") for (let a = e.parentElement; a && a !== main && a.querySelectorAll(kind).length === 1 && a.innerText.length < 400; a = a.parentElement) row = a;
  }
  const hide = row ? [row, e] : [];
  const inRow = (x) => hide.some((h) => h === x || h.contains(x));
  const shown = [];
  const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  // A closed fold keeps its boxes on the page; checkVisibility knows its text is hidden.
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.nodeValue.trim() || inRow(n.parentElement)) continue; const el = n.parentElement; if (el.closest("script,style") || !el.checkVisibility()) continue; shown.push(n.nodeValue.trim()); }
  const fields = [...main.querySelectorAll("input, select, textarea")].filter((x) => !inRow(x)).map((x) => (x.type === "checkbox" || x.type === "radio" ? x.checked : x.value)).join("¦");
  const state = [...document.querySelectorAll("[aria-pressed],[aria-expanded],[aria-selected]")].filter((x) => !inRow(x)).map((x) => (x.getAttribute("aria-pressed") || "") + (x.getAttribute("aria-expanded") || "") + (x.getAttribute("aria-selected") || "")).join("");
  return [shown.join("|"), fields, state].join("§");
}, [sel, index]);

// The page is looked at for up to three seconds after a control is used: a list that sorts a long table, or a fold
// that works its figures when opened, takes a moment, more so on a busy machine (one look after 350 ms called 16
// pages' lists dead that were not).
const SEL = "main select, main input[type=range], main input[type=checkbox], main input[type=radio], main summary, main [role=tab]";
async function moved(p, i, before) {
  for (let t = 0; t < 8; t++) { await p.waitForTimeout(t ? 400 : 200); if ((await print(p, i, SEL)) !== before) return true; }
  return false;
}

(async () => {
  const b = await chromium.launch();
  const first = await FF.open(b, { width: 1280 });
  check(first.state.pressed && first.errs.length === 0, `the sample firm loaded (${first.docs.length} documents)${first.errs.length ? `: ${first.errs[0]}` : ""}`);
  const state = first.state;
  await first.ctx.close();
  let used = 0, sliders = 0;
  const only = process.env.CONTROLS_ONLY ? new RegExp(process.env.CONTROLS_ONLY) : null; // one page, when working on it
  for (const pg of FF.pages()) {
    const name = `${pg.area} › ${pg.label}`;
    if (only && !only.test(name)) continue;
    const f = await FF.open(b, { width: 1280, state });
    const p = f.p;
    const go = () => FF.goto(p, pg.area, pg.label, { portfolio: "Model Fund I" });
    await go();
    const total = await p.locator(SEL).count();
    const dead = []; let tried = 0;
    if (total > 80) console.log(`note: ${name} has ${total} controls; the first 80 are used`);
    for (let i = 0; i < total && i < 80; i++) {
      const el = p.locator(SEL).nth(i);
      if (!(await el.isVisible().catch(() => false)) || !(await el.isEnabled().catch(() => false))) continue;
      const info = await el.evaluate((e) => ({ tag: e.tagName, type: e.type || "", text: (e.getAttribute("aria-label") || e.title || e.closest("label")?.innerText || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50), opts: e.tagName === "SELECT" ? [...e.options].filter((o) => !o.disabled).map((o) => o.value) : null, val: e.value, on: e.getAttribute("aria-selected") === "true" }));
      if (info.on) continue; // the tab already open
      const what = `${info.tag === "SELECT" ? "list" : info.type === "range" ? "slider" : info.type === "checkbox" ? "tick box" : info.type === "radio" ? "choice" : info.tag === "SUMMARY" ? "fold" : "tab"} "${info.text}"`;
      const slider = info.type === "range";
      const before = await print(p, i, SEL);
      let changed = false, back = null;
      try {
        if (info.tag === "SELECT") {
          const others = info.opts.filter((v) => v !== info.val).slice(0, 3);
          if (!others.length) continue;
          for (const v of others) { await el.selectOption(v, { timeout: 2000 }); if (await moved(p, i, before)) { changed = true; break; } }
        } else if (slider) {
          await el.focus();
          for (const key of ["ArrowRight", "ArrowLeft"]) { for (let k = 0; k < 3; k++) await p.keyboard.press(key); if (await moved(p, i, before)) { changed = true; back = key === "ArrowRight" ? "ArrowLeft" : "ArrowRight"; break; } for (let k = 0; k < 3; k++) await p.keyboard.press(key === "ArrowRight" ? "ArrowLeft" : "ArrowRight"); }
        } else { await el.click({ timeout: 2000 }); changed = await moved(p, i, before); }
      } catch (e) { dead.push(`${what}: ${e.message.split("\n")[0].slice(0, 80)}`); tried++; continue; }
      tried++;
      if (!changed && !isKnown(name, what)) dead.push(what);
      // A control on the list that does change the page comes off the list: the list only gets shorter.
      { const k = KNOWN.find((x) => `${name} › ${what}`.includes(x)); if (k) knownUsed.add(k); if (k && changed) dead.push(`${what} is on the KNOWN list but changes the page: take it off`); }
      // What the change brought on screen (an opened fold, another tab) is read too.
      if (changed) { const r = await FF.scanPage(p); if (r.bad.length) dead.push(`${what} shows: ${r.bad.slice(0, 2).join(" | ")}`); if (info.type === "range") sliders++; }
      // Back to the page as it was, so the next control is the same one a person would see: a list goes back to its
      // first choice, a tick box and a fold are clicked again, a slider is moved back. (12/4: a stage filter left on
      // "watching" showed one row, and every filter after it was called dead.)
      try {
        if (info.tag === "SELECT") { if ((await el.inputValue()) !== info.val) await el.selectOption(info.val, { timeout: 2000 }); }
        else if (slider && back) { await el.focus(); for (let k = 0; k < 3; k++) await p.keyboard.press(back); }
        else if (changed && (info.type === "checkbox" || info.tag === "SUMMARY")) await el.click({ timeout: 2000 });
      } catch { /* the control left the page with the change; the page is opened again below */ }
      if (changed) { await p.keyboard.press("Escape").catch(() => {}); await p.waitForTimeout(150); if ((await p.locator(SEL).count()) !== total) await go().catch(() => {}); }
    }
    used += tried;
    check(dead.length === 0 && f.errs.length === 0 && !(total > 0 && tried === 0), `${name}: each of its ${tried} lists, sliders, tick boxes, tabs and folds changes the page${dead.length ? `; nothing happened on: ${[...new Set(dead)].join("; ")}` : ""}${f.errs.length ? `; error: ${f.errs[0]}` : ""}`);
    await f.ctx.close();
  }
  if (!only) check(knownUsed.size === KNOWN.length, `every entry of the KNOWN list is still a control on its page${knownUsed.size === KNOWN.length ? "" : `; not found: ${KNOWN.filter((k) => !knownUsed.has(k)).join("; ")}`}`);
  if (!only) check(used > 150 && sliders >= 6, `controls were found and used (${used}), the stress sliders among them (${sliders} sliders moved the page)`);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
