// 1.2.2: the closing calendar, Home's deals in process, Operator Economics
// (fee revenue only, each fee then the total), the Finance tabs' order and
// names, and the chat box on every tab.
const path = require("path");
const fs = require("fs");
const R = path.resolve(__dirname, "..", "..");
const j = require(R + "/node_modules/jiti")(__filename, { alias: { "@": R } });
const CC = j(R + "/lib/closingCalendar.js");
const P = j(R + "/lib/pipeline.js");
const D = j(R + "/lib/dispositions.js");
const { TAB_GROUPS, TABS } = j(R + "/lib/tabs.js");
const { samplePipelineDeals } = j(R + "/lib/samplePipeline.js");
const { sampleVenturePipeline } = j(R + "/lib/sampleVentures.js");
const { actionsAndCalendar } = j(R + "/lib/home.js");
const SP = j(R + "/lib/samplePortfolio.js");
const G = j(R + "/lib/gpEconomics.js");
const { buildSampleFund } = j(R + "/lib/sampleFund.js");
const { DEFAULT_FUND_TERMS } = j(R + "/lib/fundTerms.js");
const read = (f) => fs.readFileSync(R + "/" + f, "utf8");

let pass = 0, fail = 0;
const check = (ok, msg) => { if (ok) pass++; else { fail++; console.log("FAIL", msg); } };
const T = "2026-11-30";

// ── The milestones ──
const keys = CC.PURCHASE_MILESTONES.map(([k]) => k);
check(keys.length === 18 && new Set(keys).size === 18, "a purchase has 18 milestones, each once");
check(["psaDate", "depositDue", "ddStart", "ddDeadline", "hardDate", "loanClosing", "expectedClose"].every((k) => keys.includes(k)), "the seven dates a deal already held are all there");
check(P.MILESTONE_KEYS_122.length === 11 && P.MILESTONE_KEYS_122.every((k) => keys.includes(k)), "the user's seven additions are eleven dates (three reports, three loan dates), all on the list");
check(CC.PURCHASE_MILESTONES.filter((m) => m[3]).map((m) => m[0]).join() === "ddDeadline,hardDate", "money at risk: the day due diligence ends and the day the deposit goes hard");
check(CC.SALE_MILESTONES.length === 8 && !CC.SALE_MILESTONES.some((m) => /loan|rate/i.test(m[1])), "a sale has eight milestones and no loan dates (those are the buyer's)");
const made = P.makePipelineDeal({ name: "X", loiDate: "2026-10-01", rateLock: "12/21/2026", insuranceBound: "bad" });
check(made.loiDate === "2026-10-01" && made.rateLock === "2026-12-21" && made.insuranceBound === "" && made.icApproval === "", "a pipeline deal holds the new dates (a bad date is blank)");
const sale0 = D.makeSale();
check(!sale0.listing.listDate && !sale0.contract.estoppelsDue && !sale0.contract.icApproval && CC.NEW_SALE_FIELDS.length === 3, "a sale has three new dates, blank until typed (a sale saved earlier needs no change)");

