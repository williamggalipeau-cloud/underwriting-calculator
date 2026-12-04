// 1.3.3.5.2, second upgrade test (from the test review of the release, docs/review-1.3.3.5.2/round1/tests.md T1-T3, T9):
//   1. every record kind of the upgraded firm against a fresh one, the firm's settings included (market data, the
//      data service's series, benchmarks, pipeline, workflows), not only assets, portfolios and valuations;
//   2. the load steps run a SECOND time over a firm they already ran on (the fund's version put back to 34) leave
//      every record as it was: no step adds twice;
//   3. the firm as the user holds theirs (both sample buttons pressed at 1.3.3.5.1), upgraded, against a firm where
//      the buttons are pressed on this version: its stale plans are rebuilt, not only left alone.
// Everything is read from what is SAVED. Fictional sample data; fixtures in tests/fixtures/upgrade.
const { chromium } = require("playwright");
const UP = require("./upgradeFirm.cjs");
const FX = require("./fixture.cjs");
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
// A deal made from a pipeline deal has an id made at random ("pl-<time>-<random>"): it is known by its pipeline deal.
const keyOf = (r) => (r.kind === "deal" && /^pl-\d+-[a-z0-9]+$/.test(r.key) ? `deal/pl-*-${r.data?.pipelineId ?? r.data?.inputs?.propertyName ?? r.data?.name}`
  : r.kind === "saved_deal" && /^test-\d+-[a-z0-9]+$/.test(r.key) ? `saved_deal/test-*-${r.data?.inputs?.propertyName ?? r.data?.name}` // a test scenario asset's snapshot: its id is made at random
  : `${r.kind}/${r.key}`);
