// 1.1.32: the automatic load on a firm exactly as 1.1.31 left it (sample data
// version 15), against a firm the new version builds fresh from the same
// starting point. The loan holdback changed every sample asset's loan and
// equity, so every sample figure that was SAVED with the old loan has to be
// rebuilt by the load. This test fails on any sample figure left stale.
//
// It also checks what the load must NOT touch: a figure the person
// changed, a plan the person revised, and the person's own capital activity
// row and distribution proposal.
//
// Fixtures (fictional sample data, tests/fixtures/upgrade):
//   firm-base.json.gz       Model Fund I's nine assets before any load
//   firm-at-1.1.31.json.gz  the same firm after the released 1.1.31 loaded it
// Supabase mocked (the firm saved record by record).
const fs = require("fs"), zlib = require("zlib"), path = require("path");
const { chromium } = require("playwright");
const FX = require("./fixture.cjs");
const R = FX.R;
const read = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(R, "tests/fixtures/upgrade", f))).toString("utf8"));
let fails = 0;
const check = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

async function load(b, rows) {
  const firm = { id: "w1", name: "Baywise", version: 20, storage: "records", archived: false, records_from_version: 20, updated_at: "2026-11-22T20:00:00Z" };
  const now = Math.floor(Date.now() / 1000), b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sess = { access_token: `${b64({ alg: "HS256" })}.${b64({ sub: "u1", email: "t@example.com", role: "authenticated", exp: now + 3600, aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token: "r", user: { id: "u1", email: "t@example.com" } };
  const findRow = (kind, key) => rows.find((r) => r.kind === kind && r.key === key);
  let lastSave = Date.now(), versionSeen = 0;
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1100 } });
  await ctx.addInitScript((v) => { try { localStorage.setItem("sb-nydqmigxorahfkfpkjnq-auth-token", v); window.__BAYWISE_TEST__ = true; window.__baywiseSampleSync = true; } catch {} }, JSON.stringify(sess));
  await ctx.route("**/nydqmigxorahfkfpkjnq.supabase.co/**", async (r) => {
    const req = r.request(), u = decodeURIComponent(req.url()), single = (req.headers()["accept"] || "").includes("vnd.pgrst.object");
    let body = "[]";
    if (u.includes("/rpc/claim_invites")) body = "0";
    else if (u.includes("/rpc/save_records")) {
      const p = JSON.parse(req.postData());
      lastSave = Date.now();
      body = JSON.stringify(p.items.map((i) => {
        const row = findRow(i.kind, i.key);
        if (i.kind === "fund" && i.data?.sampleDataVersion) versionSeen = Math.max(versionSeen, i.data.sampleDataVersion);
        if (row) { row.version += 1; if (i.data) row.data = i.data; if (i.sort != null) row.sort = i.sort; row.deleted = !!i.deleted; return { kind: i.kind, key: i.key, version: row.version }; }
        rows.push({ kind: i.kind, key: i.key, sort: i.sort ?? 0, data: i.data, deleted: false, version: 1 });
        return { kind: i.kind, key: i.key, version: 1 };
      }));
    } else if (u.includes("/auth/v1/user")) body = JSON.stringify(sess.user);
    else if (u.includes("/workspace_members")) body = JSON.stringify([{ workspace_id: "w1", role: "owner", developer: true, email: "t@example.com" }]);
    else if (u.includes("/firm_records")) { const kind = u.match(/kind=eq\.([^&]+)/)?.[1], key = u.match(/key=eq\.([^&]+)/)?.[1]; body = kind ? JSON.stringify(findRow(kind, key) ?? null) : JSON.stringify(rows); }
    else if (u.includes("/storage/v1/object/")) body = JSON.stringify({ Key: "x" });
    else if (u.includes("/rpc/save_deal_abstract") || u.includes("/rpc/save_lease_abstract")) body = '"abstracted"';
    else if (u.includes("/deal_documents") || u.includes("/lease_documents") || u.includes("/lease_credit_documents")) {
      if (req.method() === "POST") { const row = { created_at: new Date().toISOString(), status: "uploaded", abstract: null, ...JSON.parse(req.postData()) }; body = single ? JSON.stringify(row) : JSON.stringify([row]); }
    } else if (u.includes("/workspaces")) body = single ? JSON.stringify(firm) : JSON.stringify([firm]);
    r.fulfill({ status: 200, contentType: "application/json", body });
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(FX.BASE_URL);
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) {
    await p.waitForTimeout(1000);
    if (versionSeen >= 16 && Date.now() - lastSave > 8000) break;
  }
  await ctx.close();
  return { rows, versionSeen, errs };
}

// Differences between two saved firms, ignoring what differs by run (time stamps, generated ids, document ids).
const NOISE = /(^|\.)(at|savedAt|importedAt|issuedAt|createdAt|updatedAt|checkedAt|addedAt|docId|termSheetDocId|realizedSaleDocId|activityId|id|dealId)$/;
function diff(a, b, p, out) {
  if (typeof a === "number" && typeof b === "number") { if (Math.abs(a - b) > 0.005) out.push(p); return; }
  if (Array.isArray(a) && Array.isArray(b)) { if (a.length !== b.length) out.push(`${p}[length ${a.length} / ${b.length}]`); for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${p}.${i}`, out); return; }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const q = p ? `${p}.${k}` : k; if (!(k in a) || !(k in b)) out.push(`${q} (only in ${k in a ? "the upgraded firm" : "the fresh firm"})`); else diff(a[k], b[k], q, out); } return; }
  if (a !== b) out.push(p);
}

