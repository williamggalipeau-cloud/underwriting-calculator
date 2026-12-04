// 1.3.3.5.2 (sample data version 35): the automatic load on a firm exactly as the released 1.3.3.5.1 left it
// (version 34), against a firm the new version builds fresh from the same starting point. Everything below is
// checked on what is SAVED (AGENTS.md, "No manual loading": 1.1.13 and 1.1.17 each lost data that only the builder's
// tests covered).
//
// What version 35 must do to a firm at 34 that never pressed "Load Model Fund I":
//   - add what only that button added (open list S1): submarkets, statistics and the made-up data service, valuations,
//     business plans with actuals, prospects, TI jobs, photos and comps, the three sample pipeline deals;
//   - the sample sales as opportunistic sales started on their broker opinion's day; one withdrawn sale (S8);
//   - the sold sample asset as closing a sale leaves it (E55); "vacant since" no later than the purchase (E43);
//   - the sample commitments of the joint venture and separate account, $85M and $30M (E32);
//   - the sample capital record and the stored sample records rebuilt (E30, E31).
// And what it must NOT touch: a figure, sale, plan or capital entry of the person's own. A second open saves nothing.
//
// Fixtures (fictional sample data, tests/fixtures/upgrade; made by make.cjs there on a build of 1.3.3.5.1):
//   firm-base.json.gz                 Model Fund I's nine assets before any load
//   firm-at-1.3.3.5.1.json.gz         the same firm after the released 1.3.3.5.1 loaded it by itself
//   firm-at-1.3.3.5.1-loaded.json.gz  the same, with "Load Model Fund I" and "Load test scenario" pressed (as the user's firm)
const { chromium } = require("playwright");
const UP = require("./upgradeFirm.cjs");
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const M = (x) => `$${(Number(x) / 1e6).toFixed(2)}M`;
const byKey = (rows) => new Map(rows.filter((r) => !r.deleted).map((r) => [`${r.kind}/${r.key}`, r]));
const copy = (x) => JSON.parse(JSON.stringify(x));

