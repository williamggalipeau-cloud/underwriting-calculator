import { todayLocalISO } from "@/lib/today";
import { parseNumber } from "@/lib/format";
import { underwritingsOf, underwrittenInText } from "@/lib/pipelineUnderwritings";
// ─── Phase M: Pipeline (Acquisitions) ────────────────────────────────────────
// Every deal being watched, one row each, saved with the firm's settings
// (data.pipeline = { deals: [...], mappings: { [source]: mapping } }).
// Rows come from hand entry, a CoStar export or an internal spreadsheet (CSV
// or Excel: columns matched like the Sales Comps import, the match remembered
// per source); a re-upload updates the deal with the same name and address
// instead of adding a copy. Actions elsewhere: Screen (Underwriter), Send
// to Portfolio Impact, Convert to asset once closed.

// 1.2.2: the dates added for the closing calendar (lib/closingCalendar.js lists them with their labels).
export const MILESTONE_KEYS_122 = ["loiDate", "titleObjection", "envReportDue", "pcaReportDue", "appraisalDue", "estoppelsDue", "icApproval", "loanApplication", "loanCommitment", "rateLock", "insuranceBound"];

// 1.2.3 (user, 11/30): the property's description, entered when the deal is
// added to the pipeline; the Underwriter reads it from here. [key, label, unit]
export const PROPERTY_FACTS = [
  ["unitCount", "Number of units", ""],
  ["occupancyPct", "Occupancy today", "%"],
  ["officePct", "Office share", "%"],
  ["yearBuilt", "Year built", ""],
  ["clearHeightFt", "Clear height", "ft"],
  ["dockDoors", "Dock doors", ""],
  ["driveIns", "Drive-in doors", ""],
  ["landAcres", "Land", "acres"],
  ["parkingSpaces", "Parking spaces", ""],
];

export const EMPTY_PIPELINE = Object.freeze({ deals: [], mappings: {} });

export const STAGES = [
  ["watching", "Watching"],
  ["screening", "Screening"],
  ["loi", "LOI"],
  ["psa", "Under contract (PSA)"],
  ["closed", "Closed"],
  ["passed", "Passed / lost"],
];
export const stageLabel = (k) => STAGES.find(([v]) => v === k)?.[1] ?? k;
export const ACTIVE_STAGES = ["watching", "screening", "loi", "psa"];
// 1.2.1 (mockup F): the stage a deal moves to next (null once closed or passed).
export const nextStage = (k) => { const i = ACTIVE_STAGES.indexOf(k); return i < 0 ? null : (ACTIVE_STAGES[i + 1] ?? "closed"); };
// Default probability of closing by stage (editable per deal).
export const STAGE_PROBABILITY = { watching: 10, screening: 20, loi: 40, psa: 75, closed: 100, passed: 0 };
// 1.3.3.5.2 (E63): the probability of a deal after its stage changes. A figure typed by hand (anything other than
// its stage's own default) is kept; a deal still on its stage's default moves to the new stage's. Closed is 100 and
// passed is 0 whatever was typed: those are facts, not estimates. Before, every stage change replaced the figure
// (typed 50 at Screening, moved to LOI: 40).
export function probabilityOnStageChange(deal, stage) {
  if (stage === "closed" || stage === "passed") return STAGE_PROBABILITY[stage];
  const cur = deal?.probabilityPct;
  const typed = cur != null && cur !== "" && Number.isFinite(Number(cur)) && Number(cur) !== STAGE_PROBABILITY[deal?.stage];
  return typed ? Number(cur) : STAGE_PROBABILITY[stage];
}