(async () => {
  const b = await chromium.launch();
  // The person's own work on the 1.1.31 firm, which the load must leave alone.
  const old = read("firm-at-1.1.31.json.gz");
  const row = (kind, key) => old.find((r) => r.kind === kind && r.key === key);
  const d1 = row("deal", "sample-deal-1").data;
  d1.inputs.icApproved = { ...d1.inputs.icApproved, irr: 30 }; // changed by the person from the sample's 33.7 (a figure the load would otherwise restate)
  const jv2 = row("deal", "sample-jv-2").data;
  jv2.inputs.businessPlan.revisions.push({ ...jv2.inputs.businessPlan.revisions[0], n: 2, by: "me@example.com", note: "My revision" });
  const jv = row("fund", "Sample Industrial Venture I").data;
  jv.capitalActivity = [...(jv.capitalActivity ?? []), { id: "mine-1", date: "2026-10-01", type: "call", amount: 123456, purpose: "other", notes: "My own entry" }];
  jv.distributions = { ...jv.distributions, proposals: [...(jv.distributions?.proposals ?? []), { id: "dp-mine", quarter: "2026-Q3", qEnd: "2026-09-30", amount: 1000, lp: 900, gp: 100, by: "me@example.com", status: "proposed" }] };
  const planBefore = JSON.stringify(jv2.inputs.businessPlan.revisions);

  const up = await load(b, old);
  const fresh = await load(b, read("firm-base.json.gz"));
  await b.close();
  check(up.versionSeen >= 16 && fresh.versionSeen === up.versionSeen && up.errs.length + fresh.errs.length === 0, `both firms reach the current sample data version with no page errors (${up.versionSeen}, ${fresh.versionSeen}${up.errs[0] ? `; ${up.errs[0]}` : ""})`);

  const U = new Map(up.rows.map((r) => [`${r.kind}/${r.key}`, r])), F = new Map(fresh.rows.map((r) => [`${r.kind}/${r.key}`, r]));
  const keys = [...F.keys()].filter((k) => /^(deal\/sample-|fund\/|valuation\/)/.test(k));
  check(keys.length >= 16 && keys.every((k) => U.has(k)), `the upgraded firm has every sample asset, portfolio and set of marks the fresh one has (${keys.length})`);
  // Where the person changed something, the two firms differ on purpose: those paths are checked separately below.
  const MINE = [/^deal\/sample-deal-1: inputs\.icApproved\.irr$/, /^deal\/sample-jv-2: inputs\.businessPlan\.revisions/, /^fund\/Sample Industrial Venture I: (capitalActivity|distributions\.proposals)/];
  // Not sample figures: the old version stored a forward curve on the venture assets' screening copy, and, when
  // the live rate feed answered while the fixture was made, a default screening copy on each Model Fund I asset
  // (finding H8). The feeds are closed in the tests (clock.cjs), so the fresh firm has neither.
  const LEFTOVER = /quick\.forwardCurve|^quick \(only in the upgraded firm\)$/;
  const stale = [];
  for (const k of keys) {
    if (!U.has(k)) continue;
    const out = [];
    diff(U.get(k).data, F.get(k).data, "", out);
    for (const p of out) { const line = `${k}: ${p}`; if (!NOISE.test(p.replace(/ \(only.*$/, "")) && !LEFTOVER.test(p) && !MINE.some((m) => m.test(line))) stale.push(line); }
  }
  check(stale.length === 0, `no saved sample figure is left stale after the upgrade (${stale.length}${stale.length ? `: ${stale.slice(0, 6).join(" | ")}` : ""})`);

  // The sample's own records were rebuilt.
  const a1 = U.get("deal/sample-deal-1").data.inputs, f1 = F.get("deal/sample-deal-1").data.inputs;
  check(a1.loanAmountActual === f1.loanAmountActual && a1.loanAmountActual < 4980000 && a1.loanTerms?.holdbackCapex === 300000 && a1.executedCaps?.[0]?.notional === a1.loanAmountActual, `Airport Flex Park: the loan agreement's amount is the full loan (${a1.loanAmountActual}), with $300,000 held back and the rate cap on the same amount`);
  const mf = U.get("fund/Model Fund I").data, mfF = F.get("fund/Model Fund I").data;
  check(JSON.stringify((mf.capitalActivity ?? []).map((x) => x.amount)) === JSON.stringify((mfF.capitalActivity ?? []).map((x) => x.amount)) && mf.fundPlan.versions.length === 1, "Model Fund I: the sample capital activity and the original plan are the fresh ones");

  // The person's own work is untouched.
  check(a1.icApproved?.irr === 30 && a1.icApproved?.loan === f1.icApproved?.loan, `a figure the person changed is kept (approved IRR ${a1.icApproved?.irr}); the ones beside it are restated`);
  check(JSON.stringify(U.get("deal/sample-jv-2").data.inputs.businessPlan.revisions) === planBefore, "a plan the person revised is left exactly as it was");
  const ujv = U.get("fund/Sample Industrial Venture I").data;
  const mine = (ujv.capitalActivity ?? []).find((x) => x.id === "mine-1"), mp = (ujv.distributions?.proposals ?? []).find((x) => x.id === "dp-mine");
  check(mine?.amount === 123456 && mp?.amount === 1000 && mp.lp === 900, "the person's own capital activity row and distribution proposal are kept");
  const sale = (ujv.capitalActivity ?? []).find((x) => String(x.id).startsWith("sca-sale-")), saleF = (F.get("fund/Sample Industrial Venture I").data.capitalActivity ?? []).find((x) => String(x.id).startsWith("sca-sale-"));
  check(sale && saleF && Math.abs(sale.amount - saleF.amount) < 0.01, `beside them, the sample sale's distribution is the fresh figure (${Math.round(sale?.amount)})`);

  console.log(fails ? `${fails} FAILED` : "ALL PASS");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
