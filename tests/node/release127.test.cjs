// 1.2.7: a sold asset is locked; Active Leasing lists what can be leased now; IC memos are listed with the documents.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const SL = j(R + "/lib/soldLock.js");
const D = j(R + "/lib/dispositions.js");
const H = j(R + "/lib/home.js");
const SP = j(R + "/lib/samplePortfolio.js");
const SV = j(R + "/lib/sampleVentures.js");
const SSL = j(R + "/lib/sampleSoldLock.js");
const MF = j(R + "/lib/icMemoFiles.js");
const IM = j(R + "/lib/icMemo.js");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-11-27", NOW = `${T}T18:00:00.000Z`;

// ── The lock ──
const units = [1, 2, 3, 4].map((i) => ({ id: `u${i}`, name: `00${i}`, squareFeet: 2000, currentRentPSF: 12, leaseStatus: "occupied" }));
const base = { propertyName: "Test Asset", fundName: "Test Fund", acquisitionDate: "2023-01-15", purchasePrice: 5_000_000, squareFootage: 8000, holdPeriodYears: 5, units, dispositions: [] };
const whole = D.closeSale({ ...base, dispositions: [{ ...D.makeSale(), id: "s1" }] }, "s1", { date: "2026-10-15", price: 6_000_000 });
const s1 = whole.dispositions[0];
check(s1.stage === "closed" && whole.realizedSaleDate === "2026-10-15", "a closed whole sale sets the asset's sale date");
{
  const before = SL.lockInfo(base, NOW), info = SL.lockInfo(whole, NOW);
  check(!before.applies && !before.locked, "an asset that is not sold has no lock");
  check(info.sold && info.locked && !info.open && info.soldDate === "2026-10-15" && info.price === 6_000_000, "a sold asset is locked from its closing date, by itself");
  check(!SL.lockInfo(whole, "2026-10-14T23:00:00.000Z").locked && SL.lockInfo(whole, "2026-10-15T00:00:01.000Z").locked, "the lock starts on the closing date, not before");
}
{
  // Unlock needs a reason; lasts 24 hours; history kept.
  check(SL.unlockAsset(whole, { by: "a@example.com", reason: "  ", nowISO: NOW }) === whole, "no unlock without a reason");
  check(SL.unlockAsset(base, { by: "a@example.com", reason: "x", nowISO: NOW }) === base, "nothing to unlock on an asset that is not sold");
  const open = SL.unlockAsset(whole, { by: "a@example.com", reason: "Late credit", nowISO: NOW });
  const info = SL.lockInfo(open, NOW);
  check(info.open && !info.locked && open.soldLock.unlockedUntil === "2026-11-28T18:00:00.000Z" && SL.UNLOCK_HOURS === 24, "an unlock opens the asset for 24 hours");
  check(SL.lockInfo(open, "2026-11-28T17:59:59.000Z").open && SL.lockInfo(open, "2026-11-28T18:00:00.000Z").locked, "it locks again by itself when the 24 hours are up");
  check(SL.unlockAsset(open, { by: "b@example.com", reason: "again", nowISO: NOW }) === open, "an open asset is not unlocked twice");
  const shut = SL.relockAsset(open, { by: "a@example.com", nowISO: "2026-11-27T18:16:00.000Z" });
  check(SL.lockInfo(shut, "2026-11-27T18:17:00.000Z").locked && SL.relockAsset(shut, { nowISO: NOW }) === shut, "Lock now locks it before the 24 hours are up");
  const h = SL.lockHistory(shut, "2026-11-29T00:00:00.000Z");
  check(h.length === 3 && h[0].action === "closed" && h[0].at === "2026-10-15" && h[1].action === "unlock" && h[1].reason === "Late credit" && h[1].by === "a@example.com" && h[2].action === "lock" && !h[2].auto, "the history: locked at closing, unlocked (who, why), locked again");
  const h2 = SL.lockHistory(open, "2026-11-29T00:00:00.000Z");
  check(h2.length === 3 && h2[2].action === "lock" && h2[2].auto && h2[2].at === open.soldLock.unlockedUntil, "an unlock that ran its 24 hours shows the lock that followed");
  check(SL.lockHistory(open, NOW).length === 2, "while it is open the history ends at the unlock");
}
{
  // The guard on every change to the assets.
  const other = { id: "d2", inputs: { ...base, propertyName: "Other" } };
  const prev = [{ id: "d1", inputs: whole }, other];
  const tryEdit = prev.map((d) => (d.id === "d1" ? { ...d, inputs: { ...d.inputs, purchasePrice: 1 } } : { ...d, inputs: { ...d.inputs, purchasePrice: 2 } }));
  const g = SL.guardDeals(prev, tryEdit, NOW);
  check(g[0] === prev[0] && g[1].inputs.purchasePrice === 2, "a change to a locked asset is put back; the change to another asset in the same step goes through");
  check(SL.guardDeals(prev, [other], NOW).some((d) => d.id === "d1") && SL.guardDeals(prev, [other], NOW).length === 2, "a locked asset is not deleted");
  const unl = prev.map((d) => (d.id === "d1" ? { ...d, inputs: SL.unlockAsset(d.inputs, { by: "a", reason: "fix", nowISO: NOW }) } : d));
  const g2 = SL.guardDeals(prev, unl, NOW);
  check(g2[0].inputs.soldLock?.unlockedUntil && g2[0].inputs.purchasePrice === whole.purchasePrice, "unlocking is the one change a locked asset accepts");
  const sneaky = prev.map((d) => (d.id === "d1" ? { ...d, inputs: { ...SL.unlockAsset(d.inputs, { by: "a", reason: "fix", nowISO: NOW }), purchasePrice: 1 } } : d));
  check(SL.guardDeals(prev, sneaky, NOW)[0] === prev[0], "an unlock with another change in the same step is turned away whole");
  const edit2 = g2.map((d) => (d.id === "d1" ? { ...d, inputs: { ...d.inputs, realizedSellingCosts: 123 } } : d));
  check(SL.guardDeals(g2, edit2, NOW) === edit2, "once unlocked, a correction goes through");
  check(SL.guardDeals(g2, edit2, "2026-11-28T18:00:01.000Z")[0] === g2[0], "after the 24 hours the same correction is turned away");
  const openEdit = [prev[0], { ...other, inputs: { ...other.inputs, purchasePrice: 9 } }];
  check(SL.guardDeals(prev, openEdit, NOW) === openEdit && SL.guardDeals(prev, prev, NOW) === prev, "with no lock in the way the change is passed through untouched");
}
{
  // A partial sale: only the units sold, and the closed sale's record.
  const part = D.closeSale({ ...base, dispositions: [{ ...D.makeSale({ scope: "partial", unitIds: ["u1", "u2"] }), id: "p1" }] }, "p1", { date: "2026-10-15", price: 2_000_000 });
  const info = SL.lockInfo(part, NOW);
  check(!info.sold && !info.locked && info.unitsLocked.join() === "u1,u2" && info.closedLocked && !part.realizedSaleDate, "a partial sale locks the units sold, not the asset");
  const prev = [{ id: "d1", inputs: part }];
  const next = [{ id: "d1", inputs: { ...part, purchasePrice: 7, units: part.units.map((u) => ({ ...u, currentRentPSF: 99 })).filter((u) => u.id !== "u2"), dispositions: part.dispositions.map((s) => ({ ...s, closing: { ...s.closing, price: 1 } })) } }];
  const g = SL.guardDeals(prev, next, NOW)[0].inputs;
  const rent = (id) => g.units.find((u) => u.id === id)?.currentRentPSF;
  check(rent("u1") === 12 && rent("u2") === 12 && rent("u3") === 99 && rent("u4") === 99 && g.units.length === 4, "the units sold go back as they were (a removed one too); the rest take the change");
  check(g.purchasePrice === 7 && g.dispositions[0].closing.price === 2_000_000, "the rest of the asset stays open; the closed sale's record is kept");
  const add = [{ id: "d1", inputs: { ...part, dispositions: [...part.dispositions, { ...D.makeSale(), id: "p2" }] } }];
  check(SL.guardDeals(prev, add, NOW) === add, "a new sale of the rest can be started");
  const open = SL.unlockAsset(part, { by: "a", reason: "fix", nowISO: NOW });
  check(SL.lockInfo(open, NOW).unitsLocked.length === 0, "an administrator can unlock the units sold as well");
  check(SL.lockHistory(part, NOW)[0].partial && SL.lockHistory(part, NOW)[0].units === 2, "the history says how many units were sold");
}

