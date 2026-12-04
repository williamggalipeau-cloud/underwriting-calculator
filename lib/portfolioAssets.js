// ─── Which assets a portfolio has: the one rule (1.3.3.5.2: A11, E59, E39, D6) ──
// The pages disagreed: Home and Sell/Hold counted 12 assets in Model Fund I on the full test firm, Portfolio Impact
// and the IC memo's portfolio impact 9, Market Data "9 of 9". The three they left out were the saved snapshots
// ("Add to Fund" copies kept beside the open deals). And opening a saved snapshot from the asset list moved the
// portfolio's NAV ($35.98M to $36.10M) with nothing edited: a snapshot saved with only its returns (no operating
// cash by year, no reserve basis) was read one way while saved and another once open.
//
// The rule, for every page that counts, lists or totals a portfolio's assets:
//   a portfolio's assets = every open deal that names the portfolio
//                        + every saved snapshot that names it and is not also open.
//   Each one's figures are the model of its own inputs (snapshotDeal), saved or open, so opening a snapshot changes
//   nothing. A pipeline deal's underwriting names no portfolio until it is converted, so it is never among them.
// `live` marks the open ones (they can be edited in place); it is not a reason to leave the others out of a count.
import { snapshotDeal } from "@/lib/samplePortfolio";
import { underwritingsOf } from "@/lib/pipelineUnderwritings";
import { lastCompletedQuarterEnd, quarterEnd } from "@/lib/valuations";
import { acquisitionDate } from "@/lib/fundTimeline";

const clean = (s) => String(s ?? "").trim();

// openDeals: the open deal records; savedDeals: the saved snapshots; resolve: the one spelling of a portfolio's name.
// Returns the firm's portfolio assets (filter by inputs.fundName for one portfolio: assetsIn). It replaces
// app/page.jsx's liveFundDeals + savedDeals list one for one: same order, same `live` flag, same ids.
export function portfolioAssets(openDeals = [], savedDeals = [], resolve = (name) => name) {
  const model = (d) => snapshotDeal({ ...d.inputs, fundName: resolve(d.inputs.fundName) }, d.id);
  const open = openDeals.filter((d) => clean(d.inputs?.fundName));
  const openIds = new Set(openDeals.map((d) => d.id));
  // A saved snapshot that names no portfolio stays in the firm's list, as it always was (app/page.jsx firmFundDeals);
  // it is in no portfolio (assetsIn leaves it out) and the firm's totals skip a deal with no portfolio.
  const saved = savedDeals.filter((d) => d?.inputs && !openIds.has(d.id));
  return [...open.map((d) => ({ ...model(d), live: true })), ...saved.map((d) => ({ ...model(d), saved: true }))];
}
export const assetsIn = (assets = [], fund = "") => assets.filter((d) => clean(d.inputs?.fundName) === clean(fund));

// The line beside the asset list. assets: the portfolio's (or the firm's) assets by the rule above; underwritings:
// the pipeline underwritings also in the list. Before, it printed the length of the list (owned assets and pipeline
// underwritings together) as "assets" and the firm's saved snapshots after it, so opening a snapshot read
// "12 assets, 3 saved snapshots" then "13 assets, 2 saved snapshots".
export function assetCountText(assets = [], { scope = "", underwritings = 0 } = {}) {
  const saved = assets.filter((d) => d.saved).length;
  const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;
  return `${plural(assets.length, "asset", "assets")}${scope ? ` in ${scope}` : ""}${saved ? ` (${plural(saved, "saved snapshot", "saved snapshots")} among them)` : ""}${underwritings ? ` · ${plural(underwritings, "pipeline underwriting", "pipeline underwritings")}` : ""}`;
}

// ── Portfolio Impact's candidates (E58, A12) ──
// A pipeline deal can be underwritten once in each portfolio (lib/pipelineUnderwritings.js). Portfolio Impact listed
// every underwriting under every portfolio with the deal's name only, so "Example Crossroads Logistics" stood twice
// under one label with different results (one was the joint venture's underwriting being put into Model Fund I).
// Now, for the portfolio chosen:
//   - a deal underwritten in this portfolio is listed once, with that underwriting;
//   - a deal not underwritten here is still an option (the user, 11/29: every deal is an option for every
//     portfolio): each of its underwritings is listed and says the portfolio it was made for;
//   - a deal bought after today that already names a portfolio is a candidate of that portfolio only, as before.
// isPipeline(deal): whether a deal record is not owned yet (lib/fundImpact.js). rows: the Pipeline rows.
// Returns [{ deal, underwrittenIn, here }]: underwrittenIn "" = in no portfolio yet, or not on the Pipeline.
export function impactCandidates(openDeals = [], rows = [], fund = "", { isPipeline = () => false } = {}) {
  const f = clean(fund);
  const where = new Map(), rowOf = new Map();
  for (const r of rows) for (const u of underwritingsOf(r)) { where.set(u.dealId, clean(u.fund)); rowOf.set(u.dealId, r.id); }
  const cands = openDeals.filter((d) => isPipeline(d));
  const hereRows = new Set(cands.filter((d) => !clean(d.inputs?.fundName) && where.get(d.id) === f && f).map((d) => rowOf.get(d.id)));
  return cands.flatMap((d) => {
    const own = clean(d.inputs?.fundName);
    if (own) return own === f ? [{ deal: d, underwrittenIn: own, here: true }] : [];
    const at = where.get(d.id) ?? "";
    if (at === f && f) return [{ deal: d, underwrittenIn: at, here: true }];
    return hereRows.has(rowOf.get(d.id)) ? [] : [{ deal: d, underwrittenIn: at, here: false }];
  });
}

// ── The quarters a portfolio's reports can be made for (E48) ──
// The Risk Report and Performance Report offered the last six completed quarters whatever the portfolio's age, and a
// quarter before its first purchase showed the latest quarter's figures under the earlier quarter's name
// (Model Fund I, first purchase 1/30/2026: "2025 Q2" to "2025 Q4" each showed 2026 Q3).
// A portfolio's first reportable quarter is the one its first asset was bought in. Newest first, at most `count`.
// Empty when the portfolio owns nothing by the last completed quarter end.
export function reportQuarters(deals = [], terms = {}, todayISO, count = 6) {
  const lastQ = lastCompletedQuarterEnd(todayISO);
  const bought = deals.map((d) => acquisitionDate(d, terms)).filter(Boolean).sort();
  if (!bought.length) return [];
  const firstQ = quarterEnd(bought[0]);
  const prev = (q) => { const d = new Date(`${q}T00:00:00Z`); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 0)).toISOString().slice(0, 10); };
  const out = [];
  for (let q = lastQ, i = 0; i < count && q >= firstQ; i++, q = prev(q)) out.push(q);
  return out;
}