// ── The sample deals ──
const pl = [...samplePipelineDeals(T), ...sampleVenturePipeline(T)];
const psa = pl.filter((d) => d.stage === "psa");
check(psa.length === 2 && psa.every((d) => keys.every((k) => /^\d{4}-\d{2}-\d{2}$/.test(d[k]))), "both sample purchases under contract have every milestone dated");
const d1 = pl.find((d) => d.id === "sample-pl-1");
check(d1.loiDate === CC.addDays(d1.psaDate, -15) && d1.icApproval === CC.addDays(d1.ddDeadline, -5) && d1.rateLock === CC.addDays(d1.loanClosing, -16) && d1.insuranceBound === CC.addDays(d1.expectedClose, -7), "the added dates are worked out from the deal's own dates");
check(d1.loiDate < d1.psaDate && d1.icApproval < d1.ddDeadline && d1.loanApplication > d1.psaDate && d1.loanCommitment < d1.rateLock && d1.rateLock < d1.loanClosing && d1.insuranceBound < d1.expectedClose, "and fall in the order a deal runs");
check(CC.withSampleMilestones(d1) === d1, "applying the sample dates again changes nothing");
const typed = { ...d1, icApproval: "2026-12-25" };
check(CC.withSampleMilestones({ ...typed, appraisalDue: "" }).icApproval === "2026-12-25", "a date already on the deal is kept");
const old = { id: "sample-pl-1", stage: "psa", psaDate: d1.psaDate, ddStart: d1.ddStart, ddDeadline: d1.ddDeadline, loanClosing: d1.loanClosing, expectedClose: d1.expectedClose };
check(P.MILESTONE_KEYS_122.every((k) => CC.withSampleMilestones(old)[k] === d1[k]), "the load step gives a sample deal saved before 1.2.2 the same dates");
check(SP.SAMPLE_DATA_VERSION >= 21 && /fromVersion < 21\)[\s\S]{0,400}withSampleMilestones[\s\S]{0,400}withSampleSaleMilestones/.test(read("app/page.jsx")), "sample data version 21: the automatic load adds them to purchases and sales");
const ss = { ...D.makeSale(), stage: "contract", startedFrom: "Sample sale (fictional)", createdAt: "2026-10-05T10:00:00Z", contract: { ...D.makeSale().contract, psaDate: "2026-11-20", ddDeadline: "2026-12-21" } };
const ss2 = CC.withSampleSaleMilestones(ss);
check(ss2.listing.listDate === "2026-10-05" && ss2.contract.estoppelsDue === "2026-12-18" && ss2.contract.icApproval === "2026-11-15" && CC.withSampleSaleMilestones(ss2) === ss2, "a sample sale's new dates come from its own dates, once");
check(CC.withSampleSaleMilestones({ ...ss, startedFrom: "Sell/Hold analysis" }).listing.listDate === undefined, "a sale of the firm's own is never touched");