// ── The sample: the sold sample asset ──
const ven = SV.buildSampleVentures ? SV.buildSampleVentures({ todayISO: T }) : null;
const venDeals = ven?.deals ?? [];
{
  const sold = venDeals.find((d) => d.id === "sample-jv-1");
  check(!!sold, "the sold sample asset is built");
  if (sold) {
    const h = sold.inputs.soldLock?.history ?? [];
    check(h.length === 2 && h[0].action === "unlock" && h[0].reason === SSL.SAMPLE_UNLOCK.reason && h[1].action === "lock" && h[0].at.slice(0, 10) === "2026-07-18", "it carries its lock history: one unlock 18 days after closing, locked again");
    check(SL.lockInfo(sold.inputs, NOW).locked, "it is locked today");
    check(SSL.withSampleLockHistory(sold) === sold, "the load step leaves an asset that has its history alone");
    const bare = { ...sold, inputs: { ...sold.inputs, soldLock: undefined } };
    const again = SSL.withSampleLockHistory(bare);
    check(JSON.stringify(again.inputs.soldLock) === JSON.stringify(sold.inputs.soldLock) && Object.keys(again.inputs).every((k) => k === "soldLock" || again.inputs[k] === bare.inputs[k]), "the load step adds only the lock record, the same as the builder's");
    check(SSL.withSampleLockHistory({ id: "my-asset", inputs: { ...sold.inputs, soldLock: undefined } }).inputs.soldLock === undefined, "an asset of the firm's own is never touched");
  }
  const held = venDeals.filter((d) => d.id !== "sample-jv-1");
  check(held.length >= 3 && held.every((d) => SSL.withSampleLockHistory(d) === d && !SL.lockInfo(d.inputs, NOW).applies), "the held sample assets have no lock");
}