export const PIPELINE_FIELDS = [
  { key: "name", label: "Property name", synonyms: ["property name", "building name", "name", "property", "deal", "deal name", "asset"] },
  { key: "address", label: "Address", synonyms: ["property address", "address", "street address", "street"] },
  { key: "city", label: "City", synonyms: ["city", "property city"] },
  { key: "state", label: "State", synonyms: ["state", "property state", "st"] },
  { key: "market", label: "Market / submarket", synonyms: ["market", "submarket", "submarket name", "market name", "costar submarket"] },
  { key: "sf", label: "Building SF", synonyms: ["rba", "building sf", "sf", "square feet", "size", "bldg sf", "rentable building area", "total sf"] },
  { key: "askingPrice", label: "Asking price ($)", synonyms: ["asking price", "for sale price", "price", "list price", "sale price", "asking"] },
  { key: "capRatePct", label: "Cap rate (%)", synonyms: ["cap rate", "asking cap rate", "cap", "going in cap"] },
  { key: "noi", label: "NOI ($)", synonyms: ["noi", "net operating income", "in place noi", "year 1 noi"] },
  { key: "source", label: "Broker / source", synonyms: ["broker", "listing broker", "listing broker company", "source", "brokerage"] },
  { key: "seller", label: "Seller", synonyms: ["seller", "owner", "true owner", "recorded owner", "owner name"] },
  { key: "stage", label: "Stage", synonyms: ["stage", "status", "deal stage"] },
  { key: "owner", label: "Deal lead", synonyms: ["deal lead", "lead", "assigned to", "analyst", "our owner"] },
  { key: "expectedClose", label: "Expected close", synonyms: ["expected close", "close date", "target close", "closing date"] },
  { key: "notes", label: "Notes", synonyms: ["notes", "comments", "note"] },
  // 1.2.3: the property's description (the columns a CoStar export or a broker's list usually carries).
  { key: "unitCount", label: "Number of units", synonyms: ["number of units", "units", "unit count", "number of tenants", "suites", "bays"] },
  { key: "occupancyPct", label: "Occupancy (%)", synonyms: ["occupancy", "percent leased", "leased", "% leased", "occupancy %"] },
  { key: "yearBuilt", label: "Year built", synonyms: ["year built", "built", "yr built"] },
  { key: "clearHeightFt", label: "Clear height (ft)", synonyms: ["clear height", "ceiling height", "clear ht"] },
  { key: "dockDoors", label: "Dock doors", synonyms: ["dock doors", "docks", "loading docks", "dock high doors"] },
  { key: "driveIns", label: "Drive-in doors", synonyms: ["drive ins", "drive-ins", "drive in doors", "grade level doors"] },
  { key: "landAcres", label: "Land (acres)", synonyms: ["land acres", "land area ac", "acres", "lot size ac", "land ac"] },
  { key: "parkingSpaces", label: "Parking spaces", synonyms: ["parking spaces", "parking", "number of parking spaces"] },
  { key: "officePct", label: "Office share (%)", synonyms: ["office %", "percent office", "office share", "% office"] },
  // 1.2.20: the zip code, which finds the deal's submarket and local cap rate in a data service.
  { key: "zip", label: "Zip code", synonyms: ["zip", "zip code", "zipcode", "postal code", "property zip", "property zip code"] },
];

