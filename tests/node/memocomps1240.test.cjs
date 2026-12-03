// 1.2.40 (user, 12/3: "did we add comps to the disposition IC memo?", "please add them"): the disposition IC
// memo has a Market and comps section, from the firm's comparable sales and the sale's own figures.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const M = j(R + "/lib/icMemo.js");
const MS = j(R + "/lib/icMemoSale.js");
const D = j(R + "/lib/dispositions.js");
const read = (f) => fs.readFileSync(R + "/" + f, "utf8");
let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-12-03";

const keys = M.DISP_SECTIONS.map(([k]) => k);
check(keys.length === 13 && keys.indexOf("market") === keys.indexOf("returns") + 1 && keys.indexOf("debt") === keys.indexOf("market") + 1, "thirteen sections; Market and comps follows Returns");
check(M.DISP_SECTIONS.find(([k]) => k === "market")[1] === M.ACQ_SECTIONS.find(([k]) => k === "market")[1], "the heading is the acquisition memo's");

const fund = j(R + "/lib/sampleFund.js").buildSampleFund({ todayISO: T });
const x = D.allSales(fund.deals).find((s) => s.sale.offers.length);
const deal = fund.deals.find((d) => d.id === x.dealId);
const offers = D.offersCompared(deal.inputs, x.sale, { todayISO: T });
const lead = offers.find((o) => o.selected) ?? offers[0];
const price = Number(x.sale?.contract?.priceLog?.at?.(-1)?.price) || lead.price;
const np = D.netProceeds(deal.inputs, x.sale, price, x.sale?.contract?.closingDate || x.sale.targetClose || T);
const comps = [{ name: "Comp A", date: "2026-06-30", price: 5e6, psf: 100, capPct: 6 }, { name: "Comp B", date: "2026-03-31", price: 9e6, psf: 300, capPct: 5 }];
const args = { type: "prelim_disp", deal, sale: x.sale, fundDeals: fund.deals, fundName: deal.inputs.fundName, today: T };

const none = MS.buildDispositionMemo(args).sections.find((s) => s.key === "market");
check(none.status === "open" && /No comparable sales/.test(none.open) && /Add them on the Comps tab/.test(JSON.stringify(none.blocks)) && !none.blocks.some((b) => b.kind === "table"), "with no comps the section is open and says where to add them");

const built = MS.buildDispositionMemo({ ...args, comps });
const sec = built.sections.find((s) => s.key === "market");
const tbl = sec.blocks.find((b) => b.kind === "table");
const text = JSON.stringify(sec.blocks);
check(sec.status === "final" && built.sections.length === 13, "with comps the section is final");
check(tbl && tbl.rows.length === 3 && tbl.rows[0][0] === "This sale" && tbl.rows[0][2] === M.usd(price) && tbl.rows[0][3] === M.usd(np.psf) && tbl.rows[0][4] === M.pct(np.capPct, 2), "the table's first row is this sale: the price, per SF and cap rate of the Offers tab's net proceeds");
check(tbl.rows[1][0] === "1. Comp A" && tbl.rows[2][3] === M.usd(300) && tbl.rows[2][4] === M.pct(5, 2), "then each comp, as in the acquisition memo");
check(text.includes(`average of ${M.usd(200)} per SF`) && text.includes(`range ${M.usd(100)} to ${M.usd(300)}`) && text.includes(`average of ${M.pct(5.5, 2)}`), "the wording gives the comps' average and range, per SF and cap rate");
check(text.includes(np.psf >= 200 ? "above" : "below"), "and says whether this sale is above or below the average");

const page = read("components/IcMemoPage.jsx");
check(/asset \? \{ state: asset\.inputs\?\.state, city: asset\.inputs\?\.city/.test(page) && /fundName, comps, photos: photos\.length/.test(page), "the page passes the comps near the asset to the sale's memo");

const man = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md");
const v = /APP_VERSION = "([^"]+)"/.exec(read("lib/version.js"))[1];
check(v === require(R + "/package.json").version && v.localeCompare("1.2.40", undefined, { numeric: true }) >= 0, "version 1.2.40 or later");
check(/### What's in 1\.2\.40/.test(man) && /\*\*New in 1\.2\.40\.\*\*/.test(man) && /\(thirteen[;)]/.test(man), "the manual has the release and the thirteen sections");
check(/\| 1\.2\.40 \|/.test(plan), "the plan has the release");

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