// ── Active Leasing: what can be leased now ──
// 1.3.3.5.2.1 (E44): the loaded firm has the sample's records of the leases ended by 11/27 (lib/sampleEndedLeases.js),
// made by the load step from the built assets.
const SE = j(R + "/lib/sampleEndedLeases.js");
const deals = SP.buildSampleDeals({ todayISO: T }).map((d) => ({ ...d, inputs: SE.withSampleEndedLeases(d.inputs, d.id, { todayISO: T }) }));
{
  const all = [...deals, ...venDeals];
  const vac = H.vacantUnits(all, { todayISO: T }), av = H.availableUnits(all, { todayISO: T });
  check(av.rows.length > 0 && av.rows.length + av.signed === vac.length, `available units and those with a signed lease add up to the vacant units (${av.rows.length} + ${av.signed} = ${vac.length})`);
  check(av.rows.every((r, i) => i === 0 || av.rows[i - 1].daysVacant >= r.daysVacant), "longest vacant first");
  check(av.sf === av.rows.reduce((s, r) => s + r.sf, 0) && av.rows.every((r) => !r.signed), "the SF is the rows' own; none has a signed lease waiting");
  check(!av.rows.some((r) => r.dealId === "sample-jv-1"), "a sold asset has nothing to lease");
  const fundOnly = H.availableUnits(deals, { todayISO: T });
  // 1.3.3.5.2.1: the 13 units and 30,450 SF before, and Harbor Light Industrial's unit 001, whose tenant did not renew
  // when its lease ended on 10/30/2026 (2,250 SF, vacant 27 days on 11/27). Airport Flex Park's unit 002 has a new
  // lease signed from 12/1/2026, so it is left out (one signed); the other ended leases were renewed.
  check(fundOnly.rows.length === 14 && fundOnly.sf === 32700 && fundOnly.signed === 1 && fundOnly.rows[0].asset === "Airport Flex Park" && fundOnly.rows[0].daysVacant === 301 && fundOnly.rows.some((r) => r.asset === "Harbor Light Industrial" && r.unit === "001" && r.sf === 2250 && r.daysVacant === 27), `Model Fund I: 14 units, 32,700 SF (30,450 + Harbor Light 001's 2,250), one signed, Airport Flex Park's first (${fundOnly.rows.length}, ${fundOnly.sf})`);
  // A unit whose next lease is signed and has not started is left out.
  const d0 = deals[0], v0 = vac.find((v) => v.dealId === d0.id && !d0.inputs.units.find((u) => u.id === v.unitId)?.laterLeases?.length); // a unit with no lease signed yet
  if (v0) {
    const LH = j(R + "/lib/leaseHistory.js");
    const r = LH.addLaterLease(d0.inputs, v0.unitId, { tenantName: "Future Tenant LLC", start: "2027-02-01", end: "2030-01-31", rentPSF: 15, kind: "new" }, { by: "test", at: `${T}T12:00:00Z` });
    check(!r.error, `a lease starting later can be added (${r.error ?? "ok"})`);
    if (!r.error) {
      const after = H.availableUnits([{ ...d0, inputs: r.inputs }, ...deals.slice(1)], { todayISO: T });
      check(after.rows.length === fundOnly.rows.length - 1 && after.signed === fundOnly.signed + 1 && !after.rows.some((x) => x.dealId === d0.id && x.unitId === v0.unitId), "a unit with a signed lease that has not started is left out and counted");
      check(H.vacantUnits([{ ...d0, inputs: r.inputs }, ...deals.slice(1)], { todayISO: T }).length === vac.filter((v) => deals.some((d) => d.id === v.dealId)).length, "it is still vacant on the rent roll (Home's count is unchanged)");
    }
  }
}

// ── IC memos listed with the documents ──
{
  const m1 = IM.makeMemo("prelim_acq", { today: "2026-11-20", by: "a@example.com", id: "m1" });
  const m2 = { ...IM.makeMemo("final_acq", { today: "2026-11-10", id: "m2" }), status: "issued", issuedAt: "2026-11-25" };
  const m3 = IM.makeMemo("prelim_disp", { today: "2026-11-22", id: "m3" });
  const pipeline = [{ id: "r1", name: "Example Canyon Flex", icMemos: [m1, m2] }, { id: "r2", name: "No memo" }];
  const ds = [{ id: "d1", inputs: { propertyName: "Asset One", fundName: "Fund A", dispositions: [{ id: "s1", scope: "partial", icMemos: [m3] }] } }];
  const all = MF.memoFiles(pipeline, ds);
  check(all.length === 3 && all.map((r) => r.id).join() === "m2,m3,m1", "every memo is listed, newest first (an issued memo by its issue date)");
  check(all[0].title === "Final Acquisition IC Memo" && all[0].status === "issued" && all[0].date === "2026-11-25" && all[2].status === "draft", "each row has the memo's heading, status and date");
  check(JSON.stringify(all[0].target) === JSON.stringify({ side: "acq", rowId: "r1", memoId: "m2" }) && JSON.stringify(all[1].target) === JSON.stringify({ side: "disp", dealId: "d1", saleId: "s1", memoId: "m3" }), "each row says where its memo opens");
  check(all[1].name === "Asset One (part)" && all[1].portfolio === "Fund A", "a sale memo names its asset and portfolio");
  check(MF.memoFiles(pipeline, ds, { side: "acq" }).length === 2 && MF.memoFiles(pipeline, ds, { side: "disp" }).length === 1 && MF.memoFiles([], []).length === 0, "Acquisition Documents lists the purchase memos, Disposition Documents the sale memos");
}

// ── The page and the database script ──
{
  const page = fs.readFileSync(R + "/app/page.jsx", "utf8");
  check(/const setDeals = guarded\(\(u\) => \{[\s\S]{0,400}guardDeals\(prev,/.test(page), "every change a person makes to the assets passes the lock");
  check(/fromVersion < 26\) setDealsOpen\(\(prev\) => prev\.map\(withSampleLockHistory\)\)/.test(page) && SP.SAMPLE_DATA_VERSION >= 26, "sample data version 26 loads the lock history by itself");
  const chatBox = fs.readFileSync(R + "/components/ChatPanel.jsx", "utf8"); // 1.2.10: the box moved there when it began to open Chat
  check(chatBox.includes('export const CHAT_PROMPT = "Ask a question or say what you want to do";') && chatBox.includes('data-testid="chat-prompt">{viewer ? CHAT_VIEWER_LINE : CHAT_PROMPT}</span>') && !page.includes("Ask a question about your portfolios"), "the chat box reads: What can I help you with today?");
  const sql = fs.readFileSync(R + "/supabase/release_1_2_7.sql", "utf8");
  check(/create trigger firm_records_sold_lock before update on public\.firm_records/.test(sql) && /drop trigger if exists firm_records_sold_lock/.test(sql) && /realizedSaleDate/.test(sql) && /unlockedUntil/.test(sql) && /ws_can\(old\.workspace_id, array\['owner'\]\)/.test(sql), "the database script holds the same rule and can be run again");
  check(!/service_role/.test(sql) && !/\b(delete from|truncate|drop table)\b/i.test(sql), "the script removes nothing and uses no service key");
}

console.log(`release127: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
