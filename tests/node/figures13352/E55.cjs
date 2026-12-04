// E55. A closed sale must read the same on Track Record and on the asset's own model (Cash Flow, Asset Return):
// net proceeds and profit to the cent, the same IRR and multiple. Track Record's dated method is the right one.
// Route 9 Small Bay's sample sale is closed: with the form's defaults (310 days held), with a payoff typed on the
// closing statement, after 1.4 years (the old model rounded that to one year), after 1.6 years and on the second
// anniversary.
// Expected, by hand, not from either page: net = price - selling costs - the closing statement's loan payoff;
// cash while held = the model's cash of each whole year, plus the last year's x the part of it held (days / 365.25
// less the whole years); profit = net + that cash - equity; multiple = (net + cash) / equity; IRR = the rate that
// brings those dated amounts to zero (Actual/365), found here by halving, not with the app's function.
// E61 (the app's rule: an IRR over less than a year shows n/m): under a year Track Record gives no IRR; the
// annualised figure it keeps must still be the model's.
const { lib, ok, done, firm } = require("../figures13351/_e.cjs");
const D = lib("dispositions"), C = lib("calculations"), CFS = lib("cashFlowStatement");
const F = firm(), cents = (x) => Math.round(x * 100) / 100, $ = (x) => (x == null ? "none" : x.toLocaleString("en-US", { maximumFractionDigits: 2 }));
const DAY = 86400000, days = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;
const deal = F.raw.find((d) => d.inputs.propertyName === "Route 9 Small Bay"), sale = deal.inputs.dispositions[0], acq = deal.inputs.acquisitionDate;
const price = sale.offers.find((o) => o.selected).price;
const plusYears = (iso, k) => `${Number(iso.slice(0, 4)) + k}${iso.slice(4)}`;
function irrByHalving(flows) { // flows: [[days from the first, amount]]
  const f = (r) => flows.reduce((s, [d, a]) => s + a / Math.pow(1 + r, d / 365), 0);
  let lo = -0.99, hi = 10;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
  return ((lo + hi) / 2) * 100;
}
function check(label, date, opts, expectPayoff) {
  const closed = D.closeSale(deal.inputs, sale.id, { date, price, ...opts });
  const cl = closed.dispositions[0].closing;
  const row = D.trackRecord([{ id: deal.id, inputs: closed }], {})[0];
  const r = C.underwrite(closed), st = CFS.buildCashFlowStatement(closed, r);
  // by hand
  const held = days(acq, date);
  let whole = 0; while (plusYears(acq, whole + 1) <= date) whole++;
  const onAnniversary = whole > 0 && plusYears(acq, whole) === date;
  const N = onAnniversary ? whole : whole + 1, part = onAnniversary ? 1 : held / 365.25 - whole;
  const before = C.underwrite({ ...deal.inputs, holdPeriodYears: N });                     // the model with no sale, N years
  const equity = before.debt.equityRequired, costs = cl.costs, payoff = expectPayoff ?? cl.loanPayoff;
  const net = price - costs - payoff;
  const yearly = before.annualCashFlows.map((c, i) => c.pretaxCashFlow * (i === N - 1 ? part : 1));
  const cash = yearly.reduce((s, x) => s + x, 0);
  const profit = net + cash - equity, multiple = (net + cash) / equity;
  const irr = irrByHalving([[0, -equity], ...yearly.map((x, i) => (i === N - 1 ? [held, x + net] : [days(acq, plusYears(acq, i + 1)), x]))]);
  console.log(`\n${label} (${date}): ${held} days held, equity ${$(equity)}, net ${$(net)}, cash while held ${$(cash)}, profit ${$(profit)}, ${multiple.toFixed(4)}x, IRR ${irr.toFixed(2)}%`);
  console.log(`  Track Record: net ${$(row.netProceeds)}, profit ${$(row.profit)}, ${row.multiple?.toFixed(4)}x, IRR ${row.irr == null ? "n/m" : row.irr.toFixed(2) + "%"}`);
  console.log(`  Cash Flow:    payoff ${$(st.rows.at(-1).payoff)}, profit ${$(st.levered.profit)}, ${st.levered.multiple?.toFixed(4)}x, IRR ${st.levered.irr?.toFixed(2)}%; Asset Return IRR ${r.returns.irr?.toFixed(2)}%, ${r.returns.equityMultiple?.toFixed(4)}x`);
  ok(cents(row.netProceeds) === cents(net), `${label}: Track Record net proceeds = price - costs - payoff, ${$(cents(net))} (got ${$(cents(row.netProceeds))})`);
  ok(cents(row.profit) === cents(profit), `${label}: Track Record profit by hand ${$(cents(profit))} (got ${$(cents(row.profit))})`);
  ok(Math.abs(row.multiple - multiple) < 1e-9, `${label}: Track Record multiple by hand ${multiple.toFixed(4)}x (got ${row.multiple.toFixed(4)}x)`);
  if (held < 365) ok(row.irr === null && row.underOneYear === true && Math.abs(D.realizedReturns(closed, cl).irrAnnualized - irr) < 0.005, `${label}: held under a year, Track Record gives no IRR ("n/m"); the annualised figure it keeps is the one by hand, ${irr.toFixed(2)}%`);
  else ok(row.irr != null && Math.abs(row.irr - irr) < 0.005, `${label}: Track Record IRR by hand ${irr.toFixed(2)}% (got ${row.irr?.toFixed(2)}%)`);
  ok(st.rows.length === N && closed.holdPeriodYears === N, `${label}: the model runs to the year of the sale, ${N} (got ${st.rows.length} rows, hold ${closed.holdPeriodYears})`);
  ok(cents(st.rows.at(-1).payoff) === cents(payoff), `${label}: Cash Flow pays off the closing statement's payoff ${$(cents(payoff))} (got ${$(cents(st.rows.at(-1).payoff))})`);
  ok(cents(r.returns.equityReversion) === cents(row.netProceeds), `${label}: the model's net sale proceeds = Track Record's, ${$(cents(row.netProceeds))} (got ${$(cents(r.returns.equityReversion))})`);
  ok(cents(st.levered.profit) === cents(row.profit), `${label}: Cash Flow profit = Track Record profit to the cent, ${$(cents(row.profit))} (got ${$(cents(st.levered.profit))})`);
  ok(cents(st.rows.reduce((t, x) => t + x.netCF, 0) - equity) === cents(profit), `${label}: Cash Flow's yearly net cash flows less the equity = the profit by hand (the statement foots)`);
  ok(Math.abs(st.levered.multiple - row.multiple) < 1e-9 && Math.abs(r.returns.equityMultiple - row.multiple) < 1e-9, `${label}: Cash Flow and Asset Return multiple = Track Record's ${row.multiple.toFixed(4)}x (got ${st.levered.multiple.toFixed(4)}x, ${r.returns.equityMultiple.toFixed(4)}x)`);
  ok(Math.abs(st.levered.irr - irr) < 0.005 && Math.abs(r.returns.irr - irr) < 0.005 && (row.irr == null || Math.abs(row.irr - r.returns.irr) < 1e-9), `${label}: Cash Flow and Asset Return IRR = the one by hand ${irr.toFixed(2)}% and Track Record's (got ${st.levered.irr.toFixed(2)}%, ${r.returns.irr.toFixed(2)}%)`);
}
check("form defaults", sale.contract.closingDate, {});
check("a payoff typed on the closing statement", sale.contract.closingDate, { loanPayoff: 8000000 }, 8000000);
check("sold after 1.4 years", "2027-08-10", {});
check("sold after 1.6 years", "2027-10-22", {});
check("sold on the second anniversary", plusYears(acq, 2), {});
// The same on an offer still open: "IRR if it closes" is the closed sale's arithmetic.
{
  const o = D.offersCompared(deal.inputs, sale, { todayISO: "2026-11-27" })[0];
  const closed = D.closeSale(deal.inputs, sale.id, { date: o.closeDate, price: o.price });
  const row = D.trackRecord([{ id: deal.id, inputs: closed }], {})[0];
  ok(cents(o.net) === cents(row.netProceeds) && cents(o.profit) === cents(row.profit) && Math.abs(o.multiple - row.multiple) < 1e-9 && o.irr === row.irr, `Offers: the selected offer's net ${$(cents(o.net))}, profit, multiple and IRR are what Track Record shows once it closes on the same date and price`);
}
done();
