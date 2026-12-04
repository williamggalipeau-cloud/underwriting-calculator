// 1.3.3.5, the picture pass. A picture of every page of the fully loaded sample firm, on a phone and on a computer,
// and a comparison with the pictures of the release before, so a page that changed without being meant to is seen
// by Claude before the user sees it. Not run by GitHub: it is part of every release's end-to-end test (docs/TESTING.md).
//
//   npm run build && node -r ./tests/e2e/clock.cjs scripts/picture-pass.cjs take <folder>        this build's pictures
//   node scripts/picture-pass.cjs compare <folder of the release before> <folder of this one>   which pages changed
//
// The release before: `git worktree add ../prev v1.3.3.4`, build it there, and `take` with OUT=../prev/out.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..");
const { chromium } = require("playwright");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function take(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const port = Number(process.env.PICTURE_PORT || 8791);
  const server = await require(R + "/tests/serve.cjs").serve(port, process.env.OUT ? path.resolve(process.env.OUT) : undefined);
  process.env.BASE_URL = `http://localhost:${port}/underwriting-calculator/`;
  const FF = require(R + "/tests/e2e/fullFirm.cjs");
  const b = await chromium.launch();
  let state = null, n = 0;
  for (const [where, width, height] of [["computer", 1280, 900], ["phone", 390, 844]]) {
    const firm = await FF.open(b, { width, height, state });
    state = firm.state;
    const p = firm.p;
    // The clock on the page and the saved time change from run to run: hidden, so only the page itself is compared.
    const shot = async (name) => { await p.addStyleTag({ content: '[data-testid="saved-at"], [data-testid="page-footer"] { visibility: hidden !important; }' }).catch(() => {}); await p.screenshot({ path: path.join(dir, `${where}--${slug(name)}.png`), fullPage: true }); n++; };
    await shot("home");
    for (const pg of FF.pages()) {
      await FF.goto(p, pg.area, pg.label, { portfolio: "Model Fund I" });
      await shot(`${pg.area} ${pg.label}`);
    }
    await firm.ctx.close();
  }
  await b.close(); server.close();
  console.log(`${n} pictures in ${dir}`);
}

async function compare(a, b) {
  const names = [...new Set([...fs.readdirSync(a), ...fs.readdirSync(b)])].filter((f) => f.endsWith(".png")).sort();
  const br = await chromium.launch(), p = await (await br.newContext()).newPage();
  const changed = [], same = [];
  for (const f of names) {
    const fa = path.join(a, f), fb = path.join(b, f);
    if (!fs.existsSync(fa)) { changed.push(`${f}: new page`); continue; }
    if (!fs.existsSync(fb)) { changed.push(`${f}: page gone`); continue; }
    const ba = fs.readFileSync(fa), bb = fs.readFileSync(fb);
    if (ba.equals(bb)) { same.push(f); continue; }
    const r = await p.evaluate(async ([x, y]) => {
      const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/png;base64," + s; });
      const [i, k] = await Promise.all([load(x), load(y)]);
      const w = Math.max(i.width, k.width), h = Math.max(i.height, k.height);
      const px = (im) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0); return g.getImageData(0, 0, w, h).data; };
      const d1 = px(i), d2 = px(k); let diff = 0, top = -1, bottom = -1;
      for (let q = 0; q < d1.length; q += 4) if (Math.abs(d1[q] - d2[q]) + Math.abs(d1[q + 1] - d2[q + 1]) + Math.abs(d1[q + 2] - d2[q + 2]) > 24) { diff++; const row = Math.floor(q / 4 / w); if (top < 0) top = row; bottom = row; }
      return { pct: (diff / (w * h)) * 100, heights: [i.height, k.height], top, bottom };
    }, [ba.toString("base64"), bb.toString("base64")]);
    if (r.pct < 0.01 && r.heights[0] === r.heights[1]) same.push(f);
    else changed.push(`${f}: ${r.pct.toFixed(2)}% of the picture differs, from ${r.top}px to ${r.bottom}px down the page${r.heights[0] !== r.heights[1] ? `; the page is ${r.heights[1] - r.heights[0] > 0 ? "longer" : "shorter"} by ${Math.abs(r.heights[1] - r.heights[0])}px` : ""}`);
  }
  await br.close();
  console.log(`${same.length} pages look the same; ${changed.length} differ:`);
  for (const c of changed) console.log("  " + c);
}

const [cmd, x, y] = process.argv.slice(2);
(cmd === "take" && x ? take(path.resolve(x)) : cmd === "compare" && x && y ? compare(path.resolve(x), path.resolve(y)) : Promise.reject(new Error("usage: picture-pass.cjs take <folder> | compare <before> <after>"))).then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });
