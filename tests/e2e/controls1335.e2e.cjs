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
  // page › control: why it may change nothing
];
const isKnown = (page, what) => KNOWN.some((k) => `${page} › ${what}`.includes(k));

// The page as a person sees it, apart from element `skip` (a slider's own row).
const print = (p, skipIndex, sel) => p.evaluate(([sel, skipIndex]) => {
  const main = document.querySelector("main");
  let own = "";
  if (skipIndex != null) { const e = document.querySelectorAll(sel)[skipIndex]; const row = e?.closest("label, li, tr, [data-slider-row]") ?? e?.parentElement; own = row?.innerText ?? ""; }
  const text = own ? main.innerText.split(own).join("") : main.innerText;
  const fields = [...main.querySelectorAll("input, select, textarea")].map((e, i) => (i === skipIndex && skipIndex != null && e.type === "range" ? "" : e.type === "checkbox" || e.type === "radio" ? e.checked : e.value)).join("¦");
  const state = [...document.querySelectorAll("[aria-pressed],[aria-expanded],[aria-selected],details")].map((e) => (e.getAttribute("aria-pressed") || "") + (e.getAttribute("aria-expanded") || "") + (e.getAttribute("aria-selected") || "") + (e.open ? "o" : "")).join("");
  return [text, fields, state, document.querySelectorAll("body *").length].join("§");
}, [sel, skipIndex]);

(async () => {
  const b = await chromium.launch();
  const first = await FF.open(b, { width: 1280 });
  check(first.state.pressed && first.errs.length === 0, `the sample firm loaded (${first.docs.length} documents)${first.errs.length ? `: ${first.errs[0]}` : ""}`);
  const state = first.state;
  await first.ctx.close();
  const SEL = "main select, main input[type=range], main input[type=checkbox], main input[type=radio], main summary, main [role=tab]";
  let used = 0;
  for (const pg of FF.pages()) {
    const name = `${pg.area} › ${pg.label}`;
    const f = await FF.open(b, { width: 1280, state });
    const p = f.p;
    const go = () => FF.goto(p, pg.area, pg.label, { portfolio: "Model Fund I" });
    await go();
    const total = await p.locator(SEL).count();
    const dead = []; let tried = 0;
    for (let i = 0; i < total && i < 80; i++) {
      const el = p.locator(SEL).nth(i);
      if (!(await el.isVisible().catch(() => false)) || !(await el.isEnabled().catch(() => false))) continue;
      const info = await el.evaluate((e) => ({ tag: e.tagName, type: e.type || "", text: (e.getAttribute("aria-label") || e.title || e.closest("label")?.innerText || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50), opts: e.tagName === "SELECT" ? [...e.options].filter((o) => !o.disabled).map((o) => o.value) : null, val: e.value, on: e.getAttribute("aria-selected") === "true" }));
      if (info.on) continue; // the tab already open
      const what = `${info.tag === "SELECT" ? "list" : info.type === "range" ? "slider" : info.type === "checkbox" ? "tick box" : info.type === "radio" ? "choice" : info.tag === "SUMMARY" ? "fold" : "tab"} "${info.text}"`;
      const slider = info.type === "range";
      const before = await print(p, slider ? i : null, SEL);
      let changed = false;
      try {
        if (info.tag === "SELECT") {
          const others = info.opts.filter((v) => v !== info.val).slice(0, 3);
          if (!others.length) continue;
          for (const v of others) { await el.selectOption(v, { timeout: 2000 }); await p.waitForTimeout(350); if ((await print(p, null, SEL)) !== before) { changed = true; break; } }
        } else if (slider) {
          await el.focus();
          for (const key of ["ArrowRight", "ArrowLeft"]) { for (let k = 0; k < 3; k++) await p.keyboard.press(key); await p.waitForTimeout(400); if ((await print(p, i, SEL)) !== before) { changed = true; break; } for (let k = 0; k < 3; k++) await p.keyboard.press(key === "ArrowRight" ? "ArrowLeft" : "ArrowRight"); }
        } else { await el.click({ timeout: 2000 }); await p.waitForTimeout(400); changed = (await print(p, null, SEL)) !== before; }
      } catch (e) { dead.push(`${what}: ${e.message.split("\n")[0].slice(0, 80)}`); tried++; continue; }
      tried++;
      if (!changed && !isKnown(name, what)) dead.push(what);
      // Back to the page as it was, so the next control is the same one a person would see.
      if (changed) { await p.keyboard.press("Escape").catch(() => {}); if ((await p.locator(SEL).count()) !== total) await go().catch(() => {}); }
    }
    used += tried;
    check(dead.length === 0 && f.errs.length === 0, `${name}: each of its ${tried} lists, sliders, tick boxes, tabs and folds changes the page${dead.length ? `; nothing happened on: ${[...new Set(dead)].join("; ")}` : ""}${f.errs.length ? `; error: ${f.errs[0]}` : ""}`);
    await f.ctx.close();
  }
  check(used > 150, `controls were found and used (${used})`);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
