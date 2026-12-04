// E40. Asset Business Plan -> Budget vs. plan vs. actual: "Cash flow" is not NOI less the lines shown above it
// (Airport Flex Park, 9 months: NOI $346,809 - TI, leasing and capital $78,496 - debt service $196,304 = $72,009;
// the page showed $68,157). The construction management fee had no line, and "TI, leasing and capital" held the
// replacement rate caps (a financing cost).
// Checked here against the model's own yearly cash flow (lib/calculations underwrite, what the Cash Flow page shows),
// not against the budget's maker: every line below NOI is the Cash Flow page's figure, and they add up.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const BP = lib("businessPlan"), { underwrite } = lib("calculations");
const F = firm(), near = (a, b, t = 0.02) => Math.abs(a - b) <= t, $ = (n) => Math.round(n).toLocaleString("en-US");
const below = BP.LINES.filter(([, , kind]) => kind === "below").map(([k]) => k);
for (const d of F.raw.filter((x) => x.inputs.fundName === F.MF)) {
  const name = d.inputs.propertyName, r = underwrite(d.inputs), b = BP.budgetFromModel(d.inputs);
  let foot = true, cap = true, caps = true, fees = true, why = "";
  b.years.forEach((y, i) => {
    const cf = r.annualCashFlows[i], L = y.lines;
    const sum = L.noi + below.reduce((s, k) => s + (L[k] ?? 0), 0);
    if (!near(sum, L.cashFlow, 0.06)) { foot = false; why ||= `year ${y.year}: NOI and the lines below it add to ${$(sum)}, cash flow ${$(L.cashFlow)}`; }
    if (!near(L.cashFlow, cf.pretaxCashFlow)) foot = false;
    // by hand, from the Cash Flow page's lines
    if (!near(L.capital, -((cf.tiAndLeasing ?? 0) - (cf.tiDrawApproved ?? 0) + (cf.reserveBelowNOI ?? 0)))) { cap = false; why ||= `year ${y.year}: "TI, leasing and capital" ${$(L.capital)}, the model's TI and leasing ${$(-cf.tiAndLeasing)}, rate caps ${$(-cf.capReplacement)}`; }
    if (!near(L.financing ?? NaN, -((cf.capReplacement ?? 0) + (cf.extensionFee ?? 0)))) caps = false;
    if (!near(L.fees ?? NaN, -((cf.constructionMgmtFee ?? 0) + (cf.belowLineAMFees ?? 0)))) fees = false;
  });
  ok(foot, `${name}: in every budget year, cash flow = NOI + the lines shown below it, and is the model's cash flow${why ? " (" + why + ")" : ""}`);
  ok(cap, `${name}: "TI, leasing and capital" is the model's TI and leasing cost paid in cash, with no rate cap in it`);
  ok(caps, `${name}: replacement rate caps and extension fees are on their own line`);
  ok(fees, `${name}: the construction management fee has a line`);
  // The page's table (year to date, on the sample plan the firm holds): the rows shown foot.
  const bp = d.inputs.businessPlan;
  if (bp?.revisions?.length) {
    const rep = BP.varianceReport(bp, { kind: "ytd", end: TODAY.slice(0, 7), sf: d.inputs.squareFootage });
    const row = (k) => rep.rows.find((x) => x.key === k);
    for (const col of ["plan", "current"]) {
      const s = row("noi")[col] + rep.rows.filter((x) => x.kind === "below").reduce((t, x) => t + (x[col] ?? 0), 0);
      ok(near(s, row("cashFlow")[col], 0.1), `${name}, year to date (${rep.months.length} months), ${col}: NOI ${$(row("noi")[col])} and the rows below it add to ${$(s)}; "Cash flow" shows ${$(row("cashFlow")[col])}`);
    }
  }
}
// A budget locked before this release has no fee line: what its lines do not explain is shown, never hidden.
{
  const old = { label: "Closing budget", start: "2026-01", sf: 1000, years: [{ year: 1, lines: { rent: 1200, recoveries: 0, vacancy: 0, egr: 1200, taxes: 0, insurance: 0, utilities: 0, repairs: 0, management: 0, otherOpex: 0, opex: 0, noi: 1200, capital: -240, debtService: -600, cashFlow: 300 } }] };
  const rep = BP.varianceReport({ revisions: [{ budget: old }], actuals: { "2026-01": { noi: 100 } } }, { kind: "month", end: "2026-01" });
  const s = rep.rows.find((x) => x.key === "noi").plan + rep.rows.filter((x) => x.kind === "below").reduce((t, x) => t + (x.plan ?? 0), 0);
  ok(near(s, 25) && near(rep.rows.find((x) => x.key === "cashFlow").plan, 25), `an earlier budget (NOI 100, capital -20, debt service -50, cash flow 25 a month): the rows still add to the cash flow, 25 (they add to ${s}), the 5 the lines do not explain on a row of its own`);
}
done();
