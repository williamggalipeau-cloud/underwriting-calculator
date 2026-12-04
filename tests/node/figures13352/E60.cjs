// E60 (the Sell/Hold part). Sell/Hold's "Occupancy" under the break-even tiles read 92.3% for Route 9 Small Bay
// against a rent roll that is 87.6% let: it was 1 less the model's vacancy loss over potential income (an income
// share), not the app's ONE occupancy (the user's decision of 11/28: leased SF over rent roll SF on the leases in
// effect on the screen's date). The cushion and its flag rest on it.
// Expected, by hand from the rent roll: the SF of the units let today / the SF of all units; cushion = that less
// the break-even occupancy. Disposition Candidates shows the same figure for the same asset.
const { lib, ok, done, firm, TODAY } = require("../figures13351/_e.cjs");
const DC = lib("dispositionCandidates"), LH = lib("leaseHistory"), src = require("fs").readFileSync(require("path").resolve(__dirname, "../../../components/SellHold.jsx"), "utf8");
const F = firm();
for (const name of ["Route 9 Small Bay", "Airport Flex Park", "Harbor Light Industrial"]) {
  const inputs = F.raw.find((d) => d.inputs.propertyName === name).inputs;
  const units = LH.unitsToday(inputs, TODAY);
  const let_ = units.filter((u) => u.leaseStatus === "occupied").reduce((s, u) => s + Number(u.squareFeet), 0), all = units.reduce((s, u) => s + Number(u.squareFeet), 0);
  const byHand = (let_ / all) * 100;
  const be = DC.breakEvenToday ? DC.breakEvenToday(inputs, { todayISO: TODAY }) : null;
  const cand = DC.candidateMetrics(inputs, F.valuations[F.raw.find((d) => d.inputs.propertyName === name).id], TODAY).breakEven;
  console.log(`${name}: rent roll ${let_.toLocaleString("en-US")} of ${all.toLocaleString("en-US")} SF let = ${byHand.toFixed(1)}%; Sell/Hold ${be ? be.occupancyPct.toFixed(1) + "%" : "no shared figure"}, cushion ${be?.cushionPts.toFixed(1)}; Disposition Candidates ${cand?.occupancyPct.toFixed(1)}%`);
  ok(be && Math.abs(be.occupancyPct - byHand) < 0.05, `${name}: Sell/Hold's occupancy is the rent roll's, ${byHand.toFixed(1)}% (got ${be ? be.occupancyPct.toFixed(1) + "%" : "none"})`);
  ok(be && Math.abs(be.cushionPts - (byHand - be.breakEvenPct)) < 0.05, `${name}: the cushion is the rent roll's occupancy less the break-even ${be?.breakEvenPct.toFixed(1)}%`);
  ok(be && (be.status === "red") === (be.cushionPts < 5) && (be.status === "amber") === (be.cushionPts >= 5 && be.cushionPts < 10), `${name}: the flag follows that cushion (red under 5 points, amber under 10)`);
  ok(cand && Math.abs(cand.occupancyPct - byHand) < 0.05 && Math.abs(cand.cushionPts - (be?.cushionPts ?? NaN)) < 1e-9, `${name}: Disposition Candidates shows the same occupancy and cushion`);
}
ok(/breakEvenToday\(/.test(src) && !/breakEvenOccupancy\(/.test(src), "Sell/Hold reads the shared figure (breakEvenToday), not its own");
done();
