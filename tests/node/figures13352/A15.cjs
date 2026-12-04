// A15 and A16. The Document Library and Current Leases -> Critical dates showed the filing tags the app keeps in a
// document's stored title ("[fact:phase2] harbor-light-phase2.pdf", "[sale:sample-sale-2] PSA / amendment:
// route9-psa.pdf", "[snda:005] snda.pdf"), and "Filed from" was blank for a GP partner's agreement.
// Checked on stored titles of every kind the app files: no name a person reads starts with a bracketed tag, and
// every row says where it was filed.
const { lib, ok, done } = require("../figures13351/_e.cjs");
const DL = lib("docLibrary"), LV = lib("leaseViews");
const docs = [
  { id: "1", deal_id: "d1", doc_type: "other", title: "[fact:phase2] harbor-light-phase2.pdf", want: "harbor-light-phase2.pdf", type: "Phase II environmental report" },
  { id: "2", deal_id: "d1", doc_type: "other", title: "[fact:pcr] pcr.pdf", want: "pcr.pdf", type: "Property condition report" },
  { id: "3", deal_id: "d1", doc_type: "other", title: "[sale:sample-sale-2] BOV: route9-bov.pdf", want: "route9-bov.pdf", type: "BOV" },
  { id: "4", deal_id: "d1", doc_type: "psa", title: "[sale:sample-sale-2] PSA / amendment: route9-psa.pdf", want: "route9-psa.pdf" },
  { id: "5", deal_id: null, fund_name: "Model Fund I", doc_type: "other", title: "[gp-agreement:p1] gp-agreement.pdf", want: "gp-agreement.pdf", type: "GP partner agreement" },
  { id: "6", deal_id: "d1", doc_type: "other", title: "[snda:005] snda-unit-005.pdf", want: "snda-unit-005.pdf", type: "SNDA" },
  { id: "7", deal_id: "d1", doc_type: "other", title: "[something-new:x] file.pdf", want: "file.pdf" },
  { id: "8", deal_id: "d1", doc_type: "loan", title: "Loan agreement [executed]", want: "Loan agreement [executed]" },
];
const rows = DL.libraryRows({ docs, leases: [], deals: [{ id: "d1", inputs: { propertyName: "Route 9 Small Bay", fundName: "Model Fund I" } }], funds: { "Model Fund I": {} } });
for (const d of docs) {
  const r = rows.find((x) => x.id === d.id);
  ok(r && r.name === d.want && !/^\[/.test(r.name), `"${d.title}" is listed as "${d.want}" (shown: "${r?.name}")`);
  if (d.type) ok(r?.typeLabel === d.type, `"${d.title}": type "${d.type}" (shown: "${r?.typeLabel}")`);
  ok(!!r?.workflow, `"${d.title}": "Filed from" says where (shown: "${r?.workflow || "blank"}")`);
}
ok(rows.find((x) => x.id === "5").workflow === "Finance → GP Partners", `a GP partner's agreement is filed from Finance → GP Partners (shown: "${rows.find((x) => x.id === "5").workflow || "blank"}")`);
// Current Leases -> Critical dates: a document's dates carry its name, not its tag.
const cd = LV.criticalDates([], { docs: [{ id: "4", deal_id: "d1", doc_type: "psa", title: "[sale:sample-sale-2] PSA / amendment: route9-psa.pdf", abstract: { critical_dates: [{ date: "2027-01-15", label: "Closing date" }] } }], assetName: () => "Route 9 Small Bay", asOf: "2026-11-27" });
const row = cd.find?.((r) => r.docId === "4") ?? (cd.rows ?? []).find((r) => r.docId === "4");
ok(row && !/\[sale:/.test(row.tenant) && /route9-psa\.pdf/.test(row.tenant), `Critical dates: the sale contract's date reads "${row?.tenant}" (no "[sale:...]" tag)`);
done();
