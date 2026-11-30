// ─── A pipeline deal's underwritings, one per portfolio (1.1.35) ─────────────
// User, 11/29: "The pipeline deals should be portfolio agnostic. All deals
// should show up as options for all accounts." "The pipeline deal should be
// assigned to a portfolio during underwriting. That underwriting should be
// saved with the portfolio it was assigned to. You should be able to
// underwrite the same deal in multiple portfolios, with each underwriting
// saved individually."
//
// Shape. A Pipeline row holds
//   underwritings: [{ fund, dealId, at }]
// one entry per portfolio the deal has been underwritten in. `dealId` is the
// deal record that holds that underwriting's model (a pipeline deal: no
// fundName until it is converted); `at` is the day it was started. The day
// it was last changed is on the deal record (`uwAt`).
//
// The row's own `dealId` and `targetFund` are kept as a mirror of the
// underwriting last opened for editing, so a release before 1.1.35 still
// reads the row. Nothing filters on `targetFund` any more.
//
// A row saved before 1.1.35 has no list: it reads as one underwriting, in its
// Target fund when it had one (the user's answer 1), else in no portfolio
// until "Model in" is chosen. A row with no model has no underwriting, and
// its old Target fund is not used.

const clean = (s) => String(s ?? "").trim();

export function underwritingsOf(row) {
  const list = Array.isArray(row?.underwritings) ? row.underwritings.filter((u) => u && u.dealId) : [];
  if (list.length) return list.map((u) => ({ fund: clean(u.fund), dealId: u.dealId, at: u.at || "" }));
  if (row?.dealId) return [{ fund: clean(row.targetFund), dealId: row.dealId, at: row.dateAdded || "" }];
  return [];
}

// Only the underwritings whose deal record still exists.
export const liveUnderwritings = (row, deals = []) => underwritingsOf(row).filter((u) => deals.some((d) => d.id === u.dealId));

// The day an underwriting was last changed: the deal's own stamp, else the day it was started.
export const savedAt = (u, deals = []) => deals.find((d) => d.id === u.dealId)?.uwAt || u.at || "";

// The most recent underwriting (last changed; a tie goes to the later entry).
export function mostRecent(row, deals = []) {
  const list = liveUnderwritings(row, deals);
  return list.reduce((best, u) => (!best || savedAt(u, deals) >= savedAt(best, deals) ? u : best), null);
}

// The underwriting the row points at (the one last opened), else the most recent.
export function currentUnderwriting(row, deals = []) {
  const list = liveUnderwritings(row, deals);
  return list.find((u) => u.dealId === row?.dealId) ?? mostRecent(row, deals);
}

export const underwritingFor = (row, fund, deals = []) => liveUnderwritings(row, deals).find((u) => u.fund === clean(fund)) ?? null;

// The row a deal record belongs to, and the portfolio it is underwritten in.
export const rowOfDeal = (rows = [], dealId) => (dealId ? rows.find((r) => underwritingsOf(r).some((u) => u.dealId === dealId)) ?? null : null);
export const fundOfDeal = (rows = [], dealId) => underwritingsOf(rowOfDeal(rows, dealId)).find((u) => u.dealId === dealId)?.fund ?? "";
// Every deal record that is some row's underwriting.
export const underwritingDealIds = (rows = []) => new Set(rows.flatMap((r) => underwritingsOf(r).map((u) => u.dealId)));

// The row with this underwriting added or replaced (one per portfolio), and
// pointing at it. An underwriting in no portfolio is replaced by the first
// one that names a portfolio for the same deal record.
export function withUnderwriting(row, { fund = "", dealId, at = "" }) {
  const f = clean(fund);
  const kept = underwritingsOf(row).filter((u) => u.dealId !== dealId && (f === "" ? u.fund !== "" : u.fund !== f));
  const was = underwritingsOf(row).find((u) => u.dealId === dealId);
  const list = [...kept, { fund: f, dealId, at: was?.at || at }];
  return { ...row, underwritings: list, dealId, targetFund: f };
}

// Point the row at one of its underwritings (opening it for editing).
export function openUnderwriting(row, dealId) {
  const u = underwritingsOf(row).find((x) => x.dealId === dealId);
  if (!u) return row;
  return { ...row, underwritings: underwritingsOf(row), dealId: u.dealId, targetFund: u.fund };
}

// "Model in": the portfolio for an underwriting that has none yet. Refused
// (the row comes back unchanged) when the deal already has one there.
export function assignFund(row, dealId, fund) {
  const f = clean(fund);
  const list = underwritingsOf(row);
  if (!f || !list.some((u) => u.dealId === dealId) || list.some((u) => u.fund === f && u.dealId !== dealId)) return row;
  return { ...row, underwritings: list.map((u) => (u.dealId === dealId ? { ...u, fund: f } : u)), dealId, targetFund: f };
}

