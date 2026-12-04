// 1.2.20 (user, 12/1; mockup docs/mockups/dataservice_1220_*, "yes to all your questions", "ok. then keep all markets"):
// a data service's files kept whole so a new market needs no second upload; a pipeline deal's submarket and zip code;
// an exit cap rate below the market's; the sold-asset lock for valuations, files and lease documents; the source on
// every borrowed figure; and Reset all on Return Stress Testing. Made-up figures only: the sample data service.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const near = (a, b, tol = 1e-9) => isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

const SS = j(R + "/lib/serviceStore.js"), DS = j(R + "/lib/dataService.js"), SD = j(R + "/lib/sampleDataService.js"), SC = j(R + "/lib/serviceComps.js");
const SL = j(R + "/lib/soldLock.js"), RR = j(R + "/lib/riskReport.js"), SP = j(R + "/lib/samplePortfolio.js"), PL = j(R + "/lib/pipeline.js"), SPL = j(R + "/lib/samplePipeline.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const T = "2026-12-01";
const f = buildSampleFund({ todayISO: T });
const market = f.market; // the sample submarkets with the sample service, matched markets only, as a firm's settings hold it

// ── A. A file kept whole: split into parts, joined back, sent in calls of a size ──
const whole = SD.sampleServiceParsed(market, { todayISO: T, whole: true });
{
  const parts = SS.splitParsed(whole);
  check(parts[0].part === "meta" && parts.length === 1 + whole.series.length + whole.tables.length && parts[0].data.seriesParts === whole.series.length && !("series" in parts[0].data), "a file is one description, one part per series and one per table");
  check(same(SS.joinParts(parts), whole) && same(SS.joinParts([...parts].reverse()), whole), "joined back, it is the file as read, whatever order the parts come in");
  check(SS.joinParts(parts.slice(1)) === null && SS.joinParts(parts.slice(0, -1)) === null, "a file with a part missing (an upload that did not finish) is not used");
  const b = SS.batches(parts, 20000);
  check(b.length > 1 && b.flat().length === parts.length && b.every((x) => x.length === 1 || JSON.stringify(x).length <= 20000 + 2000), `parts go in calls of about a set size (${b.length} calls)`);
  check(SS.PART_BYTES <= 900000, "a call stays well under what the database accepts");
}

// ── B. Every market kept: a new market comes from what is held ──
{
  const extra = Object.keys(SD.SAMPLE_EXTRA_MARKETS);
  check(extra.join() === "Boise,Reno,Tacoma" && extra.every((m) => whole.markets.includes(m)) && !SD.sampleServiceParsed(market, { todayISO: T }).markets.some((m) => extra.includes(m)), "the whole sample file also has the sample pipeline deals' markets; the matched-only one does not");
  const before = DS.servicesOf(market);
  check(!Object.keys(before.series.capRate ?? {}).includes("Reno") && before.tables.sales.rows.every((r) => !r.includes("Reno")), "before: the firm's settings hold nothing for Reno");
  const { market: m1, submarket, added } = SS.ensureSubmarket(market, "Reno East", { metro: "Reno, NV" });
  check(added && submarket.id === "sm-reno-east" && submarket.metro === "Reno, NV" && m1.submarkets.length === market.submarkets.length + 1 && SS.ensureSubmarket(m1, "reno east").added === false && SS.ensureSubmarket(m1, "reno east").submarket.id === submarket.id && SS.ensureSubmarket(market, "  ").submarket === null, "a submarket new to the firm is added to Market Data once; the same name again finds it");
  const hint = DS.suggestMatches([submarket], whole.markets, {})[submarket.id];
  check(hint === "Reno", `the service's market is suggested by name (${hint})`);
  const m2 = SS.extendServices(m1, [whole], { ...DS.servicesOf(m1).mapping, [submarket.id]: hint });
  const after = DS.servicesOf(m2);
  check(after.mapping[submarket.id] === "Reno" && Object.keys(after.series.capRate).includes("Reno") && after.tables.sales.rows.some((r) => r.includes("Reno")) && same(after.series.capRate.Reno.rows, whole.series.find((s) => s.key === "capRate").markets.Reno), "after a yes: Reno's history and comps are in the firm's settings, as the file has them");
  check(Object.keys(before.mapping).every((id) => after.mapping[id] === before.mapping[id]) && same(after.series.capRate["Las Vegas"].rows, before.series.capRate["Las Vegas"].rows) && after.files.length === before.files.length && after.files[0].by === before.files[0].by, "the matches and figures already held are as they were, and the file's own record is kept");
  const v = SC.marketView(m2, { submarketId: submarket.id, zip: "89502" }, { exitCapPct: 6.5 });
  check(v && v.market === "Reno" && isFinite(v.cap.marketPct) && isFinite(v.cap.zipPct) && v.marketGrade && SC.marketView(m1, { submarketId: submarket.id, zip: "89502" }, {}) === null, "the market view shows for the new submarket once it is matched, and not before");
  check(SS.withoutServices(m2).services === undefined && SS.withoutServices(m2).submarkets.length === m2.submarkets.length && SS.withoutServices({ submarkets: [] }).submarkets.length === 0, "removing a service's data takes its figures and matches out and leaves the firm's own submarkets and history");
}

// ── B2. The made-up sample service gives way to a real one ──
{
  // A real service's file: two of the firm's markets, under the same names the sample uses for them.
  const mk = (rows) => ({ "Las Vegas": rows, Houston: rows });
  const real = { service: "Example Real Service", kind: "history", fileName: "real-cap-rates.xlsx", asOf: "2026-11-30", asOfAssumed: false, markets: ["Las Vegas", "Houston"], other: [],
    series: [{ key: "capRate", title: "Cap rates", sheet: "S", freq: "Q", markets: mk([["2025-Q4", 0.051], ["2026-Q1", 0.052], ["2026-Q2", 0.053], ["2026-Q3", 0.054]]) }], tables: [] };
  const sampleNames = Object.keys(DS.servicesOf(market).series.rentGrowth);
  check(sampleNames.includes("Houston") && DS.servicesOf(market).files.length === 1, "before: the firm holds only the sample service, with made-up rent growth for Houston");
  const base = SD.sampleGivesWay(market, real), sv = DS.servicesOf(base);
  check(sv.files.length === 0 && Object.keys(sv.series).length === 0 && Object.keys(sv.tables).length === 0 && Object.values(sv.mapping).filter(Boolean).length === 0, "as a real service's file is brought in, the sample file, its figures and its matches are taken out first");
  const subs = market.submarkets, matches = DS.suggestMatches(subs, real.markets, sv.mapping);
  const next = DS.importServiceFile(base, real, matches, { by: "t@example.com", at: T }), nv = DS.servicesOf(next);
  check(nv.files.length === 1 && nv.files[0].name === "real-cap-rates.xlsx" && Object.values(nv.series).every((m) => Object.values(m).every((e) => e.file === "real-cap-rates.xlsx")) && !nv.series.rentGrowth, "afterwards every figure held is the real service's: no made-up figure sits beside a real one");
  const kent = subs.find((x) => /Kent/.test(x.name));
  check(Object.values(nv.mapping).filter(Boolean).sort().join() === "Houston,Las Vegas" && !nv.mapping[kent.id], "a submarket the real file has no market for is left not matched (it no longer points at the sample's market)");
  check(SD.withSampleService(next, { todayISO: T }) === next, "the sample service does not come back beside a real one");
  check(SD.sampleGivesWay(market, SD.sampleServiceParsed(market, { todayISO: T })) === market && SD.sampleGivesWay(next, real) === next, "the sample's own file, and a firm with no sample file, are left as they are");
  const mine = { ...market, services: { ...DS.servicesOf(market), files: DS.servicesOf(market).files.map((x) => ({ ...x, by: "t@example.com" })) } };
  check(SD.sampleGivesWay(mine, real) === mine && SD.SAMPLE_BY === "Sample (fictional)" && DS.servicesOf(market).files[0].by === SD.SAMPLE_BY, "only the sample the app loaded by itself gives way: a file a person uploaded under that name stays");
  // 1.2.22 (found on the firm's own upload of 12/1): a sample loaded before 1.2.20 carries no marker of who loaded it. It is the app's own too.
  const early = { ...market, services: { ...DS.servicesOf(market), files: DS.servicesOf(market).files.map((x) => ({ ...x, by: "" })) } };
  const earlyNoKey = { ...market, services: { ...DS.servicesOf(market), files: DS.servicesOf(market).files.map(({ by, ...x }) => x) } }; // eslint-disable-line no-unused-vars
  check(DS.servicesOf(SD.sampleGivesWay(early, real)).files.length === 0 && DS.servicesOf(SD.sampleGivesWay(earlyNoKey, real)).files.length === 0, "a sample loaded by an earlier version (no marker) gives way too");
  // A match to a market nothing holds any more is dropped.
  const gone = DS.pruneMapping(DS.removeServiceFile(next, "real-cap-rates.xlsx"));
  check(Object.values(DS.servicesOf(gone).mapping).filter(Boolean).length === 0 && DS.pruneMapping(next) === next, "after a file is removed, a match to a market nothing holds is dropped; the others stay");
}

// ── C. The database script ──
{
  const sql = read("supabase/release_1_2_20.sql");
  check(/create table if not exists public\.service_files/.test(sql) && /primary key \(workspace_id, file, part\)/.test(sql) && /enable row level security/.test(sql) && /for select\s+using \(public\.ws_can\(workspace_id, array\['owner', 'editor', 'viewer'\]\)\)/.test(sql), "one table, read only by the firm's own people");
  check(/function public\.save_service_parts[\s\S]*ws_can\(ws, array\['owner', 'editor'\]\)/.test(sql) && /function public\.remove_service_files[\s\S]*ws_can\(ws, array\['owner'\]\)/.test(sql) && !/create policy [^\n]* for (insert|update|delete|all)/i.test(sql) && /Safe to run\s+-- again|Safe to run again/.test(sql.replace(/\n-- /g, " ")), "written only through its two functions (owners and editors save, owners remove); safe to run again");
  check(!/service_role/.test(sql) && /insert into public\.audit_log/.test(sql), "no service key; a removal is written to the change log");
}

// ── D. The pipeline deal's zip code ──
{
  check(PL.PIPELINE_FIELDS.at(-1).key === "zip" && PL.templateRows()[0].length === PL.templateRows()[1].length && PL.templateRows()[1].at(-1) === "89502", "the pipeline upload has a Zip code column, and the template a zip");
  const rows = SPL.samplePipelineDeals(T);
  check(rows.every((r) => /^\d{5}$/.test(r.zip) && SPL.SAMPLE_PIPELINE_ZIPS[r.id] === r.zip && SD.SAMPLE_EXTRA_MARKETS[r.city]?.zip === r.zip), "each sample pipeline deal has the zip code its market has in the sample service");
  const old = { ...rows[0] }; delete old.zip;
  check(SPL.withSampleZip(old).zip === rows[0].zip && SPL.withSampleZip(rows[0]) === rows[0] && SPL.withSampleZip({ id: "x" }).zip === undefined && same({ ...SPL.withSampleZip(old), zip: undefined }, { ...old, zip: undefined }), "the load step adds only the zip code, to a sample row that has none");
  const model = { id: "m", pipelineId: "sample-pl-1", inputs: { propertyName: "x" } };
  check(SPL.withSampleModelZip(model).inputs.zip === "89502" && SPL.withSampleModelZip({ ...model, inputs: { zip: "11111" } }).inputs.zip === "11111" && SPL.withSampleModelZip({ id: "n", inputs: {} }).inputs.zip === undefined, "… and to its sample underwriting, where there is none");
  check(SP.SAMPLE_DATA_VERSION === 34 && /if \(fromVersion < 31\) \{\s*setPipeline\(/.test(read("app/page.jsx")) && /keepSampleServiceWhole\(dbLink\.id, comps\.market/.test(read("app/page.jsx")), "sample data version 32 now (31 added this step): the load step, and the sample service kept whole by itself");
}

// ── E. An exit cap rate below the market's ──
{
  const d = f.deals.find((x) => SC.marketView(market, { submarketId: x.inputs.submarketId, zip: x.inputs.zip }, {})), place = { submarketId: d.inputs.submarketId, zip: d.inputs.zip };
  const mk = SC.marketView(market, place, {}).cap.marketPct;
  const at = (exit, o) => SC.exitCapCheck(market, place, exit, o);
  check(at(mk + 0.25).level === "ok" && at(mk + 0.25).text === "" && at(mk).level === "ok", "an exit cap rate at or above the market's is not flagged");
  check(at(mk - 0.25).level === "amber" && near(at(mk - 0.25).gap, 0.25) && at(mk - 0.5).level === "amber" && at(mk - 0.51).level === "red" && SC.EXIT_CAP_RED_PTS === 0.5, "below the market: amber; more than 0.50 points below: red");
  check(at(mk - 0.25, { redPts: 0.2 }).level === "red" && at(mk - 0.75, { redPts: 1 }).level === "amber", "the line can be changed");
  const c = at(mk - 0.6);
  check(c.text === `Exit cap rate ${(mk - 0.6).toFixed(2)}% is 0.60 points below the market's ${mk.toFixed(2)}% (${c.market}).` && c.source === SC.sourceLine(c.service, c.asOf) && /^Sample data service \(fictional\)|^Sample/.test(c.source) && /, as of \d+\/\d+\/\d{4}$/.test(c.source), `the note says the two rates, the gap and the source (${c.source})`);
  check(at(0) === null && SC.exitCapCheck(market, { submarketId: "none" }, 6) === null && SC.exitCapCheck(null, place, 6) === null, "no check without an exit cap rate, a matched market or a data service");
  const deals = f.deals.map((x, i) => ({ ...x, inputs: { ...x.inputs, exitCapRatePct: i === 0 ? 3 : x.inputs.exitCapRatePct } }));
  const rows = SC.exitCapRows(market, deals);
  check(rows.length > 0 && rows[0].id === deals[0].id && rows[0].level === "red" && rows.every((r, i) => i === 0 || r.gap <= rows[i - 1].gap) && rows.every((r) => near(r.gap, r.marketPct - r.exitPct)), "the Risk Report's rows: every asset that can be checked, the furthest below the market first");
  const x = SC.exitCapXlsxRows({ rows, redPts: 0.5, source: rows[0].source });
  check(x[0][0].includes(rows[0].source) && x[1][0] === rows[0].name && near(x[1][4], rows[0].gap) && x[1][5] === "red" && SC.exitCapXlsxRows(null).length === 0, "the Excel rows carry the same figures and the source");
  check(RR.DEFAULT_RISK_THRESHOLDS.exitCapBelowMarketPts === 0.5 && /Exit cap rate below the market/.test(RR.RISK_THRESHOLD_LABELS.exitCapBelowMarketPts), "the line is a risk threshold of the portfolio, 0.50 points unless changed");
  const r = RR.riskReport(f.deals.map((x) => SP.snapshotDeal(x.inputs, x.id)), { name: "X" }, { asOf: "2026-09-30", values: {} });
  r.exitCap = { rows, redPts: 0.5, source: rows[0].source };
  check(RR.riskXlsx("X", r).some((row) => String(row[0]).startsWith("Exit cap rate against the market")), "the Risk Report's Excel file (and so its PDF) has the section");
}

// ── F. The source on every borrowed figure ──
{
  check(SC.sourceLine("Example Service", "2026-09-30") === "Example Service, as of 9/30/2026" && SC.sourceLine("", "") === "Data service" && SC.sourceLine("X", "bad") === "X", "“Service, as of m/d/yyyy”");
  const src = SC.serviceSource(market), file = DS.servicesOf(market).files[0];
  check(src === SC.sourceLine(file.service, file.asOf) && SC.serviceSource({ submarkets: [] }) === "", "the source of what a firm holds is its service and its file's date");
  const ui = read("components/ServiceComps.jsx");
  const shells = ui.match(/<Shell [^>]*>/g) ?? [];
  check(shells.length === 3 && shells.every((s) => /source=\{/.test(s)) && /data-testid="service-source"/.test(ui), "every card of a data service's figures (sales comps, rent comps, market view) is given its source");
  check(/\$\{line\} · \$\{serviceSource\(market\)\}/.test(ui) && /exit-cap-note-source/.test(ui) && /data-testid="exit-cap-source"/.test(read("components/RiskReport.jsx")), "so are the rent roll's line, the exit cap note and the Risk Report's section");
  const sm = market.submarkets.find((s) => DS.servicesOf(market).mapping[s.id]);
  const fig = DS.serviceFigure(market, sm.id, "exitCapDelta");
  check(/, file as of \d+\/\d+\/\d{4}$/.test(fig.label), `the Return Stress Testing table names the service, the market and the file's date (${fig.label})`);
  check(/file as of \$\{table\.asOf\}/.test(ui), "the two comps exports say the service, the market and the file's date in their first row");
}

// ── G. The sold-asset lock: valuations, files and lease documents ──
{
  // One sample asset sold six months ago, the others held.
  f.deals = f.deals.map((d, i) => (i === 1 ? { ...d, inputs: { ...d.inputs, realizedSaleDate: "2026-06-30", realizedSalePrice: 9000000 } } : d));
  const sold = f.deals.find((d) => SL.lockInfo(d.inputs, `${T}T12:00:00.000Z`).locked), open = f.deals.find((d) => !SL.lockInfo(d.inputs, `${T}T12:00:00.000Z`).applies);
  check(!!sold && !!open && sold.id === f.deals[1].id, `an asset whose sale has closed is locked (${sold?.inputs.propertyName}); the others are not`);
  const now = `${T}T12:00:00.000Z`;
  const prev = { [sold.id]: { "2026-06-30": { value: 100 } }, [open.id]: { "2026-06-30": { value: 200 } } };
  const next = { [sold.id]: { "2026-06-30": { value: 999 } }, [open.id]: { "2026-06-30": { value: 250 } } };
  const kept = SL.guardValuations(prev, next, f.deals, now);
  check(kept[sold.id]["2026-06-30"].value === 100 && kept[open.id]["2026-06-30"].value === 250 && kept !== next, "a sold asset's valuations go back to what they were; a held asset's change stands");
  check(SL.guardValuations(prev, { ...prev, [open.id]: { "2026-06-30": { value: 1 } } }, f.deals, now)[sold.id] === prev[sold.id] && SL.guardValuations(prev, prev, f.deals, now) === prev, "an untouched sold asset is left alone");
  const gone = { [open.id]: prev[open.id] };
  check(SL.guardValuations(prev, gone, f.deals, now)[sold.id] === prev[sold.id] && SL.guardValuations(gone, { ...gone, [sold.id]: { q: { value: 5 } } }, f.deals, now)[sold.id] === undefined, "its valuations cannot be deleted or added to");
  const unlocked = f.deals.map((d) => (d.id === sold.id ? { ...d, inputs: SL.unlockAsset(d.inputs, { by: "a@example.com", reason: "A correction", nowISO: now }) } : d));
  check(SL.guardValuations(prev, next, unlocked, now)[sold.id]["2026-06-30"].value === 999, "unlocked for a correction (1.2.7), the change goes through");
  // Files and lease documents.
  SL.setLockedAssets(SL.lockedAssetIds(f.deals, now));
  check(SL.lockedAssetIds(f.deals, now).join() === sold.id && SL.assetIsLocked(sold.id) && !SL.assetIsLocked(open.id) && !SL.assetIsLocked(null), "the list of locked assets is the sold ones");
  let err = null; try { SL.assertUnlocked(sold.id); } catch (e) { err = e; }
  check(err && err.soldLock === true && err.message === SL.LOCKED_MESSAGE && /cannot be added, replaced or deleted/.test(err.message), "adding, replacing or deleting its files is refused, with the reason");
  let ok = true; try { SL.assertUnlocked(open.id); SL.assertUnlocked(null); } catch { ok = false; }
  check(ok, "a held asset, and a portfolio-level document, are not stopped");
  SL.setLockedAssets(SL.lockedAssetIds(unlocked, now));
  check(!SL.assetIsLocked(sold.id), "unlocked for a correction, its files can be changed");
  SL.setLockedAssets([sold.id]);
  (async () => {
    let inside = null;
    await SL.runUnlocked(async () => { inside = SL.assetIsLocked(sold.id); });
    check(inside === false && SL.assetIsLocked(sold.id) === true, "the app's own sample load runs with the check off, and it is back on afterwards");
    let threw = false; try { await SL.runUnlocked(async () => { throw new Error("x"); }); } catch { threw = true; }
    check(threw && SL.assetIsLocked(sold.id) === true, "… also after a failure");
    SL.setLockedAssets([]);
    const lease = read("lib/leaseDocs.js"), deal = read("lib/dealDocs.js"), sample = read("lib/sampleDocs.js"), page = read("app/page.jsx");
    check((lease.match(/assertUnlocked\(/g) ?? []).length === 4 && (deal.match(/assertUnlocked\(/g) ?? []).length === 2, "creating a lease document, adding or deleting its files, deleting it; creating or deleting an asset's file: each asks the lock");
    check(/runUnlocked\(\(\) => createLease0/.test(sample) && /runUnlocked\(\(\) => deleteDealDoc0/.test(sample) && /setLockedAssets\(lockedAssetIds\(deals\)\)/.test(page) && /onMarksChange=\{setValuationsByPerson\}/.test(page) && /guardValuations\(prev, asked, dealsNow\.current\)/.test(page), "the page keeps the list current and guards a person's change to the valuations");
    check(/data-testid="val-locked"/.test(read("components/Valuations.jsx")) && /fieldset disabled=\{lock\.locked\}/.test(read("components/Valuations.jsx")), "the Valuation screen says Locked and switches the boxes off");

    // ── H. The screens ──
    const up = read("components/DataServiceUpload.jsx"), uw = read("components/UnderwriterMarket.jsx"), st = read("components/StressTest.jsx");
    check(/saveServiceFile\(workspaceId, parsed\)/.test(up) && ["service-whole", "service-match-later", "service-match-yes", "service-not-set-up", "service-remove-button"].every((k) => up.includes(`data-testid="${k}"`)) && /isOwner &&/.test(up), "Market Data: the file is kept whole on upload; matches after the upload; the script notice; the remove button for an owner");
    check(["uw-market", "uw-submarket", "uw-zip", "uw-suggest-yes", "uw-choose", "uw-not-set-up"].every((k) => uw.includes(`data-testid="${k}"`)) && /<ServiceMarketView market=\{market\} rows=\{rows\} \/>/.test(uw) && /<UnderwriterMarket/.test(page), "the Underwriter: submarket, zip code, the suggested match with a yes, and the market view");
    check(/data-testid="stress-reset-all"/.test(st) && /const resetAll = \(\) => \{ resetCurrentFactors\(\); (if \(isPortfolio\) setFactorsById\(\{\}\); )?setVolEdits\(\{\}\); setRiskEdits\(/.test(st) && /data-testid="stress-reset"[^>]*>Reset<\/button>/.test(st.replace(/\s+/g, " ")), "Return Stress Testing: “Reset all” beside Reset puts back the factors, the typed standard deviations and the two rates");
    check(!fs.readdirSync(path.join(R, "docs/mockups")).filter((n) => /dataservice_1220/.test(n)).some((n) => /1,068|5,939/.test(n.endsWith(".html") ? read(`docs/mockups/${n}`) : "")), "the mockup's counts are made up (none of the licensed files' counts)");

    const ls = read("components/LoanSetup.jsx");
    // 1.2.21 made the card the full Loan setup: the terms are typed in it (not in the asset's inputs) and a document is read in it.
    // 1.2.22 (user, 12/1: the live rates above the asset picker; the heading first): the rates line opens the Debt tab, and Loan setup sits right under the tab's heading, ahead of the figures.
    // 1.2.32 (user, 12/3, on the step 3 mockup: "Ok to build as recommended"): the answer (the loan and whether it passes) now comes between the heading and Loan setup; the detailed figures follow, folded.
    const ds = read("components/DebtSizing.jsx");
    check(["loan-setup", "loan-setup-enter", "loan-setup-doc", "loan-setup-note"].every((k) => ls.includes(`data-testid="${k}"`)) && page.indexOf('{activeTab === "debt" && liveRatesPanel}') < page.indexOf("<AssetPicker") && page.split('{activeTab === "debt" && liveRatesPanel}').length === 2 && /<DebtSizingPanel\s+\/\*[^*]*\*\/\s+top=\{\(\s*<LoanSetup/.test(page) && ds.indexOf("{top && <div") > ds.indexOf('data-testid="debt-answer"') && ds.indexOf("{top && <div") < ds.indexOf('data-testid="debt-folds"') && /id="loan-inputs"/.test(read("components/DealInputs.jsx")), "the Debt tab opens with the live rates, then the asset, its heading, the answer (1.2.32) and Loan setup, above the detail worked out from the loan");
    const home = read("components/Home.jsx");
    const at = (id) => home.indexOf(`p-4" data-testid="${id}"`); // each section's own opening tag
    check(at("attention") > 0 && at("attention") < at("deals-in-process") && at("deals-in-process") < at("assets-watch") && at("assets-watch") < at("calendar"), "Home: the Asset Watch List sits ahead of Upcoming Events");

    console.log(`${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  })();
}