const norm = (s) => String(s ?? "").toLowerCase().replace(/[\s_]+/g, " ").replace(/[()$%]/g, "").trim();
const num = parseNumber; // lib/format.js (1.1.34): "(1,234)" is negative
function toISODate(v) {
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) return `${m[3].length === 2 ? 2000 + Number(m[3]) : m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const n = Number(s);
  if (n > 20000 && n < 80000) return new Date(Date.UTC(1899, 11, 30) + n * 86_400_000).toISOString().slice(0, 10);
  return "";
}
const stageOf = (v) => {
  const s = norm(v);
  if (!s) return "";
  if (/pass|lost|dead|declin/.test(s)) return "passed";
  if (/closed|acquired|owned/.test(s)) return "closed";
  if (/psa|contract|due diligence/.test(s)) return "psa";
  if (/loi|letter of intent|offer/.test(s)) return "loi";
  if (/screen|underwrit|review/.test(s)) return "screening";
  return "watching";
};

let seq = 0;
export const newPipelineId = () => `pl-${Date.now().toString(36)}-${(++seq).toString(36)}`;

export function makePipelineDeal(raw = {}, { today = todayLocalISO(), by = "" } = {}) {
  const stage = raw.stage && STAGES.some(([k]) => k === raw.stage) ? raw.stage : stageOf(raw.stage) || "watching";
  return {
    id: raw.id ?? newPipelineId(),
    name: String(raw.name ?? "").trim(),
    address: String(raw.address ?? "").trim(),
    city: String(raw.city ?? "").trim(),
    state: String(raw.state ?? "").trim().toUpperCase().slice(0, 2),
    market: String(raw.market ?? "").trim(),
    // 1.2.20: five digits; a spreadsheet that dropped a leading zero gets it back.
    zip: (() => { const z = String(raw.zip ?? "").trim().replace(/\.0+$/, "").replace(/-\d{4}$/, ""); return /^\d{3,5}$/.test(z) ? z.padStart(5, "0") : ""; })(),
    sf: num(raw.sf),
    askingPrice: num(raw.askingPrice),
    capRatePct: num(raw.capRatePct),
    noi: num(raw.noi),
    source: String(raw.source ?? "").trim(),
    seller: String(raw.seller ?? "").trim(),
    stage,
    probabilityPct: num(raw.probabilityPct) ?? STAGE_PROBABILITY[stage],
    owner: String(raw.owner ?? by ?? "").trim(),
    // 1.1.35: a deal belongs to no portfolio. `underwritings` (one per
    // portfolio, lib/pipelineUnderwritings.js) is set by the Underwriter;
    // targetFund is only the mirror of the one last opened.
    targetFund: String(raw.targetFund ?? "").trim(),
    ...(Array.isArray(raw.underwritings) ? { underwritings: raw.underwritings } : {}),
    nextStep: String(raw.nextStep ?? "").trim(),
    nextDate: toISODate(raw.nextDate) || "",
    expectedClose: toISODate(raw.expectedClose) || "",
    // Contract dates (11/24): shown on the Dashboard's Calendar.
    psaDate: toISODate(raw.psaDate) || "",
    depositDue: toISODate(raw.depositDue) || "",
    hardDate: toISODate(raw.hardDate) || "",
    ddStart: toISODate(raw.ddStart) || "",
    ddDeadline: toISODate(raw.ddDeadline) || "",
    loanClosing: toISODate(raw.loanClosing) || "",
    // 1.2.3: the property's description (blank until entered).
    ...Object.fromEntries(PROPERTY_FACTS.map(([k]) => [k, num(raw[k])])),
    // 1.2.2 (user, 11/30): the closing calendar's added milestones.
    ...Object.fromEntries(MILESTONE_KEYS_122.map((k) => [k, toISODate(raw[k]) || ""])),
    // The date the stage was last set (1.1.6): dates and sorts History in the
    // Underwriter's dropdown.
    stageDate: toISODate(raw.stageDate) || "",
    passReason: String(raw.passReason ?? "").trim(),
    notes: String(raw.notes ?? "").trim(),
    omDocId: raw.omDocId ?? null,
    dealId: raw.dealId ?? null,
    dateAdded: raw.dateAdded ?? today,
  };
}

// Derived figures: $/SF, and NOI ↔ cap rate from the asking price.
export function derived(d) {
  const psf = d.askingPrice > 0 && d.sf > 0 ? d.askingPrice / d.sf : null;
  const noi = d.noi ?? (d.askingPrice > 0 && d.capRatePct > 0 ? (d.askingPrice * d.capRatePct) / 100 : null);
  const cap = d.capRatePct ?? (d.askingPrice > 0 && d.noi > 0 ? (d.noi / d.askingPrice) * 100 : null);
  return { psf, noi, cap };
}

// ── Import ──
export function detectPipelineMapping(grid, remembered = null) {
  if (remembered?.headers) {
    const r = grid.findIndex((row) => JSON.stringify((row ?? []).map((h) => String(h ?? ""))) === JSON.stringify(remembered.headers));
    if (r >= 0) return { headerRow: r, headers: remembered.headers, mapping: remembered.mapping, remembered: true };
  }
  let best = { row: -1, score: 0, mapping: {} };
  for (let r = 0; r < Math.min(grid.length, 25); r++) {
    const headers = (grid[r] ?? []).map(norm);
    const mapping = {};
    for (const f of PIPELINE_FIELDS) {
      let idx = headers.findIndex((h) => f.synonyms.includes(h));
      if (idx < 0) idx = headers.findIndex((h) => h && f.synonyms.some((syn) => syn.length > 3 && h.startsWith(syn)));
      if (idx >= 0 && !Object.values(mapping).includes(idx)) mapping[f.key] = idx;
    }
    const score = Object.keys(mapping).length;
    if (score > best.score) best = { row: r, score, mapping };
  }
  if (best.score < 2 || (best.mapping.name == null && best.mapping.address == null)) throw new Error("Couldn't find pipeline columns (e.g. Property Name or Address, RBA, Asking Price). Check the file or use the template.");
  return { headerRow: best.row, headers: grid[best.row].map((h) => String(h ?? "")), mapping: best.mapping, remembered: false };
}

const FUND_HEADERS = ["target fund", "fund", "target portfolio", "portfolio"];
export const fundColumn = (headers = []) => headers.findIndex((h) => FUND_HEADERS.includes(norm(h)));

export const dealKey = (d) => `${norm(d.name)}|${norm(d.address)}`;

// Rows from a grid with a mapping; merged into the list: a row with the same
// name and address updates that deal's imported fields (stage, owner, notes
// and next steps set in the app are kept unless the file has them).
export function importPipeline(existing, grid, info, { source = "upload", today, by = "" } = {}) {
  const rows = grid.slice(info.headerRow + 1).filter((r) => r && r.some((c) => String(c ?? "").trim()));
  const list = [...existing];
  let added = 0, updated = 0, skipped = 0;
  // 1.1.35 (the user's answer 6): a "Target fund" / "Fund" column in the file
  // is not read. A deal gets its portfolio when it is underwritten.
  const ignoredFund = fundColumn(info.headers) >= 0;
  for (const r of rows) {
    const raw = {};
    for (const [k, i] of Object.entries(info.mapping)) if (k !== "targetFund") raw[k] = r[i];
    if (!String(raw.name ?? "").trim() && !String(raw.address ?? "").trim()) { skipped++; continue; }
    if (!raw.name) raw.name = raw.address;
    if (!raw.source) raw.source = source === "costar" ? "CoStar" : source === "internal" ? "Internal list" : "";
    const fresh = makePipelineDeal(raw, { today, by });
    const i = list.findIndex((d) => dealKey(d) === dealKey(fresh));
    if (i >= 0) {
      const keep = list[i];
      const merged = { ...keep };
      for (const k of Object.keys(info.mapping)) if (fresh[k] != null && fresh[k] !== "") merged[k] = fresh[k];
      if (info.mapping.stage == null) merged.stage = keep.stage;
      else if (merged.stage !== keep.stage) merged.probabilityPct = STAGE_PROBABILITY[merged.stage];
      list[i] = merged;
      updated++;
    } else {
      list.push(fresh);
      added++;
    }
  }
  return { deals: list, added, updated, skipped, ignoredFund };
}

export function templateRows() {
  return [
    PIPELINE_FIELDS.map((f) => f.label),
    ["Fictional Commerce Center", "100 Example Way", "Reno", "NV", "Reno / Sparks", 48000, 9600000, 6.25, "", "Example Brokerage", "Example Seller LLC", "Screening", "", "2027-03-31", "Small-bay flex, 12 units", 12, 92, 1998, 22, 8, 12, 3.4, 96, 15, "89502"],
  ];
}

// ── Views ──
export function filterPipeline(deals, f = {}) {
  return deals.filter((d) =>
    (!f.stage || f.stage === "all" || (f.stage === "active" ? ACTIVE_STAGES.includes(d.stage) : d.stage === f.stage)) &&
    (!f.fund || underwritingsOf(d).some((u) => u.fund === f.fund)) &&
    (!f.market || d.market === f.market) &&
    (!f.owner || d.owner === f.owner));
}

export function totalsByStage(deals) {
  return STAGES.map(([k, label]) => {
    const ds = deals.filter((d) => d.stage === k);
    const value = ds.reduce((s, d) => s + (d.askingPrice ?? 0), 0);
    return { stage: k, label, count: ds.length, sf: ds.reduce((s, d) => s + (d.sf ?? 0), 0), value, weighted: ds.reduce((s, d) => s + (d.askingPrice ?? 0) * ((d.probabilityPct ?? 0) / 100), 0) };
  });
}

export function pipelineXlsx(deals) {
  return [
    ["Name", "Address", "City", "State", "Market", "SF", "Asking price", "$/SF", "Cap rate %", "NOI", "Source", "Seller", "Stage", "Probability %", "Deal lead", "Underwritten in", "Next step", "Next date", "Expected close", "Pass reason", "Notes", "Added"],
    ...deals.map((d) => { const x = derived(d); return [d.name, d.address, d.city, d.state, d.market, d.sf, d.askingPrice, x.psf, x.cap, x.noi, d.source, d.seller, stageLabel(d.stage), d.probabilityPct, d.owner, underwrittenInText(d), d.nextStep, d.nextDate, d.expectedClose, d.passReason, d.notes, d.dateAdded]; }),
  ];
}

// Underwriter inputs from a pipeline deal (lib/quickUnderwrite field names).
export function toQuickInputs(d) {
  const x = derived(d);
  return {
    ...(d.askingPrice ? { purchasePrice: d.askingPrice } : {}),
    ...(x.noi ? { noiYear1: Math.round(x.noi) } : {}),
    ...(d.expectedClose ? { acquisitionDate: d.expectedClose } : {}),
  };
}