// ── The calendar ──
const asset = (id, name, sales) => ({ id, inputs: { propertyName: name, fundName: "F", acquisitionDate: "2024-01-01", dispositions: sales } });
const mk = (stage, extra = {}) => ({ ...D.makeSale({ targetPrice: 10_000_000, targetClose: "2027-02-01" }), stage, ...extra });
const deals = [
  asset("a1", "Alpha", [mk("contract", { contract: { ...D.makeSale().contract, psaDate: "2026-11-20", ddDeadline: "2026-12-21", closingDate: "2027-01-20", price: 13_150_000 }, listing: { listDate: "2026-09-01" } })]),
  asset("a2", "Beta", [mk("offers", { offers: [D.makeOffer({ price: 9_900_000 }), D.makeOffer({ price: 10_100_000 })] })]),
  asset("a3", "Gamma", [mk("preparing")]),
  asset("a4", "Delta", [mk("closed"), mk("withdrawn")]),
];
const rows = CC.calendarDeals({ pipeline: pl, deals, today: T });
const buys = rows.filter((r) => r.kind === "purchase"), sells = rows.filter((r) => r.kind === "sale");
check(buys.length === 4 && buys.every((r) => ["loi", "psa"].includes(r.stage)), "purchases: from LOI onward (the screening deal is left off)");
check(sells.map((r) => r.name).join() === "Alpha,Beta", "sales: from listing through closing (preparing, closed and withdrawn are left off)");
const alpha = sells[0], beta = sells[1];
check(alpha.price === 13_150_000 && alpha.priceLabel === "offer" && alpha.close === "2027-01-20" && alpha.next.key === "ddDeadline" && alpha.next.risk, "a sale under contract: its contract price, closing date and next milestone");
check(beta.price === 10_000_000 && beta.priceLabel === "target" && beta.bestOffer === 10_100_000 && beta.nextStep === "Choose an offer" && beta.close === "2027-02-01" && beta.milestones.find((m) => m.key === "closingDate").label === "Target sale close", "a sale at offers: target price, best offer, 'Choose an offer', the target close");
const cross = buys.find((r) => r.pipelineId === "sample-pl-1");
check(cross.stageLabel === "Under contract" && cross.milestones.filter((m) => m.date && !m.custom).length === 18 && cross.milestones.filter((m) => m.past).length === cross.milestones.filter((m) => m.date && m.date < T).length && cross.milestones.every((m) => !m.done) && cross.next.date >= T, "a purchase: every milestone, the passed ones known (none is done until a person marks it, 1.2.5), the next one found");
const ev = CC.calendarEvents(rows);
check(ev.length === rows.reduce((s, r) => s + r.dated, 0) && ev.every((e, i) => i === 0 || ev[i - 1].date <= e.date), "the list is every dated milestone once, in date order");
check(ev.filter((e) => e.risk).length === 5 && ev.filter((e) => e.risk).every((e) => /Due diligence ends|Hard money due|Buyer's due diligence ends/.test(e.label)), "five dates are money at risk (two on each purchase under contract, one on the sale)");
const grid = CC.monthGrid("2026-12", ev);
check(grid.length === 5 && grid[0][0].iso === "2026-11-29" && grid.flat().filter((d) => d.inMonth).length === 31 && grid.flat().reduce((s, d) => s + d.events.length, 0) === ev.filter((e) => e.date >= "2026-11-29" && e.date <= "2027-01-02").length, "December 2026 is five weeks from Sunday 11/29, each event on its day");
check(CC.monthGrid("2026-02", []).length === 4 && CC.monthGrid("2026-08", []).length === 6 && CC.shiftMonth("2026-12", 1) === "2027-01" && CC.shiftMonth("2026-01", -1) === "2025-12" && CC.monthName("2026-12") === "December 2026", "months of four, five and six weeks; the month buttons cross a year end");
const groups = CC.listGroups(ev, T);
check(groups[0].label === "This week" && groups.flatMap((g) => g.days.flatMap((d) => d.events)).length === ev.filter((e) => e.date >= T).length && groups.every((g) => g.days.every((d) => d.events.every((e) => e.date === d.date))), "the list view: this week first, every date from today onward once, under its day");
const x = CC.calendarXlsx(rows);
check(x.length === ev.length + 1 && x[0].length === 6, "the Excel export is the same list");
check(CC.nextOf(buys.find((r) => r.stage === "loi"), T).label === "Seller response to LOI" && CC.nextOf(beta, T).label === "Choose an offer" && CC.nextOf(alpha, T).label === "Buyer's due diligence ends", "Home's 'Next': the deal's next step or its next milestone, whichever is sooner");

// ── Ties: Home's Upcoming Events carries the same dates under the same names ──
const home = actionsAndCalendar(deals, {}, {}, { todayISO: T, pipeline: pl });
const homeText = [...home.actions, ...home.calendar].map((a) => `${a.date}|${a.text}`);
const missing = ev.filter((e) => e.kind === "purchase" && !homeText.includes(`${e.date}|Purchase: ${e.label} (${e.deal})`));
check(missing.length === 0, `every purchase milestone on the calendar is on Home with the same date and name ${missing.slice(0, 2).map((e) => e.label).join()}`);
const missS = ev.filter((e) => e.kind === "sale" && e.deal === "Alpha" && e.label !== "Offers due" && !homeText.includes(`${e.date}|Sale: ${e.label === "Buyer's due diligence ends" ? "Due diligence ends" : e.label === "Buyer's deposit due" ? "Deposit due" : e.label} (${e.deal})`));
check(missS.length === 0, `and the sale's dates ${missS.map((e) => e.label).join()}`);

// ── The screens ──
const home_ = read("components/Home.jsx"), cal = read("components/ClosingCalendar.jsx"), page = read("app/page.jsx");
check(/calendarDeals\(\{ pipeline, deals, today: todayISO, workflows \}\)/.test(home_) && /calendarDeals\(\{ pipeline, deals, today, done, workflows \}\)/.test(cal), "Home's deals in process and the Closing Calendar read the same rows");
check(home_.indexOf('bg-white p-4" data-testid="attention"') < home_.indexOf('data-testid="deals-in-process"') && home_.indexOf('data-testid="deals-in-process"') < home_.indexOf('bg-white p-4" data-testid="calendar"'), "Deals in process sits under Actions Needed, above Upcoming Events");
check(/max-width: 639px\)"\)\.matches \? "list" : "month"/.test(cal) && ["month", "list", "deal"].every((k) => cal.includes(`tab("${k}"`)), "three views; a phone opens on List, a computer on Month");
check(/activeTab === "dispcalendar"\) && \(\s*<ClosingCalendar [^>]{0,160}pipeline=\{pipeline\?\.deals \?\? \[\]\} deals=\{fundDeals\}/.test(page) && /pipeline=\{pipeline\?\.deals \?\? \[\]\}[\s\S]{0,400}deals=\{fundDeals\}/.test(page), "the tab is given the same deals as Home");
check(read("components/Pipeline.jsx").includes("PURCHASE_DATE_FIELDS") && /estoppelsDue[\s\S]{0,80}icApproval/.test(read("components/Dispositions.jsx")) && read("components/Dispositions.jsx").includes('setIn("listing", { listDate'), "the new dates are typed on the deal: Pipeline for a purchase, Assets for Sale for a sale");

// ── The menu ──
const acq = TAB_GROUPS.find((g) => g.label === "Acquisitions").tabs.map((t) => t.label);
check(acq[0] === "Pipeline" && acq.at(-1) === "Closing Calendar" && TABS.length === 45, "Closing Calendar is the last tab of Acquisitions (1.2.5; it was right after Pipeline) (42 tabs)");
// 1.2.6 (user, 11/30): "yes, show in both places": the same calendar is also the last tab of Dispositions.
const disp = TAB_GROUPS.find((g) => g.label === "Dispositions").tabs;
check(disp.at(-1).label === "Closing Calendar" && disp.at(-1).id === "dispcalendar" && TABS.filter((t) => t.label === "Closing Calendar").length === 2, "Closing Calendar is also the last tab of Dispositions (1.2.6)");
check(/activeTab === "calendar" \|\| activeTab === "dispcalendar"/.test(read("app/page.jsx")) && /activeTab === "dispcalendar" \? "sale" : "purchase"/.test(read("app/page.jsx")) && read("components/ClosingCalendar.jsx").includes('data-testid="cal-kind"'), "one calendar on both tabs: it opens on purchases in Acquisitions and on sales in Dispositions, with All, Purchases and Sales to choose");
const fin = TAB_GROUPS.find((g) => g.label === "Finance").tabs;
check(fin.map((t) => t.label).join(" · ") === "GP Economics · GP Partners · Operator Economics · Total Economics · Treasury" && fin.map((t) => t.id).join() === "gpecon,gppartners,sponsorecon,firmecon,treasury", "Finance: GP Economics · GP Partners · Operator Economics · Total Economics (the tabs' ids are unchanged), then Treasury (1.2.23)");
check(fin.slice(0, 4).every((t) => t.group === "Profitability") && fin[4].group === "Treasury", "Finance in two groups (1.2.23): Profitability holds the four tabs, Treasury its placeholder");

// ── Chat box on every tab ──
// 1.2.10: the box is components/ChatPanel.jsx's ChatBox, shown to the people on the firm's Chat list.
check(!/activeTab === "home" && \(?\s*<ChatBox/.test(page) && /\{chatShown \? <ChatBox /.test(page) && read("components/ChatPanel.jsx").includes('data-testid="chat-placeholder"'), "the chat box is no longer tied to Home: it shows on every tab");

// ── Operator Economics: fee revenue only, each fee then the total ──
const f = buildSampleFund({ todayISO: T });
const terms = { ...DEFAULT_FUND_TERMS, ...SP.SAMPLE_FUND_FEE_TERMS, name: SP.SAMPLE_FUND_NAME, targetEquity: SP.SAMPLE_FUND_COMMITMENTS, ...f.termsPatch };
const per = [G.fundGpEconomics(SP.SAMPLE_FUND_NAME, f.deals.map((d) => SP.snapshotDeal(d.inputs, d.id)), terms, { todayISO: T })];
const firm = G.firmPartyEconomics(per, "sponsor");
const sec = G.partySections("sponsor", firm, { title: "All portfolios" });
const by = sec.find((s) => s.title === "By portfolio");
check(by.head.join("|") === "Portfolio|Type|Operator|Asset management|Property management|Construction management|Acq. / disp.|Total fees|Outsourced (not revenue)|Committed|Revenue Yield (%)|Per year (%)|To date (%)|In totals", "By portfolio: each fee in its own column, then Total fees");
const r0 = by.rows[0], tot = by.rows.at(-1);
check(Math.abs(r0[3] + r0[4] + r0[5] + r0[6] - r0[7]) < 1 && r0[7] > 0, "a portfolio's four fees add up to its total fees");
check(tot[0] === "All portfolios" && [3, 4, 5, 6, 7].every((i) => Math.abs(tot[i] - by.rows.slice(0, -1).reduce((s, r) => s + r[i], 0)) < 1) && Math.abs(tot[7] - firm.totals.fees) < 1, "the last row totals each fee across all portfolios and agrees with the firm's fee total");
const flat = JSON.stringify(sec);
check(!/promote share|Total sponsor economics|Sponsor/i.test(flat.replace(/The promote is on Total Economics/g, "")) && sec[0].title.includes("Operator Economics"), "the export has no promote and says operator, not sponsor");
const ge = read("components/GpEconomics.jsx");
check(!ge.includes("sp-promote") && !ge.includes("sp-total") && /role === "gp" \? "consolidated" : "fund"/.test(ge) && ge.includes('data-testid="fee-total"') && ge.includes('"All portfolios", fmtM(feeTotals.mgmt)'), "the screen: no promote card, opens on By portfolio, a total row across all portfolios");
// "sponsor" reads "operator" on the screens.
const shown = ["components/GpEconomics.jsx", "components/FirmEconomics.jsx", "components/GpPartners.jsx", "components/FundTermsEditor.jsx", "components/PropertyMgmt.jsx"].flatMap((p) => read(p).split("\n").filter((l) => !/^\s*(\/\/|\{\/\*)/.test(l)).map((l) => l.replace(/\/\/.*$/, "")).filter((l) => /\bSponsor\b|\bsponsor('|&apos;)s\b|the sponsor\b/.test(l)).map((l) => `${p}: ${l.trim().slice(0, 60)}`));
check(shown.length === 0, `no screen says "sponsor" ${shown.slice(0, 3).join(" | ")}`);
check(j(R + "/lib/propertyManager.js").pmFirmLabel({}) === "This firm (operator)" && G.firmRoleLabel("both") === "GP + operator" && G.pmPayeeText({ sponsor: 9, third: 0 }) === "Operator", "labels made in the libraries say operator too");

// ── Offers: the IRR and multiple of each offer (user, 11/30) ──
{
  const d0 = f.deals.filter((d) => d.inputs.acquisitionDate && !d.inputs.realizedSaleDate && (d.inputs.units ?? []).length > 1).sort((x, y) => x.inputs.acquisitionDate.localeCompare(y.inputs.acquisitionDate))[0];
  const sale = { ...D.makeSale({ targetClose: "2027-01-20" }), stage: "offers", offers: [D.makeOffer({ buyer: "A", price: d0.inputs.purchasePrice * 1.3 }), D.makeOffer({ buyer: "B", price: d0.inputs.purchasePrice * 1.1 }), D.makeOffer({ buyer: "C" })] };
  const list = D.offersCompared(d0.inputs, sale, { todayISO: T, sort: false });
  const [a, b, c] = list;
  // 1.3.3.5.2 (E61): this sale would close under a year after the purchase, where an IRR is not meaningful (the
  // app's rule: "n/m"). The check used to ask for an IRR here; it now asks for one on a closing over a year out.
  const [a2, b2] = D.offersCompared(d0.inputs, { ...sale, targetClose: "2028-01-20" }, { todayISO: T, sort: false });
  check(a.underOneYear === true && a.irr === null && b.irr === null && a.multiple > b.multiple && a2.underOneYear === false && a2.irr != null && a2.multiple > b2.multiple && a2.irr > b2.irr && c.irr === null && c.multiple === null, "each priced offer has a multiple, and an IRR once the hold is a year or more (n/m before); the higher price gives the higher return; no price, no return");
  // The same figures the sale would show on Track Record if it closed on those terms.
  const closedInputs = D.closeSale({ ...d0.inputs, dispositions: [sale] }, sale.id, { date: "2027-01-20", price: a.price });
  const tr = D.trackRecord([{ id: d0.id, inputs: closedInputs }])[0];
  check(Math.abs(tr.netProceeds - a.net) < 1 && Math.abs(tr.irr - a.irr) < 0.01 && Math.abs(tr.multiple - a.multiple) < 1e-6, `an offer's net proceeds, IRR and multiple are what Track Record shows once it closes on those terms (${a.irr?.toFixed(2)} vs ${tr.irr?.toFixed(2)})`);
  const u = D.underwrittenReturns(d0.inputs);
  const r0u = j(R + "/lib/calculations.js").underwrite({ ...(d0.inputs.uwBaseline?.inputs ?? d0.inputs), realizedSalePrice: 0, realizedSaleDate: "" }).returns;
  check(u && Math.abs(u.irr - r0u.irr) < 1e-9 && Math.abs(u.multiple - r0u.equityMultiple) < 1e-9 && Math.abs(u.irr - tr.uw.irr) < 1e-9 && Math.abs(u.multiple - tr.uw.multiple) < 1e-9, "the underwritten return beside the offers is the asset's underwriting, and Track Record shows the same once the sale closes (1.3.3.5.1: it showed a one-year hold)");
  const part = { ...sale, scope: "partial", unitIds: [d0.inputs.units[0].id] };
  const pl2 = D.offersCompared(d0.inputs, part, { todayISO: T, sort: false })[0];
  check(pl2.multiple != null && Math.abs(pl2.multiple - pl2.net / (pl2.net - pl2.profit)) < 1e-9, "a part sale's offer is measured on its share of the equity");
  const dj = read("components/Dispositions.jsx");
  check(dj.includes('data-testid="offer-irr"') && dj.includes('data-testid="offer-multiple"') && dj.includes('data-testid="offer-uw"') && dj.includes('data-testid="offer-summary"'), "the Offers tab shows both, with the underwritten return under the table");
}
// Sell/Hold: the bar charts are no longer in a box exactly as tall as the tallest bar.
check(/minHeight: 132/.test(read("components/SellHold.jsx")) && !/style=\{\{ height: 110 \}\}/.test(read("components/SellHold.jsx")), "Sell/Hold's forward IRR charts have room for their labels");

// The manual and the plan carry the release.
{
  const manual = read("docs/USER_MANUAL.md"), plan = read("docs/DEAL_DOCUMENTS_PLAN.md"), V = j(R + "/lib/version.js");
  check(V.APP_VERSION === JSON.parse(read("package.json")).version && V.APP_VERSION.localeCompare("1.2.2", undefined, { numeric: true }) >= 0, "version 1.2.2 or later, the same in lib/version.js and package.json");
  check(/Version: \*\*1\.\d+\.\d+(\.\d+)*\*\*/.test(manual) && manual.includes("### What's in 1.2.2") && manual.includes("| **1.2.2** |") && manual.includes("### 7.71 Closing Calendar"), "the manual: version line, What's in 1.2.2, the roadmap row and the Closing Calendar section");
  check(plan.includes("version 1.2.2, the closing calendar") && plan.includes("| 1.2.2 | **The closing calendar"), "the plan: the 1.2.2 entry and its row in Releases");
}

console.log(`calendar122: ${pass} passed${fail ? `, ${fail} failed` : ""}`);
process.exit(fail ? 1 : 0);
