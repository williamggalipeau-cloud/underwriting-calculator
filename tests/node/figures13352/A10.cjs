// A10 (sample sale dates out of order). Each sample sale in progress was stamped as started on 11/27/2026 (the day
// the sample was made): after its own broker opinion (11/02), its offer and, on Route 9, its signed contract (11/20).
// Expected, on every sample sale: started on or before the broker opinion, the opinion on or before the first offer,
// the offer on or before the contract, the contract before due diligence ends, and that on or before closing; a
// closed sale started before it closed; and nothing dated before the asset was bought.
const { lib, ok, done, firm } = require("../figures13351/_e.cjs");
const D = lib("dispositions");
const sales = D.allSales(firm().raw);
ok(sales.length >= 4, `the sample firm has sales to check (${sales.length})`);
for (const x of sales) {
  const s = x.sale, c = s.contract ?? {};
  const steps = [["bought", x.inputs.acquisitionDate], ["sale started", String(s.createdAt ?? "").slice(0, 10)],
    ...(s.bovs ?? []).map((b) => ["broker opinion", /BOV dated (\d{4}-\d\d-\d\d)/.exec(b.notes ?? "")?.[1]]).slice(0, 1),
    ["first offer", (s.offers ?? []).map((o) => o.date).filter(Boolean).sort()[0]], ["contract signed", c.psaDate], ["due diligence ends", c.ddDeadline], ["closing", s.closing?.date || c.closingDate]].filter(([, d]) => d);
  const bad = steps.slice(1).map(([name, d], i) => (d < steps[i][1] ? `${name} ${d} is before ${steps[i][0]} ${steps[i][1]}` : null)).filter(Boolean);
  console.log(`${x.asset}: ${steps.map(([n, d]) => `${n} ${d}`).join(" → ")}`);
  ok(steps.length >= 2 && bad.length === 0, `${x.asset}: the sale's dates run in order${bad.length ? ": " + bad.join("; ") : ""}`);
}
done();