(async () => {
  const b = await chromium.launch();
  const at34 = UP.read("firm-at-1.3.3.5.1.json.gz");
  check(at34.find((r) => r.kind === "fund" && r.key === "Model Fund I").data.sampleDataVersion === 34, "control: the fixture is a firm at sample data version 34");
  const before = byKey(copy(at34));
  check((before.get("deal/sample-deal-1").data.inputs.dispositions ?? []).length === 0 && before.get("fund/Sample Industrial Venture I").data.targetEquity === 80000000 && before.get("deal/sample-deal-2").data.inputs.dispositions[0].reason === "plan_complete",
    "control: at 34 Airport Flex Park has no sale, the joint venture's commitments are $80M and the sample sales read \"Business plan complete\"");

  // 1. The plain firm, upgraded, against a fresh one.
  const up = await UP.load(b, copy(at34));
  const fresh = await UP.load(b, UP.read("firm-base.json.gz"));
  check(up.versionSeen === 35 && fresh.versionSeen === 35 && up.errs.length + fresh.errs.length === 0, `both firms reach sample data version 35 with no page errors (${up.versionSeen}, ${fresh.versionSeen}${up.errs[0] ? `; ${up.errs[0]}` : ""}${fresh.errs[0] ? `; ${fresh.errs[0]}` : ""})`);
  const U = byKey(up.rows), F = byKey(fresh.rows);
  const keys = [...F.keys()].filter((k) => /^(deal\/sample-|fund\/|valuation\/)/.test(k));
  check(keys.length >= 25 && keys.every((k) => U.has(k)), `the upgraded firm has every sample asset, portfolio and set of marks the fresh one has (${keys.length}; missing: ${keys.filter((k) => !U.has(k)).join(", ") || "none"})`);
  // Left as they are on purpose (each a rule of the load, not a lost figure):
  const LEFTOVER = new RegExp([
    "quick\\.forwardCurve", "^quick \\(only in the upgraded firm\\)$",
    "sampleDocsRemovedFor",
  ].join("|"));
  const stale = [];
  for (const k of keys) {
    if (!U.has(k)) continue;
    const out = [];
    UP.diff(U.get(k).data, F.get(k).data, "", out);
    for (const p of out) { const line = `${k}: ${p}`; if (!UP.NOISE.test(p.replace(/ \(only.*$/, "").replace(/\[length.*$/, "")) && !LEFTOVER.test(p)) stale.push(line); }
  }
  check(stale.length === 0, `no saved sample figure differs from a fresh firm's after the upgrade (${stale.length}${stale.length ? `: ${stale.slice(0, 25).join(" | ")}` : ""})`);

  // 2. What version 35 adds to a firm that never pressed "Load Model Fund I" (open list S1), read from the saved
  // records themselves. The fixture firm was made from one that had pressed it, so the things only the button added
  // are taken off first: plans, submarket tags, photos, comps, prospects, jobs, the market data and the valuations.
  const bare = copy(at34);
  for (const r of bare) {
    if (r.kind === "deal" && /^sample-deal-\d+$/.test(r.key)) { const { businessPlan, submarketId, assetMedia, salesComps, leasing, leasingManager, construction, research, ...rest } = r.data.inputs; void businessPlan; void submarketId; void assetMedia; void salesComps; void leasing; void leasingManager; void construction; void research; r.data = { ...r.data, inputs: rest }; }
    if (r.kind === "settings") r.data = { ...r.data, comps: { ...(r.data.comps ?? {}), market: null }, pipeline: { ...(r.data.pipeline ?? {}), deals: (r.data.pipeline?.deals ?? []).filter((x) => !/^sample-pl-[123]$/.test(x.id)) } };
    if (r.kind === "valuation" && /^sample-deal-/.test(r.key)) r.deleted = true;
  }
  const B0 = byKey(copy(bare));
  check(!B0.has("valuation/sample-deal-1") && !B0.get("settings/main").data.comps.market && [...B0.values()].filter((r) => r.kind === "deal" && /^sample-deal-\d+$/.test(r.key)).every((r) => !r.data.inputs.businessPlan && !r.data.inputs.submarketId && !r.data.inputs.assetMedia && !r.data.inputs.leasing),
    "control: the bare firm holds no sample plan, submarket, photo, prospect, market data or valuation");
  const bareUp = await UP.load(b, bare);
  const BU = byKey(bareUp.rows);
  check(bareUp.versionSeen === 35 && bareUp.errs.length === 0, `the bare firm reaches version 35 with no page errors (${bareUp.versionSeen}${bareUp.errs[0] ? `; ${bareUp.errs[0]}` : ""})`);
  // The months a plan has actuals for, by hand: each whole calendar month after the month of purchase and before this one (11/2026 on the tests' clock).
  const fullMonths = (acq) => { const [y, m] = acq.split("-").map(Number); return Math.max(0, (2026 - y) * 12 + (11 - m) - 1); };
  const bareAssets = [...BU.values()].filter((r) => r.kind === "deal" && /^sample-deal-\d+$/.test(r.key)).map((r) => ({ id: r.key, ...r.data }));
  check(bareAssets.length === 9 && bareAssets.every((d) => { const bp = d.inputs.businessPlan; return (bp?.revisions ?? []).length === 1 && bp.revisions[0].by === "Sample data (fictional)" && Object.keys(bp.actuals ?? {}).length === fullMonths(d.inputs.acquisitionDate); }), `S1 saved: each of the nine assets has one sample plan revision, with actuals for every full month since its purchase, counted here from the dates (${bareAssets.filter((d) => (d.inputs.businessPlan?.revisions ?? []).length === 1).length} of ${bareAssets.length})`);
  check(bareAssets.every((d) => /^sample-sm-/.test(String(d.inputs.submarketId ?? ""))), `S1 saved: every sample asset is tagged to a sample submarket (${bareAssets.filter((d) => /^sample-sm-/.test(String(d.inputs.submarketId ?? ""))).length} of 9)`);
  check(bareAssets.every((d) => (d.inputs.assetMedia?.photos ?? []).length > 0 && (d.inputs.salesComps?.comps ?? []).length > 0), `S1 saved: every sample asset has photos and sales comps (${bareAssets.filter((d) => (d.inputs.assetMedia?.photos ?? []).length > 0).length} and ${bareAssets.filter((d) => (d.inputs.salesComps?.comps ?? []).length > 0).length} of 9)`);
  check(bareAssets.every((d) => (d.inputs.leasing?.prospects ?? []).some((x) => String(x.id).startsWith("sample-lp-")) || !(d.inputs.units ?? []).some((u) => u.leaseStatus !== "occupied")) && bareAssets.filter((d) => (d.inputs.construction?.jobs ?? []).length > 0).length >= 2, `S1 saved: sample prospects on the assets with space to let, and tenant improvement or capital jobs (${bareAssets.filter((d) => (d.inputs.leasing?.prospects ?? []).length).length} with prospects, ${bareAssets.filter((d) => (d.inputs.construction?.jobs ?? []).length > 0).length} with jobs)`);
  const st = BU.get("settings/main").data, mk = st.comps?.market ?? {};
  check((mk.submarkets ?? []).length === 9 && (mk.stats ?? []).length === 72, `S1 saved: 9 sample submarkets with 72 quarters of statistics (${(mk.submarkets ?? []).length}, ${(mk.stats ?? []).length})`);
  const pl = (st.pipeline?.deals ?? []).filter((r) => /^sample-pl-[123]$/.test(r.id));
  check(pl.length === 3 && pl.every((r) => ((r.underwritings ?? []).length || r.dealId)), `S1 saved: the three sample pipeline deals, each with an underwriting (${pl.length})`);
  check(["sample-deal-1", "sample-deal-2"].every((id) => BU.has(`valuation/${id}`) && Object.keys(BU.get(`valuation/${id}`).data ?? {}).length > 0), "S1 saved: valuations on the two sample assets held long enough to have them");
  const again0 = await UP.load(b, copy(bareUp.rows));
  check(again0.saves === 0, `a second open of that firm saves nothing (${again0.saves}${again0.saves ? `: ${[...new Set(again0.savedKeys)].slice(0, 8).join(", ")}` : ""})`);

  // 3. The other steps of version 35, on the plain firm.
  const mfAssets = [...U.values()].filter((r) => r.kind === "deal" && /^sample-deal-\d+$/.test(r.key)).map((r) => ({ id: r.key, ...r.data }));
  const owned = mfAssets.filter((d) => d.inputs.acquisitionDate && d.inputs.acquisitionDate <= new Date().toISOString().slice(0, 10));
  const sales = ["sample-deal-2", "sample-deal-3", "sample-deal-6"].map((id) => (U.get(`deal/${id}`).data.inputs.dispositions ?? []).find((s) => s.startedFrom === "Sample sale (fictional)"));
  check(sales.every((s) => s && s.reason === "opportunistic" && String(s.createdAt).startsWith("2026-11-02")), `saved: the three sample sales are opportunistic sales started on 11/2/2026, the day of their broker opinion (${sales.map((s) => `${s?.reason} ${String(s?.createdAt).slice(0, 10)}`).join("; ")})`);
  const w = (U.get("deal/sample-deal-1").data.inputs.dispositions ?? []);
  const a1 = U.get("deal/sample-deal-1").data.inputs, marks1 = U.get("valuation/sample-deal-1").data ?? {};
  const lastMark = Object.keys(marks1).filter((k) => /^\d{4}-\d\d-\d\d$/.test(k) && Number(marks1[k]?.value) > 0).sort().pop();
  check(w.length === 1 && w[0].id === "sample-sale-1-withdrawn" && w[0].stage === "withdrawn" && w[0].offers?.[0]?.price === a1.purchasePrice && w[0].bovs?.[0]?.price === marks1[lastMark]?.value,
    `S8 saved: Airport Flex Park has one withdrawn sale, its offer the price paid (${M(a1.purchasePrice)}) and its broker opinion the asset's own latest valuation (${M(marks1[lastMark]?.value)})`);
  const sold = U.get("deal/sample-jv-1").data.inputs, soldSale = (sold.dispositions ?? []).find((s) => s.stage === "closed");
  const yearsHeld = (Date.parse(`${soldSale?.closing?.date}T00:00:00Z`) - Date.parse(`${sold.acquisitionDate}T00:00:00Z`)) / 864e5 / 365.25;
  check(!!soldSale && sold.holdPeriodYears === Math.ceil(yearsHeld - 1e-9) && Math.abs(sold.realizedLoanPayoff - soldSale.closing.loanPayoff) < 0.005 && Math.abs(soldSale.closing.price - soldSale.closing.costs - soldSale.closing.loanPayoff - soldSale.closing.net) < 0.005,
    `E55 saved: the sold asset's hold is the year its sale fell in (${yearsHeld.toFixed(2)} years held, hold ${sold.holdPeriodYears}), its payoff is the closing statement's, and price less costs less payoff is the net`);
  const lateVacant = [...U.values()].filter((r) => r.kind === "deal" && /^sample-deal-/.test(r.key)).flatMap((r) => (r.data.inputs.units ?? []).filter((u) => u.leaseStatus !== "occupied" && !(u.laterLeases ?? []).length && !u.moveOut && u.vacantSince && r.data.inputs.acquisitionDate && u.vacantSince > r.data.inputs.acquisitionDate).map((u) => `${r.key} ${u.name}`));
  check(lateVacant.length === 0, `E43 saved: no unit vacant at purchase is "vacant since" a date after the purchase (${lateVacant.slice(0, 5).join(", ") || "none"})`);

  const jv = U.get("fund/Sample Industrial Venture I").data, sma = U.get("fund/Sample Separate Account A").data, mf = U.get("fund/Model Fund I").data, mfF = F.get("fund/Model Fund I").data;
  check(before.get("fund/Sample Industrial Venture I").data.targetEquity === 80000000 && jv.targetEquity === 85000000 && sma.targetEquity === 30000000, `E32 saved: the joint venture's commitments went from $80M to ${M(jv.targetEquity)} and the separate account's are ${M(sma.targetEquity)}`);
  const ca = mf.capitalActivity ?? [];
  // Independently: one line draw per sample asset bought by today, none for an asset bought later.
  const boughtIds = owned.map((d) => `sca-${d.id}`).sort();
  check(JSON.stringify(ca.map((a) => a.id).sort()) === JSON.stringify(boughtIds) && ca.every((a) => a.type === "draw" && a.amount > 0) && JSON.stringify(ca.map((a) => [a.id, a.date, a.amount])) === JSON.stringify((mfF.capitalActivity ?? []).map((a) => [a.id, a.date, a.amount])),
    `E30 saved: Model Fund I's capital record is one sub line draw per asset bought by today (${ca.length} of ${owned.length}; ${boughtIds.length} expected), the same as a fresh firm's`);
  check(JSON.stringify(mf.reports?.issued?.map((x) => [x.id, x.returns ?? x.summary ?? null])) === JSON.stringify(mfF.reports?.issued?.map((x) => [x.id, x.returns ?? x.summary ?? null])) && JSON.stringify((mf.impactScenarios ?? []).map((x) => x.versions?.at(-1)?.result ?? x.result ?? null)) === JSON.stringify((mfF.impactScenarios ?? []).map((x) => x.versions?.at(-1)?.result ?? x.result ?? null)),
    "saved: the stored sample issued report and Portfolio Impact scenario hold the figures a fresh firm's do");

  // 4. A second open of the upgraded firm saves nothing.
  const again = await UP.load(b, copy(up.rows));
  check(again.saves === 0 && again.errs.length === 0, `a second open saves nothing (${again.saves} record${again.saves === 1 ? "" : "s"} saved${again.saves ? `: ${[...new Set(again.savedKeys)].slice(0, 8).join(", ")}` : ""})`);

  // 5. The person's own work is left exactly as it is.
  const mine = copy(at34), row = (kind, key) => mine.find((r) => r.kind === kind && r.key === key);
  row("fund", "Sample Industrial Venture I").data.targetEquity = 90000000;                      // commitments the person entered
  const mySale = { id: "my-sale", scope: "whole", unitIds: [], reason: "plan_complete", targetPrice: 15000000, stage: "marketing", startedFrom: "", bovs: [], offers: [], createdAt: "2026-11-20T12:00:00.000Z" };
  row("deal", "sample-deal-1").data.inputs.dispositions = [mySale];                              // the person's own sale on the asset the withdrawn sale goes to
  const r2 = row("deal", "sample-deal-2").data.inputs.dispositions.find((s) => s.startedFrom === "Sample sale (fictional)");
  r2.reason = "fund_life";                                                                       // a sale reason the person changed
  const myRows = [{ id: "ca-mine-1", date: "2026-01-30", type: "draw", amount: 2840000, purpose: "acq:sample-deal-1", notes: "" }, { id: "ca-mine-2", date: "2026-09-22", type: "call", amount: 30000000, purpose: "line-repay", notes: "" }];
  row("fund", "Model Fund I").data.capitalActivity = myRows;                                     // a capital record that is the person's own
  const ed = await UP.load(b, mine);
  const E = byKey(ed.rows);
  check(ed.versionSeen === 35 && ed.errs.length === 0, `the firm with the person's own work reaches version 35 with no page errors (${ed.versionSeen}${ed.errs[0] ? `; ${ed.errs[0]}` : ""})`);
  check(E.get("fund/Sample Industrial Venture I").data.targetEquity === 90000000, "commitments the person entered on the joint venture are kept ($90M), not set to the sample's $85M");
  const d1 = E.get("deal/sample-deal-1").data.inputs.dispositions;
  check(d1.length === 1 && d1[0].id === "my-sale" && d1[0].targetPrice === 15000000, "the person's own sale on Airport Flex Park is kept and no withdrawn sample sale is added beside it");
  check(E.get("deal/sample-deal-2").data.inputs.dispositions.find((s) => s.startedFrom === "Sample sale (fictional)").reason === "fund_life", "a sale reason the person changed is kept");
  check(JSON.stringify(E.get("fund/Model Fund I").data.capitalActivity) === JSON.stringify(myRows), "a capital record of the person's own is left exactly as it is");

  // 6. The firm as the user loaded theirs (both buttons pressed at 1.3.3.5.1): the test scenario's purchases get their entries.
  const loaded = UP.read("firm-at-1.3.3.5.1-loaded.json.gz");
  const L0 = byKey(copy(loaded));
  const tests0 = [...L0.values()].filter((r) => /^test-/.test(r.key)).map((r) => r.key);
  check(tests0.length === 3 && [...L0.values()].filter((r) => /^test-/.test(r.key)).every((r) => r.kind === "saved_deal") && !(L0.get("fund/Model Fund I").data.capitalActivity ?? []).some((a) => /^sca-test-/.test(a.id)), `control: at 34 the loaded firm holds the three test assets (${tests0.join(", ")}) and no capital entry for them (E31)`);
  const upL = await UP.load(b, copy(loaded));
  const L = byKey(upL.rows), caL = L.get("fund/Model Fund I").data.capitalActivity ?? [];
  check(upL.versionSeen === 35 && upL.errs.length === 0, `the loaded firm reaches version 35 with no page errors (${upL.versionSeen}${upL.errs[0] ? `; ${upL.errs[0]}` : ""})`);
  check(tests0.every((id) => caL.some((a) => a.id === `sca-${id}` && a.type === "draw" && a.amount > 0 && a.purpose === `acq:${id}`)), `E31 saved: each test asset's purchase has its sub line draw in the capital record (${caL.filter((a) => /^sca-test-/.test(a.id)).map((a) => `${a.id} ${M(a.amount)}`).join(", ")})`);
  const plansL = [...L.values()].filter((r) => r.kind === "deal" && /^sample-deal-\d+$/.test(r.key)).map((r) => [r.key, JSON.stringify(r.data.inputs.businessPlan?.actuals ?? null) === JSON.stringify(L0.get(`deal/${r.key}`).data.inputs.businessPlan?.actuals ?? null), (r.data.inputs.leasing?.prospects ?? []).length === (L0.get(`deal/${r.key}`).data.inputs.leasing?.prospects ?? []).length]);
  check(plansL.every(([, a, p]) => a && p), `on the loaded firm the sample actuals and prospects it already held are left as they were (${plansL.filter(([, a, p]) => !(a && p)).map(([k]) => k).join(", ") || "all nine"})`);
  const stL = L.get("settings/main").data, stL0 = L0.get("settings/main").data;
  check((stL.comps?.market?.submarkets ?? []).length === (stL0.comps?.market?.submarkets ?? []).length && (stL.pipeline?.deals ?? []).filter((r) => /^sample-pl-[123]$/.test(r.id)).length === 3, "on the loaded firm no submarket or sample pipeline deal is added twice");
  const againL = await UP.load(b, copy(upL.rows));
  check(againL.saves === 0, `a second open of the loaded firm saves nothing (${againL.saves}${againL.saves ? `: ${[...new Set(againL.savedKeys)].slice(0, 8).join(", ")}` : ""})`);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