const byKey = (rows) => new Map(rows.filter((r) => !r.deleted).map((r) => [keyOf(r), r]));
const copy = (x) => JSON.parse(JSON.stringify(x));
// Differences between two firms over every record (or those matching `only`), less what differs by run.
// `allow`: differences that are a rule of the load, each with its reason beside it where it is passed.
const differences = (A, B, { only = /./, allow = null, names } = {}) => {
  const out = [];
  for (const k of new Set([...A.keys(), ...B.keys()])) {
    if (!only.test(k)) continue;
    if (!A.has(k) || !B.has(k)) { out.push(`${k} (only in ${A.has(k) ? names[0] : names[1]})`); continue; }
    const d = [];
    UP.diff(norm(A.get(k).data), norm(B.get(k).data), "", d, names);
    for (const p of d) if (!UP.NOISE.test(p.replace(/ \(only.*$/, "").replace(/\[length.*$/, "")) && !RANDOM.test(p.replace(/ \(only.*$/, "")) && !(allow && allow.test(`${k}: ${p}`))) out.push(`${k}: ${p}`);
  }
  return out;
};
// Lists the load keeps in no fixed order are compared by their id; ids made at random on each load are left out.
const norm = (data) => { const x = JSON.parse(JSON.stringify(data ?? null), (k, v) => RANDOM_VALUE(v)); const byId = (xs) => (Array.isArray(xs) ? [...xs].sort((p, q) => String(p?.id ?? "").localeCompare(String(q?.id ?? ""))) : xs); if (x?.pipeline?.deals) x.pipeline.deals = byId(x.pipeline.deals); if (x?.workflows?.runs) x.workflows.runs = [...x.workflows.runs].sort((p, q) => runKey(p).localeCompare(runKey(q))); if (x?.inputs?.assetMedia?.floorPlan?.boxes) x.inputs.assetMedia.floorPlan.boxes = Object.values(x.inputs.assetMedia.floorPlan.boxes); return x; };
// A workflow run is known by its workflow and subject (its id is made at random).
const runKey = (r) => `${r?.workflowId}|${r?.subject?.kind}|${r?.subject?.id}`;
// Values made at random on each load: a delinquency tenant mapping's id and a test asset's purchase tag.
const RANDOM_VALUE = (v) => (typeof v === "string" ? v.replace(/^mtm-[a-z0-9]+-(\d+)$/, "mtm-*-$1").replace(/^acq:test-\d+-[a-z0-9]+$/, "acq:test-*") : v);
const RANDOM = /(^|\.)(unitId|unitIds(\.\d+)?)$|^workflows\.runs\.\d+\.id$/;
const kinds = (xs) => { const m = new Map(); for (const x of xs) { const k = x.replace(/\.\d+(?=\.|$| )/g, ".#").replace(/sample-[a-z]+-\d+|test-[a-z0-9-]+/g, "*"); m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort((p, q) => q[1] - p[1]).map(([k, n]) => `${k} x${n}`); };
const show = (xs, n = 60) => `${xs.length}${xs.length ? `: ${kinds(xs).slice(0, n).join(" | ")}` : ""}`;
const showOld = (xs, n = 30) => `${xs.length}${xs.length ? `: ${xs.slice(0, n).join(" | ")}` : ""}`;

(async () => {
  const b = await chromium.launch();
  const at34 = UP.read("firm-at-1.3.3.5.1.json.gz");
  const up = await UP.load(b, copy(at34));
  const fresh = await UP.load(b, UP.read("firm-base.json.gz"));
  check(up.versionSeen === 36 && fresh.versionSeen === 36 && up.errs.length + fresh.errs.length === 0, `the upgraded and the fresh firm reach version 36 with no page errors (${up.versionSeen}, ${fresh.versionSeen})`);
  const U = byKey(up.rows), F = byKey(fresh.rows);

  // 1. Every record, the settings included.
  const ALLOW1 = new RegExp([
    "^deal/[^:]+: quick\\.forwardCurve(\\.|\\[| |$)", // the rate curve an asset was last screened with: the screening's own, not a sample figure
    "^fund/[^:]+: sampleDocsRemovedFor( |$)",       // the marker of a clean-up an older version ran; a fresh firm never needed it
    "^local_log/",                   // the log of what was done on this device
  ].join("|"));
  const d1 = differences(U, F, { allow: ALLOW1, names: ["the upgraded firm", "the fresh firm"] });
  check(d1.length === 0, `no saved record of the upgraded firm differs from a fresh firm's, the firm's settings included (${show(d1)})`);
  const st = U.get("settings/main").data;
  const svc = st.comps?.market?.services ?? st.comps?.services ?? null;
  check(JSON.stringify(svc ?? {}).includes("noiGrowth"), "S7 saved: the sample data service on the upgraded firm carries its NOI growth series");
  const pl = (st.pipeline?.deals ?? []).filter((r) => /^sample-pl-/.test(String(r.id)));
  check(pl.length >= 3, `saved: the sample pipeline deals are on the upgraded firm (${pl.length})`);

  // 1.3.3.5.2.1 (version 36), read from what is SAVED on both firms. E44: the sample's records of the leases ended by
  // 11/27/2026 (worked by hand in tests/node/endedLeases133521.test.cjs): Airport Flex Park 001 renewed from 7/31/2026 at
  // $39.43, 002 to a new tenant from 12/1/2026 at $40.63, Route 9 Small Bay 001 and 002 renewed (9/17 and 11/17/2026),
  // Harbor Light Industrial 001 moved out at its 10/30/2026 lease end. R19: the joint venture's two screened pipeline
  // deals on 5.00%. Harbor Light's broker opinion of 11/2/2026 at $10,100,000 (after the move-out).
  for (const [name, X] of [["upgraded", U], ["fresh", F]]) {
    const unit = (id, n) => (X.get(`deal/${id}`)?.data?.inputs?.units ?? []).find((u) => u.name === n) ?? {};
    const ll = (id, n) => (unit(id, n).laterLeases ?? []).map((l) => `${l.kind} ${l.start} ${l.rentPSF}`).join();
    // The rent by hand from the saved asset's own market rent (in the app it is the firm's market data, not the node
    // default of tests/node/endedLeases133521.test.cjs): grown at its yearly rent growth from the closing to the lease's
    // start (whole months, plus the days over 30), 98% of it on a renewal.
    const a1i = X.get("deal/sample-deal-1")?.data?.inputs ?? {};
    const mo2 = (s) => { const [y1, m1, d1] = a1i.acquisitionDate.split("-").map(Number), [y2, m2, d2] = s.split("-").map(Number); return (y2 - y1) * 12 + (m2 - m1) + (d2 - d1) / 30; };
    const mkt = (s) => Number(a1i.rentPerSF) * Math.pow(1 + Number(a1i.annualRentEscalationPct) / 100, mo2(s) / 12);
    const want = `renewal 2026-07-31 ${(Math.round(mkt("2026-07-31") * 0.98 * 100) / 100)}`, want2 = `new 2026-12-01 ${Math.round(mkt("2026-12-01") * 100) / 100}`;
    check(Number(a1i.rentPerSF) > 0 && ll("sample-deal-1", "001") === want && ll("sample-deal-1", "002") === want2, `E44 saved on the ${name} firm: Airport Flex Park's renewal and new lease, at its market rent by hand (${ll("sample-deal-1", "001")}; ${ll("sample-deal-1", "002")}; by hand ${want}; ${want2})`);
    check(/^renewal 2026-09-17 /.test(ll("sample-deal-2", "001")) && /^renewal 2026-11-17 /.test(ll("sample-deal-2", "002")), `E44 saved on the ${name} firm: Route 9 Small Bay's two renewals (${ll("sample-deal-2", "001")}; ${ll("sample-deal-2", "002")})`);
    const mo = unit("sample-deal-3", "001").moveOut;
    check(mo?.date === "2026-10-30" && mo?.reason === "expired", `E44 saved on the ${name} firm: Harbor Light Industrial 001's move-out at its lease end (${JSON.stringify(mo)})`);
    const scr = [...X.values()].filter((r) => r.kind === "deal" && !r.deleted && /^sample-pl-jv-[12]$/.test(r.data?.pipelineId ?? "") && r.data?.linked);
    check(scr.length === 2 && scr.every((r) => r.data.quick?.exitCapPct === 5 && r.data.inputs?.exitCapRatePct === 5), `R19 saved on the ${name} firm: the joint venture's two screened deals on 5.00% (${scr.map((r) => `${r.data.quick?.exitCapPct}/${r.data.inputs?.exitCapRatePct}`).join(", ")})`);
    const sale = (X.get("deal/sample-deal-3")?.data?.inputs?.dispositions ?? [])[0];
    check(sale?.bovs?.[0]?.price === 10100000 && sale?.targetPrice === 10400000, `saved on the ${name} firm: Harbor Light's broker value $10,100,000 and list price $10,400,000 (${sale?.bovs?.[0]?.price}, ${sale?.targetPrice})`);
  }

  // 2. The steps run again over their own result.
  const again = copy(up.rows);
  for (const r of again) if (r.kind === "fund" && r.data?.sampleDataVersion) r.data.sampleDataVersion = 34;
  const re = await UP.load(b, again);
  const R = byKey(re.rows);
  const d2 = differences(R, U, { allow: /^local_log\//, names: ["the firm loaded twice", "the firm loaded once"] });
  check(re.versionSeen === 36 && re.errs.length === 0, `with its version put back to 34 the firm loads to 36 again with no page errors (${re.versionSeen}${re.errs[0] ? `; ${re.errs[0]}` : ""})`);
  check(d2.length === 0, `the version 35 and 36 steps run a second time leave every record as it was: nothing is added twice (${show(d2)})`);

  // 3. The user's firm (both buttons pressed at 1.3.3.5.1) against the buttons pressed on this version.
  let pressSeen = false;
  const press = async (p) => {
    let loadedMsg = false;
    p.on("dialog", (d) => { if (/Model Fund I loaded/.test(d.message())) loadedMsg = true; });
    for (const re2 of [/^Load Model Fund I/, /^Load test scenario/]) {
      await FX.openSetup(p); await FX.setupTab(p, "firm");
      const sm = p.getByTestId("sample-data-menu");
      await sm.getByRole("button", { name: /Sample data/ }).click(); await p.waitForTimeout(300);
      await sm.getByRole("menuitem", { name: re2 }).click();
      // As tests/e2e/fullFirm.cjs: Model Fund I's load is waited on until it says it is loaded, then saved.
      if (/Model Fund/.test(String(re2))) { for (let i = 0; i < 360 && !loadedMsg; i++) await p.waitForTimeout(500); await p.waitForTimeout(2000); }
      else await p.waitForTimeout(5000);
      await FX.saveLoadUpgrade(p).catch(() => {}); await p.waitForTimeout(1500);
      pressSeen = loadedMsg;
    }
  };
  const loaded = UP.read("firm-at-1.3.3.5.1-loaded.json.gz");
  const L0 = byKey(copy(loaded));
  const upL = await UP.load(b, copy(loaded));
  const pressed0 = await UP.load(b, UP.read("firm-base.json.gz"), { act: press, maxMs: 400000 });
  // Opened again, as a person's firm is the next day: the automatic load tops up what the buttons left (as tests/e2e/fullFirm.cjs).
  const pressed1 = await UP.load(b, pressed0.rows, { maxMs: 300000 });
  const pressed = { ...pressed1, versionSeen: pressed0.versionSeen, errs: [...pressed0.errs, ...pressed1.errs] };
  check(upL.versionSeen === 36 && pressed.versionSeen === 36 && upL.errs.length + pressed.errs.length === 0, `the user's firm upgraded, and a firm with both buttons pressed on this version, reach 36 with no page errors (${upL.versionSeen}, ${pressed.versionSeen}${upL.errs[0] ? `; ${upL.errs[0]}` : ""}${pressed.errs[0] ? `; ${pressed.errs[0]}` : ""})`);
  check(pressSeen, "control: the press of Load Model Fund I said the fund was loaded");
  const L = byKey(upL.rows), P = byKey(pressed.rows);
  // What differs by a known cause, each on the open list with the release that closes it. Each entry must still match a
  // difference (so the list only gets shorter), and the number they allow may only go down.
  const KNOWN3 = [
    // R14: "Load Model Fund I" pressed on a firm already at this version builds the sample plans before the asset's document
    // terms (the loan amount, the capital projects), and freezes the fund plan and the issued report from them; the
    // upgrade rebuilds them from the finished asset (what the pages of the user's firm show). With N9.
    "^fund/Model Fund I: (fundPlan\\.versions\\.|fundPlanTargets\\.(grossIrrPct|netIrrPct|netMultiple)$|reports\\.issued\\.\\d+\\.report\\.|distributions\\.proposals\\.|impactScenarios\\.\\d+\\.versions\\.\\d+\\.result\\.)",
    // R15: the detailed sample underwriting a firm made at 1.3.3.5.1 keeps that version's inputs (NOI, capex, reserves,
    // loan terms); the step adds them only where blank. Its exit cap is not among them (R16, fixed). The date an
    // underwriting was made (uwAt) is kept from 1.3.3.5.2 on.
    "^deal/sample-uw-sample-pl-2: (inputs|quick)\\.(noiYear1|noiGrowthPct|detail|noiByYear|noiByYearGrowthPct|leasingCostsByYear|closingCosts\\.loanOrigination(Pct)?|loanSizingConstraints\\.(minDSCREnabled|minDebtYieldEnabled)|capexBudget|capexLenderAmount|capitalProjects|capitalReserveAnnual)( \\(only in .*\\))?$",
    "^deal/sample-uw-sample-pl-[123]: uwAt \\(only in .*\\)$",
  ].map((x) => new RegExp(x));
  const KNOWN3_MAX = 282; // the differences the entries allowed when the list was made (12/4); only ever lowered
  const raw3 = differences(L, P, { allow: ALLOW1, names: ["the user's firm upgraded", "the firm pressed on this version"] });
  const d3 = raw3.filter((x) => !KNOWN3.some((k) => k.test(x)));
  const allowed3 = raw3.length - d3.length;
  const dead3 = KNOWN3.filter((k) => !raw3.some((x) => k.test(x)));
  check(dead3.length === 0 && allowed3 <= KNOWN3_MAX, `the known differences are all still there and no more of them than when listed (${allowed3} of at most ${KNOWN3_MAX}${dead3.length ? `; no longer needed, take off the list: ${dead3.map(String).join(" ")}` : ""})`);
  if (process.env.DIFF_ALL) require("fs").writeFileSync(process.env.DIFF_ALL, raw3.join("\n"));
  if (process.env.DIFF_OUT) {
    const get = (o, path) => path.split(".").reduce((v, k) => (v == null ? v : v[k]), o);
    const seen = new Map(), lines = [];
    for (const x of d3) { const kind = kinds([x])[0]; const n = seen.get(kind) ?? 0; seen.set(kind, n + 1); if (n >= 3) continue; const [k, path] = x.split(": "); const clean = (path ?? "").replace(/ \(only.*$/, "").replace(/\[length.*$/, ""); lines.push(`${x}\n    upgraded: ${JSON.stringify(get(norm(L.get(k)?.data), clean))?.slice(0, 300)}\n    pressed:  ${JSON.stringify(get(norm(P.get(k)?.data), clean))?.slice(0, 300)}`); }
    require("fs").writeFileSync(process.env.DIFF_OUT, lines.join("\n"));
  }
  check(d3.length === 0, `no saved record of the user's firm, upgraded, differs from a firm loaded with the buttons on this version (${show(d3, 40)})`);
  // The stale values the fixture is known to hold, each fixed on what is saved (open list E38, E43, E40).
  const a0 = L0.get("deal/sample-deal-1").data.inputs, a1 = L.get("deal/sample-deal-1").data.inputs;
  const rev = (inp) => inp.businessPlan?.revisions?.at(-1) ?? {};
  const waltOf = (r) => { const k = (r?.plan?.kpis ?? []).find((x) => x.key === "walt"); return Number.isFinite(Number(k?.target)) ? Number(k.target) : null; };
  // WALT at the 1/30/2026 closing by hand: each occupied unit's remaining years from closing, weighted by its rent.
  const closing = Date.parse(`${a1.acquisitionDate}T00:00:00Z`);
  let num = 0, den = 0;
  for (const u of a1.units ?? []) { const end = u.leaseEnd ? Date.parse(`${u.leaseEnd}T00:00:00Z`) : NaN; const rent = Number(u.squareFeet) * Number(u.currentRentPSF ?? 0); if (u.leaseStatus !== "occupied" || !(end > closing) || !(rent > 0) || (u.leaseStart && Date.parse(`${u.leaseStart}T00:00:00Z`) > closing)) continue; num += rent * (end - closing) / 864e5 / 365.25; den += rent; }
  const handWalt = den ? num / den : null;
  check(waltOf(rev(a0)) !== null && waltOf(rev(a1)) !== null && Math.abs(waltOf(rev(a0)) - 0.8) < 0.051, `control: at 34 the user's Airport Flex Park plan holds the stale WALT target (${waltOf(rev(a0))})`);
  check(handWalt != null && Math.abs(waltOf(rev(a1)) - handWalt) < 0.06, `E38 saved: after the upgrade its WALT target is the rent roll's WALT at closing, worked here by hand (${waltOf(rev(a1))} against ${handWalt?.toFixed(2)})`);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
