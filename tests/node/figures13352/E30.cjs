// E30. Model Fund I's line of credit read $39.71M with no capital record entered and $42.04M with the sample record
// (the fund expenses drawn on the line were only counted with a record). The sample record is one draw per purchase,
// exactly what the fund model assumes, so the sample must carry ONE figure with it and without it: the sub line
// today, its peak, capital called, and dry powder, on Portfolio Return and on Portfolio Summary.
// The expected line is worked by hand: the purchases made by today (each asset's own equity) plus the fund expense
// draws less repayments the model dates by today.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const { prCapital } = require("../figures13351/_cap.cjs");
const FP = lib("fundPlan"), FS = lib("fundSummary");
const F = firm(), M = (x) => `$${(x / 1e6).toFixed(3)}M`, near = (a, b) => Math.abs(a - b) < 1;
const deals = F.of(F.MF), raw = F.raw.filter((d) => d.inputs.fundName === F.MF), record = F.funds[F.MF], none = { ...record, capitalActivity: [] };
const look = (terms) => { const p = prCapital(deals, terms, TODAY); return { p, cap: p.capital, peak: FP.linePeakOf(p.line, p.capital, p.flows), sm: FS.capitalSummary(terms, raw, TODAY) }; };
const a = look(record), b = look(none);
const purchases = deals.filter((d) => d.inputs.acquisitionDate <= TODAY).reduce((s, d) => s + -d.irrFlows[0], 0);
const auto = (b.p.flows.autoActivity ?? []).filter((x) => x.date <= TODAY);
const expenseDraws = auto.filter((x) => x.type === "draw").reduce((s, x) => s + x.amount, 0) - auto.filter((x) => x.type === "repay").reduce((s, x) => s + x.amount, 0);
console.log(`purchases to ${TODAY} ${M(purchases)} + fund expenses on the line ${M(expenseDraws)} = ${M(purchases + expenseDraws)}`);
console.log(`with the record:  line ${M(a.cap.lineToday)}, peak ${M(a.peak)}, called ${M(a.cap.calledToDate)}, dry powder ${M(a.cap.dryPowderToday)} (Portfolio Summary ${M(a.sm.lineDrawn)}, ${M(a.sm.dryPowder)})`);
console.log(`nothing entered:  line ${M(b.cap.lineToday)}, peak ${M(b.peak)}, called ${M(b.cap.calledToDate)}, dry powder ${M(b.cap.dryPowderToday)} (Portfolio Summary ${M(b.sm.lineDrawn)}, ${M(b.sm.dryPowder)})`);
ok(a.cap.actual === true && b.cap.actual === false, "control: one fund is on its capital record, the other on the model");
ok(near(a.cap.lineToday, purchases + expenseDraws) && near(b.cap.lineToday, purchases + expenseDraws), `the sub line today is ${M(purchases + expenseDraws)} with the record and without it`);
ok(near(a.peak, b.peak) && a.peak >= a.cap.lineToday - 1, `the line's peak is one figure (${M(a.peak)} / ${M(b.peak)})`);
ok(near(a.cap.calledToDate, b.cap.calledToDate), "capital called to date is one figure");
ok(near(a.cap.dryPowderToday, b.cap.dryPowderToday) && near(a.cap.dryPowderToday, record.targetEquity - a.cap.calledToDate - purchases - expenseDraws), `dry powder is one figure, commitments less called less that line: ${M(record.targetEquity - a.cap.calledToDate - purchases - expenseDraws)}`);
ok(near(a.sm.lineDrawn, b.sm.lineDrawn) && near(a.sm.dryPowder, b.sm.dryPowder) && near(a.sm.dryPowder, a.cap.dryPowderToday), "Portfolio Summary shows the same line and dry powder either way");
done();
