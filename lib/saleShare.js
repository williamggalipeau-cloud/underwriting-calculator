// 1.2.18 (user, 12/1; mockup docs/mockups/backtest_1218_*).
//   - Where an asset's profit comes from: income after loan payments, the sale
//     above what was paid, and the loan paid down. The three always add to the
//     asset's total profit, the profit behind its equity multiple.
//   - Value that depends on the sale: for every asset, by portfolio, the share
//     of its DCF (10yr) value that is the sale (the "% of the value is the
//     sale" line of the Valuations tab, the same figure). A portfolio's figure
//     weights each asset by its value. An asset is marked at the asset line
//     (75% unless changed); a portfolio is red at the portfolio line (85%).
import { underwrite } from "@/lib/calculations";
import { fundValuation } from "@/lib/valuations";
import { workedTable } from "@/lib/valuationMethods";
import { notSold } from "@/lib/assetStatus";

export const SALE_SHARE_ASSET_PCT = 75;
export const SALE_SHARE_PORTFOLIO_PCT = 85;

// { income, sale, paydown, total, parts: [{ id, label, amount, pct }] } from an asset's underwriting.
export function profitSplit(inputs, results = null) {
  const r = results ?? underwrite(inputs);
  const income = r.annualCashFlows.reduce((s, c) => s + (c.pretaxCashFlow ?? 0), 0);
  const total = income + (r.returns.equityReversion ?? 0) - (r.returns.totalEquityInvested ?? 0);
  const sale = (r.returns.exitValue ?? 0) - (r.returns.sellingCosts ?? 0) - (r.debt.totalCost ?? 0);
  const paydown = total - income - sale; // what the loan balance fell by: it comes back at the sale
  const pct = (x) => (Math.abs(total) > 1e-9 ? (x / total) * 100 : NaN);
  const parts = [
    { id: "income", label: "Income, after loan payments", amount: income },
    { id: "sale", label: "Sale, above what was paid", amount: sale },
    { id: "paydown", label: "Loan paid down", amount: paydown },
  ].map((p) => ({ ...p, pct: pct(p.amount) }));
  return { income, sale, paydown, total, parts, equity: r.returns.totalEquityInvested ?? 0, equityMultiple: r.returns.equityMultiple };
}

// portfolios: [{ name, deals, terms }]. Each is valued as the Valuations tab values it, as of `asOf` (a quarter end).
export function saleShare(portfolios, marks, { asOf, todayISO, curve, assetPct = SALE_SHARE_ASSET_PCT, portfolioPct = SALE_SHARE_PORTFOLIO_PCT } = {}) {
  const out = [];
  for (const p of portfolios ?? []) {
    const deals = notSold(p.deals, asOf);
    if (!deals.length) continue;
    let rows = [];
    try {
      const val = fundValuation(deals, marks ?? {}, p.terms, { todayISO, curve });
      const qs = [...new Set(val.assets.flatMap((x) => [...x.byQuarter.keys()]))].filter((q) => q <= asOf).sort();
      const at = qs.includes(asOf) ? asOf : qs.at(-1); // the report's quarter, or the latest one valued before it
      rows = workedTable(deals, val, at);
    } catch { rows = []; }
    const assets = rows.map((t) => {
      const m = t.worked.byId.dcf10;
      if (!m?.available || !(m.gross > 0)) return { id: t.id, name: t.asset, available: false, pct: NaN, value: 0, sale: 0, flagged: false };
      return { id: t.id, name: t.asset, available: true, pct: m.salePct, value: m.gross, sale: m.sale.pv, flagged: m.salePct >= assetPct - 1e-9 };
    });
    const have = assets.filter((a) => a.available), value = have.reduce((s, a) => s + a.value, 0), sale = have.reduce((s, a) => s + a.sale, 0);
    const pct = value > 0 ? (sale / value) * 100 : NaN;
    out.push({ name: p.name, assets, value, sale, pct, red: pct >= portfolioPct - 1e-9, flagged: assets.filter((a) => a.flagged).length });
  }
  return { asOf, assetPct, portfolioPct, portfolios: out, flagged: out.reduce((s, p) => s + p.flagged, 0), red: out.filter((p) => p.red).length };
}

// Rows for the Excel export and the PDF.
export function saleShareRows(s) {
  if (!s?.portfolios?.length) return [];
  const rows = [[`Value at sale: share of each asset's DCF (10yr) value that is the sale (asset line ${s.assetPct}%, portfolio line ${s.portfolioPct}%)`, "Value", "Sale, today's value", "% of the value", "Mark"]];
  for (const p of s.portfolios) {
    rows.push([p.name, p.value, p.sale, isFinite(p.pct) ? p.pct : "", p.red ? `Portfolio at ${s.portfolioPct}% or more` : ""]);
    for (const a of p.assets) rows.push([`  ${a.name}`, a.available ? a.value : "", a.available ? a.sale : "", a.available ? a.pct : "no DCF (10yr) value", a.flagged ? `${s.assetPct}% or more` : ""]);
  }
  rows.push([]);
  return rows;
}