// A second underwriting starts as a copy of another one's deal record.
let seq = 0;
export const newUnderwritingId = () => `pl-${Date.now()}-${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export function copyUnderwritingDeal(deal, { id = newUnderwritingId(), today = "" } = {}) {
  const copy = JSON.parse(JSON.stringify(deal));
  return { ...copy, id, ...(today ? { uwAt: today } : {}), inputs: { ...copy.inputs, fundName: "" } };
}

// What the Underwriter does when "Model in" is set to `fund` for this row:
//   open    the deal has an underwriting there: show it;
//   assign  the underwriting on screen has no portfolio yet: it becomes this one's;
//   copy    start a new one as a copy of the most recent;
//   new     the deal has no underwriting at all: build one from the Pipeline figures.
export function modelInAction(row, fund, deals = [], { activeDealId = null } = {}) {
  const f = clean(fund);
  const have = underwritingFor(row, f, deals);
  if (have) return { kind: "open", dealId: have.dealId };
  const list = liveUnderwritings(row, deals);
  if (!list.length) return { kind: "new" };
  const onScreen = list.find((u) => u.dealId === activeDealId);
  if (f && onScreen && onScreen.fund === "") return { kind: "assign", dealId: onScreen.dealId };
  const from = mostRecent(row, deals);
  return { kind: "copy", from };
}

// The Pipeline's "Underwritten in" and the Underwriter's tabs: one entry per
// live underwriting, oldest first, with what the caller's `figures(deal)`
// returns for it (price, loan, equity, IRR, multiple).
export function underwritingCards(row, deals = [], figures = () => ({})) {
  return liveUnderwritings(row, deals).map((u) => {
    const deal = deals.find((d) => d.id === u.dealId);
    return { fund: u.fund, dealId: u.dealId, saved: savedAt(u, deals), current: u.dealId === row.dealId, asset: !!clean(deal?.inputs?.fundName), ...figures(deal) };
  });
}

// Converting a closed deal: the underwritings to choose from. One: no choice
// to make. None: nothing to convert ("Underwrite first").
export function convertOptions(row, deals = [], figures = () => ({})) {
  return underwritingCards(row, deals, figures).filter((c) => c.fund !== "");
}

// Documents belong to the deal (the user's answer 3), not to one
// underwriting: they are filed under the deal's first underwriting record,
// its "home". docHomes maps every underwriting's record to that home.
export const docHomeId = (row) => underwritingsOf(row)[0]?.dealId ?? null;
export function docHomes(rows = []) {
  const m = new Map();
  for (const r of rows) { const home = docHomeId(r); for (const u of underwritingsOf(r)) m.set(u.dealId, home); }
  return m;
}

// Converting from the underwriting `chosenId`. The asset is always the home
// record, so the deal's documents are the asset's: when another underwriting
// is chosen, the two records trade models (`swap`) and the list trades their
// portfolios. The underwritings not chosen stay on the row as history.
export function convertPlan(row, chosenId) {
  const list = underwritingsOf(row);
  const home = list[0], chosen = list.find((u) => u.dealId === chosenId);
  if (!home || !chosen) return null;
  if (home.dealId === chosen.dealId) return { assetId: home.dealId, swap: null, underwritings: list, fund: chosen.fund };
  const underwritings = list.map((u) => (u.dealId === home.dealId ? { ...u, fund: chosen.fund, at: chosen.at } : u.dealId === chosen.dealId ? { ...u, fund: home.fund, at: home.at } : u));
  return { assetId: home.dealId, swap: [home.dealId, chosen.dealId], underwritings, fund: chosen.fund };
}
// The deal records after a plan's swap: each keeps its id and takes the other's model.
export function applySwap(deals, swap) {
  if (!swap) return deals;
  const [a, b] = swap;
  const da = deals.find((d) => d.id === a), db = deals.find((d) => d.id === b);
  if (!da || !db) return deals;
  return deals.map((d) => (d.id === a ? { ...db, id: a } : d.id === b ? { ...da, id: b } : d));
}
// The row after the conversion.
export function afterConvert(row, plan, close) {
  return { ...row, underwritings: plan.underwritings, dealId: plan.assetId, targetFund: plan.fund, converted: true, convertedFund: plan.fund, stage: "closed", stageDate: close };
}

// One line for a table or an export: "Model Fund I, Harbor JV".
export const underwrittenInText = (row, deals = null) => (deals ? liveUnderwritings(row, deals) : underwritingsOf(row)).map((u) => u.fund || "No portfolio yet").join(", ");
