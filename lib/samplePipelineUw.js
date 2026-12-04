// ─── Sample underwritings for the sample pipeline deals (1.1.35) ─────────────
// A pipeline deal belongs to no portfolio; it is underwritten in one, and can
// be underwritten in several (lib/pipelineUnderwritings.js). So that every
// screen of that can be tested without typing anything in:
//   each sample pipeline deal gets one underwriting, in its sample portfolio
//   (Model Fund I, or the sample joint venture for the two JV deals);
//   the deal under contract (sample-pl-1) gets a second one, in the sample
//   joint venture, started as a copy of the first with a lower loan-to-value,
//   so the comparison and the conversion choice have something to show.
// Each underwriting is made by the functions the Underwriter calls (the
// caller's makeDeal and remodel), from the Pipeline row as it is. Only what
// is missing is added: a row the user has underwritten keeps what it has.
import { assignFund, copyUnderwritingDeal, liveUnderwritings, openUnderwriting, withUnderwriting } from "@/lib/pipelineUnderwritings";

export const SAMPLE_UW_FUND = { "sample-pl-1": "fund", "sample-pl-2": "fund", "sample-pl-3": "fund", "sample-pl-jv-1": "jv", "sample-pl-jv-2": "jv" };
export const SAMPLE_UW_SECOND = "sample-pl-1"; // also underwritten in the sample joint venture
export const SAMPLE_UW_SECOND_LTV_CUT = 5; // points of loan-to-value below the first underwriting
// 1.2.6 (user, 11/30: "yes to a more typical figure"): the sample underwritings' exit cap. The Underwriter's own
// starting figure (4.00%) sits at the bottom of the returns-by-exit-cap table; the samples use 5.00%.
export const SAMPLE_EXIT_CAP_PCT = 5;
export const SAMPLE_EXIT_CAP_WAS = 4; // the Underwriter's starting figure, which the samples were made with
// A sample underwriting still on the starting exit cap, moved to the sample figure. remodel(deal, quick): the deal with these inputs.
// 1.3.3.5.2.1 (open list R19): also an underwriting of a sample pipeline deal made by Screen before the samples had
// their own (the joint venture's Ironworks and Prairie keep the id Screen gave them, pl-...).
export function withSampleExitCap(deal, remodel) {
  const sample = String(deal?.id ?? "").startsWith("sample-uw-") || (deal?.linked && Object.hasOwn(SAMPLE_UW_FUND, String(deal?.pipelineId ?? "")));
  if (!sample || Number(deal?.quick?.exitCapPct) !== SAMPLE_EXIT_CAP_WAS) return deal;
  return remodel(deal, { ...deal.quick, exitCapPct: SAMPLE_EXIT_CAP_PCT });
}
export const sampleUwId = (rowId, n = 1) => `sample-uw-${rowId}${n > 1 ? `-${n}` : ""}`;

// rows: the Pipeline rows; deals: every deal record; names: { fund, jv } the
// sample portfolios' names (a missing or absent portfolio is skipped);
// has(name): whether the firm has that portfolio.
// makeDeal(row): the Underwriter's model from a Pipeline row;
// remodel(deal, quickPatch): the same deal with Quick Underwrite inputs changed.
// Returns { addDeals, patchRow(row) → row, changed }.
export function sampleUnderwritingPlan(rows = [], deals = [], { names = {}, has = () => true, today = "", makeDeal, remodel }) {
  const addDeals = [];
  const steps = new Map(); // row id → [{ op, fund, dealId }]
  const all = () => [...deals, ...addDeals];
  for (const row of rows) {
    const kind = SAMPLE_UW_FUND[row.id];
    const fund = kind ? names[kind] : null;
    if (!fund || !has(fund) || row.converted) continue;
    const list = [];
    let cur = row;
    const live = () => liveUnderwritings(cur, all());
    let first = live().find((u) => u.fund === fund) ?? null;
    if (!first) {
      const blank = live().find((u) => u.fund === "");
      if (blank) { list.push({ op: "assign", fund, dealId: blank.dealId }); cur = assignFund(cur, blank.dealId, fund); }
      else if (!live().length) {
        const d = { ...remodel(makeDeal(row), { exitCapPct: SAMPLE_EXIT_CAP_PCT }), id: sampleUwId(row.id), uwAt: today };
        if (!all().some((x) => x.id === d.id)) addDeals.push(d);
        list.push({ op: "add", fund, dealId: d.id }); cur = withUnderwriting(cur, { fund, dealId: d.id, at: today });
      }
      first = live().find((u) => u.fund === fund) ?? null;
    }
    const second = names.jv;
    if (first && row.id === SAMPLE_UW_SECOND && second && second !== fund && has(second) && !live().some((u) => u.fund === second)) {
      const from = all().find((x) => x.id === first.dealId);
      if (from) {
        const copy = copyUnderwritingDeal(from, { id: sampleUwId(row.id, 2), today });
        const d = remodel(copy, { ltvPct: Math.max(0, (Number(from.quick?.ltvPct) || 65) - SAMPLE_UW_SECOND_LTV_CUT) });
        if (!all().some((x) => x.id === d.id)) addDeals.push(d);
        list.push({ op: "add", fund: second, dealId: d.id }, { op: "open", dealId: first.dealId });
      }
    }
    if (list.length) steps.set(row.id, list);
  }
  const patchRow = (row) => (steps.get(row.id) ?? []).reduce((r, s) => (
    s.op === "assign" ? assignFund(r, s.dealId, s.fund)
      : s.op === "open" ? openUnderwriting(r, s.dealId)
      : liveOrListed(r, s.fund) ? r : withUnderwriting(r, { fund: s.fund, dealId: s.dealId, at: today })
  ), row);
  return { addDeals, patchRow, changed: steps.size > 0 };
}
// Whether the row already lists an underwriting in that portfolio (so a second run adds nothing).
const liveOrListed = (row, fund) => (row.underwritings ?? []).some((u) => u.fund === fund);
