// B2 (and B6). The Underwriter: pressing "Detailed" with nothing typed moved the return, because Detailed priced the
// sale on the NOI of the year after the sale and Quick on the sale year's. The user, 12/4: both price it on the year
// after. The going-in cap is the first year's NOI after the management fee over the price, on every page.
// Expected by hand, from the Quick defaults: NOI of year hold+1 = year-1 NOI x (1 + growth)^hold, less the fee.
const { lib, ok, done, fmt } = require("../bughunt1335/_h.cjs");
const Q = lib("quickUnderwrite"), UD = lib("underwriterDetail"), C = lib("calculations"), { DEFAULT_INPUTS } = lib("defaultInputs");
const q = { ...Q.QUICK_DEFAULTS };
const fee = q.pmFeeBasis === "value" ? q.purchasePrice * q.pmFeePct / 100 : null;
const net = (gross) => gross - (fee ?? gross * q.pmFeePct / 100);
const handExitNoi = net(q.noiYear1 * Math.pow(1 + q.noiGrowthPct / 100, q.holdYears));
const handSale = handExitNoi / (q.exitCapPct / 100);
const a = Q.quickUnderwrite(q), b = Q.quickUnderwrite(UD.setDetailEnabled(q, true));
const last = a.years.at(-1);
console.log(`Quick: sale ${fmt(last.salePrice)} on NOI ${fmt(last.exitNoi)}; by hand ${fmt(handSale)} on ${fmt(handExitNoi)}; IRR ${a.irr.toFixed(2)}%, with Detailed on ${b.irr.toFixed(2)}%`);
ok(Math.abs(last.exitNoi - handExitNoi) < 0.01 && Math.abs(last.salePrice - handSale) < 0.5, "Quick prices the sale on the NOI of the year after the sale (by hand)");
ok(last.exitNoi > last.noi, "that is more than the sale year's NOI while NOI grows");
ok(Math.abs(a.irr - b.irr) < 1e-9 && Math.abs(a.profit - b.profit) < 0.01, "pressing Detailed with nothing typed leaves the return where it was");
const main = C.underwrite(Q.toMainInputs(q, DEFAULT_INPUTS));
ok(Math.abs(main.returns.exitNOI - handExitNoi) < 0.5 && main.returns.exitNoiYear === q.holdYears + 1, `the full model of the same deal sells on the same NOI (${fmt(main.returns.exitNOI)}, year ${main.returns.exitNoiYear})`);
const handCap = (net(q.noiYear1) / q.purchasePrice) * 100;
ok(Math.abs(a.goingInCap - handCap) < 1e-9, `going-in cap is year-1 NOI after the fee over the price: ${handCap.toFixed(3)}% (got ${a.goingInCap.toFixed(3)}%)`);
ok(Q.quickUnderwrite({ ...q, purchasePrice: 0 }).goingInCap === null, "no price, no going-in cap (not a number over zero)");
done();
