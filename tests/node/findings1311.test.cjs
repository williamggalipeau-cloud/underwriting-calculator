// 1.3.1.1 (the user, 12/3: "you can also merge the small findings patch 1.3.1.1 when ready"): the layout findings of
// the short v1.2 test, patched. What a document is called is checked here on the function the Library calls; the
// phone layout itself is checked in the browser (tests/e2e/findings1311.e2e.cjs).
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) { pass++; console.log("PASS", msg); } else { fail++; console.log("FAIL", msg); } };

// Finding 6: a GP partner's agreement is named without its filing tag.
const L = j(R + "/lib/docLibrary.js");
const c = L.classifyDoc({ title: "[gp-agreement:gpp-1] Operating agreement.pdf", doc_type: "other", deal_id: null, files: [{ name: "x.pdf" }] });
check(c.name === "Operating agreement.pdf" && c.typeLabel === "GP partner agreement" && c.tab === "gppartners" && !/\[/.test(c.name), `a GP partner agreement shows its own name, not the tag (${c.name})`);
const plain = L.classifyDoc({ title: "Side letter", doc_type: "other", deal_id: "d1", files: [] });
check(plain.name === "Side letter", "a document with no tag keeps its title");

// Findings 1 to 4 and 7 to 9: the source carries each fix (the browser test measures the result).
const acq = read("components/AcquisitionDocs.jsx"), disp = read("components/Dispositions.jsx"), ret = read("components/ReturnsAnalysis.jsx");
check(/const sel = "min-w-0 max-w-full /.test(acq), "1: the lists on Acquisition Documents cannot be wider than the screen");
check(/card-list w-full text-xs" data-testid="disp-docs-table"/.test(disp) && /data-card="title" className="px-2 py-1">\{d\.asset\}/.test(disp), "2: Disposition Documents is a card per document on a phone");
check((disp.match(/flex flex-wrap items-end justify-between gap-2/g) ?? []).length >= 3, "3: Offers, Assets for Sale and Track Record put their buttons under the heading when there is no room");
check(/flex flex-wrap items-center gap-x-2/.test(read("components/FundSummary.jsx")) && /flex flex-wrap items-center gap-x-2/.test(read("components/DistributionAnalysis.jsx")), "3: Portfolio Summary and Distribution Analysis let the portfolio's name drop under the heading");
check(!/<select/.test(ret) && !/savedDeals/.test(ret), "4: Asset Return has no asset list of its own");
check((read("components/VacantUnits.jsx").match(/card-label hidden/g) ?? []).length >= 4, "7: the Total card on Available Units names each of its numbers");
check(/td\[data-card="actions"\] button \{[^}]*min-height: 2\.25rem[^}]*border: 1px solid #D0D5DD/.test(read("app/globals.css")), "8: one button style at the foot of every card");
check(/data-testid="docs-upload-top"/.test(read("components/Documents.jsx")), "9: the Document Library has an Upload document button at the top");

// The release's paper.
const V = j(R + "/lib/version.js");
check(/^1\.3\.1\.[1-9]/.test(V.APP_VERSION) || /^1\.3\.([2-9]|\d\d)/.test(V.APP_VERSION) || /^1\.[4-9]/.test(V.APP_VERSION), `the version is 1.3.1.1 or later (${V.APP_VERSION})`);
check(/What's in 1\.3\.1\.1/.test(read("docs/USER_MANUAL.md")) && /1\.3\.1\.1/.test(read("docs/DEAL_DOCUMENTS_PLAN.md")), "the manual and the plan describe 1.3.1.1");

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
