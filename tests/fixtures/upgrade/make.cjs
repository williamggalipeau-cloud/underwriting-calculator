// Makes an upgrade fixture: the base firm (firm-base.json.gz) after a released version's automatic sample load.
// Run it against a build of THAT release, with the tests' fixed clock:
//   in a checkout of the release: npm ci && npm run build, then add a one-line suite tests/e2e/zzmake.e2e.cjs
//     require("<this repository>/tests/fixtures/upgrade/make.cjs");
//   and run   MAKE_NAME=firm-at-1.3.3.5.1.json.gz MAKE_TARGET=34 node tests/run-e2e.cjs zzmake
// MAKE_TARGET is that release's sample data version: the fixture is written only when the load reached it.
// MAKE_PRESS=1 also presses "Load Model Fund I" and "Load test scenario" (the firm as the user loaded theirs).
const { chromium } = require("playwright");
const UP = require("../../e2e/upgradeFirm.cjs");
const FX = require("../../e2e/fixture.cjs");
(async () => {
  const name = process.env.MAKE_NAME;
  const target = Number(process.env.MAKE_TARGET);
  if (!name || !target) throw new Error("MAKE_NAME and MAKE_TARGET must be set");
  const b = await chromium.launch();
  const press = async (p) => {
    for (const re of [/^Load Model Fund I/, /^Load test scenario/]) {
      await FX.openSetup(p); await FX.setupTab(p, "firm");
      const sm = p.getByTestId("sample-data-menu");
      await sm.getByRole("button", { name: /Sample data/ }).click(); await p.waitForTimeout(300);
      await sm.getByRole("menuitem", { name: re }).click();
      await p.waitForTimeout(re.test("Load Model Fund I") ? 90000 : 8000);
      await FX.saveLoadUpgrade(p).catch(() => {});
    }
  };
  const r = await UP.load(b, UP.read("firm-base.json.gz"), { act: process.env.MAKE_PRESS ? press : null, maxMs: 400000, target });
  await b.close();
  if (r.errs.length === 0 && r.versionSeen === target) UP.write(name, r.rows);
  console.log(`${r.errs.length === 0 && r.versionSeen === target ? "PASS" : "FAIL"} wrote ${name}: sample data version ${r.versionSeen}, ${r.rows.length} records, ${r.errs.length} page errors ${r.errs[0] ?? ""}`);
  process.exit(r.errs.length === 0 && r.versionSeen === target ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
